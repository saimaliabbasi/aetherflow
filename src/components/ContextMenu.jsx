import React from 'react';

/**
 * ContextMenu – right-click menu for file operations in Sidebar
 * Props:
 *   menu: { x, y, target } | null
 *   onRename(filename): void
 *   onDelete(filename): void
 *   onDuplicate(filename): void
 *   onClose(): void
 */
export function ContextMenu({ menu, onRename, onDelete, onDuplicate, onClose }) {
  if (!menu) return null;

  const { x, y, target } = menu;

  // Adjust if too close to screen edge
  const adjustedX = Math.min(x, window.innerWidth - 180);
  const adjustedY = Math.min(y, window.innerHeight - 160);

  const actions = [
    {
      label: '✏️ Rename',
      onClick: () => { onRename(target); onClose(); }
    },
    {
      label: '📋 Duplicate',
      onClick: () => { onDuplicate(target); onClose(); }
    },
    {
      label: '🗑️ Delete',
      onClick: () => { onDelete(target); onClose(); },
      danger: true
    },
  ];

  return (
    <div
      className="fixed z-[200] animate-fade-in"
      style={{ top: adjustedY, left: adjustedX }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="glass-panel rounded-xl overflow-hidden border border-slate-700/60 shadow-2xl w-44">
        <div className="px-3 py-2 border-b border-slate-700/50">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider truncate block">
            {target}
          </span>
        </div>
        {actions.map(({ label, onClick, danger }) => (
          <button
            key={label}
            onClick={onClick}
            className={`w-full text-left px-3 py-2.5 text-sm transition flex items-center gap-2
              ${danger
                ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
