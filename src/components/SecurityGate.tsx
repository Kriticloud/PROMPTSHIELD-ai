import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { LockOpen, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { playVaultDoorOpenSound, type VaultSoundController } from '../utils/vaultAudio';

interface SecurityGateProps {
  /** Delay (ms) for lock engagement telemetry bar. */
  holdDurationMs?: number;
  /** Duration (ms) for the heavy vault door slide + reveal. */
  openDurationMs?: number;
  onComplete: () => void;
}

const BOLT_POSITIONS = ['18%', '36%', '64%', '82%'];
const HINGE_POSITIONS = ['14%', '50%', '86%'];
const SPOKE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function MachinedRivet({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-3 h-3 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.75),inset_0_1px_1px_rgba(255,255,255,0.8)] border border-slate-600/70 ${className}`}
      style={{
        background:
          'radial-gradient(circle at 32% 30%, #f8fafc 0%, #cbd5e1 38%, #64748b 78%, #334155 100%)',
      }}
    />
  );
}

function VaultDoorSurface({ side, isOpening }: { side: 'left' | 'right'; isOpening: boolean }) {
  const isLeft = side === 'left';

  return (
    <>
      {/* Brushed titanium / stainless silver base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: isLeft
            ? 'linear-gradient(125deg, #64748b 0%, #94a3b8 16%, #cbd5e1 34%, #e2e8f0 48%, #94a3b8 68%, #64748b 88%, #475569 100%)'
            : 'linear-gradient(235deg, #64748b 0%, #94a3b8 16%, #cbd5e1 34%, #e2e8f0 48%, #94a3b8 68%, #64748b 88%, #475569 100%)',
        }}
      />

      {/* Fine horizontal brushed-metal micro-grain */}
      <div
        className="absolute inset-0 opacity-45 pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, rgba(15,23,42,0.05) 1px, rgba(15,23,42,0.05) 2px)',
        }}
      />

      {/* Diagonal specular sheen */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background: isLeft
            ? 'linear-gradient(155deg, rgba(255,255,255,0.45) 0%, transparent 42%, rgba(15,23,42,0.22) 100%)'
            : 'linear-gradient(205deg, rgba(255,255,255,0.45) 0%, transparent 42%, rgba(15,23,42,0.22) 100%)',
        }}
      />

      {/* Heavy Recessed Steel Armor Plates */}
      <div
        className={`absolute inset-y-8 ${
          isLeft ? 'left-6 right-10' : 'left-10 right-6'
        } rounded-xl border border-white/55 shadow-[inset_0_2px_8px_rgba(15,23,42,0.35),0_2px_6px_rgba(255,255,255,0.35)] pointer-events-none`}
        style={{
          background:
            'linear-gradient(180deg, rgba(226,232,240,0.32) 0%, rgba(148,163,184,0.18) 50%, rgba(71,85,105,0.28) 100%)',
        }}
      >
        {/* Inner beveled armor bulkhead */}
        <div className="absolute inset-4 rounded-lg border border-slate-500/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),inset_0_-2px_6px_rgba(15,23,42,0.25)]" />

        {/* Corner & Mid-edge Machined Rivets */}
        <MachinedRivet className="absolute top-3 left-3" />
        <MachinedRivet className="absolute top-3 right-3" />
        <MachinedRivet className="absolute bottom-3 left-3" />
        <MachinedRivet className="absolute bottom-3 right-3" />
        <MachinedRivet className="hidden sm:inline-block absolute top-1/2 -translate-y-1/2 left-3" />
        <MachinedRivet className="hidden sm:inline-block absolute top-1/2 -translate-y-1/2 right-3" />
      </div>

      {/* Industrial Barrel Hinges on outer edge */}
      {HINGE_POSITIONS.map((topPos) => (
        <div
          key={topPos}
          style={{
            top: topPos,
            background:
              'linear-gradient(90deg, #334155 0%, #cbd5e1 35%, #f8fafc 52%, #64748b 80%, #1e293b 100%)',
          }}
          className={`hidden sm:block absolute -translate-y-1/2 w-5 h-20 rounded-sm border border-slate-700/80 shadow-[2px_4px_10px_rgba(15,23,42,0.55)] z-[4] ${
            isLeft ? 'left-0 rounded-l-none' : 'right-0 rounded-r-none'
          }`}
        />
      ))}

      {/* Retractable Chrome Locking Bolts along the Center Seam */}
      {BOLT_POSITIONS.map((topPos) => (
        <div
          key={topPos}
          style={{ top: topPos }}
          className={`absolute -translate-y-1/2 flex items-center z-[5] ${
            isLeft ? 'right-0 flex-row-reverse' : 'left-0 flex-row'
          }`}
        >
          {/* Steel Bolt Housing Collar */}
          <div
            className="w-4 h-11 bg-slate-700 border border-slate-900/80 shadow-inner"
            style={{
              background:
                'linear-gradient(180deg, #1e293b 0%, #64748b 45%, #334155 100%)',
            }}
          />
          {/* Cylindrical Chrome Deadbolt */}
          <motion.div
            initial={{ x: 0 }}
            animate={{
              x: isOpening ? (isLeft ? -36 : 36) : 0,
            }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className={`w-9 h-7 border border-slate-700/80 shadow-[0_3px_6px_rgba(15,23,42,0.55)] ${
              isLeft ? '-mr-2 rounded-r-sm' : '-ml-2 rounded-l-sm'
            }`}
            style={{
              background:
                'linear-gradient(180deg, #64748b 0%, #f8fafc 28%, #e2e8f0 50%, #94a3b8 78%, #334155 100%)',
            }}
          />
        </div>
      ))}

      {/* Machined Tongue-and-Groove Center Seam Edge */}
      <div
        className={`absolute inset-y-0 w-3.5 z-[6] ${isLeft ? 'right-0' : 'left-0'}`}
        style={{
          background: isLeft
            ? 'linear-gradient(90deg, rgba(71,85,105,0.2) 0%, #94a3b8 45%, #475569 85%, #0f172a 100%)'
            : 'linear-gradient(270deg, rgba(71,85,105,0.2) 0%, #94a3b8 45%, #475569 85%, #0f172a 100%)',
        }}
      />

      {/* Recessed Status Light Strip next to seam */}
      <div
        className={`absolute inset-y-12 w-1 rounded-full z-[6] transition-all duration-300 ${
          isLeft ? 'right-4' : 'left-4'
        } ${
          isOpening
            ? 'bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.9)]'
            : 'bg-sky-500/80 shadow-[0_0_10px_rgba(14,165,233,0.65)]'
        }`}
      />
    </>
  );
}

function VaultHandwheelLock({ isOpening }: { isOpening: boolean }) {
  return (
    <div className="relative mx-auto w-32 h-32 flex items-center justify-center">
      {/* Outer Recessed Steel Housing Ring */}
      <div
        className="absolute inset-0 rounded-full border-2 border-slate-600 shadow-[0_12px_28px_rgba(15,23,42,0.65),inset_0_2px_6px_rgba(15,23,42,0.75)]"
        style={{
          background:
            'radial-gradient(circle at 35% 30%, #475569 0%, #1e293b 65%, #0f172a 100%)',
        }}
      />

      {/* Status Indicator Ring */}
      <div
        className={`absolute inset-2 rounded-full border-2 transition-colors duration-300 ${
          isOpening
            ? 'border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.75)]'
            : 'border-sky-400/75 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
        }`}
      />

      {/* Rotating 8-Spoke Brushed-Chrome Vault Wheel */}
      <motion.div
        className="relative w-24 h-24 rounded-full flex items-center justify-center"
        initial={{ rotate: 0 }}
        animate={{ rotate: isOpening ? 225 : 0 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Outer Chrome Rim */}
        <div
          className="absolute inset-0 rounded-full border border-slate-500 shadow-[0_4px_12px_rgba(0,0,0,0.6),inset_0_2px_3px_rgba(255,255,255,0.85)]"
          style={{
            background:
              'conic-gradient(from 45deg, #94a3b8, #f8fafc, #64748b, #e2e8f0, #475569, #cbd5e1, #94a3b8)',
          }}
        />
        {/* Cutout Dark Interior */}
        <div className="absolute inset-3 rounded-full bg-slate-900 shadow-[inset_0_3px_8px_rgba(0,0,0,0.85)]" />

        {/* 8 Cylindrical Steel Spokes */}
        {SPOKE_ANGLES.map((deg) => (
          <div
            key={deg}
            style={{
              transform: `rotate(${deg}deg)`,
              background:
                'linear-gradient(90deg, #475569 0%, #f1f5f9 50%, #334155 100%)',
            }}
            className="absolute w-2 h-20 rounded-full shadow-sm"
          />
        ))}

        {/* Central Brushed-Silver Cap Hub */}
        <div
          className="relative z-10 w-10 h-10 rounded-full border border-slate-400 shadow-[0_2px_8px_rgba(0,0,0,0.65),inset_0_1px_2px_rgba(255,255,255,0.9)] flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at 35% 30%, #f8fafc 0%, #cbd5e1 45%, #64748b 100%)',
          }}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full transition-colors duration-300 ${
              isOpening
                ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]'
                : 'bg-sky-500 shadow-[0_0_8px_#0ea5e9]'
            }`}
          />
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Full-screen realistic brushed-silver bank vault security gate:
 * Spinning chrome handwheel + retracting steel deadbolts + heavy sliding armor doors
 * with Web Audio SFX.
 */
export function SecurityGate({
  holdDurationMs = 2400,
  openDurationMs = 3200,
  onComplete,
}: SecurityGateProps) {
  const [isOpening, setIsOpening] = useState(false);
  const [muted, setMuted] = useState(false);
  const soundRef = useRef<VaultSoundController | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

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

  useEffect(() => {
    if (!isOpening || muted) return;
    soundRef.current = playVaultDoorOpenSound(muted);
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
    }, openDurationMs + 450);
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
        delay: isOpening ? 0.35 : 0,
        times: [0, 0.78, 1],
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
      {/* Left Brushed-Silver Vault Door */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '-100%' : '0%' }}
        transition={{
          duration: openDurationMs / 1000,
          delay: isOpening ? 0.35 : 0,
          ease: [0.38, 0, 0.16, 1],
        }}
        onAnimationComplete={() => {
          if (isOpening) finish();
        }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 shadow-[16px_0_48px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        <VaultDoorSurface side="left" isOpening={isOpening} />

        <div className="relative z-10 h-full flex flex-col justify-between p-8 sm:p-14 text-slate-900 text-xs">
          <div className="inline-flex items-center gap-2.5 self-start px-3.5 py-1.5 rounded-md bg-slate-900/90 text-slate-100 border border-slate-500/70 shadow-md font-mono font-semibold tracking-widest uppercase text-[11px]">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                isOpening ? 'bg-emerald-400' : 'bg-sky-400 animate-pulse'
              }`}
            />
            <span>VAULT SECTOR // L-01</span>
          </div>

          <div className="hidden md:flex flex-col gap-1 items-start px-4 py-3 rounded-lg bg-white/85 border border-slate-400/80 backdrop-blur-sm shadow-md">
            <span className="text-[11px] font-bold tracking-[0.16em] text-slate-900 uppercase">
              Titanium Perimeter Bulkhead
            </span>
            <span className="font-mono text-[11px] font-medium text-slate-700">
              PROMPT INJECTION &bull; JAILBREAK &bull; PII GUARD
            </span>
          </div>

          <div className="inline-flex self-start px-3 py-1 rounded bg-white/70 border border-white/70 shadow-sm font-mono text-[11px] font-bold tracking-[0.2em] text-slate-900 uppercase">
            PROMPTSHIELD &bull; GRADE-A VAULT
          </div>
        </div>
      </motion.div>

      {/* Right Brushed-Silver Vault Door */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isOpening ? '100%' : '0%' }}
        transition={{
          duration: openDurationMs / 1000,
          delay: isOpening ? 0.35 : 0,
          ease: [0.38, 0, 0.16, 1],
        }}
        style={{ willChange: 'transform' }}
        className="relative h-full w-1/2 shadow-[-16px_0_48px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        <VaultDoorSurface side="right" isOpening={isOpening} />

        <div className="relative z-10 h-full flex flex-col justify-between p-8 sm:p-14 text-slate-900 text-xs items-end text-right">
          <div className="flex items-center gap-2 pointer-events-auto font-mono">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMuted((m) => !m);
              }}
              aria-label={muted ? 'Unmute vault audio' : 'Mute vault audio'}
              className="p-2 rounded-md bg-slate-900/90 border border-slate-500/70 text-slate-100 hover:text-white hover:border-slate-300 shadow-md transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerOpen();
              }}
              className="px-3.5 py-1.5 rounded-md bg-slate-900/90 border border-slate-500/70 text-slate-100 hover:bg-slate-800 shadow-md transition-all text-[11px] font-semibold tracking-widest uppercase cursor-pointer"
            >
              Skip Gate &rarr;
            </button>
          </div>

          <div className="hidden md:flex flex-col gap-1 items-end px-4 py-3 rounded-lg bg-white/85 border border-slate-400/80 backdrop-blur-sm shadow-md">
            <span className="text-[11px] font-bold tracking-[0.16em] text-slate-900 uppercase">
              Zero-Trust Gateway
            </span>
            <span className="font-mono text-[11px] font-medium text-slate-700">
              REAL-TIME PAYLOAD VERIFICATION
            </span>
          </div>

          <div className="inline-flex self-end px-3 py-1 rounded bg-white/70 border border-white/70 shadow-sm font-mono text-[11px] font-bold tracking-[0.2em] text-slate-900 uppercase">
            VAULT SECTOR // R-02
          </div>
        </div>
      </motion.div>

      {/* Center Brushed-Chrome Vault Wheel & Control Plaque */}
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: isOpening ? 0 : 1,
          scale: isOpening ? 0.92 : 1,
        }}
        transition={{ duration: 0.35, delay: isOpening ? 0.32 : 0, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4"
      >
        <div
          className="pointer-events-auto w-full max-w-md rounded-2xl p-6 sm:p-8 text-center border border-slate-400/70 shadow-[0_24px_64px_rgba(15,23,42,0.75),inset_0_1px_1px_rgba(255,255,255,0.28)] backdrop-blur-md"
          style={{
            background:
              'linear-gradient(160deg, rgba(15,23,42,0.92) 0%, rgba(30,41,59,0.94) 55%, rgba(15,23,42,0.96) 100%)',
          }}
        >
          <div className="mb-4">
            <VaultHandwheelLock isOpening={isOpening} />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-800/90 border border-slate-500/60 text-slate-200 font-mono text-[10px] tracking-[0.22em] uppercase mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>PROMPTSHIELD TITANIUM VAULT</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white uppercase">
            Securing Your Requests
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-200 font-medium">
            {isOpening
              ? 'Disengaging locking bolts — opening vault...'
              : 'Click vault wheel or press Enter to unlatch'}
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerOpen();
            }}
            className="mt-5 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-slate-900 text-xs font-mono font-bold uppercase tracking-wider border border-white/70 shadow-[0_4px_18px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.9)] transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            style={{
              background:
                'linear-gradient(180deg, #f8fafc 0%, #cbd5e1 52%, #94a3b8 100%)',
            }}
          >
            <LockOpen className="w-3.5 h-3.5 text-slate-900" />
            <span>Unlock &amp; Enter</span>
          </button>

          {/* Steel-trimmed progress bar */}
          <div className="mt-5 w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden border border-slate-600/70">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: holdDurationMs / 1000, ease: 'linear' }}
              className={`h-full transition-colors duration-300 ${
                isOpening
                  ? 'bg-gradient-to-r from-emerald-400 to-sky-400'
                  : 'bg-gradient-to-r from-slate-400 via-slate-100 to-sky-400'
              }`}
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
