import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { AUDIOBOOK_CATALOG, AudiobookWork } from './audiobookCatalog';
import { AudiobookSpeed, useAudiobookStore } from './useAudiobookStore';
import { formatBytesCompact } from '../../services/storageQuotaService';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { systemSpeechService } from '../../core/audio/systemSpeechService';
import { LocalAudioPackExporter } from '../audio/LocalAudioPackExporter';

interface AudiobookLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SPEED_OPTIONS: AudiobookSpeed[] = [0.75, 1, 1.15, 1.25, 1.5];

function formatTimeSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AudiobookLibraryModal: React.FC<AudiobookLibraryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    activeTrackId,
    setActiveTrackId,
    positionsByTrack,
    setTrackPosition,
    playbackSpeed,
    setPlaybackSpeed,
    autoScrollWithAudio,
    setAutoScrollWithAudio,
    isDictationMode,
    setDictationMode,
    dictationPauseSec,
    setDictationPauseSec,
    cachedTracks,
    totalCachedBytes,
    refreshCacheMeta,
    loadBundledSampleTrack,
    attachUserAudioFile,
    getCachedTrackBlob,
    removeCachedTrack,
    clearAllAudioCache,
  } = useAudiobookStore();

  const { calmMode } = useComfortStore();
  const { notify } = useFeedbackStore();

  const [categoryFilter, setCategoryFilter] = useState<
    'all' | AudiobookWork['category']
  >('all');
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isLoadingSample, setIsLoadingSample] = useState<boolean>(false);
  const [dictationIdx, setDictationIdx] = useState<number>(0);
  const [isDictationRunning, setIsDictationRunning] = useState<boolean>(false);
  const [isDictationPausedWait, setIsDictationPausedWait] = useState<boolean>(false);
  const [showPackExporter, setShowPackExporter] = useState<boolean>(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const paraRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const autoPlayAfterLoadRef = useRef<boolean>(false);
  const audioDictationTimerRef = useRef<number | null>(null);
  const lastPausedBoundaryIdxRef = useRef<number>(-1);

  const activeWork = useMemo(
    () => AUDIOBOOK_CATALOG.find((w) => w.id === activeTrackId) || AUDIOBOOK_CATALOG[0],
    [activeTrackId]
  );

  const filteredWorks = useMemo(
    () =>
      categoryFilter === 'all'
        ? AUDIOBOOK_CATALOG
        : AUDIOBOOK_CATALOG.filter((w) => w.category === categoryFilter),
    [categoryFilter]
  );

  const clearAudioDictationWait = () => {
    if (audioDictationTimerRef.current !== null) {
      window.clearTimeout(audioDictationTimerRef.current);
      audioDictationTimerRef.current = null;
    }
    setIsDictationPausedWait(false);
  };

  useEffect(() => {
    if (!isOpen) {
      systemSpeechService.stop();
      setIsDictationRunning(false);
      clearAudioDictationWait();
      return;
    }
    refreshCacheMeta();
  }, [isOpen, refreshCacheMeta]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    setIsDictationRunning(false);
    clearAudioDictationWait();
    lastPausedBoundaryIdxRef.current = -1;
    systemSpeechService.stop();
    setDictationIdx(0);

    getCachedTrackBlob(activeWork.id).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setAudioObjectUrl(createdUrl);
      } else {
        setAudioObjectUrl(null);
      }
      const savedPos = positionsByTrack[activeWork.id] || 0;
      setCurrentTimeSec(savedPos);
    });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [activeWork.id, cachedTracks[activeWork.id]?.updatedAt]);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el) return;
    el.playbackRate = playbackSpeed;
    if ('preservesPitch' in el) {
      (el as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
    }
    if (audioObjectUrl && autoPlayAfterLoadRef.current) {
      autoPlayAfterLoadRef.current = false;
      el.play().catch(() => {});
    }
  }, [playbackSpeed, audioObjectUrl]);

  // Determine highlighted paragraph synced with either audio timecode or TTS dictation index
  const activeParagraphIndex = useMemo(() => {
    if (isDictationRunning && !audioObjectUrl) {
      return Math.min(dictationIdx, activeWork.paragraphs.length - 1);
    }
    let idx = 0;
    activeWork.paragraphs.forEach((p, i) => {
      if (currentTimeSec >= p.startSec) {
        idx = i;
      }
    });
    return idx;
  }, [activeWork, currentTimeSec, isDictationRunning, audioObjectUrl, dictationIdx]);

  useEffect(() => {
    if (!autoScrollWithAudio || !isOpen) return;
    const activePara = activeWork.paragraphs[activeParagraphIndex];
    if (!activePara) return;
    const node = paraRefs.current[activePara.id];
    node?.scrollIntoView({
      behavior: calmMode ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [activeParagraphIndex, autoScrollWithAudio, isOpen, activeWork, calmMode]);

  // TTS Dictation sentence auto-pause timer (works anytime when TTS dictation is started)
  useEffect(() => {
    if (!isDictationRunning) return;
    const para = activeWork.paragraphs[dictationIdx];
    if (!para) {
      setIsDictationRunning(false);
      return;
    }

    const lang = activeWork.category === 'foreign' ? 'en-US' : 'uk-UA';
    systemSpeechService.speak(para.text, {
      sourceId: `audiobook_dict_${activeWork.id}_${para.id}`,
      lang,
      rate: playbackSpeed,
    });

    const estReadMs = Math.max(2500, Math.round((para.text.length / 13 / playbackSpeed) * 1000));
    const timer = window.setTimeout(() => {
      if (dictationIdx + 1 < activeWork.paragraphs.length) {
        setDictationIdx((prev) => prev + 1);
      } else {
        setIsDictationRunning(false);
      }
    }, estReadMs + dictationPauseSec * 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isDictationRunning,
    dictationIdx,
    activeWork,
    playbackSpeed,
    dictationPauseSec,
  ]);

  const handleLoadBundledSample = async (autoPlay = true) => {
    if (!activeWork.localSampleUrl || isLoadingSample) return;
    setIsLoadingSample(true);
    try {
      autoPlayAfterLoadRef.current = autoPlay;
      await loadBundledSampleTrack(activeWork);
      notify(
        `🎧 Запис «${activeWork.title}» збережено офлайн у кеш (${activeWork.estimatedSizeLabel}).`,
        'success'
      );
    } catch {
      autoPlayAfterLoadRef.current = false;
      notify('Не вдалося завантажити вбудований аудіозразок.', 'error');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await attachUserAudioFile(activeWork.id, activeWork.title, file);
      notify(
        `🎧 Файл «${file.name}» (${formatBytesCompact(file.size)}) збережено в локальному кеші аудіохрестоматії.`,
        'success'
      );
    } catch {
      notify('Не вдалося зберегти аудіофайл у локальний кеш.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSeekOffset = (deltaSec: number) => {
    clearAudioDictationWait();
    lastPausedBoundaryIdxRef.current = -1;
    const el = audioElRef.current;
    if (el && audioObjectUrl) {
      const next = Math.max(0, el.currentTime + deltaSec);
      el.currentTime = next;
      setCurrentTimeSec(next);
      setTrackPosition(activeWork.id, next);
    } else {
      const next = Math.max(0, Math.min(activeWork.durationSec, currentTimeSec + deltaSec));
      setCurrentTimeSec(next);
      setTrackPosition(activeWork.id, next);
    }
  };

  const handleJumpToTimecode = (sec: number, idx: number) => {
    clearAudioDictationWait();
    lastPausedBoundaryIdxRef.current = idx;
    setDictationIdx(idx);
    setCurrentTimeSec(sec);
    setTrackPosition(activeWork.id, sec);
    if (audioElRef.current && audioObjectUrl) {
      audioElRef.current.currentTime = sec;
    }
  };

  const handleRepeatSentence = () => {
    clearAudioDictationWait();
    const para = activeWork.paragraphs[activeParagraphIndex];
    if (!para) return;
    if (audioElRef.current && audioObjectUrl) {
      lastPausedBoundaryIdxRef.current = activeParagraphIndex;
      audioElRef.current.currentTime = para.startSec;
      audioElRef.current.play().catch(() => {});
    } else {
      systemSpeechService.speak(para.text, {
        sourceId: `audiobook_rep_${activeWork.id}_${para.id}`,
        lang: activeWork.category === 'foreign' ? 'en-US' : 'uk-UA',
        rate: playbackSpeed,
      });
    }
  };

  const handleResumeAudioFromDictationWait = () => {
    clearAudioDictationWait();
    audioElRef.current?.play().catch(() => {});
  };

  const handleClearAudioCache = async () => {
    clearAudioDictationWait();
    const count = await clearAllAudioCache();
    setAudioObjectUrl(null);
    notify(`🧹 Очищено аудіозаписів із кешу: ${count}.`, 'info');
  };

  const handleAudioTimeUpdate = (e: React.SyntheticEvent<HTMLAudioElement>) => {
    const el = e.currentTarget;
    const t = el.currentTime;
    setCurrentTimeSec(t);
    setTrackPosition(activeWork.id, t);

    // Real-voice (.ogg) auto-pause at paragraph boundaries when Dictation Mode is enabled
    if (isDictationMode && !el.paused) {
      let currentIdx = 0;
      activeWork.paragraphs.forEach((p, i) => {
        if (t >= p.startSec) currentIdx = i;
      });
      if (
        currentIdx > 0 &&
        currentIdx !== lastPausedBoundaryIdxRef.current &&
        Math.abs(t - activeWork.paragraphs[currentIdx].startSec) < 0.8
      ) {
        lastPausedBoundaryIdxRef.current = currentIdx;
        el.pause();
        setIsDictationPausedWait(true);
        audioDictationTimerRef.current = window.setTimeout(() => {
          audioDictationTimerRef.current = null;
          setIsDictationPausedWait(false);
          audioElRef.current?.play().catch(() => {});
        }, dictationPauseSec * 1000);
      }
    }
  };

  const cachedMeta = cachedTracks[activeWork.id];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🎧 Офлайн-аудіохрестоматія та диктанти (Opus / HE-AAC)"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3.5 min-w-0 max-w-full text-xs">
        {/* Category Filter & Cache Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)]">
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'all', label: 'Усі твори' },
              { id: 'literature', label: 'Література (записи)' },
              { id: 'dictation', label: 'Диктанти' },
              { id: 'history', label: 'Історія' },
              { id: 'foreign', label: 'English' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id as 'all' | AudiobookWork['category'])}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums min-w-0 max-w-full">
            <span>Кеш аудіо: {formatBytesCompact(totalCachedBytes)}</span>
            <Button
              type="button"
              variant={showPackExporter ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setShowPackExporter((prev) => !prev)}
            >
              📦 Аудіо-картридж
            </Button>
            {totalCachedBytes > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={handleClearAudioCache}>
                🧹 Очистити кеш
              </Button>
            )}
          </div>
        </div>

        {showPackExporter && <LocalAudioPackExporter />}

        {/* Work Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredWorks.map((w) => {
            const isSelected = w.id === activeWork.id;
            const hasCached = Boolean(cachedTracks[w.id]);
            const savedSec = positionsByTrack[w.id] || 0;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setActiveTrackId(w.id)}
                className={`text-left p-2.5 rounded-[var(--radius-sm)] border transition-colors cursor-pointer space-y-0.5 ${
                  isSelected
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="font-extrabold truncate">{w.title}</div>
                  {w.localSampleUrl && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface-alt)] border border-[var(--border)] text-[10px] font-extrabold shrink-0">
                      🎙️ Запис
                    </span>
                  )}
                </div>
                <div className="text-[11px] opacity-85 truncate">
                  {w.subjectLabel} · {w.author}
                </div>
                <div className="text-[10px] opacity-80 tabular-nums">
                  {w.recommendedCodec} · {w.estimatedSizeLabel}
                  {hasCached ? ' · ✓ У кеші' : ''}
                  {savedSec > 0 ? ` · Зупинка ${formatTimeSec(savedSec)}` : ''}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Player & On-Demand Audio Attachment */}
        <div className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex-prose-safe space-y-0.5">
              <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">{activeWork.title}</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {activeWork.author} · {activeWork.recommendedCodec} · {activeWork.estimatedSizeLabel}
                {activeWork.licenseLabel ? ` · ${activeWork.licenseLabel}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".opus,.webm,.m4a,.mp3,.ogg,audio/*"
                onChange={handleFileAttach}
                className="hidden"
              />
              {activeWork.localSampleUrl && !audioObjectUrl && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleLoadBundledSample(true)}
                  disabled={isLoadingSample}
                >
                  {isLoadingSample
                    ? 'Завантаження…'
                    : `⬇️ Завантажити й слухати (${activeWork.estimatedSizeLabel})`}
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                📂 {cachedMeta ? 'Замінити своїм файлом' : 'Свій .opus/.m4a/.mp3'}
              </Button>
              {cachedMeta && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeCachedTrack(activeWork.id)}
                >
                  ✕ Видалити кеш
                </Button>
              )}
            </div>
          </div>

          {audioObjectUrl ? (
            <div className="space-y-2">
              <audio
                ref={audioElRef}
                controls
                src={audioObjectUrl}
                onLoadedMetadata={(e) => {
                  const saved = positionsByTrack[activeWork.id] || 0;
                  if (saved > 0 && saved < e.currentTarget.duration) {
                    e.currentTarget.currentTime = saved;
                  }
                }}
                onPlay={() => {
                  clearAudioDictationWait();
                  setIsPlayingAudio(true);
                }}
                onPause={() => setIsPlayingAudio(false)}
                onTimeUpdate={handleAudioTimeUpdate}
                className="w-full h-10"
              />
              {isDictationPausedWait && (
                <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span>
                    ⏸ Пауза для запису диктанту ({dictationPauseSec} с)… Можете дописати рядок.
                  </span>
                  <div className="flex gap-1.5">
                    <Button type="button" variant="primary" size="sm" onClick={handleResumeAudioFromDictationWait}>
                      ▶ Продовжити
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={handleRepeatSentence}>
                      🔁 Повторити
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-dashed border-[var(--border)] text-[11px] text-[var(--text-muted)]">
              {activeWork.localSampleUrl
                ? 'У проєкті доступний відкритий аудіозапис цього твору! Натисніть «⬇️ Завантажити й слухати» для офлайн-кешування або запустіть режим диктанту голосом пристрою.'
                : 'Можете запустити озвучення або диктант голосом пристрою (TTS) або прикріпити власний аудіофайл (.opus, .m4a, .mp3).'}
            </div>
          )}

          {/* Playback Controls Row: -10s / +15s / Speed / Sync Scroll */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={() => handleSeekOffset(-10)}>
                ↺ -10 с
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleSeekOffset(15)}>
                ↻ +15 с
              </Button>
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPlaybackSpeed(sp)}
                  className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-mono font-bold cursor-pointer tabular-nums ${
                    playbackSpeed === sp
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={autoScrollWithAudio}
                onChange={(e) => setAutoScrollWithAudio(e.target.checked)}
              />
              <span>Синхронна прокрутка</span>
            </label>
          </div>

          {/* Dictation & Synchronized Reading Bar (works for BOTH .ogg recordings & system TTS) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={isDictationMode ? 'accent' : 'outline'}
                size="sm"
                onClick={() => {
                  const next = !isDictationMode;
                  setDictationMode(next);
                  if (!next) {
                    setIsDictationRunning(false);
                    clearAudioDictationWait();
                    systemSpeechService.stop();
                  }
                }}
              >
                ✍️ Режим диктанту {isDictationMode ? '✓' : ''}
              </Button>

              {isDictationMode && (
                <select
                  value={dictationPauseSec}
                  onChange={(e) => setDictationPauseSec(Number(e.target.value) as 3 | 5 | 8)}
                  className="input-field py-1 text-[11px] w-auto"
                  aria-label="Пауза між реченнями"
                >
                  <option value={3}>Пауза 3 с</option>
                  <option value={5}>Пауза 5 с</option>
                  <option value={8}>Пауза 8 с</option>
                </select>
              )}

              <Button
                type="button"
                variant={isDictationRunning ? 'outline' : audioObjectUrl ? 'outline' : 'primary'}
                size="sm"
                onClick={() => {
                  if (isDictationRunning) {
                    setIsDictationRunning(false);
                    systemSpeechService.stop();
                  } else {
                    if (!isDictationMode) setDictationMode(true);
                    audioElRef.current?.pause();
                    setIsDictationRunning(true);
                  }
                }}
              >
                {isDictationRunning ? '⏸ Пауза TTS-диктанту' : '🗣️ Диктант голосом пристрою (TTS)'}
              </Button>
            </div>

            <Button type="button" variant="outline" size="sm" onClick={handleRepeatSentence}>
              🔁 Повторити строфу
            </Button>
          </div>
        </div>

        {/* Timecode-Synced Paragraphs (Flows smoothly inside Modal scroll viewport) */}
        <div className="space-y-2">
          {activeWork.paragraphs.map((p, idx) => {
            const isActive = idx === activeParagraphIndex;
            return (
              <div
                key={p.id}
                ref={(el) => {
                  paraRefs.current[p.id] = el;
                }}
                onClick={() => handleJumpToTimecode(p.startSec, idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleJumpToTimecode(p.startSec, idx);
                  }
                }}
                className={`p-3 rounded-[var(--radius-sm)] border cursor-pointer transition-colors space-y-1 ${
                  isActive
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] shadow-xs'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span>{p.chapterTitle || `Фрагмент ${idx + 1}`}</span>
                  <span className="font-mono tabular-nums">
                    [{formatTimeSec(p.startSec)}]
                    {isActive && (isPlayingAudio || isDictationRunning) ? ' · Активний' : ''}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed font-medium">{p.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};
