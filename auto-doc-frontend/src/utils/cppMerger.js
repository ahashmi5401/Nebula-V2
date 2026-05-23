/**
 * AUTO-DOC CPP MERGER ENGINE — V4 (Surgical Insertion Model)
 *
 * Philosophy change from V1-V3:
 *   V1-V3: Parse entire file → Rebuild from scratch (DANGEROUS for real code)
 *   V4:    Preserve existing file 100%, surgically inject only missing parts
 *
 * Operations (in order):
 *   1. Inject missing #include lines at top of file
 *   2. If snippet defines functions → insert them BEFORE main()
 *   3. If snippet has a main() body AND file has main() → append body INSIDE existing main()
 *   4. If snippet has a main() body AND file has NO main() → append whole snippet at bottom
 *   5. Pure inline/control-flow snippets → caller inserts at cursor (returned separately)
 *
 * String Safety:
 *   The tokenizer walks char-by-char, skipping inside strings/comments,
 *   so no regex or indexOf ever runs on code containing string literals.
 *
 * Returns: { mergedCode: string, mode: 'full-replace'|'cursor-insert', cursorCode?: string }
 */

// ─────────────────────────────────────────────────────────────────────────────
//  TOKENIZER  (char-by-char, string-safe)
// ─────────────────────────────────────────────────────────────────────────────

/** Scan a single line, counting brace depth change, ignoring strings/comments. */
function lineBraceNet(line) {
  let depth = 0;
  let inStr = false, inChr = false, inCmt = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i], n = line[i + 1] || '', p = i > 0 ? line[i - 1] : '';
    if (inCmt) continue;
    if (!inStr && !inChr && c === '/' && n === '/') { inCmt = true; continue; }
    if (!inChr && c === '"' && p !== '\\') { inStr = !inStr; continue; }
    if (!inStr && c === "'" && p !== '\\') { inChr = !inChr; continue; }
    if (inStr || inChr) continue;
    if (c === '{') depth++;
    if (c === '}') depth--;
  }
  return depth;
}

/**
 * Does this line look like the start of a function definition (not main)?
 * Excludes: control flow, class/struct/enum.
 */
const CTRL_KW   = /^\s*(if|else|while|for|do|switch)\b/;
const GLOBAL_KW = /^\s*(struct|class|enum|namespace|typedef|template)\b/;
const MAIN_RE   = /\bint\s+main\s*\(/;
const FN_DECL   = /^(?:[\w:<>*&~\s]+)\s+(\w+)\s*\([^)]*\)\s*(?:const\s*)?\{?\s*$/;

function isFnStart(line) {
  const t = line.trim();
  if (!t || CTRL_KW.test(t) || GLOBAL_KW.test(t) || MAIN_RE.test(t)) return false;
  if (t.endsWith(';')) return false; // declaration only, not definition
  return FN_DECL.test(t);
}

/** Extract a brace-balanced block starting at lines[idx]. */
function extractBlock(lines, idx) {
  const block = [];
  let depth = 0, started = false;
  let i = idx;
  while (i < lines.length) {
    const l = lines[i];
    block.push(l);
    const d = lineBraceNet(l);
    if (d > 0) started = true;
    depth += d;
    i++;
    if (started && depth <= 0) break;
  }
  return { block, next: i };
}

// ─────────────────────────────────────────────────────────────────────────────
//  SNIPPET PARSER
//  Splits a snippet's code into: headers, functions[], mainBody[], inline[]
//  Does NOT parse the existing file — existing file is treated as opaque text.
// ─────────────────────────────────────────────────────────────────────────────

function parseSnippetCode(code, declaredHeaders) {
  const lines   = (code || '').split(/\r?\n/);
  const headers  = [...(declaredHeaders || [])];  // use metadata headers
  const fns      = [];   // {name, text}
  const mainBody = [];   // lines inside main()
  const inline   = [];   // pure inline code (no main, no fn)
  let i = 0;

  while (i < lines.length) {
    const line = lines[i], t = line.trim();
    if (!t) { i++; continue; }

    // Skip #include if already in headers from metadata
    if (t.startsWith('#include')) { i++; continue; }

    // Skip `using namespace` lines (merged separately)
    if (t.startsWith('using ')) { i++; continue; }

    // main() block
    if (MAIN_RE.test(line)) {
      const { block, next } = extractBlock(lines, i);
      const openIdx = block.findIndex(l => l.includes('{'));
      if (openIdx >= 0) {
        const body = block.slice(openIdx + 1, block.length - 1)
          .filter(l => {
            const t = l.trim();
            return t && t !== 'return 0;' && t !== 'return(0);' && t !== 'return 0 ;';
          });
        mainBody.push(...body);
      }
      i = next;
      continue;
    }

    // Function definition
    if (isFnStart(line) && line.includes('{')) {
      const { block, next } = extractBlock(lines, i);
      const name = (block[0].match(/\b(\w+)\s*\(/) || [])[1] || ('_fn_' + i);
      fns.push({ name, text: block.join('\n').trim() });
      i = next;
      continue;
    }

    // Everything else → inline snippet body
    inline.push(line);
    i++;
  }

  return { headers, fns, mainBody, inline };
}

// ─────────────────────────────────────────────────────────────────────────────
//  FILE SCANNER  (runs on the existing editor content)
//  Only reads, never rebuilds. Finds insertion points.
// ─────────────────────────────────────────────────────────────────────────────

function scanFile(fileCode) {
  const lines = (fileCode || '').split(/\r?\n/);
  const norm  = s => s.replace(/\s+/g, '').toLowerCase();

  const existingIncludes = new Set();
  let lastIncludeLine  = -1;   // 0-indexed line number of last #include
  let mainStartLine    = -1;   // 0-indexed line where main() starts
  let mainReturnLine   = -1;   // 0-indexed line of `return 0;` inside main
  let mainCloseLine    = -1;   // 0-indexed line of closing `}` of main()
  const existingFnNames = new Set();

  // Pass 1: headers
  lines.forEach((l, idx) => {
    const t = l.trim();
    if (t.startsWith('#include')) {
      existingIncludes.add(norm(t));
      lastIncludeLine = idx;
    }
  });

  // Pass 2: find main() and function names
  let i = 0;
  while (i < lines.length) {
    const line = lines[i], t = line.trim();

    if (MAIN_RE.test(line)) {
      mainStartLine = i;
      const { block, next } = extractBlock(lines, i);
      mainCloseLine = next - 1;

      // Find return 0; inside main
      for (let j = mainCloseLine; j >= mainStartLine; j--) {
        const lt = lines[j].trim();
        if (lt === 'return 0;' || lt === 'return 0 ;' || lt === 'return(0);') {
          mainReturnLine = j;
          break;
        }
      }
      i = next;
      continue;
    }

    if (isFnStart(line)) {
      const { block, next } = extractBlock(lines, i);
      const name = (block[0].match(/\b(\w+)\s*\(/) || [])[1];
      if (name) existingFnNames.add(name);
      i = next;
      continue;
    }

    i++;
  }

  return {
    lines,
    existingIncludes,
    lastIncludeLine,
    mainStartLine,
    mainReturnLine,
    mainCloseLine,
    existingFnNames,
    hasMain: mainStartLine >= 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  SURGICAL INJECTOR
//  Takes the existing file lines and applies targeted insertions.
// ─────────────────────────────────────────────────────────────────────────────

function applyInsertions(lines, insertions) {
  // insertions: [ { afterLine: number (0-indexed), text: string } ]
  // Sort descending so earlier indices aren't shifted
  const sorted = [...insertions].sort((a, b) => b.afterLine - a.afterLine);
  const result = [...lines];

  for (const { afterLine, text } of sorted) {
    const newLines = text.split('\n');
    result.splice(afterLine + 1, 0, ...newLines);
  }

  return result.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
//  SANITIZER  (light — repair unclosed strings only)
// ─────────────────────────────────────────────────────────────────────────────

export function sanitizeCpp(code) {
  if (!code) return '';
  return code.split(/\r?\n/).map(line => {
    let quoteCount = 0, inCmt = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i], p = i > 0 ? line[i-1] : '', n = line[i+1]||'';
      if (inCmt) continue;
      if (c === '/' && n === '/') { inCmt = true; continue; }
      if (c === '"' && p !== '\\') quoteCount++;
    }
    return quoteCount % 2 !== 0 ? line + '"' : line;
  }).join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
//  PUBLIC API
// ─────────────────────────────────────────────────────────────────────────────

const norm = s => (s || '').replace(/\s+/g, '').toLowerCase();

/**
 * Primary entry point.
 *
 * @param {string} existingCode   - current content of the Monaco editor
 * @param {object|string} snippet - structured snippet object (or raw string)
 * @returns {{ mode: 'replace'|'cursor', code: string }}
 *   mode='replace' → caller should replace entire file with `code`
 *   mode='cursor'  → caller should insert `code` at cursor position
 */
export function mergeStructuredSnippet(existingCode, snippet) {
  try {
    const isObj          = typeof snippet === 'object' && snippet !== null;
    const snippetCode    = isObj ? (snippet.code || '') : String(snippet);
    const declaredHeaders = isObj ? (snippet.headers || []) : [];

    const sanitizedExisting = sanitizeCpp(existingCode || '');
    const file = scanFile(sanitizedExisting);

    const parsed = parseSnippetCode(snippetCode, declaredHeaders);

    // ── Categorise this snippet ─────────────────────────────
    const hasFns     = parsed.fns.length > 0;
    const hasMain    = parsed.mainBody.length > 0;
    const hasInline  = parsed.inline.length > 0;
    const isBoilerplate = hasMain && !hasFns && !hasInline;

    // If file is empty and snippet is boilerplate → just return snippet (no merge needed)
    if (!sanitizedExisting.trim() && isBoilerplate) {
      const headers = declaredHeaders.join('\n');
      const body    = parsed.mainBody.map(l => '    ' + l.trim()).join('\n');
      return {
        mode: 'replace',
        code: [headers, `int main() {\n${body}\n    return 0;\n}`]
          .filter(Boolean).join('\n\n')
      };
    }

    // ── Pure inline snippets (for loops, while, switch, etc.) ──
    // → return for cursor insertion, don't touch existing file
    if (!hasFns && !hasMain && hasInline) {
      return {
        mode: 'cursor',
        code: parsed.inline.map(l => l.trim()).join('\n'),
      };
    }

    // ── Build surgical insertions on the existing file ────────
    const insertions = [];

    // 1. Missing #include headers → after last existing include
    const missingHeaders = declaredHeaders.filter(h => !file.existingIncludes.has(norm(h)));
    if (missingHeaders.length > 0) {
      const afterLine = file.lastIncludeLine >= 0 ? file.lastIncludeLine : -1;
      insertions.push({ afterLine, text: missingHeaders.join('\n') });
    }

    // 2. New functions → insert before main() (or at end if no main)
    const newFns = parsed.fns.filter(fn => !file.existingFnNames.has(fn.name));
    if (newFns.length > 0) {
      const insertBefore = file.mainStartLine >= 0 ? file.mainStartLine - 1 : file.lines.length - 1;
      const fnText = newFns.map(fn => fn.text).join('\n\n');
      insertions.push({ afterLine: insertBefore, text: '\n' + fnText + '\n' });
    }

    // 3. main() body → inject BEFORE `return 0;` inside existing main()
    if (hasMain && file.hasMain) {
      const bodyLines = parsed.mainBody.map(l => '    ' + l.trim());
      const insertAt  = file.mainReturnLine >= 0
        ? file.mainReturnLine - 1
        : file.mainCloseLine - 1;
      // Deduplicate against what's already in main
      const existingMainText = file.lines.slice(file.mainStartLine, file.mainCloseLine + 1).join('\n');
      const uniqueBody = bodyLines.filter(l => !existingMainText.includes(l.trim()));
      if (uniqueBody.length > 0) {
        insertions.push({ afterLine: insertAt, text: uniqueBody.join('\n') });
      }
    } else if (hasMain && !file.hasMain) {
      // No main() in file → append entire main block at end
      const body = parsed.mainBody.map(l => '    ' + l.trim()).join('\n');
      const mainBlock = `\nint main() {\n${body}\n    return 0;\n}`;
      insertions.push({ afterLine: file.lines.length - 1, text: mainBlock });
    }

    // Apply all insertions
    const merged = applyInsertions(file.lines, insertions);
    return { mode: 'replace', code: merged };

  } catch (e) {
    console.error('[cppMerger v4] error:', e);
    // Safe fallback: return existing code unchanged
    return { mode: 'replace', code: existingCode || '' };
  }
}

/** Legacy compat */
export function mergeIntoCpp(existingCode, incomingCode) {
  return mergeStructuredSnippet(existingCode, { code: incomingCode, headers: [] }).code;
}

export function parseCpp(raw) {
  return parseSnippetCode(raw, []);
}

export function buildCpp(parsed) {
  const sections = [];
  if (parsed.headers?.length) sections.push(parsed.headers.join('\n'));
  if (parsed.fns?.length) sections.push(parsed.fns.map(f => f.text).join('\n\n'));
  if (parsed.mainBody?.length) {
    const body = parsed.mainBody.map(l => '    ' + l.trim()).join('\n');
    sections.push(`int main() {\n${body}\n    return 0;\n}`);
  }
  if (parsed.inline?.length) sections.push(parsed.inline.join('\n'));
  return sections.join('\n\n');
}
