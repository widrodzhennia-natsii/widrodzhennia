import { z } from 'zod';

/**
 * Optional declarative subject-level media pack (`subject.yaml`):
 * - `cast`: reusable character SVG avatars with moods for DialogueCard, illustrations, and games
 * - `audio`: optional custom ambient loops / short SFX assets in `assets/audio/`
 * - `backdrop`: optional one-shot zero-CPU Canvas backdrop style for the subject hub header
 *
 * Missing fields never break or degrade regular lessons.
 */

export const CharacterMoodSchema = z.enum(['idle', 'happy', 'think', 'warn']);
export type CharacterMood = z.infer<typeof CharacterMoodSchema>;

export const SubjectCharacterSpecSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  role: z.string().max(120).optional(),
  moods: z
    .object({
      idle: z.string().min(1).optional(),
      happy: z.string().min(1).optional(),
      think: z.string().min(1).optional(),
      warn: z.string().min(1).optional(),
    })
    .default({}),
});
export type SubjectCharacterSpec = z.infer<typeof SubjectCharacterSpecSchema>;

export const SubjectAudioTrackKindSchema = z.enum(['ambient', 'sfx']);
export type SubjectAudioTrackKind = z.infer<typeof SubjectAudioTrackKindSchema>;

export const SubjectAudioTrackSpecSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  kind: SubjectAudioTrackKindSchema,
  src: z.string().min(1),
  defaultVolume: z.number().min(0).max(1).optional(),
});
export type SubjectAudioTrackSpec = z.infer<typeof SubjectAudioTrackSpecSchema>;

export const SubjectBackdropStyleSchema = z.enum([
  'topographic',
  'constellation',
  'paper_grain',
  'waves',
]);
export type SubjectBackdropStyle = z.infer<typeof SubjectBackdropStyleSchema>;

export const SubjectBackdropSpecSchema = z.object({
  enabled: z.boolean().optional(),
  style: SubjectBackdropStyleSchema.optional(),
  opacity: z.number().min(0.02).max(0.35).optional(),
});
export type SubjectBackdropSpec = z.infer<typeof SubjectBackdropSpecSchema>;

export const SubjectMediaPackSchema = z.object({
  cast: z.array(SubjectCharacterSpecSchema).optional(),
  audio: z.array(SubjectAudioTrackSpecSchema).optional(),
  backdrop: SubjectBackdropSpecSchema.optional(),
});
export type SubjectMediaPack = z.infer<typeof SubjectMediaPackSchema>;
