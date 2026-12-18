import React from 'react';
import { Button } from '../../../components/ui/Button';

interface AuthorYamlEditorPaneProps {
  yamlCodeText: string;
  yamlParseError: string | null;
  blocksCount: number;
  isContractValid: boolean;
  onChangeYaml: (rawText: string) => void;
  onRefreshFromBuilder: () => void;
  onExportYaml: () => void;
  registerFocus: (
    apply: (val: string) => void
  ) => { onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void };
}

export const AuthorYamlEditorPane: React.FC<AuthorYamlEditorPaneProps> = ({
  yamlCodeText,
  yamlParseError,
  blocksCount,
  isContractValid,
  onChangeYaml,
  onRefreshFromBuilder,
  onExportYaml,
  registerFocus,
}) => (
  <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
      <span className="font-bold text-[var(--primary-dark)]">
        Передпублікаційний редактор YAML ({blocksCount} кроків ·{' '}
        {isContractValid && !yamlParseError ? 'готово до експорту' : 'потребує перевірки'})
      </span>
      <div className="flex gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={onRefreshFromBuilder}>
          🔄 Оновити з конструктора
        </Button>
        <Button
          type="button"
          size="sm"
          variant="accent"
          disabled={Boolean(yamlParseError) || !isContractValid}
          onClick={onExportYaml}
        >
          📤 Опублікувати .yaml
        </Button>
      </div>
    </div>

    <textarea
      value={yamlCodeText}
      onChange={(e) => onChangeYaml(e.target.value)}
      {...registerFocus((next) => onChangeYaml(next))}
      rows={18}
      spellCheck={false}
      className="input-field w-full font-mono text-xs leading-relaxed"
    />

    {yamlParseError && (
      <div className="status-panel status-panel--warning text-xs">{yamlParseError}</div>
    )}
  </div>
);
