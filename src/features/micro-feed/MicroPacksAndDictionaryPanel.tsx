import React, { useEffect, useState } from 'react';
import { Download, FileUp, Play, Search, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import {
  MicroCardPack,
  MicroDictionaryKind,
  MicroFeedCategoryId,
  StoredDictionaryEntry,
} from '../../core/contracts/microFeed.contract';
import { MICRO_FEED_CATEGORIES } from '../../core/pedagogy/microFeedPresets';
import {
  DICTIONARY_KIND_LABELS,
  dictionaryEntriesToMicroFrames,
  exportPackAsFileContent,
  importPackWithOptionalDictionary,
} from '../../core/pedagogy/dictionaryService';
import { db } from '../../core/storage/db';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';

const LANG_OPTIONS = [
  { id: 'uk', label: 'Українська (uk)' },
  { id: 'en', label: 'Англійська (en)' },
  { id: 'de', label: 'Німецька (de)' },
  { id: 'pl', label: 'Польська (pl)' },
  { id: 'fr', label: 'Французька (fr)' },
  { id: 'es', label: 'Іспанська (es)' },
];

export const MicroPacksAndDictionaryPanel: React.FC = () => {
  const { requestOpenFeed, setSettingsOpen } = useMicroFeedStore();

  const [packs, setPacks] = useState<MicroCardPack[]>([]);
  const [dictStats, setDictStats] = useState<{
    total: number;
    estimatedBytes: number;
    byKind: Record<MicroDictionaryKind, number>;
  }>({
    total: 0,
    estimatedBytes: 0,
    byKind: { orthographic: 0, explanatory: 0, phraseology: 0, foreign: 0 },
  });

  // Import form
  const [packTitle, setPackTitle] = useState('');
  const [category, setCategory] = useState<MicroFeedCategoryId>('uk_vocab');
  const [langCode, setLangCode] = useState('uk');
  const [dictKind, setDictKind] = useState<MicroDictionaryKind | 'none'>('none');
  const [licenseSource, setLicenseSource] = useState('');
  const [licenseId, setLicenseId] = useState('CC-BY-SA-4.0');
  const [rawText, setRawText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Dictionary search state
  const [searchKind, setSearchKind] = useState<MicroDictionaryKind | 'all'>('all');
  const [searchPrefix, setSearchPrefix] = useState('');
  const [searchResults, setSearchResults] = useState<StoredDictionaryEntry[]>([]);

  const refreshAll = async () => {
    const [loadedPacks, stats] = await Promise.all([
      db.getAllMicroCardPacks(),
      db.getDictionaryStats(),
    ]);
    setPacks(loadedPacks);
    setDictStats(stats);
  };

  useEffect(() => {
    void refreshAll();
  }, []);

  useEffect(() => {
    let active = true;
    void db
      .queryDictionaryEntries({
        kind: searchKind === 'all' ? undefined : searchKind,
        prefix: searchPrefix,
        limit: 12,
      })
      .then((rows) => {
        if (active) setSearchResults(rows);
      });
    return () => {
      active = false;
    };
  }, [searchKind, searchPrefix, dictStats.total]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result || ''));
      if (!packTitle.trim()) {
        setPackTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setStatusMsg(`Завантажено файл «${file.name}» — перевірте параметри та натисніть «Імпортувати».`);
      setErrorMsg(null);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleImport = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await importPackWithOptionalDictionary({
        rawText,
        title: packTitle.trim() || undefined,
        category,
        langCode,
        scope: 'global_category',
        indexIntoDictionaryKind: dictKind === 'none' ? null : dictKind,
        licenseMeta:
          dictKind !== 'none' && licenseSource.trim()
            ? {
                sourceName: licenseSource.trim(),
                licenseId: licenseId.trim() || 'CC-BY-SA-4.0',
              }
            : undefined,
      });
      setRawText('');
      setPackTitle('');
      setStatusMsg(
        `Імпортовано набір «${res.pack.title}» (${res.pack.items.length} карток)` +
          (res.indexedCount > 0 ? ` + проіндексовано в словник: ${res.indexedCount}` : '.')
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не вдалося розібрати пакет.');
    }
  };

  const handleTogglePack = async (pack: MicroCardPack) => {
    await db.upsertMicroCardPack({ ...pack, isEnabled: !pack.isEnabled, updatedAt: Date.now() });
    await refreshAll();
  };

  const handleDeletePack = async (packId: string) => {
    await db.deleteMicroCardPack(packId);
    await refreshAll();
  };

  const handleDownloadPack = (pack: MicroCardPack, fmt: 'csv' | 'yaml') => {
    const { content, filename, mimeType } = exportPackAsFileContent(pack, fmt);
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePlayPack = (pack: MicroCardPack) => {
    setSettingsOpen(false);
    requestOpenFeed({
      packIdFilter: [pack.id],
      contentSourceMode: 'all',
      count: Math.min(20, Math.max(3, pack.items.length)),
      previewLabel: `Набір: ${pack.title}`,
    });
  };

  const handlePlayDictionaryMatches = (preferStressTap = false) => {
    if (searchResults.length === 0) return;
    const frames = dictionaryEntriesToMicroFrames(
      searchResults,
      searchResults.length >= 4 ? 'choice_meaning' : 'flip_reveal',
      { preferStressTap }
    );
    setSettingsOpen(false);
    requestOpenFeed({
      customFrames: frames,
      previewLabel: preferStressTap
        ? `Тренажер наголосів (${frames.length} слів)`
        : `Словник (${frames.length} слів)`,
    });
  };

  const handleClearDictionaryKind = async () => {
    if (searchKind === 'all') return;
    const deleted = await db.deleteDictionaryByKind(searchKind);
    setStatusMsg(`Очищено записів зі словника (${DICTIONARY_KIND_LABELS[searchKind]}): ${deleted}.`);
    await refreshAll();
  };

  const approxSizeLabel =
    dictStats.estimatedBytes >= 1024 * 1024
      ? `${(dictStats.estimatedBytes / (1024 * 1024)).toFixed(1)} МБ`
      : `${Math.max(1, Math.round(dictStats.estimatedBytes / 1024))} КБ`;

  return (
    <div className="space-y-4 text-sm text-[var(--text)] min-w-0 max-w-full">
      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
        Окремі набори слів та структури під великі словники зберігаються локально в IndexedDB і не
        перевантажують уроки або пам’ять налаштувань. Підтримуються CSV, TSV, YAML і JSON.
      </p>

      {/* Pack / Dictionary Import Form */}
      <div className="surface-subtle rounded-[var(--radius-sm)] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Імпорт набору або словникового масиву:
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPackTitle('Приклад наголосів і слів');
              setCategory('uk_vocab');
              setLangCode('uk');
              setDictKind('orthographic');
              setRawText(
                [
                  'листопад;одинадцятий місяць року;Золотий листопад у парку;листопа́д',
                  'вимога;наполегливе прохання або правило;Чітка вимога безпеки;вимо́га',
                  'читання;процес сприймання тексту;Щоденне читання розвиває пам’ять;чита́ння',
                  'завдання;доручена справа або вправа;Коротке завдання на 10 секунд;завда́ння',
                ].join('\n')
              );
            }}
          >
            Заповнити взірець CSV
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={packTitle}
            onChange={(e) => setPackTitle(e.target.value)}
            placeholder="Назва набору (напр. Англійська A2 або Наголоси)"
            className="input-field !py-1.5 !px-2.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MicroFeedCategoryId)}
            aria-label="Категорія набору"
            className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            {MICRO_FEED_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={langCode}
            onChange={(e) => setLangCode(e.target.value)}
            aria-label="Мова вимови"
            className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            {LANG_OPTIONS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <select
            value={dictKind}
            onChange={(e) => setDictKind(e.target.value as MicroDictionaryKind | 'none')}
            aria-label="Індексація в базу словників"
            className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            <option value="none">Лише як набір карток (без словника)</option>
            {(Object.keys(DICTIONARY_KIND_LABELS) as MicroDictionaryKind[]).map((k) => (
              <option key={k} value={k}>
                Додати у словник: {DICTIONARY_KIND_LABELS[k]}
              </option>
            ))}
          </select>
          {dictKind !== 'none' && (
            <>
              <input
                type="text"
                value={licenseSource}
                onChange={(e) => setLicenseSource(e.target.value)}
                placeholder="Джерело відкритого словника (опц.)"
                className="input-field !py-1.5 !px-2.5 text-xs"
              />
              <input
                type="text"
                value={licenseId}
                onChange={(e) => setLicenseId(e.target.value)}
                placeholder="Ліцензія (CC0 / CC-BY-SA-4.0)"
                className="input-field !py-1.5 !px-2.5 text-xs"
              />
            </>
          )}
        </div>

        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Вставте рядки CSV (слово;значення;приклад;наголос) або YAML/JSON…"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs font-mono"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-dark)] cursor-pointer">
            <FileUp className="w-4 h-4" />
            <span>Обрати файл (.csv / .tsv / .yaml / .json)</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.yaml,.yml,.json"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!rawText.trim()}
            onClick={() => void handleImport()}
          >
            Імпортувати набір
          </Button>
        </div>
      </div>

      {statusMsg && <div className="status-panel status-panel--success text-xs">{statusMsg}</div>}
      {errorMsg && <div className="status-panel status-panel--warning text-xs">{errorMsg}</div>}

      {/* Saved Card Packs */}
      <div className="space-y-2">
        <div className="text-xs font-extrabold text-[var(--primary-dark)]">
          Збережені пакети карток ({packs.length}):
        </div>
        {packs.length === 0 ? (
          <div className="status-panel status-panel--neutral text-xs">
            Окремих наборів ще не додано. Скористайтесь формою вище, щоб імпортувати CSV або YAML.
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {packs.map((pack) => (
              <div
                key={pack.id}
                className="surface-subtle rounded-[var(--radius-sm)] p-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold truncate">{pack.title}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {pack.items.length} карток · {(pack.langCode || 'uk').toUpperCase()} ·{' '}
                    {pack.isEnabled ? 'у стрічці' : 'вимкнено'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => handlePlayPack(pack)}
                    aria-label={`Запустити набір ${pack.title}`}
                  >
                    <Play className="w-3.5 h-3.5 mr-1" /> Вчити
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={pack.isEnabled ? 'accent' : 'outline'}
                    onClick={() => void handleTogglePack(pack)}
                  >
                    {pack.isEnabled ? 'Увімк.' : 'Вимк.'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadPack(pack, 'csv')}
                    title="Експортувати у CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleDeletePack(pack.id)}
                    aria-label={`Видалити набір ${pack.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* IndexedDB Dictionary Storage Explorer */}
      <div className="surface-subtle rounded-[var(--radius-sm)] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Структура великих словників (IndexedDB):
          </div>
          <span className="text-xs font-bold tabular-nums text-[var(--accent)]">
            У базі: {dictStats.total} записів {dictStats.total > 0 ? `(~${approxSizeLabel})` : ''}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchPrefix}
              onChange={(e) => setSearchPrefix(e.target.value)}
              placeholder="Пошук за початком слова…"
              className="input-field w-full !pl-8 !py-1.5 !pr-2.5 text-xs"
            />
          </div>
          <select
            value={searchKind}
            onChange={(e) => setSearchKind(e.target.value as MicroDictionaryKind | 'all')}
            aria-label="Тип словника"
            className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs"
          >
            <option value="all">Усі словники ({dictStats.total})</option>
            {(Object.keys(DICTIONARY_KIND_LABELS) as MicroDictionaryKind[]).map((k) => (
              <option key={k} value={k}>
                {DICTIONARY_KIND_LABELS[k]} ({dictStats.byKind[k]})
              </option>
            ))}
          </select>
          {searchKind !== 'all' && dictStats.byKind[searchKind] > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleClearDictionaryKind()}
              title="Видалити обраний словник з IndexedDB"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        {searchResults.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-muted)]">
                Знайдено зразків: {searchResults.length}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {searchResults.some((e) => e.stressIndices && e.stressIndices.length > 0) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handlePlayDictionaryMatches(true)}
                  >
                    👆 Наголоси
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  onClick={() => handlePlayDictionaryMatches(false)}
                >
                  ▶ Пройти у стрічці
                </Button>
              </div>
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {searchResults.map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 flex flex-wrap justify-between gap-2"
                >
                  <span>
                    <strong>{entry.word}</strong>
                    {entry.stressOrTranscription ? ` [${entry.stressOrTranscription}]` : ''} —{' '}
                    {entry.meaning}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {entry.langCode.toUpperCase()}
                    {entry.licenseMeta?.licenseId ? ` · ${entry.licenseMeta.licenseId}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
