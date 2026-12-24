import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { convertJsonToYaml, looksLikeJson } from '../../../services/yaml/yamlSyntaxSanitizer';
import { IMPORT_PIPELINE_COPY } from '../../importer/importPipelineCopy';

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
}) => {
  const [jsonConvertError, setJsonConvertError] = useState<string | null>(null);
  const inputLooksLikeJson = looksLikeJson(yamlCodeText);

  const handleConvertJson = () => {
    const conv = convertJsonToYaml(yamlCodeText);
    if (conv.error || !conv.yaml) {
      setJsonConvertError(conv.error || 'Не вдалося перетворити JSON у YAML.');
      return;
    }
    setJsonConvertError(null);
    onChangeYaml(conv.yaml);
  };

  return (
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

      {inputLooksLikeJson && (
        <div className="status-panel status-panel--neutral flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--text)]">
            {IMPORT_PIPELINE_COPY.yamlEditorJsonDetectedHint}
          </span>
          <Button type="button" size="sm" variant="primary" onClick={handleConvertJson}>
            🔄 {IMPORT_PIPELINE_COPY.yamlEditorConvertButton}
          </Button>
        </div>
      )}

      {jsonConvertError && (
        <div className="status-panel status-panel--warning text-xs">{jsonConvertError}</div>
      )}

      <textarea
        value={yamlCodeText}
        onChange={(e) => {
          setJsonConvertError(null);
          onChangeYaml(e.target.value);
        }}
        {...registerFocus((next) => {
          setJsonConvertError(null);
          onChangeYaml(next);
        })}
        rows={18}
        spellCheck={false}
        className="input-field w-full font-mono text-xs leading-relaxed"
      />

      {yamlParseError && (
        <div className="status-panel status-panel--warning text-xs">{yamlParseError}</div>
      )}
    </div>
  );
};
