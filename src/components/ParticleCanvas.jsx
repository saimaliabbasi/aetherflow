import React, { useEffect, useRef } from "react";

export function ParticleCanvas({ isAgMode }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: null, y: null, radius: 150 });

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

    const handleMouseMove = (e) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
    };

    const handleMouseLeave = () => {
      mouseRef.current.x = null;
      mouseRef.current.y = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    // Particle class definition
    class Particle {
      constructor(width, height) {
        this.width = width;
        this.height = height;
        this.reset();
      }

      reset() {
        this.x = Math.random() * this.width;
        this.y = Math.random() * this.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.speedY = (Math.random() - 0.5) * 0.4;
        this.baseAlpha = Math.random() * 0.4 + 0.1;
        this.alpha = this.baseAlpha;
      }

      update(width, height, mouse, isAg) {
        this.width = width;
        this.height = height;

        // Boundary collision / wrapping
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.x < 0 || this.x > this.width) this.speedX *= -1;
        if (this.y < 0 || this.y > this.height) this.speedY *= -1;

        // Interaction with mouse
        if (mouse.x !== null && mouse.y !== null) {
          const dx = mouse.x - this.x;
          const dy = mouse.y - this.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < mouse.radius) {
            const force = (mouse.radius - distance) / mouse.radius;
            // Push away/attract gently
            const angle = Math.atan2(dy, dx);
            const moveSpeed = isAg ? 1.5 : 0.8;
            this.x -= Math.cos(angle) * force * moveSpeed;
            this.y -= Math.sin(angle) * force * moveSpeed;
            this.alpha = Math.min(0.85, this.baseAlpha + force * 0.4);
          } else {
            if (this.alpha > this.baseAlpha) {
              this.alpha -= 0.01;
            }
          }
        } else {
          if (this.alpha > this.baseAlpha) {
            this.alpha -= 0.01;
          }
        }
      }

      draw(context, isAg) {
        context.save();
        context.beginPath();
        context.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        
        // Color depends on Antigravity mode (Gold vs. Indigo)
        if (isAg) {
          context.fillStyle = `rgba(245, 158, 11, ${this.alpha})`; // Amber-500
          context.shadowColor = "rgba(245, 158, 11, 0.4)";
        } else {
          context.fillStyle = `rgba(129, 140, 248, ${this.alpha})`; // Indigo-400
          context.shadowColor = "rgba(129, 140, 248, 0.3)";
        }
        
        context.shadowBlur = this.size * 3;
        context.fill();
        context.restore();
      }
    }

    // Initialize particles
    const particleCount = Math.min(80, Math.floor((window.innerWidth * window.innerHeight) / 20000));
    const particles = Array.from({ length: particleCount }, () => new Particle(canvas.width, canvas.height));

    let animationFrameId;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw background mesh/lines connecting close particles
      for (let i = 0; i < particles.length; i++) {
        particles[i].update(canvas.width, canvas.height, mouseRef.current, isAgMode);
        particles[i].draw(ctx, isAgMode);

        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 110) {
            const alpha = (110 - distance) / 110 * 0.12;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            
            if (isAgMode) {
              ctx.strokeStyle = `rgba(245, 158, 11, ${alpha * 1.5})`; // Gold/Amber lines
            } else {
              ctx.strokeStyle = `rgba(99, 102, 241, ${alpha})`; // Indigo lines
            }
            
            ctx.lineWidth = 0.65;
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isAgMode]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
      style={{ opacity: 0.85 }}
    />
  );
}
