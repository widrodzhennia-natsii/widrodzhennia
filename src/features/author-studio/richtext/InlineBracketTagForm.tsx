import React from 'react';
import { Button } from '../../../components/ui/Button';
import { BRACKET_ROLE_LABELS, formatBracketTag } from './inlineBlockDecomposer';

const MORPHEME_PART_OPTIONS = [
  { value: 'prefix', label: 'Префікс' },
  { value: 'root', label: 'Корінь' },
  { value: 'suffix', label: 'Суфікс' },
  { value: 'ending', label: 'Закінчення' },
  { value: 'stem', label: 'Основа' },
  { value: 'postfix', label: 'Постфікс' },
];

const BRACKET_ROLE_EDIT_CHOICES = [
  'ortho',
  'subj',
  'pred',
  'attr',
  'obj',
  'adv',
  'quote',
  'thesis',
  'law_warn',
  'evidence',
  'fine_print',
  'key_term',
];

interface InlineBracketTagFormProps {
  bracketTag: string;
  bracketBody: string;
  morphParts: Array<{ kind: string; text: string }>;
  onChangeBracketTag: (tag: string) => void;
  onChangeBracketBody: (body: string) => void;
  onChangeMorphParts: React.Dispatch<React.SetStateAction<Array<{ kind: string; text: string }>>>;
  onClose: () => void;
  onApply: (raw: string) => void;
}

export const InlineBracketTagForm: React.FC<InlineBracketTagFormProps> = ({
  bracketTag,
  bracketBody,
  morphParts,
  onChangeBracketTag,
  onChangeBracketBody,
  onChangeMorphParts,
  onClose,
  onApply,
}) => {
  const isMorpheme =
    bracketTag === 'morpheme' ||
    bracketTag === 'morpheme_parts' ||
    bracketTag === 'morpheme_word';

  if (isMorpheme) {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--primary-dark)]">Частини слова (морфеми)</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChangeMorphParts((prev) => [...prev, { kind: 'suffix', text: 'н' }])}
          >
            + Додати частину
          </Button>
        </div>
        {morphParts.map((mp, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-1.5">
            <select
              value={mp.kind}
              onChange={(e) =>
                onChangeMorphParts((prev) =>
                  prev.map((p, i) => (i === idx ? { ...p, kind: e.target.value } : p))
                )
              }
              className="input-field py-1 text-xs w-32 font-bold"
            >
              {MORPHEME_PART_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={mp.text}
              onChange={(e) =>
                onChangeMorphParts((prev) =>
                  prev.map((p, i) => (i === idx ? { ...p, text: e.target.value } : p))
                )
              }
              className="input-field py-1 text-xs flex-1 min-w-[100px]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={morphParts.length <= 1}
              onClick={() => onChangeMorphParts((prev) => prev.filter((_, i) => i !== idx))}
            >
              🗑️
            </Button>
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Скасувати
          </Button>
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => {
              const serialized = morphParts
                .filter((p) => p.text.trim())
                .map((p) => `${p.kind}:${p.text.trim()}`)
                .join('|');
              onApply(formatBracketTag(bracketTag, serialized || 'root:слово'));
              onClose();
            }}
          >
            ✅ Зберегти розбір слова
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {bracketTag !== 'gap' && (
        <div>
          <label className="block font-bold mb-1">Роль або тип виділення</label>
          <select
            value={bracketTag}
            onChange={(e) => onChangeBracketTag(e.target.value)}
            className="input-field py-1.5 text-xs w-full font-bold"
          >
            {Array.from(new Set([bracketTag, ...BRACKET_ROLE_EDIT_CHOICES])).map((id) => (
              <option key={id} value={id}>
                {BRACKET_ROLE_LABELS[id]?.icon || '🏷️'}{' '}
                {BRACKET_ROLE_LABELS[id]?.label || id}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="block font-bold mb-1">
          {bracketTag === 'gap'
            ? 'Правильна відповідь у пропуску (альтернативи через |)'
            : bracketTag === 'ortho'
            ? 'Слово з вибором орфограми (напр. з[е/и]лений)'
            : 'Текст виділеного фрагмента'}
        </label>
        <input
          type="text"
          value={bracketBody}
          onChange={(e) => onChangeBracketBody(e.target.value)}
          className="input-field py-1.5 text-xs w-full"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Скасувати
        </Button>
        <Button
          type="button"
          variant="accent"
          size="sm"
          onClick={() => {
            onApply(formatBracketTag(bracketTag, bracketBody));
            onClose();
          }}
        >
          ✅ Зберегти
        </Button>
      </div>
    </div>
  );
};
