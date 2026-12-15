import React, { useEffect, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface PolyhedronNetConfig {
  mode?: 'euler' | 'volume' | 'all';
  shape?: 'cube' | 'prism' | 'pyramid' | 'cuboid';
  a?: number;
  b?: number;
  c?: number;
  targetVolume?: number;
  requireSurfaceArea?: boolean;
  instruction?: string;
}

interface PolyhedronSpec {
  id: 'cube' | 'cuboid' | 'prism' | 'pyramid';
  name: string;
  vertices: number;
  edges: number;
  faces: number;
}

const SOLIDS: PolyhedronSpec[] = [
  { id: 'cube', name: 'Куб (гексаедр)', vertices: 8, edges: 12, faces: 6 },
  { id: 'cuboid', name: 'Прямокутний паралелепіпед', vertices: 8, edges: 12, faces: 6 },
  { id: 'prism', name: 'Трикутна призма', vertices: 6, edges: 9, faces: 5 },
  { id: 'pyramid', name: 'Чотирикутна піраміда', vertices: 5, edges: 8, faces: 5 },
];

export const PolyhedronNet3DEngine: React.FC<EngineProps<PolyhedronNetConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<'euler' | 'volume'>(
    lockedMode || (config.shape === 'cuboid' || config.targetVolume ? 'volume' : 'euler')
  );

  const [shape, setShape] = useState<'cube' | 'cuboid' | 'prism' | 'pyramid'>(
    config.shape ?? 'cube'
  );
  const [foldPct, setFoldPct] = useState(0); // 0 = 2D net, 100 = 3D solid
  const [vInput, setVInput] = useState('');
  const [eInput, setEInput] = useState('');
  const [fInput, setFInput] = useState('');

  // Grade 5 cuboid volume & surface area state
  const [dimA, setDimA] = useState(config.a ?? 4);
  const [dimB, setDimB] = useState(config.b ?? 3);
  const [dimC, setDimC] = useState(config.c ?? 2);
  const [volumeInput, setVolumeInput] = useState('');
  const [surfaceInput, setSurfaceInput] = useState('');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);

  const spec = SOLIDS.find((s) => s.id === shape) || SOLIDS[0];
  const actualVolume = dimA * dimB * dimC;
  const actualSurface = 2 * (dimA * dimB + dimB * dimC + dimA * dimC);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    setActiveMode(nextLocked || (config.shape === 'cuboid' || config.targetVolume ? 'volume' : 'euler'));
    setShape(config.shape ?? 'cube');
    setDimA(config.a ?? 4);
    setDimB(config.b ?? 3);
    setDimC(config.c ?? 2);
    setVolumeInput('');
    setSurfaceInput('');
    setFeedback(null);
    setIsDone(false);
  }, [config]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      shape,
      foldPct,
      dimA,
      dimB,
      dimC,
      actualVolume,
      actualSurface,
    });
  }, [activeMode, shape, foldPct, dimA, dimB, dimC, actualVolume, actualSurface, onStateChange]);

  const t = foldPct / 100;

  const handleCheck = () => {
    if (activeMode === 'volume') {
      const volNum = Number(volumeInput);
      const surfNum = Number(surfaceInput);
      const targetVol = config.targetVolume ?? actualVolume;
      const volOk = volumeInput.trim() !== '' && Math.abs(volNum - targetVol) < 0.01 && actualVolume === targetVol;
      const surfOk = !config.requireSurfaceArea || Math.abs(surfNum - actualSurface) < 0.01;

      if (volOk && surfOk) {
        setIsDone(true);
        setFeedback(
          `✅ Правильно! Об’єм V = ${dimA} · ${dimB} · ${dimC} = ${actualVolume} см³${
            config.requireSurfaceArea ? `, площа поверхні S = ${actualSurface} см²` : ''
          }.`
        );
        onSubmitAnswer?.({ mode: 'volume', a: dimA, b: dimB, c: dimC, volume: actualVolume, surface: actualSurface });
      } else {
        setIsDone(false);
        const hint =
          actualVolume !== targetVol
            ? `Підберіть ребра a, b, c або перевірте об’єм: зараз a·b·c = ${actualVolume} см³ (ціль ${targetVol} см³).`
            : `Перевірте обчислення за формулою V = a · b · c${
                config.requireSurfaceArea ? ' та S = 2·(ab + bc + ac)' : ''
              }.`;
        setFeedback(`📦 ${hint}`);
        onWrongAttempt?.({
          signature: `polyhedron_vol_${volumeInput}_exp_${targetVol}`,
          expected: targetVol,
          actual: volNum,
          misconceptionHint: hint,
        });
      }
      return;
    }

    const v = Number(vInput);
    const e = Number(eInput);
    const f = Number(fInput);
    const euler = v - e + f;

    if (v === spec.vertices && e === spec.edges && f === spec.faces && euler === 2) {
      setIsDone(true);
      setFeedback(`✅ Формула Ейлера підтверджена: V - E + F = ${v} - ${e} + ${f} = 2!`);
      onSubmitAnswer?.({ shape, vertices: v, edges: e, faces: f });
    } else {
      setIsDone(false);
      const hint = `Порахуйте уважніше на 3D-розгортці для фігури «${spec.name}»: має виконуватися V - E + F = 2.`;
      setFeedback(`📐 ${hint}`);
      onWrongAttempt?.({
        signature: `euler_${shape}_${v}_${e}_${f}`,
        expected: { V: spec.vertices, E: spec.edges, F: spec.faces },
        actual: { V: v, E: e, F: f },
        misconceptionHint: hint,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'volume'
            ? '📦 Обчисліть об’єм прямокутного паралелепіпеда V = a · b · c та площу поверхні за його ребрами.'
            : '🧊 Згорніть плоску 2D-розгортку в 3D-многогранник та перевірте формулу Ейлера (V − E + F = 2).')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'euler' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('euler');
              setFeedback(null);
              setIsDone(false);
            }}
          >
            🧊 Розгортки і формула Ейлера
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'volume' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('volume');
              setFeedback(null);
              setIsDone(false);
            }}
          >
            📦 Об’єм паралелепіпеда (V = a·b·c)
          </Button>
        </div>
      )}

      {activeMode === 'volume' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex flex-col items-center space-y-2 w-full">
            <SafeCanvasStage
              expandTitle="Прямокутний паралелепіпед"
              mobileHint="Регулюйте ребра a, b, c нижче"
              liveDescription={`Паралелепіпед з ребрами a=${dimA}, b=${dimB}, c=${dimC} см`}
              className="w-full"
            >
              <div className="p-2 flex justify-center bg-[var(--surface)]">
                <svg viewBox="0 0 280 200" className="w-full max-w-[320px] h-auto" role="img" aria-label="Прямокутний паралелепіпед">
                  {(() => {
                    const scale = 14;
                    const w = dimA * scale;
                    const h = dimC * scale;
                    const dx = dimB * 8;
                    const dy = dimB * 6;
                    const x0 = Math.max(32, 130 - w / 2 - dx / 2);
                    const y0 = Math.max(42, 150 - h);
                    return (
                      <g>
                        {/* Back edges */}
                        <rect x={x0 + dx} y={y0 - dy} width={w} height={h} fill="var(--surface-alt)" stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="4 3" />
                        {/* Top face */}
                        <polygon points={`${x0},${y0} ${x0 + dx},${y0 - dy} ${x0 + w + dx},${y0 - dy} ${x0 + w},${y0}`} fill="var(--hl-bg)" stroke="var(--text)" strokeWidth="2" />
                        {/* Right face */}
                        <polygon points={`${x0 + w},${y0} ${x0 + w + dx},${y0 - dy} ${x0 + w + dx},${y0 + h - dy} ${x0 + w},${y0 + h}`} fill="var(--accent)" fillOpacity="0.28" stroke="var(--text)" strokeWidth="2" />
                        {/* Front face */}
                        <rect x={x0} y={y0} width={w} height={h} fill="var(--surface)" stroke="var(--primary-dark)" strokeWidth="2.2" />
                        <text x={x0 + w / 2} y={y0 + h + 18} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--primary-dark)">a = {dimA} см</text>
                        <text x={x0 + w + dx / 2 + 12} y={y0 + h - dy / 2 + 10} fontSize="12" fontWeight="900" fill="var(--text)">b = {dimB}</text>
                        <text x={x0 - 8} y={y0 + h / 2} textAnchor="end" fontSize="12" fontWeight="900" fill="var(--text)">c = {dimC}</text>
                      </g>
                    );
                  })()}
                </svg>
              </div>
            </SafeCanvasStage>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              V = a · b · c · S = 2(ab + bc + ac)
            </div>
          </div>

          <div className="space-y-2.5">
            <PrecisionRangeControl label="Довжина a" value={dimA} min={1} max={10} step={1} unit="см" disabled={isReadOnly} onChange={setDimA} compact />
            <PrecisionRangeControl label="Ширина b" value={dimB} min={1} max={8} step={1} unit="см" disabled={isReadOnly} onChange={setDimB} compact />
            <PrecisionRangeControl label="Висота c" value={dimC} min={1} max={8} step={1} unit="см" disabled={isReadOnly} onChange={setDimC} compact />

            <div className={`grid ${config.requireSurfaceArea ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-2`}>
              <label className="block space-y-1 text-xs font-bold">
                <span>Об’єм V (см³)</span>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={volumeInput}
                  onChange={(e) => setVolumeInput(e.target.value)}
                  placeholder="a · b · c"
                  className="w-full p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-sm font-black text-center"
                />
              </label>
              {config.requireSurfaceArea && (
                <label className="block space-y-1 text-xs font-bold">
                  <span>Площа поверхні S (см²)</span>
                  <input
                    type="number"
                    disabled={isReadOnly}
                    value={surfaceInput}
                    onChange={(e) => setSurfaceInput(e.target.value)}
                    placeholder="2(ab+bc+ac)"
                    className="w-full p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-sm font-black text-center"
                  />
                </label>
              )}
            </div>

            <Button type="button" variant="accent" size="md" className="w-full" disabled={isReadOnly} onClick={handleCheck}>
              ✓ Перевірити об’єм
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {SOLIDS.map((s) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant={shape === s.id ? 'primary' : 'outline'}
                disabled={isReadOnly}
                onClick={() => {
                  setShape(s.id);
                  setFeedback(null);
                  setIsDone(false);
                }}
              >
                {s.name}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex flex-col items-center space-y-2 w-full">
              <SafeCanvasStage
                expandTitle={`2D-розгортка: ${spec.name}`}
                mobileHint="Потягніть повзунок, щоб згорнути розгортку у 3D"
                liveDescription={`Фігура ${spec.name}, згортання ${foldPct}%`}
                className="w-full"
              >
                <div className="p-2 flex justify-center bg-[var(--surface)]">
                  <svg viewBox="0 0 260 215" className="w-full max-w-[320px] h-auto" role="img" aria-label="2D розгортка та 3D модель">
                {(shape === 'cube' || shape === 'cuboid') && (
                  <g>
                    <rect x="108" y="88" width="44" height="44" fill="var(--hl-bg)" stroke="var(--text)" strokeWidth="2" />
                    <rect
                      x={108 - 44 * (1 - t * 0.72)}
                      y={88 - t * 14}
                      width={Math.max(16, 44 * (1 - t * 0.65))}
                      height="44"
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <rect
                      x={152 - t * 14}
                      y={88 - t * 14}
                      width={Math.max(16, 44 * (1 - t * 0.65))}
                      height="44"
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <rect
                      x={108 + t * 14}
                      y={88 - 44 * (1 - t * 0.68)}
                      width="44"
                      height={Math.max(16, 44 * (1 - t * 0.65))}
                      fill="var(--accent)"
                      fillOpacity="0.35"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <rect
                      x={108 + t * 14}
                      y={132 - t * 18}
                      width="44"
                      height={Math.max(16, 44 * (1 - t * 0.65))}
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                  </g>
                )}

                {shape === 'prism' && (
                  <g>
                    <rect x="105" y="75" width="50" height="65" fill="var(--hl-bg)" stroke="var(--text)" strokeWidth="2" />
                    <polygon
                      points={`105,75 155,75 130,${32 + t * 28}`}
                      fill="var(--accent)"
                      fillOpacity="0.35"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <polygon
                      points={`105,140 155,140 130,${183 - t * 28}`}
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <rect
                      x={105 - 42 * (1 - t * 0.6)}
                      y="75"
                      width={Math.max(16, 42 * (1 - t * 0.6))}
                      height="65"
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <rect
                      x={155 - t * 14}
                      y="75"
                      width={Math.max(16, 42 * (1 - t * 0.6))}
                      height="65"
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                  </g>
                )}

                {shape === 'pyramid' && (
                  <g>
                    <rect x="105" y="82" width="50" height="50" fill="var(--hl-bg)" stroke="var(--text)" strokeWidth="2" />
                    <polygon
                      points={`105,82 155,82 130,${32 + t * 65}`}
                      fill="var(--accent)"
                      fillOpacity="0.35"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <polygon
                      points={`105,132 155,132 130,${182 - t * 65}`}
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <polygon
                      points={`105,82 105,132 ${55 + t * 75},107`}
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                    <polygon
                      points={`155,82 155,132 ${205 - t * 75},107`}
                      fill="var(--surface-alt)"
                      stroke="var(--text)"
                      strokeWidth="2"
                    />
                  </g>
                )}

                <text x="130" y="203" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-muted)">
                  Згортання: {Math.round(t * 90)}° ({foldPct < 20 ? '2D розгортка' : foldPct > 80 ? '3D фігура' : 'перехід'})
                </text>
              </svg>
                </div>
              </SafeCanvasStage>

              <PrecisionRangeControl
                label="Згортання розгортки"
                value={foldPct}
                min={0}
                max={100}
                step={5}
                fineStep={1}
                allowDecimals={false}
                unit="%"
                disabled={isReadOnly}
                onChange={setFoldPct}
                compact
                className="w-full max-w-[320px]"
              />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Порахуйте елементи для «{spec.name}»:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="block space-y-1 text-xs font-bold">
                  <span>Вершини (V)</span>
                  <input
                    type="number"
                    disabled={isReadOnly}
                    value={vInput}
                    onChange={(e) => setVInput(e.target.value)}
                    className="w-full p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-sm font-black text-center"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold">
                  <span>Ребра (E)</span>
                  <input
                    type="number"
                    disabled={isReadOnly}
                    value={eInput}
                    onChange={(e) => setEInput(e.target.value)}
                    className="w-full p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-sm font-black text-center"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold">
                  <span>Грані (F)</span>
                  <input
                    type="number"
                    disabled={isReadOnly}
                    value={fInput}
                    onChange={(e) => setFInput(e.target.value)}
                    className="w-full p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-sm font-black text-center"
                  />
                </label>
              </div>

              <div className="p-2 rounded border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-mono text-center">
                V − E + F = {vInput || '?'} − {eInput || '?'} + {fInput || '?'}
              </div>

              <Button type="button" variant="accent" size="md" className="w-full" disabled={isReadOnly} onClick={handleCheck}>
                ✓ Перевірити формулу Ейлера
              </Button>
            </div>
          </div>
        </>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-[var(--radius-md)] border text-xs font-bold ${
            isDone
              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
              : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
          }`}
        >
          {feedback}
        </div>
      )}
    </div>
  );
};
