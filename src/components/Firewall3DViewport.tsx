import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shield,
} from 'lucide-react';
import type { ScanRecord, SecurityPolicySettings } from '../shared/security';
import {
  deriveFirewallTelemetry,
  getPosturePalette,
  type TrafficMode,
} from '../three/firewallSimulation';
import {
  createFirewallScene,
  type FirewallSceneController,
} from '../three/firewallScene';

interface Firewall3DViewportProps {
  scans: ScanRecord[];
  settings?: SecurityPolicySettings;
}

export function Firewall3DViewport({ scans, settings }: Firewall3DViewportProps) {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<FirewallSceneController | null>(null);

  const [trafficMode, setTrafficMode] = useState<TrafficMode>('live');
  const [exploded, setExploded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const telemetry = useMemo(
    () => deriveFirewallTelemetry(scans, settings),
    [scans, settings],
  );
  const postureMeta = useMemo(
    () => getPosturePalette(telemetry.posture),
    [telemetry.posture],
  );

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    try {
      const controller = createFirewallScene(mountEl, telemetry);
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
    // Mount WebGL canvas once; telemetry updates flow via ref without tearing down scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.updateTelemetry(telemetry);
  }, [telemetry]);

  useEffect(() => {
    controllerRef.current?.setTrafficMode(trafficMode);
  }, [trafficMode]);

  useEffect(() => {
    controllerRef.current?.setExploded(exploded);
  }, [exploded]);

  useEffect(() => {
    controllerRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <section
      data-testid="firewall-3d-viewport"
      aria-label="Interactive 3D PROMPTSHIELD Firewall Architecture"
      className="relative w-full h-[390px] sm:h-[440px] lg:h-[470px] rounded-xl overflow-hidden border border-[#d4af6a]/30 bg-[#090a0d] shadow-[inset_0_1px_0_rgba(229,199,135,0.22),0_16px_40px_-18px_rgba(0,0,0,0.92)]"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#101216] text-zinc-200">
          <Shield className="w-10 h-10 text-sky-400 mb-3" />
          <div className="text-sm font-semibold text-white">
            PROMPTSHIELD Pre-Inference Firewall Gate
          </div>
          <p className="text-xs text-zinc-400 max-w-md mt-1">
            Malicious prompts are intercepted at the outer shield perimeter while verified requests
            stream cleanly to the protected LLM core.
          </p>
        </div>
      )}

      {/* Subtle bottom scrim for HUD legibility without obscuring the 3D gate */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#090a0d]/85 via-[#090a0d]/30 to-transparent"
      />

      {/* Top-Left Minimal Spec & Posture Readout (Clean unboxed typography) */}
      <div className="pointer-events-none absolute top-3.5 left-4 sm:top-4 sm:left-5 z-10 flex flex-col gap-0.5 max-w-[90%]">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-medium text-[#e5c787]/95 whitespace-nowrap">
          <span className="hidden sm:inline">Pre-Inference Perimeter Simulation</span>
          <span className="sm:hidden">Perimeter Simulation</span>
          <span aria-hidden="true">·</span>
          <span style={{ color: postureMeta.accentCss }}>{postureMeta.label}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-[11px] font-mono tabular-nums text-zinc-300/90">
          <span>{telemetry.blockedCount} Blocked</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.reviewCount} Flagged</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.safeCount} Cleared</span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline">Drag to orbit</span>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[95vw]">
        <button
          type="button"
          onClick={() => setControlsCollapsed((v) => !v)}
          aria-expanded={!controlsCollapsed}
          aria-label={controlsCollapsed ? 'Show 3D simulation controls' : 'Hide 3D simulation controls'}
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-t-lg ps-snakeskin-rail border border-b-0 border-[#d4af6a]/30 text-[10.5px] font-medium text-[#e5c787] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 text-[#d4af6a]" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 text-[#d4af6a]" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="flex flex-wrap md:flex-nowrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl ps-snakeskin-rail border border-[#d4af6a]/30 shadow-[inset_0_1px_0_rgba(212,175,106,0.22),0_12px_28px_rgba(0,0,0,0.78)]">
            {/* Traffic Mode Segmented Control */}
            <div
              role="group"
              aria-label="Simulation traffic mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#090a0d] border border-[#252832] shrink-0"
            >
              {(
                [
                  { id: 'live', label: 'Live Traffic' },
                  { id: 'safe', label: 'Safe Flow' },
                  { id: 'attack', label: 'Attack Drill' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTrafficMode(item.id)}
                  className={`px-2 sm:px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    trafficMode === item.id
                      ? 'bg-[#2453a8] text-white'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="hidden md:block w-px h-4 bg-zinc-700/70 mx-0.5 shrink-0" aria-hidden="true" />

            {/* Architectural Explode Toggle */}
            <button
              type="button"
              aria-pressed={exploded}
              onClick={() => setExploded((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                exploded
                  ? 'bg-[#2453a8]/25 border-[#5b8ce0]/60 text-sky-200'
                  : 'bg-[#16181e] border-[#2e323d] text-zinc-200 hover:border-[#d4af6a]/45 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Explode Layers</span>
            </button>

            {/* Pause / Resume */}
            <button
              type="button"
              aria-pressed={paused}
              onClick={() => setPaused((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#16181e] border border-[#2e323d] text-[11.5px] font-medium text-zinc-200 hover:border-[#d4af6a]/45 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {paused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-sky-400" />
                  <span>Pause</span>
                </>
              )}
            </button>

            {/* Reset View */}
            <button
              type="button"
              onClick={() => controllerRef.current?.resetCamera()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#16181e] border border-[#2e323d] text-[11.5px] font-medium text-zinc-200 hover:border-[#d4af6a]/45 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
