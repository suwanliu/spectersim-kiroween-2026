// Procedural WebAudio SFX (design.md §7). No audio files are bundled.

export type SfxId = 'click' | 'build' | 'coin' | 'alert';

export interface Sfx {
  unlock(): Promise<void>;
  play(id: SfxId): void;
  ambient(on: boolean): void;
  setMuted(m: boolean): void;
  isMuted(): boolean;
}

const MUTE_KEY = 'specter:muted';
const RATE_LIMIT_MS = 50;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(m: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* storage unavailable: keep in-memory state only */
  }
}

class ProceduralSfx implements Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = readMuted();
  private wantAmbient = false;
  private wind: { src: AudioBufferSourceNode; lfo: OscillatorNode } | null = null;
  private lastPlayed = new Map<SfxId, number>();

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (this.wantAmbient) this.startWind();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    writeMuted(m);
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  ambient(on: boolean): void {
    this.wantAmbient = on;
    if (on) this.startWind();
    else this.stopWind();
  }

  play(id: SfxId): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(id) ?? -Infinity) < RATE_LIMIT_MS) return;
    this.lastPlayed.set(id, now);

    const t = ctx.currentTime;
    switch (id) {
      case 'click':
        this.tone('square', 1800, t, 0.03, 0.08);
        break;
      case 'build': {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(90, t);
        osc.frequency.exponentialRampToValueAtTime(45, t + 0.22);
        const g = this.envelope(t, 0.22, 0.35);
        osc.connect(g);
        osc.start(t);
        osc.stop(t + 0.24);

        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer(0.12, false);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 400;
        noise.connect(lp).connect(this.envelope(t, 0.12, 0.18));
        noise.start(t);
        break;
      }
      case 'coin':
        this.tone('triangle', 1319, t, 0.24, 0.08);
        this.tone('triangle', 1760, t + 0.06, 0.24, 0.08);
        break;
      case 'alert': {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 220;
        const trem = ctx.createGain();
        trem.gain.value = 0.5;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 8;
        const depth = ctx.createGain();
        depth.gain.value = 0.5;
        lfo.connect(depth).connect(trem.gain);
        osc.connect(trem).connect(this.envelope(t, 0.4, 0.1));
        osc.start(t);
        lfo.start(t);
        osc.stop(t + 0.42);
        lfo.stop(t + 0.42);
        break;
      }
    }
  }

  // --- helpers -------------------------------------------------------------

  private envelope(t0: number, dur: number, peak: number): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const attack = Math.min(0.005, dur / 4);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(this.master!);
    return g;
  }

  private tone(type: OscillatorType, freq: number, t0: number, dur: number, peak: number): void {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(this.envelope(t0, dur, peak));
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noiseBuffer(seconds: number, pink: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Audio noise is cosmetic and app-side only; sim determinism is unaffected.
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (!pink) {
        data[i] = white;
        continue;
      }
      // Paul Kellet's pink-noise filter.
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buf;
  }

  private startWind(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.wind) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(4, true);
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 600;
    bp.Q.value = 0.8;

    // LFO sweeps the band between 300 and 900 Hz.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const sweep = ctx.createGain();
    sweep.gain.value = 300;
    lfo.connect(sweep).connect(bp.frequency);

    const gain = ctx.createGain();
    gain.gain.value = 0.03;
    src.connect(bp).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.wind = { src, lfo };
  }

  private stopWind(): void {
    if (!this.wind) return;
    this.wind.src.stop();
    this.wind.lfo.stop();
    this.wind = null;
  }
}

export const sfx: Sfx = new ProceduralSfx();

// Create/resume the AudioContext on the first user gesture (browser autoplay policy).
if (typeof window !== 'undefined') {
  const unlock = () => void sfx.unlock();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}
