import React from 'react';
import { BookmarkPlus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { MicroComicEmote } from '../../../core/contracts/microFeed.contract';
import { AVATAR_PRESETS, EMOTE_OPTIONS } from './constants';

interface CustomTextDialogueEditorProps {
  isExporting: boolean;
  customTitle: string;
  customSpeaker: string;
  customAvatar: string;
  customEmote: MicroComicEmote;
  customText: string;
  splitBySingleLine: boolean;
  keyframesCount: number;
  savedSlideNotice: string | null;
  onChangeTitle: (val: string) => void;
  onChangeSpeaker: (val: string) => void;
  onChangeAvatar: (val: string) => void;
  onChangeEmote: (val: MicroComicEmote) => void;
  onChangeText: (val: string) => void;
  onChangeSplitByLine: (val: boolean) => void;
  onSaveAsSlide: () => void;
}

export const CustomTextDialogueEditor: React.FC<CustomTextDialogueEditorProps> = ({
  isExporting,
  customTitle,
  customSpeaker,
  customAvatar,
  customEmote,
  customText,
  splitBySingleLine,
  keyframesCount,
  savedSlideNotice,
  onChangeTitle,
  onChangeSpeaker,
  onChangeAvatar,
  onChangeEmote,
  onChangeText,
  onChangeSplitByLine,
  onSaveAsSlide,
}) => (
  <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 space-y-2">
    <div className="text-xs font-extrabold text-[var(--primary-dark)]">Налаштування текстового діалогу:</div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">Заголовок ролика</label>
        <input
          type="text"
          value={customTitle}
          disabled={isExporting}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="Наприклад: Правило трьох кроків"
          className="w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
        />
      </div>
      <div>
        <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">Ім’я персонажа</label>
        <input
          type="text"
          value={customSpeaker}
          disabled={isExporting}
          onChange={(e) => onChangeSpeaker(e.target.value)}
          placeholder="Сова Софія"
          className="w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
        />
      </div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">Аватар:</span>
        {AVATAR_PRESETS.map((av) => (
          <button
            key={av}
            type="button"
            disabled={isExporting}
            onClick={() => onChangeAvatar(av)}
            className={`w-7 h-7 rounded-[var(--radius-sm)] border text-sm flex items-center justify-center transition-colors ${
              customAvatar === av
                ? 'border-[var(--accent)] bg-[var(--hl-bg)]'
                : 'border-[var(--border)] bg-[var(--surface)]'
            }`}
          >
            {av}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {EMOTE_OPTIONS.map((em) => (
          <button
            key={em.id}
            type="button"
            disabled={isExporting}
            onClick={() => onChangeEmote(em.id)}
            className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold ${
              customEmote === em.id
                ? 'border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--primary-dark)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
            }`}
          >
            {em.label}
          </button>
        ))}
      </div>
    </div>

    <div>
      <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
        Текст для мурмотливого діалогу ({keyframesCount} реплік):
      </label>
      <textarea
        rows={4}
        value={customText}
        disabled={isExporting}
        onChange={(e) => onChangeText(e.target.value)}
        placeholder="Встав свій текст… Порожній рядок розділяє репліки на окремі слайди-бабли."
        className="w-full px-2.5 py-2 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] resize-y"
      />
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
        <input
          type="checkbox"
          checked={splitBySingleLine}
          disabled={isExporting}
          onChange={(e) => onChangeSplitByLine(e.target.checked)}
          className="w-3.5 h-3.5 accent-[var(--accent)]"
        />
        <span>Кожен новий рядок — окрема репліка</span>
      </label>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isExporting || !customText.trim()}
        onClick={onSaveAsSlide}
        className="!min-h-[30px] !py-1 !px-2.5 text-xs"
      >
        <BookmarkPlus className="w-3.5 h-3.5 mr-1" /> Зберегти в «Мої слайди»
      </Button>
    </div>

    {savedSlideNotice && (
      <div className="text-[11px] font-bold text-[var(--ok-border)]">{savedSlideNotice}</div>
    )}
  </div>
);
