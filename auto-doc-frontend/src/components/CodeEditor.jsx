import Editor from '@monaco-editor/react';
import { useSelector, useDispatch } from 'react-redux';
import { updateFileContent } from '../redux/features/docSlice';

export default function CodeEditor({ activeFile }) {
  const dispatch = useDispatch();
  
  // 1. Safe Key Generator: Prevents "undefined::undefined" errors
  const getFileKey = (f) => (f && f.name) ? `${f.name}::${f.size}::${f.lastModified}` : null;
  const currentKey = getFileKey(activeFile);
  
  // 2. Get content from Redux with a fallback
  const code = useSelector((state) => {
  // Use ?. to safely navigate the state
  // This says: "If state.doc or fileContents is missing, just stop and return ''"
  return state.doc?.fileContents?.[currentKey] || "";
});

  // 3. Define the MISSING function
  const handleEditorChange = (value) => {
    if (currentKey) {
      dispatch(updateFileContent({ 
        fileKey: currentKey, 
        content: value || "" 
      }));
    }
  };

  // 4. Guard Clause: Don't render the editor if no file is selected
  if (!activeFile) {
    return (
      <div className="h-[400px] flex items-center justify-center border-2 border-dashed border-slate-800 rounded-xl text-slate-500 italic">
        Select a file from the queue to start editing...
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#1e1e1e]">
      <div className="flex items-center justify-between bg-[#252526] px-4 py-2 border-b border-black">
        <span className="text-xs font-mono text-sky-400">{activeFile.name}</span>
        <span className="text-[10px] text-slate-500 uppercase">C++ IDE Mode</span>
      </div>
      <Editor
        height="400px"
        defaultLanguage="cpp"
        theme="vs-dark"
        value={code}
        onChange={handleEditorChange} // Now this function exists!
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          automaticLayout: true,
          scrollBeyondLastLine: false,
        }}
      />
    </div>
  );
}