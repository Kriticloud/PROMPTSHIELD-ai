import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LockOpen, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { playVaultDoorOpenSound, type VaultSoundController } from '../utils/vaultAudio';

interface VaultLaunchGateProps {
  open: boolean;
  onEntered: () => void;
}

type DoorPhase = 'closed' | 'unlocking' | 'opening' | 'fading';

export function VaultLaunchGate({ open, onEntered }: VaultLaunchGateProps) {
  const [phase, setPhase] = useState<DoorPhase>('closed');
  const [muted, setMuted] = useState(false);
  const soundRef = useRef<VaultSoundController | null>(null);
  const timersRef = useRef<number[]>([]);
  const enterBtnRef = useRef<HTMLButtonElement>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (open) {
      setPhase('closed');
      const focusTimer = window.setTimeout(() => {
        enterBtnRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(focusTimer);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    return () => {
      clearTimers();
      soundRef.current?.stop();
    };
  }, [clearTimers]);

  const triggerOpen = useCallback(
    (skipAnimation = false) => {
      if (phase !== 'closed') return;
      clearTimers();

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (skipAnimation || prefersReduced) {
        if (!skipAnimation) {
          soundRef.current = playVaultDoorOpenSound(muted);
        }
        setPhase('fading');
        const doneId = window.setTimeout(() => {
          onEntered();
        }, 260);
        timersRef.current.push(doneId);
        return;
      }

      // User click/keypress unlocks Web Audio immediately with bolt-release + inward swing audio
      soundRef.current = playVaultDoorOpenSound(muted);
      setPhase('unlocking');

      const t1 = window.setTimeout(() => {
        setPhase('opening');
      }, 380);

      const t2 = window.setTimeout(() => {
        setPhase('fading');
      }, 2050);

      const t3 = window.setTimeout(() => {
        onEntered();
      }, 2380);

      timersRef.current.push(t1, t2, t3);
    },
    [clearTimers, muted, onEntered, phase],
  );

  useEffect(() => {
    if (!open || phase !== 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag === 'BUTTON' && document.activeElement !== enterBtnRef.current) {
          return;
        }
        e.preventDefault();
        triggerOpen(false);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        triggerOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, phase, triggerOpen]);

  if (!open) return null;

  const isUnlockingOrBeyond = phase !== 'closed';
  const isSwingingInward = phase === 'opening' || phase === 'fading';
  const isFading = phase === 'fading';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PROMPTSHIELD Security Vault Entrance"
      data-testid="vault-launch-gate"
      data-phase={phase}
      className={`fixed inset-0 z-50 overflow-hidden select-none transition-opacity duration-300 ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        perspective: '1320px',
        perspectiveOrigin: '50% 50%',
      }}
    >
      {/* Interior depth vignette behind the doors — dissipates as both panels swing inward */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: phase === 'closed' ? 1 : phase === 'unlocking' ? 0.94 : phase === 'opening' ? 0.2 : 0,
          background:
            'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.26) 0%, rgba(11, 25, 44, 0.72) 48%, rgba(4, 10, 22, 0.94) 100%)',
        }}
      />

      {/* Volumetric light beam widening down the center seam as both panels swing inside */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 transition-all ease-out"
        style={{
          width: isSwingingInward ? '68vw' : isUnlockingOrBeyond ? '12px' : '0px',
          opacity: phase === 'unlocking' ? 0.95 : phase === 'opening' ? 0.28 : 0,
          transitionDuration: phase === 'opening' ? '1300ms' : '300ms',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.28) 26%, rgba(224,242,254,0.68) 50%, rgba(56,189,248,0.28) 74%, transparent 100%)',
          filter: 'blur(18px)',
        }}
      />

      {/* Monumental Outer Architectural Steel Archway Frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 border-[8px] sm:border-[14px] border-[#050c19] shadow-[inset_0_0_70px_rgba(0,0,0,0.92)] transition-opacity duration-500 ${
          isFading ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* 3D Double Door Stage (Both leaves hinge on outer edges and swing deep INWARD into -Z depth) */}
      <div className="relative w-full h-full flex" style={{ transformStyle: 'preserve-3d' }}>
        {/* ==================== LEFT VAULT DOOR PANEL ==================== */}
        <div
          data-testid="vault-door-left"
          className="relative w-1/2 h-full border-r border-[#1e3a5f]"
          style={{
            transformOrigin: 'left center',
            transformStyle: 'preserve-3d',
            transform: isSwingingInward
              ? 'rotateY(86deg) translateZ(-90px)'
              : 'rotateY(0deg) translateZ(0px)',
            transition: 'transform 1620ms cubic-bezier(0.2, 0.85, 0.28, 1)',
            background:
              'linear-gradient(108deg, #050c19 0%, #0b192c 42%, #112542 84%, #18345c 100%)',
            boxShadow: isSwingingInward
              ? 'inset -36px 0 70px rgba(0,0,0,0.88), 28px 0 64px rgba(3, 8, 18, 0.92)'
              : 'inset -18px 0 40px rgba(0,0,0,0.65)',
          }}
        >
          {/* Brushed Metal Armor Ribbing */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(180deg, rgba(148,163,184,0.08) 0px, rgba(148,163,184,0.08) 1px, transparent 1px, transparent 48px), repeating-linear-gradient(90deg, rgba(56,189,248,0.05) 0px, rgba(56,189,248,0.05) 1px, transparent 1px, transparent 84px)',
            }}
          />

          {/* Recessed Coffered Vault Framing */}
          <div
            aria-hidden="true"
            className="absolute inset-y-8 left-6 right-5 sm:inset-y-14 sm:left-12 sm:right-8 border border-[#1e3a5f]/85 rounded-sm shadow-[inset_0_2px_28px_rgba(0,0,0,0.7)] pointer-events-none"
          >
            <div className="absolute inset-y-6 inset-x-4 sm:inset-y-10 sm:inset-x-8 border-t border-b border-[#2563eb]/20" />
            <div className="absolute -left-3 top-14 w-3 h-16 rounded-r bg-slate-700/80 border border-slate-500/40" />
            <div className="absolute -left-3 bottom-14 w-3 h-16 rounded-r bg-slate-700/80 border border-slate-500/40" />
          </div>

          {/* Heavy Horizontal Steel Cross-Beams */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[18%] h-3.5 bg-gradient-to-b from-[#1e3a5f]/70 to-[#060f1f]/95 border-y border-[#3b82f6]/25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[18%] h-3.5 bg-gradient-to-b from-[#1e3a5f]/70 to-[#060f1f]/95 border-y border-[#3b82f6]/25"
          />

          {/* Retracting Hydraulic Steel Deadbolts */}
          {[true, false].map((isTop) => (
            <div
              key={isTop ? 'top' : 'bottom'}
              aria-hidden="true"
              className={`absolute ${
                isTop ? 'top-[20.5%]' : 'bottom-[20.5%]'
              } right-0 h-5 w-14 sm:w-28 flex items-center justify-end pointer-events-none`}
            >
              <div
                className="h-3.5 w-11 sm:w-16 rounded-l-sm bg-gradient-to-r from-slate-600 via-slate-200 to-slate-500 border border-white/40 shadow-md transition-transform duration-300 ease-out"
                style={{
                  transform: isUnlockingOrBeyond ? 'translateX(-48px)' : 'translateX(4px)',
                }}
              />
            </div>
          ))}

          {/* Glowing Inner Seam Edge */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-[3px] transition-all duration-300"
            style={{
              background: isUnlockingOrBeyond
                ? 'linear-gradient(180deg, transparent 4%, #38bdf8 30%, #ffffff 50%, #38bdf8 70%, transparent 96%)'
                : 'linear-gradient(180deg, transparent 8%, #2563eb 50%, transparent 92%)',
              boxShadow: isUnlockingOrBeyond ? '0 0 26px #38bdf8' : '0 0 10px rgba(37,99,235,0.65)',
            }}
          />

          {/* 3D Slab Thickness visible as Left Panel swings inside */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-12 bg-gradient-to-r from-[#1e3a5f] to-[#081224] border-y border-r border-sky-400/35"
            style={{
              transformOrigin: 'right center',
              transform: 'rotateY(-90deg)',
            }}
          />

          {/* LEFT HALF OF SPLIT CIRCULAR VAULT SEAL */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 w-[170px] h-[340px] sm:w-[240px] sm:h-[480px] overflow-hidden"
          >
            <div className="relative w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full border-[6px] sm:border-[8px] border-[#1e3a5f] bg-gradient-to-br from-[#0e223f] via-[#081529] to-[#050c19] shadow-[inset_0_0_48px_rgba(37,99,235,0.3)] flex items-center justify-center">
              <div
                className={`w-[274px] h-[274px] sm:w-[392px] sm:h-[392px] rounded-full border-2 border-dashed transition-colors duration-300 flex items-center justify-center ${
                  isUnlockingOrBeyond ? 'border-sky-400' : 'border-blue-500/45'
                }`}
              >
                <div className="w-[214px] h-[214px] sm:w-[304px] sm:h-[304px] rounded-full border border-sky-400/35 bg-[#061022]/95" />
              </div>
            </div>
          </div>
        </div>

        {/* ==================== RIGHT VAULT DOOR PANEL ==================== */}
        <div
          data-testid="vault-door-right"
          className="relative w-1/2 h-full border-l border-[#1e3a5f]"
          style={{
            transformOrigin: 'right center',
            transformStyle: 'preserve-3d',
            transform: isSwingingInward
              ? 'rotateY(-86deg) translateZ(-90px)'
              : 'rotateY(0deg) translateZ(0px)',
            transition: 'transform 1620ms cubic-bezier(0.2, 0.85, 0.28, 1)',
            background:
              'linear-gradient(-108deg, #050c19 0%, #0b192c 42%, #112542 84%, #18345c 100%)',
            boxShadow: isSwingingInward
              ? 'inset 36px 0 70px rgba(0,0,0,0.88), -28px 0 64px rgba(3, 8, 18, 0.92)'
              : 'inset 18px 0 40px rgba(0,0,0,0.65)',
          }}
        >
          {/* Brushed Metal Armor Ribbing */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(180deg, rgba(148,163,184,0.08) 0px, rgba(148,163,184,0.08) 1px, transparent 1px, transparent 48px), repeating-linear-gradient(90deg, rgba(56,189,248,0.05) 0px, rgba(56,189,248,0.05) 1px, transparent 1px, transparent 84px)',
            }}
          />

          {/* Recessed Coffered Vault Framing */}
          <div
            aria-hidden="true"
            className="absolute inset-y-8 right-6 left-5 sm:inset-y-14 sm:right-12 sm:left-8 border border-[#1e3a5f]/85 rounded-sm shadow-[inset_0_2px_28px_rgba(0,0,0,0.7)] pointer-events-none"
          >
            <div className="absolute inset-y-6 inset-x-4 sm:inset-y-10 sm:inset-x-8 border-t border-b border-[#2563eb]/20" />
            <div className="absolute -right-3 top-14 w-3 h-16 rounded-l bg-slate-700/80 border border-slate-500/40" />
            <div className="absolute -right-3 bottom-14 w-3 h-16 rounded-l bg-slate-700/80 border border-slate-500/40" />
          </div>

          {/* Heavy Horizontal Steel Cross-Beams */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[18%] h-3.5 bg-gradient-to-b from-[#1e3a5f]/70 to-[#060f1f]/95 border-y border-[#3b82f6]/25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[18%] h-3.5 bg-gradient-to-b from-[#1e3a5f]/70 to-[#060f1f]/95 border-y border-[#3b82f6]/25"
          />

          {/* Retracting Hydraulic Steel Deadbolts */}
          {[true, false].map((isTop) => (
            <div
              key={isTop ? 'top' : 'bottom'}
              aria-hidden="true"
              className={`absolute ${
                isTop ? 'top-[20.5%]' : 'bottom-[20.5%]'
              } left-0 h-5 w-14 sm:w-28 flex items-center justify-start pointer-events-none`}
            >
              <div
                className="h-3.5 w-11 sm:w-16 rounded-r-sm bg-gradient-to-l from-slate-600 via-slate-200 to-slate-500 border border-white/40 shadow-md transition-transform duration-300 ease-out"
                style={{
                  transform: isUnlockingOrBeyond ? 'translateX(48px)' : 'translateX(-4px)',
                }}
              />
            </div>
          ))}

          {/* Glowing Inner Seam Edge */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-[3px] transition-all duration-300"
            style={{
              background: isUnlockingOrBeyond
                ? 'linear-gradient(180deg, transparent 4%, #38bdf8 30%, #ffffff 50%, #38bdf8 70%, transparent 96%)'
                : 'linear-gradient(180deg, transparent 8%, #2563eb 50%, transparent 92%)',
              boxShadow: isUnlockingOrBeyond ? '0 0 26px #38bdf8' : '0 0 10px rgba(37,99,235,0.65)',
            }}
          />

          {/* 3D Slab Thickness visible as Right Panel swings inside */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-12 bg-gradient-to-l from-[#1e3a5f] to-[#081224] border-y border-l border-sky-400/35"
            style={{
              transformOrigin: 'left center',
              transform: 'rotateY(90deg)',
            }}
          />

          {/* RIGHT HALF OF SPLIT CIRCULAR VAULT SEAL */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 w-[170px] h-[340px] sm:w-[240px] sm:h-[480px] overflow-hidden"
          >
            <div className="relative -translate-x-[170px] sm:-translate-x-[240px] w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full border-[6px] sm:border-[8px] border-[#1e3a5f] bg-gradient-to-bl from-[#0e223f] via-[#081529] to-[#050c19] shadow-[inset_0_0_48px_rgba(37,99,235,0.3)] flex items-center justify-center">
              <div
                className={`w-[274px] h-[274px] sm:w-[392px] sm:h-[392px] rounded-full border-2 border-dashed transition-colors duration-300 flex items-center justify-center ${
                  isUnlockingOrBeyond ? 'border-sky-400' : 'border-blue-500/45'
                }`}
              >
                <div className="w-[214px] h-[214px] sm:w-[304px] sm:h-[304px] rounded-full border border-sky-400/35 bg-[#061022]/95" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== CENTERED GATEWAY ESCUTCHEON & ENTER ACTION ==================== */}
      <div
        className={`absolute inset-0 z-20 flex flex-col items-center justify-between py-10 sm:py-14 px-5 transition-all duration-300 ${
          isUnlockingOrBeyond ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        {/* Top Vault Arch Header */}
        <div className="text-center space-y-1.5">
          <div className="text-xs sm:text-sm font-semibold tracking-[0.22em] text-sky-300">
            PROMPTSHIELD
          </div>
          <p className="text-xs text-slate-400">
            Enterprise LLM Firewall &amp; Threat Intelligence Gateway
          </p>
        </div>

        {/* Center Lock Plate CTA — Crisp, unobstructed typography over dark vault plate */}
        <div className="flex flex-col items-center text-center max-w-lg my-auto px-6 py-7 sm:px-8 sm:py-8 rounded-2xl bg-[#071225]/90 border border-[#1e3a5f] shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
          <div className="w-12 h-12 rounded-xl bg-[#0b1f3d] border border-sky-400/40 flex items-center justify-center mb-4 shadow-[0_0_24px_rgba(37,99,235,0.4)]">
            <ShieldCheck className="w-6 h-6 text-sky-400" />
          </div>

          <h1
            className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Secure Every Prompt. Protect Every AI.
          </h1>
          <p className="mt-3 text-sm text-slate-300 max-w-md leading-relaxed">
            Pre-inference adversarial detection, risk scoring, and policy enforcement before any
            prompt reaches your models.
          </p>

          <button
            ref={enterBtnRef}
            type="button"
            onClick={() => triggerOpen(false)}
            className="mt-6 inline-flex items-center gap-3 px-7 py-3.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-[0.99] text-white font-semibold text-sm sm:text-base shadow-[0_0_32px_rgba(37,99,235,0.55)] border border-sky-400/50 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <LockOpen className="w-5 h-5" />
            <span>Open Vault &amp; Enter</span>
          </button>

          <span className="mt-3 text-xs text-slate-400">
            Press Enter or click to unbolt both security doors
          </span>
        </div>

        {/* Quiet Bottom Audio & Skip Controls */}
        <div className="flex items-center gap-4 text-xs text-slate-300">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-pressed={muted}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0b192c]/95 border border-slate-700/80 hover:border-slate-500 text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {muted ? (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                <span>Sound Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-sky-400" />
                <span>Door Sound On</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => triggerOpen(true)}
            className="px-3.5 py-2 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Skip Intro
          </button>
        </div>
      </div>
    </div>
  );
}
