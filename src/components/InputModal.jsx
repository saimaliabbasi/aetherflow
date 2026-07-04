import React, { useState } from 'react';

/**
 * InputModal – replaces window.prompt() with a beautiful non-blocking modal.
 * Props:
 *   isOpen: boolean
 *   title: string
 *   label: string
 *   placeholder: string
 *   defaultValue: string
 *   onConfirm(value): void
 *   onCancel(): void
 */
export function InputModal({ isOpen, title, label, placeholder, defaultValue = '', onConfirm, onCancel }) {
  const [value, setValue] = useState(defaultValue);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (value.trim()) onConfirm(value.trim());
  };

  const handleKey = (e) => {
    if (e.key === 'Enter') handleConfirm();
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="glass-panel rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-700/50 animate-slide-up">
        <h2 className="text-lg font-bold text-white mb-1">{title}</h2>
        {label && <p className="text-sm text-slate-400 mb-4">{label}</p>}
        <input
          autoFocus
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKey}
          placeholder={placeholder}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-200
            focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none mb-4"
        />
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!value.trim()}
            className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800
              disabled:text-slate-500 rounded-lg transition font-semibold"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
