import { AmbientSoundId } from '../types/study';

export interface AmbientSoundTrack {
  id: AmbientSoundId;
  label: string;
  shortLabel: string;
  description: string;
}

export const AMBIENT_TRACKS: AmbientSoundTrack[] = [
  {
    id: 'rain',
    label: 'Midnight Rain',
    shortLabel: 'Rain',
    description: 'Steady rainfall against study glass',
  },
  {
    id: 'library',
    label: 'Quiet Library',
    shortLabel: 'Library',
    description: 'Warm study hall room acoustics',
  },
  {
    id: 'nature',
    label: 'Forest Breeze',
    shortLabel: 'Nature',
    description: 'Soft wind through pine canopy',
  },
  {
    id: 'brown',
    label: 'Deep Focus Hum',
    shortLabel: 'Deep Hum',
    description: 'Low-frequency warm masking noise',
  },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private lfoTimer: number | null = null;
  private currentTrack: AmbientSoundId | null = null;
  private volume = 0.45;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, color: 'pink' | 'brown' | 'white'): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (color === 'white') {
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else if (color === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
          b6 = white * 0.115926;
        }
      } else {
        // Brown noise
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.8;
        }
      }
    }
    return buffer;
  }

  private clearActiveNodes() {
    if (this.lfoTimer !== null) {
      window.clearInterval(this.lfoTimer);
      this.lfoTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes = [];
  }

  public play(track: AmbientSoundId, volume?: number) {
    if (typeof volume === 'number') {
      this.volume = volume;
    }

    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    if (this.currentTrack === track && this.activeNodes.length > 0) {
      this.setVolume(this.volume);
      return;
    }

    this.clearActiveNodes();
    this.currentTrack = track;

    if (track === 'rain') {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, 6, 'pink');
      source.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1850;
      lowpass.Q.value = 0.5;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 260;

      // Secondary deeper rain body
      const bodySource = ctx.createBufferSource();
      bodySource.buffer = this.createNoiseBuffer(ctx, 6, 'brown');
      bodySource.loop = true;
      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.35;

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(this.masterGain);

      bodySource.connect(bodyGain);
      bodyGain.connect(this.masterGain);

      source.start();
      bodySource.start();
      this.activeNodes.push(source, highpass, lowpass, bodySource, bodyGain);
    } else if (track === 'library') {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, 8, 'brown');
      source.loop = true;

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 340;
      warmFilter.Q.value = 0.7;

      const airSource = ctx.createBufferSource();
      airSource.buffer = this.createNoiseBuffer(ctx, 6, 'pink');
      airSource.loop = true;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 900;
      airFilter.Q.value = 1.2;
      const airGain = ctx.createGain();
      airGain.gain.value = 0.08;

      source.connect(warmFilter);
      warmFilter.connect(this.masterGain);

      airSource.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(this.masterGain);

      source.start();
      airSource.start();
      this.activeNodes.push(source, warmFilter, airSource, airFilter, airGain);
    } else if (track === 'nature') {
      const breeze = ctx.createBufferSource();
      breeze.buffer = this.createNoiseBuffer(ctx, 8, 'pink');
      breeze.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 520;
      bandpass.Q.value = 0.85;

      const creek = ctx.createBufferSource();
      creek.buffer = this.createNoiseBuffer(ctx, 6, 'pink');
      creek.loop = true;
      const creekFilter = ctx.createBiquadFilter();
      creekFilter.type = 'highpass';
      creekFilter.frequency.value = 1100;
      const creekGain = ctx.createGain();
      creekGain.gain.value = 0.14;

      // Gentle canopy swell modulation
      let phase = 0;
      this.lfoTimer = window.setInterval(() => {
        if (!this.ctx) return;
        phase += 0.15;
        const targetFreq = 460 + Math.sin(phase) * 210;
        bandpass.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.5);
      }, 250);

      breeze.connect(bandpass);
      bandpass.connect(this.masterGain);

      creek.connect(creekFilter);
      creekFilter.connect(creekGain);
      creekGain.connect(this.masterGain);

      breeze.start();
      creek.start();
      this.activeNodes.push(breeze, bandpass, creek, creekFilter, creekGain);
    } else {
      // Deep brown noise
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, 8, 'brown');
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;

      source.connect(filter);
      filter.connect(this.masterGain);
      source.start();
      this.activeNodes.push(source, filter);
    }

    this.masterGain.gain.setTargetAtTime(this.volume * 0.45, ctx.currentTime, 0.25);
  }

  public stop() {
    this.currentTrack = null;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      window.setTimeout(() => {
        if (this.currentTrack === null) {
          this.clearActiveNodes();
        }
      }, 220);
    } else {
      this.clearActiveNodes();
    }
  }

  public setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.ctx && this.masterGain && this.currentTrack !== null) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.08);
    }
  }

  public playCompletionChime() {
    try {
      const ctx = this.ensureContext();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const startAt = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 1.4);
      });
    } catch {
      // Audio playback blocked or unavailable
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();
