/**
 * Procedural Web Audio synthesizer for the PROMPTSHIELD grand vault door opening.
 * Produces zero external network requests and cleans up its AudioContext cleanly.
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
    masterGain.gain.setValueAtTime(0.75, now);
    masterGain.connect(ctx.destination);

    // Stage 1 (0.00s): Heavy solenoid lock release punch + metallic clack
    const impactOsc = ctx.createOscillator();
    const impactGain = ctx.createGain();
    impactOsc.type = 'triangle';
    impactOsc.frequency.setValueAtTime(165, now);
    impactOsc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    impactGain.gain.setValueAtTime(0.65, now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    impactOsc.connect(impactGain).connect(masterGain);
    impactOsc.start(now);
    impactOsc.stop(now + 0.22);

    // Crisp dual latch click at 0.06s & 0.16s (bolt retraction)
    [0.05, 0.17].forEach((offset, idx) => {
      if (!ctx) return;
      const latchOsc = ctx.createOscillator();
      const latchGain = ctx.createGain();
      latchOsc.type = 'square';
      latchOsc.frequency.setValueAtTime(idx === 0 ? 520 : 680, now + offset);
      latchOsc.frequency.exponentialRampToValueAtTime(180, now + offset + 0.06);
      latchGain.gain.setValueAtTime(0.16, now + offset);
      latchGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      latchOsc.connect(latchGain).connect(masterGain);
      latchOsc.start(now + offset);
      latchOsc.stop(now + offset + 0.08);
    });

    // Stage 2 (0.14s): Pressurized hydraulic air seal release hiss
    const hissSource = ctx.createBufferSource();
    hissSource.buffer = createNoiseBuffer(ctx, 0.65);
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.setValueAtTime(2600, now + 0.12);
    hissFilter.frequency.exponentialRampToValueAtTime(850, now + 0.68);
    hissFilter.Q.value = 1.6;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now + 0.12);
    hissGain.gain.linearRampToValueAtTime(0.24, now + 0.19);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    hissSource.connect(hissFilter).connect(hissGain).connect(masterGain);
    hissSource.start(now + 0.12);
    hissSource.stop(now + 0.7);

    // Stage 3 (0.32s -> 1.72s): Monumental Khatron/Bigg Boss sub-bass door swing rumble
    const subOsc = ctx.createOscillator();
    const subSaw = ctx.createOscillator();
    const subFilter = ctx.createBiquadFilter();
    const subGain = ctx.createGain();

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(64, now + 0.3);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 1.65);

    subSaw.type = 'sawtooth';
    subSaw.frequency.setValueAtTime(52, now + 0.3);
    subSaw.frequency.exponentialRampToValueAtTime(28, now + 1.65);

    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(140, now + 0.3);
    subFilter.frequency.linearRampToValueAtTime(260, now + 0.85);
    subFilter.frequency.exponentialRampToValueAtTime(75, now + 1.75);

    subGain.gain.setValueAtTime(0.001, now + 0.28);
    subGain.gain.linearRampToValueAtTime(0.55, now + 0.56);
    subGain.gain.setValueAtTime(0.42, now + 1.15);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.78);

    subOsc.connect(subFilter);
    subSaw.connect(subFilter);
    subFilter.connect(subGain).connect(masterGain);
    subOsc.start(now + 0.28);
    subSaw.start(now + 0.28);
    subOsc.stop(now + 1.8);
    subSaw.stop(now + 1.8);

    // Heavy mechanical bearing whoosh across both swinging panels
    const sweepSource = ctx.createBufferSource();
    sweepSource.buffer = createNoiseBuffer(ctx, 1.45);
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'lowpass';
    sweepFilter.frequency.setValueAtTime(220, now + 0.32);
    sweepFilter.frequency.linearRampToValueAtTime(720, now + 0.88);
    sweepFilter.frequency.exponentialRampToValueAtTime(160, now + 1.68);
    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(0.001, now + 0.32);
    sweepGain.gain.linearRampToValueAtTime(0.32, now + 0.68);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    sweepSource.connect(sweepFilter).connect(sweepGain).connect(masterGain);
    sweepSource.start(now + 0.32);
    sweepSource.stop(now + 1.72);

    // Stage 4 (0.72s -> 2.1s): Grand security reveal harmonic swell (clean enterprise chord)
    [130.81, 196.0, 261.63, 329.63].forEach((freq, idx) => {
      if (!ctx) return;
      const startOffset = 0.72 + idx * 0.08;
      const padOsc = ctx.createOscillator();
      const padGain = ctx.createGain();
      padOsc.type = idx < 2 ? 'triangle' : 'sine';
      padOsc.frequency.setValueAtTime(freq, now + startOffset);
      padGain.gain.setValueAtTime(0.001, now + startOffset);
      padGain.gain.linearRampToValueAtTime(0.09 - idx * 0.012, now + startOffset + 0.25);
      padGain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
      padOsc.connect(padGain).connect(masterGain);
      padOsc.start(now + startOffset);
      padOsc.stop(now + 2.2);
    });

    cleanupTimer = window.setTimeout(() => {
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => null);
      }
      ctx = null;
    }, 2400);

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
