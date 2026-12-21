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

  const [replayNonce, setReplayNonce] = useState(0);
  const shouldRevealGradually =
    replayNonce > 0 || (!instantReveal && dialogueRevealWithSound);

  const [displayedText, setDisplayedText] = useState(
    shouldRevealGradually ? '' : typewriterPlainText
  );
  const [isTyping, setIsTyping] = useState(shouldRevealGradually);
  const [isComplete, setIsComplete] = useState(!shouldRevealGradually);
  const [resolvedAvatarUrl, setResolvedAvatarUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    setReplayNonce(0);
  }, [typewriterPlainText, instantReveal]);

  // Typewriter effect types clean plain text (never raw {{widget}} or [[tag]] syntax)
  // Bypassed when instantReveal=true or dialogueRevealWithSound=false unless user explicitly triggers replay.
  useEffect(() => {
    if (!shouldRevealGradually) {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
      setDisplayedText(typewriterPlainText);
      setIsTyping(false);
      setIsComplete(true);
      return;
    }

    setDisplayedText('');
    setIsTyping(true);
    setIsComplete(false);

    let charIdx = 0;

    const runTypewriter = () => {
      if (charIdx < typewriterPlainText.length) {
        const nextChar = typewriterPlainText.charAt(charIdx);
        setDisplayedText((prev) => prev + nextChar);

        const isVowel = /[аоуіеиєюяїє]/i.test(nextChar);
        if (dialogueRevealWithSound && (isVowel || charIdx % 2 === 0)) {
          speechAudio.playSyllable(nextChar, speaker, emote);
        }

        charIdx++;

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
        setIsTyping(false);
        setIsComplete(true);
      }
    };

    timerRef.current = setTimeout(runTypewriter, typingSpeed);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
    };
  }, [
    typewriterPlainText,
    typingSpeed,
    speaker,
    emote,
    shouldRevealGradually,
    dialogueRevealWithSound,
    replayNonce,
  ]);

  const handleSkipOrNext = () => {
    if (!isComplete) {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechAudio.stop();
      setDisplayedText(typewriterPlainText);
      setIsTyping(false);
      setIsComplete(true);
    } else {
      speechAudio.stop();
      onNext();
    }
  };

  const handleReplayWithEffects = () => {
    if (!dialogueRevealWithSound) {
      setDialogueRevealWithSound(true);
    }
    setReplayNonce((n) => n + 1);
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

        {/* Text Container */}
        <div className="space-y-2 flex-prose-safe">
          <div className="reading-focus-item p-3.5 sm:p-4 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-xs">
            {isComplete ? (
              <div className="text-sm font-semibold text-[var(--text)] leading-relaxed">
                <RichBlockText text={interpolatedText} vars={vars} interactiveWidgets={true} />
              </div>
            ) : (
              <div>
                <span className="sr-only-summary">
                  {speaker}: {typewriterPlainText}
                </span>
                <p
                  aria-hidden="true"
                  className="text-sm font-semibold text-[var(--text)] leading-relaxed whitespace-pre-wrap"
                >
                  {displayedText}
                  {isTyping && <span className="font-bold text-[var(--accent)]">|</span>}
                </p>
              </div>
            )}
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
