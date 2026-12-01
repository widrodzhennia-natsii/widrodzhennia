import { ActiveInstrumentTimbreId, PlannedInstrumentTimbreId } from '../musicTheory';

export const MAX_BUFFER_CACHE = 96;

export type PercussionBufferKind = 'strong' | 'weak' | 'sub' | 'tom_high' | 'tom_mid' | 'shaker';

export function resolveActiveTimbre(timbre?: PlannedInstrumentTimbreId): ActiveInstrumentTimbreId {
  if (
    timbre === 'marimba' ||
    timbre === 'plucked_bandura' ||
    timbre === 'bass_acoustic' ||
    timbre === 'bass_synth' ||
    timbre === 'flute_woodwind' ||
    timbre === 'brass_horn'
  ) {
    return timbre;
  }
  return 'piano';
}

export function buildSoftClipCurve(): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    // Gentle analog tanh soft-clipping prevents harsh digital peaks during chords
    curve[i] = Math.tanh(x * 1.15) / Math.tanh(1.15);
  }
  return curve;
}

/**
 * Removes DC offset and guarantees smooth raised-cosine zero endpoints at start and end.
 */
export function finalizeCleanBuffer(
  data: Float32Array,
  sampleRate: number,
  fadeInSec: number,
  fadeOutSec: number,
  targetRms: number
): void {
  const len = data.length;
  if (len < 8) return;

  let mean = 0;
  for (let i = 0; i < len; i += 1) {
    mean += data[i];
  }
  mean /= len;
  for (let i = 0; i < len; i += 1) {
    data[i] -= mean;
  }

  const fadeInSamples = Math.min(Math.floor(len * 0.2), Math.max(12, Math.round(fadeInSec * sampleRate)));
  const fadeOutSamples = Math.min(Math.floor(len * 0.55), Math.max(24, Math.round(fadeOutSec * sampleRate)));

  for (let i = 0; i < fadeInSamples; i += 1) {
    const w = 0.5 * (1 - Math.cos((Math.PI * i) / fadeInSamples));
    data[i] *= w;
  }
  for (let i = 0; i < fadeOutSamples; i += 1) {
    const idx = len - 1 - i;
    const w = 0.5 * (1 - Math.cos((Math.PI * i) / fadeOutSamples));
    data[idx] *= w;
  }

  data[0] = 0;
  data[len - 1] = 0;

  let sumSq = 0;
  for (let i = 0; i < len; i += 1) {
    sumSq += data[i] * data[i];
  }
  const rms = Math.sqrt(sumSq / len);
  if (rms > 1e-6) {
    let scale = targetRms / rms;
    let peak = 0;
    for (let i = 0; i < len; i += 1) {
      const a = Math.abs(data[i]);
      if (a > peak) peak = a;
    }
    if (peak * scale > 0.78) {
      scale = 0.78 / peak;
    }
    for (let i = 0; i < len; i += 1) {
      data[i] *= scale;
    }
  }
}

export function bakeNoteBuffer(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  timbre: ActiveInstrumentTimbreId = 'piano'
): AudioBuffer {
  const safeFreq = Math.max(80, Math.min(2600, freq));
  const safeDur = Math.max(0.22, Math.min(2.2, durationSec));
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.max(256, Math.round(safeDur * sampleRate));
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  const effectiveFreq =
    timbre === 'bass_acoustic' || timbre === 'bass_synth'
      ? Math.max(65, safeFreq * 0.5)
      : safeFreq;
  const nyquistLimit = sampleRate * 0.42;
  const pitchLoudnessScale = Math.min(1.2, Math.max(0.76, Math.pow(329.63 / effectiveFreq, 0.2)));

  if (timbre === 'marimba') {
    const hasOvertone = effectiveFreq * 3.98 < nyquistLimit;
    const has2nd = effectiveFreq * 2 < nyquistLimit;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      let sample = Math.sin(2 * Math.PI * effectiveFreq * t) * 0.88 * Math.exp(-t * 3.8);
      if (has2nd) {
        sample += Math.sin(2 * Math.PI * effectiveFreq * 2 * t) * 0.14 * Math.exp(-t * 9.5);
      }
      if (hasOvertone) {
        sample += Math.sin(2 * Math.PI * effectiveFreq * 3.98 * t) * 0.22 * Math.exp(-t * 36.0);
      }
      data[i] = sample * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.008, Math.min(0.14, safeDur * 0.45), 0.2 * pitchLoudnessScale);
  } else if (timbre === 'plucked_bandura') {
    const harmonics = [
      { mult: 1, amp: 0.65, damp: 1.5 },
      { mult: 2, amp: 0.34, damp: 2.9 },
      { mult: 3, amp: 0.18, damp: 4.6 },
      { mult: 4, amp: 0.09, damp: 7.2 },
      { mult: 5, amp: 0.04, damp: 10.5 },
    ].filter((h) => effectiveFreq * h.mult < nyquistLimit);

    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      let sample = 0;
      for (let h = 0; h < harmonics.length; h += 1) {
        const { mult, amp, damp } = harmonics[h];
        sample += Math.sin(2 * Math.PI * effectiveFreq * mult * t) * amp * Math.exp(-t * damp);
      }
      sample += Math.sin(2 * Math.PI * effectiveFreq * 2.5 * t) * 0.12 * Math.exp(-t * 42);
      data[i] = sample * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.006, Math.min(0.18, safeDur * 0.48), 0.21 * pitchLoudnessScale);
  } else if (timbre === 'bass_acoustic') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const fund = Math.sin(2 * Math.PI * effectiveFreq * t) * 0.85 * Math.exp(-t * 2.4);
      const h2 = Math.sin(2 * Math.PI * effectiveFreq * 2 * t) * 0.28 * Math.exp(-t * 5.2);
      const h3 = Math.sin(2 * Math.PI * effectiveFreq * 3 * t) * 0.1 * Math.exp(-t * 14.0);
      const pluck = Math.sin(2 * Math.PI * Math.min(540, effectiveFreq * 4) * t) * 0.14 * Math.exp(-t * 55);
      data[i] = (fund + h2 + h3 + pluck) * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.01, Math.min(0.15, safeDur * 0.4), 0.24 * pitchLoudnessScale);
  } else if (timbre === 'bass_synth') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const env = 1 - Math.exp(-t * 45);
      const tail = Math.exp(-t * 1.9);
      const s1 = Math.sin(2 * Math.PI * effectiveFreq * t) * 0.86;
      const s2 = Math.sin(2 * Math.PI * effectiveFreq * 2 * t) * 0.3 * Math.exp(-t * 3.5);
      const s3 = Math.sin(2 * Math.PI * effectiveFreq * 3 * t) * 0.08 * Math.exp(-t * 7.5);
      data[i] = (s1 + s2 + s3) * env * tail * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.012, Math.min(0.14, safeDur * 0.4), 0.24 * pitchLoudnessScale);
  } else if (timbre === 'flute_woodwind') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const attack = Math.min(1, t / 0.028);
      const vibrato = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t * 3);
      const sustain = Math.exp(-t * 0.65);
      const f = effectiveFreq * vibrato;
      const fund = Math.sin(2 * Math.PI * f * t) * 0.84;
      const h2 = Math.sin(2 * Math.PI * f * 2 * t) * 0.16;
      const h3 = Math.sin(2 * Math.PI * f * 3 * t) * 0.05;
      data[i] = (fund + h2 + h3) * attack * sustain * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.025, Math.min(0.18, safeDur * 0.42), 0.19 * pitchLoudnessScale);
  } else if (timbre === 'brass_horn') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const attack = Math.min(1, t / 0.036);
      const bloom = 0.6 + 0.4 * Math.min(1, t / 0.09);
      const sustain = Math.exp(-t * 0.85);
      const h1 = Math.sin(2 * Math.PI * effectiveFreq * t) * 0.68;
      const h2 = Math.sin(2 * Math.PI * effectiveFreq * 2 * t) * 0.34 * bloom;
      const h3 = Math.sin(2 * Math.PI * effectiveFreq * 3 * t) * 0.16 * bloom;
      const h4 = Math.sin(2 * Math.PI * effectiveFreq * 4 * t) * 0.06 * bloom;
      data[i] = (h1 + h2 + h3 + h4) * attack * sustain * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.028, Math.min(0.18, safeDur * 0.42), 0.21 * pitchLoudnessScale);
  } else {
    const harmonics = [
      { mult: 1, amp: 0.72, damp: 1.35 },
      { mult: 2, amp: 0.23, damp: 2.85 },
      { mult: 3, amp: 0.08, damp: 4.9 },
      { mult: 4, amp: 0.024, damp: 7.4 },
    ].filter((h) => effectiveFreq * h.mult < nyquistLimit);

    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const bodyEnv = 0.62 * Math.exp(-t * 1.35) + 0.38 * Math.exp(-t * 0.48);
      let sample = 0;
      for (let h = 0; h < harmonics.length; h += 1) {
        const { mult, amp, damp } = harmonics[h];
        sample += Math.sin(2 * Math.PI * effectiveFreq * mult * t) * amp * Math.exp(-t * damp);
      }
      data[i] = sample * bodyEnv * pitchLoudnessScale;
    }
    finalizeCleanBuffer(data, sampleRate, 0.011, Math.min(0.16, safeDur * 0.42), 0.2 * pitchLoudnessScale);
  }

  return buffer;
}

export function bakePercussionBuffer(ctx: AudioContext, kind: PercussionBufferKind): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const dur =
    kind === 'strong' ? 0.24 : kind === 'tom_mid' ? 0.2 : kind === 'tom_high' ? 0.16 : kind === 'weak' ? 0.14 : 0.095;
  const totalSamples = Math.round(dur * sampleRate);
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === 'strong') {
    let phaseMain = 0;
    let phaseHarm = 0;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const instFreq = 58 + 94 * Math.exp(-t * 28);
      phaseMain += (2 * Math.PI * instFreq) / sampleRate;
      phaseHarm += (2 * Math.PI * instFreq * 2.0) / sampleRate;
      const body = Math.sin(phaseMain) * Math.exp(-t * 13.5);
      const warm2nd = Math.sin(phaseHarm) * 0.24 * Math.exp(-t * 24);
      const malletTap = Math.sin(2 * Math.PI * 340 * t) * 0.2 * Math.exp(-t * 85);
      data[i] = body + warm2nd + malletTap;
    }
    finalizeCleanBuffer(data, sampleRate, 0.004, 0.055, 0.23);
  } else if (kind === 'tom_high' || kind === 'tom_mid') {
    const baseF = kind === 'tom_high' ? 165 : 115;
    let phase = 0;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const f = baseF + 70 * Math.exp(-t * 24);
      phase += (2 * Math.PI * f) / sampleRate;
      data[i] = (Math.sin(phase) + 0.22 * Math.sin(phase * 1.5)) * Math.exp(-t * 12);
    }
    finalizeCleanBuffer(data, sampleRate, 0.004, 0.05, 0.21);
  } else if (kind === 'shaker') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const env = Math.sin(Math.min(1, t / 0.02) * (Math.PI / 2)) * Math.exp(-t * 32);
      const cluster =
        Math.sin(2 * Math.PI * 2240 * t) * 0.45 +
        Math.sin(2 * Math.PI * 2970 * t) * 0.35 +
        Math.sin(2 * Math.PI * 3620 * t) * 0.25;
      data[i] = cluster * env;
    }
    finalizeCleanBuffer(data, sampleRate, 0.004, 0.03, 0.13);
  } else if (kind === 'weak') {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const p1 = Math.sin(2 * Math.PI * 690 * t) * Math.exp(-t * 26);
      const p2 = Math.sin(2 * Math.PI * 1190 * t) * 0.4 * Math.exp(-t * 42);
      const p3 = Math.sin(2 * Math.PI * 345 * t) * 0.28 * Math.exp(-t * 30);
      data[i] = p1 + p2 + p3;
    }
    finalizeCleanBuffer(data, sampleRate, 0.003, 0.04, 0.18);
  } else {
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const p1 = Math.sin(2 * Math.PI * 1080 * t) * Math.exp(-t * 46);
      const p2 = Math.sin(2 * Math.PI * 1620 * t) * 0.35 * Math.exp(-t * 68);
      data[i] = p1 + p2;
    }
    finalizeCleanBuffer(data, sampleRate, 0.0025, 0.03, 0.14);
  }

  return buffer;
}

export function bakeCueBuffer(ctx: AudioContext, kind: 'launch' | 'impact'): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const dur = kind === 'launch' ? 0.28 : 0.38;
  const totalSamples = Math.round(dur * sampleRate);
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  let phase = 0;
  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    if (kind === 'launch') {
      const f = 48 + 86 * Math.exp(-t * 14);
      phase += (2 * Math.PI * f) / sampleRate;
      data[i] = (Math.sin(phase) + 0.32 * Math.sin(phase * 2) * Math.exp(-t * 20)) * Math.exp(-t * 10.5);
    } else {
      const f = 36 + 58 * Math.exp(-t * 11);
      phase += (2 * Math.PI * f) / sampleRate;
      data[i] = (Math.sin(phase) + 0.38 * Math.sin(phase * 1.5) * Math.exp(-t * 16)) * Math.exp(-t * 8.2);
    }
  }

  finalizeCleanBuffer(data, sampleRate, 0.008, 0.07, 0.2);
  return buffer;
}
