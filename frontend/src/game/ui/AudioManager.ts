/**
 * AudioManager — procedural audio via the Web Audio API. No external assets.
 * Provides a master/music/SFX bus, a soft futuristic ambient pad, and small
 * synthesized UI effects. Safe to call even when the AudioContext is blocked
 * (it lazily initializes on the first user gesture).
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private sfx: GainNode | null = null;
  private ambient: OscillatorNode[] = [];
  private started = false;

  private masterVol = 0.8;
  private musicVol = 0.6;
  private sfxVol = 0.8;

  constructor(private readonly onBlocked = (): void => {}) {}

  /** Create the audio graph. Must be called from a user gesture. */
  init(): void {
    if (this.started) {
      this.ctx?.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!Ctx) throw new Error('no-audio-context');
      const ctx = new Ctx();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.music = ctx.createGain();
      this.sfx = ctx.createGain();
      this.master.gain.value = this.masterVol;
      this.music.gain.value = this.musicVol;
      this.sfx.gain.value = this.sfxVol;
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(ctx.destination);
      this.startPad();
      this.started = true;
      ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
      this.started = true; // avoid retrying a broken context forever
      this.onBlocked();
    }
  }

  resume(): void {
    if (!this.ctx) {
      this.init();
      return;
    }
    this.ctx.resume().catch(() => {});
  }

  /** Low ambient pad: detuned sines through a slow-morphing lowpass. */
  private startPad(): void {
    const ctx = this.ctx;
    const music = this.music;
    if (!ctx || !music) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 2;
    filter.connect(music);

    const g = ctx.createGain();
    g.gain.value = 0.05;
    g.connect(filter);

    const freqs = [55, 82.4, 110];
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (Math.random() * 8 - 4);
      osc.connect(g);
      osc.start();
      this.ambient.push(osc);
    }
  }

  /** Short synthesized "click" for UI buttons. */
  playClick(): void {
    if (!this.ctx || !this.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.06);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(this.sfx);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** An alarm blip (e.g. countdown warnings). */
  playAlarm(): void {
    if (!this.ctx || !this.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const start = t + i * 0.18;
      osc.type = 'square';
      osc.frequency.value = 520;
      g.gain.setValueAtTime(0.05, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(g).connect(this.sfx);
      osc.start(start);
      osc.stop(start + 0.14);
    }
  }

  /** Energy weapon shot (zap + low thump). */
  playWeapon(): void {
    if (!this.ctx || !this.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1300, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(this.sfx);
    osc.start(t);
    osc.stop(t + 0.12);

    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(180, t);
    thump.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    tg.gain.setValueAtTime(0.12, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    thump.connect(tg).connect(this.sfx);
    thump.start(t);
    thump.stop(t + 0.11);
  }

  /** Explosion (filtered noise burst). */
  playExplosion(): void {
    if (!this.ctx || !this.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const frames = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frames, 2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(filter).connect(g).connect(this.sfx);
    src.start(t);
    src.stop(t + 0.44);
  }

  /** Energy shield shimmer. */
  playShield(): void {
    if (!this.ctx || !this.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.15);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.sfx);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  setMasterVolume(v: number): void {
    this.masterVol = v;
    if (this.master) this.master.gain.value = v;
  }
  setMusicVolume(v: number): void {
    this.musicVol = v;
    if (this.music) this.music.gain.value = v;
  }
  setSfxVolume(v: number): void {
    this.sfxVol = v;
    if (this.sfx) this.sfx.gain.value = v;
  }
}

/** Shared procedural audio instance (used by both UI and gameplay FX). */
export const sharedAudio = new AudioManager();
