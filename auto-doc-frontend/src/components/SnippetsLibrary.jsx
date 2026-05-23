import React, { useState, useEffect } from 'react';
import { CPP_SNIPPETS } from '../utils/snippets';
import { Search, Plus, Zap, Box, Terminal, X, Code2 } from 'lucide-react';

export default function SnippetsLibrary({ onInsertSnippet, theme, onClose }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  const filteredSnippets = CPP_SNIPPETS.filter(s => 
    s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      if (onClose) onClose();
    }, 250);
  };

  return (
    <div className={`snippets-library-panel ${isClosing ? 'closing' : ''}`}>
      <div className="snippets-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ 
              width: '24px', 
              height: '24px', 
              borderRadius: '6px', 
              background: 'var(--cyan-glow)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              border: '1px solid var(--border-cyan)'
            }}>
              <Zap size={12} style={{ color: 'var(--cyan)' }} />
            </div>
            <span style={{ 
              fontSize: '11px', 
              fontWeight: '900', 
              letterSpacing: '2px', 
              color: 'var(--cyan)',
              textTransform: 'uppercase'
            }}>
              Core Snippets
            </span>
          </div>
          <button onClick={handleClose} className="snippets-close-btn">
            <X size={14} />
          </button>
        </div>
        
        <div className="snippets-search-wrapper">
          <Search size={14} className="snippets-search-icon" />
          <input 
            type="text" 
            placeholder="Search logic patterns..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="snippets-search-input"
          />
        </div>
      </div>

      <div className="snippets-content custom-scrollbar">
        {filteredSnippets.length > 0 ? (
          filteredSnippets.map((snippet, index) => (
            <div 
              key={snippet.id} 
              className="snippet-card-nebula"
              onClick={() => onInsertSnippet(snippet)}
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <div className="snippet-card-main">
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span className="snippet-tag-nebula">
                      {snippet.id.includes('algorithm') ? 'ALGO' : 'STRUCT'}
                    </span>
                    <h3 className="snippet-title-nebula">{snippet.title}</h3>
                  </div>
                  <p className="snippet-desc-nebula">{snippet.description}</p>
                </div>
                <div className="snippet-add-icon">
                  <Plus size={16} />
                </div>
              </div>
              
              <div className="snippet-code-preview-nebula">
                <code>{snippet.code.substring(0, 40)}...</code>
              </div>
            </div>
          ))
        ) : (
          <div className="snippets-empty-state">
            <Code2 size={32} style={{ opacity: 0.1, marginBottom: '12px' }} />
            <p>NO FRAGMENTS FOUND</p>
          </div>
        )}
      </div>

      <style>{`
        .snippets-library-panel {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          background: #08080a;
          color: white;
        }

        .snippets-header {
          padding: 24px 16px 16px 16px;
          background: linear-gradient(to bottom, rgba(0, 243, 255, 0.03), transparent);
          border-bottom: 1px solid rgba(255, 255, 255, 0.03);
        }

        .snippets-close-btn {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.05);
          color: var(--text-dim);
          width: 28px;
          height: 28px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }

        .snippets-close-btn:hover {
          background: rgba(255, 77, 77, 0.1);
          color: #ff4d4d;
          border-color: #ff4d4d;
        }

        .snippets-search-wrapper {
          position: relative;
        }

        .snippets-search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-dim);
          pointer-events: none;
        }

        .snippets-search-input {
          width: 100%;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 12px;
          padding: 12px 12px 12px 38px;
          color: white;
          font-size: 12px;
          font-family: var(--font-mono);
          outline: none;
          transition: all 0.3s;
        }

        .snippets-search-input:focus {
          background: rgba(0, 243, 255, 0.02);
          border-color: var(--cyan);
          box-shadow: 0 0 20px rgba(0, 243, 255, 0.05);
        }

        .snippets-content {
          flex: 1;
          padding: 16px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .snippet-card-nebula {
          background: rgba(255, 255, 255, 0.01);
          border: 1px solid rgba(255, 255, 255, 0.03);
          border-radius: 16px;
          padding: 16px;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          animation: snippetSlideUp 0.5s ease backwards;
        }

        @keyframes snippetSlideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .snippet-card-nebula:hover {
          background: rgba(0, 243, 255, 0.02);
          border-color: rgba(0, 243, 255, 0.2);
          transform: scale(1.02);
          box-shadow: 0 10px 30px rgba(0,0,0,0.4);
        }

        .snippet-card-main {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }

        .snippet-tag-nebula {
          font-size: 8px;
          font-weight: 900;
          color: var(--cyan);
          background: rgba(0, 243, 255, 0.05);
          padding: 2px 6px;
          border-radius: 4px;
          letter-spacing: 1px;
        }

        .snippet-title-nebula {
          margin: 0;
          font-size: 13px;
          font-weight: 700;
          color: #eee;
          letter-spacing: -0.2px;
        }

        .snippet-desc-nebula {
          margin: 4px 0 0 0;
          font-size: 11px;
          color: var(--text-dim);
          line-height: 1.5;
        }

        .snippet-add-icon {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.03);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-dim);
          transition: all 0.2s;
        }

        .snippet-card-nebula:hover .snippet-add-icon {
          background: var(--cyan);
          color: #000;
          box-shadow: 0 0 15px var(--cyan-glow);
          transform: rotate(90deg);
        }

        .snippet-code-preview-nebula {
          margin-top: 12px;
          padding: 8px 12px;
          background: rgba(0,0,0,0.4);
          border-radius: 8px;
          font-family: var(--font-mono);
          font-size: 10px;
          color: var(--cyan);
          opacity: 0.5;
          border-left: 2px solid rgba(0, 243, 255, 0.2);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .snippets-empty-state {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-dim);
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 2px;
        }
      `}</style>
    </div>
  );
}
