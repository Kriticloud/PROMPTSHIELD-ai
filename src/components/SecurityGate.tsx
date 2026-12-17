import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { LockOpen, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { playVaultDoorOpenSound, type VaultSoundController } from '../utils/vaultAudio';

interface SecurityGateProps {
  /** Delay (ms) before the doors automatically unlock and slide to the edges. */
  holdDurationMs?: number;
  /** Duration (ms) for the smooth edge-slide + fade reveal. */
  openDurationMs?: number;
  onComplete: () => void;
}

const CIRCUIT_PATHS = [
  'M 0 230 L 310 230 L 390 310 L 800 310',
  'M 0 330 L 220 330 L 290 400 L 800 400',
  'M 0 570 L 220 570 L 290 500 L 800 500',
  'M 0 670 L 310 670 L 390 590 L 800 590',
];

function DoorGraphics({ side, isOpening }: { side: 'left' | 'right'; isOpening: boolean }) {
  const isLeft = side === 'left';

  return (
    <>
      {/* Deep cybersecurity gradient matching #050914 / #00E5FF / #2563EB */}
      <div
        className="absolute inset-0"
        style={{
          background: isLeft
            ? 'radial-gradient(circle at 100% 50%, rgba(37, 99, 235, 0.28) 0%, rgba(11, 18, 32, 0.97) 52%, #050914 100%)'
            : 'radial-gradient(circle at 0% 50%, rgba(37, 99, 235, 0.28) 0%, rgba(11, 18, 32, 0.97) 52%, #050914 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(0, 229, 255, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 229, 255, 0.16) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Sweeping vertical laser perimeter scanline */}
      <motion.div
        initial={{ top: '-8%' }}
        animate={{ top: '108%' }}
        transition={{
          duration: 2.3,
          repeat: Infinity,
          ease: 'linear',
          delay: isLeft ? 0 : 0.35,
        }}
        className="pointer-events-none absolute inset-x-0 h-20 z-[1]"
        style={{
          background: isOpening
            ? 'linear-gradient(to bottom, transparent, rgba(0, 255, 156, 0.22), rgba(0, 255, 156, 0.04))'
            : 'linear-gradient(to bottom, transparent, rgba(0, 229, 255, 0.22), rgba(0, 229, 255, 0.04))',
          borderBottom: isOpening
            ? '1px solid rgba(0, 255, 156, 0.6)'
            : '1px solid rgba(0, 229, 255, 0.6)',
        }}
      />

      {/* Armor panel seams & animated circuit traces */}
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
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.14" />
            <stop offset="65%" stopColor="#00E5FF" stopOpacity="0.55" />
            <stop
              offset="100%"
              stopColor={isOpening ? '#00FF9C' : '#00E5FF'}
              stopOpacity="0.95"
            />
          </linearGradient>
        </defs>

        <g transform={isLeft ? undefined : 'translate(800, 0) scale(-1, 1)'}>
          <path
            d="M 40 40 L 720 40 L 770 110 L 770 790 L 720 860 L 40 860 Z"
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="2"
          />
          <path
            d="M 80 120 L 660 120 L 720 185 L 720 715 L 660 780 L 80 780"
            fill="none"
            stroke="rgba(0, 229, 255, 0.2)"
            strokeWidth="1.5"
            strokeDasharray="10 6"
          />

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
                stroke={isOpening ? '#00FF9C' : '#00E5FF'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="36 220"
                initial={{ strokeDashoffset: 256 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{
                  duration: 1.35 + idx * 0.2,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: idx * 0.16,
                }}
              />
            </React.Fragment>
          ))}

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
              fill={isOpening ? '#00FF9C' : '#00E5FF'}
              animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.35, 0.9] }}
              transition={{
                duration: 1.4,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.25,
              }}
            />
          ))}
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
          transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="186"
            fill="none"
            stroke="rgba(0, 229, 255, 0.32)"
            strokeWidth="2"
            strokeDasharray="16 10 4 10"
          />
          <circle
            cx="200"
            cy="200"
            r="164"
            fill="none"
            stroke="rgba(37, 99, 235, 0.55)"
            strokeWidth="5"
            strokeDasharray="48 24"
          />
        </motion.svg>

        <motion.svg
          viewBox="0 0 400 400"
          className="absolute inset-0 w-full h-full"
          animate={{ rotate: isLeft ? -360 : 360 }}
          transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="138"
            fill="none"
            stroke={isOpening ? 'rgba(0, 255, 156, 0.5)' : 'rgba(0, 229, 255, 0.38)'}
            strokeWidth="2"
            strokeDasharray="10 14"
          />
          <circle
            cx="200"
            cy="200"
            r="116"
            fill="none"
            stroke="rgba(37, 99, 235, 0.35)"
            strokeWidth="1.5"
            strokeDasharray="28 18"
          />
        </motion.svg>

        <svg viewBox="0 0 400 400" className="absolute inset-0 w-full h-full" aria-hidden="true">
          <polygon
            points="200,32 346,116 346,284 200,368 54,284 54,116"
            fill="rgba(5, 9, 20, 0.45)"
            stroke={isOpening ? 'rgba(0, 255, 156, 0.72)' : 'rgba(0, 229, 255, 0.55)'}
            strokeWidth="2.5"
          />
        </svg>
      </div>

      {/* Laser seam strip along the meeting edge */}
      <div
        className={`absolute inset-y-0 w-2.5 z-[5] transition-colors duration-300 ${
          isLeft ? 'right-0' : 'left-0'
        } ${
          isOpening
            ? 'bg-[#00FF9C]/85 shadow-[0_0_24px_rgba(0,255,156,0.9)]'
            : 'bg-[#00E5FF]/75 shadow-[0_0_24px_rgba(0,229,255,0.85)]'
        }`}
      />
      <div
        className={`absolute inset-y-0 w-3 opacity-35 z-[5] ${isLeft ? 'right-2.5' : 'left-2.5'}`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(0,229,255,0.5) 0px, rgba(0,229,255,0.5) 6px, transparent 6px, transparent 14px)',
        }}
      />
    </>
  );
}

function TelemetryBars({ active }: { active: boolean }) {
  return (
    <div className="flex items-end gap-1 h-4" aria-hidden="true">
      {[0.4, 0.9, 0.6, 1, 0.5].map((h, i) => (
        <motion.span
          key={i}
          className={`w-1 rounded-full ${active ? 'bg-[#00FF9C]' : 'bg-[#00E5FF]'}`}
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

function HexagonalCenterLock({
  holdDurationMs,
  isOpening,
}: {
  holdDurationMs: number;
  isOpening: boolean;
}) {
  return (
    <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full drop-shadow-[0_0_18px_rgba(0,229,255,0.4)]"
      >
        <polygon
          points="60,4 109,32 109,88 60,116 11,88 11,32"
          fill="#050914"
          stroke={isOpening ? '#00FF9C' : '#00E5FF'}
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

      <motion.svg
        viewBox="0 0 120 120"
        className="w-20 h-20"
        initial={{ rotate: 0, scale: 0.96 }}
        animate={{ rotate: isOpening ? 240 : 180, scale: isOpening ? 1.08 : 1 }}
        transition={{
          rotate: { duration: holdDurationMs / 1000, ease: [0.45, 0.05, 0.55, 0.95] },
          scale: { duration: 0.45, ease: 'easeOut' },
        }}
      >
        <defs>
          <linearGradient id="hex-core-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isOpening ? '#00FF9C' : '#2563EB'} />
            <stop offset="100%" stopColor={isOpening ? '#00E5FF' : '#00E5FF'} />
          </linearGradient>
        </defs>

        <polygon
          points="60,14 99,37 99,83 60,106 21,83 21,37"
          fill="rgba(11, 18, 32, 0.92)"
          stroke="url(#hex-core-grad)"
          strokeWidth="3"
        />

        <line x1="60" y1="14" x2="60" y2="38" stroke={isOpening ? '#00FF9C' : '#00E5FF'} strokeWidth="3" strokeLinecap="round" />
        <line x1="99" y1="83" x2="78" y2="71" stroke={isOpening ? '#00FF9C' : '#00E5FF'} strokeWidth="3" strokeLinecap="round" />
        <line x1="21" y1="83" x2="42" y2="71" stroke={isOpening ? '#00FF9C' : '#00E5FF'} strokeWidth="3" strokeLinecap="round" />

        <polygon
          points="60,40 77,50 77,70 60,80 43,70 43,50"
          fill={isOpening ? 'rgba(0, 255, 156, 0.22)' : 'rgba(0, 229, 255, 0.16)'}
          stroke={isOpening ? '#00FF9C' : '#00E5FF'}
          strokeWidth="2"
        />

        <circle cx="60" cy="60" r="5.5" fill={isOpening ? '#00FF9C' : '#00E5FF'} />
      </motion.svg>
    </div>
  );
}

/**
 * Full-screen two-door launch gate:
 * Doors smoothly slide toward the left/right edges with Web Audio SFX
 * and fade out cleanly to reveal the main Overview page.
 */
export function SecurityGate({
  holdDurationMs = 2400,
  openDurationMs = 1550,
  onComplete,
}: SecurityGateProps) {
  const [isOpening, setIsOpening] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const soundRef = useRef<VaultSoundController | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    const audio = new Audio('/audio/vault-door-open.wav');
    audio.preload = 'auto';
    audio.volume = 0.85;
    audioRef.current = audio;

    // Silently unlock audio element on any early user interaction without playing on click
    const unlockAudio = () => {
      if (audioUnlockedRef.current || !audioRef.current) return;
      audioUnlockedRef.current = true;
      const el = audioRef.current;
      const prevMuted = el.muted;
      el.muted = true;
      void el
        .play()
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = prevMuted;
        })
        .catch(() => {
          el.muted = prevMuted;
          audioUnlockedRef.current = false;
        });
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  const triggerOpen = useCallback(() => {
    setIsOpening((prev) => (prev ? prev : true));
  }, []);

  // Play door audio right when the door opening animation begins
  useEffect(() => {
    if (!isOpening || muted) return;
    const audio = audioRef.current;
    if (audio) {
      audio.muted = false;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        soundRef.current = playVaultDoorOpenSound(muted);
      });
    } else {
      soundRef.current = playVaultDoorOpenSound(muted);
    }
  }, [isOpening, muted]);

  useEffect(() => {
    if (isOpening) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpening, triggerOpen]);

  useEffect(() => {
    if (!isOpening) return;
    const doneTimer = window.setTimeout(() => {
      finish();
    }, openDurationMs + 150);
    return () => window.clearTimeout(doneTimer);
  }, [isOpening, openDurationMs, finish]);

  useEffect(() => {
    return () => {
      soundRef.current?.stop();
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: isOpening ? [1, 1, 0] : 1 }}
      transition={{
        duration: openDurationMs / 1000,
        times: [0, 0.72, 1],
        ease: 'easeOut',
      }}
      onClick={() => {
        if (!isOpening) triggerOpen();
      }}
      className={`fixed inset-0 z-[9999] flex overflow-hidden select-none ${
        isOpening ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer'
      }`}
      aria-label="PROMPTSHIELD Security Gate"
      role="dialog"
      aria-modal="true"
    >
      {/* Left Door Sliding Smoothly to Left Edge */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '-100%' : '0%' }}
        transition={{ duration: openDurationMs / 1000, ease: [0.42, 0, 0.18, 1] }}
        onAnimationComplete={() => {
          if (isOpening) finish();
        }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 bg-[#050914] shadow-[16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="left" isOpening={isOpening} />

        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs">
          <div className="flex items-center gap-3 text-[#00E5FF] tracking-widest uppercase">
            <span className="inline-block w-2 h-2 rounded-full bg-[#00FF9C] animate-pulse shadow-[0_0_8px_#00FF9C]" />
            <span>SEC-GATE // SECTOR L-01</span>
            <TelemetryBars active={isOpening} />
          </div>

          <div className="hidden md:flex flex-col gap-1.5 items-start opacity-80">
            <span className="px-2 py-0.5 rounded bg-[#0B1220]/90 border border-[#00E5FF]/30 text-[10px] tracking-[0.2em] text-[#00E5FF] uppercase">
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

      {/* Right Door Sliding Smoothly to Right Edge */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '100%' : '0%' }}
        transition={{ duration: openDurationMs / 1000, ease: [0.42, 0, 0.18, 1] }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 bg-[#050914] shadow-[-16px_0_48px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <DoorGraphics side="right" isOpening={isOpening} />

        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 text-slate-300 font-mono text-xs items-end text-right">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMuted((m) => !m);
              }}
              aria-label={muted ? 'Unmute vault audio' : 'Mute vault audio'}
              className="p-2 rounded border border-[#1d2c46] bg-[#0B1220]/90 text-slate-300 hover:text-white hover:border-[#00E5FF] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => triggerOpen()}
              className="px-3.5 py-1.5 rounded border border-[#00E5FF]/40 bg-[#0B1220]/90 text-slate-200 hover:text-white hover:border-[#00E5FF] hover:shadow-[0_0_16px_rgba(0,229,255,0.35)] transition-all text-[11px] tracking-widest uppercase cursor-pointer"
            >
              Skip Gate &rarr;
            </button>
          </div>

          <div className="hidden md:flex flex-col gap-1.5 items-end opacity-80">
            <span className="px-2 py-0.5 rounded bg-[#0B1220]/90 border border-[#00E5FF]/30 text-[10px] tracking-[0.2em] text-[#00E5FF] uppercase">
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

      {/* Center Hexagonal Lock & Interactive Audio Unlock Console */}
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: isOpening ? 0 : 1,
          scale: isOpening ? 0.88 : 1,
        }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4"
      >
        <div className="pointer-events-auto w-full max-w-md bg-[#0B1220]/95 border border-[#00E5FF]/45 rounded-2xl p-6 sm:p-8 shadow-[0_0_65px_rgba(37,99,235,0.45)] backdrop-blur-md text-center">
          <div className="mb-3">
            <HexagonalCenterLock holdDurationMs={holdDurationMs} isOpening={isOpening} />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#2563EB]/20 border border-[#00E5FF]/35 text-[#00E5FF] font-mono text-[10px] tracking-[0.22em] uppercase mb-3">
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

          <button
            type="button"
            onClick={() => triggerOpen()}
            className="mt-4 inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1d4ed8] text-white text-xs font-mono font-semibold uppercase tracking-wider border border-[#00E5FF]/40 shadow-[0_0_20px_rgba(37,99,235,0.5)] transition-all cursor-pointer"
          >
            <LockOpen className="w-3.5 h-3.5" />
            <span>Unlock &amp; Enter</span>
          </button>

          {/* Initialization progress bar */}
          <div className="mt-4 w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden border border-slate-700/70">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: holdDurationMs / 1000, ease: 'linear' }}
              className={`h-full transition-colors duration-300 ${
                isOpening
                  ? 'bg-gradient-to-r from-[#00FF9C] to-[#00E5FF]'
                  : 'bg-gradient-to-r from-[#2563EB] via-[#00E5FF] to-[#00FF9C]'
              }`}
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
