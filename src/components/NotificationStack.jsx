import React, { useState } from 'react';

const ICONS = {
  success: { emoji: '✅', bg: 'bg-emerald-500/10 backdrop-blur-md', border: 'border-emerald-500/25', text: 'text-emerald-400', bar: 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]' },
  error:   { emoji: '🔴', bg: 'bg-red-500/10 backdrop-blur-md',     border: 'border-red-500/25',     text: 'text-red-400',     bar: 'bg-red-400 shadow-[0_0_8px_rgba(239,68,68,0.5)]' },
  warning: { emoji: '⚠️', bg: 'bg-amber-500/10 backdrop-blur-md',   border: 'border-amber-500/25',   text: 'text-amber-300',   bar: 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]' },
  info:    { emoji: '💡', bg: 'bg-indigo-500/10 backdrop-blur-md',  border: 'border-indigo-500/25',  text: 'text-indigo-300',  bar: 'bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.5)]' },
};

function ToastItem({ id, message, type = 'info', duration = 4000, onDismiss }) {
  const style = ICONS[type] || ICONS.info;

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-2xl transition-all duration-200 hover:scale-[1.02]
        ${style.bg} ${style.border} animate-slide-up max-w-sm w-full relative overflow-hidden group`}
      style={{ minWidth: 280 }}
    >
      {/* Progress bar */}
      <div
        className={`absolute bottom-0 left-0 h-[3px] ${style.bar} opacity-80`}
        style={{ animation: `shrink ${duration}ms linear forwards` }}
      />
      <span className="text-base mt-0.5 shrink-0 select-none">{style.emoji}</span>
      <p className={`text-xs font-semibold flex-1 ${style.text} leading-normal pr-2`}>{message}</p>
      <button
        onClick={() => onDismiss(id)}
        className="text-slate-500 hover:text-white transition text-[10px] mt-0.5 shrink-0 opacity-0 group-hover:opacity-100 bg-slate-900/60 w-4 h-4 rounded-full flex items-center justify-center border border-slate-800"
      >
        ✕
      </button>
    </div>
  );
}

export function NotificationStack({ toasts, onDismiss }) {
  const [isHovered, setIsHovered] = useState(false);
  
  if (!toasts || toasts.length === 0) return null;

  return (
    <div 
      className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 items-end"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ pointerEvents: 'auto' }}
    >
      {/* Deck notification fanning effect */}
      <div className="relative flex flex-col gap-2 items-end min-h-[60px]">
        {toasts.map((t, index) => {
          const total = toasts.length;
          const posFromTop = total - 1 - index; // 0 for newest, 1 for next...

          let customStyle = {};
          if (!isHovered && total > 1) {
            if (posFromTop >= 3) {
              customStyle = { display: 'none' };
            } else {
              const scale = 1 - posFromTop * 0.04;
              const translateY = posFromTop * 10;
              const translateX = 0;
              customStyle = {
                transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
                zIndex: 100 - posFromTop,
                opacity: 1 - posFromTop * 0.25,
                position: posFromTop > 0 ? 'absolute' : 'relative',
                bottom: 0,
                right: 0,
              };
            }
          } else {
            customStyle = {
              transform: 'translate3d(0, 0, 0) scale(1)',
              opacity: 1,
              zIndex: 100,
            };
          }

          return (
            <div 
              key={t.id} 
              style={customStyle} 
              className="transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] shrink-0 pointer-events-auto"
            >
              <ToastItem {...t} onDismiss={onDismiss} />
            </div>
          );
        })}
      </div>
      
      {/* Stack summary indicator when collapsed */}
      {!isHovered && toasts.length > 1 && (
        <span className="text-[10px] text-slate-500 font-bold bg-slate-950/80 px-2 py-0.5 rounded border border-slate-900 select-none animate-pulse-ring mt-2 pointer-events-none">
          +{toasts.length - 1} more (hover to view)
        </span>
      )}
    </div>
  );
}
