/**
 * Dedicated Musical & Exercise Audio Synthesizer (`MusicalSynthEngine`)
 *
 * - 24-voice polyphonic pool (`SynthVoicePool`) with smooth exponential damping.
 * - Master Signal Chain: Voice Sum -> DC-Block HPF (38 Hz) -> Warm Body EQ (250 Hz)
 *   -> Anti-Hiss LPF (4800 Hz) -> Soft-Clipper Saturation Guard -> DynamicsCompressor -> Smoothed Master Gain.
 * - Pre-baked 32-bit float AudioBuffers via `synthBufferFactory` with 96-entry LRU note cache.
 */

import { PlannedInstrumentTimbreId } from './musicTheory';
import {
  MAX_BUFFER_CACHE,
  PercussionBufferKind,
  bakeCueBuffer,
  bakeNoteBuffer,
  bakePercussionBuffer,
  buildSoftClipCurve,
  resolveActiveTimbre,
} from './synth/synthBufferFactory';
import {
  MusicalVoiceGroup,
  PercussionKind,
  SynthVoicePool,
} from './synth/synthVoiceQueue';

export type { MusicalVoiceGroup, PercussionKind };

class MusicalSynthEngine {
  private ctx: AudioContext | null = null;
  private voiceSumBus: GainNode | null = null;
  private masterGain: GainNode | null = null;

  private isMuted = false;
  private volume = 0.75;

  private noteBufferCache: Map<string, AudioBuffer> = new Map();
  private percussionBuffers: Map<string, AudioBuffer> = new Map();
  private cueBuffers: Map<'launch' | 'impact', AudioBuffer> = new Map();
  private voicePool = new SynthVoicePool();

  public setVolume(volume: number): void {
    const safeVol = Math.min(1, Math.max(0, Number(volume)));
    this.volume = Number.isFinite(safeVol) ? safeVol : 0.75;
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.getMasterTargetGain();
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.getMasterTargetGain();
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
    if (this.isMuted) {
      this.stopAll();
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  /** Returns the current AudioContext time when active, useful for Web Audio lookahead scheduling. */
  public getAudioTime(): number | null {
    const ctx = this.ensureMasterBus();
    return ctx ? ctx.currentTime : null;
  }

  private getMasterTargetGain(): number {
    return Math.max(0.0, Math.min(1.0, this.volume)) * 0.76;
  }

  private ensureMasterBus(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.voiceSumBus || !this.masterGain) {
      const ctx = this.ctx;
      const sumBus = ctx.createGain();
      sumBus.gain.setValueAtTime(1.0, ctx.currentTime);

      const dcBlockHpf = ctx.createBiquadFilter();
      dcBlockHpf.type = 'highpass';
      dcBlockHpf.frequency.setValueAtTime(38, ctx.currentTime);
      dcBlockHpf.Q.setValueAtTime(0.707, ctx.currentTime);

      const warmBodyEq = ctx.createBiquadFilter();
      warmBodyEq.type = 'peaking';
      warmBodyEq.frequency.setValueAtTime(250, ctx.currentTime);
      warmBodyEq.Q.setValueAtTime(0.8, ctx.currentTime);
      warmBodyEq.gain.setValueAtTime(1.5, ctx.currentTime);

      const antiHissLpf = ctx.createBiquadFilter();
      antiHissLpf.type = 'lowpass';
      antiHissLpf.frequency.setValueAtTime(4800, ctx.currentTime);
      antiHissLpf.Q.setValueAtTime(0.65, ctx.currentTime);

      const softClipper = ctx.createWaveShaper();
      softClipper.curve = buildSoftClipCurve();
      softClipper.oversample = '2x';

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(20, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
      compressor.attack.setValueAtTime(0.008, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(
        this.isMuted ? 0 : this.getMasterTargetGain(),
        ctx.currentTime
      );

      sumBus.connect(dcBlockHpf);
      dcBlockHpf.connect(warmBodyEq);
      warmBodyEq.connect(antiHissLpf);
      antiHissLpf.connect(softClipper);
      softClipper.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);

      this.voiceSumBus = sumBus;
      this.masterGain = master;
    }

    return this.ctx;
  }

  private getOrBakeNoteBuffer(
    ctx: AudioContext,
    freq: number,
    durationSec: number,
    timbre = resolveActiveTimbre(undefined)
  ): AudioBuffer {
    const safeFreq = Math.max(80, Math.min(2600, freq));
    const safeDur = Math.max(0.22, Math.min(2.2, durationSec));
    const key = `${timbre}_${Math.round(safeFreq * 100)}_${Math.round(safeDur * 1000)}`;

    const existing = this.noteBufferCache.get(key);
    if (existing) {
      this.noteBufferCache.delete(key);
      this.noteBufferCache.set(key, existing);
      return existing;
    }

    const buffer = bakeNoteBuffer(ctx, safeFreq, safeDur, timbre);
    if (this.noteBufferCache.size >= MAX_BUFFER_CACHE) {
      const oldestKey = this.noteBufferCache.keys().next().value;
      if (oldestKey !== undefined) this.noteBufferCache.delete(oldestKey);
    }
    this.noteBufferCache.set(key, buffer);
    return buffer;
  }

  private getOrBakePercussionBuffer(ctx: AudioContext, kind: PercussionBufferKind): AudioBuffer {
    const cached = this.percussionBuffers.get(kind);
    if (cached) return cached;
    const buffer = bakePercussionBuffer(ctx, kind);
    this.percussionBuffers.set(kind, buffer);
    return buffer;
  }

  private getOrBakeCueBuffer(ctx: AudioContext, kind: 'launch' | 'impact'): AudioBuffer {
    const cached = this.cueBuffers.get(kind);
    if (cached) return cached;
    const buffer = bakeCueBuffer(ctx, kind);
    this.cueBuffers.set(kind, buffer);
    return buffer;
  }

  public warmupScale(
    frequencies: number[],
    noteDurationSec: number,
    timbre?: PlannedInstrumentTimbreId
  ): void {
    const ctx = this.ensureMasterBus();
    if (!ctx) return;
    const resolvedTimbre = resolveActiveTimbre(timbre);
    try {
      frequencies.forEach((f) => this.getOrBakeNoteBuffer(ctx, f, noteDurationSec, resolvedTimbre));
      this.getOrBakePercussionBuffer(ctx, 'strong');
      this.getOrBakePercussionBuffer(ctx, 'weak');
      this.getOrBakePercussionBuffer(ctx, 'sub');
    } catch {
      // Safe no-op
    }
  }

  public playAuditionNote(
    freq: number,
    durationSec = 0.72,
    timbre?: PlannedInstrumentTimbreId
  ): void {
    if (this.isMuted || this.volume <= 0.01) return;
    const ctx = this.ensureMasterBus();
    if (!ctx || !this.voiceSumBus) return;

    const resolvedTimbre = resolveActiveTimbre(timbre);
    const naturalDur = Math.max(0.68, durationSec);
    const buffer = this.getOrBakeNoteBuffer(ctx, freq, naturalDur, resolvedTimbre);
    this.voicePool.enqueueBuffer(ctx, this.voiceSumBus, buffer, 'audition', {
      gainMultiplier: 0.88,
    });
  }

  public scheduleSequenceNote(
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    opts?: { absoluteAudioTime?: number; timbre?: PlannedInstrumentTimbreId; gainScale?: number }
  ): void {
    if (this.isMuted || this.volume <= 0.01) return;
    const ctx = this.ensureMasterBus();
    if (!ctx || !this.voiceSumBus) return;

    const resolvedTimbre = resolveActiveTimbre(opts?.timbre);
    const buffer = this.getOrBakeNoteBuffer(ctx, freq, durationSec, resolvedTimbre);
    this.voicePool.enqueueBuffer(ctx, this.voiceSumBus, buffer, 'sequence', {
      absoluteAudioTime: opts?.absoluteAudioTime,
      startOffsetSec,
      gainMultiplier: opts?.gainScale ?? 0.9,
    });
  }

  public schedulePercussion(
    kind: PercussionKind,
    startOffsetSec = 0,
    opts?: { absoluteAudioTime?: number; gainScale?: number }
  ): void {
    if (kind === 'rest' || this.isMuted || this.volume <= 0.01) return;
    const ctx = this.ensureMasterBus();
    if (!ctx || !this.voiceSumBus) return;
    const buffer = this.getOrBakePercussionBuffer(ctx, kind);
    const baseGain = kind === 'strong' ? 0.95 : kind === 'weak' ? 0.84 : 0.65;
    this.voicePool.enqueueBuffer(ctx, this.voiceSumBus, buffer, 'percussion', {
      absoluteAudioTime: opts?.absoluteAudioTime,
      startOffsetSec,
      gainMultiplier: baseGain * (opts?.gainScale ?? 1.0),
    });
  }

  public playExerciseCue(kind: 'launch' | 'impact'): void {
    if (this.isMuted || this.volume <= 0.01) return;
    const ctx = this.ensureMasterBus();
    if (!ctx || !this.voiceSumBus) return;
    const buffer = this.getOrBakeCueBuffer(ctx, kind);
    this.voicePool.enqueueBuffer(ctx, this.voiceSumBus, buffer, 'cue', { gainMultiplier: 0.88 });
  }

  public stopGroup(group: MusicalVoiceGroup): void {
    this.voicePool.stopGroup(this.ctx, group);
  }

  public stopAll(): void {
    this.voicePool.stopAll(this.ctx);
  }
}

export const musicalSynth = new MusicalSynthEngine();
