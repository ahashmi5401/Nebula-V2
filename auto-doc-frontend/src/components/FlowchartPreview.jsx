import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Maximize2, Cpu, Share2, Info, Maximize } from 'lucide-react';

const FlowchartPreview = ({ chartDefinition, theme }) => {
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const accentColor = theme?.primary || '#00f3ff';
  const secondaryColor = theme?.secondary || '#9d00ff';

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      themeVariables: {
        primaryColor: '#1a1a1f',
        primaryTextColor: '#fff',
        primaryBorderColor: accentColor,
        lineColor: accentColor,
        secondaryColor: secondaryColor,
        tertiaryColor: '#111',
        fontSize: '12px',
        fontFamily: 'var(--font-mono)'
      },
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: 'basis',
        padding: 20,
        nodeSpacing: 40,
        rankSpacing: 60
      },
      securityLevel: 'loose',
    });
  }, [accentColor, secondaryColor]);

  useEffect(() => {
    if (chartDefinition && containerRef.current) {
      const renderChart = async () => {
        try {
          const id = 'mermaid-chart-' + Math.random().toString(36).substr(2, 9);
          const { svg } = await mermaid.render(id, chartDefinition);
          if (containerRef.current) {
            containerRef.current.innerHTML = svg;
            // Apply custom styles to SVG
            const svgEl = containerRef.current.querySelector('svg');
            if (svgEl) {
              svgEl.style.width = 'auto';
              svgEl.style.height = 'auto';
              svgEl.style.maxWidth = '100%';
              svgEl.style.minWidth = '400px';
              svgEl.style.display = 'block';
              svgEl.style.margin = '0 auto';
              svgEl.style.filter = `drop-shadow(0 0 10px ${accentColor}20)`;
            }
          }
        } catch (err) {
          console.error("Mermaid render failed:", err);
          if (containerRef.current) {
            containerRef.current.innerHTML = `<div style="color: #ff4d4d; font-size: 11px; padding: 20px;">Unable to parse logic map. Please check your C++ syntax.</div>`;
          }
        }
      };
      renderChart();
    }
  }, [chartDefinition, accentColor]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let isDown = false;
    let startX;
    let scrollLeft;
    let startY;
    let scrollTop;

    const onMouseDown = (e) => {
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      isDown = true;
      el.style.cursor = 'grabbing';
      startX = e.pageX - el.offsetLeft;
      startY = e.pageY - el.offsetTop;
      scrollLeft = el.scrollLeft;
      scrollTop = el.scrollTop;
    };

    const onMouseLeave = () => {
      isDown = false;
      el.style.cursor = 'grab';
    };

    const onMouseUp = () => {
      isDown = false;
      el.style.cursor = 'grab';
    };

    const onMouseMove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - el.offsetLeft;
      const walkX = (x - startX) * 1.5;
      el.scrollLeft = scrollLeft - walkX;

      const y = e.pageY - el.offsetTop;
      const walkY = (y - startY) * 1.5;
      el.scrollTop = scrollTop - walkY;
    };

    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('mouseleave', onMouseLeave);
    el.addEventListener('mouseup', onMouseUp);
    el.addEventListener('mousemove', onMouseMove);

    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('mouseleave', onMouseLeave);
      el.removeEventListener('mouseup', onMouseUp);
      el.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  const handleRecenter = () => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = 0;
      containerRef.current.scrollTop = 0;
    }
  };

  return (
    <div className="flowchart-preview" style={{ 
      width: '100%', 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: '#0d0d0f',
      position: isFullscreen ? 'fixed' : 'relative',
      top: isFullscreen ? 0 : 'auto',
      left: isFullscreen ? 0 : 'auto',
      width: isFullscreen ? '100vw' : '100%',
      zIndex: isFullscreen ? 1000000 : 1,
      transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
      boxShadow: isFullscreen ? '0 0 100px rgba(0,0,0,0.9)' : 'none'
    }}>
      {/* Premium Header */}
      <div style={{ 
        padding: '12px 24px', 
        background: 'rgba(13, 13, 15, 0.8)', 
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ padding: '6px', borderRadius: '8px', background: `${accentColor}15`, border: `1px solid ${accentColor}30` }}>
            <Cpu size={14} style={{ color: accentColor }} />
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#fff', fontWeight: '900', letterSpacing: '1px', textTransform: 'uppercase' }}>
              Neural Logic Map <span style={{ color: accentColor }}>V2</span>
            </span>
          </div>
        </div>
        
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={handleRecenter}
            style={{ 
              background: 'transparent', 
              border: '1px solid rgba(255,255,255,0.1)', 
              color: '#888', 
              borderRadius: '4px', 
              padding: '4px 10px', 
              fontSize: '9px', 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            <Maximize size={10} /> RE_CENTER
          </button>
          <div style={{ width: '1px', height: '14px', background: '#333', margin: '0 4px' }}></div>
          <button 
            onClick={() => setIsFullscreen(!isFullscreen)}
            style={{ 
              background: `${accentColor}20`, 
              border: `1px solid ${accentColor}40`, 
              color: accentColor, 
              borderRadius: '6px', 
              padding: '6px 12px', 
              fontSize: '9px', 
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            <Maximize2 size={10} /> {isFullscreen ? 'EXIT_FULLSCREEN' : 'FULLSCREEN'}
          </button>
        </div>
      </div>

      {/* Main Map Area */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {/* Background Grid Pattern */}
        <div style={{ 
          position: 'absolute', 
          inset: 0, 
          backgroundImage: `radial-gradient(circle at 1px 1px, ${accentColor}15 1px, transparent 0)`,
          backgroundSize: '32px 32px',
          pointerEvents: 'none'
        }}></div>

        <div 
          ref={containerRef} 
          className="mermaid-render-area custom-scrollbar"
          style={{ 
            width: '100%',
            height: '100%', 
            padding: '60px', 
            overflow: 'auto',
            cursor: 'grab',
            display: 'block',
            position: 'relative'
          }}
        />
      </div>

      {/* Footer Info */}
      <div style={{ 
        padding: '8px 20px', 
        background: 'rgba(0,0,0,0.2)', 
        borderTop: '1px solid rgba(255, 255, 255, 0.03)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ fontSize: '9px', color: '#444', fontWeight: 'bold', letterSpacing: '1px' }}>
          CORE: <span style={{ color: '#666' }}>LLM-PARSER-PRO</span>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9px', color: '#444' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00ff44' }}></div> LIVE SYNC
          </div>
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.1);
        }
        .mermaid-render-area svg {
          width: auto !important;
          height: auto !important;
          max-width: none !important;
          display: block;
          filter: drop-shadow(0 5px 15px rgba(0,0,0,0.5));
          transform-origin: 0 0;
          padding: 30px;
        }
        .node rect, .node circle, .node ellipse, .node polygon, .node path {
          fill: rgba(13, 13, 15, 0.9) !important;
          stroke: ${accentColor} !important;
          stroke-width: 0.8px !important;
          rx: 12px !important;
          ry: 12px !important;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .node:hover rect, .node:hover circle, .node:hover ellipse, .node:hover polygon, .node:hover path {
          fill: ${accentColor}30 !important;
          stroke-width: 1.5px !important;
          filter: drop-shadow(0 0 10px ${accentColor}60);
        }
        .edgePath path {
          stroke: ${accentColor}60 !important;
          stroke-width: 1px !important;
        }
        .edgeArrows path {
          fill: ${accentColor}60 !important;
          stroke-width: 0;
        }
        .label {
          color: #fff !important;
          font-weight: 500 !important;
          font-size: 13px !important;
          font-family: var(--font-mono) !important;
          padding: 3px !important;
          text-shadow: 0 1px 2px rgba(0,0,0,0.5);
        }
        .label foreignObject {
          overflow: visible;
        }
        /* Lock icon sizes to prevent blow-up */
        .ide-header__right svg, .ide-header__brand svg, button svg {
          width: 14px !important;
          height: 14px !important;
        }
      `}</style>
    </div>
  );
};

export default FlowchartPreview;
