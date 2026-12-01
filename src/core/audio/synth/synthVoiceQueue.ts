import { RhythmBeatType } from '../musicTheory';

export type MusicalVoiceGroup = 'audition' | 'sequence' | 'percussion' | 'cue';
export type PercussionKind = RhythmBeatType | 'tom_high' | 'tom_mid' | 'shaker';

export interface ActiveVoice {
  id: number;
  group: MusicalVoiceGroup;
  source: AudioBufferSourceNode;
  voiceGain: GainNode;
  endsAt: number;
  isDamping: boolean;
}

export const MAX_VOICES = 24;

export class SynthVoicePool {
  private voiceQueue: ActiveVoice[] = [];
  private nextVoiceId = 1;

  private pruneEndedVoices(now: number): void {
    this.voiceQueue = this.voiceQueue.filter((v) => v.endsAt > now - 0.02);
  }

  /**
   * Uses true exponential damping (`setTargetAtTime`) so stopped voices never create
   * phase discontinuities or linear-ramp boundary clicks.
   */
  public smoothDampVoice(ctx: AudioContext, voice: ActiveVoice, timeConstantSec = 0.042): void {
    if (voice.isDamping) return;
    voice.isDamping = true;
    const now = ctx.currentTime;
    const g = voice.voiceGain.gain;

    try {
      const paramWithHold = g as AudioParam & { cancelAndHoldAtTime?: (t: number) => void };
      if (typeof paramWithHold.cancelAndHoldAtTime === 'function') {
        paramWithHold.cancelAndHoldAtTime(now);
      } else {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
      }
      g.setTargetAtTime(0, now, timeConstantSec);
      const stopAt = now + timeConstantSec * 5.0; // ~99.3% silent
      voice.source.stop(stopAt);
      voice.endsAt = Math.min(voice.endsAt, stopAt);
    } catch {
      // Already ended
    }
  }

  public enqueueBuffer(
    ctx: AudioContext,
    voiceSumBus: GainNode,
    buffer: AudioBuffer,
    group: MusicalVoiceGroup,
    opts?: { absoluteAudioTime?: number; startOffsetSec?: number; gainMultiplier?: number }
  ): void {
    const now = ctx.currentTime;
    this.pruneEndedVoices(now);

    while (this.voiceQueue.length >= MAX_VOICES) {
      const oldest = this.voiceQueue.find((v) => !v.isDamping) || this.voiceQueue[0];
      if (!oldest) break;
      this.smoothDampVoice(ctx, oldest, 0.03);
      this.voiceQueue = this.voiceQueue.filter((v) => v.id !== oldest.id);
    }

    try {
      const startTime =
        opts?.absoluteAudioTime !== undefined
          ? Math.max(now + 0.004, opts.absoluteAudioTime)
          : now + Math.max(0.006, (opts?.startOffsetSec ?? 0) + 0.006);
      const endsAt = startTime + buffer.duration + 0.02;
      const targetGain = opts?.gainMultiplier ?? 0.92;

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.setValueAtTime(0.0001, startTime);
      voiceGain.gain.linearRampToValueAtTime(targetGain, startTime + 0.006);

      source.connect(voiceGain);
      voiceGain.connect(voiceSumBus);

      const voiceId = this.nextVoiceId++;
      const voice: ActiveVoice = {
        id: voiceId,
        group,
        source,
        voiceGain,
        endsAt,
        isDamping: false,
      };

      this.voiceQueue.push(voice);
      source.onended = () => {
        try {
          source.disconnect();
          voiceGain.disconnect();
        } catch {
          // ignore
        }
        this.voiceQueue = this.voiceQueue.filter((v) => v.id !== voiceId);
      };

      source.start(startTime);
    } catch {
      // Ignore autoplay blocks
    }
  }

  public stopGroup(ctx: AudioContext | null, group: MusicalVoiceGroup): void {
    if (!ctx) return;
    this.voiceQueue.forEach((v) => {
      if (v.group === group) {
        this.smoothDampVoice(ctx, v, 0.042);
      }
    });
  }

  public stopAll(ctx: AudioContext | null): void {
    if (!ctx) return;
    this.voiceQueue.forEach((v) => {
      this.smoothDampVoice(ctx, v, 0.042);
    });
  }
}
