/**
 * Procedural Web Audio API synthesizer for PROMPTSHIELD.
 * Produces a seamless dark ambient cyberpunk soundscape (sub bass drone,
 * minor-9th atmospheric pads, gated digital pulses, and subtle mechanical
 * textures) alongside crisp security-operation sound effects.
 *
 * Zero external asset dependencies, smooth click-free gain ramping, and
 * full AudioContext resource cleanup.
 */

export type SecuritySfxType = 'click' | 'threat' | 'breach' | 'firewall' | 'auth';

const DEFAULT_AMBIENCE_GAIN = 0.15;
const TEMPO_BPM = 76;
const STEP_SECONDS = 60 / TEMPO_BPM / 4; // 16th-note pulse (~0.197s)

// D Dorian / Minor-9 cyberpunk ambient harmonic palette (Hz)
const PULSE_PATTERN_HZ = [
  293.66, // D4
  0,
  440.0, // A4
  0,
  349.23, // F4
  0,
  329.63, // E4
  523.25, // C5
  0,
  293.66, // D4
  0,
  392.0, // G4
  349.23, // F4
  0,
  440.0, // A4
  0,
];

const PAD_CHORDS_HZ: number[][] = [
  [146.83, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 293.66], // Cmaj9
  [116.54, 174.61, 220.0, 261.63], // Bbmaj9
  [110.0, 164.81, 196.0, 261.63], // Am7
];

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function createNoiseBuffer(ctx: AudioContext, durationSeconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.max(1, Math.floor(sampleRate * durationSeconds));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channel = buffer.getChannelData(0);

  // Soft pink-weighted noise for non-harsh mechanical/air texture
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < frameCount; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    channel[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
  }
  return buffer;
}

export class CyberAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Delay bus for ambient pulses & pads
  private delaySend: GainNode | null = null;

  // Persistent ambient oscillators & nodes
  private persistentNodes: AudioNode[] = [];
  private persistentSources: Array<{ stop: () => void }> = [];
  private schedulerId: number | null = null;
  private fadePauseTimer: number | null = null;

  private nextStepTime = 0;
  private stepIndex = 0;
  private chordIndex = 0;
  private noiseBuffer: AudioBuffer | null = null;

  private ambienceRunning = false;
  private targetVolume = DEFAULT_AMBIENCE_GAIN;
  private sfxEnabled = true;
  private disposed = false;

  public isSupported(): boolean {
    return getAudioContextConstructor() !== null;
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }

    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.2;
      compressor.connect(ctx.destination);

      const ambienceGain = ctx.createGain();
      ambienceGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      ambienceGain.connect(compressor);

      const sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(0.32, ctx.currentTime);
      sfxGain.connect(compressor);

      // Stereo-tinted dark feedback delay bus for pulses and atmospheric swells
      const delayNode = ctx.createDelay(1.0);
      delayNode.delayTime.value = STEP_SECONDS * 3; // Dotted-8th cyber echo
      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0.34;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1550;
      const delaySend = ctx.createGain();
      delaySend.gain.value = 0.42;

      delaySend.connect(delayNode);
      delayNode.connect(delayFilter);
      delayFilter.connect(ambienceGain);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delayNode);

      this.ctx = ctx;
      this.compressor = compressor;
      this.ambienceGain = ambienceGain;
      this.sfxGain = sfxGain;
      this.delaySend = delaySend;
      this.noiseBuffer = createNoiseBuffer(ctx, 2.5);

      return ctx;
    } catch {
      return null;
    }
  }

  private startBedLayers(ctx: AudioContext): void {
    if (!this.ambienceGain || this.persistentSources.length > 0) return;

    const now = ctx.currentTime;
    const bedBus = ctx.createGain();
    bedBus.gain.setValueAtTime(1, now);
    bedBus.connect(this.ambienceGain);
    this.persistentNodes.push(bedBus);

    // 1. Deep Sub-Bass & Warm Synth Bass Drone (D1 + D2 detuned pair)
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(135, now);
    bassFilter.Q.value = 2.6;

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(36.71, now); // D1 sub

    const bassSaw = ctx.createOscillator();
    bassSaw.type = 'sawtooth';
    bassSaw.frequency.setValueAtTime(73.42, now); // D2
    bassSaw.detune.setValueAtTime(-6, now);

    const bassTri = ctx.createOscillator();
    bassTri.type = 'triangle';
    bassTri.frequency.setValueAtTime(73.42, now);
    bassTri.detune.setValueAtTime(6, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.48, now);
    const sawGain = ctx.createGain();
    sawGain.gain.setValueAtTime(0.18, now);
    const triGain = ctx.createGain();
    triGain.gain.setValueAtTime(0.24, now);

    // Slow breathing filter LFO on the synth bass
    const bassLfo = ctx.createOscillator();
    bassLfo.type = 'sine';
    bassLfo.frequency.setValueAtTime(0.07, now);
    const bassLfoDepth = ctx.createGain();
    bassLfoDepth.gain.setValueAtTime(55, now);
    bassLfo.connect(bassLfoDepth);
    bassLfoDepth.connect(bassFilter.frequency);

    subOsc.connect(subGain).connect(bedBus);
    bassSaw.connect(sawGain).connect(bassFilter);
    bassTri.connect(triGain).connect(bassFilter);
    bassFilter.connect(bedBus);

    subOsc.start(now);
    bassSaw.start(now);
    bassTri.start(now);
    bassLfo.start(now);

    this.persistentNodes.push(bassFilter, subGain, sawGain, triGain, bassLfoDepth);
    this.persistentSources.push(subOsc, bassSaw, bassTri, bassLfo);

    // 2. Subtle Atmospheric Air / Mechanical Texture Bed
    if (this.noiseBuffer) {
      const airSource = ctx.createBufferSource();
      airSource.buffer = this.noiseBuffer;
      airSource.loop = true;

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(620, now);
      airFilter.Q.value = 1.2;

      const airLfo = ctx.createOscillator();
      airLfo.type = 'sine';
      airLfo.frequency.setValueAtTime(0.05, now);
      const airLfoDepth = ctx.createGain();
      airLfoDepth.gain.setValueAtTime(260, now);
      airLfo.connect(airLfoDepth);
      airLfoDepth.connect(airFilter.frequency);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.14, now);

      airSource.connect(airFilter).connect(airGain).connect(bedBus);
      airSource.start(now);
      airLfo.start(now);

      this.persistentNodes.push(airFilter, airLfoDepth, airGain);
      this.persistentSources.push(airSource, airLfo);
    }
  }

  private stopBedLayers(): void {
    for (const src of this.persistentSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    this.persistentSources = [];
    for (const node of this.persistentNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.persistentNodes = [];
  }

  private schedulePulseNote(ctx: AudioContext, time: number, freq: number, step: number): void {
    if (!this.ambienceGain || !this.delaySend) return;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = step % 4 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(step % 4 === 0 ? 1850 : 1200, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + 0.16);

    const peak = step % 4 === 0 ? 0.13 : 0.08;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.17);

    // Subtle stereo panning if supported
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(step % 2 === 0 ? -0.35 : 0.35, time);
      osc.connect(filter).connect(gain).connect(panner);
      panner.connect(this.ambienceGain);
      panner.connect(this.delaySend);
    } else {
      osc.connect(filter).connect(gain);
      gain.connect(this.ambienceGain);
      gain.connect(this.delaySend);
    }

    osc.start(time);
    osc.stop(time + 0.19);
  }

  private scheduleMechanicalTick(ctx: AudioContext, time: number, accent: boolean): void {
    if (!this.ambienceGain || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(accent ? 3600 : 4800, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(accent ? 0.055 : 0.028, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);

    src.connect(hp).connect(gain).connect(this.ambienceGain);
    src.start(time, Math.random() * 0.6, 0.04);
    src.stop(time + 0.045);
  }

  private schedulePadChord(ctx: AudioContext, time: number, chord: number[]): void {
    if (!this.ambienceGain || !this.delaySend) return;

    const duration = STEP_SECONDS * 32; // 2 bars (~6.3s)
    chord.forEach((freq, idx) => {
      if (!this.ambienceGain || !this.delaySend) return;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(560, time);
      filter.frequency.linearRampToValueAtTime(840, time + duration * 0.45);
      filter.frequency.linearRampToValueAtTime(480, time + duration);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.068 - idx * 0.008, time + duration * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter).connect(gain);
      gain.connect(this.ambienceGain);
      gain.connect(this.delaySend);

      osc.start(time);
      osc.stop(time + duration + 0.05);
    });
  }

  private runScheduler = (): void => {
    if (!this.ctx || !this.ambienceRunning || this.ctx.state !== 'running') return;
    const lookaheadEnd = this.ctx.currentTime + 0.35;

    while (this.nextStepTime < lookaheadEnd) {
      const step = this.stepIndex % PULSE_PATTERN_HZ.length;
      const note = PULSE_PATTERN_HZ[step];

      if (note > 0 && step % 2 === 0) {
        this.schedulePulseNote(this.ctx, this.nextStepTime, note, step);
      }

      // Subtle mechanical telemetry tick every 2 steps (8th notes)
      if (step % 2 === 0) {
        this.scheduleMechanicalTick(this.ctx, this.nextStepTime, step % 8 === 0);
      }

      // Pad chord bloom every 32 steps
      if (this.stepIndex % 32 === 0) {
        const chord = PAD_CHORDS_HZ[this.chordIndex % PAD_CHORDS_HZ.length];
        this.schedulePadChord(this.ctx, this.nextStepTime, chord);
        this.chordIndex += 1;
      }

      this.nextStepTime += STEP_SECONDS;
      this.stepIndex += 1;
    }
  };

  public async startAmbience(volume = this.targetVolume, fadeMs = 850): Promise<boolean> {
    if (this.disposed) return false;
    this.targetVolume = Math.max(0, Math.min(0.45, volume));

    if (this.fadePauseTimer !== null) {
      window.clearTimeout(this.fadePauseTimer);
      this.fadePauseTimer = null;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      return false;
    }

    if (ctx.state !== 'running') {
      return false;
    }

    this.startBedLayers(ctx);

    if (!this.ambienceRunning) {
      this.ambienceRunning = true;
      this.nextStepTime = ctx.currentTime + 0.04;
      if (this.schedulerId === null) {
        this.schedulerId = window.setInterval(this.runScheduler, 120);
      }
    }

    const now = ctx.currentTime;
    const fadeSec = Math.max(0.08, fadeMs / 1000);
    const currentVal = Math.max(0.0001, this.ambienceGain.gain.value);
    this.ambienceGain.gain.cancelScheduledValues(now);
    this.ambienceGain.gain.setValueAtTime(currentVal, now);
    this.ambienceGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, this.targetVolume),
      now + fadeSec,
    );

    return true;
  }

  public stopAmbience(fadeMs = 480): void {
    if (!this.ctx || !this.ambienceGain) {
      this.ambienceRunning = false;
      return;
    }

    if (this.fadePauseTimer !== null) {
      window.clearTimeout(this.fadePauseTimer);
      this.fadePauseTimer = null;
    }

    const now = this.ctx.currentTime;
    const fadeSec = Math.max(0.08, fadeMs / 1000);
    const currentVal = Math.max(0.0001, this.ambienceGain.gain.value);

    this.ambienceGain.gain.cancelScheduledValues(now);
    this.ambienceGain.gain.setValueAtTime(currentVal, now);
    this.ambienceGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

    this.ambienceRunning = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }

    this.fadePauseTimer = window.setTimeout(() => {
      this.fadePauseTimer = null;
      if (!this.ambienceRunning) {
        this.stopBedLayers();
      }
    }, fadeMs + 60);
  }

  public setVolume(volume: number): void {
    this.targetVolume = Math.max(0, Math.min(0.45, volume));
    if (!this.ctx || !this.ambienceGain || !this.ambienceRunning) return;

    const now = this.ctx.currentTime;
    this.ambienceGain.gain.cancelScheduledValues(now);
    this.ambienceGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.08);
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public async playSfx(type: SecuritySfxType): Promise<void> {
    if (this.disposed || !this.sfxEnabled) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bus = this.sfxGain;

    switch (type) {
      case 'click': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1180, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
        osc.connect(g).connect(bus);
        osc.start(now);
        osc.stop(now + 0.042);
        break;
      }

      case 'threat': {
        // Subtle dual-tone tense sonar ping (F#4 -> F4)
        [698.46, 659.25].forEach((freq, idx) => {
          const t = now + idx * 0.095;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(freq * 1.1, t);
          filter.Q.value = 2.0;

          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.18, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

          osc.connect(filter).connect(g).connect(bus);
          osc.start(t);
          osc.stop(t + 0.16);
        });
        break;
      }

      case 'breach': {
        // Crisp professional security alert: low lock thump + taut double interval
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(92, now);
        sub.frequency.exponentialRampToValueAtTime(42, now + 0.24);
        subG.gain.setValueAtTime(0.0001, now);
        subG.gain.linearRampToValueAtTime(0.32, now + 0.012);
        subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        sub.connect(subG).connect(bus);
        sub.start(now);
        sub.stop(now + 0.28);

        [523.25, 392.0].forEach((freq, idx) => {
          const t = now + idx * 0.11;
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const g = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, t);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1650, t);
          lp.frequency.exponentialRampToValueAtTime(520, t + 0.15);

          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.15, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);

          osc.connect(lp).connect(g).connect(bus);
          osc.start(t);
          osc.stop(t + 0.19);
        });
        break;
      }

      case 'firewall': {
        // Precision shield activation sweep + resonant fifth
        const sweep = ctx.createOscillator();
        const sweepLp = ctx.createBiquadFilter();
        const sweepG = ctx.createGain();

        sweep.type = 'triangle';
        sweep.frequency.setValueAtTime(196, now);
        sweep.frequency.exponentialRampToValueAtTime(587.33, now + 0.22);
        sweepLp.type = 'lowpass';
        sweepLp.frequency.setValueAtTime(1800, now);

        sweepG.gain.setValueAtTime(0.0001, now);
        sweepG.gain.linearRampToValueAtTime(0.18, now + 0.04);
        sweepG.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);

        sweep.connect(sweepLp).connect(sweepG).connect(bus);
        sweep.start(now);
        sweep.stop(now + 0.31);
        break;
      }

      case 'auth': {
        // Clean ascending cyber authentication triad
        [440.0, 554.37, 659.25, 880.0].forEach((freq, idx) => {
          const t = now + idx * 0.055;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);

          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.14 - idx * 0.015, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

          osc.connect(g).connect(bus);
          osc.start(t);
          osc.stop(t + 0.18);
        });
        break;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.ambienceRunning = false;

    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.fadePauseTimer !== null) {
      window.clearTimeout(this.fadePauseTimer);
      this.fadePauseTimer = null;
    }

    this.stopBedLayers();

    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => null);
    }
    this.ctx = null;
    this.compressor = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.delaySend = null;
    this.noiseBuffer = null;
  }
}
