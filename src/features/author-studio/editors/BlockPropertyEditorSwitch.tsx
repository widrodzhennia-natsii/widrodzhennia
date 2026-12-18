import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';
import {
  DialogueEditorForm,
  NotebookAndBossEditorForm,
  SomaticPauseEditorForm,
  TheoryAndFactEditorForm,
} from './BasicBlockEditorForms';
import { BlockPedagogySettingsPanel } from './BlockPedagogySettingsPanel';
import { BranchingDecisionEditorForm } from './BranchingDecisionEditorForm';
import { FocusRegisterFn, InteractiveSandboxEditorForm } from './InteractiveSandboxEditorForm';
import {
  BiasDetectorEditorForm,
  ClozeFillEditorForm,
  MatchingPairsEditorForm,
  OrderingSequenceEditorForm,
} from './InteractiveTaskEditorForms';
import { LogicReviewEditorForm } from './LogicReviewEditorForm';
import { QuizEditorForm } from './QuizEditorForm';
import { TextMarkingEditorForm } from './TextMarkingEditorForm';
import { VisualVarsBuilder } from './VisualVarsBuilder';

interface BlockPropertyEditorSwitchProps {
  block: Record<string, any>;
  selectedBlockIdx: number;
  totalBlocks: number;
  resolvedPreviewVars: Record<string, any>;
  draftBlocks?: Array<Record<string, any>>;
  gradeId?: string;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
  onUpdateBlock: (patch: Record<string, any>) => void;
  onMoveBlockUp: () => void;
  onDeleteBlock: () => void;
  onRegenerateVars: () => void;
  onInsertVarToken?: (token: string) => void;
  registerFocus: FocusRegisterFn;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const BlockPropertyEditorSwitch: React.FC<BlockPropertyEditorSwitchProps> = ({
  block,
  selectedBlockIdx,
  totalBlocks,
  resolvedPreviewVars,
  draftBlocks = [],
  gradeId,
  subjectCategory,
  subjectDomain,
  onUpdateBlock,
  onMoveBlockUp,
  onDeleteBlock,
  onRegenerateVars,
  onInsertVarToken,
  registerFocus,
  onNotify,
}) => {
  const blockHumanTitle =
    BLOCK_TYPE_TEMPLATES.find((t) => t.type === block.type)?.label || 'Навчальний крок';

  const theoryTargets = draftBlocks
    .filter(
      (b) =>
        b &&
        b !== block &&
        (b.type === 'block_theory_rule' || b.type === 'block_anchor_fact') &&
        b.id
    )
    .map((t) => ({
      id: String(t.id),
      label: String(t.title || t.headline || t.id),
    }));

  const gradeNumMatch = String(gradeId || '').match(/\d+/);
  const gradeNum = gradeNumMatch ? Number(gradeNumMatch[0]) : 5;

  return (
    <div className="p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-[var(--primary-dark)]">
          Крок #{selectedBlockIdx + 1} · {blockHumanTitle}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selectedBlockIdx === 0}
            onClick={onMoveBlockUp}
            title="Перемістити крок вище"
          >
            ⬆️
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={totalBlocks <= 1}
            onClick={onDeleteBlock}
            title="Видалити цей крок"
          >
            🗑️
          </Button>
        </div>
      </div>

      {(block.type === 'block_dialogue' || block.type === 'dialogue') && (
        <DialogueEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {(block.type === 'block_theory_rule' || block.type === 'block_anchor_fact') && (
        <TheoryAndFactEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {block.type === 'block_text_marking' && (
        <TextMarkingEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {(block.type === 'block_notebook_task' || block.type === 'block_boss_challenge') && (
        <NotebookAndBossEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {block.type === 'block_recognition_quiz' && (
        <QuizEditorForm
          block={block}
          theoryTargets={theoryTargets}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {block.type === 'block_logic_review' && (
        <LogicReviewEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {(block.type === 'block_interactive_sandbox' || block.type === 'sandbox') && (
        <InteractiveSandboxEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          onNotify={onNotify}
        />
      )}

      {(block.type === 'block_somatic_pause' || block.type === 'somatic_break') && (
        <SomaticPauseEditorForm block={block} onUpdate={onUpdateBlock} />
      )}

      {block.type === 'block_cloze_fill' && (
        <ClozeFillEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {block.type === 'block_matching_pairs' && (
        <MatchingPairsEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_ordering_sequence' && (
        <OrderingSequenceEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_bias_detector' && (
        <BiasDetectorEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      {block.type === 'block_branching_decision' && (
        <BranchingDecisionEditorForm
          block={block}
          draftBlocks={draftBlocks}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          subjectCategory={subjectCategory}
          subjectDomain={subjectDomain}
        />
      )}

      <VisualVarsBuilder
        vars={block.vars}
        resolvedPreviewVars={resolvedPreviewVars}
        onUpdateVars={(nextVars) => onUpdateBlock({ vars: nextVars })}
        onRegenerateVars={onRegenerateVars}
        onInsertVarToken={onInsertVarToken}
        onNotify={onNotify}
      />

      <BlockPedagogySettingsPanel
        block={block}
        draftBlocks={draftBlocks}
        gradeNum={gradeNum}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
        onUpdateBlock={onUpdateBlock}
        registerFocus={registerFocus}
        onNotify={onNotify}
      />
    </div>
  );
};
