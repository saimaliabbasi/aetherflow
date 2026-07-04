import React from 'react';

const SHORTCUTS = [
  { key: 'Ctrl + S',      desc: 'Save project to Supabase' },
  { key: 'Ctrl + Enter',  desc: 'Run 10-Layer AI Code Audit' },
  { key: 'Ctrl + P',      desc: 'Open File Command Palette' },
  { key: 'Ctrl + /',      desc: 'Open Keyboard Shortcuts Help' },
  { key: 'Ctrl + Space',  desc: 'Trigger AI Ghost-Text Completion' },
  { key: 'Ctrl + H',      desc: 'Find & Replace in Editor' },
  { key: 'Ctrl + G',      desc: 'Open Generate App from Prompt' },
  { key: 'Shift + Enter', desc: 'Send AI Chat Message' },
  { key: 'Escape',        desc: 'Close modals / dismiss menus' },
  { key: 'Middle Click',  desc: 'Close editor tab' },
];

export function ShortcutsModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="glass-panel rounded-2xl p-8 w-full max-w-lg shadow-2xl border border-slate-700/50 animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="text-indigo-400">⌨️</span> Keyboard Shortcuts
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition text-xl">✕</button>
        </div>
        <div className="space-y-2">
          {SHORTCUTS.map(({ key, desc }) => (
            <div key={key} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-slate-800/50 transition">
              <span className="text-sm text-slate-300">{desc}</span>
              <div className="flex items-center gap-1">
                {key.split(' + ').map((k, i, arr) => (
                  <React.Fragment key={k}>
                    <kbd className="px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-xs font-mono text-indigo-300 shadow">
                      {k}
                    </kbd>
                    {i < arr.length - 1 && <span className="text-slate-600 text-xs">+</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 text-center">
          <button onClick={onClose} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
