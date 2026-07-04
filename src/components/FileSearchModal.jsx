import React, { useState, useEffect, useRef, useMemo } from 'react';

/**
 * FileSearchModal – full-text search across all workspace files (Ctrl+Shift+F).
 * Props:
 *   files: Record<string, string>   – all workspace files
 *   onClose: () => void             – close the modal
 *   onJump: (file, line) => void    – open a file and jump to a line
 *   setActiveFile: (file) => void   – switch the active editor file
 */
export function FileSearchModal({ files, onClose, setActiveFile }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // Search across file contents
  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    const matches = [];
    for (const [fname, content] of Object.entries(files || {})) {
      if (fname.startsWith('.')) continue;
      const lines = (content || '').split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          matches.push({ file: fname, line: i + 1, text: lines[i].trim() });
          if (matches.length >= 100) return matches; // cap results
        }
      }
    }
    return matches;
  }, [query, files]);

  const handleSelect = (file, line) => {
    setActiveFile(file);
    onClose();
    // Small timeout so editor mounts the new file before we jump to line
    setTimeout(() => {
      const event = new CustomEvent('aether:jumpToLine', { detail: { line } });
      window.dispatchEvent(event);
    }, 150);
  };

  const highlight = (text) => {
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1 || !query.trim()) return <span>{text}</span>;
    return (
      <>
        <span className="text-slate-400">{text.slice(0, idx)}</span>
        <span className="bg-indigo-500/40 text-indigo-200 rounded px-0.5">{text.slice(idx, idx + query.length)}</span>
        <span className="text-slate-400">{text.slice(idx + query.length)}</span>
      </>
    );
  };

  return (
    <div
      className="fixed inset-0 flex items-start justify-center bg-black/50 backdrop-blur-sm z-50 pt-20"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-[#0d1117] border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
          <span className="text-slate-500 text-sm">🔍</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across all files…"
            className="flex-1 bg-transparent text-sm text-slate-200 outline-none placeholder-slate-600"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-slate-600 hover:text-slate-300 transition text-xs">✕ Clear</button>
          )}
          <kbd className="text-[10px] bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-mono">Esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto custom-scrollbar">
          {!query.trim() ? (
            <div className="py-10 text-center text-xs text-slate-600">
              Type to search across all files in your workspace
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-600">No matches found</div>
          ) : (
            <>
              <div className="px-4 py-2 text-[10px] text-slate-600 border-b border-slate-800/50">
                {results.length} match{results.length !== 1 ? 'es' : ''}{results.length >= 100 ? ' (capped at 100)' : ''}
              </div>
              {results.map((r, i) => (
                <button
                  key={i}
                  onClick={() => handleSelect(r.file, r.line)}
                  className="w-full text-left px-4 py-2.5 hover:bg-indigo-600/15 transition border-b border-slate-800/30 group"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] font-mono text-indigo-400 group-hover:text-indigo-300 truncate">{r.file}</span>
                    <span className="text-[10px] text-slate-600 ml-2 shrink-0">:{r.line}</span>
                  </div>
                  <div className="text-xs font-mono text-slate-400 truncate">{highlight(r.text)}</div>
                </button>
              ))}
            </>
          )}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 border-t border-slate-800 flex items-center gap-3 text-[10px] text-slate-600">
          <span><kbd className="bg-slate-800 px-1 rounded font-mono">Enter</kbd> to open</span>
          <span><kbd className="bg-slate-800 px-1 rounded font-mono">Esc</kbd> to close</span>
        </div>
      </div>
    </div>
  );
}
