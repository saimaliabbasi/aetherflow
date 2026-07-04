import React, { useState, useEffect } from 'react';
import { FileIcon } from './FileIcon';

export function CommandPalette({ files, activeFile, setActiveFile, onClose }) {
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const fileNames = Object.keys(files || {}).filter(f => !f.startsWith('.'));
  
  const filteredFiles = fileNames.filter(f => f.toLowerCase().includes(search.toLowerCase()));

  // Reset selected index when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex(prev => (filteredFiles.length > 0 ? (prev + 1) % filteredFiles.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex(prev => (filteredFiles.length > 0 ? (prev - 1 + filteredFiles.length) % filteredFiles.length : 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filteredFiles.length > 0 && filteredFiles[selectedIndex]) {
          setActiveFile(filteredFiles[selectedIndex]);
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, filteredFiles, selectedIndex, setActiveFile]);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[15vh] z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg shadow-2xl rounded-xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <span className="text-slate-400">🔍</span>
          <input 
            autoFocus
            type="text" 
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search files by name..."
            className="w-full bg-transparent border-none outline-none text-slate-200 placeholder-slate-500"
          />
        </div>
        
        <div className="max-h-[50vh] overflow-y-auto py-2 custom-scrollbar">
          {filteredFiles.length > 0 ? (
            filteredFiles.map((file, idx) => (
              <button
                key={file}
                onClick={() => {
                  setActiveFile(file);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800 transition ${
                  selectedIndex === idx ? 'bg-slate-800 text-indigo-400 font-bold' : activeFile === file ? 'bg-slate-800/30 text-indigo-300' : 'text-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <FileIcon name={file} />
                  <span className="font-mono text-sm">{file}</span>
                </div>
                {activeFile === file && <span className="text-xs font-semibold bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded">Active</span>}
              </button>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-slate-500 text-sm">
              No files found matching &quot;{search}&quot;
            </div>
          )}
        </div>
        
        <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-500">
          <div className="flex gap-4">
            <span className="flex items-center gap-1"><kbd className="bg-slate-800 px-1 rounded text-slate-400 font-mono">↑</kbd> <kbd className="bg-slate-800 px-1 rounded text-slate-400 font-mono">↓</kbd> to navigate</span>
            <span className="flex items-center gap-1"><kbd className="bg-slate-800 px-1 rounded text-slate-400 font-mono">↵</kbd> to select</span>
          </div>
          <span className="flex items-center gap-1"><kbd className="bg-slate-800 px-1 rounded text-slate-400 font-mono">esc</kbd> to close</span>
        </div>
      </div>
    </div>
  );
}
