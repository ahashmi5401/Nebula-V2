import React, { useRef, useEffect, memo, useState, useCallback } from 'react';
import { Minimize2, Trash2, Play, Database, Eye, FileText } from 'lucide-react';
import MemoryVisualizer from './MemoryVisualizer';

const TerminalPanel = ({
  visibleLines,
  onClear,
  isBottomOpen,
  setIsBottomOpen,
  isCompiling,
  isInteractive,
  pendingPrompt,
  onRun,
  execTime,
  onSnapshot,
  onPreview,
  onReport,
  onInput
}) => {
  const terminalRef = useRef(null);
  const inputRef    = useRef(null);
  const [activeMode, setActiveMode] = useState('TERMINAL');
  const [currentInput, setCurrentInput] = useState('');

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [visibleLines, pendingPrompt]);

  useEffect(() => {
    if (isInteractive && isCompiling && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isInteractive, isCompiling]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = currentInput;
      if (onInput) {
        onInput(val);
        setCurrentInput('');
      }
    }
  }, [currentInput, onInput]);

  if (!isBottomOpen) return null;

  const renderLine = (line, i) => {
    if (line.tag === 'RAW') {
      return (
        <div key={i} style={{ padding: '1px 0', lineHeight: '1.6' }}>
          <span style={{ color: '#e2e8f0', whiteSpace: 'pre', fontFamily: 'inherit' }}>
            {line.msg}
          </span>
        </div>
      );
    }
    if (line.tag === 'IN') {
      return (
        <div key={i} style={{ padding: '1px 0', lineHeight: '1.6' }}>
          <span style={{ color: '#00f3ff', whiteSpace: 'pre', fontFamily: 'inherit' }}>
            {line.msg}
          </span>
        </div>
      );
    }
    const tagColors = {
      ERR:    '#ff4d6d',
      BUILD:  '#ffd166',
      SYS:    '#475569',
      RUN:    '#06d6a0',
      OUTPUT: '#a8dadc',
      RECON:  '#9d4edd',
      LOAD:   '#00f3ff',
    };
    const c = tagColors[line.tag] || '#64748b';
    return (
      <div key={i} style={{ padding: '1px 0', display: 'flex', gap: '8px', alignItems: 'baseline', lineHeight: '1.6' }}>
        <span style={{
          color: c, fontSize: '9px', fontWeight: '700', letterSpacing: '0.5px',
          background: `${c}18`, border: `1px solid ${c}33`,
          padding: '1px 5px', borderRadius: '3px', flexShrink: 0
        }}>
          {line.tag}
        </span>
        <span style={{ color: line.tag === 'ERR' ? '#ff4d6d' : '#94a3b8', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {line.msg}
        </span>
      </div>
    );
  };

  return (
    <div style={{
      height: '300px', borderTop: '1px solid rgba(255,255,255,0.07)',
      display: 'flex', flexDirection: 'column',
      background: '#0b0f1a', fontFamily: '"JetBrains Mono","Fira Code",monospace', fontSize: '12px'
    }}>

      {/* ── Header ─────────────────────────────────────────── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '4px 14px', borderBottom: '1px solid rgba(255,255,255,0.05)',
        flexShrink: 0, background: '#0d1117'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {['TERMINAL', 'MEMORY'].map(tab => (
            <span key={tab} onClick={() => setActiveMode(tab)} style={{
              cursor: 'pointer', fontSize: '10px', fontWeight: '700', letterSpacing: '1.5px',
              color: activeMode === tab ? '#00f3ff' : '#475569',
              borderBottom: activeMode === tab ? '1px solid #00f3ff' : '1px solid transparent',
              paddingBottom: '2px', transition: 'color 0.2s'
            }}>{tab}</span>
          ))}
          {isInteractive && isCompiling && (
            <span style={{ fontSize: '9px', color: '#00f3ff', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#00f3ff', display: 'inline-block', animation: 'pulse 1.2s ease-in-out infinite' }} />
              RUNNING
            </span>
          )}
          {execTime && !isCompiling && (
            <span style={{ fontSize: '9px', color: '#334155' }}>{execTime.toFixed(1)}ms</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <button onClick={onSnapshot} title="Snapshot" style={iconBtn}><Database size={12} /></button>
          <button onClick={onPreview}  title="Preview"  style={iconBtn}><Eye      size={12} /></button>
          <button onClick={onReport}   title="Report"   style={{ ...iconBtn, color: '#06d6a0' }}><FileText size={12} /></button>
          <div style={{ width: 1, height: 14, background: 'rgba(255,255,255,0.07)', margin: '0 4px' }} />
          <button onClick={onRun} disabled={isCompiling} title="Run" style={{ ...iconBtn, color: isCompiling ? '#334155' : '#06d6a0' }}>
            <Play size={11} />
          </button>
          <button onClick={onClear}                  style={iconBtn}><Trash2   size={11} /></button>
          <button onClick={() => setIsBottomOpen(false)} style={iconBtn}><Minimize2 size={11} /></button>
        </div>
      </div>

      {/* ── Body ───────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {activeMode === 'TERMINAL' ? (<>
          {/* Output area */}
          <div ref={terminalRef} onClick={() => inputRef.current?.focus()}
            style={{ flex: 1, overflowY: 'auto', padding: '10px 14px', cursor: 'text' }}>
            {visibleLines.length === 0 && !pendingPrompt ? (
              <span style={{ color: '#334155' }}>Press ▶ Run to compile and execute...</span>
            ) : (
              visibleLines.map((line, i) => renderLine(line, i))
            )}

            {/* Pending prompt + inline input: exactly like VS Code */}
            {isInteractive && isCompiling && (
              <div style={{ display: 'flex', alignItems: 'center', marginTop: '1px' }}>
                {/* Show program's prompt (e.g. "Enter first number: ") */}
                {pendingPrompt && (
                  <span style={{ color: '#e2e8f0', whiteSpace: 'pre', flexShrink: 0 }}>
                    {pendingPrompt}
                  </span>
                )}
                {/* Inline cursor input — user types right here */}
                <input
                  ref={inputRef}
                  type="text"
                  value={currentInput}
                  onChange={e => setCurrentInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoFocus
                  style={{
                    flex: 1, minWidth: '80px',
                    background: 'transparent', border: 'none', outline: 'none',
                    color: '#00f3ff', caretColor: '#00f3ff',
                    fontFamily: 'inherit', fontSize: 'inherit'
                  }}
                />
              </div>
            )}
          </div>
        </>) : (
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <MemoryVisualizer />
          </div>
        )}
      </div>
    </div>
  );
};

const iconBtn = {
  background: 'transparent', border: 'none', color: '#475569',
  cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '3px'
};

export default memo(TerminalPanel);
