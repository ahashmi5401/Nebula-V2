import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  files: [],         
  questions: {},     
  fileContents: {},  
  history: [],       
  metadata: {        
    studentName: "",
    rollNo: "",
    course: "Computer Programming Lab (BCE-122L)"
  },
  reportSettings: {}, // fileKey -> { showCode: bool, showOutput: bool, showFlowchart: bool }
  currentProjectName: "",
  currentProjectTree: null,
  expandedFolders: {},
  openTabs: [],
  activeTab: null,
  memorySnapshot: { stack: [], heap: [], references: [] }
};

const docSlice = createSlice({
  name: 'doc',
  initialState,
  reducers: {
    setFiles: (state, action) => {
      state.files = action.payload;
    },
    addFiles: (state, action) => {
      // Append only if they don't already exist to prevent duplicates
      const newFiles = action.payload.filter(nf => !state.files.some(f => f.key === nf.key));
      state.files = [...state.files, ...newFiles];
    },
    setBulkState: (state, action) => {
      const { files, fileContents, questions, metadata } = action.payload;
      if (files) state.files = files;
      if (fileContents) state.fileContents = fileContents;
      if (questions) state.questions = questions;
      if (metadata) state.metadata = { ...state.metadata, ...metadata };
    },
    setQuestions: (state, action) => {
      state.questions = action.payload;
    },
    removeFile: (state, action) => {
      const fileKey = action.payload;
      state.files = state.files.filter(f => f.key !== fileKey);
      if (state.fileContents) delete state.fileContents[fileKey];
      if (state.questions) delete state.questions[fileKey];
      
      // Scrub history: remove deleted file from all snapshots
      state.history = state.history.map(snap => ({
        ...snap,
        files: snap.files.filter(f => f.key !== fileKey),
        fileContents: Object.fromEntries(
          Object.entries(snap.fileContents || {}).filter(([k]) => k !== fileKey)
        )
      }));
    },
    updateFileContent: (state, action) => {
      const { fileKey, content } = action.payload;
      if (!state.fileContents) state.fileContents = {};
      state.fileContents[fileKey] = content;
    },
    updateFileMetadata: (state, action) => {
      const { fileKey, size, lastModified } = action.payload;
      const file = state.files.find(f => f.key === fileKey);
      if (file) {
        file.size = size;
        file.lastModified = lastModified;
      }
    },
    updateSingleQuestion: (state, action) => {
      const { fileKey, value } = action.payload;
      if (!state.questions) state.questions = {};
      state.questions[fileKey] = value;
    },
    updateMetadata: (state, action) => {
      state.metadata = { ...state.metadata, ...action.payload };
    },
    /* --- History Management --- */
    addSnapshot: (state, action) => {
      state.history.unshift(action.payload);
      if (state.history.length > 20) state.history.pop(); // Keep last 20
    },
    removeSnapshot: (state, action) => {
      state.history = state.history.filter((_, i) => i !== action.payload);
    },
    clearHistory: (state) => {
      state.history = [];
    },
    updateReportSettings: (state, action) => {
      const { fileKey, settings } = action.payload;
      if (!state.reportSettings) state.reportSettings = {};
      state.reportSettings[fileKey] = { 
        showCode: true, 
        showOutput: true, 
        showFlowchart: false, 
        ...state.reportSettings[fileKey], 
        ...settings 
      };
    },
    resetDoc: (state) => {
      state.files = [];
      state.fileContents = {};
      state.questions = {};
      state.reportSettings = {};
      state.history = [];
      state.currentProjectName = "";
      state.currentProjectTree = null;
      state.expandedFolders = {};
    },
    setCurrentProjectName: (state, action) => {
      state.currentProjectName = action.payload;
    },
    setCurrentProjectTree: (state, action) => {
      state.currentProjectTree = action.payload;
    },
    setExpandedFolders: (state, action) => {
      state.expandedFolders = action.payload;
    },
    updateProjectTree: (state, action) => {
       // Helper for nested updates if needed
       state.currentProjectTree = action.payload;
    },
    setOpenTabs: (state, action) => {
      state.openTabs = action.payload;
    },
    setActiveTab: (state, action) => {
      state.activeTab = action.payload;
    },
    setMemorySnapshot: (state, action) => {
      state.memorySnapshot = action.payload;
    }
  }
});

export const { 
  setFiles, 
  addFiles,
  setBulkState,
  setQuestions, 
  removeFile,
  updateMetadata, 
  updateSingleQuestion, 
  updateFileContent,
  updateFileMetadata,
  resetDoc,
  addSnapshot,
  removeSnapshot,
  clearHistory,
  updateReportSettings,
  setCurrentProjectName,
  setCurrentProjectTree,
  setExpandedFolders,
  updateProjectTree,
  setOpenTabs,
  setActiveTab,
  setMemorySnapshot
} = docSlice.actions;

export default docSlice.reducer;