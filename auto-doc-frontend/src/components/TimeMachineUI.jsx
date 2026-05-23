import React, { useEffect, useRef, useState } from 'react';
import { X, Clock, GitCommit, RotateCcw, Box, Layers, Zap, Cpu } from 'lucide-react';
import gsap from 'gsap';
import { parseCppToMermaid } from '../utils/flowchartParser';
import FlowchartPreview from './FlowchartPreview';

export default function TimeMachineUI({ isOpen, onClose, history, onRestore, onCompare, onDelete, theme }) {
  const containerRef = useRef();
  const modalRef = useRef();
  const timelineRef = useRef();
  const [previewSnapshot, setPreviewSnapshot] = useState(null);

  useEffect(() => {
    const el = timelineRef.current;
    if (!el) return;

    let isDown = false;
    let startY;
    let scrollTop;

    const onMouseDown = (e) => {
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      isDown = true;
      el.style.cursor = 'grabbing';
      startY = e.pageY - el.offsetTop;
      scrollTop = el.scrollTop;
    };

    const onMouseLeave = () => {
      isDown = false;
      el.style.cursor = 'default';
    };

    const onMouseUp = () => {
      isDown = false;
      el.style.cursor = 'default';
    };

    const onMouseMove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      const y = e.pageY - el.offsetTop;
      const walkY = (y - startY) * 2;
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
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      gsap.fromTo(containerRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3 });
      gsap.fromTo(modalRef.current, { scale: 0.9, y: 20, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.5, ease: 'power4.out' });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const accentColor = theme?.primary || '#00f3ff';
  const secondaryColor = theme?.secondary || '#9d00ff';

  const glassStyle = {
    background: 'rgba(10, 10, 12, 0.85)',
    backdropFilter: 'blur(30px)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '32px',
    boxShadow: `0 0 80px rgba(0, 0, 0, 0.5), 0 0 30px ${accentColor}10`
  };

  const cardStyle = {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '24px',
    padding: '24px',
    transition: 'all 0.3s ease'
  };

  return (
    <div 
      ref={containerRef}
      style={{ 
        position: 'fixed', 
        inset: 0, 
        zIndex: 10000, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '32px',
        background: 'rgba(0,0,0,0.85)', 
        backdropFilter: 'blur(12px)' 
      }}
    >
      <div 
        ref={modalRef}
        style={{ 
          position: 'relative',
          width: '100%',
          maxWidth: '1000px',
          height: '85vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          ...glassStyle
        }}
      >
        {/* Glow Effects */}
        <div style={{ position: 'absolute', top: '-100px', left: '-100px', width: '300px', height: '300px', borderRadius: '50%', filter: 'blur(100px)', opacity: 0.15, background: accentColor, pointerEvents: 'none' }}></div>
        <div style={{ position: 'absolute', bottom: '-100px', right: '-100px', width: '300px', height: '300px', borderRadius: '50%', filter: 'blur(100px)', opacity: 0.15, background: secondaryColor, pointerEvents: 'none' }}></div>

        {/* Header */}
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '32px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ padding: '12px', borderRadius: '16px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <Clock size={24} style={{ color: accentColor }} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 900, color: 'white', letterSpacing: '-1px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                CHRONOS <span style={{ color: accentColor }}>V2</span>
              </h2>
              <p style={{ margin: 0, fontSize: '10px', textTransform: 'uppercase', tracking: '0.3em', color: '#666', fontWeight: 'bold' }}>Temporal Version Control Engine</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ padding: '12px', borderRadius: '50%', background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', transition: 'all 0.2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'white'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#666'; }}
          >
            <X size={24} />
          </button>
        </div>

        {/* Main Content Area */}
        <div style={{ position: 'relative', zIndex: 10, flex: 1, display: 'flex', overflow: 'hidden' }}>
          
          {/* Left Sidebar Stats */}
          <div style={{ width: '260px', borderRight: '1px solid rgba(255, 255, 255, 0.05)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ padding: '20px', borderRadius: '20px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <div style={{ fontSize: '10px', color: '#666', fontWeight: 'bold', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Snapshots</div>
              <div style={{ fontSize: '32px', fontWeight: 900, color: 'white' }}>{history.length}</div>
            </div>
            <div style={{ padding: '20px', borderRadius: '20px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <div style={{ fontSize: '10px', color: '#666', fontWeight: 'bold', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}>Active Branch</div>
              <div style={{ fontSize: '12px', color: 'white', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--font-mono)' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: accentColor, boxShadow: `0 0 10px ${accentColor}` }}></div>
                MAIN_CORE
              </div>
            </div>
            <div style={{ marginTop: 'auto', padding: '20px', borderRadius: '20px', background: 'linear-gradient(135deg, rgba(255,255,255,0.05), transparent)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <Zap size={16} style={{ color: accentColor, marginBottom: '8px' }} />
              <div style={{ fontSize: '10px', color: '#888', lineHeight: 1.6 }}>Restore any previous state instantly. Your current unsaved changes will be safely archived.</div>
            </div>
          </div>

          {/* Timeline View */}
          <div ref={timelineRef} style={{ flex: 1, overflowY: 'auto', padding: '32px', position: 'relative', cursor: 'grab' }} className="custom-scrollbar">
            {history.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
                  <RotateCcw size={32} style={{ color: '#333' }} />
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: 'white', margin: '0 0 8px 0' }}>No Temporal Records</h3>
                <p style={{ color: '#666', fontSize: '14px', maxWidth: '280px', margin: 0 }}>Snapshots will appear here as you develop and save versions of your work.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', position: 'relative' }}>
                {/* Vertical Line */}
                <div style={{ position: 'absolute', left: '23px', top: 0, bottom: 0, width: '2px', background: 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.1) 15%, rgba(255,255,255,0.1) 85%, transparent)' }}></div>

                {history.map((snap, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '32px', position: 'relative' }}>
                    {/* Node Dot */}
                    <div style={{ position: 'relative', zIndex: 10, marginTop: '24px' }}>
                      <div style={{ 
                        width: '48px', 
                        height: '48px', 
                        borderRadius: '16px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        border: '2px solid',
                        background: idx === 0 ? `${accentColor}20` : '#0d0d0f',
                        borderColor: idx === 0 ? accentColor : '#222',
                        boxShadow: idx === 0 ? `0 0 20px ${accentColor}30` : 'none'
                      }}>
                        <GitCommit size={20} style={{ color: idx === 0 ? accentColor : '#444' }} />
                      </div>
                    </div>

                    {/* Snapshot Card */}
                    <div style={{ ...cardStyle, flex: 1 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                            <span style={{ fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', color: accentColor }}>
                              Snapshot {history.length - idx}
                            </span>
                            <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: 'rgba(255,255,255,0.05)', color: '#666', border: '1px solid rgba(255,255,255,0.1)', fontWeight: 'bold' }}>
                              {snap.time}
                            </span>
                          </div>
                          <h4 style={{ margin: 0, color: 'white', fontSize: '18px', fontWeight: 'bold' }}>System Snapshot</h4>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '12px', background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.05)', fontSize: '10px', color: '#888', fontWeight: 'bold' }}>
                            <Box size={12} /> {snap.files.length} FILES
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '12px', background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.05)', fontSize: '10px', color: '#888', fontWeight: 'bold' }}>
                            <Layers size={12} /> {Math.round(JSON.stringify(snap).length / 1024)} KB
                          </div>
                          <button 
                            onClick={() => onDelete(idx)}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', borderRadius: '12px', background: 'rgba(255,0,0,0.1)', border: '1px solid rgba(255,0,0,0.2)', color: '#ff4d4d', cursor: 'pointer', transition: 'all 0.2s' }}
                            title="Delete Snapshot"
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,0,0,0.2)'; e.currentTarget.style.color = '#ff6b6b'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,0,0,0.1)'; e.currentTarget.style.color = '#ff4d4d'; }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                          <div style={{ display: 'flex', marginLeft: '8px' }}>
                            {snap.files.slice(0, 3).map((f, fi) => (
                              <div key={fi} style={{ 
                                width: '28px', 
                                height: '28px', 
                                borderRadius: '8px', 
                                background: '#1a1a1c', 
                                border: '1px solid rgba(255,255,255,0.1)', 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center', 
                                fontSize: '10px', 
                                color: 'white', 
                                fontWeight: 'bold', 
                                textTransform: 'uppercase',
                                marginLeft: fi === 0 ? 0 : '-8px',
                                boxShadow: '0 0 10px rgba(0,0,0,0.5)'
                              }}>
                                {f.name.charAt(0)}
                              </div>
                            ))}
                            {snap.files.length > 3 && (
                              <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#1a1a1c', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#666', fontWeight: 'bold', marginLeft: '-8px' }}>
                                +{snap.files.length - 3}
                              </div>
                            )}
                          </div>
                          
                          <button 
                            onClick={() => setPreviewSnapshot(snap)}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: '#888', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer', transition: 'all 0.2s' }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = 'white'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.color = '#888'; }}
                          >
                            <Cpu size={12} style={{ color: accentColor }} /> LOGIC MAP
                          </button>
                        </div>
                        
                        <div style={{ display: 'flex', gap: '12px' }}>
                          <button 
                            onClick={() => onCompare(snap)}
                            style={{ padding: '10px 16px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: '#888', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer' }}
                          >
                            Preview Diff
                          </button>
                          <button 
                            onClick={() => onRestore(snap)}
                            style={{ padding: '10px 24px', borderRadius: '12px', background: 'white', color: 'black', border: 'none', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', boxShadow: '0 10px 20px rgba(255,255,255,0.1)' }}
                          >
                            RESTORE
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inner Logic Map Modal */}
            {previewSnapshot && (
              <div style={{ position: 'absolute', inset: 0, zIndex: 100, padding: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(10, 10, 12, 0.9)', backdropFilter: 'blur(30px)', borderRadius: '32px' }}>
                <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h3 style={{ margin: 0, color: 'white', fontWeight: 'bold', letterSpacing: '2px', fontSize: '14px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <Cpu size={16} style={{ color: accentColor }} /> TEMPORAL LOGIC PREVIEW
                    </h3>
                    <button 
                      onClick={() => setPreviewSnapshot(null)}
                      style={{ padding: '8px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', cursor: 'pointer' }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div style={{ flex: 1, background: 'rgba(0,0,0,0.4)', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                    <FlowchartPreview 
                      chartDefinition={parseCppToMermaid(previewSnapshot.fileContents[previewSnapshot.files[0]?.key] || "")} 
                      theme={theme}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Info */}
        <div style={{ position: 'relative', zIndex: 10, padding: '24px', background: 'rgba(0,0,0,0.4)', borderTop: '1px solid rgba(255, 255, 255, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', color: '#444', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00ff44' }}></div> ENGINE ACTIVE</span>
            <span>AUTO-DOC SNAPSHOT V4.2</span>
          </div>
          <div style={{ color: '#222' }}>SECURE TEMPORAL STORAGE LAYER</div>
        </div>

        <style jsx="true">{`
          .custom-scrollbar::-webkit-scrollbar { width: 6px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #222; border-radius: 10px; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #333; }
        `}</style>
      </div>
    </div>
  );
}
