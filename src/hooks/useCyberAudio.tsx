import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CyberAudioEngine, type SecuritySfxType } from '../utils/cyberAudioEngine';

export type AudioSystemStatus = 'initializing' | 'online' | 'muted';

export interface AudioStatusNotification {
  id: number;
  message: string;
  tone: 'online' | 'muted' | 'initializing';
}

interface SessionAudioPrefs {
  muted: boolean;
  volume: number;
  sfxEnabled: boolean;
}

const SESSION_PREFS_KEY = 'promptshield_audio_session_v1';
const DEFAULT_PREFS: SessionAudioPrefs = {
  muted: false,
  volume: 0.15,
  sfxEnabled: true,
};

function readSessionPrefs(): SessionAudioPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SessionAudioPrefs>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted,
      volume:
        typeof parsed.volume === 'number' &&
        Number.isFinite(parsed.volume) &&
        parsed.volume >= 0 &&
        parsed.volume <= 0.45
          ? parsed.volume
          : DEFAULT_PREFS.volume,
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_PREFS.sfxEnabled,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writeSessionPrefs(prefs: SessionAudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage unavailability
  }
}

interface CyberAudioContextValue {
  status: AudioSystemStatus;
  statusLabel: string;
  isPlaying: boolean;
  muted: boolean;
  volume: number;
  sfxEnabled: boolean;
  audioSupported: boolean;
  hasInteracted: boolean;
  notification: AudioStatusNotification | null;
  toggleAmbience: () => Promise<void>;
  setVolume: (nextVolume: number) => void;
  setMutedPreference: (nextMuted: boolean) => Promise<void>;
  toggleSfx: () => void;
  playSfx: (type: SecuritySfxType) => void;
  dismissNotification: () => void;
}

const CyberAudioContext = createContext<CyberAudioContextValue | null>(null);

export function CyberAudioProvider({ children }: { children: React.ReactNode }) {
  const initialPrefs = useMemo(() => readSessionPrefs(), []);
  const engineRef = useRef<CyberAudioEngine | null>(null);

  if (!engineRef.current && typeof window !== 'undefined') {
    engineRef.current = new CyberAudioEngine();
    engineRef.current.setSfxEnabled(initialPrefs.sfxEnabled && !initialPrefs.muted);
  }

  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [volume, setVolumeState] = useState<number>(initialPrefs.volume);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(initialPrefs.sfxEnabled);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [notification, setNotification] = useState<AudioStatusNotification | null>(null);

  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const sfxEnabledRef = useRef(sfxEnabled);
  const hasInteractedRef = useRef(hasInteracted);
  const notifTimerRef = useRef<number | null>(null);

  mutedRef.current = muted;
  volumeRef.current = volume;
  sfxEnabledRef.current = sfxEnabled;
  hasInteractedRef.current = hasInteracted;

  const audioSupported = engineRef.current ? engineRef.current.isSupported() : false;

  const pushNotification = useCallback(
    (message: string, tone: AudioStatusNotification['tone']) => {
      if (notifTimerRef.current !== null) {
        window.clearTimeout(notifTimerRef.current);
      }
      setNotification({ id: Date.now(), message, tone });
      notifTimerRef.current = window.setTimeout(() => {
        setNotification(null);
        notifTimerRef.current = null;
      }, 2400);
    },
    [],
  );

  const dismissNotification = useCallback(() => {
    if (notifTimerRef.current !== null) {
      window.clearTimeout(notifTimerRef.current);
      notifTimerRef.current = null;
    }
    setNotification(null);
  }, []);

  // Persist session preferences
  useEffect(() => {
    writeSessionPrefs({ muted, volume, sfxEnabled });
    engineRef.current?.setSfxEnabled(sfxEnabled && !muted);
  }, [muted, volume, sfxEnabled]);

  // First user interaction unlocks audio while respecting autoplay policies
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleFirstGesture = (event: Event) => {
      if (hasInteractedRef.current) return;

      const target = event.target as HTMLElement | null;
      // If the user clicked directly on the audio control button, its own click handler manages state
      if (target?.closest('[data-cyber-audio-control="true"]')) {
        hasInteractedRef.current = true;
        setHasInteracted(true);
        return;
      }

      hasInteractedRef.current = true;
      setHasInteracted(true);

      if (mutedRef.current || !engineRef.current) return;

      setIsInitializing(true);
      void engineRef.current
        .startAmbience(volumeRef.current, 1100)
        .then((started) => {
          setIsInitializing(false);
          if (started && !mutedRef.current) {
            setIsPlaying(true);
            pushNotification('AUDIO SYSTEM ONLINE', 'online');
          }
        })
        .catch(() => {
          setIsInitializing(false);
        });
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [pushNotification]);

  // Subtle global button click SFX
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handleButtonClick = (event: MouseEvent) => {
      if (mutedRef.current || !sfxEnabledRef.current) return;
      const target = event.target as HTMLElement | null;
      const button = target?.closest('button, [role="tab"]') as HTMLElement | null;
      if (!button) return;
      if (button.dataset.audioSilent === 'true') return;
      if ((button as HTMLButtonElement).disabled) return;

      void engineRef.current?.playSfx('click');
    };

    document.addEventListener('click', handleButtonClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener('click', handleButtonClick, { capture: true });
    };
  }, []);

  // Cleanup all audio resources on unmount
  useEffect(() => {
    return () => {
      if (notifTimerRef.current !== null) {
        window.clearTimeout(notifTimerRef.current);
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleAmbience = useCallback(async () => {
    hasInteractedRef.current = true;
    setHasInteracted(true);
    const engine = engineRef.current;

    if (!mutedRef.current && isPlaying) {
      // Fade out smoothly to muted
      mutedRef.current = true;
      setMuted(true);
      setIsPlaying(false);
      engine?.stopAmbience(480);
      pushNotification('AUDIO SYSTEM MUTED', 'muted');
      return;
    }

    // Turn ON and smoothly fade in
    mutedRef.current = false;
    setMuted(false);

    if (!engine || !engine.isSupported()) {
      pushNotification('AUDIO SYSTEM MUTED', 'muted');
      return;
    }

    setIsInitializing(true);
    pushNotification('INITIALIZING AUDIO...', 'initializing');

    const started = await engine.startAmbience(volumeRef.current, 750);
    setIsInitializing(false);

    if (started) {
      setIsPlaying(true);
      engine.setSfxEnabled(sfxEnabledRef.current);
      void engine.playSfx('click');
      pushNotification('AUDIO SYSTEM ONLINE', 'online');
    } else {
      setIsPlaying(false);
      mutedRef.current = true;
      setMuted(true);
      pushNotification('AUDIO SYSTEM MUTED', 'muted');
    }
  }, [isPlaying, pushNotification]);

  const setMutedPreference = useCallback(
    async (nextMuted: boolean) => {
      mutedRef.current = nextMuted;
      setMuted(nextMuted);

      if (nextMuted) {
        setIsPlaying(false);
        engineRef.current?.stopAmbience(420);
        pushNotification('AUDIO SYSTEM MUTED', 'muted');
      } else if (hasInteractedRef.current && engineRef.current) {
        setIsInitializing(true);
        const started = await engineRef.current.startAmbience(volumeRef.current, 750);
        setIsInitializing(false);
        setIsPlaying(started);
        if (started) {
          pushNotification('AUDIO SYSTEM ONLINE', 'online');
        }
      }
    },
    [pushNotification],
  );

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0.02, Math.min(0.45, Math.round(nextVolume * 100) / 100));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    engineRef.current?.setVolume(clamped);
  }, []);

  const toggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      sfxEnabledRef.current = next;
      engineRef.current?.setSfxEnabled(next && !mutedRef.current);
      if (next && !mutedRef.current) {
        void engineRef.current?.playSfx('click');
      }
      return next;
    });
  }, []);

  const playSfx = useCallback((type: SecuritySfxType) => {
    if (mutedRef.current || !sfxEnabledRef.current) return;
    void engineRef.current?.playSfx(type);
  }, []);

  const status: AudioSystemStatus = muted
    ? 'muted'
    : isInitializing || !hasInteracted
      ? 'initializing'
      : isPlaying
        ? 'online'
        : 'muted';

  const statusLabel =
    status === 'online'
      ? 'AUDIO SYSTEM ONLINE'
      : status === 'initializing'
        ? 'INITIALIZING AUDIO...'
        : 'AUDIO SYSTEM MUTED';

  const value = useMemo<CyberAudioContextValue>(
    () => ({
      status,
      statusLabel,
      isPlaying,
      muted,
      volume,
      sfxEnabled,
      audioSupported,
      hasInteracted,
      notification,
      toggleAmbience,
      setVolume,
      setMutedPreference,
      toggleSfx,
      playSfx,
      dismissNotification,
    }),
    [
      audioSupported,
      dismissNotification,
      hasInteracted,
      isPlaying,
      muted,
      notification,
      playSfx,
      setMutedPreference,
      setVolume,
      sfxEnabled,
      status,
      statusLabel,
      toggleAmbience,
      toggleSfx,
      volume,
    ],
  );

  return <CyberAudioContext.Provider value={value}>{children}</CyberAudioContext.Provider>;
}

export function useCyberAudio(): CyberAudioContextValue {
  const ctx = useContext(CyberAudioContext);
  if (!ctx) {
    throw new Error('useCyberAudio must be used within a CyberAudioProvider.');
  }
  return ctx;
}
