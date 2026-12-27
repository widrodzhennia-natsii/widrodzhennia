import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { useComfortStore, resolveEffectiveDualCoding } from '../../core/state/useComfortStore';
import { useThemeStore } from '../../core/state/useThemeStore';
import { stableConfigSignature } from '../shared/errorProgressPolicy';

export type MorphemeRole = 'prefix' | 'root' | 'suffix' | 'ending';
export type SyntaxRole = 'subj' | 'pred' | 'attr' | 'obj' | 'adv';

export interface MorphemeTileConfig {
  id: string;
  text: string;
  expectedRole: MorphemeRole;
}

export interface SyntaxWordConfig {
  id: string;
  text: string;
  expectedRole: SyntaxRole;
}

export interface MorphemeSyntaxConfig {
  mode?: 'morpheme' | 'syntax' | 'both';
  wordTitle?: string;
  morphemeTiles?: MorphemeTileConfig[];
  alternationNote?: string;
  sentenceTokens?: SyntaxWordConfig[];
  instruction?: string;
}

interface MorphemePreset {
  id: string;
  label: string;
  note: string;
  tiles: MorphemeTileConfig[];
}

const MORPHEME_PRESETS: MorphemePreset[] = [
  {
    id: 'pidvodnyy',
    label: 'під-вод-н-ий',
    note: 'Префікс «під-» незмінний перед дзвінким, корінь «вод» (вода, підводник).',
    tiles: [
      { id: 'm1', text: 'під', expectedRole: 'prefix' },
      { id: 'm2', text: 'вод', expectedRole: 'root' },
      { id: 'm3', text: 'н', expectedRole: 'suffix' },
      { id: 'm4', text: 'ий', expectedRole: 'ending' },
    ],
  },
  {
    id: 'pryshkilnyy',
    label: 'при-шкіль-н-ий',
    note: 'У корені «шкіль» відбувається чергування [о] → [і] (школа ↔ шкільний).',
    tiles: [
      { id: 'm1', text: 'при', expectedRole: 'prefix' },
      { id: 'm2', text: 'шкіль', expectedRole: 'root' },
      { id: 'm3', text: 'н', expectedRole: 'suffix' },
      { id: 'm4', text: 'ий', expectedRole: 'ending' },
    ],
  },
  {
    id: 'skazaty',
    label: 'с-каз-а-ти',
    note: 'Перед «к» (правило «КаФе ПТаХ») пишемо префікс «с-», «-ти» — формотворчий суфікс інфінітива.',
    tiles: [
      { id: 'm1', text: 'с', expectedRole: 'prefix' },
      { id: 'm2', text: 'каз', expectedRole: 'root' },
      { id: 'm3', text: 'а', expectedRole: 'suffix' },
      { id: 'm4', text: 'ти', expectedRole: 'suffix' },
    ],
  },
];

const DEFAULT_SENTENCE: SyntaxWordConfig[] = [
  { id: 's1', text: 'Золота', expectedRole: 'attr' },
  { id: 's2', text: 'осінь', expectedRole: 'subj' },
  { id: 's3', text: 'тихо', expectedRole: 'adv' },
  { id: 's4', text: 'вкрила', expectedRole: 'pred' },
  { id: 's5', text: 'парк', expectedRole: 'obj' },
];

const MORPHEME_META: Record<MorphemeRole, { label: string; glyph: string; toneVar: string }> = {
  prefix: { label: 'Префікс', glyph: '⌜ ⌝', toneVar: 'var(--hl-border)' },
  root: { label: 'Корінь', glyph: '◠', toneVar: 'var(--accent)' },
  suffix: { label: 'Суфікс', glyph: '∧', toneVar: 'var(--ok-border)' },
  ending: { label: 'Закінчення', glyph: '□', toneVar: 'var(--primary-dark)' },
};

const SYNTAX_META: Record<SyntaxRole, { label: string; code: string; semClass: string; lineDesc: string }> = {
  subj: { label: 'Підмет (хто? що?)', code: 'П', semClass: 'sem-subj', lineDesc: '1 суцільна лінія' },
  pred: { label: 'Присудок (що робить?)', code: 'Пр', semClass: 'sem-pred', lineDesc: '2 паралельні лінії' },
  attr: { label: 'Означення (який? чий?)', code: 'Озн', semClass: 'sem-attr', lineDesc: 'хвиляста' },
  obj: { label: 'Додаток (кого? чого?)', code: 'Дод', semClass: 'sem-obj', lineDesc: 'пунктир' },
  adv: { label: 'Обставина (де? як?)', code: 'Обст', semClass: 'sem-adv', lineDesc: 'штрихпунктир' },
};

export const MorphemeSyntaxEngine: React.FC<EngineProps<MorphemeSyntaxConfig>> = ({
  config,
  topicPayload,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const mode = config.mode ?? 'both';
  const showMorpheme = mode === 'morpheme' || mode === 'both';
  const showSyntax = mode === 'syntax' || mode === 'both';

  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        mode: config.mode,
        wordTitle: config.wordTitle,
        morphemeTiles: config.morphemeTiles,
        alternationNote: config.alternationNote,
        sentenceTokens: config.sentenceTokens,
        instruction: config.instruction,
        chapterId: topicPayload?.chapterId,
      }),
    [
      config.mode,
      config.wordTitle,
      config.morphemeTiles,
      config.alternationNote,
      config.sentenceTokens,
      config.instruction,
      topicPayload?.chapterId,
    ]
  );

  const theme = useThemeStore((s) => s.themeMode);
  const { cvdMode, highContrast, dualCodingMode } = useComfortStore();
  const dualActive = resolveEffectiveDualCoding({ theme, cvdMode, highContrast, dualCodingMode });

  const [activeTab, setActiveTab] = useState<'morpheme' | 'syntax'>(showMorpheme ? 'morpheme' : 'syntax');
  const [presetIdx, setPresetIdx] = useState(0);

  const activeTiles =
    config.morphemeTiles && config.morphemeTiles.length > 0
      ? config.morphemeTiles
      : MORPHEME_PRESETS[presetIdx].tiles;

  const activeNote =
    config.morphemeTiles && config.morphemeTiles.length > 0
      ? config.alternationNote
      : MORPHEME_PRESETS[presetIdx].note;

  const activeSentence = useMemo(
    () =>
      config.sentenceTokens && config.sentenceTokens.length > 0
        ? config.sentenceTokens
        : DEFAULT_SENTENCE,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );

  const [selectedMorphemeBrush, setSelectedMorphemeBrush] = useState<MorphemeRole>('root');
  const [morphemeMap, setMorphemeMap] = useState<Record<string, MorphemeRole | undefined>>({});

  const [selectedSyntaxBrush, setSelectedSyntaxBrush] = useState<SyntaxRole>('subj');
  const [syntaxTokens, setSyntaxTokens] = useState<SyntaxWordConfig[]>(activeSentence);
  const [syntaxMap, setSyntaxMap] = useState<Record<string, SyntaxRole | undefined>>({});

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    setActiveTab(showMorpheme ? 'morpheme' : 'syntax');
    setMorphemeMap({});
    setSyntaxTokens(activeSentence);
    setSyntaxMap({});
    setFeedback(null);
    setIsSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({ morphemeMap, syntaxMap, wordOrder: syntaxTokens.map((t) => t.text) });
  }, [morphemeMap, syntaxMap, syntaxTokens, onStateChange]);

  const handleAssignMorpheme = (tileId: string) => {
    if (isReadOnly) return;
    setMorphemeMap((prev) => ({ ...prev, [tileId]: selectedMorphemeBrush }));
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleAssignSyntax = (wordId: string) => {
    if (isReadOnly) return;
    setSyntaxMap((prev) => ({ ...prev, [wordId]: selectedSyntaxBrush }));
    setFeedback(null);
    setIsSuccess(false);
  };

  const moveSyntaxToken = (idx: number, dir: -1 | 1) => {
    if (isReadOnly) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= syntaxTokens.length) return;
    const copy = [...syntaxTokens];
    const tmp = copy[idx];
    copy[idx] = copy[targetIdx];
    copy[targetIdx] = tmp;
    setSyntaxTokens(copy);
  };

  const handleSwitchPreset = (idx: number) => {
    if (isReadOnly) return;
    setPresetIdx(idx);
    setMorphemeMap({});
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    const morphTotal = activeTiles.length;
    const morphMatched = activeTiles.filter((t) => morphemeMap[t.id] === t.expectedRole).length;
    const morphOk = !showMorpheme || morphMatched === morphTotal;

    const synTotal = syntaxTokens.length;
    const synMatched = syntaxTokens.filter((w) => syntaxMap[w.id] === w.expectedRole).length;
    const synOk = !showSyntax || synMatched === synTotal;

    if (morphOk && synOk) {
      setIsSuccess(true);
      setFeedback('✅ Чудово! Усі морфеми та члени речення розпізнано правильно.');
      onSubmitAnswer?.({ morphemeMap, syntaxMap });
      return;
    }

    setIsSuccess(false);
    const hints: string[] = [];
    if (showMorpheme && !morphOk) {
      hints.push(`Морфемний розбір: збігається ${morphMatched} з ${morphTotal} частин слова.`);
    }
    if (showSyntax && !synOk) {
      hints.push(`Синтаксичний розбір: визначено ${synMatched} з ${synTotal} членів речення.`);
    }
    setFeedback(`📝 Перевірте позначення ще раз. ${hints.join(' ')}`);
  };

  const renderMorphemeMark = (role?: MorphemeRole) => {
    if (!role) return <span className="text-[10px] text-[var(--text-muted)]">· ? ·</span>;
    const meta = MORPHEME_META[role];
    return (
      <span
        className="text-xs font-extrabold tracking-widest"
        style={{ color: meta.toneVar }}
        aria-label={meta.label}
      >
        {meta.glyph}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          '🔤 Оберіть інструмент-позначку нижче та натискайте на частини слова або члени речення, щоб виконати мовний розбір.'}
      </div>

      {mode === 'both' && (
        <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'morpheme' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('morpheme')}
          >
            🧩 Будова слова (Морфеміка)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'syntax' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('syntax')}
          >
            📐 Члени речення (Синтаксис)
          </Button>
        </div>
      )}

      {activeTab === 'morpheme' && showMorpheme && (
        <div className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          {!config.morphemeTiles && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <span className="text-xs font-bold text-[var(--text-muted)]">Слово:</span>
              {MORPHEME_PRESETS.map((p, idx) => (
                <Button
                  key={p.id}
                  type="button"
                  size="sm"
                  variant={presetIdx === idx ? 'accent' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => handleSwitchPreset(idx)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          )}

          {/* Morpheme Brush Palette */}
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {(Object.keys(MORPHEME_META) as MorphemeRole[]).map((role) => {
              const meta = MORPHEME_META[role];
              const isSelected = selectedMorphemeBrush === role;
              return (
                <Button
                  key={role}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => setSelectedMorphemeBrush(role)}
                >
                  <span className="font-mono font-black">{meta.glyph}</span> {meta.label}
                </Button>
              );
            })}
          </div>

          {/* Interactive Word Assembly */}
          <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-end justify-center gap-2 min-w-0 max-w-full">
            {activeTiles.map((tile) => {
              const assigned = morphemeMap[tile.id];
              const meta = assigned ? MORPHEME_META[assigned] : null;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => handleAssignMorpheme(tile.id)}
                  className={`flex flex-col items-center px-3 py-2 rounded-[var(--radius-sm)] border-2 transition cursor-pointer bg-[var(--surface)] min-w-[54px] ${
                    assigned === 'ending'
                      ? 'border-[var(--primary-dark)]'
                      : assigned
                      ? 'border-[var(--accent)]'
                      : 'border-[var(--border)] hover:border-[var(--border-hover)]'
                  }`}
                >
                  <span className="h-5 flex items-center justify-center">{renderMorphemeMark(assigned)}</span>
                  <span className="text-lg font-black tracking-wide text-[var(--text)]">{tile.text}</span>
                  <span className="text-[10px] font-bold text-[var(--text-muted)]">
                    {meta ? meta.label : 'оберіть'}
                  </span>
                </button>
              );
            })}
          </div>

          {activeNote && (
            <div className="text-xs text-[var(--text-muted)] font-semibold bg-[var(--bg)] p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)]">
              💡 Орфографічна підказка: {activeNote}
            </div>
          )}
        </div>
      )}

      {activeTab === 'syntax' && showSyntax && (
        <div className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          {/* Syntax Brush Palette */}
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {(Object.keys(SYNTAX_META) as SyntaxRole[]).map((role) => {
              const meta = SYNTAX_META[role];
              return (
                <Button
                  key={role}
                  type="button"
                  size="sm"
                  variant={selectedSyntaxBrush === role ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => setSelectedSyntaxBrush(role)}
                >
                  <span className="syntax-preview-chip">
                    <span className={`${meta.semClass} px-0.5 text-[11px] font-extrabold`}>{meta.code}</span>
                  </span>{' '}
                  {meta.label}
                </Button>
              );
            })}
          </div>

          {/* Interactive Sentence Tokens with .sem-* Underlines & Ordering */}
          <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-center justify-center gap-2.5 min-w-0 max-w-full">
            {syntaxTokens.map((word, idx) => {
              const assigned = syntaxMap[word.id];
              const meta = assigned ? SYNTAX_META[assigned] : null;
              return (
                <div
                  key={word.id}
                  className="flex flex-col items-center gap-1 p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]"
                >
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => handleAssignSyntax(word.id)}
                    className="cursor-pointer px-2 py-1 text-base font-extrabold text-[var(--text)]"
                  >
                    <span className={meta ? meta.semClass : ''}>{word.text}</span>
                  </button>
                  <div className="flex items-center gap-1 text-[10px] font-bold text-[var(--text-muted)]">
                    <button
                      type="button"
                      disabled={isReadOnly || idx === 0}
                      onClick={() => moveSyntaxToken(idx, -1)}
                      className="px-1 rounded border border-[var(--border)] disabled:opacity-35 cursor-pointer"
                      aria-label={`Пересунути ${word.text} ліворуч`}
                    >
                      ←
                    </button>
                    <span className="px-1">
                      {meta ? (dualActive ? `[${meta.code} · ${meta.lineDesc}]` : meta.code) : '?'}
                    </span>
                    <button
                      type="button"
                      disabled={isReadOnly || idx === syntaxTokens.length - 1}
                      onClick={() => moveSyntaxToken(idx, 1)}
                      className="px-1 rounded border border-[var(--border)] disabled:opacity-35 cursor-pointer"
                      aria-label={`Пересунути ${word.text} праворуч`}
                    >
                      →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setMorphemeMap({});
              setSyntaxMap({});
              setSyntaxTokens(activeSentence);
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            ↺ Скинути позначки
          </Button>
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Перевірити розбір
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};
