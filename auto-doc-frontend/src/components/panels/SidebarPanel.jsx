import React, { memo, useMemo } from 'react';
import {
  FolderOpen, GitBranch, Database, GitCompare, Layers, Zap, Info,
  Search, Plus, ChevronRight, ChevronDown, File, Folder, MoreVertical, FileCode2, X, Clock, Trash2, RotateCcw, Cpu
} from 'lucide-react';
import SnippetsLibrary from '../SnippetsLibrary';

const SidebarPanel = ({
  activeSection,
  setActiveSection,
  currentProjectName,
  fileTree,
  onToggleFolder,
  onOpenFile,
  expandedFolders,
  onOpenFolder,
  onOpenFiles,
  onCycleTheme,
  onWorkspaceActions,
  isSyncing,
  symbols,
  onOpenTimeMachine,
  onGenerateFlowchart,
  onInsertSnippet,
  onJumpToLine,
  customTheme,
  history = [],
  onRestore,
  onCompare,
  onDeleteSnapshot,
  onViewLogicMap
}) => {
  const sections = [
    { id: 'EXPLORER', icon: FolderOpen, label: 'Explorer' },
    { id: 'SNIPPETS', icon: Layers, label: 'Snippets' },
    { id: 'TIMEMACHINE', icon: GitCompare, label: 'Timeline' },
    { id: 'FLOWCHART', icon: GitBranch, label: 'Logic' },
    { id: 'SYMBOL', icon: Database, label: 'Symbols' },
  ];

  return (
    <div className="sidebar-container" style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'rgba(10, 10, 12, 0.4)',
      backdropFilter: 'blur(20px)',
      borderRight: '1px solid var(--border-cyan)'
    }}>
      {/* Sidebar Header */}
      <div className="sidebar-header" style={{
        padding: '16px',
        borderBottom: '1px solid var(--border-cyan)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: isSyncing ? 'var(--cyan)' : '#444',
            boxShadow: isSyncing ? '0 0 10px var(--cyan)' : 'none'
          }} />
          <span style={{
            fontSize: '11px',
            fontWeight: '900',
            letterSpacing: '2px',
            color: 'var(--cyan)',
            textTransform: 'uppercase'
          }}>
            {currentProjectName || 'NO PROJECT'}
          </span>
        </div>
        <button 
          onClick={onCycleTheme} 
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '10px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-dim)',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            position: 'relative',
            overflow: 'hidden'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--cyan-glow)';
            e.currentTarget.style.borderColor = 'var(--cyan)';
            e.currentTarget.style.color = 'var(--cyan)';
            e.currentTarget.style.boxShadow = '0 0 15px var(--cyan-glow)';
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            e.currentTarget.style.color = 'var(--text-dim)';
            e.currentTarget.style.boxShadow = 'none';
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <Zap size={14} fill="currentColor" style={{ opacity: 0.8 }} />
        </button>
      </div>

      {/* Navigation Icons */}
      <div className="sidebar-nav" style={{
        display: 'flex',
        padding: '8px',
        gap: '4px',
        borderBottom: '1px solid rgba(0, 243, 255, 0.1)'
      }}>
        {sections.map(s => (
          <button
            key={s.id}
            onClick={() => {
              if (s.id === 'FLOWCHART') onGenerateFlowchart?.();
              else setActiveSection(s.id);
            }}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              background: activeSection === s.id ? 'var(--cyan-glow)' : 'transparent',
              color: activeSection === s.id ? 'var(--cyan)' : 'var(--text-dim)',
              border: activeSection === s.id ? '1px solid var(--border-cyan)' : '1px solid transparent',
              cursor: 'pointer',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
            title={s.label}
          >
            <s.icon size={16} />
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="sidebar-content" style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {activeSection === 'EXPLORER' && (
          <div className="explorer-view">
            {!fileTree ? (
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-dim)', fontSize: '12px', marginBottom: '16px' }}>No workspace loaded</p>
                <button
                  onClick={onOpenFolder}
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: 'var(--cyan-glow)',
                    border: '1px solid var(--border-cyan)',
                    color: 'var(--cyan)',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  OPEN FOLDER
                </button>
              </div>
            ) : (
              <div className="file-tree">
                {renderTree(fileTree, onToggleFolder, onOpenFile, expandedFolders)}
              </div>
            )}
          </div>
        )}

        {/* Other sections */}
        {activeSection === 'SYMBOL' && (
          <div className="symbol-view" style={{ padding: '8px' }}>
            {(!symbols || symbols.length === 0) ? (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '12px' }}>
                No symbols found in current file.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {symbols.map((sym, i) => (
                  <div
                    key={i}
                    onClick={() => onJumpToLine?.(sym.line)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid rgba(255,255,255,0.05)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(0, 243, 255, 0.05)';
                      e.currentTarget.style.borderColor = 'var(--cyan)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                    }}
                  >
                    <Database size={12} color={sym.type === 'class' ? '#ffcc33' : 'var(--cyan)'} />
                    <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>{sym.name}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-dim)', marginLeft: 'auto' }}>Ln {sym.line}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {activeSection === 'SNIPPETS' && (
          <div className="snippets-view" style={{ height: '100%' }}>
            <SnippetsLibrary
              onInsertSnippet={onInsertSnippet}
              theme={customTheme}
              onClose={() => setActiveSection('EXPLORER')}
            />
          </div>
        )}
        {activeSection === 'TIMEMACHINE' && (
          <div className="timeline-view" style={{ padding: '8px' }}>
            {history.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-dim)' }}>
                <Clock size={32} style={{ margin: '0 auto 16px', opacity: 0.2 }} />
                <p style={{ fontSize: '11px', letterSpacing: '1px' }}>NO SNAPSHOTS RECORDED</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {history.map((snap, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid rgba(255,255,255,0.05)',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(0, 243, 255, 0.03)';
                      e.currentTarget.style.borderColor = 'rgba(0, 243, 255, 0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '9px', fontWeight: 'bold', color: 'var(--cyan)', letterSpacing: '1px' }}>V{history.length - i}</span>
                      <span style={{ fontSize: '9px', color: 'var(--text-dim)' }}>{snap.time}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
                      <button
                        onClick={() => onRestore?.(snap)}
                        style={{ flex: 1, padding: '6px', borderRadius: '6px', background: 'var(--cyan-glow)', border: '1px solid var(--border-cyan)', color: 'var(--cyan)', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}
                      >
                        RESTORE
                      </button>
                      <button
                        onClick={() => onCompare?.(snap)}
                        style={{ padding: '6px', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-dim)', fontSize: '10px', cursor: 'pointer' }}
                        title="Compare"
                      >
                        <GitCompare size={12} />
                      </button>
                      <button
                        onClick={() => onDeleteSnapshot?.(i)}
                        style={{ padding: '6px', borderRadius: '6px', background: 'rgba(255,0,0,0.05)', border: '1px solid rgba(255,0,0,0.1)', color: '#ff4d4d', fontSize: '10px', cursor: 'pointer' }}
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    <button
                      onClick={() => onViewLogicMap?.(snap)}
                      style={{
                        width: '100%',
                        padding: '6px',
                        borderRadius: '6px',
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.05)',
                        color: 'var(--text-dim)',
                        fontSize: '9px',
                        fontWeight: 'bold',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'var(--cyan-glow)';
                        e.currentTarget.style.color = 'var(--cyan)';
                        e.currentTarget.style.borderColor = 'var(--border-cyan)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.color = 'var(--text-dim)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                      }}
                    >
                      <Cpu size={10} /> VIEW LOGIC MAP
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {activeSection !== 'EXPLORER' && activeSection !== 'SYMBOL' && activeSection !== 'SNIPPETS' && activeSection !== 'TIMEMACHINE' && (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '12px' }}>
            Section {activeSection} logic moved to props or modals...
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div style={{
        padding: '16px',
        borderTop: '1px solid var(--border-cyan)',
        display: 'flex',
        gap: '10px',
        background: 'rgba(0,0,0,0.2)'
      }}>
        <button
          onClick={onOpenFiles}
          className="premium-btn"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '10px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, var(--cyan-glow), transparent)',
            border: '1px solid var(--border-cyan)',
            color: 'var(--cyan)',
            fontSize: '11px',
            fontWeight: '900',
            letterSpacing: '1px',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: '0 4px 15px rgba(0, 229, 255, 0.05)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--cyan)';
            e.currentTarget.style.color = '#000';
            e.currentTarget.style.boxShadow = '0 0 20px var(--cyan-glow)';
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--cyan-glow), transparent)';
            e.currentTarget.style.color = 'var(--cyan)';
            e.currentTarget.style.boxShadow = '0 4px 15px rgba(0, 229, 255, 0.05)';
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <Plus size={14} />
          ADD FILES
        </button>
        <button
          onClick={onWorkspaceActions}
          style={{
            padding: '10px',
            borderRadius: '12px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: 'var(--text-dim)',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
            e.currentTarget.style.color = 'var(--text-primary)';
            e.currentTarget.style.borderColor = 'var(--cyan)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
            e.currentTarget.style.color = 'var(--text-dim)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
          }}
          title="Settings"
        >
          <MoreVertical size={16} />
        </button>
      </div>
    </div>
  );
};

// Recursive Tree Component
const renderTree = (node, onToggle, onOpen, expanded) => {
  if (!node) return null;
  const isExpanded = expanded[node.path];

  return (
    <div key={node.path} style={{ marginLeft: node.path.includes('/') ? '12px' : '0' }}>
      <div
        onClick={() => node.isDirectory ? onToggle(node) : onOpen(node)}
        className="tree-node"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 12px',
          borderRadius: '10px',
          cursor: 'pointer',
          fontSize: '12.5px',
          color: node.isDirectory ? 'var(--cyan)' : 'var(--text-primary)',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          marginBottom: '4px',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid transparent'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(0, 243, 255, 0.05)';
          e.currentTarget.style.borderColor = 'rgba(0, 243, 255, 0.1)';
          e.currentTarget.style.transform = 'translateX(4px)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
          e.currentTarget.style.borderColor = 'transparent';
          e.currentTarget.style.transform = 'translateX(0)';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '16px' }}>
          {node.isDirectory ? (
            isExpanded ? <ChevronDown size={14} color="var(--cyan)" /> : <ChevronRight size={14} color="var(--cyan)" />
          ) : (
            <FileCode2 size={14} color="rgba(255,255,255,0.4)" />
          )}
        </div>
        <span style={{
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          fontWeight: node.isDirectory ? '900' : '500',
          letterSpacing: node.isDirectory ? '0.5px' : 'normal'
        }}>
          {node.name}
        </span>
      </div>

      {node.isDirectory && isExpanded && node.children && (
        <div className="tree-children">
          {node.children.map(child => renderTree(child, onToggle, onOpen, expanded))}
        </div>
      )}
    </div>
  );
};

export default memo(SidebarPanel);
