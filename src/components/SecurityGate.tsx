import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';

interface SecurityGateProps {
  /** Initial hold duration (ms) before the center hexagonal lock begins rotating. */
  holdDurationMs?: number;
  /** Duration (ms) for the center hexagonal lock rotation before doors part. */
  unlockDurationMs?: number;
  /** Duration (ms) for the two doors to glide open. */
  openDurationMs?: number;
  onComplete: () => void;
}

type GatePhase = 'locked' | 'unlocking' | 'opening';

const CIRCUIT_PATHS = [
  'M 0 230 L 310 230 L 390 310 L 800 310',
  'M 0 330 L 220 330 L 290 400 L 800 400',
  'M 0 570 L 220 570 L 290 500 L 800 500',
  'M 0 670 L 310 670 L 390 590 L 800 590',
];

/**
 * Shared intricate door surface graphics and motion elements rendered symmetrically on each door half.
 */
function DoorGraphics({ side, phase }: { side: 'left' | 'right'; phase: GatePhase }) {
  const isLeft = side === 'left';
  const isUnlockedOrOpening = phase !== 'locked';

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
          duration: 2.6,
          repeat: Infinity,
          ease: 'linear',
          delay: isLeft ? 0 : 0.4,
        }}
        className="pointer-events-none absolute inset-x-0 h-20 z-[1]"
        style={{
          background: isUnlockedOrOpening
            ? 'linear-gradient(to bottom, transparent, rgba(52, 211, 153, 0.22), rgba(52, 211, 153, 0.04))'
            : 'linear-gradient(to bottom, transparent, rgba(56, 189, 248, 0.22), rgba(56, 189, 248, 0.04))',
          borderBottom: isUnlockedOrOpening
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
              stopColor={isUnlockedOrOpening ? '#34d399' : '#38bdf8'}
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

          {/* Base circuit traces */}
          {CIRCUIT_PATHS.map((d, idx) => (
            <React.Fragment key={d}>
              <path
                d={d}
                fill="none"
                stroke={`url(#trace-${side})`}
                strokeWidth={idx === 0 || idx === 3 ? '2.5' : '2'}
              />
              {/* Animated traveling data-pulse overlay */}
              <motion.path
                d={d}
                fill="none"
                stroke={isUnlockedOrOpening ? '#6ee7b7' : '#7dd3fc'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="36 220"
                initial={{ strokeDashoffset: 256 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{
                  duration: 1.5 + idx * 0.25,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: idx * 0.2,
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
              fill={isUnlockedOrOpening ? '#34d399' : '#38bdf8'}
              animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.35, 0.9] }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.3,
              }}
            />
          ))}

          {/* Corner armor bolts */}
          <circle cx="64" cy="64" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="64" cy="836" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="705" cy="64" r="4" fill="rgba(148,163,184,0.35)" />
          <circle cx="705" cy="836" r="4" fill="rgba(148,163,184,0.35)" />
        </g>
      </svg>

      {/* Hydraulic locking bolts that retract into the door when unlocking */}
      {[22, 78].map((topPercent) => (
        <motion.div
          key={topPercent}
          style={{ top: `${topPercent}%` }}
          initial={{ x: 0 }}
          animate={{ x: isUnlockedOrOpening ? (isLeft ? -56 : 56) : 0 }}
          transition={{ duration: 0.75, ease: [0.34, 1.2, 0.64, 1] }}
          className={`pointer-events-none absolute z-[4] -translate-y-1/2 flex items-center ${
            isLeft ? 'right-2 flex-row' : 'left-2 flex-row-reverse'
          }`}
        >
          <div className="w-16 sm:w-24 h-3 bg-slate-800 border border-slate-600/80 rounded-sm shadow-inner" />
          <div
            className={`w-6 h-5 border transition-colors duration-300 ${
              isUnlockedOrOpening
                ? 'bg-emerald-500/30 border-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]'
                : 'bg-blue-500/30 border-cyan-400 shadow-[0_0_14px_rgba(56,189,248,0.75)]'
            }`}
          />
        </motion.div>
      ))}

      {/* Split Giant Vault Crest anchored to the center seam */}
      <div
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 w-[540px] h-[540px] z-[3] ${
          isLeft ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'
        }`}
      >
        {/* Outer rotating radar ring */}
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

        {/* Counter-rotating inner precision arc */}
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
            stroke={isUnlockedOrOpening ? 'rgba(52, 211, 153, 0.45)' : 'rgba(125, 211, 252, 0.35)'}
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

        {/* Static hexagonal shield frame */}
        <svg
          viewBox="0 0 400 400"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <polygon
            points="200,32 346,116 346,284 200,368 54,284 54,116"
            fill="rgba(15, 23, 42, 0.45)"
            stroke={isUnlockedOrOpening ? 'rgba(52, 211, 153, 0.7)' : 'rgba(59, 130, 246, 0.55)'}
            strokeWidth="2.5"
          />
        </svg>
      </div>

      {/* Hazard / laser seam strip along the meeting edge */}
      <div
        className={`absolute inset-y-0 w-2.5 z-[5] ${isLeft ? 'right-0' : 'left-0'} transition-colors duration-500 ${
          isUnlockedOrOpening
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
 * Rotating hexagonal mechanical/cyber lock positioned at the center of the gate.
 */
function HexagonalCenterLock({ phase }: { phase: GatePhase }) {
  const isUnlockedOrOpening = phase !== 'locked';

  return (
    <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
      {/* Outer stationary hexagonal housing */}
      <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full drop-shadow-[0_0_18px_rgba(56,189,248,0.35)]">
        <polygon
          points="60,4 109,32 109,88 60,116 11,88 11,32"
          fill="#091022"
          stroke={isUnlockedOrOpening ? '#34d399' : '#38bdf8'}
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

      {/* Inner rotating hexagonal lock core */}
      <motion.svg
        viewBox="0 0 120 120"
        className="w-20 h-20"
        initial={{ rotate: 0, scale: 1 }}
        animate={{
          rotate: isUnlockedOrOpening ? 180 : 0,
          scale: phase === 'unlocking' ? 1.06 : 1,
        }}
        transition={{
          rotate: { duration: 1.0, ease: [0.34, 1.35, 0.64, 1] },
          scale: { duration: 0.4, ease: 'easeOut' },
        }}
      >
        <defs>
          <linearGradient id="hex-core-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isUnlockedOrOpening ? '#10b981' : '#1d4ed8'} />
            <stop offset="100%" stopColor={isUnlockedOrOpening ? '#34d399' : '#38bdf8'} />
          </linearGradient>
        </defs>

        <polygon
          points="60,14 99,37 99,83 60,106 21,83 21,37"
          fill="rgba(15, 23, 42, 0.9)"
          stroke="url(#hex-core-grad)"
          strokeWidth="3"
        />

        <line x1="60" y1="14" x2="60" y2="38" stroke={isUnlockedOrOpening ? '#34d399' : '#38bdf8'} strokeWidth="3" strokeLinecap="round" />
        <line x1="99" y1="83" x2="78" y2="71" stroke={isUnlockedOrOpening ? '#34d399' : '#38bdf8'} strokeWidth="3" strokeLinecap="round" />
        <line x1="21" y1="83" x2="42" y2="71" stroke={isUnlockedOrOpening ? '#34d399' : '#38bdf8'} strokeWidth="3" strokeLinecap="round" />

        <polygon
          points="60,40 77,50 77,70 60,80 43,70 43,50"
          fill={isUnlockedOrOpening ? 'rgba(16, 185, 129, 0.22)' : 'rgba(56, 189, 248, 0.16)'}
          stroke={isUnlockedOrOpening ? '#6ee7b7' : '#7dd3fc'}
          strokeWidth="2"
        />

        <circle
          cx="60"
          cy="60"
          r="5.5"
          fill={isUnlockedOrOpening ? '#34d399' : '#38bdf8'}
        />
      </motion.svg>
    </div>
  );
}

/**
 * Full-screen two-door launch gate:
 * 1. Holds while securing requests (`holdDurationMs`).
 * 2. Rotates the center hexagonal lock & retracts hydraulic bolts (`unlockDurationMs`).
 * 3. Smoothly glides both doors open from the center (`openDurationMs`).
 */
export function SecurityGate({
  holdDurationMs = 2000,
  unlockDurationMs = 1050,
  openDurationMs = 2200,
  onComplete,
}: SecurityGateProps) {
  const [phase, setPhase] = useState<GatePhase>('locked');

  useEffect(() => {
    const unlockTimer = window.setTimeout(() => {
      setPhase('unlocking');
    }, holdDurationMs);

    const openTimer = window.setTimeout(() => {
      setPhase('opening');
    }, holdDurationMs + unlockDurationMs);

    // Fallback unmount timer in case animation callback doesn't fire
    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, holdDurationMs + unlockDurationMs + openDurationMs + 300);

    return () => {
      window.clearTimeout(unlockTimer);
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [holdDurationMs, unlockDurationMs, openDurationMs, onComplete]);

  const isOpening = phase === 'opening';
  const isUnlockedOrOpening = phase !== 'locked';

  return (
    <div
      className={`fixed inset-0 z-[9999] flex overflow-hidden select-none ${
        isOpening ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      aria-label="PROMPTSHIELD Security Gate"
      role="dialog"
      aria-modal="true"
    >
      {/* Left Gate Door */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '-100%' : '0%' }}
        transition={{ duration: openDurationMs / 1000, ease: [0.42, 0, 0.18, 1] }}
        onAnimationComplete={() => {
          if (isOpening) {
            onComplete();
          }
        }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 bg-[#060a14] shadow-[16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="left" phase={phase} />

        {/* Left door technical markings */}
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs">
          <div className="flex items-center gap-3 text-cyan-300 tracking-widest uppercase">
            <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]" />
            <span>SEC-GATE // SECTOR L-01</span>
            <TelemetryBars active={isUnlockedOrOpening} />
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

      {/* Right Gate Door */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '100%' : '0%' }}
        transition={{ duration: openDurationMs / 1000, ease: [0.42, 0, 0.18, 1] }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 bg-[#060a14] shadow-[-16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="right" phase={phase} />

        {/* Right door technical markings */}
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs items-end text-right">
          <button
            type="button"
            onClick={() => setPhase('opening')}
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
            <TelemetryBars active={isUnlockedOrOpening} />
            <span>SEC-GATE // SECTOR R-02</span>
          </div>
        </div>
      </motion.div>

      {/* Center Hexagonal Lock & Status Console */}
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: isOpening ? 0 : 1,
          scale: isOpening ? 0.92 : 1,
        }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4"
      >
        <div className="w-full max-w-md bg-[#090f1f]/95 border border-cyan-400/45 rounded-2xl p-6 sm:p-8 shadow-[0_0_65px_rgba(29,78,216,0.45)] backdrop-blur-md text-center">
          <div className="mb-3">
            <HexagonalCenterLock phase={phase} />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-blue-500/15 border border-cyan-400/35 text-cyan-200 font-mono text-[10px] tracking-[0.22em] uppercase mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PROMPTSHIELD GATEWAY</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-wide text-white uppercase">
            Securing Your Requests
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300 font-mono">
            {phase === 'locked' && 'Initializing request defense perimeter...'}
            {phase === 'unlocking' && 'Hex-lock disengaging — perimeter verified...'}
            {phase === 'opening' && 'Gate unlocked — entering dashboard...'}
          </p>

          {/* 2-second initialization progress bar */}
          <div className="mt-5 w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden border border-slate-700/70">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: holdDurationMs / 1000, ease: 'linear' }}
              className={`h-full transition-colors duration-300 ${
                phase === 'locked'
                  ? 'bg-gradient-to-r from-blue-600 via-cyan-400 to-blue-400'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
              }`}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
