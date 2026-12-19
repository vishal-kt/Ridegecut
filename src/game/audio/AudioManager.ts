import type { TrackSurfaceType } from '../track/TrackSurface';

/**
 * Procedural Web Audio API sound engine for downhill MTB riding.
 * Zero external audio files — all sounds synthesized cleanly on demand.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private volume = 0.7;
  private muted = false;
  private freewheelAccum = 0;
  private initialized = false;

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Shared 2-second white noise buffer for wind, tire grit, ambience, impacts
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      // Wind rush loop
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.8;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // Tire roll / gravel texture loop
      const tireSrc = ctx.createBufferSource();
      tireSrc.buffer = buffer;
      tireSrc.loop = true;
      const tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 600;
      tireFilter.Q.value = 1.1;
      const tireGain = ctx.createGain();
      tireGain.gain.value = 0;
      tireSrc.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireSrc.start();
      this.tireFilter = tireFilter;
      this.tireGain = tireGain;

      // Soft forest ambience bed
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = buffer;
      ambSrc.loop = true;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 420;
      const ambGain = ctx.createGain();
      ambGain.gain.value = 0.035;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(master);
      ambSrc.start();
      this.ambienceGain = ambGain;

      this.initialized = true;
    } catch {
      // Gracefully remain silent if Web Audio is blocked
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  silenceLoops(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain?.gain.setTargetAtTime(0, t, 0.08);
    this.tireGain?.gain.setTargetAtTime(0, t, 0.08);
  }

  updateContinuous(params: {
    active: boolean;
    speedMps: number;
    grounded: boolean;
    pedaling: boolean;
    braking: number;
    surface: TrackSurfaceType;
    dt: number;
  }): void {
    if (!this.ctx || !this.initialized || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    if (!params.active) {
      this.windGain?.gain.setTargetAtTime(0, t, 0.08);
      this.tireGain?.gain.setTargetAtTime(0, t, 0.08);
      this.ambienceGain?.gain.setTargetAtTime(0.025, t, 0.15);
      return;
    }

    const speedRatio = Math.min(1, params.speedMps / 22);

    // Wind rush scales with speed
    if (this.windGain && this.windFilter) {
      this.windGain.gain.setTargetAtTime(speedRatio * speedRatio * 0.22, t, 0.07);
      this.windFilter.frequency.setTargetAtTime(220 + speedRatio * 980, t, 0.07);
    }

    // Tire roll sound depends on surface texture & grounding
    if (this.tireGain && this.tireFilter) {
      const surfaceFreq =
        params.surface === 'gravel'
          ? 1450
          : params.surface === 'wood'
            ? 420
            : params.surface === 'rock'
              ? 1100
              : params.surface === 'mud'
                ? 280
                : 720;
      const surfaceVol =
        params.surface === 'gravel'
          ? 0.22
          : params.surface === 'wood'
            ? 0.16
            : params.surface === 'mud'
              ? 0.14
              : 0.15;
      const brakeBoost = params.braking * 0.08;
      const targetVol = params.grounded ? speedRatio * surfaceVol + brakeBoost * speedRatio : 0;
      this.tireGain.gain.setTargetAtTime(targetVol, t, 0.05);
      this.tireFilter.frequency.setTargetAtTime(surfaceFreq + speedRatio * 360, t, 0.05);
    }

    // Crisp MTB hub freewheel clicks when coasting at speed
    if (!params.pedaling && params.speedMps > 3.2) {
      const clickRateHz = Math.min(44, 6 + params.speedMps * 1.9);
      this.freewheelAccum += params.dt * clickRateHz;
      if (this.freewheelAccum >= 1) {
        this.freewheelAccum -= Math.floor(this.freewheelAccum);
        this.playFreewheelTick(Math.min(1, params.speedMps / 16));
      }
    }
  }

  private playFreewheelTick(intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1750 + Math.random() * 240, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.014);
    gain.gain.setValueAtTime(0.022 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.02);
  }

  playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.11);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playLanding(impactMps: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const weight = Math.min(1, impactMps / 11);

    // Suspension thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92 + weight * 24, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    og.gain.setValueAtTime(0.28 * weight + 0.08, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.24);

    // Gravel spray crunch
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 950 + weight * 800;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14 * weight + 0.04, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    noise.connect(filt);
    filt.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.18);
  }

  playCrash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(620, t);
    filt.frequency.exponentialRampToValueAtTime(140, t + 0.35);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.36, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    noise.connect(filt);
    filt.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.44);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.28);
    og.gain.setValueAtTime(0.22, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  playCountdownBeep(go: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, t);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (go ? 0.38 : 0.16));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + (go ? 0.4 : 0.18));
  }

  playCheckpoint(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.08);
      gain.gain.setValueAtTime(0.14, t + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.08 + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.28);
    });
  }

  playFinish(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);
      gain.gain.setValueAtTime(0.15, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.68);
    });

    // Distant crowd cheer swell
    const cheer = this.ctx.createBufferSource();
    cheer.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.7;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(0.12, t + 0.35);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    cheer.connect(bp);
    bp.connect(cg);
    cg.connect(this.masterGain);
    cheer.start(t);
    cheer.stop(t + 1.85);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
