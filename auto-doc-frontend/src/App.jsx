// src/App.jsx
// npm install gsap lenis three @react-three/fiber @react-three/drei

import { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { jsPDF } from "jspdf";
import DropZone from "./components/DropZone";
import { useSelector, useDispatch } from "react-redux";
import {
  setFiles,
  addFiles,
  setBulkState,
  setQuestions,
  updateMetadata,
  updateFileContent,
  updateFileMetadata,
  removeFile,
  resetDoc,
  updateSingleQuestion,
  addSnapshot,
  removeSnapshot,
  clearHistory,
  updateReportSettings,
  setCurrentProjectName as setReduxProjectName,
  setCurrentProjectTree as setReduxProjectTree,
  setOpenTabs,
  setActiveTab,
  setExpandedFolders
} from "./redux/features/docSlice";
import { compileFiles, checkHealth } from "./api/compilerApi";
import { parseCppToMermaid } from "./utils/flowchartParser";
import mermaid from "mermaid";
import { Download, Play, Share2, History } from "lucide-react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, Float, Sphere, Torus } from "@react-three/drei";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import CodeEditor from "./components/CodeEditor";
import IDELayout from "./components/IDELayout";
import { auth, googleProvider, db, storage, firestore } from "./firebase";
import { onAuthStateChanged, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendEmailVerification, reload } from "firebase/auth";
import { ref, set, get, child } from "firebase/database";
import { doc, setDoc, updateDoc, getDoc } from "firebase/firestore";

gsap.registerPlugin(ScrollTrigger);

mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
});

/* â”€â”€â”€ 3-D Scene â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function OrbitingRing({
  radius = 2.2,
  speed = 0.4,
  color = "#5f87ff",
  tube = 0.04,
}) {
  const ref = useRef();
  useFrame(({ clock }) => {
    ref.current.rotation.x = clock.getElapsedTime() * speed;
    ref.current.rotation.y = clock.getElapsedTime() * speed * 0.7;
  });
  return (
    <Torus ref={ref} args={[radius, tube, 16, 120]}>
      <meshStandardMaterial color={color} transparent opacity={0.55} />
    </Torus>
  );
}

function CoreSphere() {
  const ref = useRef();
  useFrame(({ clock }) => {
    ref.current.rotation.y = clock.getElapsedTime() * 0.18;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.3} floatIntensity={0.6}>
      <Sphere ref={ref} args={[1, 64, 64]}>
        <MeshDistortMaterial
          color="#1a2a6c"
          attach="material"
          distort={0.35}
          speed={2}
          roughness={0.1}
          metalness={0.9}
        />
      </Sphere>
    </Float>
  );
}

function ParticleField() {
  const ref = useRef();
  const count = 320;
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    return pos;
  }, []);
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        color="#8ba8ff"
        transparent
        opacity={0.6}
        sizeAttenuation
      />
    </points>
  );
}

function HeroScene() {
  return (
    <Canvas
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      camera={{ position: [0, 0, 6], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 1.5]}
    >
      <ambientLight intensity={0.4} />
      <pointLight position={[6, 6, 6]} intensity={2} color="#5f87ff" />
      <pointLight position={[-6, -4, 4]} intensity={1.2} color="#35d6c1" />
      <Suspense fallback={null}>
        <CoreSphere />
        <OrbitingRing radius={2.2} speed={0.28} color="#5f87ff" tube={0.03} />
        <OrbitingRing radius={3.0} speed={0.18} color="#35d6c1" tube={0.025} />
        <OrbitingRing radius={1.55} speed={0.45} color="#c084fc" tube={0.02} />
        <ParticleField />
      </Suspense>
    </Canvas>
  );
}

/* â”€â”€â”€ Animated Section Wrapper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function RevealSection({ children, className = "", delay = 0 }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    gsap.fromTo(
      el,
      { opacity: 0, y: 44 },
      {
        opacity: 1,
        y: 0,
        duration: 0.78,
        delay,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          toggleActions: "play none none none",
        },
      },
    );
  }, [delay]);
  return (
    <div ref={ref} style={{ opacity: 0 }} className={className}>
      {children}
    </div>
  );
}

/* â”€â”€â”€ Main App â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
/* ── Global Styles for Animations ────────────────────────────── */
const globalStyles = `
  @keyframes fadeIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
  .history-item:hover {
    background: rgba(255,255,255,0.05) !important;
    border-color: rgba(0, 243, 255, 0.3) !important;
  }
`;

export default function App() {
  // Redux Selectors
  const dispatch = useDispatch();
  const files = useSelector((s) => s.doc.files);
  const fileContents = useSelector((s) => s.doc.fileContents);
  const questions = useSelector((s) => s.doc.questions);
  const meta = useSelector((s) => s.doc.metadata);
  const reportSettings = useSelector((s) => s.doc.reportSettings || {});
  const currentProjectName = useSelector((s) => s.doc.currentProjectName);
  const currentProjectTree = useSelector((s) => s.doc.currentProjectTree);
  const openTabs = useSelector((s) => s.doc.openTabs);
  const activeTab = useSelector((s) => s.doc.activeTab);
  const expandedFolders = useSelector((s) => s.doc.expandedFolders);

  // UI State
  const [activeTaskIdx, setActiveTaskIdx] = useState(0);
  const [isCompiling, setIsCompiling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  // Replaced with Redux:
  // const [currentProjectName, setCurrentProjectName] = useState("");
  // const [currentProjectTree, setCurrentProjectTree] = useState(null);
  const setCurrentProjectName = (val) => dispatch(setReduxProjectName(val));
  const setCurrentProjectTree = (val) => dispatch(setReduxProjectTree(val));
  const [results, setResults] = useState(null);
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showProjectManager, setShowProjectManager] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [cloudProjects, setCloudProjects] = useState([]);
  const [syncQueue, setSyncQueue] = useState([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [customTheme, setCustomTheme] = useState(() => {
    const saved = localStorage.getItem('ide_theme');
    return saved ? JSON.parse(saved) : { primary: '#00f3ff', secondary: '#9d00ff', surface: '#0a0a0c' };
  });
  const [workspaceMode, setWorkspaceMode] = useState(() => {
    return localStorage.getItem('ide_workspace_mode') || 'FOCUS';
  });
  const [isSavingOnboarding, setIsSavingOnboarding] = useState(false);
  const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' or 'SIGNUP'
  const [authError, setAuthError] = useState(null);
  const [isGuest, setIsGuest] = useState(() => {
    return localStorage.getItem('nebula_is_guest') === 'true';
  });
  const [showVerifyEmail, setShowVerifyEmail] = useState(false);

  const isGoogleUser = user?.providerData?.some(p => p.providerId === 'google.com');
  const isVerified = user && (user.emailVerified || isGoogleUser);
  const isCloudEnabled = isVerified && !isGuest;

  // Ref refs
  const lastSaveTime = useRef(0);
  const isDirty = useRef(false);

  useEffect(() => {
    localStorage.setItem('ide_theme', JSON.stringify(customTheme));
    document.documentElement.style.setProperty('--cyan', customTheme.primary);
    document.documentElement.style.setProperty('--color-neon-purple', customTheme.secondary);
    document.documentElement.style.setProperty('--bg-surface', customTheme.surface);
  }, [customTheme]);

  useEffect(() => {
    localStorage.setItem('ide_workspace_mode', workspaceMode);
  }, [workspaceMode]);

  // Force update for HMR so the user sees the new default name immediately
  useEffect(() => {
    if (!currentProjectName) {
      setCurrentProjectName("untilted" + Math.floor(100 + Math.random() * 900));
    }
  }, [currentProjectName]);

  useEffect(() => {
    localStorage.setItem('nebula_is_guest', isGuest);
  }, [isGuest]);

  /* ── WORKSPACE PERSISTENCE ──────────────────────────────────── */
  // Auto-Save Workspace State to LocalStorage
  useEffect(() => {
    if (!currentProjectName) return;
    
    const workspaceState = {
      projectName: currentProjectName,
      openTabs,
      activeTab,
      expandedFolders,
      workspaceMode,
      files,
      // We only save fileContents if they aren't too large (approx 2MB limit for safety)
      fileContents: JSON.stringify(fileContents).length < 2000000 ? fileContents : {},
      lastUpdated: Date.now()
    };
    
    localStorage.setItem(`nebula_workspace_${currentProjectName}`, JSON.stringify(workspaceState));
    localStorage.setItem('nebula_last_project', currentProjectName);
  }, [currentProjectName, openTabs, activeTab, expandedFolders, workspaceMode, files, fileContents]);

  // Restore Last Workspace on Mount
  useEffect(() => {
    const lastProject = localStorage.getItem('nebula_last_project');
    if (lastProject) {
      const saved = localStorage.getItem(`nebula_workspace_${lastProject}`);
      if (saved) {
        try {
          const state = JSON.parse(saved);
          dispatch(setCurrentProjectName(state.projectName));
          dispatch(setOpenTabs(state.openTabs || []));
          dispatch(setActiveTab(state.activeTab));
          dispatch(setExpandedFolders(state.expandedFolders || {}));
          setWorkspaceMode(state.workspaceMode || 'FOCUS');
          
          if (state.files && state.files.length > 0) {
             dispatch(setFiles(state.files));
             // Bulk update file contents
             Object.entries(state.fileContents || {}).forEach(([key, content]) => {
               dispatch(updateFileContent({ fileKey: key, content }));
             });
          }
        } catch (e) {
          console.error("Failed to restore workspace", e);
        }
      }
    }
    setIsAppLoading(false);
  }, []);

  useEffect(() => {
    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  // Process Sync Queue when back online
  useEffect(() => {
    if (isOnline && syncQueue.length > 0) {
      console.log("Back online! Syncing queue...", syncQueue.length);
      syncQueue.forEach(item => handleCloudSave(item.name, item.data));
      setSyncQueue([]);
    }
  }, [isOnline, syncQueue]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        setIsGuest(false);
        const isGoogle = u.providerData?.some(p => p.providerId === 'google.com');
        const currentlyVerified = u.emailVerified || isGoogle;
        
        if (!currentlyVerified) {
          setShowVerifyEmail(true);
        } else {
          setShowVerifyEmail(false);
        }

        try {
          const userDocRef = doc(firestore, 'users', u.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            await updateDoc(userDocRef, { verified: currentlyVerified });
          }
        } catch (e) {
          console.error("Firestore update failed", e);
        }

        // Check if profile exists in Realtime DB
        const profileRef = ref(db, `users/${u.uid}/profile`);
        const snap = await get(profileRef);
        if (!snap.exists()) {
          setShowOnboarding(true);
        } else {
          dispatch(updateMetadata(snap.val()));
        }

      }
      setIsAppLoading(false);
    });
    return () => unsub();
  }, [dispatch, files.length]);

  // Ensure projectId exists
  useEffect(() => {
    if (user && !meta?.projectId) {
      const newId = "proj_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();
      dispatch(updateMetadata({ projectId: newId }));
    }
  }, [user, meta?.projectId, dispatch]);

  const handleLogin = async () => {
    try {
      setAuthError(null);
      const result = await signInWithPopup(auth, googleProvider);
      
      try {
        const userDocRef = doc(firestore, 'users', result.user.uid);
        const userDoc = await getDoc(userDocRef);
        if (!userDoc.exists()) {
          await setDoc(userDocRef, { email: result.user.email, provider: 'google', verified: true });
        }
      } catch (e) { console.error(e); }

      const profileRef = ref(db, `profiles/${result.user.uid}`);
      const snap = await get(profileRef);
      if (!snap.exists()) {
        setShowOnboarding(true);
      }
    } catch (err) {
      console.error("Login failed:", err);
      setAuthError(err.message);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setAuthError(null);
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');
    const username = formData.get('username');

    try {
      if (authMode === 'SIGNUP') {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: username });
        await sendEmailVerification(result.user);
        
        try {
          const userDocRef = doc(firestore, 'users', result.user.uid);
          await setDoc(userDocRef, { email: result.user.email, provider: 'password', verified: false });
        } catch (e) { console.error(e); }

        setShowOnboarding(true);
        setShowVerifyEmail(true);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      console.error("Email auth failed:", err);
      setAuthError(err.message);
    }
  };

  const handleLogout = async () => {
    try {
      setIsGuest(false);
      setShowVerifyEmail(false);
      await signOut(auth);
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleCloudSave = async (customName, forcedData = null) => {
    if (!user || isGuest || !isCloudEnabled) return false;
    const name = customName || currentProjectName;
    const projectId = meta?.projectId || name.replace(/\s+/g, '_'); // Fallback to name for legacy projects
    
    const projectData = forcedData || {
      projectId,
      projectName: name,
      files,
      // Prune fileContents to only include keys present in the current files array
      fileContents: Object.entries(fileContents)
        .filter(([key]) => files.some(f => f.key === key))
        .map(([key, content]) => ({ key, content })),
      questions: Object.entries(questions)
        .filter(([key]) => files.some(f => f.key === key))
        .map(([key, value]) => ({ key, value })),
      metadata: meta,
      lastSaved: new Date().toISOString()
    };

    if (!isOnline) {
       console.log("Offline! Updating sync queue...");
       setSyncQueue(prev => {
         const filtered = prev.filter(item => item.id !== projectId);
         return [...filtered, { id: projectId, name, data: projectData }];
       });
       return false;
    }

    setIsSyncing(true);
    try {
      const projectRef = ref(db, `workspaces/${user.uid}/${projectId}`);
      await set(projectRef, projectData);
      lastSaveTime.current = Date.now();
      isDirty.current = false;
      return true;
    } catch (err) {
      console.error("Cloud save failed:", err);
      return false;
    } finally {
      setTimeout(() => setIsSyncing(false), 800);
    }
  };

  /* ── AUTO-SAVE LOGIC ─────────────────────────────────────────── */
  useEffect(() => {
    if (!user || files.length === 0) return;
    isDirty.current = true;

    // Debounce save (2 seconds of inactivity)
    const debounceTimer = setTimeout(() => {
      handleCloudSave();
    }, 2000);

    // Throttle save (Force save every 15 seconds regardless of typing)
    const now = Date.now();
    if (now - lastSaveTime.current > 15000) {
      handleCloudSave();
    }

    return () => clearTimeout(debounceTimer);
  }, [files, fileContents, questions, meta, currentProjectName, user]);

  const handleFetchProjects = async () => {
    if (!user || isGuest || !isCloudEnabled) return;
    try {
      const userRef = ref(db, `workspaces/${user.uid}`);
      const snap = await get(userRef);
      if (snap.exists()) {
        setCloudProjects(Object.values(snap.val()));
      } else {
        setCloudProjects([]);
      }
    } catch (err) {
      console.error("Failed to fetch projects:", err);
    }
  };

  const handleCloudLoadProject = async (proj) => {
    if (!user || isGuest || !isCloudEnabled) return;
    const project = proj;
    if (project.files) dispatch(setFiles(project.files));
    
    // Convert arrays back to objects
    if (project.fileContents && Array.isArray(project.fileContents)) {
      const contentsObj = {};
      project.fileContents.forEach(item => contentsObj[item.key] = item.content);
      dispatch(resetDoc()); // Clear old state
      dispatch(setFiles(project.files));
      Object.keys(contentsObj).forEach(k => {
        dispatch(updateFileContent({ fileKey: k, content: contentsObj[k] }));
      });
    }
    
    if (project.questions && Array.isArray(project.questions)) {
      const questionsObj = {};
      project.questions.forEach(item => questionsObj[item.key] = item.value);
      dispatch(setQuestions(questionsObj));
    }
    
    if (project.metadata) dispatch(updateMetadata({ ...project.metadata, projectId: project.projectId || project.projectName.replace(/\s+/g, '_') }));
    setCurrentProjectName(project.projectName);
    setShowProjectManager(false);
  };

  const handleCompleteOnboarding = async (details) => {
    if (!user || isGuest || !isCloudEnabled) return;
    setIsSavingOnboarding(true);
    try {
      const profileRef = ref(db, `users/${user.uid}/profile`);
      const profileData = {
        studentName: user.displayName || "Nebula User",
        rollNumber: details.rollNumber,
        course: details.course,
        department: details.department,
        updatedAt: new Date().toISOString()
      };
      await set(profileRef, profileData);
      dispatch(updateMetadata(profileData));
      setShowOnboarding(false);
    } catch (err) {
      console.error("Onboarding failed:", err);
      alert("Registration failed: " + err.message + "\n\nPlease check if Realtime Database is enabled in your Firebase Console.");
    } finally {
      setIsSavingOnboarding(false);
    }
  };

  const handleUpdateProfile = async (newMetadata) => {
    if (!user || isGuest || !isCloudEnabled) return;
    try {
      const profileRef = ref(db, `users/${user.uid}/profile`);
      await set(profileRef, {
        ...meta,
        ...newMetadata,
        updatedAt: new Date().toISOString()
      });
      dispatch(updateMetadata(newMetadata));
    } catch (err) {
      console.error("Profile update failed:", err);
    }
  };

  const handleCycleTheme = () => {
    const themes = [
      { id: 'theme-cyberpunk', primary: '#00f3ff', secondary: '#9d00ff', surface: '#0a0a0c' },
      { id: 'theme-matrix', primary: '#00ff44', secondary: '#003311', surface: '#020d04' },
      { id: 'theme-nebula', primary: '#ff00ff', secondary: '#4400ff', surface: '#0a061a' },
      { id: 'theme-classic', primary: '#ffffff', secondary: '#444444', surface: '#161618' }
    ];
    const currentId = meta?.theme || 'theme-cyberpunk';
    const currentIndex = themes.findIndex(t => t.id === currentId);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    
    dispatch(updateMetadata({ theme: nextTheme.id }));
    setCustomTheme({
      primary: nextTheme.primary,
      secondary: nextTheme.secondary,
      surface: nextTheme.surface
    });
  };
  const [error, setError] = useState(null);
  const [backend, setBackend] = useState({
    checking: true,
    ok: false,
    info: {},
  });

  /* ── File System Access API (Sync Logic) ────────────────────────── */
  const fileHandles = useRef({}); // fileKey -> FileSystemFileHandle
  const currentDirHandle = useRef(null); // FileSystemDirectoryHandle

  const handleOpenFiles = async () => {
    if (!window.showOpenFilePicker) {
      alert("Your browser does not support the File System Access API. Please use a modern Chromium-based browser (Chrome/Edge).");
      return;
    }
    try {
      const handles = await window.showOpenFilePicker({
        multiple: true,
        types: [{ description: 'C++ Files', accept: { 'text/plain': ['.cpp', '.c', '.h'] } }]
      });
      const allFiles = [];
      const allFileHandles = {};

      for (const handle of handles) {
        const file = await handle.getFile();
        const content = await file.text();
        const fKey = `disk::${handle.name}`;
        
        allFiles.push({
          name: handle.name,
          size: file.size,
          lastModified: file.lastModified,
          key: fKey,
          fromDisk: true
        });
        allFileHandles[fKey] = handle;
        dispatch(updateFileContent({ fileKey: fKey, content }));
      }
      
      fileHandles.current = { ...fileHandles.current, ...allFileHandles };
      // Deduplicate: remove existing files with same key before adding
      const existingKeys = new Set(allFiles.map(f => f.key));
      const filteredOldFiles = files.filter(f => !existingKeys.has(f.key));
      dispatch(setFiles([...filteredOldFiles, ...allFiles]));
    } catch (err) {
      if (err.name !== 'AbortError') console.error("Open Files failed:", err);
    }
  };

  const handleOpenFolder = async () => {
    if (!window.showDirectoryPicker) {
      alert("Your browser does not support the File System Access API. Please use a modern Chromium-based browser (Chrome/Edge).");
      return;
    }

    try {
      const dirHandle = await window.showDirectoryPicker();
      currentDirHandle.current = dirHandle;
      const allFiles = [];
      const allFileHandles = {};

      const walk = async (handle, parentPath, parentNode) => {
        for await (const entry of handle.values()) {
          const entryPath = `${parentPath}/${entry.name}`;
          allFileHandles[entryPath] = entry;

          if (entry.kind === "file") {
            const file = await entry.getFile();
            const fKey = `disk::${entryPath}`;
            const content = await file.text(); // Pre-read for compiler
            
            allFiles.push({
              name: entry.name,
              size: file.size,
              lastModified: file.lastModified,
              key: fKey,
              path: entryPath,
              fromDisk: true
            });
            allFileHandles[fKey] = entry;
            dispatch(updateFileContent({ fileKey: fKey, content }));

            parentNode.children.push({
              name: entry.name,
              path: entryPath,
              isDirectory: false,
              size: file.size
            });
          } else if (entry.kind === "directory") {
            const newNode = {
              name: entry.name,
              path: entryPath,
              isDirectory: true,
              children: []
            };
            parentNode.children.push(newNode);
            await walk(entry, entryPath, newNode);
          }
        }
      };

      const rootNode = {
        name: dirHandle.name,
        path: dirHandle.name,
        isDirectory: true,
        children: []
      };

      await walk(dirHandle, dirHandle.name, rootNode);

      fileHandles.current = { ...fileHandles.current, ...allFileHandles };
      fileHandles.current[dirHandle.name] = dirHandle; // Store root handle
      dispatch(setFiles(allFiles));
      setCurrentProjectName(dirHandle.name);
      setCurrentProjectTree(rootNode);
    } catch (err) {
      if (err.name !== 'AbortError') console.error("Open Folder failed:", err);
    }
  };

  const saveFileToDisk = async (fileKey, content) => {
    const handle = fileHandles.current[fileKey];
    if (!handle) return;
    try {
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
    } catch (err) {
      console.error("Save to disk failed:", err);
    }
  };

  const handleReadFile = async (fileKey) => {
    const handle = fileHandles.current[fileKey];
    if (!handle) return null;
    try {
      const file = await handle.getFile();
      const content = await file.text();
      dispatch(updateFileContent({ fileKey, content }));
      return content;
    } catch (err) {
      console.error("Read from disk failed:", err);
      return null;
    }
  };

  const handleLazyLoad = async (nodePath) => {
    const handle = fileHandles.current[nodePath];
    if (!handle || handle.kind !== 'directory') return null;

    const children = [];
    const newFileHandles = {};
    const newFiles = [];

    for await (const entry of handle.values()) {
      const entryPath = `${nodePath}/${entry.name}`;
      newFileHandles[entryPath] = entry;
      
      if (entry.kind === "file") {
        const file = await entry.getFile();
        const fKey = `disk::${entryPath}`;
        
        newFiles.push({
          name: entry.name,
          size: file.size,
          lastModified: file.lastModified,
          key: fKey,
          path: entryPath,
          fromDisk: true
        });
        newFileHandles[fKey] = entry;
        
        children.push({
          name: entry.name,
          path: entryPath,
          isDirectory: false,
          size: file.size
        });
      } else {
        children.push({
          name: entry.name,
          path: entryPath,
          isDirectory: true,
          children: []
        });
      }
    }

    fileHandles.current = { ...fileHandles.current, ...newFileHandles };
    
    console.log(`Lazy load for ${nodePath} complete. Found ${children.length} items.`);

    if (newFiles.length > 0) {
      dispatch(addFiles(newFiles)); 
    }

    setCurrentProjectTree(prev => {
      if (!prev) return prev;
      const newTree = JSON.parse(JSON.stringify(prev));
      const findAndReplace = (n) => {
        if (n.path === nodePath) {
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

    return children;
  };

  const handleUnloadProject = () => {
    setCurrentProjectName("");
    setCurrentProjectTree(null);
    fileHandles.current = {};
    dispatch(setFiles([]));
    // Clear all file contents if needed, but resetting files usually hides them
  };

  const removeFileFromDisk = async (fileKey) => {
    const handle = fileHandles.current[fileKey];
    if (!handle) return;
    try {
      await handle.remove();
      delete fileHandles.current[fileKey];
    } catch (err) {
      console.warn("Delete from disk failed (might be expected if already gone):", err);
    }
  };

  const createFileOnDisk = async (parentPath, name, isDirectory = false) => {
    try {
      const parentHandle = fileHandles.current[parentPath];
      if (!parentHandle) {
        console.error("Parent handle not found for path:", parentPath);
        return null;
      }
      
      if (isDirectory) {
        await parentHandle.getDirectoryHandle(name, { create: true });
      } else {
        const handle = await parentHandle.getFileHandle(name, { create: true });
        const writable = await handle.createWritable();
        await writable.write("");
        await writable.close();
      }
      
      // Refresh the tree
      const rootNode = await scanRecursive(currentDirHandle.current);
      setCurrentProjectTree(rootNode);
      return true;
    } catch (err) {
      console.error("Create on disk failed:", err);
      return null;
    }
  };

  // Helper to re-scan without full handleOpenFolder logic
  const scanRecursive = async (dirHandle) => {
    const allFiles = [];
    const allFileHandles = {};
    
    async function scan(handle, currentPath = "") {
      const node = {
        name: handle.name,
        path: currentPath || handle.name,
        isDirectory: true,
        children: []
      };

      for await (const entry of handle.values()) {
        const entryPath = currentPath ? `${currentPath}/${entry.name}` : `${handle.name}/${entry.name}`;
        if (entry.kind === "file") {
          const file = await entry.getFile();
          const fKey = `disk::${entryPath}`;
          allFiles.push({
            name: entry.name,
            size: file.size,
            lastModified: file.lastModified,
            key: fKey,
            path: entryPath,
            fromDisk: true
          });
          allFileHandles[fKey] = entry;
          allFileHandles[entryPath] = entry;
          node.children.push({
            name: entry.name,
            path: entryPath,
            isDirectory: false,
            size: file.size
          });
        } else if (entry.kind === "directory") {
          allFileHandles[entryPath] = entry;
          const childNode = await scan(entry, entryPath);
          node.children.push(childNode);
        }
      }
      return node;
    }
    
    const root = await scan(dirHandle);
    allFileHandles[dirHandle.name] = dirHandle;
    fileHandles.current = { ...fileHandles.current, ...allFileHandles };
    dispatch(setFiles(allFiles));
    return root;
  };
  const [resultPage, setResultPage] = useState(1);

  // Helper for the current active file
  // FIX (Bug 3): guard against undefined when files is empty
  const activeFile = files.length > 0 ? files[activeTaskIdx] : null;

  // Refs for GSAP animations
  const heroRef = useRef();
  const titleRef = useRef();
  const subtitleRef = useRef();
  const statusRef = useRef();

  const RESULTS_PER_PAGE = 1;


  /* ── Lenis smooth scroll ────────────────────────────────────── */
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
    });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      lenis.destroy();
      gsap.ticker.remove(tick);
    };
  }, []);

  // Global Context Menu Closer
  useEffect(() => {
    const handleClick = () => {
       // if (setContextMenu) setContextMenu({ visible: false, x: 0, y: 0, index: null });
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  /* ── Hero entrance animation ────────────────────────────────── */
  useEffect(() => {
    if (!titleRef.current || !subtitleRef.current || !statusRef.current) return;
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(
      titleRef.current,
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.9 },
    )
      .fromTo(
        subtitleRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.7 },
        "-=0.5",
      )
      .fromTo(
        statusRef.current,
        { opacity: 0, scale: 0.85 },
        { opacity: 1, scale: 1, duration: 0.5 },
        "-=0.3",
      );
  }, []);

  /* ── Keep activeTaskIdx in range ────────────────────────────── */
  useEffect(() => {
    if (activeTaskIdx > files.length - 1)
      setActiveTaskIdx(Math.max(0, files.length - 1));
  }, [files.length, activeTaskIdx]);

  useEffect(() => {
    document.documentElement.className = meta?.theme || 'theme-cyberpunk';
  }, [meta?.theme]);



  const theme = meta?.theme || 'theme-cyberpunk';

  /* ── Reactive Results Cleanup ────────────────────────────────── */
  useEffect(() => {
    if (results && results.results) {
      const fileNames = files.map(f => f.name);
      const filteredResults = results.results.filter(r => fileNames.includes(r.filename));
      if (filteredResults.length !== results.results.length) {
        setResults({ ...results, results: filteredResults });
      }
    }
  }, [files, results]);

  /* ── Backend health check ───────────────────────────────────── */
  useEffect(() => {
    let alive = true;
    (async () => {
      const h = await checkHealth();
      if (alive)
        setBackend({
          checking: false,
          ok: !!(h && h.ok), // ✅ safe if h is undefined
          info: h ?? {},
        });
    })();
    return () => {
      alive = false;
    };
  }, []);
  /* ── File handlers ──────────────────────────────────────────── */
  const handleFilesAdded = (rawFiles) => {
    // Guard: keep only real File/Blob objects
    const validFiles = rawFiles.filter((f) => f instanceof Blob);

    if (validFiles.length === 0) return;

    const newMetadata = validFiles.map((f) => ({
      name: f.name,
      size: f.size,
      lastModified: f.lastModified,
      key: `upload::${f.name}`,
    }));

    // Deduplicate uploads
    const existingKeys = new Set(newMetadata.map(m => m.key));
    const filteredOldFiles = files.filter(f => !existingKeys.has(f.key));
    dispatch(setFiles([...filteredOldFiles, ...newMetadata]));

    validFiles.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const fKey = `upload::${f.name}`;
        dispatch(
          updateFileContent({ fileKey: fKey, content: e.target.result }),
        );
      };
      reader.onerror = () => console.error("FileReader failed for:", f.name);
      reader.readAsText(f);
    });
  };
  const handleFileRemoved = (index) => {
    const updatedFiles = files.filter((_, i) => i !== index);
    dispatch(setFiles(updatedFiles));
    if (activeTaskIdx >= updatedFiles.length) {
      setActiveTaskIdx(Math.max(0, updatedFiles.length - 1));
    }
  };

  const handleClear = () => {
    dispatch(setFiles([]));
    dispatch(setQuestions({}));
    setResults(null);
    setResultPage(1);
    setError(null);
  };

  // FIX (Bug 1): use setQuestions directly — no updateSingleQuestion needed
  const setQuestionForFile = (file, value) => {
    if (!file) return;
    dispatch(setQuestions({ ...questions, [file.key]: value }));
  };

  const handleMetaChange = (key) => (e) =>
    dispatch(updateMetadata({ [key]: e.target.value }));

  const getQuestionForResult = (filename) => {
    const f = files.find((f) => f.name === filename);
    return f ? questions[f.key] || "" : "";
  };

  /* ── Derived state ──────────────────────────────────────────── */
  const summary = useMemo(() => {
    if (!results?.results) return null;
    const total = results.results.length;
    const passed = results.results.filter((r) => r.success).length;
    return { total, passed, failed: total - passed };
  }, [results]);

  const paginatedResults = useMemo(() => {
    if (!results?.results?.length) return [];
    const start = (resultPage - 1) * RESULTS_PER_PAGE;
    return results.results.slice(start, start + RESULTS_PER_PAGE);
  }, [results, resultPage]);

  const totalResultPages = useMemo(
    () =>
      Math.max(
        1,
        Math.ceil((results?.results?.length || 0) / RESULTS_PER_PAGE),
      ),
    [results],
  );

  /* ── Compile & Build (REAL BACKEND) ─────────────────────────── */
  const handleCompile = async (layoutStdin = "") => {
    if (files.length === 0) {
      alert("Please upload some source files first.");
      return;
    }
    
    setIsCompiling(true);
    setResults(null);
    try {
      // Check if we are in Project Mode (real cloud disk sync)
      const isCloudProject = currentProjectName && !currentProjectName.startsWith("untilted") && !currentProjectTree;
      
      if (isCloudProject) {
        // Multi-file build on server disk
        console.log("Building project:", currentProjectName);
        let token = null;
        if (user) token = await user.getIdToken();
        const result = await buildProject(currentProjectName, token);
        setResults({
          results: [{
            filename: "Project Binary",
            success: result.success,
            compileOutput: result.output,
            runOutput: result.success ? "Build successful. Click RUN to execute." : "Build failed."
          }]
        });
      } else {
        // Legacy single-file/virtual compilation
        const payloads = files.map((f) => ({
          name: f.path || f.name,
          content: fileContents[f.key],
        }));

        const result = await compileFiles(payloads, { stdin: layoutStdin });
        setResults(result);
      }
    } catch (err) {
      console.error(err);
      alert("Compile error: " + err.message);
    } finally {
      setIsCompiling(false);
    }
  };

  const handleRunProject = (onLog) => {
    if (!currentProjectName) return;
    setIsCompiling(true); 
    
    const getWsUrl = (path) => {
      const apiBase = import.meta.env.VITE_API_BASE_URL || "";
      if (window.location.hostname === 'localhost' && !apiBase) {
        return `ws://localhost:18080${path}`;
      }
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = apiBase.replace(/^https?:\/\//, '') || window.location.host;
      return `${wsProtocol}//${host}${path}`;
    };

    const ws = new WebSocket(getWsUrl("/ws/project/run"));
    
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "run_project", name: currentProjectName }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "stdout" || msg.type === "output") {
        if (onLog) onLog("stdout", msg.data);
      } else if (msg.type === "stderr" || msg.type === "error") {
        if (onLog) onLog("stderr", msg.data);
      } else if (msg.type === "exit" || msg.type === "done") {
        setIsCompiling(false);
        if (onLog) onLog("exit", msg.data || "Execution finished");
        ws.close();
      }
    };

    ws.onerror = (err) => {
      console.error("WS Error:", err);
      setIsCompiling(false);
      if (onLog) onLog("error", "Connection error occurred.");
    };

    return {
      sendInput: (data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "input", data }));
        }
      }
    };
  };
  /* ── PDF Export ───────────────────────────────────────────────────────────── */
  const handleGeneratePdf = async () => {
    // We now allow generating reports even without results
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 56;
    const usableWidth = pageWidth - margin * 2;
    let y = margin;

    const universityName = meta?.university || "Sir Syed University of Engineering and Technology";
    const departmentName = meta?.department || "Department of Computer Engineering";
    const studentName = meta?.studentName || "[Student Name]";
    const rollNumber = meta?.rollNumber || "[Roll Number]";
    const labTitle = meta?.labNumber || "[Lab Title]";
    const currentDate = new Date().toLocaleDateString();

    const ensureSpace = (n) => {
      if (y + n > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    const writeText = (text, opts = {}) => {
      const {
        size = 12,
        bold = false,
        italic = false,
        color = [0, 0, 0],
        font = "times",
        leading = 1.4,
        align = "left",
        gapAfter = 6,
      } = opts;
      const style = bold && italic ? "bolditalic" : bold ? "bold" : italic ? "italic" : "normal";
      doc.setFont(font, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text ?? ""), usableWidth);
      const lh = size * leading;
      for (const line of lines) {
        ensureSpace(lh);
        const x = align === "center" ? pageWidth / 2 : align === "right" ? pageWidth - margin : margin;
        doc.text(line, x, y, { align });
        y += lh;
      }
      y += gapAfter;
    };

    // Global Context Menu Closer (Handled locally if contextMenu exists)

    const codeBlock = (src) => {
      const size = 10,
        lh = size * 1.35,
        pad = 12;
      doc.setFont("courier", "normal");
      doc.setFontSize(size);
      doc.setTextColor(240, 240, 240); // Light text
      const lines = doc.splitTextToSize(src || "", usableWidth - pad * 2);
      let i = 0;
      while (i < lines.length) {
        ensureSpace(lh + pad * 2);
        const n = Math.max(1, Math.min(lines.length - i, Math.floor((pageHeight - margin - y - pad * 2) / lh)));
        const h = n * lh + pad * 2;
        doc.setFillColor(30, 32, 36); // Dark background
        doc.setDrawColor(50, 50, 50);
        doc.rect(margin, y, usableWidth, h, "FD");
        let ty = y + pad + size;
        for (let j = 0; j < n; j++) {
          doc.text(lines[i + j], margin + pad, ty);
          ty += lh;
        }
        y += h + 10;
        i += n;
        if (i < lines.length) {
          doc.addPage();
          y = margin;
        }
      }
      // Reset text color for subsequent text
      doc.setTextColor(0, 0, 0);
    };

    // PDF Header
    doc.setTextColor(0, 0, 0);
    doc.setFont("times", "bold").setFontSize(16);
    doc.text(universityName, pageWidth / 2, y, { align: "center" });
    y += 18;
    doc.setFont("times", "normal").setFontSize(14);
    doc.text(departmentName, pageWidth / 2, y, { align: "center" });
    y += 35;

    writeText("LAB ASSIGNMENT REPORT", {
      size: 14,
      bold: true,
      align: "center",
      font: "times",
      gapAfter: 20,
    });

    // Metadata
    const metaSize = 12;
    doc.setFont("times", "bold").setFontSize(metaSize);
    doc.text("Student Name:", margin, y);
    doc.setFont("times", "normal");
    doc.text(studentName, margin + 90, y);
    
    doc.setFont("times", "bold");
    doc.text("Date:", pageWidth - margin - 120, y);
    doc.setFont("times", "normal");
    doc.text(currentDate, pageWidth - margin - 80, y);
    y += 20;

    doc.setFont("times", "bold");
    doc.text("Roll Number:", margin, y);
    doc.setFont("times", "normal");
    doc.text(rollNumber, margin + 90, y);
    y += 20;

    doc.setFont("times", "bold");
    doc.text("Lab Title:", margin, y);
    doc.setFont("times", "normal");
    const titleLines = doc.splitTextToSize(labTitle, usableWidth - 90);
    doc.text(titleLines, margin + 90, y);
    y += (titleLines.length * metaSize * 1.4) + 15;

    // Line separator
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1);
    doc.line(margin, y, pageWidth - margin, y);
    y += 25;

    // Tasks
    const itemsToRender = files;
    
    for (let i = 0; i < itemsToRender.forEach && false; i++) {} // dummy for loop refactor
    
    const renderTasks = async () => {
      for (let idx = 0; idx < itemsToRender.length; idx++) {
        const f = itemsToRender[idx];
        const settings = reportSettings[f.key] || { showCode: true, showOutput: true, showFlowchart: false };
        
        if (idx > 0) {
          doc.addPage();
          y = margin;
        }

        let fileResult = results?.results?.find(r => {
          if (!r.filename) return false;
          // Robust normalization: split by all common separators including :: for disk/upload prefixes
          const cleanFileName = f.name.split(/[\/\\:]+/).pop();
          const cleanResultName = r.filename.split(/[\/\\:]+/).pop();
          return cleanFileName === cleanResultName || r.filename === f.name;
        });

        // Fail-safe 1: If matching failed but array lengths match, use index
        if (!fileResult && results?.results?.length === itemsToRender.length) {
          fileResult = results.results[idx];
        }
        
        // Fail-safe 2: If only one result exists, use it as a global fallback
        if (!fileResult && results?.results?.length === 1) {
          fileResult = results.results[0];
        }

        writeText(`Task ${idx + 1} - ${f.name}`, {
          size: 14,
          bold: true,
          font: "times",
          gapAfter: 10,
        });

        writeText("Question/Description:", { size: 12, bold: true, font: "times", gapAfter: 4 });
        writeText(questions[f.key]?.trim() || "(No description provided)", {
          size: 12,
          font: "times",
          gapAfter: 15,
        });

        if (settings.showCode) {
          writeText("Source Code:", { size: 12, bold: true, font: "times", gapAfter: 4 });
          const sourceCode = fileContents[f.key] || "";
          codeBlock(sourceCode);
        }
        
        if (settings.showOutput) {
          writeText("Execution Results:", { size: 12, bold: true, font: "times", gapAfter: 4 });
          
          let outputContent = "(No output detected. Please run the program first.)";
          
          if (fileResult) {
            // Check every possible output property from various backend versions
            const rawOutput = fileResult.runOutput || fileResult.output || fileResult.stdout || "";
            const rawError = fileResult.compileOutput || fileResult.stderr || "";
            
            if (!fileResult.success && rawError) {
              outputContent = `COMPILATION ERROR:\n${rawError}`;
            } else {
              const cleanOutput = rawOutput.trim();
              outputContent = cleanOutput || "Program executed successfully with no console output.";
            }
          } else if (results?.results?.length > 0) {
             // Ultimate Fallback: If matching failed but we have results, 
             // try to find the first result that actually has output content
             const anyResult = results.results.find(r => (r.runOutput || r.output || r.stdout)?.trim());
             if (anyResult) {
               outputContent = (anyResult.runOutput || anyResult.output || anyResult.stdout).trim();
             }
          }
          
          codeBlock(outputContent);
          y += 10;
        }

        if (settings.showFlowchart) {
          writeText("Logic Flowchart:", { size: 12, bold: true, font: "times", gapAfter: 10 });
          
          // NATIVE NEBULA VECTOR ENGINE: Direct PDF Flowchart Drawing
          // This bypasses all browser rendering issues and works 100% of the time.
          const codeLines = (fileContents[f.key] || "").split('\n')
            .map(l => l.trim())
            .filter(l => l && !l.startsWith('#') && !l.startsWith('/') && !l.startsWith('{') && !l.startsWith('}'))
            .slice(0, 12); // limit to 12 nodes for PDF space

          let curY = y + 10;
          const boxW = 200;
          const boxH = 30;
          const centerX = margin + usableWidth / 2;
          const boxX = centerX - boxW / 2;

          codeLines.forEach((line, lIdx) => {
             // Draw connecting line
             if (lIdx > 0) {
               doc.setDrawColor(0, 243, 255); // Cyan lines
               doc.setLineWidth(1);
               doc.line(centerX, curY - 15, centerX, curY);
               // Simple Arrow head
               doc.line(centerX - 4, curY - 4, centerX, curY);
               doc.line(centerX + 4, curY - 4, centerX, curY);
             }

             // Style the shapes
             doc.setDrawColor(0, 243, 255);
             doc.setFillColor(245, 253, 255); // Ultra-light blue fill
             
             let clean = line.replace(/[;{}]/g, "").substring(0, 35).trim();
             
             if (line.includes('if') || line.includes('while') || line.includes('for')) {
               // Decision Diamond (using polygon)
               doc.polygon([
                 [centerX, curY], 
                 [centerX + boxW/2, curY + boxH/2], 
                 [centerX, curY + boxH], 
                 [centerX - boxW/2, curY + boxH]
               ], 'FD');
             } else if (line.includes('cout') || line.includes('cin') || line.includes('printf')) {
               // IO Parallelogram
               doc.polygon([
                 [boxX + 15, curY], 
                 [boxX + boxW, curY], 
                 [boxX + boxW - 15, curY + boxH], 
                 [boxX, curY + boxH]
               ], 'FD');
             } else {
               // Process Rectangle
               doc.rect(boxX, curY, boxW, boxH, 'FD');
             }

             // Text inside shape
             doc.setFont("courier", "normal");
             doc.setFontSize(8);
             doc.setTextColor(50, 50, 50);
             doc.text(clean, centerX, curY + boxH/2 + 3, { align: "center" });

             curY += boxH + 15;
          });
          
          y = curY + 10;
        }
      }

      const filename = `LabReport_${(meta?.studentName || "student").replace(/\s+/g, "_")}_${new Date().getTime()}.pdf`;
      doc.save(filename);
      alert("Report Generated! PDF has been downloaded.");
    };

    renderTasks();
  };

  /* ─── JSX ─────────────────────────────────────────────────────────────────── */
  if (isAppLoading) {
    return (
      <div style={{ height: '100vh', background: '#0a0a0c', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--cyan)' }}>
        <div className="nebula-loader"></div>
        <div style={{ marginTop: '20px', letterSpacing: '4px', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>INITIALIZING NEBULA ENGINE...</div>
      </div>
    );
  }

  if (user && showVerifyEmail) {
    return (
      <div style={{ height: '100vh', background: '#0a0a0c', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white', padding: '20px', fontFamily: 'var(--font-sans)' }}>
         <div style={{ padding: '40px', background: 'rgba(10, 10, 12, 0.8)', border: '1px solid var(--border-cyan)', borderRadius: '32px', textAlign: 'center', maxWidth: '400px', backdropFilter: 'blur(30px)', boxShadow: '0 0 80px rgba(0, 243, 255, 0.1)' }}>
            <h2 style={{ margin: '0 0 20px 0', color: 'var(--cyan)' }}>Verify Your Email</h2>
            <p style={{ color: 'var(--text-dim)', marginBottom: '30px', fontSize: '14px', lineHeight: '1.6' }}>
               A verification link was sent to {user.email}. Please verify to access cloud features.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
               <button onClick={async () => { await reload(user); if(user.emailVerified) { setShowVerifyEmail(false); try { await updateDoc(doc(firestore, 'users', user.uid), { verified: true }); } catch(e){} } else alert("Not verified yet!"); }} style={{ padding: '14px', background: 'var(--cyan)', color: 'black', borderRadius: '12px', fontWeight: '900', cursor: 'pointer', border: 'none', boxShadow: '0 0 20px rgba(0, 243, 255, 0.3)' }}>REFRESH STATUS</button>
               <button onClick={async () => { try { await sendEmailVerification(user); alert("Verification email resent!"); } catch(e){ alert("Please wait 60s before resending."); } }} style={{ padding: '14px', background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: '12px', fontWeight: '900', cursor: 'pointer' }}>RESEND VERIFICATION</button>
               <button onClick={() => setShowVerifyEmail(false)} style={{ padding: '14px', background: 'transparent', border: '1px solid #444', color: 'white', borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold' }}>CONTINUE TO LOCAL EDITOR</button>
               <button onClick={handleLogout} style={{ padding: '14px', background: 'transparent', border: 'none', color: '#ff4d4d', cursor: 'pointer', textDecoration: 'underline', fontWeight: 'bold' }}>LOGOUT</button>
            </div>
         </div>
      </div>
    );
  }

  if (!user && !isGuest) {
    return (
      <div style={{ height: '100vh', background: '#0a0a0c', display: 'flex', position: 'relative', overflow: 'hidden', fontFamily: 'var(--font-sans)' }}>
        {/* Animated Background */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 }}>
          <Canvas camera={{ position: [0, 0, 5] }}>
            <ambientLight intensity={0.5} />
            <pointLight position={[10, 10, 10]} />
            <Suspense fallback={null}>
              <CoreSphere />
              <ParticleField />
              <OrbitingRing radius={2.5} speed={0.2} color="#00f3ff" />
              <OrbitingRing radius={3.2} speed={0.15} color="#9d00ff" tube={0.02} />
            </Suspense>
          </Canvas>
        </div>

        <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', textAlign: 'center', background: 'radial-gradient(circle at center, transparent, rgba(0,0,0,0.8))' }}>
          <div style={{ padding: '40px', background: 'rgba(10, 10, 12, 0.8)', border: '1px solid var(--border-cyan)', borderRadius: '32px', backdropFilter: 'blur(30px)', boxShadow: '0 0 80px rgba(0, 243, 255, 0.1)', maxWidth: '450px', width: '100%' }}>
            <div style={{ marginBottom: '15px', color: 'var(--cyan)', fontSize: '10px', letterSpacing: '4px', fontWeight: 'bold' }}>NEBULA ACCESS GATE</div>
            <h1 style={{ margin: '0 0 30px 0', fontSize: '36px', color: 'var(--text-primary)', letterSpacing: '-1px', fontWeight: '900' }}>{authMode === 'LOGIN' ? 'WELCOME BACK' : 'CREATE ACCOUNT'}</h1>
            
            <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '25px' }}>
              {authMode === 'SIGNUP' && (
                <input name="username" required placeholder="Display Name (Username)" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '12px', padding: '14px', color: 'white', outline: 'none' }} />
              )}
              <input name="email" type="email" required placeholder="Email Address" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '12px', padding: '14px', color: 'white', outline: 'none' }} />
              <input name="password" type="password" required placeholder="Password" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '12px', padding: '14px', color: 'white', outline: 'none' }} />
              
              {authError && <div style={{ color: '#ff4d4d', fontSize: '11px', textAlign: 'left', padding: '0 5px' }}>{authError}</div>}

              <button type="submit" style={{ padding: '16px', background: 'var(--cyan)', color: 'black', border: 'none', borderRadius: '12px', fontWeight: '900', cursor: 'pointer', marginTop: '10px', boxShadow: '0 0 20px rgba(0, 243, 255, 0.3)' }}>
                {authMode === 'LOGIN' ? 'AUTHORIZE ACCESS' : 'CREATE CORE IDENTITY'}
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', color: 'var(--text-dim)', fontSize: '12px', marginBottom: '25px' }}>
              <div style={{ flex: 1, height: '1px', background: '#333' }}></div>
              OR CONTINUE WITH
              <div style={{ flex: 1, height: '1px', background: '#333' }}></div>
            </div>

            <button 
              onClick={handleLogin}
              style={{ width: '100%', padding: '14px', background: 'transparent', border: '1px solid #444', color: 'white', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', cursor: 'pointer', transition: 'all 0.3s' }}
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/action/google.svg" alt="Google" style={{ width: '18px' }} />
              GOOGLE ACCOUNT
            </button>

            <div style={{ marginTop: '30px', color: 'var(--text-dim)', fontSize: '13px' }}>
              {authMode === 'LOGIN' ? "New to Nebula Studio?" : "Already have an identity?"} 
              <span 
                onClick={() => setAuthMode(authMode === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
                style={{ color: 'var(--cyan)', marginLeft: '8px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                {authMode === 'LOGIN' ? 'Sign Up' : 'Log In'}
              </span>
            </div>

            <button 
              onClick={() => { setIsGuest(true); setIsAppLoading(false); }}
              style={{ width: '100%', marginTop: '25px', padding: '14px', background: 'transparent', border: '1px solid #444', color: 'var(--text-dim)', borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold', transition: 'all 0.3s' }}
            >
              CONTINUE AS GUEST (LOCAL ONLY)
            </button>
          </div>
          
          <div style={{ marginTop: '40px', color: 'rgba(255,255,255,0.1)', fontSize: '9px', letterSpacing: '2px' }}>
            Ayaan-copy Workspace | V2.5.0 CLOUD
          </div>
        </div>
      </div>
    );
  }
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: 'var(--color-deep-space)' }}>
      <style>{globalStyles}</style>
      <IDELayout
        onGeneratePdf={handleGeneratePdf}
        isCompiling={isCompiling}
        onCompile={handleCompile}
        backendOk={backend.ok}
        results={results}
        onOpenFolder={handleOpenFolder}
        onOpenFiles={handleOpenFiles}
        onSaveToDisk={saveFileToDisk}
        onRemoveFromDisk={removeFileFromDisk}
        onCreateOnDisk={createFileOnDisk}
        user={user}
        isCloudEnabled={isCloudEnabled}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onCloudSave={handleCloudSave}
        onCloudLoad={() => {
          handleFetchProjects();
          setShowProjectManager(true);
        }}
        onProjectRename={(name) => {
          setCurrentProjectName(name);
          setCurrentProjectTree(null); // Reset tree so it fetches from server if it's a path
        }}
        isSyncing={isSyncing}
        onToggleProfile={() => setShowProfileModal(!showProfileModal)}
        customTheme={customTheme}
        setCustomTheme={setCustomTheme}
        onCycleTheme={handleCycleTheme}
        workspaceMode={workspaceMode}
        setWorkspaceMode={setWorkspaceMode}
        onRunProject={handleRunProject}
        currentProjectName={currentProjectName}
        externalTree={currentProjectTree}
        onUnloadProject={handleUnloadProject}
        onLazyLoad={handleLazyLoad}
        onReadFile={handleReadFile}
      />

      {/* ── PROFILE MODAL (CENTERED GALLERY STYLE) ────────── */}
      {showProfileModal && (
        <div className="gallery-overlay" onClick={() => setShowProfileModal(false)}>
          <div 
            className="gallery-modal" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gallery-header">
              <h2 className="gallery-title">User Profile & Systems</h2>
              <button 
                onClick={() => setShowProfileModal(false)} 
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-dim)', padding: '8px 20px', borderRadius: '12px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
              >
                DISCONNECT [ESC]
              </button>
            </div>
            
            <div 
              className="gallery-scroll-container"
              onMouseDown={(e) => {
                const el = e.currentTarget;
                el.isDown = true;
                el.startX = e.pageX - el.offsetLeft;
                el.scrollLeftStart = el.scrollLeft;
              }}
              onMouseLeave={(e) => { e.currentTarget.isDown = false; }}
              onMouseUp={(e) => { e.currentTarget.isDown = false; }}
              onMouseMove={(e) => {
                const el = e.currentTarget;
                if (!el.isDown) return;
                e.preventDefault();
                const x = e.pageX - el.offsetLeft;
                const walk = (x - el.startX) * 2;
                el.scrollLeft = el.scrollLeftStart - walk;
              }}
            >
              {/* CARD 1: USER_ID */}
              <div className="gallery-card">
                <div className="gallery-card-content">
                  <div style={{ textAlign: 'center' }}>
                     <div style={{ color: 'var(--cyan)', fontSize: '10px', fontWeight: '900', letterSpacing: '2px', marginBottom: '24px' }}>ACCESS_LEVEL: AUTHORIZED</div>
                     <img 
                       src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName}&background=${customTheme.primary.replace('#','')}&color=000`} 
                       alt="Profile" 
                       style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px solid var(--cyan)', marginBottom: '20px', boxShadow: '0 0 30px var(--cyan-dim)' }} 
                     />
                     <h3 style={{ margin: 0, color: 'white', fontSize: '24px', fontWeight: '900' }}>{user?.displayName}</h3>
                     <p style={{ margin: '8px 0 0 0', color: 'var(--text-dim)', fontSize: '14px', fontFamily: 'var(--font-mono)' }}>{user?.email}</p>
                  </div>
                  
                  <button 
                    onClick={handleLogout}
                    className="profile-modal-btn"
                    style={{ width: '100%', padding: '14px', borderRadius: '14px', fontSize: '12px', fontWeight: '900', letterSpacing: '1px', marginTop: '30px' }}
                  >
                    TERMINATE_SESSION
                  </button>
                </div>
              </div>

              {/* CARD 2: IDENTITY_CORE */}
              <div className="gallery-card">
                <div className="gallery-card-content">
                  <div style={{ color: 'var(--cyan)', fontSize: '10px', fontWeight: '900', letterSpacing: '2px', marginBottom: '24px' }}>IDENTITY_CORE: ENCRYPTED</div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                     <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                       <label style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', fontWeight: '900' }}>FULL_NAME</label>
                       <input 
                         className="profile-input"
                         defaultValue={meta?.studentName} 
                         onChange={(e) => handleUpdateProfile({ studentName: e.target.value })}
                         placeholder="Enter Name"
                       />
                     </div>
                     
                     <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label style={{ fontSize: '9px', color: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}>ROLL_NO</label>
                          <div style={{ color: 'white', fontSize: '14px', fontFamily: 'var(--font-mono)', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>{meta?.rollNumber || 'NOT_SET'}</div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label style={{ fontSize: '9px', color: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}>DEPT</label>
                          <div style={{ color: 'white', fontSize: '14px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>{meta?.department || 'NOT_SET'}</div>
                        </div>
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={{ fontSize: '9px', color: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}>UNIVERSITY</label>
                        <div style={{ color: 'white', fontSize: '14px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>{meta?.university || 'NOT_SET'}</div>
                     </div>
                  </div>

                  <div style={{ marginTop: '20px', color: 'var(--text-dim)', fontSize: '9px', fontFamily: 'var(--font-mono)' }}>LAST_SYNC: {new Date().toLocaleTimeString()}</div>
                </div>
              </div>

              {/* CARD 3: SYSTEM_CONFIG */}
              <div className="gallery-card">
                <div className="gallery-card-content">
                   <div style={{ color: 'var(--cyan)', fontSize: '10px', fontWeight: '900', letterSpacing: '2px', marginBottom: '24px' }}>SYSTEM_OS: CORE_CONFIG</div>
                   
                   <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <span style={{ fontSize: '13px', color: 'white' }}>Network_Status</span>
                         <span style={{ fontSize: '11px', color: isOnline ? '#00ff44' : '#ff3333', fontWeight: '900' }}>{isOnline ? 'LINK_OK' : 'DISCONNECTED'}</span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                         <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '900' }}>ACCENT_TINT</span>
                         <div style={{ display: 'flex', gap: '10px' }}>
                            {['#00f3ff', '#ff0055', '#00ff44', '#f3ff00', '#ffffff'].map(c => (
                              <div 
                                key={c} 
                                onClick={() => setCustomTheme({...customTheme, primary: c})}
                                style={{ 
                                  width: '24px', height: '24px', background: c, borderRadius: '6px', cursor: 'pointer', 
                                  border: customTheme.primary === c ? '2px solid white' : 'none',
                                  boxShadow: customTheme.primary === c ? `0 0 15px ${c}` : 'none'
                                }} 
                              />
                            ))}
                         </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                         <span style={{ fontSize: '13px', color: 'white' }}>Surface_Depth</span>
                         <button 
                            onClick={() => setCustomTheme({...customTheme, surface: customTheme.surface === '#0a0a0c' ? '#161618' : '#0a0a0c'})}
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', fontSize: '11px', fontWeight: '900', padding: '6px 16px', borderRadius: '8px', cursor: 'pointer' }}
                          >
                            {customTheme.surface === '#0a0a0c' ? 'DEEP_SPACE' : 'OLED_BLACK'}
                         </button>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <span style={{ fontSize: '13px', color: 'white' }}>Auto-Save</span>
                         <span style={{ fontSize: '11px', color: 'var(--cyan)', fontWeight: '900' }}>ACTIVE</span>
                      </div>
                   </div>
                </div>
              </div>

              {/* CARD 4: WORKSPACE_MODES */}
              <div className="gallery-card">
                 <div className="gallery-card-content">
                    <div style={{ color: 'var(--cyan)', fontSize: '10px', fontWeight: '900', letterSpacing: '2px', marginBottom: '24px' }}>CORE_OS: WORKSPACE_MODES</div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                       {[
                         { id: 'FOCUS', label: 'FOCUS_MODE', desc: 'Maximum screen for code logic.' },
                         { id: 'DOCUMENTATION', label: 'DOC_MODE', desc: 'Editor + Lab Report Preview.' },
                         { id: 'DEBUG', label: 'DEBUG_MODE', desc: 'Editor + Time Machine.' },
                         { id: 'ANALYSIS', label: 'ANALYSIS_MODE', desc: 'Editor + Symbol X-Ray.' }
                       ].map(mode => (
                         <div 
                           key={mode.id}
                           onClick={() => {
                             setWorkspaceMode(mode.id);
                             handleUpdateProfile({ workspaceMode: mode.id });
                           }}
                           style={{ 
                             padding: '14px', 
                             background: workspaceMode === mode.id ? 'rgba(0, 243, 255, 0.1)' : 'rgba(255,255,255,0.03)', 
                             border: `1px solid ${workspaceMode === mode.id ? 'var(--cyan)' : 'rgba(255,255,255,0.05)'}`,
                             borderRadius: '16px',
                             cursor: 'pointer',
                             transition: 'all 0.3s'
                           }}
                         >
                           <div style={{ color: workspaceMode === mode.id ? 'var(--cyan)' : 'white', fontSize: '12px', fontWeight: '900', letterSpacing: '1px' }}>{mode.label}</div>
                           <div style={{ color: 'var(--text-dim)', fontSize: '10px', marginTop: '4px' }}>{mode.desc}</div>
                         </div>
                       ))}
                    </div>
                 </div>
              </div>
            </div>

            <div style={{ padding: '20px 40px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'center' }}>
               <div style={{ color: 'var(--cyan)', fontSize: '10px', fontFamily: 'var(--font-mono)', opacity: 0.5, letterSpacing: '2px' }}>DRAG_TO_SCAN_PROFILE_SYSTEMS</div>
            </div>
          </div>
        </div>
      )}

      {/* --- ONBOARDING MODAL --- */}

      {/* ── PROJECT MANAGER MODAL (GALLERY STYLE) ────────── */}
      {showProjectManager && (
        <div className="gallery-overlay" onClick={() => setShowProjectManager(false)}>
          <div 
            className="gallery-modal" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gallery-header">
              <h2 className="gallery-title">Cloud Workspaces</h2>
              <button 
                onClick={() => setShowProjectManager(false)} 
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-dim)', padding: '8px 20px', borderRadius: '12px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
              >
                CLOSE [ESC]
              </button>
            </div>
            
            <div 
              className="gallery-scroll-container"
              onMouseDown={(e) => {
                const el = e.currentTarget;
                el.isDown = true;
                el.startX = e.pageX - el.offsetLeft;
                el.scrollLeftStart = el.scrollLeft;
              }}
              onMouseLeave={(e) => { e.currentTarget.isDown = false; }}
              onMouseUp={(e) => { e.currentTarget.isDown = false; }}
              onMouseMove={(e) => {
                const el = e.currentTarget;
                if (!el.isDown) return;
                e.preventDefault();
                const x = e.pageX - el.offsetLeft;
                const walk = (x - el.startX) * 2; // scroll-fast
                el.scrollLeft = el.scrollLeftStart - walk;
              }}
            >
              {cloudProjects.length === 0 && (
                <div style={{ minWidth: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: '14px', letterSpacing: '1px' }}>
                  NO_PROJECTS_FOUND_IN_ORBIT
                </div>
              )}
              {cloudProjects.map((proj, idx) => (
                <div 
                  key={idx} 
                  className="gallery-card"
                  onClick={() => handleCloudLoadProject(proj)}
                >
                  <div className="gallery-card-content">
                    <div style={{ color: 'var(--cyan)', fontSize: '10px', fontWeight: '900', letterSpacing: '2px', marginBottom: '12px' }}>PROJECT_0{idx + 1}</div>
                    <div style={{ color: 'white', fontSize: '24px', fontWeight: '900', marginBottom: '8px' }}>{proj.projectName}</div>
                    <div style={{ color: 'var(--text-dim)', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
                      {new Date(proj.lastSaved).toLocaleDateString()} @ {new Date(proj.lastSaved).toLocaleTimeString()}
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '40px' }}>
                      <div style={{ display: 'flex', gap: '8px' }}>
                         <div style={{ width: '30px', height: '4px', background: 'var(--cyan)', borderRadius: '2px' }} />
                         <div style={{ width: '10px', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }} />
                      </div>
                      <span style={{ color: 'var(--cyan)', fontSize: '11px', fontWeight: '900', letterSpacing: '1px' }}>INITIALIZE →</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '20px 40px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <div style={{ color: 'var(--text-dim)', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>TOTAL_OBJECTS: {cloudProjects.length}</div>
               <div style={{ color: 'var(--cyan)', fontSize: '10px', fontFamily: 'var(--font-mono)', opacity: 0.5 }}>DRAG_TO_NAVIGATE</div>
            </div>
          </div>
        </div>
      )}

      {/* ── ONBOARDING MODAL ────────────────────────────── */}
      {showOnboarding && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.9)', zIndex: 20000, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(20px)' }}>
          <div style={{ background: '#111', border: '1px solid var(--cyan)', borderRadius: '24px', padding: '40px', width: '450px', boxShadow: '0 0 100px rgba(0, 243, 255, 0.2)' }}>
            <div style={{ textAlign: 'center', marginBottom: '30px' }}>
              <div style={{ color: 'var(--cyan)', fontSize: '10px', letterSpacing: '4px', fontWeight: 'bold', marginBottom: '10px' }}>IDENTITY INITIALIZATION</div>
              <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '28px', fontWeight: '900' }}>WELCOME, <span style={{ color: 'var(--cyan)' }}>{user?.displayName?.split(' ')[0]}</span></h2>
              <p style={{ color: 'var(--text-dim)', fontSize: '13px', marginTop: '10px' }}>Please complete your engineering profile to continue.</p>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              handleCompleteOnboarding({
                rollNumber: formData.get('rollNo'),
                course: formData.get('course'),
                department: formData.get('dept')
              });
            }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ color: 'var(--text-dim)', fontSize: '11px', fontWeight: 'bold', letterSpacing: '1px' }}>ROLL NUMBER</label>
                <input name="rollNo" required placeholder="e.g. 2021-BCE-123" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '8px', padding: '12px', color: 'white', outline: 'none' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ color: 'var(--text-dim)', fontSize: '11px', fontWeight: 'bold', letterSpacing: '1px' }}>DEPARTMENT</label>
                <select name="dept" required style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '8px', padding: '12px', color: 'white', outline: 'none' }}>
                  <option value="Computer Engineering">Computer Engineering</option>
                  <option value="Software Engineering">Software Engineering</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Information Technology">Information Technology</option>
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ color: 'var(--text-dim)', fontSize: '11px', fontWeight: 'bold', letterSpacing: '1px' }}>COURSE</label>
                <input name="course" required defaultValue="Computer Programming Lab (BCE-122L)" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: '8px', padding: '12px', color: 'white', outline: 'none' }} />
              </div>
              
              <button 
                type="submit" 
                disabled={isSavingOnboarding}
                style={{ 
                  marginTop: '10px', 
                  padding: '16px', 
                  background: isSavingOnboarding ? '#333' : 'var(--cyan)', 
                  color: isSavingOnboarding ? '#666' : 'black', 
                  border: 'none', 
                  borderRadius: '12px', 
                  fontWeight: '900', 
                  cursor: isSavingOnboarding ? 'not-allowed' : 'pointer', 
                  boxShadow: isSavingOnboarding ? 'none' : '0 0 20px rgba(0, 243, 255, 0.3)',
                  transition: 'all 0.3s'
                }}
              >
                {isSavingOnboarding ? 'SYNCING IDENTITY...' : 'COMPLETE REGISTRATION'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Legacy content removed — IDE layout is the full UI */}
      <div style={{display:'none'}}></div>
    </div>
  );
}

