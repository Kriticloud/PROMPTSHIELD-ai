import React, { useEffect, useRef } from 'react';

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
}

interface Impact {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
}

/**
 * Light-theme Border Wall & Intrusion-Deflection Motion Graphics.
 * Renders incoming firing tracer rounds from the outer perimeter that are
 * intercepted and deflected by the protective border wall & shield barrier.
 * 100% non-blocking (pointer-events: none) and lightweight.
 */
export function DoomsdayBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const projectiles: Projectile[] = [];
    const impacts: Impact[] = [];
    const sparks: Spark[] = [];

    const spawnProjectile = () => {
      if (projectiles.length >= 6) return;
      const wallY = height - 118;
      const startX = Math.random() * width * 0.85;
      const startY = -20 - Math.random() * 80;
      const targetX = startX + (Math.random() - 0.25) * 260;
      const dx = targetX - startX;
      const dy = wallY - startY;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 5.5 + Math.random() * 3.5;

      projectiles.push({
        x: startX,
        y: startY,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        targetY: wallY - Math.random() * 14,
      });
    };

    // Seed initial tracer rounds
    spawnProjectile();
    spawnProjectile();

    let frame = 0;
    window.addEventListener('resize', resize);

    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      if (frame % 38 === 0) {
        spawnProjectile();
      }

      // Draw protective energy barrier line along the border wall crest
      const barrierY = height - 122;
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, barrierY);
      ctx.lineTo(width, barrierY);
      ctx.stroke();

      // Update & draw incoming firing rounds
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx;
        p.y += p.vy;

        // Draw crimson/amber tracer streak
        const grad = ctx.createLinearGradient(prevX - p.vx * 5, prevY - p.vy * 5, p.x, p.y);
        grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
        grad.addColorStop(0.6, 'rgba(220, 38, 38, 0.45)');
        grad.addColorStop(1, 'rgba(217, 119, 6, 0.85)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(prevX - p.vx * 5, prevY - p.vy * 5);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Intercepted by the protective border wall!
        if (p.y >= p.targetY) {
          impacts.push({ x: p.x, y: p.targetY, radius: 4, alpha: 0.85 });
          for (let s = 0; s < 5; s++) {
            const angle = -Math.PI + Math.random() * Math.PI;
            const spd = 1.2 + Math.random() * 2.4;
            sparks.push({
              x: p.x,
              y: p.targetY,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              alpha: 0.9,
            });
          }
          projectiles.splice(i, 1);
        }
      }

      // Draw shield deflection ripples on the wall
      for (let i = impacts.length - 1; i >= 0; i--) {
        const imp = impacts[i];
        imp.radius += 1.4;
        imp.alpha -= 0.035;
        if (imp.alpha <= 0) {
          impacts.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(37, 99, 235, ${imp.alpha})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(imp.x, imp.y, imp.radius, Math.PI, 0);
        ctx.stroke();
      }

      // Draw deflection sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.08;
        sp.alpha -= 0.04;
        if (sp.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(217, 119, 6, ${sp.alpha})`;
        ctx.fillRect(sp.x, sp.y, 2.2, 2.2);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      {/* Clean Daylight Tactical Grid */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Incoming Firing & Wall Deflection Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
      />

      {/* Protective Border Wall & Iron Concertina Fence Along Bottom Horizon */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 bottom-0 h-[155px] z-0 pointer-events-none overflow-hidden opacity-75"
      >
        <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <pattern id="light-iron-mesh" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M0 10 L10 0 L20 10 L10 20 Z"
                fill="none"
                stroke="#64748b"
                strokeWidth="0.9"
                strokeOpacity="0.32"
              />
            </pattern>
            <pattern id="light-concertina" width="36" height="26" patternUnits="userSpaceOnUse">
              <ellipse
                cx="18"
                cy="13"
                rx="16"
                ry="10"
                fill="none"
                stroke="#475569"
                strokeWidth="1.2"
                strokeOpacity="0.45"
              />
              <path
                d="M6 7 L9 4 M27 20 L30 23"
                stroke="#334155"
                strokeWidth="1.1"
                strokeOpacity="0.5"
              />
            </pattern>
          </defs>

          {/* Coiled Concertina Barbed Wire Top */}
          <rect x="0" y="14" width="1440" height="26" fill="url(#light-concertina)" />

          {/* Iron Fence Mesh */}
          <rect x="0" y="38" width="1440" height="46" fill="url(#light-iron-mesh)" />

          {/* Protective Concrete & Steel Border Wall Rampart */}
          <rect x="0" y="84" width="1440" height="76" fill="#cbd5e1" fillOpacity="0.55" />
          <line x1="0" y1="84" x2="1440" y2="84" stroke="#64748b" strokeWidth="2.5" strokeOpacity="0.65" />

          {/* Wall Bastion Posts */}
          {Array.from({ length: 13 }).map((_, idx) => {
            const x = idx * 120 + 20;
            return (
              <g key={idx}>
                <line x1={x} y1="36" x2={x} y2="160" stroke="#475569" strokeWidth="3.5" strokeOpacity="0.65" />
                <line x1={x} y1="38" x2={x - 14} y2="14" stroke="#475569" strokeWidth="2.4" strokeOpacity="0.65" />
                <line x1={x} y1="38" x2={x + 14} y2="14" stroke="#475569" strokeWidth="2.4" strokeOpacity="0.65" />
              </g>
            );
          })}
        </svg>
      </div>
    </>
  );
}
