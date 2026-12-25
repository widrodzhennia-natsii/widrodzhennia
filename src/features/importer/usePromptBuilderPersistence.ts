import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearViewDraft,
  loadViewDraft,
  saveViewDraft,
} from '../../core/storage/viewDraftPersistence';
import type { PromptComposeOptions } from '../author-studio/presets/promptSpecComposer';

export const PROMPT_BUILDER_DRAFT_KEY = 'nush_prompt_builder_draft_v1';
export const PROMPT_BUILDER_DRAFT_VERSION = 1;

export interface PromptBuilderDraft {
  options: PromptComposeOptions;
  activePresetId: string;
  isExpanded: boolean;
  showPreview: boolean;
  editedPromptText: string | null;
}

/**
 * Автозбереження виборів користувача у конструкторі промтів:
 * зберігає модулі, сюжетні прапорці, пресет, ручні правки та стан панелі,
 * із негайним flush на `visibilitychange → hidden` і кнопкою скидання.
 */
export function usePromptBuilderPersistence(
  defaultOptions: PromptComposeOptions,
  defaultExpanded: boolean,
  sanitizeLoadedOptions?: (merged: PromptComposeOptions) => PromptComposeOptions
) {
  const [loaded] = useState(() =>
    loadViewDraft<PromptBuilderDraft | null>(
      PROMPT_BUILDER_DRAFT_KEY,
      PROMPT_BUILDER_DRAFT_VERSION,
      null
    )
  );

  const [options, setOptions] = useState<PromptComposeOptions>(() => {
    const merged = loaded.value?.options
      ? { ...defaultOptions, ...loaded.value.options }
      : defaultOptions;
    return sanitizeLoadedOptions ? sanitizeLoadedOptions(merged) : merged;
  });
  const [activePresetId, setActivePresetId] = useState<string>(
    () => loaded.value?.activePresetId || 'custom'
  );
  const [isExpanded, setIsExpanded] = useState<boolean>(() =>
    typeof loaded.value?.isExpanded === 'boolean' ? loaded.value.isExpanded : defaultExpanded
  );
  const [showPreview, setShowPreview] = useState<boolean>(() =>
    typeof loaded.value?.showPreview === 'boolean' ? loaded.value.showPreview : true
  );
  const [editedPromptText, setEditedPromptText] = useState<string | null>(
    () => (typeof loaded.value?.editedPromptText === 'string' ? loaded.value.editedPromptText : null)
  );
  const [restoredAt, setRestoredAt] = useState<number | null>(loaded.restoredAt);

  const isDirtyRef = useRef(false);
  const latestRef = useRef<PromptBuilderDraft>({
    options,
    activePresetId,
    isExpanded,
    showPreview,
    editedPromptText,
  });
  latestRef.current = { options, activePresetId, isExpanded, showPreview, editedPromptText };

  const flushNow = useCallback(() => {
    if (!isDirtyRef.current) return;
    if (saveViewDraft(PROMPT_BUILDER_DRAFT_KEY, PROMPT_BUILDER_DRAFT_VERSION, latestRef.current)) {
      isDirtyRef.current = false;
    }
  }, []);

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
  }, []);

  useEffect(() => {
    if (!isDirtyRef.current) return;
    const timer = window.setTimeout(flushNow, 350);
    return () => window.clearTimeout(timer);
  }, [options, activePresetId, isExpanded, showPreview, editedPromptText, flushNow]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    const onExit = () => flushNow();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onExit);
    window.addEventListener('beforeunload', onExit);
    return () => {
      flushNow();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onExit);
      window.removeEventListener('beforeunload', onExit);
    };
  }, [flushNow]);

  const resetToDefaults = useCallback((freshOptions: PromptComposeOptions) => {
    isDirtyRef.current = false;
    clearViewDraft(PROMPT_BUILDER_DRAFT_KEY);
    setRestoredAt(null);
    setActivePresetId('custom');
    setEditedPromptText(null);
    setOptions(freshOptions);
  }, []);

  return {
    options,
    setOptions: (updater: React.SetStateAction<PromptComposeOptions>) => {
      markDirty();
      setOptions(updater);
    },
    activePresetId,
    setActivePresetId: (val: React.SetStateAction<string>) => {
      markDirty();
      setActivePresetId(val);
    },
    isExpanded,
    setIsExpanded: (val: React.SetStateAction<boolean>) => {
      markDirty();
      setIsExpanded(val);
    },
    showPreview,
    setShowPreview: (val: React.SetStateAction<boolean>) => {
      markDirty();
      setShowPreview(val);
    },
    editedPromptText,
    setEditedPromptText: (val: React.SetStateAction<string | null>) => {
      markDirty();
      setEditedPromptText(val);
    },
    restoredAt,
    resetToDefaults,
    flushNow,
  };
}
