/**
 * Procedural Web Audio synthesizer for a pressurized bio-lab containment airseal door.
 * Layers:
 * 1. Cleanroom clearance chirp
 * 2. Magnetic latch & rubber gasket unseal pop
 * 3. Pressurized bio-lab airseal depressurization hiss
 * 4. Sterile laminar air-equalization & pneumatic track glide (no harsh servo buzz)
 * 5. Soft pneumatic cushion stop
 */

export interface VaultSoundController {
  stop: () => void;
}

function createNoiseBuffer(ctx: AudioContext, durationSeconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  // Warm pink-filtered noise for natural pressurized air & cleanroom airflow
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < frameCount; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    channelData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.6));
  }
  return buffer;
}

export function playVaultDoorOpenSound(muted = false): VaultSoundController {
  if (muted || typeof window === 'undefined') {
    return { stop: () => undefined };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return { stop: () => undefined };
  }

  let ctx: AudioContext | null = null;
  let cleanupTimer = 0;

  try {
    ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => null);
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.88, now);
    masterGain.connect(ctx.destination);

    // 1. (0.00s - 0.14s) Bio-Lab Cleanroom Clearance Chirp
    [
      { time: 0.0, freq: 987.77, dur: 0.055, vol: 0.1 }, // B5
      { time: 0.065, freq: 1479.98, dur: 0.085, vol: 0.12 }, // F#6
    ].forEach(({ time, freq, dur, vol }) => {
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + time);
      g.gain.setValueAtTime(0.001, now + time);
      g.gain.linearRampToValueAtTime(vol, now + time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + time + dur);
      osc.connect(g).connect(masterGain);
      osc.start(now + time);
      osc.stop(now + time + dur + 0.01);
    });

    // 2. (0.11s - 0.25s) Magnetic Latch Release + Rubber Gasket Unseal Pop
    const sealPopOsc = ctx.createOscillator();
    const sealPopGain = ctx.createGain();
    sealPopOsc.type = 'sine';
    sealPopOsc.frequency.setValueAtTime(145, now + 0.11);
    sealPopOsc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    sealPopGain.gain.setValueAtTime(0.001, now + 0.11);
    sealPopGain.gain.linearRampToValueAtTime(0.48, now + 0.125);
    sealPopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sealPopOsc.connect(sealPopGain).connect(masterGain);
    sealPopOsc.start(now + 0.11);
    sealPopOsc.stop(now + 0.25);

    const latchClickSource = ctx.createBufferSource();
    latchClickSource.buffer = createNoiseBuffer(ctx, 0.06);
    const latchFilter = ctx.createBiquadFilter();
    latchFilter.type = 'bandpass';
    latchFilter.frequency.setValueAtTime(2100, now + 0.11);
    latchFilter.Q.value = 2.4;
    const latchGain = ctx.createGain();
    latchGain.gain.setValueAtTime(0.24, now + 0.11);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    latchClickSource.connect(latchFilter).connect(latchGain).connect(masterGain);
    latchClickSource.start(now + 0.11);
    latchClickSource.stop(now + 0.17);

    // 3. (0.16s - 0.96s) Pressurized Bio-Lab Airseal Break (Crisp High-Pressure Hiss)
    const hissSource = ctx.createBufferSource();
    hissSource.buffer = createNoiseBuffer(ctx, 0.85);
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.setValueAtTime(3800, now + 0.16);
    hissFilter.frequency.exponentialRampToValueAtTime(760, now + 0.92);
    hissFilter.Q.value = 1.15;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now + 0.16);
    hissGain.gain.linearRampToValueAtTime(0.36, now + 0.22);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    hissSource.connect(hissFilter).connect(hissGain).connect(masterGain);
    hissSource.start(now + 0.16);
    hissSource.stop(now + 0.98);

    // 4. (0.24s - 2.95s) Laminar Air Equalization & Smooth Pneumatic Door Glide
    const airRushSource = ctx.createBufferSource();
    airRushSource.buffer = createNoiseBuffer(ctx, 2.75);
    const airRushFilter = ctx.createBiquadFilter();
    airRushFilter.type = 'lowpass';
    airRushFilter.frequency.setValueAtTime(220, now + 0.24);
    airRushFilter.frequency.linearRampToValueAtTime(680, now + 1.05);
    airRushFilter.frequency.exponentialRampToValueAtTime(160, now + 2.92);
    airRushFilter.Q.value = 1.1;
    const airRushGain = ctx.createGain();
    airRushGain.gain.setValueAtTime(0.001, now + 0.24);
    airRushGain.gain.linearRampToValueAtTime(0.35, now + 0.58);
    airRushGain.gain.setValueAtTime(0.24, now + 1.85);
    airRushGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
    airRushSource.connect(airRushFilter).connect(airRushGain).connect(masterGain);
    airRushSource.start(now + 0.24);
    airRushSource.stop(now + 2.98);

    // Subtle pneumatic air-bearing track whisper
    const trackSource = ctx.createBufferSource();
    trackSource.buffer = createNoiseBuffer(ctx, 2.62);
    const trackFilter = ctx.createBiquadFilter();
    trackFilter.type = 'bandpass';
    trackFilter.frequency.setValueAtTime(320, now + 0.34);
    trackFilter.frequency.linearRampToValueAtTime(510, now + 1.25);
    trackFilter.frequency.exponentialRampToValueAtTime(210, now + 2.88);
    trackFilter.Q.value = 0.95;
    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.001, now + 0.34);
    trackGain.gain.linearRampToValueAtTime(0.15, now + 0.78);
    trackGain.gain.exponentialRampToValueAtTime(0.001, now + 2.92);
    trackSource.connect(trackFilter).connect(trackGain).connect(masterGain);
    trackSource.start(now + 0.34);
    trackSource.stop(now + 2.95);

    // 5. (2.82s - 3.18s) Soft Pneumatic Gasket Cushion Stop
    const stopOsc = ctx.createOscillator();
    const stopGain = ctx.createGain();
    stopOsc.type = 'sine';
    stopOsc.frequency.setValueAtTime(70, now + 2.82);
    stopOsc.frequency.exponentialRampToValueAtTime(28, now + 3.14);
    stopGain.gain.setValueAtTime(0.001, now + 2.82);
    stopGain.gain.linearRampToValueAtTime(0.3, now + 2.84);
    stopGain.gain.exponentialRampToValueAtTime(0.001, now + 3.16);
    stopOsc.connect(stopGain).connect(masterGain);
    stopOsc.start(now + 2.82);
    stopOsc.stop(now + 3.18);

    cleanupTimer = window.setTimeout(() => {
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => null);
      }
      ctx = null;
    }, 3450);

    return {
      stop: () => {
        window.clearTimeout(cleanupTimer);
        if (ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => null);
        }
        ctx = null;
      },
    };
  } catch {
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => null);
    }
    return { stop: () => undefined };
  }
}
