/**
 * API layer for the C++ Crow backend on Railway.
 * This version expects pre-read string content from Redux.
 */

// Intelligent API Base detection: Use proxy in dev, direct in prod
const getBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL || '';
  // If we are on localhost, use the relative proxy path (starts with /api already)
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return '';
  }
  return envUrl;
};

const API_BASE_URL = getBaseUrl();

const COMPILER_PATH = import.meta.env.VITE_COMPILER_PATH || 'g++';
const COMPILER_FLAGS = '-std=c++17 -O2 -Wall -Wextra';

console.info('[Auto-Doc] Target Backend:', `${API_BASE_URL}/api/compile`);

/**
 * Custom Error class to capture HTTP status and backend payloads
 */
export class CompilerApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'CompilerApiError';
    this.status = status;
    this.payload = payload;
  }
}

/**
 * Checks the health of the Railway backend.
 * Retries up to 8 times with a 3s delay to handle Railway cold starts.
 */
export const checkHealth = async (retries = 8, delay = 3000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });

      if (res.ok) {
  const data = await res.json();
  return { ...data, ok: true }; // ✅ inject ok: true
}

      // 502 = Railway container still waking up, wait and retry
      if (res.status === 502 && attempt < retries) {
        console.info(`[Auto-Doc] Backend waking up... attempt ${attempt}/${retries}`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }

      return { ok: false, status: res.status };

    } catch (e) {
      if (attempt < retries) {
        console.warn(`[Auto-Doc] Health check failed (attempt ${attempt}/${retries}):`, e.message);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      return { ok: false, error: e.message };
    }
  }

  // Loop exhausted all retries
  return { ok: false, error: 'Backend unreachable after all retries.' };
};

/**
 * Sends source code to the backend for compilation and execution.
 * @param {Array}  files           - Array of { name: string, content: string }
 * @param {Object} options
 * @param {string} options.stdin   - Optional stdin string
 * @param {AbortSignal} options.signal - Optional abort signal
 */
export const compileFiles = async (files, { stdin = '', signal } = {}) => {
  if (!files || files.length === 0) {
    throw new CompilerApiError('No files supplied to compile.', 400, null);
  }

  // Map Redux objects to the backend's expected schema
  const payloadFiles = files.map((file) => ({
    filename: file.name,
    code: file.content || '',
  }));

  const maxAttempts = 3;
  let response;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    
    if (signal) {
      signal.addEventListener('abort', () => controller.abort());
    }

    try {
      response = await fetch(`${API_BASE_URL}/api/compile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          files: payloadFiles,
          input: stdin,
          compilerPath: COMPILER_PATH,
          compileFlags: COMPILER_FLAGS,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      break; // Success, exit loop
    } catch (networkErr) {
      clearTimeout(timeoutId);
      if (networkErr.name === 'AbortError' && attempt === maxAttempts) {
        throw new CompilerApiError('Request timed out after 60 seconds.', 408, null);
      }
      
      if (attempt < maxAttempts) {
        console.warn(`[Auto-Doc] Compilation attempt ${attempt} failed, retrying in 2s...`);
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }
      
      throw new CompilerApiError(
        'Backend is starting up or unreachable. Please wait a moment and try again.',
        0,
        null
      );
    }
  }

  // Read as text first to avoid crash on empty or non-JSON bodies
  const responseText = await response.text();
  let json = null;

  try {
    json = responseText ? JSON.parse(responseText) : null;
  } catch (parseError) {
    throw new CompilerApiError(
      `Invalid JSON from server (HTTP ${response.status}).`,
      response.status,
      { raw: responseText }
    );
  }

  if (!response.ok) {
    throw new CompilerApiError(
      json?.error || json?.message || `Server error (HTTP ${response.status})`,
      response.status,
      json
    );
  }

  return json;
};

/**
 * Builds a multi-file project on the server's physical disk.
 * @param {string} projectName - Name of the project to build
 */
export const buildProject = async (projectName, token = null) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/api/project/build`, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({ name: projectName }),
  });
  
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Build failed');
  }
  return data;
};