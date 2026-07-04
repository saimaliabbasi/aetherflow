import React, { useEffect, useRef } from "react";

export function CursorTrail() {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -100, y: -100, targetX: -100, targetY: -100 });
  const particlesRef = useRef([]);
  const ripplesRef = useRef([]);
  const isHiddenRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // Track mouse movement
    const handleMouseMove = (e) => {
      mouseRef.current.targetX = e.clientX;
      mouseRef.current.targetY = e.clientY;
      
      // Check if mouse is hovering over interactive text elements or Monaco editor
      const target = e.target;
      if (!target) return;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      const isMonaco = target.closest && (target.closest(".monaco-editor") || target.closest(".view-lines"));
      
      isHiddenRef.current = isInput || isMonaco;
    };

    // Click effect (Ripples)
    const handleMouseDown = (e) => {
      if (isHiddenRef.current) return;
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        radius: 2,
        maxRadius: 28,
        alpha: 0.8,
        speed: 1.8
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mousedown", handleMouseDown);

    // Animation Loop
    let animationFrameId;
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Smooth mouse interpolation (LERP)
      const mouse = mouseRef.current;
      mouse.x += (mouse.targetX - mouse.x) * 0.25;
      mouse.y += (mouse.targetY - mouse.y) * 0.25;

      // Spawn trail particles if not hidden
      if (!isHiddenRef.current && Math.abs(mouse.targetX - mouse.x) + Math.abs(mouse.targetY - mouse.y) > 0.5) {
        particlesRef.current.push({
          x: mouse.x,
          y: mouse.y,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          size: Math.random() * 3 + 2,
          alpha: 1,
          decay: Math.random() * 0.03 + 0.02,
          color: `hsl(${220 + Math.random() * 40}, 85%, 65%)` // Indigo/Purple gradient tones
        });
      }

      // Draw & Update Particles
      particlesRef.current = particlesRef.current.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        p.size *= 0.96;

        if (p.alpha <= 0 || p.size <= 0.2) return false;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.restore();
        return true;
      });

      // Draw & Update Click Ripples
      ripplesRef.current = ripplesRef.current.filter((r) => {
        r.radius += r.speed;
        r.alpha -= 0.04;

        if (r.alpha <= 0) return false;

        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(129, 140, 248, 0.9)"; // Indigo-400
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 12;
        ctx.shadowColor = "rgba(129, 140, 248, 0.8)";
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Draw Main Cursor Dot
      if (!isHiddenRef.current && mouse.x > 0 && mouse.y > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#818cf8"; // Indigo-400
        ctx.shadowBlur = 12;
        ctx.shadowColor = "rgba(129, 140, 248, 0.9)";
        ctx.fill();

        // Inner core
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[9999] w-full h-full"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
