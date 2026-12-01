import React, { useEffect, useRef } from 'react';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { soundEngine } from '../../services/soundEngineService';

function isEditableTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return true;
  if (tag === 'input') {
    const type = (el as HTMLInputElement).type;
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'file', 'color', 'hidden'].includes(type);
  }
  return el.isContentEditable;
}

/**
 * Global Typing Audio Bridge:
 * - Listens to `beforeinput` / `input` (NEVER `keyup`) so physical & Android/iOS touch keyboards behave identically.
 * - Deduplicates within a 10ms tick to prevent double-ticks on IME/autocomplete/swipe.
 * - Respects `calmMode`, global mute, and suspends audio context immediately on blur or tab hide.
 */
export const TypingAudioBridge: React.FC = () => {
  const typingAudioEnabled = useSettingsStore((s) => s.typingAudioEnabled);
  const calmMode = useComfortStore((s) => s.calmMode);
  const lastFiredTsRef = useRef<number>(0);

  useEffect(() => {
    if (!typingAudioEnabled || calmMode) {
      soundEngine.suspendIfIdle();
      return;
    }

    const triggerTick = (kind: 'char' | 'backspace' | 'enter') => {
      if (document.visibilityState === 'hidden') return;
      if (soundEngine.getIsMuted()) return;
      const now = performance.now();
      if (now - lastFiredTsRef.current < 12) return;
      lastFiredTsRef.current = now;
      soundEngine.playTypingTick(kind);
    };

    const handleBeforeInput = (ev: InputEvent) => {
      if (!isEditableTypingTarget(ev.target)) return;
      const inputType = ev.inputType || '';
      if (inputType.startsWith('delete')) {
        triggerTick('backspace');
      } else if (inputType === 'insertLineBreak' || inputType === 'insertParagraph') {
        triggerTick('enter');
      } else if (inputType.startsWith('insert')) {
        triggerTick('char');
      }
    };

    const handleInput = (ev: Event) => {
      if (!isEditableTypingTarget(ev.target)) return;
      const ie = ev as InputEvent;
      const inputType = ie.inputType || '';
      if (inputType.startsWith('delete')) {
        triggerTick('backspace');
      } else {
        triggerTick('char');
      }
    };

    const handleFocusOut = () => {
      if (!isEditableTypingTarget(document.activeElement)) {
        soundEngine.suspendIfIdle();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        soundEngine.suspendIfIdle();
      }
    };

    document.addEventListener('beforeinput', handleBeforeInput as EventListener, { passive: true });
    document.addEventListener('input', handleInput, { passive: true });
    document.addEventListener('focusout', handleFocusOut, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('beforeinput', handleBeforeInput as EventListener);
      document.removeEventListener('input', handleInput);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      soundEngine.suspendIfIdle();
    };
  }, [typingAudioEnabled, calmMode]);

  return null;
};
