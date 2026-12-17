import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';

interface SecurityGateProps {
  /** Delay (ms) before the double doors swing open. */
  holdDurationMs?: number;
  /** Duration (ms) for the smooth 3D double-door swing. */
  openDurationMs?: number;
  onComplete: () => void;
}

const CIRCUIT_PATHS = [
  'M 0 230 L 310 230 L 390 310 L 800 310',
  'M 0 330 L 220 330 L 290 400 L 800 400',
  'M 0 570 L 220 570 L 290 500 L 800 500',
  'M 0 670 L 310 670 L 390 590 L 800 590',
];

/**
 * Symmetrical door surface graphics and motion elements on each door leaf.
 */
function DoorGraphics({ side, isOpening }: { side: 'left' | 'right'; isOpening: boolean }) {
  const isLeft = side === 'left';

  return (
    <>
      {/* Metallic armor gradient + subtle tactical grid */}
      <div
        className="absolute inset-0"
        style={{
          background: isLeft
            ? 'radial-gradient(circle at 100% 50%, rgba(29, 78, 216, 0.24) 0%, rgba(15, 23, 42, 0.96) 52%, #060a14 100%)'
            : 'radial-gradient(circle at 0% 50%, rgba(29, 78, 216, 0.24) 0%, rgba(15, 23, 42, 0.96) 52%, #060a14 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.18) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Sweeping vertical laser perimeter scanline */}
      <motion.div
        initial={{ top: '-8%' }}
        animate={{ top: '108%' }}
        transition={{
          duration: 2.4,
          repeat: Infinity,
          ease: 'linear',
          delay: isLeft ? 0 : 0.35,
        }}
        className="pointer-events-none absolute inset-x-0 h-20 z-[1]"
        style={{
          background: isOpening
            ? 'linear-gradient(to bottom, transparent, rgba(52, 211, 153, 0.22), rgba(52, 211, 153, 0.04))'
            : 'linear-gradient(to bottom, transparent, rgba(56, 189, 248, 0.22), rgba(56, 189, 248, 0.04))',
          borderBottom: isOpening
            ? '1px solid rgba(52, 211, 153, 0.55)'
            : '1px solid rgba(56, 189, 248, 0.55)',
        }}
      />

      {/* Diagonal armor panel seams, circuit traces & animated energy pulses SVG */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
        viewBox="0 0 800 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`trace-${side}`}
            x1={isLeft ? '0%' : '100%'}
            y1="0%"
            x2={isLeft ? '100%' : '0%'}
            y2="0%"
          >
            <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.12" />
            <stop offset="65%" stopColor="#3b82f6" stopOpacity="0.55" />
            <stop
              offset="100%"
              stopColor={isOpening ? '#34d399' : '#38bdf8'}
              stopOpacity="0.95"
            />
          </linearGradient>
        </defs>

        <g transform={isLeft ? undefined : 'translate(800, 0) scale(-1, 1)'}>
          {/* Heavy beveled armor plate outlines */}
          <path
            d="M 40 40 L 720 40 L 770 110 L 770 790 L 720 860 L 40 860 Z"
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="2"
          />
          <path
            d="M 80 120 L 660 120 L 720 185 L 720 715 L 660 780 L 80 780"
            fill="none"
            stroke="rgba(59, 130, 246, 0.2)"
            strokeWidth="1.5"
            strokeDasharray="10 6"
          />

          {/* Base circuit traces + animated traveling data pulses */}
          {CIRCUIT_PATHS.map((d, idx) => (
            <React.Fragment key={d}>
              <path
                d={d}
                fill="none"
                stroke={`url(#trace-${side})`}
                strokeWidth={idx === 0 || idx === 3 ? '2.5' : '2'}
              />
              <motion.path
                d={d}
                fill="none"
                stroke={isOpening ? '#6ee7b7' : '#7dd3fc'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="36 220"
                initial={{ strokeDashoffset: 256 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{
                  duration: 1.4 + idx * 0.2,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: idx * 0.18,
                }}
              />
            </React.Fragment>
          ))}

          {/* Pulsing circuit nodes */}
          {[
            { cx: 310, cy: 230, r: 5 },
            { cx: 220, cy: 330, r: 4 },
            { cx: 220, cy: 570, r: 4 },
            { cx: 310, cy: 670, r: 5 },
          ].map((node, i) => (
            <motion.circle
              key={`${node.cx}-${node.cy}`}
              cx={node.cx}
              cy={node.cy}
              r={node.r}
              fill={isOpening ? '#34d399' : '#38bdf8'}
              animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.35, 0.9] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.25,
              }}
            />
          ))}

          {/* Hinge-side & seam-side armor bolts */}
          <circle cx="64" cy="64" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="64" cy="836" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="705" cy="64" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="705" cy="836" r="4" fill="rgba(148,163,184,0.35)" />
        </g>
      </svg>

      {/* Split Giant Vault Crest anchored to the center seam */}
      <div
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 w-[540px] h-[540px] z-[3] ${
          isLeft ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'
        }`}
      >
        <motion.svg
          viewBox="0 0 400 400"
          className="w-full h-full"
          animate={{ rotate: isLeft ? 360 : -360 }}
          transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="186"
            fill="none"
            stroke="rgba(56, 189, 248, 0.3)"
            strokeWidth="2"
            strokeDasharray="16 10 4 10"
          />
          <circle
            cx="200"
            cy="200"
            r="164"
            fill="none"
            stroke="rgba(59, 130, 246, 0.48)"
            strokeWidth="5"
            strokeDasharray="48 24"
          />
        </motion.svg>

        <motion.svg
          viewBox="0 0 400 400"
          className="absolute inset-0 w-full h-full"
          animate={{ rotate: isLeft ? -360 : 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="138"
            fill="none"
            stroke={isOpening ? 'rgba(52, 211, 153, 0.45)' : 'rgba(125, 211, 252, 0.35)'}
            strokeWidth="2"
            strokeDasharray="10 14"
          />
          <circle
            cx="200"
            cy="200"
            r="116"
            fill="none"
            stroke="rgba(59, 130, 246, 0.3)"
            strokeWidth="1.5"
            strokeDasharray="28 18"
          />
        </motion.svg>

        <svg viewBox="0 0 400 400" className="absolute inset-0 w-full h-full" aria-hidden="true">
          <polygon
            points="200,32 346,116 346,284 200,368 54,284 54,116"
            fill="rgba(15, 23, 42, 0.45)"
            stroke={isOpening ? 'rgba(52, 211, 153, 0.7)' : 'rgba(59, 130, 246, 0.55)'}
            strokeWidth="2.5"
          />
        </svg>
      </div>

      {/* Outer hinge hardware accents */}
      <div
        className={`pointer-events-none absolute top-1/4 -translate-y-1/2 w-2 h-24 rounded-full bg-slate-700/70 border border-slate-500/40 z-[4] ${
          isLeft ? 'left-1.5' : 'right-1.5'
        }`}
      />
      <div
        className={`pointer-events-none absolute top-3/4 -translate-y-1/2 w-2 h-24 rounded-full bg-slate-700/70 border border-slate-500/40 z-[4] ${
          isLeft ? 'left-1.5' : 'right-1.5'
        }`}
      />

      {/* Hazard / laser seam strip along the meeting edge */}
      <div
        className={`absolute inset-y-0 w-2.5 z-[5] transition-colors duration-500 ${
          isLeft ? 'right-0' : 'left-0'
        } ${
          isOpening
            ? 'bg-emerald-400/85 shadow-[0_0_24px_rgba(52,211,153,0.9)]'
            : 'bg-blue-500/70 shadow-[0_0_24px_rgba(59,130,246,0.85)]'
        }`}
      />
      <div
        className={`absolute inset-y-0 w-3 opacity-35 z-[5] ${isLeft ? 'right-2.5' : 'left-2.5'}`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(56,189,248,0.5) 0px, rgba(56,189,248,0.5) 6px, transparent 6px, transparent 14px)',
        }}
      />
    </>
  );
}

/**
 * Animated signal/telemetry equalizer bars for the door HUD.
 */
function TelemetryBars({ active }: { active: boolean }) {
  return (
    <div className="flex items-end gap-1 h-4" aria-hidden="true">
      {[0.4, 0.9, 0.6, 1, 0.5].map((h, i) => (
        <motion.span
          key={i}
          className={`w-1 rounded-full ${active ? 'bg-emerald-400' : 'bg-cyan-400'}`}
          animate={{ height: [`${h * 40}%`, `${h * 100}%`, `${h * 35}%`] }}
          transition={{
            duration: 0.9 + i * 0.15,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

/**
 * Continuous rotating hexagonal lock positioned at the center of the gate.
 * Smoothly winds through the 2s hold and finishes unlocking right as the doors swing open.
 */
function HexagonalCenterLock({
  holdDurationMs,
  isOpening,
}: {
  holdDurationMs: number;
  isOpening: boolean;
}) {
  return (
    <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
      {/* Outer stationary hexagonal housing */}
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full drop-shadow-[0_0_18px_rgba(56,189,248,0.35)]"
      >
        <polygon
          points="60,4 109,32 109,88 60,116 11,88 11,32"
          fill="#091022"
          stroke={isOpening ? '#34d399' : '#38bdf8'}
          strokeWidth="2.5"
        />
        <polygon
          points="60,12 102,36 102,84 60,108 18,84 18,36"
          fill="none"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
      </svg>

      {/* Inner continuously rotating hexagonal lock core */}
      <motion.svg
        viewBox="0 0 120 120"
        className="w-20 h-20"
        initial={{ rotate: 0, scale: 0.96 }}
        animate={{ rotate: isOpening ? 240 : 180, scale: isOpening ? 1.08 : 1 }}
        transition={{
          rotate: { duration: holdDurationMs / 1000, ease: [0.45, 0.05, 0.55, 0.95] },
          scale: { duration: 0.6, ease: 'easeOut' },
        }}
      >
        <defs>
          <linearGradient id="hex-core-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isOpening ? '#10b981' : '#1d4ed8'} />
            <stop offset="100%" stopColor={isOpening ? '#34d399' : '#38bdf8'} />
          </linearGradient>
        </defs>

        <polygon
          points="60,14 99,37 99,83 60,106 21,83 21,37"
          fill="rgba(15, 23, 42, 0.9)"
          stroke="url(#hex-core-grad)"
          strokeWidth="3"
        />

        <line
          x1="60"
          y1="14"
          x2="60"
          y2="38"
          stroke={isOpening ? '#34d399' : '#38bdf8'}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="99"
          y1="83"
          x2="78"
          y2="71"
          stroke={isOpening ? '#34d399' : '#38bdf8'}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="21"
          y1="83"
          x2="42"
          y2="71"
          stroke={isOpening ? '#34d399' : '#38bdf8'}
          strokeWidth="3"
          strokeLinecap="round"
        />

        <polygon
          points="60,40 77,50 77,70 60,80 43,70 43,50"
          fill={isOpening ? 'rgba(16, 185, 129, 0.22)' : 'rgba(56, 189, 248, 0.16)'}
          stroke={isOpening ? '#6ee7b7' : '#7dd3fc'}
          strokeWidth="2"
        />

        <circle cx="60" cy="60" r="5.5" fill={isOpening ? '#34d399' : '#38bdf8'} />
      </motion.svg>
    </div>
  );
}

/**
 * Full-screen 3D hinged double-door launch gate:
 * Holds for `holdDurationMs` (2s) while the center hexagonal lock smoothly rotates,
 * then swings both doors open in 3D perspective like realistic double doors.
 */
export function SecurityGate({
  holdDurationMs = 2400,
  openDurationMs = 2600,
  onComplete,
}: SecurityGateProps) {
  const [isOpening, setIsOpening] = useState(false);

  useEffect(() => {
    const openTimer = window.setTimeout(() => {
      setIsOpening(true);
    }, holdDurationMs);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, holdDurationMs + openDurationMs + 250);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [holdDurationMs, openDurationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex overflow-hidden select-none ${
        isOpening ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      style={{ perspective: '1600px', transformStyle: 'preserve-3d' }}
      aria-label="PROMPTSHIELD Security Gate"
      role="dialog"
      aria-modal="true"
    >
      {/* Left Hinged Gate Door */}
      <motion.div
        initial={{ rotateY: 0, opacity: 1 }}
        animate={
          isOpening
            ? { rotateY: -88, opacity: [1, 1, 0] }
            : { rotateY: 0, opacity: 1 }
        }
        transition={{
          rotateY: { duration: openDurationMs / 1000, ease: [0.45, 0.05, 0.25, 1] },
          opacity: { duration: openDurationMs / 1000, times: [0, 0.8, 1], ease: 'easeOut' },
        }}
        onAnimationComplete={() => {
          if (isOpening) {
            onComplete();
          }
        }}
        style={{
          transformOrigin: 'left center',
          willChange: 'transform, opacity',
        }}
        className="relative h-full w-1/2 bg-[#060a14] shadow-[16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="left" isOpening={isOpening} />

        {/* Left door technical markings */}
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs">
          <div className="flex items-center gap-3 text-cyan-300 tracking-widest uppercase">
            <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]" />
            <span>SEC-GATE // SECTOR L-01</span>
            <TelemetryBars active={isOpening} />
          </div>

          <div className="hidden md:flex flex-col gap-1.5 items-start opacity-80">
            <span className="px-2 py-0.5 rounded bg-blue-950/80 border border-blue-500/30 text-[10px] tracking-[0.2em] text-blue-300 uppercase">
              Perimeter Inspection Active
            </span>
            <span className="text-[11px] text-slate-400">
              PROMPT INJECTION &bull; JAILBREAK &bull; PII GUARD
            </span>
          </div>

          <div className="text-[11px] tracking-[0.22em] text-slate-400 uppercase">
            PROMPTSHIELD DEFENSE MATRIX
          </div>
        </div>
      </motion.div>

      {/* Right Hinged Gate Door */}
      <motion.div
        initial={{ rotateY: 0, opacity: 1 }}
        animate={
          isOpening
            ? { rotateY: 88, opacity: [1, 1, 0] }
            : { rotateY: 0, opacity: 1 }
        }
        transition={{
          rotateY: { duration: openDurationMs / 1000, ease: [0.45, 0.05, 0.25, 1] },
          opacity: { duration: openDurationMs / 1000, times: [0, 0.8, 1], ease: 'easeOut' },
        }}
        style={{
          transformOrigin: 'right center',
          willChange: 'transform, opacity',
        }}
        className="relative h-full w-1/2 bg-[#060a14] shadow-[-16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="right" isOpening={isOpening} />

        {/* Right door technical markings */}
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs items-end text-right">
          <button
            type="button"
            onClick={() => setIsOpening(true)}
            className="pointer-events-auto px-3.5 py-1.5 rounded border border-blue-500/40 bg-slate-950/85 text-slate-200 hover:text-white hover:border-cyan-400 hover:shadow-[0_0_16px_rgba(34,211,238,0.35)] transition-all text-[11px] tracking-widest uppercase cursor-pointer"
          >
            Skip Gate &rarr;
          </button>

          <div className="hidden md:flex flex-col gap-1.5 items-end opacity-80">
            <span className="px-2 py-0.5 rounded bg-blue-950/80 border border-blue-500/30 text-[10px] tracking-[0.2em] text-blue-300 uppercase">
              Zero-Trust Gateway
            </span>
            <span className="text-[11px] text-slate-400">
              REAL-TIME PAYLOAD VERIFICATION
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] tracking-[0.22em] text-slate-400 uppercase">
            <TelemetryBars active={isOpening} />
            <span>SEC-GATE // SECTOR R-02</span>
          </div>
        </div>
      </motion.div>

      {/* Center Hexagonal Lock & Status Console */}
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: isOpening ? 0 : 1,
          scale: isOpening ? 0.86 : 1,
        }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4"
      >
        <div className="w-full max-w-md bg-[#090f1f]/95 border border-cyan-400/45 rounded-2xl p-6 sm:p-8 shadow-[0_0_65px_rgba(29,78,216,0.45)] backdrop-blur-md text-center">
          <div className="mb-3">
            <HexagonalCenterLock holdDurationMs={holdDurationMs} isOpening={isOpening} />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-blue-500/15 border border-cyan-400/35 text-cyan-200 font-mono text-[10px] tracking-[0.22em] uppercase mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PROMPTSHIELD GATEWAY</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-wide text-white uppercase">
            Securing Your Requests
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300 font-mono">
            {isOpening
              ? 'Perimeter verified — opening gate...'
              : 'Initializing request defense perimeter...'}
          </p>

          {/* 2-second initialization progress bar */}
          <div className="mt-5 w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden border border-slate-700/70">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: holdDurationMs / 1000, ease: 'linear' }}
              className={`h-full transition-colors duration-300 ${
                isOpening
                  ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                  : 'bg-gradient-to-r from-blue-600 via-cyan-400 to-blue-400'
              }`}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
