import React, { memo } from 'react';
import MonacoEditor, { DiffEditor } from "@monaco-editor/react";
import { X, FileCode2, Save, GitCompare, AlignLeft, CheckSquare, Cpu, BookOpen, User, LayoutGrid } from 'lucide-react';

const EditorPanel = ({ 
  openTabs, 
  activeTab, 
  onTabSelect, 
  onTabClose, 
  fileContents, 
  onEditorChange,
  diffMode,
  setDiffMode,
  customTheme,
  onSave,
  onFormatCode,
  onAutoGrade,
  onExplainCode,
  setMonacoInstance,
  questions,
  onUpdateQuestion,
  reportSettings,
  onUpdateReportSettings,
  isRightSidebarOpen,
  onToggleRightSidebar
}) => {
  const activeFile = openTabs.find(t => t.tabKey === activeTab);

  const PremiumCheckbox = ({ checked, onChange, label }) => (
    <div 
      onClick={() => onChange({ target: { checked: !checked } })}
      style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '8px', 
        cursor: 'pointer',
        padding: '4px 8px',
        borderRadius: '8px',
        background: checked ? 'rgba(0, 243, 255, 0.05)' : 'transparent',
        border: checked ? '1px solid var(--border-cyan)' : '1px solid rgba(255,255,255,0.05)',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
      onMouseEnter={(e) => {
        if (!checked) {
          e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
        }
      }}
      onMouseLeave={(e) => {
        if (!checked) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
        }
      }}
    >
      <div style={{
        width: '14px',
        height: '14px',
        borderRadius: '4px',
        border: `1.5px solid ${checked ? 'var(--cyan)' : 'rgba(255,255,255,0.2)'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: checked ? 'var(--cyan)' : 'transparent',
        boxShadow: checked ? '0 0 10px var(--cyan-glow)' : 'none',
        transition: 'all 0.2s'
      }}>
        {checked && <CheckSquare size={10} color="#000" strokeWidth={3} />}
      </div>
      <span style={{ 
        fontSize: '10px', 
        fontWeight: '900', 
        letterSpacing: '0.5px',
        color: checked ? 'var(--cyan)' : 'var(--text-dim)',
        textTransform: 'uppercase'
      }}>
        {label}
      </span>
    </div>
  );

  return (
    <div className="editor-panel-container" style={{ 
      width: '100%', 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: 'var(--bg-surface)'
    }}>
      {/* Tabs Header */}
      <div className="tabs-bar" style={{ 
        display: 'flex', 
        overflowX: 'auto', 
        background: 'rgba(0,0,0,0.3)',
        borderBottom: '1px solid var(--border-cyan)',
        height: '40px'
      }}>
        {openTabs.map(tab => (
          <div 
            key={tab.tabKey}
            onClick={() => onTabSelect(tab.tabKey)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0 12px',
              height: '100%',
              minWidth: '120px',
              maxWidth: '200px',
              fontSize: '12px',
              cursor: 'pointer',
              background: activeTab === tab.tabKey ? 'var(--bg-surface)' : 'transparent',
              borderRight: '1px solid rgba(0, 243, 255, 0.1)',
              borderTop: activeTab === tab.tabKey ? '2px solid var(--cyan)' : '2px solid transparent',
              color: activeTab === tab.tabKey ? 'var(--cyan)' : 'var(--text-dim)',
              transition: 'all 0.2s'
            }}
          >
            <FileCode2 size={14} />
            <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {tab.name}
            </span>
            <button 
              onClick={(e) => { e.stopPropagation(); onTabClose(tab.tabKey); }}
              style={{ padding: '4px', borderRadius: '4px', background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer' }}
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>

      {/* Question & Export Workflow Header */}
      {activeFile && !diffMode.active && (
        <div style={{ 
          padding: '8px 16px', 
          background: 'rgba(0, 0, 0, 0.4)', 
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px'
        }}>
           <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
              <BookOpen size={14} color="var(--cyan)" />
              <input 
                value={(questions && questions[activeTab]) || ''}
                onChange={(e) => onUpdateQuestion(e.target.value)}
                placeholder="Enter problem statement or description..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: 'white',
                  fontSize: '12px',
                  outline: 'none',
                  fontFamily: 'var(--font-mono)'
                }}
              />
           </div>
           
           <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '16px' }}>
               <button 
                 onClick={onToggleRightSidebar}
                 style={{
                   display: 'flex',
                   alignItems: 'center',
                   gap: '8px',
                   background: isRightSidebarOpen ? 'var(--cyan)' : 'rgba(255,255,255,0.03)',
                   color: isRightSidebarOpen ? '#000' : 'var(--text-dim)',
                   border: `1px solid ${isRightSidebarOpen ? 'var(--cyan)' : 'rgba(255,255,255,0.1)'}`,
                   padding: '6px 12px',
                   borderRadius: '10px',
                   fontSize: '10px',
                   fontWeight: '900',
                   letterSpacing: '1px',
                   cursor: 'pointer',
                   marginRight: '12px',
                   transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                 }}
               >
                 <User size={12} />
                 PROFILE
               </button>
               
               <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                 <PremiumCheckbox 
                   label="Code"
                   checked={(reportSettings?.[activeTab] || { showCode: true }).showCode !== false}
                   onChange={(e) => onUpdateReportSettings(activeTab, { showCode: e.target.checked })}
                 />
                 <PremiumCheckbox 
                   label="Output"
                   checked={(reportSettings?.[activeTab] || { showOutput: true }).showOutput !== false}
                   onChange={(e) => onUpdateReportSettings(activeTab, { showOutput: e.target.checked })}
                 />
                 <PremiumCheckbox 
                   label="Flow"
                   checked={(reportSettings?.[activeTab] || { showFlowchart: false }).showFlowchart}
                   onChange={(e) => onUpdateReportSettings(activeTab, { showFlowchart: e.target.checked })}
                 />
               </div>
            </div>
        </div>
      )}

      {/* Editor Content */}
      <div className="editor-main" style={{ flex: 1, position: 'relative' }}>
        {diffMode.active ? (
          <div style={{ width: '100%', height: '100%' }}>
             <div style={{ 
               padding: '8px 16px', 
               background: 'rgba(0, 243, 255, 0.05)', 
               display: 'flex', 
               justifyContent: 'space-between', 
               alignItems: 'center',
               borderBottom: '1px solid var(--border-cyan)'
             }}>
                <span style={{ fontSize: '11px', color: 'var(--cyan)', fontWeight: 'bold' }}>DIFF: {diffMode.title}</span>
                <button onClick={() => setDiffMode({ active: false })} className="icon-btn-sm"><X size={14}/></button>
             </div>
             <DiffEditor
                height="calc(100% - 35px)"
                original={diffMode.original}
                modified={fileContents[activeTab] || ""}
                language="cpp"
                theme="vs-dark"
                options={{ 
                  renderSideBySide: true, 
                  readOnly: false,
                  fontSize: 14,
                  fontFamily: 'var(--font-mono)'
                }}
             />
          </div>
        ) : activeFile ? (
          <MonacoEditor
            height="100%"
            language="cpp"
            theme="vs-dark"
            value={fileContents[activeTab] || ""}
            onChange={onEditorChange}
            onMount={(editor, monaco) => setMonacoInstance?.({ editor, monaco })}
            options={{
              fontSize: 15,
              fontFamily: 'var(--font-mono)',
              minimap: { enabled: true },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              padding: { top: 20 },
              lineNumbersMinChars: 3
            }}
          />
        ) : (
          <div style={{ 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--text-dim)',
            opacity: 0.5
          }}>
             <FileCode2 size={64} style={{ marginBottom: '20px' }} />
             <p style={{ letterSpacing: '2px', fontSize: '12px' }}>SELECT A FILE TO START CODING</p>
          </div>
        )}

        {/* Floating Action Bar */}
        {activeFile && !diffMode.active && (
          <div 
            className="editor-fab-container"
            style={{ 
              position: 'absolute', 
              bottom: '24px', 
              right: '24px', 
              display: 'flex', 
              alignItems: 'center',
              flexDirection: 'row-reverse',
              gap: '12px',
              zIndex: 10
            }}
          >
             {/* The Main Trigger Button */}
             <div className="fab-trigger" style={{
                background: 'rgba(10, 10, 12, 0.8)',
                border: '1px solid var(--border-cyan)',
                borderRadius: '12px',
                padding: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 15px rgba(0,0,0,0.5)',
                color: 'var(--cyan)',
                transition: 'all 0.3s',
                backdropFilter: 'blur(10px)'
             }}>
               <LayoutGrid size={18} />
             </div>

             {/* The Hidden Action Buttons */}
             <div className="fab-actions" style={{
                display: 'flex',
                gap: '8px',
                opacity: 0,
                transform: 'translateX(20px)',
                pointerEvents: 'none',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
             }}>
               <button 
                 onClick={onExplainCode} 
                 className="action-btn-premium" 
                 title="Neural Explainer"
                 style={{ '--btn-color': '#d946ef' }}
               >
                  <Cpu size={16} />
               </button>
               <button 
                 onClick={onAutoGrade} 
                 className="action-btn-premium" 
                 title="Auto Grade"
                 style={{ '--btn-color': '#22c55e' }}
               >
                  <CheckSquare size={16} />
               </button>
               <button 
                 onClick={onFormatCode} 
                 className="action-btn-premium" 
                 title="Format Code"
                 style={{ '--btn-color': '#00f3ff' }}
               >
                  <AlignLeft size={16} />
               </button>
               <button 
                 onClick={onSave} 
                 className="action-btn-premium" 
                 title="Save File (Ctrl+S)"
                 style={{ '--btn-color': '#3b82f6' }}
               >
                  <Save size={16} />
               </button>
               <button 
                 onClick={() => setDiffMode({ active: true, original: fileContents[activeTab] || "", title: activeFile.name })} 
                 className="action-btn-premium" 
                 title="Compare Versions"
                 style={{ '--btn-color': '#f97316' }}
               >
                  <GitCompare size={16} />
               </button>
             </div>
             
             <style>{`
               .editor-fab-container:hover .fab-actions {
                 opacity: 1 !important;
                 transform: translateX(0) !important;
                 pointer-events: auto !important;
               }
               .editor-fab-container:hover .fab-trigger {
                 background: var(--cyan) !important;
                 color: #000 !important;
                 box-shadow: 0 0 20px var(--cyan-glow) !important;
               }
               
               .action-btn-premium {
                 background: rgba(255, 255, 255, 0.03);
                 border: 1px solid rgba(255, 255, 255, 0.08);
                 color: var(--btn-color);
                 width: 42px;
                 height: 42px;
                 border-radius: 14px;
                 display: flex;
                 align-items: center;
                 justify-content: center;
                 cursor: pointer;
                 transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                 backdrop-filter: blur(10px);
                 box-shadow: 0 4px 15px rgba(0,0,0,0.3);
               }
               
               .action-btn-premium:hover {
                 background: var(--btn-color);
                 border-color: var(--btn-color);
                 color: #000;
                 transform: translateY(-6px) scale(1.1);
                 box-shadow: 0 12px 25px rgba(0,0,0,0.6), 0 0 20px var(--btn-color);
               }
             `}</style>
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(EditorPanel);
