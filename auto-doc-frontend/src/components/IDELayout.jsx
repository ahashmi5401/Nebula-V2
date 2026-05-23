// src/components/IDELayout.jsx
import { useState, useEffect, useRef, useMemo } from "react";
import mermaid from "mermaid";
import { useSelector, useDispatch } from "react-redux";
import { 
  setFiles, addFiles, setBulkState, setQuestions, updateMetadata, 
  updateFileContent, updateFileMetadata, removeFile, resetDoc, 
  updateSingleQuestion, addSnapshot, removeSnapshot, clearHistory, 
  updateReportSettings, setExpandedFolders as setReduxExpandedFolders,
  setOpenTabs as setReduxOpenTabs,
  setActiveTab as setReduxActiveTab,
  setCurrentProjectTree,
  setCurrentProjectName as setReduxProjectName,
  setMemorySnapshot
} from "../redux/features/docSlice";
import MonacoEditor, { DiffEditor } from "@monaco-editor/react";
import { 
  Download, Play, Upload, Share2, Plus, FileText, Trash2, 
  Settings, User, LogOut, ChevronRight, Activity, Cpu, 
  Database, GitCompare, Layout, Maximize2, Minimize2, CheckSquare, Square, Eye, FileCode2, ChevronDown, ChevronUp, X, Menu, Terminal, Info, FolderUp, FolderOpen, GitBranch, Palette, FilePlus, Layers, Zap,
  Save, RefreshCw, File, Folder, CheckCircle2, XCircle, FolderPlus
} from "lucide-react";
import { parseCppToMermaid } from "../utils/flowchartParser";
import { mergeStructuredSnippet } from "../utils/cppMerger";
import FlowchartPreview from "./FlowchartPreview";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, MeshDistortMaterial, MeshWobbleMaterial } from "@react-three/drei";
import JSZip from "jszip";
import { jsPDF } from "jspdf";
import "../ide.css";
import SidebarPanel from "./panels/SidebarPanel";
import EditorPanel from "./panels/EditorPanel";
import TerminalPanel from "./panels/TerminalPanel";
import RightSidebarPanel from "./panels/RightSidebarPanel";

import SnippetsLibrary from "./SnippetsLibrary";
import { useCompiler } from "../hooks/useCompiler";

const COMPILER_API = (typeof window !== 'undefined' && window.location.hostname === 'localhost') 
  ? "" 
  : (import.meta.env.VITE_API_BASE_URL || "");

const SAMPLE_CODE = `#include <iostream>
using namespace std;

struct Node {
    int data;
    Node* next;
    Node(int d) : data(d), next(nullptr) {}
};

class LinkedList {
private:
    Node* head;
public:
    LinkedList() : head(nullptr) {}

    void insert(int val) {
        Node* newNode = new Node(val);
        if (!head) { head = newNode; return; }
        Node* temp = head;
        while (temp->next) temp = temp->next;
        temp->next = newNode;
    }

    void display() {
        Node* temp = head;
        while (temp) {
            cout << temp->data;
            if (temp->next) cout << " -> ";
            temp = temp->next;
        }
        cout << endl;
    }

    void deleteNode(int val) {
        if (!head) return;
        if (head->data == val) {
            Node* del = head;
            head = head->next;
            delete del; return;
        }
        Node* curr = head;
        while (curr->next && curr->next->data != val)
            curr = curr->next;
        if (curr->next) {
            Node* del = curr->next;
            curr->next = del->next;
            delete del;
        }
    }

    ~LinkedList() {
        while (head) {
            Node* del = head;
            head = head->next;
            delete del;
        }
    }
};

int main() {
    LinkedList list;
    list.insert(10);
    list.insert(20);
    list.insert(30);
    list.insert(40);
    cout << "Linked List: ";
    list.display();
    list.deleteNode(20);
    cout << "After deletion: ";
    list.display();
    return 0;
}`;

const TERMINAL_LINES = [
  { tag: "RECON", msg: "Handshake established with Railway edge proxy" },
  { tag: "SYS", msg: "Auto-Doc Engine v2.4.1 initialized" },
  { tag: "SYS", msg: "Awaiting source files..." },
];

// Custom Hook for Drag-to-Scroll
const useDragScroll = (ref) => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let isDown = false;
    let startX;
    let scrollLeft;
    let startY;
    let scrollTop;

    const onMouseDown = (e) => {
      // Only drag if it's not an input or button
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      
      isDown = true;
      el.style.cursor = 'grabbing';
      el.style.userSelect = 'none';
      startX = e.pageX - el.offsetLeft;
      startY = e.pageY - el.offsetTop;
      scrollLeft = el.scrollLeft;
      scrollTop = el.scrollTop;
    };

    const onMouseLeave = () => {
      isDown = false;
      el.style.cursor = 'default';
      el.style.userSelect = 'auto';
    };

    const onMouseUp = () => {
      isDown = false;
      el.style.cursor = 'default';
      el.style.userSelect = 'auto';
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
  }, [ref]);
};

export default function IDELayout({ 
  onGeneratePdf, isCompiling, onCompile, backendOk, results, 
  onOpenFolder, onOpenFiles, onSaveToDisk, onRemoveFromDisk, onCreateOnDisk,
  user, isCloudEnabled, onLogin, onLogout, onCloudSave, onCloudLoad,
  onProjectRename, isSyncing, onToggleProfile,
  customTheme, setCustomTheme, onCycleTheme,
  workspaceMode, setWorkspaceMode,
  onRunProject,
  onUnloadProject,
  onReadFile,
  onLazyLoad
}) {
  const dispatch = useDispatch();
  const files = useSelector((s) => s.doc.files);
  const fileContents = useSelector((s) => s.doc.fileContents);
  const meta = useSelector((s) => s.doc.metadata);
  const questions = useSelector((s) => s.doc.questions);
  const reportSettings = useSelector((s) => s.doc.reportSettings || {});
  const [activeIdx, setActiveIdx] = useState(0);

  // REDUX CONNECTED STATE
  const activeTab = useSelector((s) => s.doc.activeTab);
  const openTabs = useSelector((s) => s.doc.openTabs || []);
  const expandedFolders = useSelector((s) => s.doc.expandedFolders || {});
  const currentProjectTree = useSelector((s) => s.doc.currentProjectTree);
  const currentProjectName = useSelector((s) => s.doc.currentProjectName);
  const externalTree = currentProjectTree;
  const fileTree = currentProjectTree;

  const setActiveTab = (val) => dispatch(setReduxActiveTab(val));
  const setOpenTabs = (val) => dispatch(setReduxOpenTabs(val));
  const setExpandedFolders = (val) => {
    if (typeof val === 'function') {
      dispatch(setReduxExpandedFolders(val(expandedFolders)));
    } else {
      dispatch(setReduxExpandedFolders(val));
    }
  };

  const setFileTree = (val) => dispatch(setCurrentProjectTree(val));


  const [viewMode, setViewMode] = useState('editor'); // 'editor' or 'flowchart'
  const [visibleLines, setVisibleLines] = useState([]);
  const [stdin, setStdin] = useState("");
  const [smartInputs, setSmartInputs] = useState([]);
  const [smartInputValues, setSmartInputValues] = useState({});
  const [monacoInstance, setMonacoInstance] = useState(null);
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: 'alert', title: '', message: '', inputValue: '', onConfirm: null });
  const [isSidebarOpen, setIsSidebarOpen] = useState(workspaceMode !== 'FOCUS' && workspaceMode !== 'DOCUMENTATION');
  const [isBottomOpen, setIsBottomOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(workspaceMode === 'DOCUMENTATION');
 
  // MODULAR COMPILER HOOK
  const { 
    isCompiling: compiling, 
    isInteractive,
    pendingPrompt,
    execTime, 
    runBuild, 
    runInteractive,
    runStreaming, 
    sendInput,
    clearTerminal 
  } = useCompiler({ 
    onCompile: () => {
      let finalStdin = stdin;
      if (smartInputs.length > 0) {
        finalStdin = smartInputs.map(name => smartInputValues[name] || "").join("\n");
      }
      return onCompile(finalStdin);
    }, 
    onRunProject, 
    activeTab, 
    fileContents,
    setVisibleLines 
  });
  
  // ── WORKSPACE MODE RECONFIGURATION ──────────────────────────
  useEffect(() => {
    switch (workspaceMode) {
      case 'FOCUS':
        setIsSidebarOpen(false);
        setIsRightSidebarOpen(false);
        setIsBottomOpen(false);
        break;
      case 'DOCUMENTATION':
        setIsSidebarOpen(false);
        setIsRightSidebarOpen(true);
        setIsBottomOpen(false);
        break;
      case 'DEBUG':
        setIsSidebarOpen(true);
        setIsRightSidebarOpen(false);
        setIsBottomOpen(true);
        setActiveSection('SNAPSHOT');
        break;
      case 'ANALYSIS':
        setIsSidebarOpen(true);
        setIsRightSidebarOpen(false);
        setIsBottomOpen(false);
        setActiveSection('SYMBOL');
        break;
      default:
        break;
    }
  }, [workspaceMode]);
  const [isAppLoading, setIsAppLoading] = useState(false);

  /* --- Enhanced Features State --- */
  const [diffMode, setDiffMode] = useState({ active: false, original: "", title: "" });
  const [flowchart, setFlowchart] = useState({ isOpen: false, mermaidCode: "" });
  const history = useSelector((s) => s.doc.history || []);
  const [symbols, setSymbols] = useState([]);
  const [previewPdfUrl, setPreviewPdfUrl] = useState(null);
  const [explainer, setExplainer] = useState({ isOpen: false, text: '', pos: { x: 0, y: 0 } });
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, index: null });
  const [toast, setToast] = useState({ show: false, msg: '' });
  const [snapshotFilter, setSnapshotFilter] = useState('ALL');
  const [isWorkspaceActionsOpen, setIsWorkspaceActionsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("EXPLORER");
  const [showFlowchartConfig, setShowFlowchartConfig] = useState(false);
  const [compilerFlowchart, setCompilerFlowchart] = useState("");
  
  // -- NEW IDE STATES --
  const autoSave = true; // Hardcoded or moved to meta later
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [editingNode, setEditingNode] = useState(null); // { path, type: 'create_file'|'create_folder'|'rename', parentPath }
  const [nodeContextMenu, setNodeContextMenu] = useState({ visible: false, x: 0, y: 0, path: '', name: '', size: undefined, isDirectory: false });
  const [isRemotePickerOpen, setIsRemotePickerOpen] = useState(false);
  const [remotePickerPath, setRemotePickerPath] = useState("Users/ahash/Downloads/Nebula");
  const [remotePickerTree, setRemotePickerTree] = useState(null);
  const [lastSelectedNode, setLastSelectedNode] = useState(null); // { path, isDirectory }

  /** Redux / editor file key — must stay consistent across tabs vs `files[].key`. */
  const reduxKeyFromTreeNode = (node) => {
    if (!node?.path) return "";
    if (node.path.startsWith("disk::")) return node.path;
    if (externalTree) return `disk::${node.path}`;
    return node.path;
  };

  /** Remove first matching descendant path from a nested tree copy (immutable). */
  const removeDescendantWithPath = (root, targetPath) => {
    if (!root) return root;
    return {
      ...root,
      children: root.children
        ? root.children
            .filter((c) => c.path !== targetPath)
            .map((c) => removeDescendantWithPath(c, targetPath))
        : undefined,
    };
  };

  const fetchRemotePickerTree = async (path) => {
    try {
      const res = await fetch(`/api/explorer/tree?path=${encodeURIComponent(path)}`);
      const data = await res.json();
      if (!data.error) setRemotePickerTree(data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (isRemotePickerOpen) fetchRemotePickerTree(remotePickerPath);
  }, [isRemotePickerOpen, remotePickerPath]);

  const getFileIcon = (node) => {
    if (node.isDirectory) {
      const isExpanded = expandedFolders[node.path];
      const name = node.name.toLowerCase();
      
      // Special Folder Colors
      let color = "var(--cyan)";
      if (name === 'src') color = "#8ba8ff";
      if (name === 'include' || name === 'inc' || name === 'header' || name === 'headers') color = "#ffcc33";
      if (name === 'build' || name === 'bin' || name === 'out' || name === 'target') color = "#ff6666";
      if (name === '.git' || name === '.vscode' || name === '.github') color = "rgba(255,255,255,0.4)";

      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {isExpanded ? <ChevronDown size={14} color="var(--text-dim)" /> : <ChevronRight size={14} color="var(--text-dim)" />}
          {isExpanded ? <FolderOpen size={16} color={color} /> : <Folder size={16} color={color} />}
        </div>
      );
    }
    const ext = node.name.split('.').pop().toLowerCase();
    const fileName = node.name.toLowerCase();

    if (fileName === 'cmakelists.txt' || fileName === 'makefile' || fileName.includes('config')) return <Settings size={14} color="#ffcc33" />;
    if (ext === 'cpp' || ext === 'cc' || ext === 'c') return <FileCode2 size={14} color="#519aba" />;
    if (ext === 'hpp' || ext === 'h') return <FileCode2 size={14} color="#cbcb41" />;
    if (ext === 'json') return <Database size={14} color="#cbcb41" />;
    if (ext === 'md') return <FileText size={14} color="#519aba" />;
    if (ext === 'py') return <FileCode2 size={14} color="#3572A5" />;
    if (ext === 'txt') return <FileText size={14} color="var(--text-dim)" />;
    return <File size={14} color="var(--text-dim)" />;
  };

  const fetchTree = async () => {
    if (!currentProjectName) {
      setFileTree(null);
      return;
    }
    
    // If we have an external tree (local mode), use it immediately
    if (externalTree) {
      setFileTree(externalTree);
      return;
    }

    // If it's a guest project (untilted) and we aren't logged in, don't fetch from server
    if (currentProjectName.startsWith('untilted') && !user) {
      setFileTree(null);
      return;
    }

    // Otherwise, fetch from server
    try {
      const headers = {};
      if (user) {
        const token = await user.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const res = await fetch(`/api/explorer/tree?path=${encodeURIComponent(currentProjectName)}`, { headers });
      if (!res.ok) throw new Error("Fetch failed");
      const data = await res.json();
      if (!data.error) setFileTree(data);
      else setFileTree(null);
    } catch (e) {
      console.error("fetchTree error:", e);
      setFileTree(null);
    }
  };

  useEffect(() => {
    fetchTree();
  }, [currentProjectName, externalTree]);

  // Handle auto-expansion separately to avoid render loops
  useEffect(() => {
    if (fileTree && fileTree.path) {
      setExpandedFolders(prev => ({ ...prev, [fileTree.path]: true }));
    }
  }, [fileTree]);
  
  const termRef = useRef(null);
  const uploadRef = useRef(null);
  const uploadFolderRef = useRef(null);
  const tabsRef = useRef(null);
  const sidebarRef = useRef(null);

  useDragScroll(tabsRef);
  useDragScroll(sidebarRef);

  // Keyboard Shortcuts (Ctrl+Shift+` for Bottom, Ctrl+B for Sidebar, Ctrl+I for Info)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "Backquote") {
        e.preventDefault();
        setIsBottomOpen((prev) => !prev);
      }
      if (e.ctrlKey && e.code === "KeyB") {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      }
      if (e.ctrlKey && e.code === "KeyI") {
        e.preventDefault();
        setIsRightSidebarOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Global State logic
  useEffect(() => {
    const handleClick = () => setContextMenu({ visible: false, x: 0, y: 0, index: null });
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const theme = meta?.theme || 'theme-cyberpunk';
  const displayFiles = files;
  const activeFile = files.find(f => f.key === activeTab) || files[0]; // fallback
  const editorContent = activeFile ? fileContents?.[activeFile.key] : "// Open a file from the explorer to begin writing code...";
  const [storageUsage, setStorageUsage] = useState(0);

  // Calculate approximate storage usage
  useEffect(() => {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      total += (localStorage.getItem(key)?.length || 0) * 2; // ~2 bytes per char
    }
    const limit = 5 * 1024 * 1024; // 5MB limit
    setStorageUsage(Math.min(100, Math.round((total / limit) * 100)));
  }, [history, customTheme, questions, fileContents]);

  // Apply Custom Theme to Monaco Editor
  useEffect(() => {
    if (monacoInstance && monacoInstance.monaco) {
      const themeName = 'nebula-theme-' + customTheme.primary.replace('#', '');
      monacoInstance.monaco.editor.defineTheme(themeName, {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: 'comment', foreground: '6272a4', fontStyle: 'italic' },
          { token: 'keyword', foreground: customTheme.primary.replace('#', '') },
          { token: 'identifier', foreground: 'e8e8e8' },
          { token: 'string', foreground: customTheme.secondary.replace('#', '') },
        ],
        colors: {
          'editor.background': customTheme.surface,
          'editor.foreground': '#e8e8e8',
          'editor.lineHighlightBackground': '#ffffff08',
          'editorCursor.foreground': customTheme.primary,
          'editorWhitespace.foreground': '#ffffff10',
          'editorIndentGuide.background': '#ffffff05',
          'editorIndentGuide.activeBackground': '#ffffff15',
          'editor.selectionBackground': customTheme.primary + '33',
        }
      });
      monacoInstance.monaco.editor.setTheme(themeName);
    }
  }, [customTheme, monacoInstance]);

  useEffect(() => {
    const timer = setTimeout(() => setIsAppLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => setToast({ show: false, msg: '' }), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  // Elite Feature: Sound Effects (Web Audio API)
  const playSound = (type) => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'success') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  };

  // Elite Feature: Auto-Scan Metadata & Symbol X-Ray
  useEffect(() => {
    if (!activeFile || !fileContents[activeFile.key]) return;
    const code = fileContents[activeFile.key];

    // Auto-Scan Metadata
    const nameMatch = code.match(/\/\/\s*Student\s*Name:\s*(.*)/i);
    const rollMatch = code.match(/\/\/\s*Roll\s*(?:No|Number):\s*(.*)/i);
    const labMatch = code.match(/\/\/\s*Lab\s*(?:No|Number):\s*(.*)/i);
    
    if (nameMatch && nameMatch[1].trim() !== meta.studentName) {
      dispatch(updateMetadata({ studentName: nameMatch[1].trim() }));
    }
    if (rollMatch && rollMatch[1].trim() !== meta.rollNumber) {
      dispatch(updateMetadata({ rollNumber: rollMatch[1].trim() }));
    }
    if (labMatch && labMatch[1].trim() !== meta.labNumber) {
      dispatch(updateMetadata({ labNumber: labMatch[1].trim() }));
    }

    // Symbol X-Ray (Functions/Classes)
    const functionRegex = /(?:void|int|float|double|char|string|bool)\s+(\w+)\s*\([^)]*\)\s*\{/g;
    const classRegex = /(?:class|struct)\s+(\w+)\s*\{/g;
    const foundSymbols = [];
    let match;
    while ((match = functionRegex.exec(code)) !== null) {
      foundSymbols.push({ name: match[1], type: 'function', line: code.substring(0, match.index).split('\n').length });
    }
    while ((match = classRegex.exec(code)) !== null) {
      foundSymbols.push({ name: match[1], type: 'class', line: code.substring(0, match.index).split('\n').length });
    }
    setSymbols(foundSymbols);
  }, [activeFile, fileContents]);

  const jumpToLine = (line) => {
    if (monacoInstance && monacoInstance.editor) {
      monacoInstance.editor.revealLineInCenter(line);
      monacoInstance.editor.setPosition({ lineNumber: line, column: 1 });
      monacoInstance.editor.focus();
      playSound('click');
    }
  };

  // Smart Input Parser
  useEffect(() => {
    if (!editorContent) return;
    const inputs = [];
    
    // Parse cin >> var1 >> var2;
    const cinRegex = /cin\s*>>([^;]+);/g;
    let match;
    while ((match = cinRegex.exec(editorContent)) !== null) {
      const vars = match[1].split('>>').map(v => v.trim()).filter(v => v.length > 0);
      inputs.push(...vars);
    }
    
    // Parse getline(cin, var);
    const getlineRegex = /getline\s*\(\s*cin\s*,\s*([^)]+)\)/g;
    while ((match = getlineRegex.exec(editorContent)) !== null) {
      inputs.push(match[1].trim());
    }

    setSmartInputs(inputs);
  }, [editorContent]);

  // Monaco Error Markers
  useEffect(() => {
    if (!monacoInstance || !results || !activeFile) return;
    const { editor, monaco } = monacoInstance;
    
    const activeResult = results.results.find(r => r.filename === activeFile.name);
    if (!activeResult || activeResult.success) {
      monaco.editor.setModelMarkers(editor.getModel(), 'compiler', []);
      if (activeResult?.success) playSound('success');
      return;
    }
    
    playSound('click'); // Error tone (reusing click for now)
    const errorOutput = activeResult.compileOutput || activeResult.runOutput || "";
    const regex = /:(\d+):(\d+):\s+(error|warning|note):\s+(.*)/g;
    
    const markers = [];
    let match;
    while ((match = regex.exec(errorOutput)) !== null) {
      const line = parseInt(match[1]);
      const col = parseInt(match[2]);
      const severity = match[3] === 'error' ? monaco.MarkerSeverity.Error : 
                       match[3] === 'warning' ? monaco.MarkerSeverity.Warning : 
                       monaco.MarkerSeverity.Info;
      const message = match[4];
      
      markers.push({
        startLineNumber: line,
        startColumn: col,
        endLineNumber: line,
        endColumn: col + 10, // arbitrary visual length
        message: message,
        severity: severity
      });
    }
    
    monaco.editor.setModelMarkers(editor.getModel(), 'compiler', markers);
  }, [results, activeFile, monacoInstance]);

  // Elite Feature: Backend True AST Flowchart
  useEffect(() => {
    if (!activeFile || !fileContents[activeFile.key]) return;
    const code = fileContents[activeFile.key];
    const controller = new AbortController();

    const fetchFlowchart = async () => {
      try {
        const res = await fetch('/api/analyze/cfg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
          signal: controller.signal
        });
        if (res.ok) {
          const mermaidStr = await res.text();
          if (mermaidStr.startsWith('graph')) {
            setCompilerFlowchart(mermaidStr);
          }
        }
      } catch (e) {
        if (e.name !== 'AbortError') {
          console.warn("Backend Flowchart Analysis Unavailable, using local heuristics.");
        }
      }
    };

    const timer = setTimeout(fetchFlowchart, 1000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeFile, fileContents]);

  // Initialize Mermaid for PDF and Background Rendering
  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      flowchart: {
        htmlLabels: false, // CRITICAL: Prevents tainted canvas in PDF generation
        useMaxWidth: true,
      },
      themeVariables: {
        primaryColor: '#1a1a1f',
        primaryTextColor: '#fff',
        primaryBorderColor: '#00f3ff',
        lineColor: '#00f3ff',
      }
    });
  }, []);

  // Simulate terminal stream
  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      if (i < TERMINAL_LINES.length) {
        const line = TERMINAL_LINES[i];  // capture before increment
        i++;
        if (line) setVisibleLines((prev) => [...prev, line]);
      } else {
        clearInterval(interval);
      }
    }, 600);
    return () => clearInterval(interval);
  }, []);

  // React to compiling state
  useEffect(() => {
    if (isCompiling) {
      // Clear the terminal and start fresh for the new compilation
      setVisibleLines([{ tag: "BUILD", msg: `Compiling files...` }]);
    } else if (results?.results && !isCompiling) {
      const activeResult = results.results.find(r => r.filename === activeFile?.name) || results.results[0];
      
      if (activeResult) {
        const isTimeout = activeResult.exitCode === 124 || activeResult.error?.includes("timed out");
        const isCompileError = !activeResult.success && !isTimeout;
        
        const buildStatus = isCompileError ? `Compilation FAILED!` : `Compilation successful [exit 0]`;
        const runOut = activeResult.runOutput || activeResult.compileOutput || "";
        
        const terminalUpdates = [];
        terminalUpdates.push({ tag: "BUILD", msg: buildStatus });

        if (!isCompileError) {
          terminalUpdates.push({ tag: "RUN", msg: `Executing ${activeResult.filename}...` });
          
          if (runOut.trim()) {
            runOut.split('\n').filter(l => l.trim()).forEach(line => {
              terminalUpdates.push({ tag: "OUTPUT", msg: line });
            });
          } else if (!isTimeout) {
            terminalUpdates.push({ tag: "OUTPUT", msg: "(no output returned)" });
          }

          if (isTimeout) {
            terminalUpdates.push({ tag: "LOG", msg: activeResult.error || "Execution timed out after 3 seconds" });
          }
        } else {
          if (activeResult.compileOutput?.trim()) {
             activeResult.compileOutput.split('\n').filter(l => l.trim()).forEach(line => {
                terminalUpdates.push({ tag: "ERR", msg: line });
             });
          }
        }

        terminalUpdates.push({ tag: "SYS", msg: `Execution complete. Memory segment released.` });
        setVisibleLines((prev) => [...prev, ...terminalUpdates]);
      }
    }
  }, [isCompiling, results, activeFile]);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.scrollTop = termRef.current.scrollHeight;
    }
  }, [visibleLines]);

  const handleUpload = (e) => {
    const rawFiles = Array.from(e.target.files || []);
    const validFiles = rawFiles.filter((f) => f instanceof Blob && /\.(cpp|c|h)$/i.test(f.name));
    if (!validFiles.length) return;
    const newMeta = validFiles.map((f) => ({
      name: f.name,
      path: f.name,
      size: f.size,
      lastModified: f.lastModified,
      key: `upload::${f.name}`,
    }));
    // Replace completely instead of appending
    dispatch(resetDoc());
    dispatch(setFiles([...newMeta]));
    dispatch(updateMetadata({ workspaceName: "WORKSPACE" }));
    setActiveIdx(0);
    validFiles.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        dispatch(updateFileContent({
          fileKey: `upload::${f.name}`,
          content: ev.target.result,
        }));
      };
      reader.readAsText(f);
    });
  };

  const handleFolderUpload = (e) => {
    const rawFiles = Array.from(e.target.files || []);
    const validFiles = rawFiles.filter((f) => f instanceof Blob && /\.(cpp|c|h)$/i.test(f.name));
    if (!validFiles.length) return;
    
    let workspaceName = "WORKSPACE";
    if (validFiles[0].webkitRelativePath) {
      workspaceName = validFiles[0].webkitRelativePath.split('/')[0] || "WORKSPACE";
    }

    const newMeta = validFiles.map((f) => ({
      name: f.name,
      path: f.webkitRelativePath || f.name,
      size: f.size,
      lastModified: f.lastModified,
      key: `upload::${f.webkitRelativePath || f.name}`,
    }));
    // Replace completely instead of appending
    dispatch(resetDoc());
    dispatch(setFiles([...newMeta]));
    dispatch(updateMetadata({ workspaceName: workspaceName.toUpperCase() }));
    setActiveIdx(0);
    validFiles.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        dispatch(updateFileContent({
          fileKey: `upload::${f.webkitRelativePath || f.name}`,
          content: ev.target.result,
        }));
      };
      reader.readAsText(f);
    });
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const rawFiles = Array.from(e.dataTransfer.files || []);
    const validFiles = rawFiles.filter((f) => f instanceof Blob && /\.(cpp|c|h)$/i.test(f.name));
    if (!validFiles.length) return;
    
    const newMeta = validFiles.map((f) => ({
      name: f.name,
      path: f.name,
      size: f.size,
      lastModified: f.lastModified,
      key: `upload::${f.name}`,
    }));
    
    // Deduplicate: replace existing files with same key
    const existingKeys = new Set(newMeta.map(m => m.key));
    const filteredOldFiles = files.filter(f => !existingKeys.has(f.key));
    dispatch(setFiles([...filteredOldFiles, ...newMeta]));
    
    validFiles.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        dispatch(updateFileContent({
          fileKey: `upload::${f.name}`,
          content: ev.target.result,
        }));
      };
      reader.readAsText(f);
    });
  };

  const handleNewFile = () => {
    setModalConfig({
      isOpen: true,
      type: 'prompt',
      title: 'Create New File',
      message: 'Enter file name (e.g. task_03.cpp):',
      inputValue: '',
      onConfirm: async (name) => {
        if (!name) return;
        if (!name.endsWith('.cpp') && !name.endsWith('.c') && !name.endsWith('.h')) name += '.cpp';
        
        const initialContent = "// " + name + "\n#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n";
        let newFileMeta;

        if (onCreateOnDisk) {
          const result = await onCreateOnDisk(name, initialContent);
          if (result) {
            newFileMeta = { 
              name: result.file.name, 
              size: result.file.size, 
              lastModified: result.file.lastModified, 
              key: result.fKey,
              fromDisk: true 
            };
            dispatch(updateFileContent({ fileKey: result.fKey, content: initialContent }));
          }
        }

        if (!newFileMeta) {
          const blob = new Blob([initialContent], { type: "text/plain" });
          const f = new File([blob], name, { type: "text/plain" });
          const fKey = `new::${name}`;
          newFileMeta = { name: f.name, size: f.size, lastModified: f.lastModified, key: fKey };
          dispatch(updateFileContent({ fileKey: fKey, content: initialContent }));
        }

        // Deduplicate new files
        const filteredOldFiles = files.filter(f => f.key !== newFileMeta.key);
        dispatch(setFiles([...filteredOldFiles, newFileMeta]));
        setActiveIdx(files.length);
        playSound('success');
      }
    });
  };

  const handleRemoveFile = (e, index) => {
    if (e) e.stopPropagation();
    const fileToRemove = files[index];
    if (!fileToRemove) return;

    const fileKey = fileToRemove.key;
    dispatch(removeFile(fileKey));
    if (onRemoveFromDisk) onRemoveFromDisk(fileKey);

    // SCRUB HISTORY: Remove this file from all snapshots
    setHistory(prevHistory => prevHistory.map(snap => {
      const updatedFiles = snap.files.filter(f => f.key !== fileKey);
      const updatedContents = { ...snap.fileContents };
      const updatedDescriptions = snap.fileDescriptions ? { ...snap.fileDescriptions } : {};
      
      delete updatedContents[fileKey];
      delete updatedDescriptions[fileKey];
      
      return {
        ...snap,
        files: updatedFiles,
        fileContents: updatedContents,
        fileDescriptions: updatedDescriptions
      };
    }).filter(snap => snap.files.length > 0));

    // Close context menu
    setContextMenu({ visible: false, x: 0, y: 0, index: null });

    const updatedFiles = files.filter((_, i) => i !== index);
    if (updatedFiles.length === 0) {
      dispatch(updateMetadata({ workspaceName: "SOURCE FILES" }));
      setSymbols([]);
    }
    if (activeIdx >= updatedFiles.length) {
      setActiveIdx(Math.max(0, updatedFiles.length - 1));
    }
  };

  const handleClearAll = () => {
    dispatch(resetDoc());
    dispatch(updateMetadata({ workspaceName: "SOURCE FILES" }));
    dispatch(clearHistory()); // Full state cleanup
    setSymbols([]);
    setActiveIdx(0);
    playSound('click');
  };

  const handleDownloadWorkspace = async () => {
    const zip = new JSZip();
    const projectFolder = zip.folder(currentProjectName || "Nebula_Workspace");
    
    let addedCount = 0;
    files.forEach(file => {
      const content = fileContents[file.key];
      if (content !== undefined) {
        // Use the file's path if available, otherwise just its name
        const filePath = file.path || file.name;
        projectFolder.file(filePath, content);
        addedCount++;
      }
    });

    if (addedCount === 0) {
      setModalConfig({ isOpen: true, type: 'alert', title: 'DOWNLOAD FAILED', message: 'No files found in the current workspace to download.' });
      return;
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${currentProjectName || "Nebula_Project"}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    setToast({ show: true, msg: `Workspace Downloaded (${addedCount} files)` });
    playSound('success');
  };

  // Elite Feature: Workspace Teleport (Export/Import)
  const handleTeleportExport = () => {
    const data = {
      files,
      fileContents,
      fileDescriptions: questions,
      metadata: meta,
      tree: fileTree,
      projectName: currentProjectName
    };
    
    // ULTIMATE FIX: Switch to Hex encoding (100% immune to control char corruption)
    const jsonStr = JSON.stringify(data);
    const bytes = new TextEncoder().encode(jsonStr);
    const hex = Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    setModalConfig({
      isOpen: true,
      type: 'prompt',
      title: 'TELEPORT CODE GENERATED',
      message: 'The code below is your full workspace DNA. It has been copied to your clipboard, but you can also copy it manually from here:',
      inputValue: hex
    });
    navigator.clipboard.writeText(hex);
    playSound('success');
  };

  const handleTeleportImport = () => {
    setModalConfig({
      isOpen: true,
      type: 'prompt',
      title: 'TELEPORT INBOUND',
      message: 'Paste your workspace teleport HEX code here:',
      inputValue: '',
      onConfirm: (rawStr) => {
        try {
          const hex = rawStr.replace(/[^0-9a-fA-F]/g, ''); // Remove any non-hex junk
          // Decode Hex to Bytes
          const bytes = new Uint8Array(hex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
          const decoded = new TextDecoder().decode(bytes);
          const data = JSON.parse(decoded);
          
          dispatch(setBulkState({
            files: data.files,
            fileContents: data.fileContents,
            questions: data.fileDescriptions,
            metadata: data.metadata
          }));
          
          if (data.tree) {
            setFileTree(data.tree);
            // Ensure folders are expanded
            setExpandedFolders({ [data.tree.path]: true });
          }
          
          if (data.projectName) onProjectRename(data.projectName);
          
          setActiveIdx(0);
          playSound('success');
          
          setModalConfig({
            isOpen: true,
            type: 'prompt',
            title: 'TELEPORT SUCCESSFUL',
            message: 'Workspace DNA has been reconstructed. Would you like to download this workspace as a physical .ZIP file for local access?',
            inputValue: 'YES',
            onConfirm: (val) => {
              if (val.toUpperCase() === 'YES') handleDownloadZip();
            }
          });
        } catch (e) {
          console.error("Teleport Error:", e);
          setModalConfig({ isOpen: true, type: 'alert', title: 'TELEPORT FAILED', message: 'Invalid or Corrupted teleport hex code. Please ensure you copied the entire code.' });
        }
      }
    });
  };

  // Elite Feature: Time Machine (Snapshot)
  const takeSnapshot = () => {
    if (storageUsage >= 98) {
      setModalConfig({
        isOpen: true,
        type: 'alert',
        title: 'STORAGE CAPACITY REACHED',
        message: 'Your workspace history is full. Please delete some old snapshots using the [×] icon to make room for this new snapshot! We do not delete your work automatically to ensure your data is safe.'
      });
      return;
    }

    const options = [
      { value: 'ALL', label: 'Full Workspace (All Files)' },
      ...(activeFile ? [{ value: 'CURRENT', label: `Current File (${activeFile.name})` }] : [])
    ];

    const isUpToDate = (choice) => {
      if (history.length === 0) return false;
      const latest = history[0];
      
      if (choice === 'ALL') {
        if (files.length !== latest.files.length) return false;
        return files.every(f => {
          return latest.fileContents[f.key] === fileContents[f.key] && 
                 latest.fileDescriptions[f.key] === questions[f.key];
        });
      } else {
        if (!activeFile) return false;
        return latest.fileContents[activeFile.key] === fileContents[activeFile.key] && 
               latest.fileDescriptions[activeFile.key] === questions[activeFile.key];
      }
    };

    setModalConfig({
      isOpen: true,
      type: 'select',
      title: 'TAKE SNAPSHOT',
      message: 'What would you like to include in this snapshot?',
      options,
      inputValue: 'ALL',
      onConfirm: (choice) => {
        if (isUpToDate(choice)) {
          setToast({ show: true, msg: 'Snapshot up to date' });
          playSound('click');
          return;
        }

        const createSnapshot = (selectedChoice) => {
          let snapFiles = files;
          let snapContents = fileContents;
          let snapDescriptions = questions;

          if (selectedChoice === 'CURRENT' && activeFile) {
            snapFiles = [activeFile];
            snapContents = { [activeFile.key]: fileContents[activeFile.key] };
            snapDescriptions = { [activeFile.key]: questions[activeFile.key] };
          }

          const snapshot = {
            time: new Date().toLocaleTimeString(),
            files: JSON.parse(JSON.stringify(snapFiles)),
            fileContents: JSON.parse(JSON.stringify(snapContents)),
            fileDescriptions: JSON.parse(JSON.stringify(snapDescriptions))
          };
          
          dispatch(addSnapshot(snapshot));
          playSound('success');
          setToast({ show: true, msg: `Snapshot Created (T-1)` });
          setTimeout(() => setToast({ show: false, msg: '' }), 3000);
        };

        if (choice === 'ALL') {
          // Nested confirmation for "ALL"
          setTimeout(() => {
            setModalConfig({
              isOpen: true,
              type: 'prompt', 
              title: 'CONFIRM FULL SNAPSHOT',
              message: 'If you select this, the previous snapshot will be removed or replaced by this.',
              inputValue: '',
              onConfirm: () => createSnapshot('ALL')
            });
          }, 150);
        } else {
          createSnapshot('CURRENT');
        }
      }
    });
  };

  const handleCompareSnapshot = (snap) => {
    if (!activeFile) return;
    const original = snap.fileContents[activeFile.key];
    if (!original) {
      setModalConfig({ isOpen: true, type: 'alert', title: 'COMPARISON ERROR', message: 'The current file does not exist in this snapshot.' });
      return;
    }
    setDiffMode({ active: true, original, title: `T-${history.indexOf(snap) + 1} (${snap.time})` });
  };
  const handleViewTemporalFlowchart = async (snap) => {
    if (!activeFile) return;
    const code = snap.fileContents[activeFile.key];
    if (!code) return;

    setFlowchart({ isOpen: true, loading: true, data: "" });
    try {
      const response = await fetch(`${COMPILER_API}/analyze/cfg`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await response.json();
      setFlowchart({ isOpen: true, loading: false, data: data.mermaid || "graph TD\n  Start --> Error" });
    } catch (err) {
      console.error("Temporal Analysis Error:", err);
      setFlowchart({ isOpen: true, loading: false, data: "graph TD\n  Start --> Failed_Analysis" });
    }
  };
  const handleAnalyzeMemory = async (codeToAnalyze) => {
    // Priority: codeToAnalyze > current active file content > fallback null
    const currentCode = codeToAnalyze || (activeTab ? fileContents[activeTab] : null);
    if (!currentCode || currentCode.trim() === "") return;

    try {
      const response = await fetch(`${COMPILER_API}/api/analyze/memory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: currentCode })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      dispatch(setMemorySnapshot(data));
    } catch (err) {
      console.error("Memory Analysis Error:", err);
    }
  };

  const restoreSnapshot = (snap) => {
    const options = [
      { value: 'ALL', label: 'Full Workspace (All Files)' },
      ...snap.files.map(f => ({ value: `FILE:${f.key}`, label: `File: ${f.name}` }))
    ];

    setModalConfig({
      isOpen: true,
      type: 'select', 
      title: 'RESTORE FROM SNAPSHOT',
      message: `Select what you would like to restore from this state (${snap.time}).\n\nWARNING: "Full Workspace" will replace all current files!`,
      options,
      inputValue: activeFile ? `FILE:${activeFile.key}` : 'ALL',
      onConfirm: (choice) => {
        if (choice === 'ALL') {
          dispatch(setBulkState({
            files: snap.files,
            fileContents: snap.fileContents,
            questions: snap.fileDescriptions
          }));
          if (snap.files.length > 0) setActiveTab(snap.files[0].key);
          playSound('success');
        } else if (choice.startsWith('FILE:')) {
          const fileKey = choice.replace('FILE:', '');
          const restoredContent = snap.fileContents[fileKey];
          if (restoredContent !== undefined) {
            dispatch(updateFileContent({ fileKey: fileKey, content: restoredContent }));
            handleAnalyzeMemory(restoredContent);
            // Auto-switch to the restored file
            setActiveTab(fileKey);
            playSound('success');
          } else {
            setModalConfig({ isOpen: true, type: 'alert', title: 'RESTORE ERROR', message: 'File version not found in snapshot.' });
          }
        }
      }
    });
    playSound('click');
  };

  // Elite Feature: PDF Auto-Grader
  const handleAutoGrade = () => {
    if (!editorContent) return;
    let score = 85;
    const notes = [];
    
    if (editorContent.length < 100) { notes.push("Code is very short."); score -= 10; }
    if (!editorContent.includes("//")) { notes.push("No comments found! (-15)"); score -= 15; }
    if (editorContent.includes("using namespace std;")) { notes.push("Using namespace std is generally discouraged but common in labs."); }
    if (!editorContent.includes("return 0;")) { notes.push("Missing return 0 in main? (-5)"); score -= 5; }
    
    setModalConfig({
      isOpen: true,
      type: 'alert',
      title: `REPORT GRADE FORECAST: ${score}%`,
      message: notes.length > 0 ? "Suggestions:\n- " + notes.join("\n- ") : "Perfect! Your code follows all best practices."
    });
    playSound(score > 70 ? 'success' : 'click');
  };

  // Elite Feature: Neural Explainer (Mock Logic)
  const explainCode = () => {
    if (!monacoInstance || !monacoInstance.editor) return;
    const selection = monacoInstance.editor.getSelection();
    const model = monacoInstance.editor.getModel();
    if (!selection || !model) return;
    const text = model.getValueInRange(selection);
    
    let explanation = "This code block handles program logic. [NEURAL_ENGINE_SIMULATED]";
    if (text.includes("for")) explanation = "This is a 'for' loop that repeats a block of code a specific number of times.";
    if (text.includes("cout")) explanation = "This instruction sends data to the Standard Output (Screen).";
    if (text.includes("int")) explanation = "You are declaring an Integer variable to store whole numbers.";
    if (text.includes("include")) explanation = "This is a preprocessor directive that imports a library into your project.";
    
    setModalConfig({
      isOpen: true,
      type: 'alert',
      title: 'NEURAL EXPLANATION',
      message: explanation
    });
    setExplainer({ ...explainer, isOpen: false });
    playSound('click');
  };

  const generateLogicFlow = () => {
    if (!activeFile) return;
    const code = fileContents[activeFile.key] || "";
    
    // Use the robust parser instead of the simple inline one
    const mermaidCode = parseCppToMermaid(code);
    
    setFlowchart({ isOpen: true, mermaidCode });
  };

  const deleteSnapshot = (idx) => {
    dispatch(removeSnapshot(idx));
    playSound('click');
  };

  const handleCompileClick = () => {
    setIsBottomOpen(true);
    // Use interactive WebSocket streaming for live I/O
    const code = activeTab ? fileContents[activeTab] : null;
    if (code && code.trim().length > 5) {
      runInteractive(code);
    } else {
      runBuild(); // Fallback to batch if no active file
    }
    handleAnalyzeMemory();
    playSound('click');
  };

  const handlePreviewPDF = async () => {
    if (!meta?.studentName || !meta?.rollNumber) {
      handleGenerateReport(); // reuse validation
      return;
    }
    await generateFullReport();
  };

  const drawNativeFlowchart = (doc, code, startX, startY, width) => {
    const codeLines = code.split('\n')
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('#') && !l.startsWith('/') && !l.startsWith('{') && !l.startsWith('}'))
      .slice(0, 25); // Increase limit to show more logic

    let curY = startY;
    const boxW = 80;
    const boxH = 12;
    const centerX = startX + width / 2;
    const boxX = centerX - boxW / 2;
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;

    doc.setDrawColor(0, 243, 255); // Cyan
    doc.setLineWidth(0.5);
    doc.setFont("courier", "bold");
    doc.setFontSize(8);

    const checkPage = (h) => {
      if (curY + h > pageHeight - margin) {
        doc.addPage();
        curY = margin + 10;
        return true;
      }
      return false;
    };

    const drawConnector = (yPos) => {
      doc.line(centerX, yPos - 10, centerX, yPos);
      doc.line(centerX - 2, yPos - 2, centerX, yPos);
      doc.line(centerX + 2, yPos - 2, centerX, yPos);
    };

    // 1. START NODE
    doc.roundedRect(boxX + 10, curY, boxW - 20, boxH, 5, 5, 'S');
    doc.text("START", centerX, curY + boxH/2 + 2, { align: "center" });
    curY += boxH + 10;

    // 2. CODE NODES
    codeLines.forEach((line) => {
      checkPage(boxH + 15);
      drawConnector(curY);
      
      let cleanText = line.replace(/[;{}]/g, "").substring(0, 35).trim();
      doc.setFont("courier", "normal");
      doc.setFontSize(7);

      if (line.includes('if') || line.includes('while') || line.includes('for')) {
        doc.line(centerX, curY, centerX + boxW/2, curY + boxH/2);
        doc.line(centerX + boxW/2, curY + boxH/2, centerX, curY + boxH);
        doc.line(centerX, curY + boxH, centerX - boxW/2, curY + boxH/2);
        doc.line(centerX - boxW/2, curY + boxH/2, centerX, curY);
        doc.text(cleanText, centerX, curY + boxH/2 + 2, { align: "center" });
      } else if (line.includes('cout') || line.includes('cin')) {
        doc.line(boxX + 5, curY, boxX + boxW, curY);
        doc.line(boxX + boxW, curY, boxX + boxW - 5, curY + boxH);
        doc.line(boxX + boxW - 5, curY + boxH, boxX, curY + boxH);
        doc.line(boxX, curY + boxH, boxX + 5, curY);
        doc.text(cleanText, centerX, curY + boxH/2 + 2, { align: "center" });
      } else {
        doc.rect(boxX, curY, boxW, boxH, 'S');
        doc.text(cleanText, centerX, curY + boxH/2 + 2, { align: "center" });
      }

      curY += boxH + 10;
    });

    // 3. END NODE
    checkPage(boxH + 10);
    drawConnector(curY);
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.roundedRect(boxX + 10, curY, boxW - 20, boxH, 5, 5, 'S');
    doc.text("END", centerX, curY + boxH/2 + 2, { align: "center" });

    return curY + boxH;
  };

  const generateFullReport = async () => {
    if (files.length === 0) {
      setModalConfig({
        isOpen: true,
        type: 'alert',
        title: 'Project Empty',
        message: 'No files detected in workspace. Please create or upload code first.',
      });
      return;
    }
    
    // Simple PDF Generation for preview (mirroring backend logic as much as possible)
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text(`${meta.university || "LAB REPORT"}`, 105, 30, { align: "center" });
    doc.setFontSize(12);
    doc.text(`Department: ${meta.department || "Computer Science"}`, 20, 45);
    doc.text(`Student: ${meta.studentName || "N/A"}`, 20, 52);
    doc.text(`Roll No: ${meta.rollNumber || "N/A"}`, 20, 59);
    doc.text(`Course: ${meta.course || meta.labNumber || "N/A"}`, 20, 66);
    doc.line(20, 70, 190, 70);
    
    let y = 75;
    
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const settings = reportSettings[f.key] || { showCode: true, showOutput: true, showFlowchart: false };
      const code = fileContents[f.key] || "";
      const desc = questions[f.key] || "(No description provided)";
      
      // Page Management
      if (y > 230) {
        doc.addPage();
        y = 20;
      }

      doc.setFont("courier", "bold");
      doc.setFontSize(12);
      doc.text(`${i + 1}. Task: ${f.name}`, 20, y);
      y += 8;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const descLines = doc.splitTextToSize(`Question: ${desc}`, 160);
      doc.text(descLines, 25, y);
      y += (descLines.length * 5) + 5;
      
      // 1. Source Code Section
      if (settings.showCode !== false) {
        doc.setFont("courier", "bold");
        doc.text("Source Code:", 25, y);
        y += 6;
        doc.setFont("courier", "normal");
        doc.setFontSize(8);
        const codeLines = doc.splitTextToSize(code, 160);
        const previewLines = codeLines.slice(0, 100); // Increased limit for report
        doc.text(previewLines, 25, y);
        y += (previewLines.length * 4) + 10;
      }

      // 2. Output Section
      if (settings.showOutput !== false) {
        if (y > 230) { doc.addPage(); y = 20; }
        const fileResult = results?.results?.find(r => r.filename === f.name);
        const outputText = fileResult ? (fileResult.stdout || fileResult.stderr || "Success (No output text)") : "Execution output not available.";
        
        doc.setFont("helvetica", "bold");
        doc.text("Execution Output:", 25, y);
        y += 6;
        doc.setFont("courier", "normal");
        doc.setFontSize(8);
        const outLines = doc.splitTextToSize(outputText, 160);
        doc.text(outLines.slice(0, 50), 25, y);
        y += (Math.min(outLines.length, 50) * 4) + 10;
      }

      // 3. Flowchart Section (Neural Map)
      if (settings.showFlowchart) {
        if (y > 180) { doc.addPage(); y = 20; }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text("Logic Architecture Map:", 25, y);
        y += 10;
        
        y = drawNativeFlowchart(doc, code, 25, y, 160);
        y += 10;
      }

      doc.line(20, y, 190, y);
      y += 10;
    }
    
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    setPreviewPdfUrl(url);
    playSound('success');
  };

  const handleDownloadZip = () => {
    if (files.length === 0) {
      setModalConfig({
        isOpen: true,
        type: 'alert',
        title: 'Download Error',
        message: 'No files available to download. Please upload or create a file first.',
      });
      return;
    }
    const zip = new JSZip();
    files.forEach((f) => {
      const code = fileContents[f.key] || "";
      zip.file(f.name, code);
    });
    zip.generateAsync({ type: "blob" }).then((content) => {
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LabProject_${meta.studentName || 'unnamed'}_${new Date().getTime()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const handleThemeToggle = () => {
    const themes = ['theme-cyberpunk', 'theme-jellyfish', 'theme-dracula', 'theme-midnight', 'theme-light'];
    const currentIndex = themes.indexOf(theme);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    dispatch(updateMetadata({ theme: nextTheme }));
  };

  const monacoTheme = theme === 'theme-light' ? 'light' : theme === 'theme-midnight' ? 'hc-black' : 'vs-dark';

  const handleFormatCode = () => {
    if (monacoInstance && monacoInstance.editor) {
      const { editor } = monacoInstance;
      editor.focus();
      editor.trigger('keyboard', 'editor.action.formatDocument', {});
    }
  };

  const handleGenerateReport = async () => {
    if (!meta?.studentName || !meta?.rollNumber) {
      setModalConfig({
        isOpen: true,
        type: 'alert',
        title: 'Incomplete Student Info',
        message: 'Please fill in your Student Name and Roll Number before generating the Lab Report. Click "Author Profile" in the editor header.',
      });
      setIsRightSidebarOpen(true);
      return;
    }
    await generateFullReport();
  };

  const handleInsertSnippet = (snippet) => {
    if (!snippet || !monacoInstance || !activeFile) return;

    const { editor } = monacoInstance;
    const model = editor.getModel();
    const currentContent = (model ? model.getValue() : '') || fileContents[activeFile.key] || '';

    // ── V4 Merger: returns { mode, code } ────────────────────
    const result = mergeStructuredSnippet(currentContent, snippet);
    const { mode, code } = result;

    if (!code) {
      editor.focus();
      setIsSnippetsOpen(false);
      setIsSidebarOpen(true);
      return;
    }

    if (mode === 'cursor') {
      // Pure inline snippet (for/while/switch etc.) — insert at cursor only
      const pos = editor.getPosition();
      const range = {
        startLineNumber: pos.lineNumber, startColumn: pos.column,
        endLineNumber: pos.lineNumber,   endColumn: pos.column,
      };
      editor.executeEdits('snippet-cursor', [{
        identifier: { major: 1, minor: 1 }, range,
        text: '\n' + code + '\n', forceMoveMarkers: true,
      }]);
    } else {
      // mode='replace' — surgical merge result replaces entire file
      const fullRange = model.getFullModelRange();
      editor.executeEdits('cpp-merge', [{
        identifier: { major: 1, minor: 1 }, range: fullRange,
        text: code, forceMoveMarkers: true,
      }]);
      // Sync to Redux so PDF generator sees updated content
      dispatch(updateFileContent({ fileKey: activeFile.key, content: code }));
    }

    editor.focus();
    setIsSnippetsOpen(false);
    setIsSidebarOpen(true);
  };

  const handleOpenSnippets = () => {
    setActiveSection('SNIPPETS');
    setIsSidebarOpen(true);
    playSound('click');
  };

  const handleCloseSnippets = () => {
    setActiveSection('EXPLORER');
  };

  const handleMeta = (key) => (e) => dispatch(updateMetadata({ [key]: e.target.value }));

  const themeStyles = useMemo(() => {
    const primary = customTheme.primary;
    const hexToRgba = (hex, alpha) => {
      let r = 0, g = 0, b = 0;
      if (hex.length === 4) { r = parseInt(hex[1]+hex[1],16); g = parseInt(hex[2]+hex[2],16); b = parseInt(hex[3]+hex[3],16); }
      else if (hex.length === 7) { r = parseInt(hex[1]+hex[2],16); g = parseInt(hex[3]+hex[4],16); b = parseInt(hex[5]+hex[6],16); }
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };
    return {
      '--cyan': primary,
      '--cyan-dim': hexToRgba(primary, 0.33),
      '--cyan-glow': hexToRgba(primary, 0.13),
      '--border-cyan': hexToRgba(primary, 0.2),
      '--green': primary,
      '--green-dim': hexToRgba(primary, 0.33),
      '--green-glow': hexToRgba(primary, 0.13),
      '--green-bright': primary,
      '--border-green': hexToRgba(primary, 0.2),
      '--bg-surface': customTheme.surface,
      '--color-neon-purple': customTheme.secondary,
    };
  }, [customTheme]);

  const updateTreeWithChildren = (path, children) => {
    setFileTree(prev => {
      if (!prev) return prev;
      const newTree = JSON.parse(JSON.stringify(prev));
      const findAndReplace = (n) => {
        if (n.path === path) {
          n.children = children;
          return true;
        }
        if (n.children) {
          for (let child of n.children) {
            if (findAndReplace(child)) return true;
          }
        }
        return false;
      };
      findAndReplace(newTree);
      return newTree;
    });
  };

  /** Expand ancestry segments for slash or backslash paths (nested explorer). */
  const expandFolderAncestorsKeys = (parentPath, baseExpanded) => {
    const parts = String(parentPath).split(/[/\\]+/).filter(Boolean);
    let current = "";
    const next = { ...baseExpanded };
    parts.forEach((p) => {
      current = current ? `${current}/${p}` : p;
      next[current] = true;
    });
    return next;
  };

  const toggleFolder = async (node) => {
    const isExpanding = !expandedFolders[node.path];
    setExpandedFolders(prev => ({ ...prev, [node.path]: isExpanding }));
    setLastSelectedNode({ path: node.path, isDirectory: true });

    if (isExpanding && (!node.children || node.children.length === 0)) {
      try {
          if (node.path.startsWith('disk::') || !!externalTree) {
            const children = await onLazyLoad(node.path);
            if (children) updateTreeWithChildren(node.path, children);
          } else {
            const headers = {};
            if (user) {
              const token = await user.getIdToken();
              headers['Authorization'] = `Bearer ${token}`;
            }
            const res = await fetch(`/api/explorer/folder?path=${encodeURIComponent(node.path)}`, { headers });
            const data = await res.json();
            if (data.children) updateTreeWithChildren(node.path, data.children);
          }
      } catch (e) { console.error("Lazy load failed:", e); }
    }
  };

  const handleCollapseAll = () => {
    setExpandedFolders({});
  };

  const handleOpenFileFromTree = async (node) => {
    try {
      const rk = reduxKeyFromTreeNode(node);
      const tabEntry = { ...node, tabKey: rk };
      const pathNorm = String(node.path).replace(/\\/g, '/');
      const sep = pathNorm.lastIndexOf('/');
      const parentFromPath =
        sep >= 0 ? pathNorm.slice(0, sep) : currentProjectName;

      /**
       * Any path stored under disk::* (opened folder/files via File System Access API).
       */
      if (!node.isDirectory && rk.startsWith('disk::')) {
        if (!openTabs.some((t) => (t.tabKey ?? reduxKeyFromTreeNode(t)) === rk)) {
          setOpenTabs([...openTabs, tabEntry]);
        }
        setActiveTab(rk);
        let content = fileContents[rk];
        
        if (content === undefined && onReadFile) {
          content = await onReadFile(rk);
        }

        if (content === undefined || content === null) {
          setToast({
            show: true,
            msg: "File content not loaded yet — expand parent folder first.",
          });
        }
        setLastSelectedNode({
          path: node.isDirectory ? node.path : parentFromPath,
          isDirectory: true,
        });
        return;
      }

      /** Server-backed workspace — backend-relative segments. */
      if (!node.isDirectory) {
        const res = await fetch(
          `/api/explorer/file/read?path=${encodeURIComponent(node.path)}`,
        );
        const data = await res.json().catch(() => ({}));
        if (data.error) {
          setToast({
            show: true,
            msg: data.error || "Could not open file.",
          });
          setLastSelectedNode({
            path: node.isDirectory ? node.path : parentFromPath,
            isDirectory: true,
          });
          return;
        }
        if (data.content !== undefined) {
          if (!openTabs.some((t) => (t.tabKey ?? reduxKeyFromTreeNode(t)) === rk)) {
            setOpenTabs([...openTabs, tabEntry]);
          }
          setActiveTab(rk);
          const existing = files.find((f) => f.key === rk);
          if (!existing) {
            dispatch(
              setFiles([
                ...files,
                { key: rk, name: node.name, size: node.size },
              ]),
            );
          }
          dispatch(
            updateFileContent({ fileKey: rk, content: data.content }),
          );
        }
      }

      setLastSelectedNode({
        path: node.isDirectory ? node.path : parentFromPath,
        isDirectory: true,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateNewFile = () => {
    // Priority 1: Context Menu Node
    // Priority 2: Last Clicked Node (Folder)
    // Priority 3: Root
    let parentPath = currentProjectName;
    
    if (nodeContextMenu.visible && nodeContextMenu.isDirectory) {
      parentPath = nodeContextMenu.path;
    } else if (lastSelectedNode && lastSelectedNode.isDirectory) {
      parentPath = lastSelectedNode.path;
    }
    
    setEditingNode({ type: 'create_file', parentPath });
    // Ensure all ancestors are expanded
    if (parentPath !== currentProjectName) {
      setExpandedFolders(expandFolderAncestorsKeys(parentPath, expandedFolders));
    }
  };

  const handleCreateNewFolder = () => {
    let parentPath = currentProjectName;

    if (nodeContextMenu.visible && nodeContextMenu.isDirectory) {
      parentPath = nodeContextMenu.path;
    } else if (lastSelectedNode && lastSelectedNode.isDirectory) {
      parentPath = lastSelectedNode.path;
    }

    setEditingNode({ type: 'create_folder', parentPath });
    if (parentPath !== currentProjectName) {
      setExpandedFolders(expandFolderAncestorsKeys(parentPath, expandedFolders));
    }
  };

  const handleNodeContextMenu = (e, node) => {
    e.preventDefault();
    e.stopPropagation();
    setNodeContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      path: node.path,
      name: node.name,
      size: node.size,
      isDirectory: node.isDirectory
    });
  };

  const handleDragStart = (e, node) => {
    e.dataTransfer.setData("nodePath", node.path);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleNodeDrop = async (e, targetFolder) => {
    e.preventDefault();
    const sourcePath = e.dataTransfer.getData("nodePath");
    if (!sourcePath || sourcePath === targetFolder.path) return;

    try {
      const isLocal = sourcePath.startsWith('disk::') || !!externalTree;
      const fileName = sourcePath.includes('/') ? sourcePath.split('/').pop() : sourcePath;
      const newPath = `${targetFolder.path}/${fileName}`;

      if (isLocal) {
        // Local move logic (conceptual as File System Access API has limited move support)
        alert("Moving local files via drag-and-drop is currently in development. Please use the server workspace for full move support.");
      } else {
        const resMove = await fetch(`/api/explorer/move`, { 
          method: 'POST', 
          body: JSON.stringify({ path: sourcePath, newPath }), 
          headers: {'Content-Type': 'application/json'}
        });
        if (!resMove.ok) {
          const msg = await resMove.text().catch(() => '');
          console.error("explorer/move failed:", resMove.status, msg);
          setToast({ show: true, msg: "Move failed (check backend path)." });
        } else {
          fetchTree();
        }
      }
    } catch(e) { console.error(e); }
  };

  const handleInlineAction = async (value) => {
    if (!value) {
      setEditingNode(null);
      return;
    }
    const { type, path, parentPath } = editingNode;

    if (type === "rename") {
      if (externalTree) {
        setToast({
          show: true,
          msg: "Rename on disk workspace is not supported yet — use server workspace.",
        });
        setEditingNode(null);
        return;
      }
      try {
        const resRn = await fetch(`/api/explorer/rename`, {
          method: "POST",
          body: JSON.stringify({ path, newName: value }),
          headers: { "Content-Type": "application/json" },
        });
        if (!resRn.ok) {
          console.error(await resRn.text());
          setToast({ show: true, msg: "Rename failed." });
        } else {
          fetchTree();
        }
      } catch (e) {
        console.error("Rename failed:", e);
      }
      setEditingNode(null);
      return;
    }

    const inferLocal =
      !!externalTree ||
      (typeof path === "string" && path.startsWith("disk::")) ||
      (typeof parentPath === "string" && parentPath.startsWith("disk::"));
    const isLocal = inferLocal;

    try {
      if (isLocal) {
        if (type === "create_file") {
          await onCreateOnDisk(
            parentPath.replace("disk::", ""),
            value,
            false,
          );
        } else if (type === "create_folder") {
          await onCreateOnDisk(
            parentPath.replace("disk::", ""),
            value,
            true,
          );
        }
      } else {
        if (type === "create_file") {
          await fetch(`/api/explorer/file/create`, {
            method: "POST",
            body: JSON.stringify({ path: `${parentPath}/${value}` }),
            headers: { "Content-Type": "application/json" },
          });
        } else if (type === "create_folder") {
          await fetch(`/api/explorer/folder/create`, {
            method: "POST",
            body: JSON.stringify({ path: `${parentPath}/${value}` }),
            headers: { "Content-Type": "application/json" },
          });
        }
        fetchTree();
      }
    } catch (e) {
      console.error("Inline action failed:", e);
    }
    setEditingNode(null);
  };

  const handleDeleteNode = (path, isDirectory = false) => {
    setModalConfig({
      isOpen: true,
      type: 'confirm',
      title: 'TERMINATE OBJECT',
      message: `Are you sure you want to permanently delete ${path}?\nThis action is irreversible.`,
      onConfirm: async () => {
        try {
          if (externalTree) {
            if (isDirectory) {
              setToast({ show: true, msg: "Deleting folders from disk workspace is not implemented yet." });
              return;
            }
            const rk = path.startsWith("disk::") ? path : `disk::${path}`;
            await onRemoveFromDisk(rk);
            dispatch(removeFile(rk));
            setFileTree((prev) => (prev ? removeDescendantWithPath(prev, path) : null));
            const tk = rk;
            setOpenTabs((tabs) => tabs.filter((t) => reduxKeyFromTreeNode(t) !== tk && t.tabKey !== tk));
            if (activeTab === tk) setActiveTab("");
          } else {
            const res = await fetch(`/api/explorer/delete?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
            if (!res.ok) setToast({ show: true, msg: "Delete failed." });
            fetchTree();
          }
        } catch(e) {}
      }
    });
  };

  const handleDuplicateNode = async (path) => {
    try {
      if (externalTree) {
        setToast({ show: true, msg: "Duplicate is supported on server workspaces only." });
        return;
      }
      const resDup = await fetch(`/api/explorer/duplicate`, { method: 'POST', body: JSON.stringify({ path }), headers: {'Content-Type': 'application/json'}});
      if (!resDup.ok) setToast({ show: true, msg: "Duplicate failed." });
      fetchTree();
    } catch(e) {}
  };

  const renderTree = (node, depth = 0) => {
    if (!node) return null;
    const isExpanded = expandedFolders[node.path];
    const rk = reduxKeyFromTreeNode(node);
    const isActive = !node.isDirectory && activeTab === rk;
    const isSelected = lastSelectedNode?.path === node.path;
    const isEditing = editingNode && (
      (editingNode.type === 'rename' && editingNode.path === node.path) ||
      (editingNode.parentPath === node.path && (editingNode.type === 'create_file' || editingNode.type === 'create_folder'))
    );

    return (
      <div key={node.path} className="ide-tree-node-wrapper">
        <div 
          draggable="true"
          onDragStart={(e) => handleDragStart(e, node)}
          onDragOver={(e) => { if (node.isDirectory) e.preventDefault(); }}
          onDrop={(e) => { if (node.isDirectory) handleNodeDrop(e, node); }}
          onClick={() => node.isDirectory ? toggleFolder(node) : handleOpenFileFromTree(node)}
          onContextMenu={(e) => handleNodeContextMenu(e, node)}
          style={{ 
            paddingLeft: `12px`, 
          }}
          className={`ide-file-item ${isActive ? 'ide-file-item--active' : ''} ${isSelected ? 'ide-file-item--selected' : ''} ${node.isDirectory ? 'ide-file-item--directory' : ''}`}
        >
          <div className="ide-file-item__icon-wrapper">
            {getFileIcon(node)}
          </div>
          <div className="ide-file-item__label-container">
            {editingNode?.type === 'rename' && editingNode.path === node.path ? (
              <input 
                autoFocus
                className="ide-node-input"
                defaultValue={node.name}
                onFocus={(e) => e.target.select()}
                onBlur={(e) => handleInlineAction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleInlineAction(e.target.value);
                  if (e.key === 'Escape') setEditingNode(null);
                }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="ide-file-item__name">{node.name}</span>
            )}
          </div>
        </div>

        {node.isDirectory && isExpanded && (
          <div className="ide-tree-children-container">
            {/* Inline Creation Input */}
            {editingNode && editingNode.parentPath === node.path && (editingNode.type === 'create_file' || editingNode.type === 'create_folder') && (
              <div style={{ paddingLeft: `24px` }} className="ide-file-item ide-file-item--editing">
                <div className="ide-file-item__icon-wrapper">
                   {editingNode.type === 'create_folder' ? <Folder size={14} color="var(--cyan)" /> : <FileCode2 size={14} color="var(--text-dim)" />}
                </div>
                <input 
                  autoFocus
                  className="ide-node-input"
                  placeholder={editingNode.type === 'create_folder' ? "folder name..." : "file name..."}
                  onBlur={(e) => handleInlineAction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleInlineAction(e.target.value);
                    if (e.key === 'Escape') setEditingNode(null);
                  }}
                />
              </div>
            )}
            
            {node.children && node.children.length > 0 ? (
              node.children.map(child => renderTree(child, depth + 1))
            ) : (
              !isEditing && <div style={{ padding: '4px 0 4px 32px', opacity: 0.3, fontSize: '9px', fontStyle: 'italic' }}>
                (Empty Folder)
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (activeTab) {
      const timer = setTimeout(() => {
        handleAnalyzeMemory();
      }, 1000); // Debounce 1s
      return () => clearTimeout(timer);
    }
  }, [activeTab, fileContents[activeTab]]);

  return (
    <div className={`ide-root ${theme}`} style={themeStyles} onDragOver={handleDragOver} onDrop={handleDrop}>
      {/* Premium CSS-only background to prevent WebGL crashes */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', background: `radial-gradient(circle at 50% 50%, ${customTheme.primary}05 0%, transparent 70%)` }}></div>
      {/* ── HEADER ─────────────────────────────────────────── */}
      <header className="ide-header" style={{ height: '36px', padding: '0 12px' }}>
        <div className="ide-header__brand">
          <button 
            onClick={() => {
              setIsSidebarOpen(!isSidebarOpen);
            }}
            className="ide-action-btn"
            style={{ padding: '6px', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-primary)', marginRight: '8px', minWidth: 'auto' }}
            title="Toggle Sidebar"
          >
            <Menu size={16} />
          </button>

          <div 
            className="ide-navbar-dropdown-container"
            onMouseEnter={() => setIsFileMenuOpen(true)}
            onMouseLeave={() => setIsFileMenuOpen(false)}
          >
            <div className="ide-navbar-item">
              File
            </div>
            {isFileMenuOpen && (
              <div className="ide-navbar-dropdown">
                <div className="ide-dropdown-item" onClick={onOpenFiles}>
                  <span>Open File</span>
                  <span style={{ opacity: 0.5, fontSize: '8px' }}>Ctrl+O</span>
                </div>
                <div className="ide-dropdown-item" onClick={onOpenFolder}>
                  <span>Open Local Folder</span>
                </div>
                <div className="ide-dropdown-item" onClick={() => {
                  if (!isCloudEnabled) {
                     setModalConfig({
                       isOpen: true,
                       type: 'alert',
                       title: 'UNAUTHORIZED CLOUD ACCESS',
                       message: 'You are currently a Guest or your email is unverified. Please log in and verify your email to access server workspaces.'
                     });
                  } else {
                     setIsRemotePickerOpen(true);
                  }
                }}>
                  <span>Open Server Workspace</span>
                </div>
                <div className="ide-dropdown-item" onClick={onOpenFiles}>
                  <span>Open Files</span>
                </div>
                <div className="ide-dropdown-divider"></div>
                <div className="ide-dropdown-item" onClick={() => setAutoSave(!autoSave)}>
                  <span>Auto Save</span>
                  {autoSave ? <CheckSquare size={12} color="var(--cyan)" /> : <Square size={12} />}
                </div>
              </div>
            )}
          </div>
          <button 
            onClick={() => setIsBottomOpen(!isBottomOpen)}
            className="ide-action-btn"
            style={{ padding: '6px', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-primary)', marginRight: '12px', minWidth: 'auto' }}
            title="Toggle Terminal"
          >
            <Terminal size={16} />
          </button>
          <span className="ide-header__logo-bracket" style={{ fontSize: '13px' }}>[</span>
          <span className="ide-header__logo-text" style={{ fontSize: '13px', letterSpacing: '1px' }}>NEBULA</span>
          <span className="ide-header__logo-bracket" style={{ fontSize: '13px' }}>]</span>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderLeft: '1px solid #333', paddingLeft: '16px', marginLeft: '12px' }}>
            <input 
              type="text"
              value={currentProjectName}
              onChange={(e) => onProjectRename(e.target.value)}
              placeholder="Enter cloud file name"
              title="Project Name (Auto-saves)"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--cyan)',
                WebkitTextStroke: '0.5px var(--cyan)',
                textShadow: '0 0 2px var(--cyan)',
                fontSize: '11px',
                fontWeight: '900',
                width: '200px',
                outline: 'none',
                letterSpacing: '1px',
                textTransform: 'uppercase'
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-dim)', fontSize: '8px', letterSpacing: '1px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: isSyncing ? 'var(--cyan)' : '#444', boxShadow: isSyncing ? '0 0 10px var(--cyan)' : 'none', transition: 'all 0.3s' }}></div>
              {isSyncing ? 'SAVING' : 'SYNCED'}
            </div>
          </div>
        </div>

        <div className="ide-header__right">
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: '16px' }}>
              <button className="ide-action-btn" onClick={onCycleTheme} title="Cycle Global Theme" style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', minWidth: '32px' }}>
                <Palette size={16} />
              </button>
              <button className="ide-action-btn" onClick={() => {
                if (!isCloudEnabled) {
                   setModalConfig({
                     isOpen: true,
                     type: 'alert',
                     title: 'UNAUTHORIZED CLOUD ACCESS',
                     message: 'You are currently a Guest or your email is unverified. Please log in and verify your email to access server workspaces.'
                   });
                } else {
                   onCloudLoad();
                }
              }} title="Cloud Workspaces" style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', minWidth: '32px' }}>
                <Share2 size={16} />
              </button>
            <button className="icon-btn-sm" onClick={handleOpenSnippets} title="Snippet Library" style={{ color: activeSection === 'SNIPPETS' ? 'var(--cyan)' : 'inherit' }}>
              <Zap size={14} />
            </button>
            <button className="icon-btn-sm" onClick={handleGenerateReport} title="Export Lab Report">
              <Download size={14} />
            </button>
            <button className="icon-btn-sm" onClick={handleDownloadWorkspace} title="Download Workspace (.zip)" style={{ color: 'var(--cyan)' }}>
              <FolderUp size={14} />
            </button>

              {activeTab && (
                <button 
                  onClick={() => {
                     setIsBottomOpen(true);
                     handleCompileClick();
                  }} 
                  disabled={isCompiling}
                  className="premium-btn"
                  style={{ 
                    padding: '6px 14px', 
                    borderRadius: '8px', 
                    fontSize: '10px', 
                    fontWeight: '900',
                    background: isCompiling ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, var(--green-glow), transparent)',
                    border: '1px solid var(--border-green)',
                    color: isCompiling ? 'var(--text-dim)' : 'var(--green)',
                    letterSpacing: '1px',
                    textTransform: 'uppercase'
                  }}
                >
                  {isCompiling ? <RefreshCw size={12} className="spin" /> : <Play size={12} fill="currentColor" />}
                  {isCompiling ? 'CORE_BUSY' : 'COMPILE_RUN'}
                </button>
              )}
          </div>

           <div style={{ width: '1px', height: '18px', background: 'rgba(255,255,255,0.08)', margin: '0 12px' }}></div>

           <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginRight: '12px' }}>
             <div style={{ 
               width: '8px', 
               height: '8px', 
               borderRadius: '50%', 
               background: backendOk ? 'var(--green)' : '#ff3333', 
               boxShadow: backendOk ? '0 0 10px var(--green)' : 'none',
               animation: backendOk ? 'pulse-dot 2s infinite' : 'none'
             }}></div>
             <span style={{ fontSize: '10px', color: 'var(--text-dim)', fontWeight: '900', letterSpacing: '1px' }}>{backendOk ? 'CORE_ONLINE' : 'CORE_OFFLINE'}</span>
           </div>

           {user ? (
             <div style={{ display: 'flex', alignItems: 'center' }}>
               <div style={{ position: 'relative', cursor: 'pointer' }} onClick={onToggleProfile}>
                 <img 
                   src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}&background=00f3ff&color=000`} 
                   alt="User" 
                   style={{ 
                     width: '30px', 
                     height: '30px', 
                     borderRadius: '50%', 
                     border: '2px solid var(--border-cyan)',
                     transition: 'all 0.3s'
                   }} 
                   onMouseEnter={(e) => {
                     e.currentTarget.style.boxShadow = '0 0 15px var(--cyan-glow)';
                     e.currentTarget.style.transform = 'scale(1.05)';
                   }}
                   onMouseLeave={(e) => {
                     e.currentTarget.style.boxShadow = 'none';
                     e.currentTarget.style.transform = 'scale(1)';
                   }}
                 />
                 <div style={{ 
                   position: 'absolute', 
                   bottom: '0', 
                   right: '0', 
                   width: '10px', 
                   height: '10px', 
                   borderRadius: '50%', 
                   background: 'var(--green)', 
                   border: '2px solid var(--bg-surface)',
                   boxShadow: '0 0 5px var(--green)'
                 }}></div>
               </div>
             </div>
           ) : (
             <button onClick={onLogin} className="premium-btn" style={{ fontSize: '9px', padding: '6px 16px', borderRadius: '10px', fontWeight: '900' }}>LOGIN_SYSTEM</button>
           )}
        </div>
      </header>

      {/* ── MAIN BODY ──────────────────────────────────────── */}
      <div className="ide-body" style={{ position: 'relative' }}>
        {/* MODULAR SIDEBAR PANEL */}
        {isSidebarOpen && (
          <div style={{ width: '280px', flexShrink: 0 }}>
            <SidebarPanel 
              activeSection={activeSection}
              setActiveSection={setActiveSection}
              currentProjectName={currentProjectName}
              fileTree={fileTree}
              onToggleFolder={toggleFolder}
              onOpenFile={handleOpenFileFromTree}
              expandedFolders={expandedFolders}
              onOpenFolder={onOpenFolder}
              onOpenFiles={onOpenFiles}
              onCycleTheme={onCycleTheme}
              onWorkspaceActions={() => setIsWorkspaceActionsOpen(true)}
              isSyncing={isSyncing}
              symbols={symbols}
              onOpenTimeMachine={() => setActiveSection('TIMEMACHINE')}
              onGenerateFlowchart={generateLogicFlow}
              onInsertSnippet={handleInsertSnippet}
              onJumpToLine={jumpToLine}
              customTheme={customTheme}
              history={history}
              onRestore={restoreSnapshot}
              onCompare={handleCompareSnapshot}
              onDeleteSnapshot={deleteSnapshot}
              onViewLogicMap={handleViewTemporalFlowchart}
            />
          </div>
        )}

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* MODULAR EDITOR PANEL AND RIGHT SIDEBAR */}
          <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <EditorPanel 
                openTabs={openTabs}
                activeTab={activeTab}
                onTabSelect={setActiveTab}
                onTabClose={(tk) => {
                  setOpenTabs(openTabs.filter(t => (t.tabKey ?? reduxKeyFromTreeNode(t)) !== tk));
                  if (activeTab === tk) setActiveTab("");
                }}
                fileContents={fileContents}
                onEditorChange={(val) => {
                  if (activeTab) dispatch(updateFileContent({ fileKey: activeTab, content: val }));
                }}
                diffMode={diffMode}
                setDiffMode={setDiffMode}
                onSave={() => {
                  const activeFile = openTabs.find(t => (t.tabKey ?? reduxKeyFromTreeNode(t)) === activeTab);
                  if (activeFile) onSaveToDisk(activeTab, fileContents[activeTab], activeFile.name);
                }}
                onFormatCode={handleFormatCode}
                onAutoGrade={handleAutoGrade}
                onExplainCode={explainCode}
                setMonacoInstance={setMonacoInstance}
                questions={questions}
                onUpdateQuestion={(val) => {
                  if (activeTab) dispatch(updateSingleQuestion({ fileKey: activeTab, value: val }));
                }}
                reportSettings={reportSettings}
                onUpdateReportSettings={(tk, vals) => dispatch(updateReportSettings({ fileKey: tk, settings: vals }))}
                isRightSidebarOpen={isRightSidebarOpen}
                onToggleRightSidebar={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
              />
            </div>
            
            {isRightSidebarOpen && (
              <RightSidebarPanel 
                meta={meta}
                onMetaChange={(k, v) => dispatch(updateMetadata({ [k]: v }))}
              />
            )}
          </div>

          {/* MODULAR TERMINAL PANEL */}
          <TerminalPanel 
            visibleLines={visibleLines}
            onClear={() => { setVisibleLines([]); }}
            isBottomOpen={isBottomOpen}
            setIsBottomOpen={setIsBottomOpen}
            isCompiling={compiling || isCompiling}
            isInteractive={isInteractive}
            pendingPrompt={pendingPrompt}
            onRun={handleCompileClick}
            execTime={execTime}
            onSnapshot={takeSnapshot}
            onPreview={handlePreviewPDF}
            onReport={handleGenerateReport}
            onInput={sendInput}
          />
        </div>
      </div>

      {/* ── CONTEXT MENU ───────────────────────────────────── */}
      {nodeContextMenu.visible && (
        <div 
          className="ide-context-menu" 
          style={{ top: nodeContextMenu.y, left: nodeContextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '4px', borderBottom: '1px solid var(--border)' }}>
            <button 
              onClick={() => setNodeContextMenu({ ...nodeContextMenu, visible: false })}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={14} />
            </button>
          </div>
          <div className="ide-context-menu-item" onClick={() => { 
            if (nodeContextMenu.isDirectory) {
              toggleFolder({ path: nodeContextMenu.path, name: nodeContextMenu.name, isDirectory: true, children: [] }); 
            } else {
              handleOpenFileFromTree({ path: nodeContextMenu.path, name: nodeContextMenu.name, isDirectory: false, size: nodeContextMenu.size }); 
            }
            setNodeContextMenu({ ...nodeContextMenu, visible: false }); 
          }}>
            <Eye size={14} /> Open
          </div>
          <div className="ide-context-menu-item" onClick={() => { 
            const normalized = String(nodeContextMenu.path).replace(/\\/g, '/'); 
            const par = normalized.includes('/') ? normalized.slice(0, normalized.lastIndexOf('/')) : currentProjectName; 
            setEditingNode({ type: 'rename', path: nodeContextMenu.path, parentPath: par }); 
            setNodeContextMenu({ ...nodeContextMenu, visible: false }); 
          }}>
            <RefreshCw size={14} /> Rename
          </div>
          <div className="ide-context-menu-item" style={{ color: '#ff4d4d' }} onClick={() => { handleDeleteNode(nodeContextMenu.path, nodeContextMenu.isDirectory); setNodeContextMenu({ ...nodeContextMenu, visible: false }); }}>
            <Trash2 size={14} /> Delete
          </div>
        </div>
      )}



      {/* ── FLOWCHART MODAL ────────────────────────────────── */}
      {flowchart.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
          <div style={{ background: 'var(--bg-surface)', width: '100%', height: '100%', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column', border: '1px solid var(--border-cyan)' }}>
            <div style={{ padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--cyan)' }}>LOGIC_FLOW_V1.0</span>
              <button onClick={() => setFlowchart({ isOpen: false, mermaidCode: "" })} style={{ background: 'transparent', color: 'var(--text-dim)', border: '1px solid var(--border)', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer' }}>CLOSE</button>
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <FlowchartPreview chartDefinition={compilerFlowchart || flowchart.mermaidCode} theme={customTheme} />
            </div>
          </div>
        </div>
      )}

      {/* ── WORKSPACE ACTIONS MODAL ────────────────────────── */}
      {isWorkspaceActionsOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--bg-surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border-cyan)', width: '350px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, color: 'var(--cyan)' }}>WORKSPACE ACTIONS</h3>
              <button onClick={() => setIsWorkspaceActionsOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <button onClick={handleTeleportExport} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', padding: '12px', marginBottom: '12px', background: 'rgba(0, 243, 255, 0.1)', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}><Upload size={16} /> EXPORT DNA (TELEPORT)</button>
            <button onClick={handleTeleportImport} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', padding: '12px', marginBottom: '12px', background: 'var(--cyan)', border: 'none', color: '#000', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}><Download size={16} /> IMPORT DNA (TELEPORT)</button>
            <button onClick={handleClearAll} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', padding: '12px', background: 'rgba(255, 77, 77, 0.1)', border: '1px solid #ff4d4d', color: '#ff4d4d', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}><Trash2 size={16} /> CLEAR WORKSPACE</button>
          </div>
        </div>
      )}

      {/* ── REMOTE FOLDER PICKER (COMMAND PALETTE STYLE) ─────── */}
      {isRemotePickerOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', zIndex: 10002, display: 'flex', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ 
            background: 'var(--bg-surface)', 
            border: '1px solid var(--border-cyan)', 
            borderRadius: '8px', 
            marginTop: '10vh',
            width: '600px', 
            maxWidth: '90%', 
            height: 'fit-content',
            maxHeight: '70vh',
            display: 'flex', 
            flexDirection: 'column', 
            boxShadow: '0 20px 50px rgba(0,0,0,0.8)', 
            overflow: 'hidden',
            borderTop: '4px solid var(--cyan)'
          }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <FolderOpen size={18} color="var(--cyan)" />
              <div style={{ flex: 1 }}>
                <div style={{ color: 'var(--cyan)', fontSize: '9px', letterSpacing: '1px', fontWeight: 'bold' }}>WORKSPACE_SELECT</div>
                <div style={{ color: 'white', fontSize: '13px', fontWeight: '500' }}>Navigate and select a project directory</div>
              </div>
              <button onClick={() => setIsRemotePickerOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>

            {/* Path Breadcrumbs */}
            <div style={{ padding: '8px 20px', background: 'rgba(255,255,255,0.02)', display: 'flex', gap: '4px', overflowX: 'auto', borderBottom: '1px solid var(--border)', alignItems: 'center' }}>
              {remotePickerPath.split(/[\/\\]/).map((part, i, arr) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span 
                    onClick={() => setRemotePickerPath(arr.slice(0, i + 1).join('/'))}
                    style={{ color: i === arr.length - 1 ? 'var(--cyan)' : 'var(--text-dim)', fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    {part || '/'}
                  </span>
                  {i < arr.length - 1 && <ChevronRight size={10} color="rgba(255,255,255,0.1)" />}
                </div>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
              {/* Up directory */}
              <div 
                onClick={() => {
                  const parts = remotePickerPath.split(/[\/\\]/);
                  if (parts.length > 1) {
                    parts.pop();
                    setRemotePickerPath(parts.join('/') || '/');
                  }
                }}
                style={{ padding: '8px 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px', transition: 'all 0.1s' }}
                className="ide-picker-item"
              >
                <Folder size={16} color="rgba(255,255,255,0.2)" />
                <span style={{ color: 'var(--text-dim)', fontSize: '12px' }}>.. [Parent Directory]</span>
              </div>

              {remotePickerTree?.children?.filter(n => n.isDirectory).map((node) => (
                <div 
                  key={node.path}
                  onClick={() => setRemotePickerPath(node.path)}
                  style={{ padding: '8px 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px', transition: 'all 0.1s' }}
                  className="ide-picker-item"
                >
                  <Folder size={16} color="var(--cyan)" />
                  <span style={{ color: 'var(--text-primary)', fontSize: '12px' }}>{node.name}</span>
                </div>
              ))}
              
              {remotePickerTree?.children?.filter(n => n.isDirectory).length === 0 && (
                 <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '11px' }}>Empty folder.</div>
              )}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '8px', background: 'rgba(255,255,255,0.01)' }}>
              <button 
                onClick={() => setIsRemotePickerOpen(false)}
                style={{ padding: '6px 16px', borderRadius: '4px', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-dim)', cursor: 'pointer', fontSize: '11px' }}
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  onProjectRename(remotePickerPath);
                  setIsRemotePickerOpen(false);
                }}
                style={{ padding: '6px 16px', borderRadius: '4px', background: 'var(--cyan)', border: 'none', color: 'black', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
              >
                Open Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CUSTOM MODAL ─────────────────────────────────────── */}
      {modalConfig.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ position: 'relative', background: 'var(--bg-surface)', border: '1px solid var(--border-cyan)', borderRadius: '8px', padding: '24px', width: '400px', maxWidth: '90%', boxShadow: '0 10px 30px rgba(0,0,0,0.5), 0 0 20px var(--cyan-glow)' }}>
            <button 
              onClick={() => setModalConfig({ ...modalConfig, isOpen: false })}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '4px' }}
              title="Close"
            >
              <X size={16} />
            </button>
            <h3 style={{ margin: '0 0 12px 0', color: 'var(--cyan)', fontSize: '14px', letterSpacing: '1px', textTransform: 'uppercase' }}>{modalConfig.title}</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{modalConfig.message}</p>
            
            {modalConfig.type === 'prompt' && (
              <input 
                autoFocus
                type="text" 
                value={modalConfig.inputValue}
                onChange={(e) => setModalConfig({...modalConfig, inputValue: e.target.value})}
                onKeyDown={(e) => { 
                  if (e.key === 'Enter') { 
                    modalConfig.onConfirm?.(modalConfig.inputValue); 
                    setModalConfig({ ...modalConfig, isOpen: false }); 
                  } 
                }}
                style={{ width: '100%', padding: '10px', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-primary)', borderRadius: '4px', marginBottom: '20px', fontFamily: 'var(--font-mono)', outline: 'none' }}
              />
            )}

            {modalConfig.type === 'select' && (
              <select
                value={modalConfig.inputValue}
                onChange={(e) => setModalConfig({...modalConfig, inputValue: e.target.value})}
                style={{ width: '100%', padding: '10px', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-primary)', borderRadius: '4px', marginBottom: '20px', fontFamily: 'var(--font-mono)', outline: 'none', cursor: 'pointer' }}
              >
                {modalConfig.options?.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              {modalConfig.type === 'prompt' && (
                <button 
                  onClick={() => setModalConfig({...modalConfig, isOpen: false})}
                  style={{ padding: '8px 16px', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-dim)', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  CANCEL
                </button>
              )}
              <button 
                onClick={() => {
                  if (modalConfig.type === 'prompt' || modalConfig.type === 'select') modalConfig.onConfirm?.(modalConfig.inputValue);
                  setModalConfig({...modalConfig, isOpen: false});
                }}
                style={{ padding: '8px 16px', background: 'var(--cyan-glow)', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── 3D LOADER OVERLAY ───────────────────────────────── */}
      <div className={`loader-overlay ${!isAppLoading ? "loader-overlay--hidden" : ""}`}>
        <div style={{ width: '300px', height: '300px' }}>
          <Canvas camera={{ position: [0, 0, 5] }}>
            <ambientLight intensity={0.5} />
            <pointLight position={[10, 10, 10]} />
            <Float speed={4} rotationIntensity={1} floatIntensity={2}>
              <mesh>
                <torusKnotGeometry args={[1, 0.3, 128, 16]} />
                <MeshWobbleMaterial color="#00f3ff" speed={1} factor={0.6} />
              </mesh>
            </Float>
          </Canvas>
        </div>
        <div className="loader-text">INITIALIZING ENGINE...</div>
      </div>

      {/* ── PDF PREVIEW MODAL ────────────────────────────────── */}
      {previewPdfUrl && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
          <div style={{ background: 'var(--bg-surface)', width: '100%', height: '100%', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column', border: '1px solid var(--border-cyan)' }}>
            <div style={{ padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--cyan)' }}>LAB_REPORT_PREVIEW_V1.0</span>
              <button onClick={() => setPreviewPdfUrl(null)} style={{ background: 'red', color: 'white', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer' }}>CLOSE</button>
            </div>
            <iframe src={previewPdfUrl} style={{ flex: 1, border: 'none' }} title="PDF Preview" />
          </div>
        </div>
      )}




      {/* ── TOAST NOTIFICATION ────────────────────────────── */}
      {toast.show && (
        <div style={{ position: 'fixed', bottom: '80px', right: '20px', background: 'var(--bg-elevated)', border: '1px solid var(--cyan)', color: 'var(--cyan)', padding: '10px 20px', borderRadius: '4px', fontSize: '12px', zIndex: 10002, boxShadow: '0 0 15px var(--cyan-glow)', animation: 'slideIn 0.3s ease-out', fontFamily: 'var(--font-mono)', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px' }}>
          {toast.msg}
        </div>
      )}
      
      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
      {/* ── LOGIC FLOWCHART MODAL ─────────────────────────── */}
      {flowchart.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 11000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--green)', borderRadius: '12px', width: '900px', height: '80vh', maxWidth: '95%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '8px', background: 'rgba(13, 13, 15, 0.8)' }}>
              <button onClick={() => setFlowchart({ isOpen: false, mermaidCode: "" })} style={{ background: 'transparent', border: 'none', color: '#ff4d4d', cursor: 'pointer', zIndex: 10000 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ flex: 1, position: 'relative' }}>
              <FlowchartPreview chartDefinition={compilerFlowchart || flowchart.mermaidCode} theme={customTheme} />
            </div>
          </div>
        </div>
      )}

      {/* CONTEXT MENU */}
      {contextMenu.visible && (
        <ContextMenu 
          x={contextMenu.x} 
          y={contextMenu.y} 
          onDelete={() => handleRemoveFile(null, contextMenu.index)} 
        />
      )}



      {/* ── FLOWCHART CONFIG MODAL ────────────────────────── */}
      {showFlowchartConfig && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#0a0a0c', border: '1px solid var(--border-cyan)', borderRadius: '24px', padding: '40px', width: '450px', boxShadow: '0 0 50px var(--cyan-dim)' }}>
            <div style={{ textAlign: 'center', marginBottom: '30px' }}>
               <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(0, 243, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', border: '1px solid var(--cyan)' }}>
                 <Activity size={30} color="var(--cyan)" />
               </div>
               <h2 style={{ color: 'white', margin: 0, fontSize: '20px', fontWeight: '900', letterSpacing: '1px' }}>FLOWCHART_ENGINE_V2</h2>
               <p style={{ color: 'var(--text-dim)', fontSize: '12px', marginTop: '8px' }}>Initializing Neural Logic Mapping System</p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '16px', padding: '20px', marginBottom: '30px', border: '1px solid rgba(255,255,255,0.05)' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}>RENDER_PARAMETER</span>
                  <span style={{ fontSize: '11px', color: 'var(--cyan)', fontWeight: 'bold' }}>VALUE</span>
               </div>
               <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', color: 'white' }}>Node Text Size</span>
                  <span style={{ fontSize: '13px', color: 'white', fontFamily: 'var(--font-mono)' }}>9px</span>
               </div>
               <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', color: 'white' }}>Internal Padding</span>
                  <span style={{ fontSize: '13px', color: 'white', fontFamily: 'var(--font-mono)' }}>3px</span>
               </div>
               <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13px', color: 'white' }}>Border Stroke</span>
                  <span style={{ fontSize: '13px', color: 'white', fontFamily: 'var(--font-mono)' }}>1px</span>
               </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
               <button 
                 onClick={() => setShowFlowchartConfig(false)}
                 style={{ flex: 1, padding: '14px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
               >
                 CANCEL
               </button>
               <button 
                 onClick={() => {
                   setShowFlowchartConfig(false);
                   setViewMode('flowchart');
                 }}
                 style={{ flex: 2, padding: '14px', borderRadius: '12px', background: 'var(--cyan)', border: 'none', color: 'black', cursor: 'pointer', fontSize: '12px', fontWeight: '900', letterSpacing: '1px' }}
               >
                 PROCEED TO NEURAL MAP
               </button>
            </div>

            <div style={{ marginTop: '24px', textAlign: 'center', color: 'rgba(255,255,255,0.2)', fontSize: '9px', fontFamily: 'var(--font-mono)' }}>
               { "ENGINE_STATUS: STABLE // ALL_METRICS_OK" }
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

/* CONTEXT MENU COMPONENT */
const ContextMenu = ({ x, y, onDelete }) => (
  <div 
    style={{
      position: 'fixed',
      top: y,
      left: x,
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: '4px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
      zIndex: 10000,
      padding: '4px 0',
      minWidth: '140px',
      backdropFilter: 'blur(8px)'
    }}
    onClick={(e) => e.stopPropagation()}
  >
    <button 
      onClick={onDelete}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        color: '#ff4d4d',
        fontSize: '11px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontFamily: 'inherit',
        transition: 'background 0.2s'
      }}
      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,77,77,0.15)'}
      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
    >
      <Trash2 size={13} />
      <span>Delete File</span>
    </button>
  </div>
);
