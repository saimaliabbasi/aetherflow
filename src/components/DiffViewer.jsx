import React from 'react';
import { DiffEditor } from '@monaco-editor/react';

/**
 * DiffViewer – shows original vs AI-fixed code before applying.
 * Props:
 *   original: string     – original code
 *   modified: string     – AI-fixed code
 *   filename: string
 *   onAccept(): void     – apply the fix
 *   onDiscard(): void    – discard the fix
 */
export function DiffViewer({ original, modified, filename, onAccept, onDiscard }) {
  const ext = (filename || '').split('.').pop();
  const langMap = { js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', css: 'css', html: 'html', json: 'json', md: 'markdown' };
  const language = langMap[ext] || 'plaintext';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-6xl h-[85vh] glass-panel rounded-2xl overflow-hidden flex flex-col border border-slate-700/50 shadow-2xl animate-slide-up mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="text-amber-400">🔀</span> AI Auto-Fix Preview
            </h2>
            <p className="text-sm text-slate-400 mt-0.5 font-mono">{filename}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-500/50 rounded-sm inline-block" /> Original</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-emerald-500/50 rounded-sm inline-block" /> Fixed</span>
          </div>
        </div>

        {/* Monaco Diff Editor */}
        <div className="flex-1 min-h-0">
          <DiffEditor
            height="100%"
            language={language}
            original={original}
            modified={modified}
            theme="vs-dark"
            options={{
              readOnly: true,
              renderSideBySide: true,
              minimap: { enabled: false },
              fontSize: 13,
              fontFamily: "'Fira Code', Consolas, monospace",
              fontLigatures: true,
              scrollBeyondLastLine: false,
              padding: { top: 12 },
            }}
          />
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-700/50 bg-slate-900/60 shrink-0">
          <button
            onClick={onDiscard}
            className="px-5 py-2 text-sm text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition font-medium"
          >
            Discard
          </button>
          <button
            onClick={onAccept}
            className="px-5 py-2 text-sm text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition font-semibold shadow-lg shadow-emerald-500/20 flex items-center gap-2"
          >
            ✓ Accept Auto-Fix
          </button>
        </div>
      </div>
    </div>
  );
}
