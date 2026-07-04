import React, { useEffect, useRef } from 'react';

/**
 * Fancy confirm modal with glassmorphism styling.
 * Props:
 *   isOpen: boolean – whether the modal is visible
 *   title: string – modal title
 *   message: string – body text
 *   confirmLabel: string – text for confirm button (default "Confirm")
 *   confirmVariant: 'danger' | 'primary' – button style (danger = red)
 *   onConfirm: () => void – called when user confirms
 *   onCancel: () => void – called when user cancels or presses Escape
 */
export default function ConfirmModal({
  isOpen,
  title = 'Confirm',
  message = '',
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  onConfirm,
  onCancel,
}) {
  const backdropRef = useRef(null);

  // Close on Escape
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    if (isOpen) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onCancel]);

  // Focus trap – simple implementation
  useEffect(() => {
    if (isOpen && backdropRef.current) {
      const firstBtn = backdropRef.current.querySelector('button');
      firstBtn?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50"
      ref={backdropRef}
      onClick={(e) => {
        if (e.target === backdropRef.current) onCancel?.();
      }}
    >
      <div className="bg-[#0a0f1a] border border-indigo-700/50 rounded-xl shadow-xl backdrop-blur-lg p-6 w-96 max-w-full">
        <h2 className="text-lg font-semibold text-indigo-200 mb-3">{title}</h2>
        <p className="text-sm text-slate-300 mb-5">{message}</p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded bg-slate-700 text-slate-200 hover:bg-slate-600 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded ${confirmVariant === 'danger' ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'} text-white transition`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
