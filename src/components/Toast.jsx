import React from 'react';

export function Toast({ toast }) {
  if (!toast.show) return null;

  return (
    <div className={`fixed bottom-6 right-6 px-6 py-3 rounded-lg shadow-2xl backdrop-blur-md z-[100] transform transition-all duration-300 animate-slide-up border ${
      toast.type === "error" ? "bg-red-500/10 border-red-500/50 text-red-400" :
      toast.type === "success" ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-400" :
      toast.type === "warning" ? "bg-amber-500/10 border-amber-500/50 text-amber-400" :
      "bg-slate-800/80 border-slate-700 text-slate-200"
    }`}>
      {toast.message}
    </div>
  );
}
