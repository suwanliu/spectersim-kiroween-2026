/**
 * Procedural WebAudio synthesizer for Phantom Tycoon.
 * Zero external audio files. All sounds synthesized on-demand.
 * Mute state persists to localStorage.
 * REQ-NF-01: Zero external network requests.
 */

export type SfxId = 'click' | 'build' | 'coin' | 'alert';

const STORAGE_KEY = 'specter:muted';
const RATE_LIMIT_MS = 50;

export interface Sfx {
  unlock(): Promise<void>;
  play(id: SfxId): void;
  ambient(on: boolean): void;
  setMuted(m: boolean): void;
  isMuted(): boolean;
}

class SfxEngine implements Sfx {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private lastPlay: Map<SfxId, number> = new Map();
  private ambientNode: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;

  constructor() {
    const stored = localStorage.getItem(STORAGE_KEY);
    this.muted = stored === 'true';
  }

  async unlock(): Promise<void> {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    // Resume context (some browsers require user gesture)
    await this.ctx.resume();
  }

  play(id: SfxId): void {
    if (!this.ctx || this.muted) return;

    const now = Date.now();
    const last = this.lastPlay.get(id) ?? 0;
    if (now - last < RATE_LIMIT_MS) return;
    this.lastPlay.set(id, now);

    switch (id) {
      case 'click':
        this.playClick();
        break;
      case 'build':
        this.playBuild();
        break;
      case 'coin':
        this.playCoin();
        break;
      case 'alert':
        this.playAlert();
        break;
    }
  }

  ambient(on: boolean): void {
    if (!this.ctx) return;

    if (on && !this.ambientNode && !this.muted) {
      // Pink noise → bandpass with slow LFO
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      
      // Simple pink noise approximation
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 600;
      bandpass.Q.value = 1.5;

      // LFO for filter frequency
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 300;
      lfo.connect(lfoGain);
      lfoGain.connect(bandpass.frequency);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.03;

      source.connect(bandpass);
      bandpass.connect(this.ambientGain);
      this.ambientGain.connect(this.ctx.destination);

      source.start();
      lfo.start();

      this.ambientNode = lfo; // Store LFO as sentinel
    } else if (!on && this.ambientNode) {
      if (this.ambientGain) {
        this.ambientGain.gain.exponentialRampToValueAtTime(
          0.001,
          this.ctx.currentTime + 0.5
        );
        setTimeout(() => {
          this.ambientNode?.stop();
          this.ambientNode = null;
          this.ambientGain?.disconnect();
          this.ambientGain = null;
        }, 600);
      }
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    localStorage.setItem(STORAGE_KEY, String(m));
    if (m) {
      this.ambient(false);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playClick(): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 1800;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  private playBuild(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Sine sweep 90 → 45 Hz
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.22);

    // Noise burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.1);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / bufferSize * 5);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 800;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.15;

    osc.connect(gain);
    noise.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.ctx.destination);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.start(now);
    osc.stop(now + 0.22);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  private playCoin(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = 1319; // E6

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 1760; // A6

    const gain1 = this.ctx.createGain();
    const gain2 = this.ctx.createGain();
    const master = this.ctx.createGain();

    gain1.gain.value = 0.1;
    gain2.gain.value = 0.1;
    master.gain.value = 0.6;

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(master);
    gain2.connect(master);
    master.connect(this.ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.3);
    osc2.start(now + 0.06);
    osc2.stop(now + 0.3);

    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  }

  private playAlert(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 220;

    const tremolo = this.ctx.createOscillator();
    tremolo.frequency.value = 8;

    const tremoloGain = this.ctx.createGain();
    tremoloGain.gain.value = 0.3;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.2;

    tremolo.connect(tremoloGain);
    tremoloGain.connect(gain.gain);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    tremolo.start(now);
    osc.stop(now + 0.4);
    tremolo.stop(now + 0.4);

    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  }
}

export const sfx: Sfx = new SfxEngine();
