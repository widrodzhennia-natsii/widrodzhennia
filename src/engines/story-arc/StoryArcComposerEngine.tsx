import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import {
  drawDualCodedMarker,
  DualMarkerShape,
  readThemeColors,
} from '../../utils/themeColors';

export type StoryArcMode = 'plot_arc' | 'character_map' | 'literary_devices';
export type PlotStageId = 'exposition' | 'inciting' | 'rising' | 'climax' | 'resolution';
export type RelationTypeId = 'ally' | 'conflict' | 'mentor' | 'family';
export type LiteraryDeviceId = 'epithet' | 'simile' | 'metaphor' | 'personification';

export interface StoryEpisodeItem {
  id: string;
  title: string;
  summary?: string;
  expectedStage: PlotStageId;
}

export interface StoryCharacterNode {
  id: string;
  name: string;
  role: string;
}

export interface StoryCharacterRelation {
  id: string;
  fromId: string;
  toId: string;
  expectedType: RelationTypeId;
  note?: string;
  editable?: boolean;
}

export interface StoryExcerptItem {
  id: string;
  quote: string;
  authorNote?: string;
  expectedDevice: LiteraryDeviceId;
}

export interface StoryArcConfig {
  mode?: StoryArcMode | 'all';
  storyTitle?: string;
  episodes?: StoryEpisodeItem[];
  characters?: StoryCharacterNode[];
  relations?: StoryCharacterRelation[];
  excerpts?: StoryExcerptItem[];
  instruction?: string;
}

const LITERARY_DEVICES: Array<{ id: LiteraryDeviceId; label: string; hint: string }> = [
  { id: 'epithet', label: 'Епітет', hint: 'Художнє означення (який? яка?): «золота осінь», «тихий шепіт».' },
  { id: 'simile', label: 'Порівняння', hint: 'Зіставлення через «як», «мов», «наче», «ніби».' },
  { id: 'metaphor', label: 'Метафора', hint: 'Приховане перенесення властивостей без слів «як / мов».' },
  { id: 'personification', label: 'Уособлення', hint: 'Надання неживим предметам дій чи почуттів живої істоти.' },
];

const DEFAULT_EXCERPTS: StoryExcerptItem[] = [
  {
    id: 'ex_epithet',
    quote: '«Стоїть явір над водою, в воду похилився — тиха, срібная вода…»',
    authorNote: 'Фольклорна образність',
    expectedDevice: 'epithet',
  },
  {
    id: 'ex_simile',
    quote: '«Реве та стогне Дніпр широкий… сердитий вітер завива, додолу верби гне високі, мов гори хвилю підійма.»',
    authorNote: 'Т. Шевченко',
    expectedDevice: 'simile',
  },
  {
    id: 'ex_person',
    quote: '«Усміхнулося сонце крізь весняну хмару і побігли струмки попід тини.»',
    authorNote: 'Уособлення явищ природи',
    expectedDevice: 'personification',
  },
  {
    id: 'ex_metaphor',
    quote: '«Море слів розлилося сторінками книжки, запалюючи вогник допитливості.»',
    authorNote: 'Образне перенесення значення',
    expectedDevice: 'metaphor',
  },
];

interface StageMeta {
  id: PlotStageId;
  label: string;
  shortLabel: string;
  tensionY: number; // 0..1 height along arc
  shape: DualMarkerShape;
  desc: string;
}

const PLOT_STAGES: StageMeta[] = [
  {
    id: 'exposition',
    label: 'Експозиція',
    shortLabel: '1. Експозиція',
    tensionY: 0.22,
    shape: 'circle',
    desc: 'Знайомство з героями, часом і місцем дії.',
  },
  {
    id: 'inciting',
    label: 'Зав’язка',
    shortLabel: '2. Зав’язка',
    tensionY: 0.42,
    shape: 'diamond',
    desc: 'Подія, що запускає головний конфлікт твору.',
  },
  {
    id: 'rising',
    label: 'Розвиток дії',
    shortLabel: '3. Розвиток дії',
    tensionY: 0.68,
    shape: 'triangle',
    desc: 'Випробування, зіткнення характерів і наростання напруги.',
  },
  {
    id: 'climax',
    label: 'Кульмінація',
    shortLabel: '4. Кульмінація',
    tensionY: 0.94,
    shape: 'target',
    desc: 'Найвища точка напруги, вирішальний перелом.',
  },
  {
    id: 'resolution',
    label: 'Розв’язка',
    shortLabel: '5. Розв’язка',
    tensionY: 0.25,
    shape: 'square',
    desc: 'Завершення конфлікту та наслідки подій.',
  },
];

const RELATION_META: Record<
  RelationTypeId,
  { label: string; glyph: string; shape: DualMarkerShape; lineDesc: string }
> = {
  ally: { label: 'Союз і підтримка', glyph: '●', shape: 'circle', lineDesc: 'суцільна лінія' },
  conflict: { label: 'Конфлікт', glyph: '▲', shape: 'triangle', lineDesc: 'штрихова ламана' },
  mentor: { label: 'Наставництво', glyph: '◆', shape: 'diamond', lineDesc: 'стрілка впливу' },
  family: { label: 'Родина / громада', glyph: '■', shape: 'square', lineDesc: 'подвійна лінія' },
};

interface LiteraryWorkPreset {
  id: string;
  title: string;
  episodes: StoryEpisodeItem[];
  characters: StoryCharacterNode[];
  relations: StoryCharacterRelation[];
}

const DEFAULT_WORKS: LiteraryWorkPreset[] = [
  {
    id: 'zakhar_berkut',
    title: 'І. Франко «Захар Беркут»',
    episodes: [
      {
        id: 'zb_exp',
        title: 'Громада Тухлі живе за давніми законами рівності',
        expectedStage: 'exposition',
      },
      {
        id: 'zb_inc',
        title: 'Тугар Вовк захоплює полонину; конфлікт на громадському суді',
        expectedStage: 'inciting',
      },
      {
        id: 'zb_ris',
        title: 'Зрада боярина і навала монгольського війська Бурунди в гори',
        expectedStage: 'rising',
      },
      {
        id: 'zb_cli',
        title: 'Завалення каменю «Сторожа» й затоплення ворога в ущелині',
        expectedStage: 'climax',
      },
      {
        id: 'zb_res',
        title: 'Загибель Максима, прощальний заповіт Захара про силу єдності',
        expectedStage: 'resolution',
      },
    ],
    characters: [
      { id: 'zakhar', name: 'Захар Беркут', role: 'Старійшина громади' },
      { id: 'maksym', name: 'Максим Беркут', role: 'Син Захара, ватажок' },
      { id: 'myroslava', name: 'Мирослава', role: 'Донька боярина, союзниця тухольців' },
      { id: 'tuhar', name: 'Тугар Вовк', role: 'Боярин-зрадник' },
    ],
    relations: [
      {
        id: 'r1',
        fromId: 'zakhar',
        toId: 'maksym',
        expectedType: 'family',
        note: 'Батько й син, духовна спадкоємність',
        editable: true,
      },
      {
        id: 'r2',
        fromId: 'maksym',
        toId: 'myroslava',
        expectedType: 'ally',
        note: 'Кохання та спільна оборона громади',
        editable: true,
      },
      {
        id: 'r3',
        fromId: 'zakhar',
        toId: 'tuhar',
        expectedType: 'conflict',
        note: 'Громадська рівність проти свавілля боярина',
        editable: true,
      },
      {
        id: 'r4',
        fromId: 'myroslava',
        toId: 'tuhar',
        expectedType: 'conflict',
        note: 'Моральний розрив доньки з батьком-зрадником',
        editable: false,
      },
    ],
  },
  {
    id: 'klymko',
    title: 'Гр. Тютюнник «Климко»',
    episodes: [
      {
        id: 'kl_exp',
        title: 'Життя сироти Климка у дядька Кирила біля залізниці',
        expectedStage: 'exposition',
      },
      {
        id: 'kl_inc',
        title: 'Загибель дядька, голод і рішення йти по сіль для вчительки',
        expectedStage: 'inciting',
      },
      {
        id: 'kl_ris',
        title: 'Випробування в дорозі до Слов’янська, допомога добрих людей',
        expectedStage: 'rising',
      },
      {
        id: 'kl_cli',
        title: 'Станція під обстрілом: Климко відволікає ворога, рятуючи полоненого',
        expectedStage: 'climax',
      },
      {
        id: 'kl_res',
        title: 'Зульфат і вчителька знаходять Климка з розсипаною сіллю',
        expectedStage: 'resolution',
      },
    ],
    characters: [
      { id: 'klymko', name: 'Климко', role: 'Головний герой' },
      { id: 'zulfat', name: 'Зульфат', role: 'Вірний друг' },
      { id: 'natalia', name: 'Наталя Миколаївна', role: 'Вчителька' },
      { id: 'war', name: 'Воєнне лихоліття', role: 'Зовнішній антагоніст' },
    ],
    relations: [
      {
        id: 'k1',
        fromId: 'klymko',
        toId: 'zulfat',
        expectedType: 'ally',
        note: 'Щира хлоп’яча дружба',
        editable: true,
      },
      {
        id: 'k2',
        fromId: 'natalia',
        toId: 'klymko',
        expectedType: 'mentor',
        note: 'Турбота, взаємна духовна підтримка',
        editable: true,
      },
      {
        id: 'k3',
        fromId: 'klymko',
        toId: 'war',
        expectedType: 'conflict',
        note: 'Милосердя й людяність проти жорстокості війни',
        editable: true,
      },
    ],
  },
];

export const StoryArcComposerEngine: React.FC<EngineProps<StoryArcConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  onHintRequest,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<StoryArcMode>(lockedMode || 'plot_arc');
  const [workIdx, setWorkIdx] = useState(0);

  const hasCustomEpisodes = Array.isArray(config.episodes) && config.episodes.length > 0;
  const hasCustomChars =
    Array.isArray(config.characters) &&
    config.characters.length >= 2 &&
    Array.isArray(config.relations) &&
    config.relations.length >= 1;

  const activePreset = DEFAULT_WORKS[workIdx] || DEFAULT_WORKS[0];

  const episodes = useMemo(() => {
    const src = hasCustomEpisodes ? config.episodes! : activePreset.episodes;
    // Deterministic shuffled order so initial state needs thinking
    if (src.length === 5) {
      return [src[2], src[0], src[4], src[1], src[3]];
    }
    return src;
  }, [hasCustomEpisodes, config.episodes, activePreset]);

  const characters = useMemo(
    () => (hasCustomChars ? config.characters! : activePreset.characters),
    [hasCustomChars, config.characters, activePreset]
  );

  const relations = useMemo(
    () => (hasCustomChars ? config.relations! : activePreset.relations),
    [hasCustomChars, config.relations, activePreset]
  );

  const excerpts = useMemo(
    () => (Array.isArray(config.excerpts) && config.excerpts.length > 0 ? config.excerpts : DEFAULT_EXCERPTS),
    [config.excerpts]
  );

  // Stage -> episodeId mapping
  const [stageAssignments, setStageAssignments] = useState<Partial<Record<PlotStageId, string>>>({});
  const [selectedStage, setSelectedStage] = useState<PlotStageId>('exposition');

  // Relation id -> user selected RelationTypeId
  const [relationChoices, setRelationChoices] = useState<Record<string, RelationTypeId>>({});
  const [selectedRelationId, setSelectedRelationId] = useState<string>('');

  // Literary devices: excerpt id -> selected device
  const [deviceChoices, setDeviceChoices] = useState<Record<string, LiteraryDeviceId>>({});

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setStageAssignments({});
    setSelectedStage('exposition');
    const initRel: Record<string, RelationTypeId> = {};
    relations.forEach((rel) => {
      if (rel.editable === false) {
        initRel[rel.id] = rel.expectedType;
      }
    });
    setRelationChoices(initRel);
    setSelectedRelationId(relations[0]?.id || '');
    setDeviceChoices({});
    setFeedback(null);
    setIsSuccess(false);
  }, [config, workIdx, relations]);

  const assignedEpisodeIds = useMemo(() => new Set(Object.values(stageAssignments).filter(Boolean)), [stageAssignments]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      storyTitle: config.storyTitle || activePreset.title,
      stageAssignments,
      relationChoices,
      deviceChoices,
    });
  }, [activeMode, config.storyTitle, activePreset.title, stageAssignments, relationChoices, deviceChoices, onStateChange]);

  // Node coordinates cache for canvas click hit-testing
  const stageCoords = useMemo(() => {
    const w = 520;
    const h = 250;
    const padX = 56;
    const spanX = w - padX * 2;
    return PLOT_STAGES.map((stage, idx) => ({
      stage,
      x: padX + (idx / (PLOT_STAGES.length - 1)) * spanX,
      y: h - 48 - stage.tensionY * (h - 92),
    }));
  }, []);

  const charCoords = useMemo(() => {
    const w = 520;
    const h = 250;
    const cx = w / 2;
    const cy = h / 2 + 4;
    const rx = 165;
    const ry = 76;
    return characters.map((char, idx) => {
      const angle = -Math.PI / 2 + (idx / Math.max(1, characters.length)) * Math.PI * 2;
      return {
        char,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }, [characters]);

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

    if (activeMode === 'plot_arc') {
      // Subtle horizontal tension guidelines
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 0.8;
      ctx.setLineDash([3, 4]);
      [0.25, 0.55, 0.9].forEach((lvl) => {
        const gy = h - 48 - lvl * (h - 92);
        ctx.beginPath();
        ctx.moveTo(28, gy);
        ctx.lineTo(w - 28, gy);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Пік напруги', 14, 24);
      ctx.fillText('Спокій / підсумок', 14, h - 44);

      // Smooth Freytag arc curve
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      stageCoords.forEach((pt, idx) => {
        if (idx === 0) {
          ctx.moveTo(pt.x, pt.y);
        } else {
          const prev = stageCoords[idx - 1];
          const midX = (prev.x + pt.x) / 2;
          ctx.bezierCurveTo(midX, prev.y, midX, pt.y, pt.x, pt.y);
        }
      });
      ctx.stroke();

      // Stage nodes
      stageCoords.forEach(({ stage, x, y }) => {
        const assignedId = stageAssignments[stage.id];
        const isAssigned = Boolean(assignedId);
        const isSelected = selectedStage === stage.id;

        if (isSelected) {
          ctx.strokeStyle = palette.primaryDark;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(x, y, 18, 0, Math.PI * 2);
          ctx.stroke();
        }

        const fillCol = isAssigned ? palette.okBg : palette.surfaceAlt;
        const strokeCol = isAssigned ? palette.okBorder : isSelected ? palette.accent : palette.border;

        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        drawDualCodedMarker(
          ctx,
          stage.shape,
          x,
          y,
          5.5,
          isAssigned ? palette.okText : palette.accent,
          palette.surface,
          1.2
        );

        // Stage label below node
        ctx.fillStyle = isSelected ? palette.primaryDark : palette.text;
        ctx.font = isSelected ? 'bold 11px sans-serif' : '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(stage.shortLabel, x, h - 18);
        if (isAssigned) {
          ctx.fillStyle = palette.okText;
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('✓ обрано', x, y - 19);
        }
      });
      return;
    }

    // Character Relationship Map mode
    // Draw relation edges first
    relations.forEach((rel) => {
      const a = charCoords.find((c) => c.char.id === rel.fromId);
      const b = charCoords.find((c) => c.char.id === rel.toId);
      if (!a || !b) return;

      const userType = relationChoices[rel.id];
      const isSelected = selectedRelationId === rel.id;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;

      ctx.save();
      if (!userType) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = isSelected ? palette.accent : palette.borderHover;
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (userType === 'conflict') {
        ctx.setLineDash([7, 4]);
        ctx.strokeStyle = palette.errBorder;
        ctx.lineWidth = isSelected ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (userType === 'family') {
        ctx.strokeStyle = palette.okBorder;
        ctx.lineWidth = isSelected ? 4 : 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        ctx.strokeStyle = userType === 'mentor' ? palette.hlBorder : palette.accent;
        ctx.lineWidth = isSelected ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();

      // Midpoint dual marker plate
      const markerShape: DualMarkerShape = userType ? RELATION_META[userType].shape : 'circle';
      const markerColor = userType
        ? userType === 'conflict'
          ? palette.errText
          : userType === 'family'
          ? palette.okText
          : palette.accent
        : palette.textMuted;

      ctx.fillStyle = palette.surface;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSelected ? palette.primaryDark : palette.border;
      ctx.lineWidth = isSelected ? 2 : 1.2;
      ctx.stroke();

      drawDualCodedMarker(ctx, markerShape, mx, my, 4.8, markerColor, palette.surface, 1.1);
    });

    // Draw character nodes on top
    charCoords.forEach(({ char, x, y }) => {
      const boxW = Math.min(148, Math.max(96, char.name.length * 7.8 + 18));
      const boxH = 38;
      ctx.fillStyle = palette.surfaceAlt;
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 1.8;

      const rx = x - boxW / 2;
      const ry = y - boxH / 2;
      ctx.fillRect(rx, ry, boxW, boxH);
      ctx.strokeRect(rx, ry, boxW, boxH);

      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(char.name, x, y - 2);

      ctx.fillStyle = palette.textMuted;
      ctx.font = '10px sans-serif';
      ctx.fillText(char.role.slice(0, 22), x, y + 12);
    });
  }, [
    activeMode,
    stageCoords,
    charCoords,
    stageAssignments,
    selectedStage,
    relations,
    relationChoices,
    selectedRelationId,
    visualThemeKey,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) * canvasRef.current.width) / rect.width;
    const cy = ((e.clientY - rect.top) * canvasRef.current.height) / rect.height;

    if (activeMode === 'plot_arc') {
      let best: PlotStageId | null = null;
      let bestDist = 42;
      stageCoords.forEach(({ stage, x, y }) => {
        const d = Math.hypot(cx - x, cy - y);
        if (d < bestDist) {
          bestDist = d;
          best = stage.id;
        }
      });
      if (best) {
        setSelectedStage(best);
      }
      return;
    }

    // Character map: select clicked edge midpoint
    let bestRel: string | null = null;
    let bestDist = 34;
    relations.forEach((rel) => {
      const a = charCoords.find((c) => c.char.id === rel.fromId);
      const b = charCoords.find((c) => c.char.id === rel.toId);
      if (!a || !b) return;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const d = Math.hypot(cx - mx, cy - my);
      if (d < bestDist) {
        bestDist = d;
        bestRel = rel.id;
      }
    });
    if (bestRel) {
      setSelectedRelationId(bestRel);
    }
  };

  const assignEpisodeToStage = (stageId: PlotStageId, episodeId: string) => {
    if (isReadOnly) return;
    setStageAssignments((prev) => {
      const next: Partial<Record<PlotStageId, string>> = {};
      (Object.keys(prev) as PlotStageId[]).forEach((k) => {
        if (prev[k] !== episodeId && k !== stageId) {
          next[k] = prev[k];
        }
      });
      next[stageId] = episodeId;
      return next;
    });
    setFeedback(null);
    setIsSuccess(false);

    // Advance selection automatically to next unassigned stage
    const curIdx = PLOT_STAGES.findIndex((s) => s.id === stageId);
    const nextUnassigned = PLOT_STAGES.slice(curIdx + 1).find((s) => s.id !== stageId && !stageAssignments[s.id]);
    if (nextUnassigned) {
      setSelectedStage(nextUnassigned.id);
    }
  };

  const clearStage = (stageId: PlotStageId) => {
    if (isReadOnly) return;
    setStageAssignments((prev) => {
      const copy = { ...prev };
      delete copy[stageId];
      return copy;
    });
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    if (activeMode === 'plot_arc') {
      const missing = PLOT_STAGES.filter((s) => !stageAssignments[s.id]);
      if (missing.length > 0) {
        setIsSuccess(false);
        const hint = `Заповніть усі 5 етапів сюжету (залишилося: ${missing.map((m) => m.label).join(', ')}).`;
        setFeedback(`📖 ${hint}`);
        onWrongAttempt?.({
          signature: 'story_plot_incomplete',
          expected: 5,
          actual: 5 - missing.length,
          misconceptionHint: hint,
        });
        return;
      }

      const wrong = PLOT_STAGES.filter((s) => {
        const ep = episodes.find((e) => e.id === stageAssignments[s.id]);
        return !ep || ep.expectedStage !== s.id;
      });

      if (wrong.length === 0) {
        setIsSuccess(true);
        setFeedback('✅ Композиційна дуга твору побудована точно: від експозиції до кульмінації й розв’язки!');
        onSubmitAnswer?.({
          mode: 'plot_arc',
          storyTitle: config.storyTitle || activePreset.title,
          stageAssignments,
        });
      } else {
        setIsSuccess(false);
        const hint = `Перевірте позиції: ${wrong.map((w) => w.label).join(', ')}. Подумайте, де напруга досягає найвищої точки.`;
        setFeedback(`🔍 ${hint}`);
        onWrongAttempt?.({
          signature: 'story_plot_order_error',
          expected: PLOT_STAGES.map((s) => s.id),
          actual: wrong.map((w) => w.id),
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (activeMode === 'literary_devices') {
      const unanswered = excerpts.filter((ex) => !deviceChoices[ex.id]);
      if (unanswered.length > 0) {
        setIsSuccess(false);
        const hint = `Визначте художній засіб для всіх уривків (залишилося: ${unanswered.length}).`;
        setFeedback(`✨ ${hint}`);
        onWrongAttempt?.({
          signature: 'literary_devices_incomplete',
          expected: excerpts.length,
          actual: excerpts.length - unanswered.length,
          misconceptionHint: hint,
        });
        return;
      }

      const wrongDevs = excerpts.filter((ex) => deviceChoices[ex.id] !== ex.expectedDevice);
      if (wrongDevs.length === 0) {
        setIsSuccess(true);
        setFeedback('✅ Усі художні засоби (епітети, порівняння, метафори, уособлення) визначено точно!');
        onSubmitAnswer?.({
          mode: 'literary_devices',
          deviceChoices,
        });
      } else {
        setIsSuccess(false);
        const first = wrongDevs[0];
        const expectedMeta = LITERARY_DEVICES.find((d) => d.id === first.expectedDevice);
        setFeedback(`🔎 Перевірте уривок ${first.quote.slice(0, 36)}… ${expectedMeta?.hint || ''}`);
        onWrongAttempt?.({
          signature: `literary_device_${first.id}`,
          expected: first.expectedDevice,
          actual: deviceChoices[first.id],
          misconceptionHint: expectedMeta?.hint || 'Зверніть увагу на спосіб створення образу в тексті.',
        });
      }
      return;
    }

    const editableRels = relations.filter((r) => r.editable !== false);
    const unanswered = editableRels.filter((r) => !relationChoices[r.id]);
    if (unanswered.length > 0) {
      setIsSuccess(false);
      const hint = `Оберіть тип зв’язку для всіх виділених пар персонажів (залишилося: ${unanswered.length}).`;
      setFeedback(`🕸️ ${hint}`);
      onWrongAttempt?.({
        signature: 'story_relations_incomplete',
        expected: editableRels.length,
        actual: editableRels.length - unanswered.length,
        misconceptionHint: hint,
      });
      return;
    }

    const wrongRels = editableRels.filter((r) => relationChoices[r.id] !== r.expectedType);
    if (wrongRels.length === 0) {
      setIsSuccess(true);
      setFeedback('✅ Карта зв’язків між персонажами складена безпомилково!');
      onSubmitAnswer?.({
        mode: 'character_map',
        storyTitle: config.storyTitle || activePreset.title,
        relationChoices,
      });
    } else {
      setIsSuccess(false);
      const hint = `Уточніть ${wrongRels.length} зв’язок(и) між героями за змістом твору.`;
      setFeedback(`🔎 ${hint}`);
      onWrongAttempt?.({
        signature: 'story_relations_mismatch',
        expected: wrongRels.map((r) => ({ id: r.id, expected: r.expectedType })),
        actual: wrongRels.map((r) => ({ id: r.id, chosen: relationChoices[r.id] })),
        misconceptionHint: hint,
      });
    }
  };

  const selectedStageMeta = PLOT_STAGES.find((s) => s.id === selectedStage) || PLOT_STAGES[0];
  const selectedRelation = relations.find((r) => r.id === selectedRelationId) || relations[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        <span>
          {config.instruction ||
            (activeMode === 'character_map'
              ? '🕸️ Дослідіть карту зв’язків між персонажами твору та визначте характер кожного стосунку (союз, конфлікт, наставництво, родина).'
              : activeMode === 'literary_devices'
              ? '✨ Прочитайте художні уривки й визначте, який образний засіб у них використано (епітет, порівняння, метафора, уособлення).'
              : '📈 Розташуйте ключові епізоди твору на композиційній дузі (Експозиція → Зав’язка → Розвиток дії → Кульмінація → Розв’язка).')}
        </span>
        {onHintRequest && (
          <Button type="button" size="sm" variant="outline" onClick={onHintRequest}>
            💡 Підказка
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        {!lockedMode && (
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'plot_arc' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('plot_arc');
                setFeedback(null);
              }}
            >
              📈 Композиційна дуга
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'character_map' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('character_map');
                setFeedback(null);
              }}
            >
              🕸️ Карта персонажів
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'literary_devices' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('literary_devices');
                setFeedback(null);
              }}
            >
              ✨ Художні засоби
            </Button>
          </div>
        )}

        {activeMode !== 'literary_devices' && !hasCustomEpisodes && !hasCustomChars && !isReadOnly && (
          <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
            {DEFAULT_WORKS.map((w, idx) => (
              <Button
                key={w.id}
                type="button"
                size="sm"
                variant={workIdx === idx ? 'accent' : 'outline'}
                onClick={() => setWorkIdx(idx)}
              >
                {w.title}
              </Button>
            ))}
          </div>
        )}
      </div>

      {activeMode !== 'literary_devices' && (
        <SafeCanvasStage
          mobileHint={
            activeMode === 'plot_arc'
              ? `${Object.keys(stageAssignments).length}/5 етапів заповнено`
              : `${characters.length} героїв · ${relations.length} зв’язків`
          }
          liveDescription={
            activeMode === 'plot_arc'
              ? `Композиційна дуга сюжету: призначено ${Object.keys(stageAssignments).length} із 5 сюжетних етапів.`
              : `Карта персонажів: ${characters.length} героїв і ${relations.length} зв’язків між ними.`
          }
          mobileFullHelp="Натисніть на вершину сюжетної дуги на графіку (або на кнопку етапу нижче), потім оберіть відповідний епізод із переліку. У карті персонажів натисніть на вузол зв’язку між героями, щоб задати його тип."
        >
          <canvas
            ref={canvasRef}
            width={520}
            height={250}
            onClick={handleCanvasClick}
            className="w-full max-w-full h-auto block bg-[var(--surface)] cursor-pointer"
            aria-label="Інтерактивна композиційна дуга твору та карта зв’язків персонажів"
          />
        </SafeCanvasStage>
      )}

      {activeMode === 'plot_arc' ? (
        <div className="space-y-3">
          {/* 5 stage slots */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {PLOT_STAGES.map((stage) => {
              const epId = stageAssignments[stage.id];
              const ep = episodes.find((e) => e.id === epId);
              const isSelected = selectedStage === stage.id;
              return (
                <div
                  key={stage.id}
                  onClick={() => setSelectedStage(stage.id)}
                  className={`p-2 rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--hl-bg)]'
                      : ep
                      ? 'border-[var(--ok-border)] bg-[var(--ok-bg)]'
                      : 'border-[var(--border)] bg-[var(--surface-alt)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 font-bold text-[var(--primary-dark)]">
                    <span>{stage.shortLabel}</span>
                    {ep && !isReadOnly && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          clearStage(stage.id);
                        }}
                        className="text-[var(--err-text)] px-1 hover:opacity-75 cursor-pointer"
                        aria-label={`Очистити ${stage.label}`}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-[var(--text)]">
                    {ep ? ep.title : <span className="text-[var(--text-muted)] italic">Оберіть епізод…</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {!isReadOnly && (
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <div className="text-xs font-bold text-[var(--primary-dark)]">
                Етап «{selectedStageMeta.label}» — <span className="font-normal text-[var(--text-muted)]">{selectedStageMeta.desc}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {episodes.map((ep) => {
                  const used = assignedEpisodeIds.has(ep.id);
                  const isCurrent = stageAssignments[selectedStage] === ep.id;
                  return (
                    <Button
                      key={ep.id}
                      type="button"
                      size="sm"
                      variant={isCurrent ? 'accent' : used ? 'outline' : 'primary'}
                      onClick={() => assignEpisodeToStage(selectedStage, ep.id)}
                    >
                      {used && !isCurrent ? `✓ ${ep.title}` : ep.title}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : activeMode === 'literary_devices' ? (
        <div className="space-y-2.5">
          {excerpts.map((ex) => {
            const picked = deviceChoices[ex.id];
            return (
              <div
                key={ex.id}
                className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2"
              >
                <div className="text-sm font-semibold text-[var(--primary-dark)]">{ex.quote}</div>
                {ex.authorNote && <div className="text-[11px] text-[var(--text-muted)]">{ex.authorNote}</div>}
                <div className="flex flex-wrap gap-1.5">
                  {LITERARY_DEVICES.map((dev) => (
                    <Button
                      key={dev.id}
                      type="button"
                      size="sm"
                      disabled={isReadOnly}
                      variant={picked === dev.id ? 'accent' : 'outline'}
                      onClick={() => {
                        setDeviceChoices((prev) => ({ ...prev, [ex.id]: dev.id }));
                        setFeedback(null);
                        setIsSuccess(false);
                      }}
                    >
                      {dev.label}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Relation selector tabs */}
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {relations.map((rel) => {
              const fromName = characters.find((c) => c.id === rel.fromId)?.name || rel.fromId;
              const toName = characters.find((c) => c.id === rel.toId)?.name || rel.toId;
              const chosen = relationChoices[rel.id];
              return (
                <Button
                  key={rel.id}
                  type="button"
                  size="sm"
                  variant={selectedRelationId === rel.id ? 'accent' : 'outline'}
                  onClick={() => setSelectedRelationId(rel.id)}
                >
                  {fromName} ↔ {toName} {chosen ? `(${RELATION_META[chosen].glyph})` : ''}
                </Button>
              );
            })}
          </div>

          {selectedRelation && (
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <div className="text-xs font-bold text-[var(--primary-dark)]">
                Зв’язок:{' '}
                {characters.find((c) => c.id === selectedRelation.fromId)?.name} ↔{' '}
                {characters.find((c) => c.id === selectedRelation.toId)?.name}
                {selectedRelation.note && (
                  <span className="ml-2 font-normal text-[var(--text-muted)]">({selectedRelation.note})</span>
                )}
              </div>

              {selectedRelation.editable === false ? (
                <div className="text-xs text-[var(--text-muted)]">
                  Заданий автором тип: <strong className="text-[var(--text)]">{RELATION_META[selectedRelation.expectedType].label}</strong>
                </div>
              ) : (
                !isReadOnly && (
                  <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                    {(Object.keys(RELATION_META) as RelationTypeId[]).map((rt) => (
                      <Button
                        key={rt}
                        type="button"
                        size="sm"
                        variant={relationChoices[selectedRelation.id] === rt ? 'accent' : 'outline'}
                        onClick={() => {
                          setRelationChoices((prev) => ({ ...prev, [selectedRelation.id]: rt }));
                          setFeedback(null);
                          setIsSuccess(false);
                        }}
                      >
                        {RELATION_META[rt].glyph} {RELATION_META[rt].label}
                      </Button>
                    ))}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" size="md" variant="accent" onClick={handleVerify}>
            ✓ Перевірити аналіз твору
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
