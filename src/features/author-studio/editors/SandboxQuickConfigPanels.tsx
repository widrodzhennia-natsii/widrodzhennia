import React from 'react';

interface SandboxQuickConfigPanelsProps {
  engineId: string;
  cfg: Record<string, any>;
  patchEngineConfig: (patch: Record<string, any>) => void;
}

export const SandboxQuickConfigPanels: React.FC<SandboxQuickConfigPanelsProps> = ({
  engineId,
  cfg,
  patchEngineConfig,
}) => {
  if (engineId === 'number-line-scales') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2 bg-[var(--surface-alt)] rounded border border-[var(--border)]">
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Прилад</label>
          <select
            value={cfg.scaleType || 'thermometer'}
            onChange={(e) => patchEngineConfig({ scaleType: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            <option value="thermometer">🌡️ Термометр</option>
            <option value="beaker">🧪 Мензурка</option>
            <option value="clock">🕒 Годинник</option>
            <option value="ruler">📏 Лінійка</option>
          </select>
        </div>
        {cfg.scaleType === 'clock' ? (
          <>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Цільова год.</label>
              <input
                type="number"
                min={1}
                max={12}
                value={cfg.targetHour ?? 3}
                onChange={(e) => patchEngineConfig({ targetHour: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Цільова хв.</label>
              <input
                type="number"
                min={0}
                max={59}
                value={cfg.targetMinute ?? 30}
                onChange={(e) => patchEngineConfig({ targetMinute: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Ціна поділки (step)</label>
              <input
                type="number"
                step="0.5"
                value={cfg.step ?? 2}
                onChange={(e) => patchEngineConfig({ step: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Ціль (targetValue)</label>
              <input
                type="number"
                value={cfg.targetValue ?? 20}
                onChange={(e) => patchEngineConfig({ targetValue: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Мін</label>
              <input
                type="number"
                value={cfg.min ?? 0}
                onChange={(e) => patchEngineConfig({ min: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Макс</label>
              <input
                type="number"
                value={cfg.max ?? 100}
                onChange={(e) => patchEngineConfig({ max: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Одиниця</label>
              <input
                type="text"
                value={cfg.unit ?? '°C'}
                onChange={(e) => patchEngineConfig({ unit: e.target.value })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
          </>
        )}
      </div>
    );
  }

  if (engineId === 'place-value-abacus') {
    return (
      <div className="grid grid-cols-3 gap-2 p-2 bg-[var(--surface-alt)] rounded border border-[var(--border)]">
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Цільове число</label>
          <input
            type="number"
            step="0.01"
            value={cfg.targetValue ?? 1245}
            onChange={(e) => patchEngineConfig({ targetValue: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Початкове</label>
          <input
            type="number"
            step="0.01"
            value={cfg.initialValue ?? 0}
            onChange={(e) => patchEngineConfig({ initialValue: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <label className="flex items-center gap-1.5 text-[11px] font-bold pt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(cfg.allowDecimals)}
            onChange={(e) => patchEngineConfig({ allowDecimals: e.target.checked })}
          />
          <span>Десяткові</span>
        </label>
      </div>
    );
  }

  if (engineId === 'balance-physics') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 bg-[var(--surface-alt)] rounded border border-[var(--border)]">
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Режим</label>
          <select
            value={cfg.mode || 'sums'}
            onChange={(e) => patchEngineConfig({ mode: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            <option value="sums">Сума чисел</option>
            <option value="equation">Рівняння з X</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Права шалька</label>
          <input
            type="number"
            value={cfg.targetSum ?? 15}
            onChange={(e) => patchEngineConfig({ targetSum: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        {cfg.mode === 'equation' && (
          <>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Константа ліворуч</label>
              <input
                type="number"
                value={cfg.leftConstant ?? 5}
                onChange={(e) => patchEngineConfig({ leftConstant: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Значення X</label>
              <input
                type="number"
                value={cfg.unknownValue ?? 10}
                onChange={(e) => patchEngineConfig({ unknownValue: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
          </>
        )}
      </div>
    );
  }

  if (engineId === 'music-sequencer-ear') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2 bg-[var(--surface-alt)] rounded border border-[var(--border)]">
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Режим</label>
          <select
            value={cfg.mode || 'ear_melody'}
            onChange={(e) => patchEngineConfig({ mode: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            <option value="ear_melody">🎼 Слуховий диктант (мелодія)</option>
            <option value="rhythm_grid">🥁 Ритмічна сітка</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Віковий профіль (класи)</label>
          <select
            value={cfg.gradeBand || '5-7'}
            onChange={(e) => patchEngineConfig({ gradeBand: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            <option value="1-4">1–4 класи (пульс, пентатоніка)</option>
            <option value="5-7">5–7 класи (лади, 1/8 долі)</option>
            <option value="8-12">8–12 класи (синкопи, 1/16, складні темпи)</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Темп (BPM)</label>
          <input
            type="number"
            min={60}
            max={176}
            step={4}
            value={cfg.tempoBpm ?? 96}
            onChange={(e) => patchEngineConfig({ tempoBpm: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        {cfg.mode === 'rhythm_grid' ? (
          <div>
            <label className="block text-[10px] font-bold mb-0.5">Розмір такту</label>
            <select
              value={cfg.timeSignature || '4/4'}
              onChange={(e) => patchEngineConfig({ timeSignature: e.target.value })}
              className="input-field py-1 text-xs w-full"
            >
              <option value="2/4">2/4</option>
              <option value="3/4">3/4</option>
              <option value="4/4">4/4</option>
              <option value="6/8">6/8</option>
            </select>
          </div>
        ) : (
          <>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Складність</label>
              <select
                value={cfg.difficulty || 'beginner'}
                onChange={(e) => patchEngineConfig({ difficulty: e.target.value })}
                className="input-field py-1 text-xs w-full"
              >
                <option value="beginner">Початковий (приклад + підбір)</option>
                <option value="intermediate">Середній (без підказки висоти)</option>
                <option value="advanced">Складний (сліпий диктант)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Лад</label>
              <select
                value={cfg.scale || 'pentatonic'}
                onChange={(e) => patchEngineConfig({ scale: e.target.value })}
                className="input-field py-1 text-xs w-full"
              >
                <option value="pentatonic">Пентатоніка (6 нот)</option>
                <option value="major">Мажорна гама (8 нот)</option>
                <option value="minor">Мінорна гама (8 нот)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Тембр</label>
              <select
                value={cfg.timbre || 'piano'}
                onChange={(e) => patchEngineConfig({ timbre: e.target.value })}
                className="input-field py-1 text-xs w-full"
              >
                <option value="piano">Фортепіано / Piano</option>
                <option value="marimba">Маримба / Marimba</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Тривалість за замовч.</label>
              <select
                value={cfg.subdivision || 'quarter'}
                onChange={(e) => patchEngineConfig({ subdivision: e.target.value })}
                className="input-field py-1 text-xs w-full"
              >
                <option value="quarter">Четвертні (♩ 1/4)</option>
                <option value="eighth">Восьмі (♪ 1/8)</option>
                <option value="mixed">Змішана (за кроками)</option>
              </select>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.strictSequential)}
                onChange={(e) => patchEngineConfig({ strictSequential: e.target.checked })}
              />
              <span>Послідовний запис (без заміни)</span>
            </label>
          </>
        )}
        <label className="flex items-center gap-1.5 text-[11px] font-bold pt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.allowTempoControl !== false}
            onChange={(e) => patchEngineConfig({ allowTempoControl: e.target.checked })}
          />
          <span>Дозволити перемикач темпу (0.75×–1.25×)</span>
        </label>
      </div>
    );
  }

  if (engineId === 'color-perspective-studio') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2 bg-[var(--surface-alt)] rounded border border-[var(--border)]">
        <div>
          <label className="block text-[10px] font-bold mb-0.5">Режим</label>
          <select
            value={cfg.mode || 'color_mix'}
            onChange={(e) => patchEngineConfig({ mode: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            <option value="color_mix">🎨 Коло Іттена (змішування)</option>
            <option value="perspective">🛤️ Лінійна перспектива</option>
            <option value="shading">🌗 Світлотінь та штрихування</option>
          </select>
        </div>
        {(cfg.mode || 'color_mix') === 'color_mix' && (
          <div>
            <label className="block text-[10px] font-bold mb-0.5">Цільовий колір</label>
            <select
              value={cfg.targetColor || 'green'}
              onChange={(e) => patchEngineConfig({ targetColor: e.target.value })}
              className="input-field py-1 text-xs w-full"
            >
              <option value="green">Зелений (Жовтий + Синій)</option>
              <option value="orange">Помаранчевий (Жовтий + Червоний)</option>
              <option value="purple">Фіолетовий (Червоний + Синій)</option>
              <option value="sky_blue">Блакитний (Синій + Білий)</option>
              <option value="pink">Рожевий (Червоний + Білий)</option>
              <option value="gray">Сірий (Білий + Чорний)</option>
            </select>
          </div>
        )}
        {cfg.mode === 'perspective' && (
          <>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Горизонт (%)</label>
              <input
                type="number"
                min={20}
                max={80}
                value={cfg.targetHorizon ?? 38}
                onChange={(e) => patchEngineConfig({ targetHorizon: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-0.5">Точка сходу F (%)</label>
              <input
                type="number"
                min={15}
                max={85}
                value={cfg.targetVanishing ?? 50}
                onChange={(e) => patchEngineConfig({ targetVanishing: Number(e.target.value) })}
                className="input-field py-1 text-xs w-full"
              />
            </div>
          </>
        )}
        {cfg.mode === 'shading' && (
          <div>
            <label className="block text-[10px] font-bold mb-0.5">Кут світла (°)</label>
            <input
              type="number"
              min={20}
              max={160}
              value={cfg.targetLightAngle ?? 40}
              onChange={(e) => patchEngineConfig({ targetLightAngle: Number(e.target.value) })}
              className="input-field py-1 text-xs w-full"
            />
          </div>
        )}
      </div>
    );
  }

  return null;
};
