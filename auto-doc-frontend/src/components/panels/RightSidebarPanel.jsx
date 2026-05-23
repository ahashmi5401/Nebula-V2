import React from 'react';
import { User, Shield, Book, Hash, GraduationCap } from 'lucide-react';

export default function RightSidebarPanel({
  meta,
  onMetaChange
}) {
  return (
    <div className="right-sidebar custom-scrollbar" style={{ 
      width: '280px', 
      flexShrink: 0,
      height: '100%', 
      background: '#0a0a0c', 
      borderLeft: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      overflowY: 'auto'
    }}>
      <div style={{ 
        padding: '24px 20px 20px', 
        borderBottom: '1px solid rgba(255,255,255,0.05)', 
        display: 'flex', 
        alignItems: 'center', 
        gap: '12px',
        background: 'linear-gradient(180deg, rgba(0,243,255,0.05) 0%, transparent 100%)'
      }}>
        <div style={{ padding: '8px', background: 'rgba(0,243,255,0.1)', borderRadius: '8px', border: '1px solid var(--border-cyan)' }}>
          <Shield size={18} color="var(--cyan)" />
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '12px', color: 'white', fontWeight: '900', letterSpacing: '1px' }}>AUTHOR PROFILE</h3>
          <span style={{ fontSize: '10px', color: 'var(--text-dim)' }}>Document Metadata</span>
        </div>
      </div>

      <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div className="input-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--cyan)', marginBottom: '8px', fontWeight: 'bold', letterSpacing: '1px' }}>
            <User size={12} /> FULL NAME
          </label>
          <input 
            value={meta.studentName || ''} 
            onChange={(e) => onMetaChange('studentName', e.target.value)}
            placeholder="e.g. Alan Turing"
            style={{ 
              width: '100%', 
              background: 'rgba(0,0,0,0.4)', 
              border: '1px solid rgba(255,255,255,0.1)', 
              padding: '10px 12px', 
              borderRadius: '8px', 
              color: 'white', 
              fontSize: '12px', 
              outline: 'none',
              transition: 'all 0.2s',
              fontFamily: 'var(--font-mono)'
            }}
            onFocus={(e) => e.target.style.borderColor = 'var(--cyan)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
          />
        </div>

        <div className="input-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--cyan)', marginBottom: '8px', fontWeight: 'bold', letterSpacing: '1px' }}>
            <Hash size={12} /> ROLL NUMBER
          </label>
          <input 
            value={meta.rollNumber || meta.rollNo || ''} 
            onChange={(e) => onMetaChange('rollNumber', e.target.value)}
            placeholder="e.g. CS-2024-001"
            style={{ 
              width: '100%', 
              background: 'rgba(0,0,0,0.4)', 
              border: '1px solid rgba(255,255,255,0.1)', 
              padding: '10px 12px', 
              borderRadius: '8px', 
              color: 'white', 
              fontSize: '12px', 
              outline: 'none',
              transition: 'all 0.2s',
              fontFamily: 'var(--font-mono)'
            }}
            onFocus={(e) => e.target.style.borderColor = 'var(--cyan)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
          />
        </div>

        <div className="input-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--cyan)', marginBottom: '8px', fontWeight: 'bold', letterSpacing: '1px' }}>
            <Book size={12} /> COURSE / LAB
          </label>
          <input 
            value={meta.course || meta.labNumber || ''} 
            onChange={(e) => onMetaChange('course', e.target.value)}
            placeholder="e.g. Data Structures Lab"
            style={{ 
              width: '100%', 
              background: 'rgba(0,0,0,0.4)', 
              border: '1px solid rgba(255,255,255,0.1)', 
              padding: '10px 12px', 
              borderRadius: '8px', 
              color: 'white', 
              fontSize: '12px', 
              outline: 'none',
              transition: 'all 0.2s',
              fontFamily: 'var(--font-mono)'
            }}
            onFocus={(e) => e.target.style.borderColor = 'var(--cyan)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
          />
        </div>

        <div className="input-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--cyan)', marginBottom: '8px', fontWeight: 'bold', letterSpacing: '1px' }}>
            <GraduationCap size={12} /> UNIVERSITY / INSTITUTE
          </label>
          <input 
            value={meta.university || ''} 
            onChange={(e) => onMetaChange('university', e.target.value)}
            placeholder="e.g. Sir Syed University"
            style={{ 
              width: '100%', 
              background: 'rgba(0,0,0,0.4)', 
              border: '1px solid rgba(255,255,255,0.1)', 
              padding: '10px 12px', 
              borderRadius: '8px', 
              color: 'white', 
              fontSize: '12px', 
              outline: 'none',
              transition: 'all 0.2s',
              fontFamily: 'var(--font-mono)'
            }}
            onFocus={(e) => e.target.style.borderColor = 'var(--cyan)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
          />
        </div>
      </div>
      
      <div style={{ marginTop: 'auto', padding: '20px', textAlign: 'center' }}>
        <div style={{ padding: '12px', background: 'rgba(0,243,255,0.05)', border: '1px dashed var(--border-cyan)', borderRadius: '8px' }}>
           <span style={{ fontSize: '10px', color: 'var(--text-dim)', fontStyle: 'italic' }}>Metadata is injected into generated PDF reports automatically.</span>
        </div>
      </div>
    </div>
  );
}
