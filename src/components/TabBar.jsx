import React from 'react';
import { FileIcon } from './FileIcon';

/**
 * TabBar – VS Code-style tab bar for open files.
 * Props:
 *   openTabs: string[]        – ordered list of open file names
 *   activeFile: string
 *   setActiveFile(name): void
 *   closeTab(name): void
 */
export function TabBar({ openTabs, activeFile, setActiveFile, closeTab }) {
  if (!openTabs || openTabs.length === 0) return null;

  return (
    <div className="flex items-end bg-[#0a0f1a] border-b border-slate-800 overflow-x-auto scrollbar-none shrink-0 h-9">
      {openTabs.map((name) => {
        const isActive = name === activeFile;
        return (
          <div
            key={name}
            onClick={() => setActiveFile(name)}
            className={`flex items-center gap-1.5 px-3 h-full cursor-pointer group border-r border-slate-800 shrink-0
              transition-all select-none relative
              ${isActive
                ? 'bg-[#0d1117] text-slate-200 border-t-2 border-t-indigo-500'
                : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900/50 border-t-2 border-t-transparent'
              }`}
            style={{ maxWidth: 180 }}
          >
            <FileIcon name={name} />
            <span className="text-xs font-mono truncate" style={{ maxWidth: 120 }}>{name}</span>
            <button
              onClick={(e) => { e.stopPropagation(); closeTab(name); }}
              onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); closeTab(name); } }}
              className={`ml-1 w-4 h-4 flex items-center justify-center rounded
                text-slate-600 hover:text-white hover:bg-slate-700 transition text-[10px]
                ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
              title="Close tab"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
