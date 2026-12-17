import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AudioLines, SlidersHorizontal, VolumeX, X } from 'lucide-react';
import { useCyberAudio } from '../hooks/useCyberAudio';

export function CyberAudioControl() {
  const {
    status,
    statusLabel,
    isPlaying,
    muted,
    volume,
    sfxEnabled,
    audioSupported,
    notification,
    toggleAmbience,
    setVolume,
    toggleSfx,
    dismissNotification,
  } = useCyberAudio();

  const [mixerOpen, setMixerOpen] = useState(false);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mixerOpen) return undefined;

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMixerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMixerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [mixerOpen]);

  if (!audioSupported) return null;

  const isOnline = status === 'online' && isPlaying;
  const isInitializing = status === 'initializing';
  const volumePercent = Math.round(volume * 100);

  return (
    <div
      ref={containerRef}
      data-cyber-audio-control="true"
      className="fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 max-w-[calc(100vw-1.5rem)]"
    >
      {/* Single Mutually-Exclusive Top Slot: Mixer > Status Notification > Hover Tooltip */}
      <AnimatePresence mode="wait">
        {mixerOpen ? (
          <motion.div
            key="audio-mixer"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="w-64 rounded-xl bg-[#090d14]/95 backdrop-blur-md border border-cyan-400/50 shadow-[0_14px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(34,211,238,0.16)] p-3.5 text-zinc-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-cyan-400/20">
              <span className="text-[11px] font-mono font-semibold tracking-wider text-cyan-300">
                AUDIO SUBSYSTEM
              </span>
              <button
                type="button"
                onClick={() => setMixerOpen(false)}
                aria-label="Close audio mixer"
                className="p-1 rounded-md text-zinc-400 hover:text-cyan-200 hover:bg-cyan-400/10 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="cyber-ambience-volume" className="text-zinc-300 font-medium">
                  Ambience Level
                </label>
                <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                  {volumePercent}%
                </span>
              </div>
              <input
                id="cyber-ambience-volume"
                type="range"
                min={2}
                max={40}
                value={volumePercent}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-cyan-400/15">
              <span className="text-[11px] text-zinc-300 font-medium">
                Tactical Alert SFX
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={sfxEnabled}
                onClick={toggleSfx}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                  sfxEnabled
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sfxEnabled ? 'ENABLED' : 'OFF'}
              </button>
            </div>
          </motion.div>
        ) : notification ? (
          <motion.div
            key={`notif-${notification.id}`}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            onClick={dismissNotification}
            className={`cursor-pointer select-none rounded-lg px-3 py-1.5 backdrop-blur-md border text-[11px] font-mono font-medium tracking-wider shadow-lg flex items-center gap-2 whitespace-nowrap ${
              notification.tone === 'online'
                ? 'bg-[#081018]/95 border-cyan-400/50 text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.2)]'
                : notification.tone === 'initializing'
                  ? 'bg-[#09101a]/95 border-sky-400/45 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                  : 'bg-[#120b0e]/95 border-red-500/45 text-red-200 shadow-[0_6px_20px_rgba(0,0,0,0.75)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                notification.tone === 'online'
                  ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]'
                  : notification.tone === 'initializing'
                    ? 'bg-sky-400'
                    : 'bg-red-400'
              }`}
            />
            <span>{notification.message}</span>
          </motion.div>
        ) : tooltipVisible ? (
          <motion.div
            key="audio-tooltip"
            role="tooltip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 2 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none px-2.5 py-1 rounded-md bg-[#080c14]/95 backdrop-blur-md border border-cyan-400/45 text-[11px] font-medium text-cyan-100 shadow-lg whitespace-nowrap"
          >
            Toggle Security Ambience
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Compact Floating Audio Control */}
      <div className="relative flex items-center">
        <div
          className={`flex items-center rounded-xl bg-[#080c14]/90 backdrop-blur-md border transition-all duration-200 ${
            isOnline
              ? 'border-cyan-400/55 shadow-[0_0_24px_rgba(34,211,238,0.22),inset_0_1px_0_rgba(103,232,249,0.22)] hover:border-cyan-300/85 hover:shadow-[0_0_30px_rgba(34,211,238,0.34)]'
              : isInitializing
                ? 'border-sky-400/50 shadow-[0_0_18px_rgba(56,189,248,0.18),inset_0_1px_0_rgba(125,211,252,0.16)] hover:border-cyan-400/75'
                : 'border-red-500/35 shadow-[0_10px_28px_rgba(0,0,0,0.75)] hover:border-cyan-400/55'
          }`}
        >
          <button
            type="button"
            data-audio-silent="true"
            onClick={() => void toggleAmbience()}
            onMouseEnter={() => setTooltipVisible(true)}
            onMouseLeave={() => setTooltipVisible(false)}
            onFocus={() => setTooltipVisible(true)}
            onBlur={() => setTooltipVisible(false)}
            aria-pressed={!muted && isPlaying}
            aria-label={`Toggle Security Ambience (${statusLabel})`}
            className="flex items-center gap-2.5 pl-3 pr-2.5 min-h-[44px] text-left rounded-l-xl cursor-pointer active:scale-[0.98] transition-transform focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 whitespace-nowrap shrink-0"
          >
            {/* Speaker Muted / Glowing Waveform Icon */}
            <span
              className={`flex items-center justify-center w-6 h-6 rounded-md border transition-colors shrink-0 ${
                isOnline
                  ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                  : isInitializing
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                    : 'bg-red-500/12 border-red-500/35 text-red-400'
              }`}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <AudioLines
                  className={`w-3.5 h-3.5 ${
                    isOnline ? 'drop-shadow-[0_0_6px_rgba(34,211,238,0.85)]' : ''
                  }`}
                  aria-hidden="true"
                />
              )}
            </span>

            {/* Cybersecurity Status Label */}
            <span
              className={`text-[11px] font-mono font-semibold tracking-wider whitespace-nowrap ${
                isOnline
                  ? 'text-cyan-100'
                  : isInitializing
                    ? 'text-sky-200'
                    : 'text-zinc-300'
              }`}
            >
              {statusLabel}
            </span>

            {/* Animated Equalizer Bars */}
            <span
              aria-hidden="true"
              className="flex items-end gap-[2.5px] h-3.5 px-0.5 shrink-0"
            >
              <span
                className={`w-[2.5px] h-3.5 rounded-full transition-colors duration-200 ${
                  isOnline
                    ? 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.7)] ps-eq-bar-1'
                    : isInitializing
                      ? 'bg-sky-400/70 scale-y-[0.35]'
                      : 'bg-red-400/45 scale-y-[0.22]'
                }`}
              />
              <span
                className={`w-[2.5px] h-3.5 rounded-full transition-colors duration-200 ${
                  isOnline
                    ? 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.7)] ps-eq-bar-2'
                    : isInitializing
                      ? 'bg-sky-400/70 scale-y-[0.55]'
                      : 'bg-red-400/45 scale-y-[0.22]'
                }`}
              />
              <span
                className={`w-[2.5px] h-3.5 rounded-full transition-colors duration-200 ${
                  isOnline
                    ? 'bg-cyan-300 shadow-[0_0_6px_rgba(103,232,249,0.7)] ps-eq-bar-3'
                    : isInitializing
                      ? 'bg-sky-400/70 scale-y-[0.4]'
                      : 'bg-red-400/45 scale-y-[0.22]'
                }`}
              />
              <span
                className={`w-[2.5px] h-3.5 rounded-full transition-colors duration-200 ${
                  isOnline
                    ? 'bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.7)] ps-eq-bar-4'
                    : isInitializing
                      ? 'bg-sky-400/70 scale-y-[0.3]'
                      : 'bg-red-400/45 scale-y-[0.22]'
                }`}
              />
            </span>
          </button>

          {/* Compact Audio Mixer Toggle */}
          <button
            type="button"
            onClick={() => setMixerOpen((prev) => !prev)}
            aria-expanded={mixerOpen}
            aria-label="Open audio volume and SFX settings"
            title="Audio Volume & SFX"
            className="flex items-center justify-center px-2.5 min-h-[44px] border-l border-cyan-400/20 text-zinc-400 hover:text-cyan-200 hover:bg-cyan-400/10 rounded-r-xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
