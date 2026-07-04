import React, { useEffect, useState } from "react";

export function AgMode({ active, onToggle }) {
  const [showFlash, setShowFlash] = useState(false);
  const [prevActive, setPrevActive] = useState(active);

  useEffect(() => {
    // Only fire on transition to active (not on initial render if already active)
    if (active && !prevActive) {
      setShowFlash(true);
      const timer = setTimeout(() => setShowFlash(false), 1400);
      setPrevActive(true);
      return () => clearTimeout(timer);
    }
    if (!active) {
      setPrevActive(false);
    }
  }, [active]);

  if (!showFlash) return null;

  return (
    <div className="fixed inset-0 z-[10000] pointer-events-none flex items-center justify-center overflow-hidden">
      {/* Expanding shockwave ring */}
      <div
        className="absolute rounded-full border-2 border-amber-400/60"
        style={{
          width: "20px",
          height: "20px",
          animation: "ag-shockwave 1.3s cubic-bezier(0.1, 0.7, 0.3, 1) forwards",
        }}
      />
      {/* Secondary ring delayed */}
      <div
        className="absolute rounded-full border border-amber-300/30"
        style={{
          width: "20px",
          height: "20px",
          animation: "ag-shockwave 1.5s cubic-bezier(0.1, 0.7, 0.3, 1) 0.1s forwards",
        }}
      />

      {/* Radial bloom */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at center, rgba(245,158,11,0.18) 0%, transparent 70%)",
          animation: "ag-bloom 1.3s ease-out forwards",
        }}
      />

      {/* Center text */}
      <div
        className="relative z-10 text-center px-6"
        style={{ animation: "ag-text 1.4s cubic-bezier(0.16,1,0.3,1) forwards" }}
      >
        <h1
          className="text-3xl md:text-5xl font-black tracking-widest"
          style={{
            background: "linear-gradient(90deg, #fbbf24, #f59e0b, #fde68a, #f59e0b, #fbbf24)",
            backgroundSize: "200% auto",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            animation: "holo-shimmer 2s linear infinite",
          }}
        >
          ✦ ANTIGRAVITY MODE ✦
        </h1>
        <p className="text-amber-400/80 text-xs font-mono mt-2 tracking-[0.2em] uppercase">
          Deep Reasoning Engine Activated
        </p>
      </div>
    </div>
  );
}
