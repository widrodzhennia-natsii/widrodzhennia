import React, { useEffect, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';

export interface SolarOrbitPhasesConfig {
  mode?: 'day_night_seasons' | 'moon_phases_eclipses' | 'both';
  targetSeason?: 'spring' | 'summer' | 'autumn' | 'winter';
  targetMoonPhase?: 'new' | 'first_quarter' | 'full' | 'last_quarter' | 'solar_eclipse' | 'lunar_eclipse';
  focusPhase?: 'new' | 'first_quarter' | 'full' | 'last_quarter' | 'solar_eclipse' | 'lunar_eclipse';
  instruction?: string;
}

const SEASON_PRESETS: Array<{ id: 'spring' | 'summer' | 'autumn' | 'winter'; label: string; day: string; orbitDeg: number }> = [
  { id: 'spring', label: '🌱 Весна (21.03)', day: 'Рівнодення (12 год день)', orbitDeg: 270 },
  { id: 'summer', label: '☀️ Літо (21.06)', day: 'Сонцестояння (найдовший день)', orbitDeg: 0 },
  { id: 'autumn', label: '🍂 Осінь (23.09)', day: 'Рівнодення (12 год день)', orbitDeg: 90 },
  { id: 'winter', label: '❄️ Зима (21.12)', day: 'Сонцестояння (найдовша ніч)', orbitDeg: 180 },
];

const classifyMoonPhase = (
  deg: number,
  orbitTiltZero: boolean
): { key: string; name: string } => {
  const norm = ((deg % 360) + 360) % 360;
  if (orbitTiltZero && (norm <= 12 || norm >= 348)) {
    return { key: 'solar_eclipse', name: '🌑 Сонячне затемнення (тінь Місяця на Землі)' };
  }
  if (orbitTiltZero && norm >= 168 && norm <= 192) {
    return { key: 'lunar_eclipse', name: '🌕 Місячне затемнення (Місяць у тіні Землі)' };
  }
  if (norm < 25 || norm > 335) return { key: 'new', name: '🌑 Молодик (0°)' };
  if (norm < 75) return { key: 'waxing_crescent', name: '🌒 Зростаючий серп' };
  if (norm <= 105) return { key: 'first_quarter', name: '🌓 Перша чверть (90°)' };
  if (norm < 165) return { key: 'waxing_gibbous', name: '🌔 Прибуваючий Місяць' };
  if (norm <= 195) return { key: 'full', name: '🌕 Повня (180°)' };
  if (norm < 255) return { key: 'waning_gibbous', name: '🌖 Спадний Місяць' };
  if (norm <= 285) return { key: 'last_quarter', name: '🌗 Остання чверть (270°)' };
  return { key: 'waning_crescent', name: '🌘 Старіючий серп' };
};

export const SolarOrbitPhasesEngine: React.FC<EngineProps<SolarOrbitPhasesConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const mode = config.mode ?? 'both';
  const requestedMoonTab = Boolean(config.targetMoonPhase || config.focusPhase);
  const effectiveTargetMoonPhase = config.targetMoonPhase ?? config.focusPhase;

  const [activeTab, setActiveTab] = useState<'seasons' | 'moon'>(
    mode === 'moon_phases_eclipses' || (mode === 'both' && requestedMoonTab) ? 'moon' : 'seasons'
  );

  // Day/night & seasons
  const [orbitDeg, setOrbitDeg] = useState(0);
  const [axialTiltDeg, setAxialTiltDeg] = useState(23.5);
  const [rotationHour, setRotationHour] = useState(12);

  // Moon phases & eclipses
  const [moonAngleDeg, setMoonAngleDeg] = useState(90);
  const [eclipsePlaneAligned, setEclipsePlaneAligned] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setActiveTab(
      mode === 'moon_phases_eclipses' || (mode === 'both' && requestedMoonTab) ? 'moon' : 'seasons'
    );
    setFeedback(null);
    setIsSuccess(false);
  }, [config, mode, requestedMoonTab]);

  const currentSeason =
    SEASON_PRESETS.reduce((best, cur) =>
      Math.abs(cur.orbitDeg - orbitDeg) < Math.abs(best.orbitDeg - orbitDeg) ? cur : best
    );
  const moonPhaseInfo = classifyMoonPhase(moonAngleDeg, eclipsePlaneAligned);
  const isUkraineDay = rotationHour >= 6 && rotationHour <= 18;

  useEffect(() => {
    onStateChange?.({
      activeTab,
      season: currentSeason.id,
      axialTiltDeg,
      rotationHour,
      moonAngleDeg,
      moonPhase: moonPhaseInfo.key,
    });
  }, [activeTab, currentSeason.id, axialTiltDeg, rotationHour, moonAngleDeg, moonPhaseInfo.key, onStateChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, w, h);

    if (activeTab === 'seasons') {
      // Sun on the center
      const sunX = w / 2;
      const sunY = h / 2;
      drawDualCodedMarker(ctx, 'target', sunX, sunY, 22, palette.hlBorder, palette.hlBg, 3);
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☀️ Сонце', sunX, sunY + 36);

      // Orbit ellipse
      const rx = 148;
      const ry = isPortraitStage ? 105 : 74;
      ctx.strokeStyle = palette.borderHover;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(sunX, sunY, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Earth position
      const rad = (orbitDeg * Math.PI) / 180;
      const ex = sunX + Math.cos(rad) * rx;
      const ey = sunY + Math.sin(rad) * ry;

      // Earth lit vs dark hemisphere (hatched dark hemisphere for dual coding)
      const angleToSun = Math.atan2(sunY - ey, sunX - ex);
      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, 20, 0, Math.PI * 2);
      ctx.fillStyle = palette.okBg;
      ctx.fill();
      ctx.clip();

      // Night hemisphere away from Sun
      ctx.fillStyle = palette.useDualCoding
        ? createCanvasHatchPattern(ctx, palette.text, palette.surfaceAlt, 6, 1.4)
        : palette.borderHover;
      ctx.beginPath();
      ctx.arc(ex, ey, 21, angleToSun + Math.PI / 2, angleToSun + (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = palette.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 20, 0, Math.PI * 2);
      ctx.stroke();

      // Earth axis tilt line
      const tiltRad = (axialTiltDeg * Math.PI) / 180;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ex - Math.sin(tiltRad) * 28, ey - Math.cos(tiltRad) * 28);
      ctx.lineTo(ex + Math.sin(tiltRad) * 28, ey + Math.cos(tiltRad) * 28);
      ctx.stroke();

      // Observer pin rotating with hour
      const obsRad = ((rotationHour - 12) / 24) * Math.PI * 2;
      const pinX = ex + Math.cos(obsRad) * 12;
      const pinY = ey - 6;
      drawDualCodedMarker(ctx, 'diamond', pinX, pinY, 4.5, palette.accent, palette.surface, 1.5);
    } else {
      // Moon phases & eclipses
      const earthX = 165;
      const earthY = h / 2;

      // Sunlight rays from left
      ctx.strokeStyle = palette.hlBorder;
      ctx.lineWidth = 2;
      for (let y = 36; y <= h - 36; y += 36) {
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(54, y);
        ctx.stroke();
      }
      ctx.fillStyle = palette.hlText;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('☀️ Промені Сонця →', 12, 22);

      // Moon orbit circle
      const orbitR = isPortraitStage ? 90 : 76;
      ctx.strokeStyle = palette.borderHover;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(earthX, earthY, orbitR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Earth + shadow cone
      if (eclipsePlaneAligned) {
        ctx.fillStyle = createCanvasHatchPattern(ctx, palette.textMuted, palette.surfaceAlt, 8, 1);
        ctx.fillRect(earthX, earthY - 14, 108, 28);
      }
      drawDualCodedMarker(ctx, 'target', earthX, earthY, 18, palette.okBorder, palette.surface, 2.5);
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌍 Земля', earthX, earthY + 34);

      // Moon position (0° = between Sun and Earth on left)
      const mRad = ((180 - moonAngleDeg) * Math.PI) / 180;
      const mx = earthX + Math.cos(mRad) * orbitR;
      const my = earthY + Math.sin(mRad) * orbitR;
      drawDualCodedMarker(ctx, 'circle', mx, my, 10, palette.hlBg, palette.text, 2);

      // Phase preview box on right
      const previewX = w - 85;
      const previewY = h / 2;
      ctx.strokeStyle = palette.border;
      ctx.strokeRect(previewX - 54, previewY - 58, 108, 116);
      ctx.fillStyle = palette.text;
      ctx.fillText('Вигляд із Землі:', previewX, previewY - 40);

      // Moon phase disc
      ctx.beginPath();
      ctx.arc(previewX, previewY + 6, 26, 0, Math.PI * 2);
      ctx.fillStyle = palette.surfaceAlt;
      ctx.fill();
      const litFactor = (1 - Math.cos((moonAngleDeg * Math.PI) / 180)) / 2;
      ctx.beginPath();
      ctx.arc(previewX, previewY + 6, 26, -Math.PI / 2, Math.PI / 2, moonAngleDeg > 180);
      ctx.fillStyle = eclipsePlaneAligned && moonPhaseInfo.key === 'lunar_eclipse' ? palette.errBg : palette.hlBorder;
      if (litFactor > 0.05) ctx.fill();
      ctx.strokeStyle = palette.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(previewX, previewY + 6, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [activeTab, orbitDeg, axialTiltDeg, rotationHour, moonAngleDeg, eclipsePlaneAligned, moonPhaseInfo.key, visualThemeKey, isPortraitStage]);

  const handleVerify = () => {
    if (activeTab === 'seasons' && config.targetSeason) {
      if (currentSeason.id === config.targetSeason && axialTiltDeg >= 20) {
        setIsSuccess(true);
        setFeedback(`✅ Вірно! Обрано положення Землі «${currentSeason.label}» з нахилом осі ${axialTiltDeg}°.`);
        onSubmitAnswer?.({ season: currentSeason.id, axialTiltDeg });
      } else {
        setIsSuccess(false);
        setFeedback('🌍 Пересуньте Землю до потрібної пори року та збережіть нахил земної осі (≈ 23.5°).');
      }
      return;
    }
    if (activeTab === 'moon' && effectiveTargetMoonPhase) {
      if (moonPhaseInfo.key === effectiveTargetMoonPhase) {
        setIsSuccess(true);
        setFeedback(`✅ Точно! Фаза підтверджена: ${moonPhaseInfo.name}.`);
        onSubmitAnswer?.({ moonPhase: moonPhaseInfo.key, moonAngleDeg });
      } else {
        setIsSuccess(false);
        setFeedback(`🌙 Зараз: ${moonPhaseInfo.name}. Поверніть Місяць орбітою або вирівняйте площину для затемнення.`);
      }
      return;
    }

    setIsSuccess(true);
    setFeedback(
      activeTab === 'seasons'
        ? `✅ Спостереження збережено: ${currentSeason.label}, в Україні зараз ${isUkraineDay ? 'день' : 'ніч'} (${rotationHour}:00).`
        : `✅ Спостереження збережено: ${moonPhaseInfo.name}.`
    );
    onSubmitAnswer?.({ activeTab, season: currentSeason.id, moonPhase: moonPhaseInfo.key });
  };

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          '🪐 Досліджуйте зміну дня і ночі, пори року через нахил осі Землі (23,5°), а також фази Місяця і затемнення.'}
      </div>

      {mode === 'both' && (
        <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
          <Button type="button" size="sm" variant={activeTab === 'seasons' ? 'primary' : 'outline'} onClick={() => setActiveTab('seasons')}>
            🌍 День, ніч і пори року
          </Button>
          <Button type="button" size="sm" variant={activeTab === 'moon' ? 'primary' : 'outline'} onClick={() => setActiveTab('moon')}>
            🌙 Фази Місяця і затемнення
          </Button>
        </div>
      )}

      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        mobileHint={activeTab === 'seasons' ? `${currentSeason.label} · ${isUkraineDay ? 'День' : 'Ніч'}` : moonPhaseInfo.name}
        liveDescription={
          activeTab === 'seasons'
            ? `Астрономічна сцена пір року: ${currentSeason.label}, положення на орбіті ${orbitDeg}°, в Україні зараз ${isUkraineDay ? 'день' : 'ніч'}, вісь нахилена на 23,5°.`
            : `Сцена фаз Місяця: поточна фаза — ${moonPhaseInfo.name}.`
        }
        mobileFullHelp="Зміна пір року виникає через нахил земної осі 23,5° під час руху навколо Сонця. Затемнення трапляються лише тоді, коли Земля, Сонце і Місяць шикуються на одній прямій."
      >
        <canvas
          ref={canvasRef}
          width={480}
          height={isPortraitStage ? 310 : 230}
          className="w-full max-w-full h-auto block bg-[var(--surface)] touch-none"
          aria-label="Астрономічний симулятор Сонце-Земля-Місяць"
        />
      </SafeCanvasStage>

      {activeTab === 'seasons' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {SEASON_PRESETS.map((s) => (
              <Button key={s.id} type="button" size="sm" variant={currentSeason.id === s.id ? 'primary' : 'outline'} disabled={isReadOnly} onClick={() => setOrbitDeg(s.orbitDeg)}>
                {s.label}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <PrecisionRangeControl
              label="Положення на орбіті"
              value={orbitDeg}
              min={0}
              max={360}
              step={5}
              fineStep={1}
              unit="°"
              disabled={isReadOnly}
              onChange={setOrbitDeg}
              compact
            />
            <PrecisionRangeControl
              label="Нахил осі Землі"
              value={axialTiltDeg}
              min={0}
              max={23.5}
              step={0.5}
              fineStep={0.1}
              allowDecimals
              unit="°"
              disabled={isReadOnly}
              onChange={setAxialTiltDeg}
              compact
            />
            <PrecisionRangeControl
              label="Година доби (Україна)"
              readoutSuffix={isUkraineDay ? '☀️ День' : '🌌 Ніч'}
              value={rotationHour}
              min={0}
              max={23}
              step={1}
              fineStep={1}
              allowDecimals={false}
              unit="год"
              disabled={isReadOnly}
              onChange={setRotationHour}
              compact
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <PrecisionRangeControl
            label="Положення Місяця на орбіті"
            readoutSuffix={moonPhaseInfo.name}
            value={moonAngleDeg}
            min={0}
            max={360}
            step={5}
            fineStep={1}
            unit="°"
            disabled={isReadOnly}
            onChange={setMoonAngleDeg}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <Button
              type="button"
              size="sm"
              variant={eclipsePlaneAligned ? 'primary' : 'outline'}
              disabled={isReadOnly}
              onClick={() => setEclipsePlaneAligned((v) => !v)}
            >
              {eclipsePlaneAligned ? '🌑 Площина затемнень: УВІМК (0°)' : '🪐 Звичайна орбіта (нахил 5°)'}
            </Button>
            <div className="flex flex-wrap gap-1.5 min-w-0">
              <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setMoonAngleDeg(0)}>Молодик (0°)</Button>
              <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setMoonAngleDeg(90)}>1-ша чверть (90°)</Button>
              <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setMoonAngleDeg(180)}>Повня (180°)</Button>
              <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setMoonAngleDeg(270)}>Остання (270°)</Button>
            </div>
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Підтвердити спостереження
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
