import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LockOpen, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { playVaultDoorOpenSound, type VaultSoundController } from '../utils/vaultAudio';

interface VaultLaunchGateProps {
  open: boolean;
  onEntered: () => void;
}

type DoorPhase = 'closed' | 'unlocking' | 'opening' | 'fading';

const VAULT_DOOR_IMG = '/src/assets/images/vault_grand_door_1797523255454.jpg';

// Precise architectural cutout coordinates matching the photorealistic 16:9 vault door elevation
const ARCH_LEFT_PCT = 16.2;
const ARCH_RIGHT_PCT = 83.8;
const ARCH_TOP_PCT = 11.5;
const ARCH_BOTTOM_PCT = 89.5;
const DOORWAY_WIDTH_PCT = ARCH_RIGHT_PCT - ARCH_LEFT_PCT; // 67.6%
const DOORWAY_HEIGHT_PCT = ARCH_BOTTOM_PCT - ARCH_TOP_PCT; // 78.0%
const HALF_DOOR_PCT = DOORWAY_WIDTH_PCT / 2; // 33.8%

export function VaultLaunchGate({ open, onEntered }: VaultLaunchGateProps) {
  const [phase, setPhase] = useState<DoorPhase>('closed');
  const [muted, setMuted] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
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

      // User gesture unlocks Web Audio immediately with medallion click + hydraulic door swing
      soundRef.current = playVaultDoorOpenSound(muted);
      setPhase('unlocking');

      const t1 = window.setTimeout(() => {
        setPhase('opening');
      }, 420);

      const t2 = window.setTimeout(() => {
        setPhase('fading');
      }, 2200);

      const t3 = window.setTimeout(() => {
        onEntered();
      }, 2560);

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

  const imgWidthPct = (100 / HALF_DOOR_PCT) * 100; // 295.858%
  const imgHeightPct = (100 / DOORWAY_HEIGHT_PCT) * 100; // 128.205%
  const imgTopPct = -(ARCH_TOP_PCT / DOORWAY_HEIGHT_PCT) * 100; // -14.744%
  const leftImgOffsetPct = -(ARCH_LEFT_PCT / HALF_DOOR_PCT) * 100; // -47.929%
  const rightImgOffsetPct = -(50 / HALF_DOOR_PCT) * 100; // -147.929%

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PROMPTSHIELD Security Vault Entrance"
      data-testid="vault-launch-gate"
      data-phase={phase}
      className={`fixed inset-0 z-50 overflow-hidden select-none transition-opacity duration-350 ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle dark edge framing behind stage */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[#04070d] transition-opacity duration-500 ${
          isSwingingInward ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* ==================== DESKTOP / TABLET ARCHITECTURAL STAGE (Exact 16:9 Portal with Fixed Stone Frame + Swinging Inner Doors) ==================== */}
      <div className="hidden md:flex absolute inset-0 items-center justify-center overflow-hidden">
        <div
          className="relative shrink-0 overflow-hidden"
          style={{
            width: 'max(100vw, 177.78vh)',
            height: 'max(100vh, 56.25vw)',
            perspective: '1480px',
            perspectiveOrigin: '50% 50%',
          }}
        >
          {/* Fixed Outer Architectural Stone Arch, Overhead Spotlights, Threshold & Geared Hinges (4 clean border strips around doorway cutout) */}
          {!imgFailed && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {/* Top Lintel + Spotlights */}
              <div
                className="absolute inset-x-0 top-0 overflow-hidden"
                style={{ height: `${ARCH_TOP_PCT}%` }}
              >
                <img
                  src={VAULT_DOOR_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="absolute inset-x-0 top-0 w-full h-auto max-w-none"
                  style={{ height: `${(100 / ARCH_TOP_PCT) * 100}%` }}
                />
              </div>

              {/* Bottom Stone Threshold Floor */}
              <div
                className="absolute inset-x-0 bottom-0 overflow-hidden"
                style={{ height: `${100 - ARCH_BOTTOM_PCT}%` }}
              >
                <img
                  src={VAULT_DOOR_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-x-0 bottom-0 w-full max-w-none"
                  style={{ height: `${(100 / (100 - ARCH_BOTTOM_PCT)) * 100}%` }}
                />
              </div>

              {/* Left Stone Pillar & Heavy Geared Hinges */}
              <div
                className="absolute left-0 overflow-hidden"
                style={{
                  top: `${ARCH_TOP_PCT}%`,
                  height: `${DOORWAY_HEIGHT_PCT}%`,
                  width: `${ARCH_LEFT_PCT}%`,
                }}
              >
                <img
                  src={VAULT_DOOR_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute left-0 max-w-none"
                  style={{
                    width: `${(100 / ARCH_LEFT_PCT) * 100}%`,
                    height: `${(100 / DOORWAY_HEIGHT_PCT) * 100}%`,
                    top: `${-(ARCH_TOP_PCT / DOORWAY_HEIGHT_PCT) * 100}%`,
                  }}
                />
              </div>

              {/* Right Stone Pillar & Heavy Geared Hinges */}
              <div
                className="absolute right-0 overflow-hidden"
                style={{
                  top: `${ARCH_TOP_PCT}%`,
                  height: `${DOORWAY_HEIGHT_PCT}%`,
                  width: `${100 - ARCH_RIGHT_PCT}%`,
                }}
              >
                <img
                  src={VAULT_DOOR_IMG}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute right-0 max-w-none"
                  style={{
                    width: `${(100 / (100 - ARCH_RIGHT_PCT)) * 100}%`,
                    height: `${(100 / DOORWAY_HEIGHT_PCT) * 100}%`,
                    top: `${-(ARCH_TOP_PCT / DOORWAY_HEIGHT_PCT) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Volumetric studio spotlight shaft spilling through center seam as both leaves swing inward */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[11.5%] left-1/2 -translate-x-1/2 transition-all ease-out"
            style={{
              width: isSwingingInward ? '56%' : isUnlockingOrBeyond ? '14px' : '0px',
              opacity: phase === 'unlocking' ? 0.95 : phase === 'opening' ? 0.28 : 0,
              transitionDuration: phase === 'opening' ? '1300ms' : '320ms',
              background:
                'linear-gradient(90deg, transparent 0%, rgba(251,191,36,0.22) 22%, rgba(224,242,254,0.72) 50%, rgba(56,189,248,0.24) 78%, transparent 100%)',
              filter: 'blur(18px)',
            }}
          />

          {/* Recessed Doorway Opening Containing the Two Monumental Inward-Swinging Door Leaves */}
          <div
            className="absolute flex"
            style={{
              left: `${ARCH_LEFT_PCT}%`,
              top: `${ARCH_TOP_PCT}%`,
              width: `${DOORWAY_WIDTH_PCT}%`,
              height: `${DOORWAY_HEIGHT_PCT}%`,
              transformStyle: 'preserve-3d',
            }}
          >
            {/* LEFT PHOTOREALISTIC DOOR PANEL (Swings INWARD around left hinge pin) */}
            <div
              data-testid="vault-door-left"
              className="relative w-1/2 h-full"
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: isSwingingInward
                  ? 'rotateY(86deg) translateZ(-95px)'
                  : 'rotateY(0deg) translateZ(0px)',
                transition: 'transform 1780ms cubic-bezier(0.2, 0.85, 0.26, 1)',
                boxShadow: isSwingingInward
                  ? '24px 0 65px rgba(0, 0, 0, 0.92)'
                  : 'inset -6px 0 18px rgba(0, 0, 0, 0.65)',
              }}
            >
              <div className="relative w-full h-full overflow-hidden bg-gradient-to-br from-[#0b192c] via-[#112542] to-[#081224]">
                {!imgFailed && (
                  <img
                    src={VAULT_DOOR_IMG}
                    alt=""
                    referrerPolicy="no-referrer"
                    aria-hidden="true"
                    className="pointer-events-none absolute max-w-none"
                    style={{
                      width: `${imgWidthPct}%`,
                      height: `${imgHeightPct}%`,
                      left: `${leftImgOffsetPct}%`,
                      top: `${imgTopPct}%`,
                    }}
                  />
                )}

                {/* Warm-to-cobalt electric seam glow on unlock */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-[3px] transition-all duration-300"
                  style={{
                    background: isUnlockingOrBeyond
                      ? 'linear-gradient(180deg, transparent 4%, #38bdf8 30%, #fef3c7 50%, #38bdf8 70%, transparent 96%)'
                      : 'transparent',
                    boxShadow: isUnlockingOrBeyond ? '0 0 26px #38bdf8' : 'none',
                  }}
                />

                {/* Top/Bottom Heavy Steel Deadbolts Retracting */}
                {[true, false].map((isTop) => (
                  <div
                    key={isTop ? 'top' : 'bottom'}
                    aria-hidden="true"
                    className={`pointer-events-none absolute ${
                      isTop ? 'top-[12%]' : 'bottom-[12%]'
                    } right-0 h-4 w-20 flex items-center justify-end`}
                  >
                    <div
                      className="h-3 w-12 rounded-l-sm bg-gradient-to-r from-amber-500/80 via-slate-200 to-slate-500 border border-white/50 shadow-md transition-transform duration-300 ease-out"
                      style={{
                        transform: isUnlockingOrBeyond ? 'translateX(-42px)' : 'translateX(3px)',
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Real 3D Thick Armored Slab Edge visible as Left Panel swings into depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-r from-[#28241d] via-[#1c2838] to-[#0a101a] border-y border-r border-amber-300/35 shadow-2xl"
                style={{
                  transformOrigin: 'right center',
                  transform: 'rotateY(-90deg)',
                }}
              />
            </div>

            {/* RIGHT PHOTOREALISTIC DOOR PANEL (Swings INWARD around right hinge pin) */}
            <div
              data-testid="vault-door-right"
              className="relative w-1/2 h-full"
              style={{
                transformOrigin: 'right center',
                transformStyle: 'preserve-3d',
                transform: isSwingingInward
                  ? 'rotateY(-86deg) translateZ(-95px)'
                  : 'rotateY(0deg) translateZ(0px)',
                transition: 'transform 1780ms cubic-bezier(0.2, 0.85, 0.26, 1)',
                boxShadow: isSwingingInward
                  ? '-24px 0 65px rgba(0, 0, 0, 0.92)'
                  : 'inset 6px 0 18px rgba(0, 0, 0, 0.65)',
              }}
            >
              <div className="relative w-full h-full overflow-hidden bg-gradient-to-bl from-[#0b192c] via-[#112542] to-[#081224]">
                {!imgFailed && (
                  <img
                    src={VAULT_DOOR_IMG}
                    alt=""
                    referrerPolicy="no-referrer"
                    aria-hidden="true"
                    className="pointer-events-none absolute max-w-none"
                    style={{
                      width: `${imgWidthPct}%`,
                      height: `${imgHeightPct}%`,
                      left: `${rightImgOffsetPct}%`,
                      top: `${imgTopPct}%`,
                    }}
                  />
                )}

                {/* Warm-to-cobalt electric seam glow on unlock */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px] transition-all duration-300"
                  style={{
                    background: isUnlockingOrBeyond
                      ? 'linear-gradient(180deg, transparent 4%, #38bdf8 30%, #fef3c7 50%, #38bdf8 70%, transparent 96%)'
                      : 'transparent',
                    boxShadow: isUnlockingOrBeyond ? '0 0 26px #38bdf8' : 'none',
                  }}
                />

                {/* Top/Bottom Heavy Steel Deadbolts Retracting */}
                {[true, false].map((isTop) => (
                  <div
                    key={isTop ? 'top' : 'bottom'}
                    aria-hidden="true"
                    className={`pointer-events-none absolute ${
                      isTop ? 'top-[12%]' : 'bottom-[12%]'
                    } left-0 h-4 w-20 flex items-center justify-start`}
                  >
                    <div
                      className="h-3 w-12 rounded-r-sm bg-gradient-to-l from-amber-500/80 via-slate-200 to-slate-500 border border-white/50 shadow-md transition-transform duration-300 ease-out"
                      style={{
                        transform: isUnlockingOrBeyond ? 'translateX(42px)' : 'translateX(-3px)',
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Real 3D Thick Armored Slab Edge visible as Right Panel swings into depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-14 bg-gradient-to-l from-[#28241d] via-[#1c2838] to-[#0a101a] border-y border-l border-amber-300/35 shadow-2xl"
                style={{
                  transformOrigin: 'left center',
                  transform: 'rotateY(90deg)',
                }}
              />
            </div>
          </div>

          {/* Rotating Center Medallion Lock Flare Ring during Unlock Phase */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[18%] aspect-square rounded-full border-2 border-sky-400/80 shadow-[0_0_45px_rgba(56,189,248,0.8)] transition-all duration-500 ${
              phase === 'unlocking'
                ? 'opacity-100 scale-110 rotate-45'
                : 'opacity-0 scale-90 rotate-0'
            }`}
          />
        </div>
      </div>

      {/* ==================== MOBILE ARCHITECTURAL STAGE (Full-Height Tightly Cropped Double Doors Swinging Inward) ==================== */}
      <div
        className="md:hidden absolute inset-0 flex overflow-hidden"
        style={{
          perspective: '1100px',
          perspectiveOrigin: '50% 50%',
        }}
      >
        {/* Mobile Left Door Panel */}
        <div
          className="relative w-1/2 h-full"
          style={{
            transformOrigin: 'left center',
            transformStyle: 'preserve-3d',
            transform: isSwingingInward
              ? 'rotateY(86deg) translateZ(-70px)'
              : 'rotateY(0deg) translateZ(0px)',
            transition: 'transform 1780ms cubic-bezier(0.2, 0.85, 0.26, 1)',
          }}
        >
          <div className="relative w-full h-full overflow-hidden bg-[#081224] border-r border-amber-300/35">
            {!imgFailed && (
              <img
                src={VAULT_DOOR_IMG}
                alt=""
                referrerPolicy="no-referrer"
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-0 max-w-none"
                style={{
                  height: '112vh',
                  width: 'calc(112vh * 16 / 9)',
                  transform: 'translate(50%, -50%)',
                }}
              />
            )}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-[#28241d] to-[#0a101a] border-r border-amber-300/30"
            style={{ transformOrigin: 'right center', transform: 'rotateY(-90deg)' }}
          />
        </div>

        {/* Mobile Right Door Panel */}
        <div
          className="relative w-1/2 h-full"
          style={{
            transformOrigin: 'right center',
            transformStyle: 'preserve-3d',
            transform: isSwingingInward
              ? 'rotateY(-86deg) translateZ(-70px)'
              : 'rotateY(0deg) translateZ(0px)',
            transition: 'transform 1780ms cubic-bezier(0.2, 0.85, 0.26, 1)',
          }}
        >
          <div className="relative w-full h-full overflow-hidden bg-[#081224] border-l border-amber-300/35">
            {!imgFailed && (
              <img
                src={VAULT_DOOR_IMG}
                alt=""
                referrerPolicy="no-referrer"
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-0 max-w-none"
                style={{
                  height: '112vh',
                  width: 'calc(112vh * 16 / 9)',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-8 bg-gradient-to-l from-[#28241d] to-[#0a101a] border-l border-amber-300/30"
            style={{ transformOrigin: 'left center', transform: 'rotateY(90deg)' }}
          />
        </div>
      </div>

      {/* ==================== NON-OBSTRUCTIVE HERO LAUNCH OVERLAY ==================== */}
      <div
        className={`absolute inset-0 z-20 flex flex-col items-center justify-between py-5 sm:py-8 px-4 transition-all duration-300 ${
          isUnlockingOrBeyond ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        {/* Top Lintel Wordmark (Clean unboxed architectural title) */}
        <div className="px-5 py-2 rounded-xl bg-[#050912]/80 border border-amber-200/20 text-center shadow-lg">
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-bold tracking-[0.22em] text-amber-200">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <span>PROMPTSHIELD</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Enterprise LLM Firewall &amp; Threat Intelligence Gateway
          </p>
        </div>

        {/* Center left intentionally OPEN so the ornate Bigg Boss Brass-and-Sapphire Lock Medallion shines unobstructed! */}

        {/* Lower Threshold Launch Plaque + Audio Controls */}
        <div className="flex flex-col items-center gap-3.5 max-w-xl w-full">
          <div className="w-full max-w-md px-6 py-5 rounded-2xl bg-[#060c18]/92 border border-amber-200/25 shadow-[0_24px_60px_rgba(0,0,0,0.9)] text-center">
            <h1
              className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug"
              style={{ textWrap: 'balance' }}
            >
              Secure Every Prompt. Protect Every AI.
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
              Pre-inference adversarial detection, risk scoring, and policy enforcement.
            </p>

            <button
              ref={enterBtnRef}
              type="button"
              onClick={() => triggerOpen(false)}
              className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-[0.99] text-white font-semibold text-sm sm:text-base shadow-[0_0_28px_rgba(37,99,235,0.6)] border border-sky-400/50 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <LockOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Open Vault &amp; Enter</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-200">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#060c18]/90 border border-slate-700/80 hover:border-slate-500 text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {muted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sound Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Door Sound On</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => triggerOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#060c18]/75 text-slate-300 hover:text-white border border-transparent hover:border-slate-700/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Skip Intro
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
