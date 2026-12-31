import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { speechAudio } from '../../core/audio/formant-synth';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { ContentResolver } from '../../core/ingestion/content-resolver';
import { RichBlockText } from '../../components/ui/RichBlockText';
import { Button } from '../../components/ui/Button';
import { ReadAloudBar } from '../../components/comfort/ReadAloudBar';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { VarMap, interpolateVarTemplate } from '../../core/vars/var-engine';
import { isExternalOrUnsafeUrl } from '../../core/ingestion/canvasGameSanitizer';
import { segmentGraphemes } from '../../components/ui/richtext/inlineReveal';

interface DialogueCardProps {
  sourceId?: string;
  speaker: string;
  avatar: string;
  text: string;
  emote?: 'idea' | 'sweat' | 'question' | 'joy';
  vars?: VarMap;
  onNext: () => void;
  isLastStep?: boolean;
  instantReveal?: boolean;
  hideActionRow?: boolean;
}

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const DialogueCard: React.FC<DialogueCardProps> = ({
  sourceId,
  speaker,
  avatar,
  text,
  emote,
  vars,
  onNext,
  isLastStep = false,
  instantReveal = false,
  hideActionRow = false,
}) => {
  const autoId = useId();
  const resolvedSourceId = sourceId || `dialogue_${autoId}`;
  const typingSpeed = useSettingsStore((s) => s.typingSpeedMs);
  const dialogueRevealWithSound = useComfortStore((s) => s.dialogueRevealWithSound);
  const setDialogueRevealWithSound = useComfortStore((s) => s.setDialogueRevealWithSound);

  const interpolatedText = useMemo(
    () => (vars ? interpolateVarTemplate(text, vars) : text),
    [text, vars]
  );
  const typewriterPlainText = useMemo(
    () => stripInlineMarkup(interpolatedText),
    [interpolatedText]
  );
  const plainGraphemes = useMemo(
    () => segmentGraphemes(typewriterPlainText),
    [typewriterPlainText]
  );
  const totalGraphemes = plainGraphemes.length;

  const [replayState, setReplayState] = useState<{ textKey: string; nonce: number }>({
    textKey: interpolatedText,
    nonce: 0,
  });
  const activeReplayNonce = replayState.textKey === interpolatedText ? replayState.nonce : 0;

  const prefersReducedMotion = detectReducedMotion();
  const shouldRevealGradually =
    !prefersReducedMotion &&
    (activeReplayNonce > 0 || (!instantReveal && dialogueRevealWithSound));

  // Keyed completion and cursor state prevent a 1-frame stale flash when `text`
  // changes without remounting DialogueCard via a React `key`.
  const revealKey = `${interpolatedText}::${instantReveal ? '1' : '0'}::${activeReplayNonce}`;
  const [completedKey, setCompletedKey] = useState<string | null>(
    shouldRevealGradually ? null : revealKey
  );
  const [typedState, setTypedState] = useState<{ key: string; count: number }>({
    key: revealKey,
    count: shouldRevealGradually ? 0 : totalGraphemes,
  });
  const [resolvedAvatarUrl, setResolvedAvatarUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isComplete = !shouldRevealGradually || completedKey === revealKey;
  const isTyping = shouldRevealGradually && !isComplete;
  const revealedChars = isComplete
    ? totalGraphemes
    : typedState.key === revealKey
    ? typedState.count
    : 0;

  const hasUnsafeAvatarUrl = Boolean(avatar && isExternalOrUnsafeUrl(avatar));
  const isImageAvatar = Boolean(
    avatar &&
      !hasUnsafeAvatarUrl &&
      (avatar.includes('.') ||
        avatar.startsWith('data:image/') ||
        avatar.startsWith('blob:') ||
        avatar.startsWith('/'))
  );

  useEffect(() => {
    if (isImageAvatar) {
      ContentResolver.resolveAssetUrl(avatar).then((url) => {
        setResolvedAvatarUrl(url || null);
      });
    } else {
      setResolvedAvatarUrl(null);
    }
  }, [avatar, isImageAvatar]);

  // Progressive reveal drives sound + pacing while RichBlockText keeps one unified DOM tree.
  useEffect(() => {
    if (!shouldRevealGradually) {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
      setTypedState({ key: revealKey, count: totalGraphemes });
      setCompletedKey(revealKey);
      return;
    }

    setTypedState({ key: revealKey, count: 0 });
    setCompletedKey(null);

    let charIdx = 0;

    const runTypewriter = () => {
      if (charIdx < totalGraphemes) {
        const nextChar = plainGraphemes[charIdx];
        const nextCount = charIdx + 1;
        setTypedState({ key: revealKey, count: nextCount });

        const isVowel = /[аоуіеиєюяїє]/i.test(nextChar);
        if (dialogueRevealWithSound && (isVowel || charIdx % 2 === 0)) {
          speechAudio.playSyllable(nextChar, speaker, emote);
        }

        charIdx = nextCount;

        let delay = typingSpeed;
        if (/[.,;—\-]/.test(nextChar)) {
          delay = typingSpeed + 160;
        } else if (/[.!?:]/.test(nextChar)) {
          delay = typingSpeed + 300;
        } else if (nextChar === ' ') {
          delay = typingSpeed + 80;
        }

        timerRef.current = setTimeout(runTypewriter, delay);
      } else {
        setCompletedKey(revealKey);
      }
    };

    timerRef.current = setTimeout(runTypewriter, typingSpeed);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
    };
  }, [
    revealKey,
    plainGraphemes,
    totalGraphemes,
    typingSpeed,
    speaker,
    emote,
    shouldRevealGradually,
    dialogueRevealWithSound,
  ]);

  const handleSkipOrNext = () => {
    if (!isComplete) {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
      setTypedState({ key: revealKey, count: totalGraphemes });
      setCompletedKey(revealKey);
    } else {
      speechAudio.stop();
      onNext();
    }
  };

  const handleReplayWithEffects = () => {
    if (!dialogueRevealWithSound) {
      setDialogueRevealWithSound(true);
    }
    setReplayState((prev) => ({
      textKey: interpolatedText,
      nonce: prev.textKey === interpolatedText ? prev.nonce + 1 : 1,
    }));
  };

  const getEmoteIcon = () => {
    switch (emote) {
      case 'idea':
        return '💡';
      case 'sweat':
        return '💧';
      case 'question':
        return '❓';
      case 'joy':
        return '✨';
      default:
        return null;
    }
  };

  const emoteIcon = getEmoteIcon();

  return (
    <div className="card space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)] min-w-0 max-w-full">
        <span className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide truncate">
          💬 {speaker}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <ReadAloudBar
            sourceId={resolvedSourceId}
            text={`${speaker}. ${typewriterPlainText}`}
            showRevealWithSoundButton={true}
            isRevealWithSoundActive={isTyping || dialogueRevealWithSound}
            onReplayRevealWithSound={handleReplayWithEffects}
          />
          {!isComplete && (
            <Button type="button" variant="outline" size="sm" onClick={handleSkipOrNext}>
              ⏩ Пропустити
            </Button>
          )}
        </div>
      </div>

      {/* Main Dialogue Content */}
      <div className="flex flex-wrap gap-3.5 sm:gap-4 items-start">
        {/* Strictly Stationary Avatar Frame; ONLY inner sprite animates while speaking */}
        <div className="relative shrink-0">
          <div className="dialogue-avatar-frame text-3xl">
            <span className={`dialogue-sprite-inner ${isTyping ? 'sprite-speaking' : ''}`}>
              {isImageAvatar && resolvedAvatarUrl ? (
                <img
                  src={resolvedAvatarUrl}
                  alt={speaker}
                  className="w-full h-full object-cover"
                />
              ) : hasUnsafeAvatarUrl ? (
                '👤'
              ) : (
                avatar || '👤'
              )}
            </span>
          </div>

          {emoteIcon && (
            <div key={`${speaker}-${emote}`} className="emote-bubble-anchor emote-bubble-pop" aria-hidden="true">
              {emoteIcon}
            </div>
          )}
        </div>

        {/* Unified RichBlockText tree: identical DOM during typing and after completion */}
        <div className="space-y-2 flex-prose-safe">
          <div className="reading-focus-item p-3.5 sm:p-4 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-xs">
            {!isComplete ? (
              <span key="sr" className="sr-only-summary">
                {speaker}: {typewriterPlainText}
              </span>
            ) : null}
            <div
              key="body"
              aria-hidden={!isComplete || undefined}
              className="text-sm font-semibold text-[var(--text)] leading-relaxed"
            >
              <RichBlockText
                text={interpolatedText}
                vars={vars}
                interactiveWidgets={isComplete}
                revealCharCount={isComplete ? undefined : revealedChars}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Button */}
      {!hideActionRow && (
        <div className="pt-3 border-t border-[var(--border)] flex justify-end">
          <Button type="button" variant="primary" size="md" onClick={handleSkipOrNext}>
            {isLastStep ? '🎉 Завершити епізод' : '▶ Продовжити квест'}
          </Button>
        </div>
      )}
    </div>
  );
};
