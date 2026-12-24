import React from 'react';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import type { CuttingOrientation, PartProfile } from './types';

interface ProjectionsControlsPanelProps {
  isReadOnly: boolean;
  profile: PartProfile;
  lengthMm: number;
  depthMm: number;
  heightMm: number;
  effectiveStepW: number;
  effectiveStepH: number;
  onSelectProfile: (profile: PartProfile) => void;
  onChangeLength: (val: number) => void;
  onChangeDepth: (val: number) => void;
  onChangeHeight: (val: number) => void;
  onChangeStepW: (val: number) => void;
  onChangeStepH: (val: number) => void;
}

export const ProjectionsControlsPanel: React.FC<ProjectionsControlsPanelProps> = ({
  isReadOnly,
  profile,
  lengthMm,
  depthMm,
  heightMm,
  effectiveStepW,
  effectiveStepH,
  onSelectProfile,
  onChangeLength,
  onChangeDepth,
  onChangeHeight,
  onChangeStepW,
  onChangeStepH,
}) => (
  <div className="space-y-2.5">
    <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
      <span>Профіль деталі:</span>
      {!isReadOnly && (
        <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
          {(
            [
              { id: 'block', label: '▬ Брус' },
              { id: 'step_right', label: '▛ Сходинка справа' },
              { id: 'step_left', label: '▜ Сходинка зліва' },
              { id: 'u_slot', label: '⊔ Паз зверху' },
            ] as Array<{ id: PartProfile; label: string }>
          ).map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={profile === item.id ? 'accent' : 'outline'}
              onClick={() => onSelectProfile(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <PrecisionRangeControl
          label="Довжина L"
          value={lengthMm}
          min={30}
          max={120}
          step={5}
          fineStep={1}
          allowDecimals={false}
          unit="мм"
          disabled={isReadOnly}
          onChange={onChangeLength}
          compact
        />
      </div>

      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <PrecisionRangeControl
          label="Ширина W"
          value={depthMm}
          min={20}
          max={80}
          step={5}
          fineStep={1}
          allowDecimals={false}
          unit="мм"
          disabled={isReadOnly}
          onChange={onChangeDepth}
          compact
        />
      </div>

      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <PrecisionRangeControl
          label="Висота H"
          value={heightMm}
          min={20}
          max={90}
          step={5}
          fineStep={1}
          allowDecimals={false}
          unit="мм"
          disabled={isReadOnly}
          onChange={onChangeHeight}
          compact
        />
      </div>
    </div>

    {profile !== 'block' && !isReadOnly && (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <PrecisionRangeControl
            label="Ширина вирізу"
            value={effectiveStepW}
            min={10}
            max={60}
            step={5}
            fineStep={1}
            allowDecimals={false}
            unit="мм"
            disabled={isReadOnly}
            onChange={onChangeStepW}
            compact
          />
        </div>
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <PrecisionRangeControl
            label="Глибина вирізу"
            value={effectiveStepH}
            min={10}
            max={50}
            step={5}
            fineStep={1}
            allowDecimals={false}
            unit="мм"
            disabled={isReadOnly}
            onChange={onChangeStepH}
            compact
          />
        </div>
      </div>
    )}
  </div>
);

interface CuttingLayoutControlsPanelProps {
  isReadOnly: boolean;
  blankW: number;
  blankH: number;
  allowanceMm: number;
  orientation: CuttingOrientation;
  onChangeAllowance: (val: number) => void;
  onChangeOrientation: (orientation: CuttingOrientation) => void;
}

export const CuttingLayoutControlsPanel: React.FC<CuttingLayoutControlsPanelProps> = ({
  isReadOnly,
  blankW,
  blankH,
  allowanceMm,
  orientation,
  onChangeAllowance,
  onChangeOrientation,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
    <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
      <PrecisionRangeControl
        label="Припуск на обробку"
        readoutSuffix={`Заготовка: ${blankW}×${blankH} мм`}
        value={allowanceMm}
        min={0}
        max={10}
        step={1}
        fineStep={1}
        allowDecimals={false}
        unit="мм"
        disabled={isReadOnly}
        onChange={onChangeAllowance}
        compact
      />
    </div>

    <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
      <span>Орієнтація розкрою:</span>
      {!isReadOnly && (
        <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={orientation === '0_deg' ? 'accent' : 'outline'}
            onClick={() => onChangeOrientation('0_deg')}
          >
            0° Вздовж
          </Button>
          <Button
            type="button"
            size="sm"
            variant={orientation === '90_deg' ? 'accent' : 'outline'}
            onClick={() => onChangeOrientation('90_deg')}
          >
            90° Поперек
          </Button>
          <Button
            type="button"
            size="sm"
            variant={orientation === 'mixed' ? 'accent' : 'outline'}
            onClick={() => onChangeOrientation('mixed')}
          >
            Комбінований
          </Button>
        </div>
      )}
    </div>
  </div>
);
