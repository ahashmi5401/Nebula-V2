import React, { memo, useEffect, useRef, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Database, Layers, ArrowRight, RefreshCw, Cpu, Box, Hash } from 'lucide-react';
import { setMemorySnapshot } from '../../redux/features/docSlice';
import gsap from 'gsap';

const MemoryVisualizer = ({ codeToAnalyze }) => {
  const dispatch = useDispatch();
  const memory = useSelector(state => state.doc.memorySnapshot);
  const activeTab = useSelector(state => state.doc.activeTab);
  const fileContents = useSelector(state => state.doc.fileContents);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [hoveredNode, setHoveredNode] = useState(null);
  
  // Refs for coordinate tracking
  const containerRef = useRef(null);
  const nodeRefs = useRef({});
  const [lines, setLines] = useState([]);

  const handleManualAnalyze = async () => {
    const currentCode = codeToAnalyze || (activeTab ? fileContents[activeTab] : null);
    if (!currentCode || currentCode.trim().length < 5) return;
    setIsAnalyzing(true);
    try {
      const response = await fetch(`/api/analyze/memory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: currentCode })
      });
      const data = await response.json();
      dispatch(setMemorySnapshot(data));
    } catch (err) {
      console.error("Analysis Error:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Calculate line paths after render
  useEffect(() => {
    if (!memory || !containerRef.current) return;

    const timer = setTimeout(() => {
      const newLines = [];
      const containerRect = containerRef.current.getBoundingClientRect();

      memory.references.forEach((ref, idx) => {
        const fromEl = nodeRefs.current[ref.from];
        const toEl = nodeRefs.current[ref.to];

        if (fromEl && toEl) {
          const fromRect = fromEl.getBoundingClientRect();
          const toRect = toEl.getBoundingClientRect();

          const startX = fromRect.left - containerRect.left + fromRect.width;
          const startY = fromRect.top - containerRect.top + fromRect.height / 2;
          const endX = toRect.left - containerRect.left;
          const endY = toRect.top - containerRect.top + toRect.height / 2;

          // Create curved path
          const cp1x = startX + (endX - startX) / 2;
          const cp2x = startX + (endX - startX) / 2;
          
          newLines.push({
            id: `line-${idx}`,
            from: ref.from,
            to: ref.to,
            d: `M ${startX} ${startY} C ${cp1x} ${startY}, ${cp2x} ${endY}, ${endX} ${endY}`
          });
        }
      });
      setLines(newLines);
    }, 100);

    return () => clearTimeout(timer);
  }, [memory]);

  // Animation on value update
  const ValueDisplay = ({ value, isChanged }) => {
    const ref = useRef(null);
    useEffect(() => {
      if (isChanged) {
        gsap.fromTo(ref.current, 
          { backgroundColor: 'rgba(0, 243, 255, 0.3)', scale: 1.1 },
          { backgroundColor: 'transparent', scale: 1, duration: 0.5, ease: 'power2.out' }
        );
      }
    }, [value]);
    return <span ref={ref} style={{ padding: '2px 4px', borderRadius: '2px' }}>{value}</span>;
  };

  if (!memory || (!memory.stack.length && !memory.heap.length)) {
    return (
      <div className="empty-state" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0f172a' }}>
        <Cpu size={48} className="pulse" style={{ color: 'var(--cyan)', opacity: 0.3, marginBottom: '20px' }} />
        <p style={{ color: '#64748b', fontSize: '13px', fontFamily: 'monospace' }}>NEURAL_MEMORY_OFFLINE</p>
        <button onClick={handleManualAnalyze} className="btn-primary" style={{ marginTop: '20px' }}>
          {isAnalyzing ? <RefreshCw size={14} className="spin" /> : <RefreshCw size={14} />}
          INITIALIZE_SCAN
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="memory-visualizer-premium" style={{
      height: '100%',
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: '#0f172a',
      color: '#e2e8f0',
      fontFamily: '"JetBrains Mono", "Fira Code", monospace',
      overflow: 'hidden',
      position: 'relative'
    }}>
      {/* ── HEADER ─────────────────────────────────────────── */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        padding: '12px 20px', 
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        background: 'rgba(15, 23, 42, 0.8)',
        backdropFilter: 'blur(10px)',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Database size={16} color="var(--cyan)" />
          <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: 'var(--cyan)' }}>DIRECTED_MEMORY_GRAPH</span>
        </div>
        <button onClick={handleManualAnalyze} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px' }}>
          <RefreshCw size={14} className={isAnalyzing ? 'spin' : ''} />
          {isAnalyzing ? 'SCANNING...' : 'REFRESH'}
        </button>
      </div>

      {/* ── CONNECTION OVERLAY ─────────────────────────────── */}
      <svg style={{ 
        position: 'absolute', 
        top: 0, 
        left: 0, 
        width: '100%', 
        height: '100%', 
        pointerEvents: 'none', 
        zIndex: 5 
      }}>
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {lines.map(line => (
          <path
            key={line.id}
            d={line.d}
            fill="none"
            stroke={hoveredNode === line.from || hoveredNode === line.to ? 'var(--cyan)' : 'rgba(0, 243, 255, 0.15)'}
            strokeWidth={hoveredNode === line.from || hoveredNode === line.to ? '2' : '1.5'}
            strokeDasharray="1000"
            strokeDashoffset="0"
            style={{ 
              transition: 'stroke 0.3s, stroke-width 0.3s',
              filter: hoveredNode === line.from || hoveredNode === line.to ? 'url(#glow)' : 'none',
              opacity: hoveredNode && (hoveredNode !== line.from && hoveredNode !== line.to) ? 0.2 : 1
            }}
            className="pointer-line"
          />
        ))}
      </svg>

      {/* ── MAIN LAYOUT ────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', padding: '24px', flex: 1, overflowY: 'auto' }}>
        
        {/* STACK PANEL */}
        <div className="memory-panel stack-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', opacity: 0.6 }}>
            <Layers size={14} />
            <span style={{ fontSize: '10px', fontWeight: 'bold' }}>STACK_FRAME</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {memory.stack.map((item) => (
              <div 
                key={item.id}
                ref={el => nodeRefs.current[item.id] = el}
                onMouseEnter={() => setHoveredNode(item.id)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ 
                  background: 'rgba(30, 41, 59, 0.5)', 
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: '8px',
                  padding: '12px',
                  position: 'relative',
                  backdropFilter: 'blur(5px)',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: hoveredNode === item.id ? 'translateX(5px)' : 'none',
                  boxShadow: hoveredNode === item.id ? '0 4px 20px rgba(0, 243, 255, 0.1)' : 'none',
                  borderColor: hoveredNode === item.id ? 'rgba(0, 243, 255, 0.3)' : 'rgba(255,255,255,0.05)',
                  opacity: hoveredNode && hoveredNode !== item.id && hoveredNode !== item.pointerTarget ? 0.4 : 1
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ color: 'var(--cyan)', fontWeight: 'bold', fontSize: '12px' }}>{item.name}</span>
                    <span style={{ color: '#475569', fontSize: '9px', marginTop: '2px' }}>{item.type}</span>
                  </div>
                  <span style={{ color: '#475569', fontSize: '9px' }}>{item.address}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
                   <Hash size={10} color="#475569" />
                   <ValueDisplay value={item.value} isChanged={true} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* HEAP PANEL */}
        <div className="memory-panel heap-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', opacity: 0.6 }}>
            <Box size={14} />
            <span style={{ fontSize: '10px', fontWeight: 'bold' }}>HEAP_OBJECTS</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {memory.heap.map((item) => (
              <div 
                key={item.id}
                ref={el => nodeRefs.current[item.id] = el}
                onMouseEnter={() => setHoveredNode(item.id)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ 
                  background: 'rgba(76, 29, 149, 0.1)', 
                  border: '1px solid rgba(139, 92, 246, 0.2)',
                  borderRadius: '12px',
                  padding: '12px',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: hoveredNode === item.id ? '0 0 20px rgba(139, 92, 246, 0.2)' : 'none',
                  opacity: hoveredNode && hoveredNode !== item.id && !lines.find(l => (l.from === hoveredNode && l.to === item.id) || (l.to === hoveredNode && l.from === item.id)) ? 0.4 : 1
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#a78bfa', fontSize: '11px', fontWeight: 'bold' }}>{item.name}</span>
                  <span style={{ color: '#4c1d95', fontSize: '9px' }}>{item.address}</span>
                </div>
                <div style={{ fontSize: '10px', color: '#cbd5e1' }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .memory-visualizer-premium::-webkit-scrollbar { width: 4px; }
        .memory-visualizer-premium::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .pulse { animation: pulse 2s ease-in-out infinite; }
        @keyframes pulse { 0% { opacity: 0.3; } 50% { opacity: 0.6; } 100% { opacity: 0.3; } }
        
        .pointer-line {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: draw 0.8s ease-out forwards;
        }
        @keyframes draw {
          to { stroke-dashoffset: 0; }
        }
      `}</style>
    </div>
  );
};

export default memo(MemoryVisualizer);
