import { isSafeOfflineAssetUrl } from '../ingestion/canvasGameSanitizer';

export type AmbientPresetId = 'rain' | 'ocean' | 'warm_evening' | 'soft_focus';

export interface AmbientPresetMeta {
  id: AmbientPresetId;
  label: string;
  description: string;
  durationSec: number;
}

export const AMBIENT_PRESETS: readonly AmbientPresetMeta[] = [
  {
    id: 'rain',
    label: 'Тихий дощ',
    description: 'М’який рівний шум крапель без різких сплесків',
    durationSec: 20,
  },
  {
    id: 'ocean',
    label: 'Океан',
    description: 'Повільна хвиля прибою для спокійної концентрації',
    durationSec: 24,
  },
  {
    id: 'warm_evening',
    label: 'Теплий вечір / бібліотека',
    description: 'Приглушене тепле тло без відволікань',
    durationSec: 20,
  },
  {
    id: 'soft_focus',
    label: 'М’який фокус-пад',
    description: 'Тихий гармонійний акорд-фон для читання й задач',
    durationSec: 24,
  },
] as const;

export interface AmbientPlaybackSnapshot {
  activeId: string | null;
  isPlaying: boolean;
  isMuted: boolean;
  isDucked: boolean;
  volume: number;
  pausedByVisibility: boolean;
}

const DEFAULT_VOLUME = 0.28;
const DUCK_MULTIPLIER = 0.28;
const DEFAULT_CROSSFADE_SEC = 1.5;

/**
 * Pure helper that applies a smooth raised-cosine crossfade seam between tail and head
 * so an AudioBuffer loops seamlessly without audible clicks.
 */
export function applySeamlessLoopCrossfade(
  data: Float32Array,
  sampleRate: number,
  crossfadeSec: number = DEFAULT_CROSSFADE_SEC
): void {
  const len = data.length;
  const fadeSamples = Math.min(
    Math.floor(len * 0.25),
    Math.max(16, Math.round(crossfadeSec * sampleRate))
  );
  if (len <= fadeSamples * 2) return;

  for (let i = 0; i < fadeSamples; i += 1) {
    const t = i / fadeSamples;
    const wOut = 0.5 * (1 + Math.cos(Math.PI * t));
    const wIn = 0.5 * (1 - Math.cos(Math.PI * t));
    const tailIdx = len - fadeSamples + i;
    const blended = data[i] * wIn + data[tailIdx] * wOut;
    data[i] = blended;
  }
}

/**
 * Pure deterministic pseudo-random generator (mulberry32) so synthesized
 * ambient buffers sound natural and never depend on external audio files.
 */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTargetGain(volume: number, isMuted: boolean, isDucked: boolean): number {
  if (isMuted) return 0;
  const clamped = Math.max(0, Math.min(1, volume));
  return isDucked ? clamped * DUCK_MULTIPLIER : clamped;
}

/**
 * Renders one seamless stereo AudioBuffer for a built-in ambient preset using
 * OfflineAudioContext so real-time playback uses just a single looping source node
 * (~0% CPU and minimal battery draw on tablets).
 */
async function bakeAmbientPresetBuffer(
  presetId: AmbientPresetId,
  sampleRate: number
): Promise<AudioBuffer> {
  const meta = AMBIENT_PRESETS.find((p) => p.id === presetId) || AMBIENT_PRESETS[0];
  const length = Math.round(meta.durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);
  const buffer = offline.createBuffer(2, length, sampleRate);
  const rand = createSeededRandom(
    presetId === 'rain' ? 101 : presetId === 'ocean' ? 202 : presetId === 'warm_evening' ? 303 : 404
  );

  for (let ch = 0; ch < 2; ch += 1) {
    const out = buffer.getChannelData(ch);
    const phaseShift = ch === 0 ? 0 : Math.PI * 0.37;

    if (presetId === 'rain') {
      // Soft pink-ish filtered noise with subtle stereo decorrelation
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = rand() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        out[i] = (b0 + b1 + b2 + white * 0.025) * 0.65;
      }
    } else if (presetId === 'ocean') {
      // Slow surf envelope modulating warm brown-ish noise
      let last = 0;
      const waveFreq = 2 / meta.durationSec; // integer cycles for seamless loop
      for (let i = 0; i < length; i += 1) {
        const t = i / sampleRate;
        const white = rand() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        const swell = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * waveFreq * t + phaseShift), 1.6);
        out[i] = last * swell * 1.9;
      }
    } else if (presetId === 'warm_evening') {
      // Very gentle warm brown floor + distant soft shimmer
      let last = 0;
      const shimmerFreq = 1 / meta.durationSec;
      for (let i = 0; i < length; i += 1) {
        const t = i / sampleRate;
        const white = rand() * 2 - 1;
        last = (last + 0.015 * white) / 1.015;
        const breath = 0.72 + 0.28 * Math.sin(2 * Math.PI * shimmerFreq * t + phaseShift);
        out[i] = last * 1.45 * breath;
      }
    } else {
      // Soft harmonic focus pad (C-G-D-E quiet sine triad with integer-cycle LFOs)
      const freqs = ch === 0 ? [130.81, 196.0, 293.66] : [131.0, 196.3, 329.63];
      const lfoRate = 2 / meta.durationSec;
      for (let i = 0; i < length; i += 1) {
        const t = i / sampleRate;
        const drift = 0.76 + 0.24 * Math.sin(2 * Math.PI * lfoRate * t + phaseShift);
        let sample = 0;
        for (let k = 0; k < freqs.length; k += 1) {
          const weight = k === 0 ? 0.36 : k === 1 ? 0.24 : 0.14;
          sample += Math.sin(2 * Math.PI * freqs[k] * t + k * 0.7) * weight;
        }
        out[i] = sample * drift * 0.45;
      }
    }

    applySeamlessLoopCrossfade(out, sampleRate, DEFAULT_CROSSFADE_SEC);
  }

  return buffer;
}

/**
 * Single-buffer ambient player for reading & study focus.
 * Keeps at most ONE active AudioBuffer in memory, starts only after explicit user gesture,
 * supports smooth ducking for ReadAloudBar, and auto-pauses when the tab is hidden.
 */
class BufferedAmbientEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private activeBuffer: AudioBuffer | null = null;
  private activeId: string | null = null;
  private isPlaying = false;
  private isMuted = false;
  private isDucked = false;
  private volume = DEFAULT_VOLUME;
  private pausedByVisibility = false;
  private visibilityBound = false;
  private listeners = new Set<(snap: AmbientPlaybackSnapshot) => void>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = getTargetGain(this.volume, this.isMuted, this.isDucked);
      this.gainNode.connect(this.ctx.destination);
    }
    this.bindVisibilityListener();
    return this.ctx;
  }

  private bindVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isPlaying && this.ctx?.state === 'running') {
        this.pausedByVisibility = true;
        void this.ctx.suspend();
        this.emit();
      } else if (!document.hidden && this.pausedByVisibility && this.isPlaying && this.ctx) {
        this.pausedByVisibility = false;
        void this.ctx.resume();
        this.emit();
      }
    });
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private stopCurrentNode(releaseBuffer: boolean): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // node may already have stopped
      }
      this.sourceNode = null;
    }
    if (releaseBuffer) {
      this.activeBuffer = null;
      this.activeId = null;
    }
    this.isPlaying = false;
    this.pausedByVisibility = false;
  }

  private rampGain(): void {
    if (!this.ctx || !this.gainNode) return;
    const target = getTargetGain(this.volume, this.isMuted, this.isDucked);
    const now = this.ctx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setTargetAtTime(target, now, 0.14);
  }

  getSnapshot(): AmbientPlaybackSnapshot {
    return {
      activeId: this.activeId,
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      isDucked: this.isDucked,
      volume: this.volume,
      pausedByVisibility: this.pausedByVisibility,
    };
  }

  subscribe(listener: (snap: AmbientPlaybackSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Starts a built-in ambient preset (call from a user gesture handler).
   */
  async playPreset(presetId: AmbientPresetId): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Release previous ambient buffer immediately so memory holds only 1 track
    this.stopCurrentNode(true);
    const buffer = await bakeAmbientPresetBuffer(presetId, ctx.sampleRate);
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.connect(this.gainNode);
    node.start(0);

    this.activeBuffer = buffer;
    this.sourceNode = node;
    this.activeId = presetId;
    this.isPlaying = true;
    this.pausedByVisibility = false;
    this.rampGain();
    this.emit();
    return true;
  }

  /**
   * Loads and loops a safe local/bundled `.ogg`/`.opus`/`.wav` asset declared in `subject.yaml`.
   */
  async playCustomUrl(trackId: string, url: string): Promise<boolean> {
    if (!isSafeOfflineAssetUrl(url)) return false;
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    try {
      const response = await fetch(url);
      if (!response.ok) return false;
      const arrayBuf = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      for (let ch = 0; ch < decoded.numberOfChannels; ch += 1) {
        applySeamlessLoopCrossfade(decoded.getChannelData(ch), decoded.sampleRate, 0.8);
      }

      this.stopCurrentNode(true);
      const node = ctx.createBufferSource();
      node.buffer = decoded;
      node.loop = true;
      node.connect(this.gainNode);
      node.start(0);

      this.activeBuffer = decoded;
      this.sourceNode = node;
      this.activeId = trackId;
      this.isPlaying = true;
      this.pausedByVisibility = false;
      this.rampGain();
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  stop(): void {
    this.stopCurrentNode(true);
    this.emit();
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : DEFAULT_VOLUME));
    this.rampGain();
    this.emit();
  }

  setMuted(muted: boolean): void {
    this.isMuted = Boolean(muted);
    this.rampGain();
    this.emit();
  }

  /**
   * Gently ducks ambient loudness while ReadAloudBar / Web Speech API is active.
   */
  setDucking(active: boolean): void {
    if (this.isDucked === active) return;
    this.isDucked = active;
    this.rampGain();
    this.emit();
  }
}

export const bufferedAmbientEngine = new BufferedAmbientEngine();
