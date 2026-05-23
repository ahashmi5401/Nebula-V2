// src/components/DropZone.jsx
import { useCallback, useRef, useState } from 'react';
import { AlertTriangle, X, FileCode, UploadCloud, Trash2 } from 'lucide-react';

const ACCEPTED_EXTENSIONS = ['.cpp', '.cc', '.cxx', '.c++'];

const isCppFile = (file) => {
  const name = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
};

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

export default function DropZone({
  files,
  onFilesAdded,
  onFileRemoved,
  onClear,
  disabled,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [rejectedNames, setRejectedNames] = useState([]);
  const [duplicateWarnings, setDuplicateWarnings] = useState([]);
  const inputRef = useRef(null);
  const dragCounter = useRef(0);

  const handleFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList);
      
      const accepted = incoming.filter(isCppFile);
      const rejected = incoming.filter((f) => !isCppFile(f));

      // Identify duplicates by name and size comparison
      const duplicates = accepted.filter(newFile => 
        files.some(existing => existing.name === newFile.name && existing.size === newFile.size)
      );
      
      const uniqueAccepted = accepted.filter(newFile => 
        !files.some(existing => existing.name === newFile.name && existing.size === newFile.size)
      );

      // Handle Invalid Extensions
      if (rejected.length) {
        setRejectedNames(rejected.map((r) => r.name));
        setTimeout(() => setRejectedNames([]), 4000);
      }

      // Handle Duplicates (UI Warning instead of alert)
      if (duplicates.length) {
        const warnings = duplicates.map(d => ({
          name: d.name,
          reason: "File already exists in queue"
        }));
        setDuplicateWarnings(warnings);
        setTimeout(() => setDuplicateWarnings([]), 6000); // Auto-clear
      }

      // Add only unique valid files
      if (uniqueAccepted.length > 0) {
        onFilesAdded(uniqueAccepted);
      }
    },
    [onFilesAdded, files]
  );

  const onDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragCounter.current += 1;
    if (e.dataTransfer?.items?.length > 0) setIsDragging(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setIsDragging(false);
    }
  };

  const onDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onDrop = useCallback(acceptedFiles => {
  // Pass the RAW files from the event directly
  onFilesAdded(acceptedFiles); 
}, [onFilesAdded]);
  const onPickClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const onFileInputChange = (e) => {
    if (e.target.files?.length) {
      handleFiles(e.target.files);
      e.target.value = ''; 
    }
  };

  const zoneClass = [
    'relative border-2 border-dashed rounded-xl p-8 transition-all duration-200 text-center cursor-pointer',
    isDragging ? 'border-sky-400 bg-sky-400/10 scale-[1.01]' : 'border-slate-700 bg-slate-900/50 hover:border-slate-500',
    disabled ? 'opacity-50 cursor-not-allowed' : '',
  ].join(' ');

  return (
    <div className="w-full space-y-4">
      {/* Drop Area */}
      <div
        className={zoneClass}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={onPickClick}
        role="button"
        tabIndex={0}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".cpp,.cc,.cxx,.c++,text/x-c++src"
          className="hidden"
          onChange={onFileInputChange}
          disabled={disabled}
        />
        <UploadCloud className={`mx-auto h-12 w-12 mb-3 ${isDragging ? 'text-sky-400' : 'text-slate-500'}`} />
        <p className="text-slate-200 font-medium">
          {isDragging ? 'Drop to upload' : 'Drag & drop .cpp files'}
        </p>
        <p className="text-xs text-slate-500 mt-1">or click to browse local files</p>
      </div>

      {/* Rejection Notification */}
      {rejectedNames.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs animate-in fade-in slide-in-from-top-1">
          <X className="h-4 w-4" />
          <span>Skipped (Invalid Extension): {rejectedNames.join(', ')}</span>
        </div>
      )}

      {/* Duplicate Warning UI */}
      {duplicateWarnings.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-amber-300/20 bg-amber-500/10 p-3 text-sm text-amber-100 animate-in fade-in zoom-in-95"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1">
            <p className="font-semibold text-xs uppercase tracking-wider">Duplicate Detected</p>
            <ul className="mt-1 list-disc pl-5 space-y-0.5 text-xs text-amber-200/70">
              {duplicateWarnings.map((w, i) => (
                <li key={i}><code className="bg-black/20 px-1 rounded">{w.name}</code> — already in queue</li>
              ))}
            </ul>
          </div>
          <button onClick={() => setDuplicateWarnings([])} className="hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* File Queue List */}
      {files.length > 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-800/40">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Queue: {files.length} Source File{files.length > 1 ? 's' : ''}
            </span>
            <button
              onClick={onClear}
              className="text-[10px] uppercase font-bold text-red-400 hover:text-red-300 transition-colors"
            >
              Clear All
            </button>
          </div>
          <ul className="divide-y divide-slate-800 max-h-60 overflow-y-auto">
            {files.map((file, idx) => (
              <li key={`${file.name}-${idx}`} className="flex items-center justify-between p-3 hover:bg-white/5 transition-colors group">
                <div className="flex items-center gap-3">
                  <FileCode className="h-5 w-5 text-sky-400" />
                  <div>
                    <p className="text-sm font-medium text-slate-200">{file.name}</p>
                    <p className="text-[10px] text-slate-500">{formatBytes(file.size)}</p>
                  </div>
                </div>
                <button
                  onClick={() => onFileRemoved(idx)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}