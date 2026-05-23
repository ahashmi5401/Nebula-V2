import { useState, useCallback, useRef } from 'react';

const getWsUrl = (path) => {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "";
  // On localhost: use the Vite proxy (same host/port) so WS is proxied correctly
  if (window.location.hostname === 'localhost' && !apiBase) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}${path}`;
  }
  // On production: convert https base URL to wss
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = apiBase.replace(/^https?:\/\//, '') || window.location.host;
  return `${wsProtocol}//${host}${path}`;
};

export const useCompiler = ({ onCompile, onRunProject, activeTab, fileContents, setVisibleLines }) => {
  const [isCompiling, setIsCompiling]       = useState(false);
  const [isInteractive, setIsInteractive]   = useState(false);
  const [execTime, setExecTime]             = useState(null);
  const [pendingPrompt, setPendingPrompt]   = useState(''); // incomplete output line (the cin prompt)
  const activeInputHandlerRef = useRef(null);
  const activeWsRef = useRef(null);

  const clearTerminal = useCallback(() => {
    setVisibleLines([]);
    setPendingPrompt('');
  }, [setVisibleLines]);

  // ── BATCH COMPILE (HTTP fallback) ─────────────────────────────────────────
  const runBuild = useCallback(async () => {
    if (isCompiling) return;
    setIsCompiling(true);
    setIsInteractive(false);
    setPendingPrompt('');
    setVisibleLines([{ tag: "BUILD", msg: "Initializing compilation sequence..." }]);
    try {
      const startTime = performance.now();
      const results = await onCompile();
      const endTime = performance.now();
      setExecTime(endTime - startTime);
      if (results && results.results) {
        const activeResult = results.results.find(r => r.filename === activeTab) || results.results[0];
        if (activeResult) {
          const updates = [];
          if (activeResult.success) {
            updates.push({ tag: "BUILD", msg: "Compilation successful [exit 0]" });
            updates.push({ tag: "RUN",   msg: "Executing binary..." });
            if (activeResult.runOutput) {
              activeResult.runOutput.split('\n').filter(l => l.trim()).forEach(line => {
                updates.push({ tag: "OUTPUT", msg: line });
              });
            }
          } else {
            updates.push({ tag: "BUILD", msg: "Compilation FAILED!" });
            if (activeResult.compileOutput) {
              activeResult.compileOutput.split('\n').filter(l => l.trim()).forEach(line => {
                updates.push({ tag: "ERR", msg: line });
              });
            }
          }
          updates.push({ tag: "SYS", msg: "Execution complete. Resources released." });
          setVisibleLines(prev => [...prev, ...updates]);
        }
      }
    } catch (error) {
      setVisibleLines(prev => [...prev, { tag: "ERR", msg: `Compiler Error: ${error.message}` }]);
    } finally {
      setIsCompiling(false);
    }
  }, [isCompiling, onCompile, activeTab]);

  // ── INTERACTIVE STREAMING (WebSocket) ────────────────────────────────────
  const runInteractive = useCallback((code) => {
    if (isCompiling || !code || code.trim().length < 5) return;

    if (activeWsRef.current) activeWsRef.current.close();

    setIsCompiling(true);
    setIsInteractive(true);
    activeInputHandlerRef.current = null;
    setPendingPrompt('');
    setVisibleLines([{ tag: "SYS", msg: "Connecting to execution engine..." }]);

    const ws = new WebSocket(getWsUrl('/ws/run'));
    activeWsRef.current = ws;

    // Buffer for partial output (no trailing \n yet) — this becomes the inline prompt
    let outputBuf = '';

    ws.onopen = () => ws.send(JSON.stringify({ type: "run", code }));

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        if (msg.type === 'log') {
          // Compile-phase output
          (msg.data || '').split('\n').filter(l => l.trim()).forEach(line => {
            setVisibleLines(prev => [...prev, {
              tag: /error/i.test(line) ? 'ERR' : 'BUILD',
              msg: line
            }]);
          });

        } else if (msg.type === 'output') {
          // Accumulate into buffer
          outputBuf += msg.data;

          // Split into complete lines + one incomplete tail
          const parts = outputBuf.split('\n');
          const completeLines = parts.slice(0, -1);
          outputBuf = parts[parts.length - 1]; // tail (no \n yet)

          // Flush complete lines to terminal
          if (completeLines.length > 0) {
            setVisibleLines(prev => [
              ...prev,
              ...completeLines.map(l => ({ tag: "RAW", msg: l }))
            ]);
          }

          // Show the incomplete tail as the inline prompt prefix
          // e.g. "Enter first number: " — this tells the user exactly what to type
          setPendingPrompt(outputBuf);

        } else if (msg.type === 'done') {
          // Flush remaining buffer
          if (outputBuf.trim()) {
            setVisibleLines(prev => [...prev, { tag: "RAW", msg: outputBuf }]);
            outputBuf = '';
          }
          const success = msg.data === 'success';
          setVisibleLines(prev => [...prev, {
            tag: "SYS",
            msg: success ? "Process exited normally [0]" : `Process terminated [${msg.data}]`
          }]);
          setIsCompiling(false);
          setIsInteractive(false);
          activeInputHandlerRef.current = null;
          setPendingPrompt('');
          activeWsRef.current = null;
        }
      } catch (e) {
        console.error("WS parse error:", e);
      }
    };

    ws.onerror = () => {
      setVisibleLines(prev => [...prev, { tag: "ERR", msg: "Execution engine connection failed. Is the backend running?" }]);
      setIsCompiling(false);
      setIsInteractive(false);
      activeInputHandlerRef.current = null;
      setPendingPrompt('');
    };

    ws.onclose = () => {
      activeInputHandlerRef.current = null;
      setIsCompiling(prev => {
        if (prev) {
          setIsInteractive(false);
          setPendingPrompt('');
        }
        return false;
      });
    };

    const sendInput = (data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "input", data }));
      }
    };
    activeInputHandlerRef.current = sendInput;
    return { sendInput };
  }, [isCompiling]);

  // ── PROJECT STREAMING (via App.jsx handler) ───────────────────────────────
  const runStreaming = useCallback(() => {
    if (isCompiling) return;
    setIsCompiling(true);
    setIsInteractive(true);
    setPendingPrompt('');
    setVisibleLines([{ tag: "RUN", msg: "Starting project execution..." }]);

    const handler = onRunProject((type, data) => {
      if (type === 'stdout' || type === 'output') {
        setVisibleLines(prev => [...prev, { tag: "RAW", msg: data }]);
      } else if (type === 'stderr' || type === 'error') {
        setVisibleLines(prev => [...prev, { tag: "ERR", msg: data }]);
      } else if (type === 'exit') {
        setVisibleLines(prev => [...prev, { tag: "SYS", msg: data }]);
        setIsCompiling(false);
        setIsInteractive(false);
        activeInputHandlerRef.current = null;
        setPendingPrompt('');
      }
    });
    if (handler?.sendInput) activeInputHandlerRef.current = handler.sendInput;
  }, [isCompiling, onRunProject]);

  // Send typed input to the running process
  const sendInput = useCallback((data) => {
    if (activeInputHandlerRef.current) {
      activeInputHandlerRef.current(data);
      // Echo input in terminal
      setVisibleLines(prev => [...prev, { tag: "IN", msg: data }]);
      setPendingPrompt('');
    }
  }, []);

  return {
    isCompiling,
    isInteractive,
    pendingPrompt,
    execTime,
    runBuild,
    runInteractive,
    runStreaming,
    sendInput,
    clearTerminal
  };
};
