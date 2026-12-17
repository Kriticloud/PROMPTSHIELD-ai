/**
 * Procedural Web Audio synthesizer for the PROMPTSHIELD grand double vault door.
 * Layered mechanical tumbler clicks, pneumatic seal release, heavy steel-stone swing,
 * and studio reverb reveal chord with zero external audio asset dependencies.
 */

export interface VaultSoundController {
  stop: () => void;
}

function createNoiseBuffer(ctx: AudioContext, durationSeconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = Math.random() * 2 - 1;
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
    masterGain.gain.setValueAtTime(0.82, now);
    masterGain.connect(ctx.destination);

    // Stage 1 (0.00s - 0.34s): Heavy rotating center medallion lock clicks + deadbolt clunk
    [0.0, 0.08, 0.17, 0.27].forEach((offset, idx) => {
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 3 ? 'triangle' : 'square';
      const baseFreq = idx === 3 ? 135 : 420 + idx * 110;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 3 ? 36 : 150, now + offset + 0.09);
      g.gain.setValueAtTime(idx === 3 ? 0.55 : 0.16, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + (idx === 3 ? 0.22 : 0.065));
      osc.connect(g).connect(masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + (idx === 3 ? 0.24 : 0.07));
    });

    // Stage 2 (0.24s): High-pressure studio hydraulic seal release hiss
    const hissSource = ctx.createBufferSource();
    hissSource.buffer = createNoiseBuffer(ctx, 0.68);
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.setValueAtTime(3000, now + 0.24);
    hissFilter.frequency.exponentialRampToValueAtTime(750, now + 0.85);
    hissFilter.Q.value = 1.4;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now + 0.24);
    hissGain.gain.linearRampToValueAtTime(0.24, now + 0.31);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
    hissSource.connect(hissFilter).connect(hissGain).connect(masterGain);
    hissSource.start(now + 0.24);
    hissSource.stop(now + 0.9);

    // Stage 3 (0.38s - 2.05s): Monumental heavy double-door inward rumble & hinge groan
    const subOsc = ctx.createOscillator();
    const subSaw = ctx.createOscillator();
    const subFilter = ctx.createBiquadFilter();
    const subGain = ctx.createGain();

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(58, now + 0.38);
    subOsc.frequency.exponentialRampToValueAtTime(29, now + 1.98);

    subSaw.type = 'sawtooth';
    subSaw.frequency.setValueAtTime(48, now + 0.38);
    subSaw.frequency.exponentialRampToValueAtTime(24, now + 1.98);

    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(125, now + 0.38);
    subFilter.frequency.linearRampToValueAtTime(280, now + 1.05);
    subFilter.frequency.exponentialRampToValueAtTime(68, now + 2.05);

    subGain.gain.setValueAtTime(0.001, now + 0.36);
    subGain.gain.linearRampToValueAtTime(0.62, now + 0.68);
    subGain.gain.setValueAtTime(0.46, now + 1.38);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.08);

    subOsc.connect(subFilter);
    subSaw.connect(subFilter);
    subFilter.connect(subGain).connect(masterGain);
    subOsc.start(now + 0.36);
    subSaw.start(now + 0.36);
    subOsc.stop(now + 2.1);
    subSaw.stop(now + 2.1);

    // Heavy mechanical bearing & stone drag texture
    const sweepSource = ctx.createBufferSource();
    sweepSource.buffer = createNoiseBuffer(ctx, 1.65);
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'lowpass';
    sweepFilter.frequency.setValueAtTime(190, now + 0.4);
    sweepFilter.frequency.linearRampToValueAtTime(640, now + 1.05);
    sweepFilter.frequency.exponentialRampToValueAtTime(140, now + 1.98);
    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(0.001, now + 0.4);
    sweepGain.gain.linearRampToValueAtTime(0.32, now + 0.78);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
    sweepSource.connect(sweepFilter).connect(sweepGain).connect(masterGain);
    sweepSource.start(now + 0.4);
    sweepSource.stop(now + 2.02);

    // Subtle metallic hinge resonance mid-swing
    const creakOsc = ctx.createOscillator();
    const creakFilter = ctx.createBiquadFilter();
    const creakGain = ctx.createGain();
    creakOsc.type = 'sawtooth';
    creakOsc.frequency.setValueAtTime(112, now + 0.55);
    creakOsc.frequency.linearRampToValueAtTime(92, now + 1.25);
    creakOsc.frequency.linearRampToValueAtTime(104, now + 1.65);
    creakFilter.type = 'bandpass';
    creakFilter.frequency.setValueAtTime(360, now + 0.55);
    creakFilter.Q.value = 6.5;
    creakGain.gain.setValueAtTime(0.001, now + 0.55);
    creakGain.gain.linearRampToValueAtTime(0.055, now + 0.85);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 1.68);
    creakOsc.connect(creakFilter).connect(creakGain).connect(masterGain);
    creakOsc.start(now + 0.55);
    creakOsc.stop(now + 1.7);

    // Stage 4 (0.85s - 2.35s): Dramatic reality-stage reveal harmonic chord
    [130.81, 196.0, 261.63, 329.63].forEach((freq, idx) => {
      if (!ctx) return;
      const startOffset = 0.85 + idx * 0.08;
      const padOsc = ctx.createOscillator();
      const padGain = ctx.createGain();
      padOsc.type = idx < 2 ? 'triangle' : 'sine';
      padOsc.frequency.setValueAtTime(freq, now + startOffset);
      padGain.gain.setValueAtTime(0.001, now + startOffset);
      padGain.gain.linearRampToValueAtTime(0.085 - idx * 0.012, now + startOffset + 0.28);
      padGain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
      padOsc.connect(padGain).connect(masterGain);
      padOsc.start(now + startOffset);
      padOsc.stop(now + 2.4);
    });

    cleanupTimer = window.setTimeout(() => {
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => null);
      }
      ctx = null;
    }, 2600);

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
