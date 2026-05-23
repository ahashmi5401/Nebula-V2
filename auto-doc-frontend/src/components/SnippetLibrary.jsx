import React, { useState, useRef, useEffect } from 'react';
import { CPP_SNIPPETS } from '../utils/snippets';
import { Search, Cpu, Layers, Terminal, X, Copy, Zap, Info, ArrowRight, CheckSquare } from 'lucide-react';

const SnippetLibrary = ({ isOpen, onClose, onInsert, theme }) => {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const scrollRef = useRef(null);
  const accentColor = theme?.primary || '#00f3ff';

  const filtered = CPP_SNIPPETS.filter(s =>
    s.title.toLowerCase().includes(search.toLowerCase()) ||
    s.description.toLowerCase().includes(search.toLowerCase()) ||
    s.id.toLowerCase().includes(search.toLowerCase())
  );

  const handleCopy = (e, code, id) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Mouse-drag scroll (does NOT block wheel or touchpad)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let isDown = false, startY = 0, scrollTop = 0;

    const onDown = (e) => {
      // Only trigger on direct click on the container, not on buttons/cards
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      isDown = true;
      startY = e.clientY;
      scrollTop = el.scrollTop;
      el.style.cursor = 'grabbing';
      el.style.userSelect = 'none';
    };
    const onUp = () => {
      isDown = false;
      el.style.cursor = 'default';
      el.style.userSelect = '';
    };
    const onMove = (e) => {
      if (!isDown) return;
      // Do NOT call e.preventDefault() — that would block native wheel/touchpad
      const delta = (e.clientY - startY) * 1.6;
      el.scrollTop = scrollTop - delta;
    };

    el.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    return () => {
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
    };
  }, [isOpen]);

  return (
    <aside style={{
      width: isOpen ? '300px' : '0',
      minWidth: isOpen ? '300px' : '0',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--bg-surface)',
      borderRight: isOpen ? `1px solid ${accentColor}20` : 'none',
      overflow: 'hidden',
      transition: 'width 0.35s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
      zIndex: 20,
      position: 'relative'
    }}>
      {/* Accent glow top-right */}
      <div style={{
        position: 'absolute', top: 0, right: 0, width: '180px', height: '180px',
        background: `radial-gradient(circle, ${accentColor}12 0%, transparent 70%)`,
        pointerEvents: 'none', zIndex: 0
      }} />

      {/* Header */}
      <div style={{
        padding: '14px 16px 10px',
        borderBottom: `1px solid rgba(255,255,255,0.05)`,
        display: 'flex', flexDirection: 'column', gap: '10px',
        flexShrink: 0, position: 'relative', zIndex: 1
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '28px', height: '28px', borderRadius: '8px',
              background: `${accentColor}20`, border: `1px solid ${accentColor}40`,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Zap size={14} style={{ color: accentColor }} />
            </div>
            <div>
              <div style={{ fontSize: '11px', fontWeight: '900', color: '#fff', letterSpacing: '1px', whiteSpace: 'nowrap' }}>CODE_GEN_V3</div>
              <div style={{ fontSize: '8px', color: accentColor, fontWeight: 'bold', opacity: 0.7 }}>C++17 SNIPPETS</div>
            </div>
          </div>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: '#555', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px',
            borderRadius: '4px', transition: 'color 0.2s'
          }}
            onMouseEnter={e => e.currentTarget.style.color = '#ff4d4d'}
            onMouseLeave={e => e.currentTarget.style.color = '#555'}
          >
            <X size={14} />
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search size={11} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#555' }} />
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px',
              padding: '8px 8px 8px 28px', color: '#fff', fontSize: '10px',
              fontFamily: 'var(--font-mono)', outline: 'none', transition: 'border-color 0.2s'
            }}
            onFocus={e => e.target.style.borderColor = accentColor}
            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.06)'}
          />
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <span style={{ fontSize: '8px', padding: '2px 6px', borderRadius: '3px', background: 'rgba(255,255,255,0.03)', color: '#555', fontWeight: 'bold' }}>
            {filtered.length} RESULTS
          </span>
        </div>
      </div>

      {/* Scrollable Cards */}
      <div
        ref={scrollRef}
        className="snippet-sidebar-scroll"
        style={{
          flex: 1,
          overflowY: 'scroll',    /* always show scrollbar track */
          overflowX: 'hidden',
          padding: '10px',
          position: 'relative',
          zIndex: 1,
          scrollBehavior: 'smooth',
          WebkitOverflowScrolling: 'touch'  /* smooth inertia on Mac/iPad */
        }}
      >
        {filtered.map(snippet => {
          const isAlgo = snippet.id.includes('algo');
          const isSTL = snippet.id.includes('stl');
          const tagColor = isAlgo ? '#ff9d00' : isSTL ? '#9d00ff' : accentColor;

          return (
            <div
              key={snippet.id}
              onClick={() => onInsert(snippet)}
              className="snip-card"
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.04)',
                borderRadius: '12px', padding: '12px',
                marginBottom: '8px', cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'relative', overflow: 'hidden'
              }}
            >
              {/* Left accent bar */}
              <div className="snip-card-bar" style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: '2px',
                background: tagColor, opacity: 0, transition: 'opacity 0.2s'
              }} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '8px', color: tagColor, fontWeight: '900', letterSpacing: '0.5px' }}>
                  {snippet.id.split('_')[0].toUpperCase()}
                </span>
                <button
                  onClick={e => handleCopy(e, snippet.code, snippet.id)}
                  style={{
                    background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px',
                    color: copiedId === snippet.id ? accentColor : '#444', transition: 'color 0.2s'
                  }}
                >
                  {copiedId === snippet.id ? <CheckSquare size={10} /> : <Copy size={10} />}
                </button>
              </div>

              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff', marginBottom: '3px' }}>{snippet.title}</div>
              <div style={{ fontSize: '9px', color: '#666', lineHeight: '1.4', marginBottom: '8px' }}>{snippet.description}</div>

              <div style={{
                background: 'rgba(0,0,0,0.3)', padding: '6px 8px', borderRadius: '6px',
                fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#555',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }}>
                  {snippet.code.split('\n').find(l => l.trim().length > 0)}
                </span>
                <ArrowRight size={9} style={{ opacity: 0.3, flexShrink: 0 }} />
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 16px' }}>
            <Info size={24} style={{ color: '#222', marginBottom: '10px' }} />
            <div style={{ color: '#444', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>NO RESULTS</div>
          </div>
        )}
      </div>

      <style>{`
        .snip-card:hover {
          background: rgba(255,255,255,0.05) !important;
          border-color: ${accentColor}30 !important;
          transform: translateX(3px);
        }
        .snip-card:hover .snip-card-bar {
          opacity: 1 !important;
        }
        .snip-card:active {
          transform: scale(0.98);
        }
        .snippet-sidebar-scroll::-webkit-scrollbar { width: 4px; }
        .snippet-sidebar-scroll::-webkit-scrollbar-track { background: transparent; }
        .snippet-sidebar-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.08);
          border-radius: 10px;
        }
        .snippet-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: ${accentColor}60;
        }
      `}</style>
    </aside>
  );
};

export default SnippetLibrary;
