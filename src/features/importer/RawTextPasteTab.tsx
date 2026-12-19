import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { ContentValidator, ValidationIssue } from '../../core/ingestion/content-validator';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import { downloadTextFile } from '../../core/export/course-exporter';

import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { dumpObjectToYaml } from '../../services/yaml/yamlSyntaxSanitizer';

interface RawTextPasteTabProps {
  onSuccess: (blocks: StoryBlockZod[], title: string, description: string, customQuestId?: string) => void;
  onSuccessBook?: (
    lessons: Array<{ id?: string; title: string; description?: string; blocks: StoryBlockZod[] }>,
    courseTitle?: string
  ) => void;
  onSuccessDevelopmental?: (rawText: string, title: string, itemCount: number) => void;
  onAddToQueue?: (items: ExtractedLessonItem[]) => void;
  queuedCount?: number;
  onOpenPromptBuilder?: () => void;
  rawText?: string;
  onChangeRawText?: (nextText: string) => void;
}

const getHumanBlockTypeLabel = (type: string): string => {
  switch (type) {
    case 'block_dialogue':
    case 'dialogue':
      return '💬 Діалог';
    case 'block_anchor_fact':
      return '📜 Контекст / Факт';
    case 'block_theory_rule':
      return '📖 Теорія / Приклад';
    case 'block_recognition_quiz':
      return '🎯 Тест';
    case 'block_notebook_task':
      return '📝 Практика у чернетці';
    case 'block_interactive_sandbox':
    case 'sandbox':
      return '⚙️ Інтерактивний симулятор';
    case 'block_boss_challenge':
      return '🏆 Самостійне завдання';
    case 'block_somatic_pause':
    case 'somatic_break':
      return '🧘 Пауза';
    default:
      return '📌 Етап уроку';
  }
};

export const RawTextPasteTab: React.FC<RawTextPasteTabProps> = ({
  onSuccess,
  onSuccessBook,
  onSuccessDevelopmental,
  onAddToQueue,
  queuedCount = 0,
  onOpenPromptBuilder,
  rawText: controlledRawText,
  onChangeRawText,
}) => {
  const [uncontrolledRawText, setUncontrolledRawText] = useState('');
  const rawText = controlledRawText !== undefined ? controlledRawText : uncontrolledRawText;
  const setRawText = (next: string) => {
    if (onChangeRawText) {
      onChangeRawText(next);
    } else {
      setUncontrolledRawText(next);
    }
  };

  const [parsedBlocks, setParsedBlocks] = useState<StoryBlockZod[]>([]);
  const [parsedTitle, setParsedTitle] = useState('');
  const [parsedDesc, setParsedDesc] = useState('');
  const [parsedId, setParsedId] = useState('');
  const [parsedBookLessons, setParsedBookLessons] = useState<
    Array<{ id?: string; title: string; description?: string; blocks: StoryBlockZod[] }>
  >([]);
  const [parsedDevPack, setParsedDevPack] = useState<{
    packTitle: string;
    packType: 'developmental' | 'life_cartridge';
    itemCount: number;
  } | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [isCompiled, setIsCompiled] = useState(false);
  const [convertedYaml, setConvertedYaml] = useState<string>('');
  const [conversionNotice, setConversionNotice] = useState<string>('');
  const [parsedSourceFormat, setParsedSourceFormat] = useState<'json' | 'yaml' | 'shorthand'>('yaml');

  const inputLooksLikeJson = YamlCurriculumParser.looksLikeJson(rawText);

  const handleConvertJsonToYaml = () => {
    if (!rawText.trim()) return;
    const conv = YamlCurriculumParser.convertJsonToYaml(rawText);
    if (conv.error || !conv.yaml) {
      setConversionNotice('');
      setIssues([
        {
          path: 'Конвертація JSON → YAML',
          message: conv.error || 'Не вдалося перетворити JSON у YAML.',
          suggestion:
            'Перевірте подвійні лапки, закриваючі дужки { } / [ ] та відсутність зайвих слів поза JSON.',
        },
      ]);
      setIsCompiled(true);
      return;
    }
    setRawText(conv.yaml);
    setConvertedYaml(conv.yaml);
    setParsedSourceFormat('json');
    setIssues([]);
    setIsCompiled(false);
    setConversionNotice(
      '✅ JSON конвертовано у чистий YAML (2 пробіли). Натисніть «Скомпілювати», а потім «➕ Додати до списку», щоб накопичити теми.'
    );
  };

  const handleDownloadConvertedYaml = () => {
    if (!convertedYaml) return;
    const safeName = (parsedId || parsedTitle || 'curriculum_export')
      .toLowerCase()
      .replace(/[^a-z0-9а-яіїєґ_-]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
    downloadTextFile(`${safeName || 'curriculum_export'}.yaml`, convertedYaml, 'text/yaml;charset=utf-8');
  };

  const sampleShorthand = `# title: Моделювання руху тіла під кутом
## Практичний урок із налаштування балістичної траєкторії

> Галілео Галілей довів, що траєкторія тіла, кинутого під кутом до горизонту, є параболою.
@Наставник [idea]: Обчисліть оптимальний кут та початкову швидкість для досягнення дальності 450 м!
= Максимальна дальність польоту без опору повітря досягається під кутом 45°.
? Під яким кутом до горизонту дальність польоту без опору повітря буде найбільшою?
+ 45° (Правильно! Саме при 45° sin(2α) = 1.)
- 30°
- 90°
[Зошит: Обчисліть 15 × 30 у чорновику | ключ: distance | відповідь: 450 | од: м]
[Рушій: ballistic-trajectory | targetDistanceMeters: 450 | gravity: 9.81]
[Пауза: double_sigh | 30]`;

  const handleCompile = () => {
    if (!rawText.trim()) return;
    const prevConvertedYaml = convertedYaml;
    const wasManualJsonConversion = Boolean(prevConvertedYaml) && parsedSourceFormat === 'json';
    setParsedDevPack(null);
    setParsedBookLessons([]);
    setConvertedYaml('');
    setConversionNotice('');

    const isJsonInput = YamlCurriculumParser.looksLikeJson(rawText);
    let sourceYamlForDownload = wasManualJsonConversion ? prevConvertedYaml : '';
    setParsedSourceFormat(isJsonInput || wasManualJsonConversion ? 'json' : 'yaml');

    if (isJsonInput) {
      const conv = YamlCurriculumParser.convertJsonToYaml(rawText);
      if (conv.error || !conv.yaml) {
        setParsedBlocks([]);
        setParsedTitle('Помилка синтаксису JSON');
        setParsedDesc('');
        setParsedId('');
        setIssues([
          {
            path: 'JSON-сценарій',
            message: conv.error || 'Не вдалося розібрати JSON-рядок.',
            suggestion:
              'Перевірте, чи всі ключі й рядки взяті в подвійні лапки " ", немає зайвих ком і коментарів.',
          },
        ]);
        setIsCompiled(true);
        return;
      }
      sourceYamlForDownload = conv.yaml;
    }

    if (
      DevelopmentalContentService.isDevelopmentalPackYaml(
        rawText,
        isJsonInput ? 'pasted_developmental.json' : 'pasted_developmental.yaml'
      )
    ) {
      try {
        const dev = YamlDevelopmentalParser.parseCustomPack(
          rawText,
          isJsonInput ? 'pasted_developmental.json' : 'pasted_developmental.yaml'
        );
        setParsedBlocks([]);
        setParsedTitle(dev.packTitle);
        setParsedDesc(
          dev.packType === 'life_cartridge'
            ? 'Життєвий картридж (Право, Валеологія, Екологія, Дикція, Стресостійкість)'
            : 'Розвивальний контур (паузи, постановка голосу, ігри перемикання)'
        );
        setParsedId(dev.packId);
        setParsedDevPack({
          packTitle: dev.packTitle,
          packType: dev.packType,
          itemCount: dev.itemCount,
        });
        setConvertedYaml(sourceYamlForDownload);
        setIssues([]);
        setIsCompiled(true);
        return;
      } catch (err) {
        setParsedBlocks([]);
        setParsedTitle(isJsonInput ? 'Помилка розвивального JSON' : 'Помилка розвивального YAML');
        setParsedDesc('');
        setParsedId('');
        setIssues([
          {
            path: isJsonInput ? 'Розвивальний JSON' : 'Розвивальний YAML',
            message: (err as Error).message || 'Не вдалося розібрати розвивальний пакет.',
            suggestion:
              'Перевірте структуру packType: "developmental" та масиви scenarios / cases / tongueTwisters.',
          },
        ]);
        setIsCompiled(true);
        return;
      }
    }

    const looksStructuredYaml =
      isJsonInput ||
      YamlCurriculumParser.looksLikeYaml(rawText) ||
      /(?:^|\n)\s*(?:blocks|pipeline|steps|stages|scenes|tasks|sections|phases|parts|slides|episodes|activities|items|elements|lesson|chapter|chapters|lessons|scenario|quest|module|unit|course)\s*:/i.test(
        rawText
      ) ||
      /(?:^|\n)\s*-\s+(?:type|blockType|kind|theory|fact|rule|dialogue|quiz|task|boss)\s*:/i.test(rawText);

    if (looksStructuredYaml) {
      try {
        const bookResult = YamlCurriculumParser.parseBookLessonsYaml(
          rawText,
          isJsonInput ? 'pasted_lesson.json' : 'pasted_lesson.yaml'
        );
        if (bookResult.lessons.length > 1) {
          const allIssues: ValidationIssue[] = [];
          const normalizedLessons = bookResult.lessons.map((l) => {
            const val = ContentValidator.validateBlocks(l.pipeline);
            if (val.issues.length > 0) {
              allIssues.push(
                ...val.issues.map((iss) => ({
                  ...iss,
                  path: `${l.title} · ${iss.path}`,
                }))
              );
            }
            return {
              id: l.id,
              title: l.title,
              description: l.description,
              blocks: val.data || (l.pipeline as StoryBlockZod[]),
            };
          });
          setParsedBookLessons(normalizedLessons);
          setParsedBlocks(normalizedLessons[0]?.blocks || []);
          setParsedTitle(
            bookResult.courseMeta?.name || `Серія уроків (${normalizedLessons.length})`
          );
          setParsedDesc(bookResult.courseMeta?.description || 'Курс із кількох уроків.');
          setParsedId(bookResult.courseMeta?.id || '');
          setConvertedYaml(sourceYamlForDownload);
          setIssues(allIssues);
          setIsCompiled(true);
          return;
        }

        const yamlResult = bookResult.lessons[0];
        const validationResult = ContentValidator.validateBlocks(yamlResult.pipeline);
        setParsedBlocks(validationResult.data || (yamlResult.pipeline as StoryBlockZod[]));
        setParsedTitle(yamlResult.title);
        setParsedDesc(yamlResult.description || 'Навчальний урок із практичними вправами.');
        setParsedId(yamlResult.id);
        setConvertedYaml(sourceYamlForDownload);
        setIssues(validationResult.issues);
        setIsCompiled(true);
        return;
      } catch (err) {
        setParsedBlocks([]);
        setParsedTitle(isJsonInput ? 'Помилка структури JSON' : 'Помилка структури YAML');
        setParsedDesc('');
        setParsedId('');
        setIssues([
          {
            path: isJsonInput ? 'JSON-сценарій' : 'YAML-сценарій',
            message: (err as Error).message || 'Не вдалося розібрати структуру.',
            suggestion: isJsonInput
              ? 'Перевірте структуру об’єкта (title, blocks[] або course + chapters[]).'
              : 'Перевірте відступи (2 пробіли) та лапки біля рядків із двокрапкою (або генеруйте у JSON).',
          },
        ]);
        setIsCompiled(true);
        return;
      }
    }

    const multiChapters = TextShorthandParser.parseMultiChapterBook(rawText);
    if (multiChapters.length > 1) {
      const allIssues: ValidationIssue[] = [];
      const normalizedLessons = multiChapters.map((ch) => {
        const val = ContentValidator.validateBlocks(ch.blocks);
        if (val.issues.length > 0) {
          allIssues.push(
            ...val.issues.map((iss) => ({
              ...iss,
              path: `${ch.title} · ${iss.path}`,
            }))
          );
        }
        return {
          id: ch.id,
          title: ch.title,
          description: ch.description,
          blocks: val.data || [],
        };
      });
      setParsedBookLessons(normalizedLessons);
      setParsedBlocks(normalizedLessons[0]?.blocks || []);
      setParsedTitle(`Серія уроків (${normalizedLessons.length})`);
      setParsedDesc('Курс із кількох розділів.');
      setParsedId('');
      setIssues(allIssues);
      setIsCompiled(true);
      return;
    }

    const shorthandResult = multiChapters[0] || TextShorthandParser.parse(rawText);
    const validationResult = ContentValidator.validateBlocks(shorthandResult.blocks);

    setParsedBlocks(validationResult.data || []);
    setParsedTitle(shorthandResult.title);
    setParsedDesc(shorthandResult.description || 'Навчальний урок із практичними вправами.');
    setParsedId(shorthandResult.id);
    setParsedSourceFormat('shorthand');
    setIssues(validationResult.issues);
    setIsCompiled(true);
  };

  const resetCompiledState = () => {
    setParsedBlocks([]);
    setParsedBookLessons([]);
    setParsedDevPack(null);
    setParsedTitle('');
    setParsedDesc('');
    setParsedId('');
    setConvertedYaml('');
    setConversionNotice('');
    setIssues([]);
    setIsCompiled(false);
  };

  const buildQueueItemsFromCompiled = (): ExtractedLessonItem[] => {
    const stamp = Date.now();
    if (parsedDevPack) {
      return [
        {
          fileName: `pasted_dev_${stamp}.${parsedSourceFormat === 'json' ? 'json' : 'yaml'}`,
          id: parsedId || `dev_pack_${stamp}`,
          title: parsedDevPack.packTitle,
          description: parsedDesc,
          fileType: 'developmental_pack',
          pipeline: [],
          developmentalMeta: {
            packId: parsedId || `dev_pack_${stamp}`,
            packTitle: parsedDevPack.packTitle,
            packType: parsedDevPack.packType,
            itemCount: parsedDevPack.itemCount,
          },
          textContent: convertedYaml || rawText,
          sourceFormat: parsedSourceFormat,
          convertedYaml: convertedYaml || undefined,
        },
      ];
    }

    if (parsedBookLessons.length > 1) {
      return parsedBookLessons.map((lesson, idx) => {
        const lessonId =
          lesson.id && !/^lesson_\d+$/i.test(lesson.id)
            ? lesson.id
            : TextShorthandParser.sanitizeId(lesson.title || `lesson_${stamp}_${idx + 1}`) ||
              `lesson_${stamp}_${idx + 1}`;
        return {
          fileName: `pasted_${String(queuedCount + idx + 1).padStart(2, '0')}.${
            parsedSourceFormat === 'json' ? 'json' : 'yaml'
          }`,
          id: lessonId,
          title: lesson.title || `Урок ${idx + 1}`,
          description: lesson.description,
          fileType: 'lesson',
          pipeline: lesson.blocks,
          sourceFormat: parsedSourceFormat,
          convertedYaml: dumpObjectToYaml({
            id: lessonId,
            title: lesson.title,
            description: lesson.description,
            blocks: lesson.blocks,
          }),
        };
      });
    }

    if (parsedBlocks.length > 0) {
      const lessonId =
        parsedId ||
        TextShorthandParser.sanitizeId(parsedTitle || `lesson_${stamp}`) ||
        `lesson_${stamp}`;
      return [
        {
          fileName: `pasted_${String(queuedCount + 1).padStart(2, '0')}.${
            parsedSourceFormat === 'json' ? 'json' : 'yaml'
          }`,
          id: lessonId,
          title: parsedTitle || 'Новий урок',
          description: parsedDesc,
          fileType: 'lesson',
          pipeline: parsedBlocks,
          sourceFormat: parsedSourceFormat,
          convertedYaml:
            convertedYaml ||
            dumpObjectToYaml({
              id: lessonId,
              title: parsedTitle,
              description: parsedDesc,
              blocks: parsedBlocks,
            }),
        },
      ];
    }

    return [];
  };

  const handleAddCompiledToQueue = () => {
    if (!onAddToQueue) return;
    const items = buildQueueItemsFromCompiled();
    if (items.length === 0) return;
    onAddToQueue(items);
    resetCompiledState();
  };

  const handleLaunch = () => {
    if (parsedDevPack && onSuccessDevelopmental) {
      onSuccessDevelopmental(rawText, parsedDevPack.packTitle, parsedDevPack.itemCount);
      return;
    }
    if (parsedBookLessons.length > 1 && onSuccessBook) {
      onSuccessBook(parsedBookLessons, parsedTitle);
      return;
    }
    if (parsedBlocks.length > 0) {
      onSuccess(parsedBlocks, parsedTitle, parsedDesc, parsedId);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="status-panel status-panel--success space-y-1">
        <span className="font-bold block">
          ✍️ Накопичувальний парсер (1–2 теми JSON / YAML / теги → список → імпорт):
        </span>
        <p className="text-[11px] leading-relaxed font-medium">
          Вставте <strong>JSON</strong> (одну тему, масив тем або кілька JSON-блоків підряд), готовий <strong>YAML</strong> чи теги (<code className="code-inline">&gt;</code>, <code className="code-inline">@</code>, <code className="code-inline">=</code>, <code className="code-inline">?</code>). Натисніть <strong>«Скомпілювати»</strong> → <strong>«➕ Додати до списку»</strong> — і поле очиститься, щоб додати ще наступні теми!
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <label className="font-bold text-[var(--color-text)]">JSON, YAML або текстовий сценарій уроку / книги:</label>
          <div className="flex flex-wrap gap-2">
            {onOpenPromptBuilder && (
              <button
                type="button"
                onClick={onOpenPromptBuilder}
                className="btn btn-outline text-[11px] font-bold px-2.5 py-1"
              >
                🤖 Конструктор промтів
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRawText(sampleShorthand);
                setConvertedYaml('');
                setConversionNotice('');
                setIsCompiled(false);
              }}
              className="text-[11px] text-[var(--color-primary-dark)] hover:underline font-bold cursor-pointer"
            >
              📋 Вставити приклад чернетки
            </button>
            {rawText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setConvertedYaml('');
                  setConversionNotice('');
                  setIsCompiled(false);
                  setIssues([]);
                }}
                className="text-[11px] text-[var(--color-danger-text)] hover:underline font-bold cursor-pointer"
              >
                🗑️ Очистити
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={8}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setConvertedYaml('');
            setConversionNotice('');
            setIsCompiled(false);
          }}
          placeholder="Вставте чистий JSON (рекомендовано), YAML (урок або цілу книгу) чи текстовий сценарій тут..."
          className="input-field font-mono text-xs p-3 leading-relaxed w-full"
        />
      </div>

      {conversionNotice && (
        <div className="status-panel status-panel--success text-[11px] font-semibold">
          {conversionNotice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={handleCompile} className="flex-1 min-w-[220px] font-bold">
          ⚙️ Скомпілювати та перевірити структуру
        </Button>
        {inputLooksLikeJson && (
          <Button variant="outline" onClick={handleConvertJsonToYaml} className="font-bold">
            🔄 JSON → YAML
          </Button>
        )}
      </div>

      {isCompiled && (
        <div className="space-y-3 pt-2">
          {issues.length > 0 ? (
            <div className="status-panel status-panel--danger space-y-2">
              <span className="font-bold flex items-center gap-1">
                ⚠️ Виявлено зауваження до структури ({issues.length}):
              </span>
              <ul className="space-y-1 text-[11px]">
                {issues.map((iss, idx) => (
                  <li key={idx} className="p-2 rounded bg-[var(--color-surface)] border border-[var(--color-danger-border)]">
                    <strong>{iss.path}:</strong> {iss.message}
                    {iss.suggestion && <span className="block italic mt-0.5">💡 Підказка: {iss.suggestion}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ) : parsedDevPack ? (
            <div className="status-panel status-panel--success space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <span className="font-bold block">
                    🌿 Розвивальний пакет &quot;{parsedDevPack.packTitle}&quot; готовий ({parsedDevPack.itemCount} вправ/кейсів)
                  </span>
                  <span className="text-[11px] opacity-90">{parsedDesc}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onAddToQueue && (
                    <Button variant="accent" size="sm" onClick={handleAddCompiledToQueue} className="font-bold">
                      ➕ Додати до списку
                    </Button>
                  )}
                  {convertedYaml && (
                    <Button variant="outline" size="sm" onClick={handleDownloadConvertedYaml} className="font-bold">
                      💾 Завантажити .yaml
                    </Button>
                  )}
                  <Button
                    variant={onAddToQueue ? 'outline' : 'accent'}
                    size="sm"
                    onClick={handleLaunch}
                    className="font-bold"
                  >
                    🌿 Зберегти поза предметами
                  </Button>
                </div>
              </div>
            </div>
          ) : parsedBookLessons.length > 1 ? (
            <div className="status-panel status-panel--success space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-bold">
                  📚 Знайдено уроків: {parsedBookLessons.length} («{parsedTitle}»)
                </span>
                <div className="flex flex-wrap gap-2">
                  {onAddToQueue && (
                    <Button variant="accent" size="sm" onClick={handleAddCompiledToQueue} className="font-bold">
                      ➕ Додати до списку ({parsedBookLessons.length})
                    </Button>
                  )}
                  {convertedYaml && (
                    <Button variant="outline" size="sm" onClick={handleDownloadConvertedYaml} className="font-bold">
                      💾 Завантажити .yaml
                    </Button>
                  )}
                  <Button
                    variant={onAddToQueue ? 'outline' : 'accent'}
                    size="sm"
                    onClick={handleLaunch}
                    className="font-bold"
                  >
                    🚀 Імпортувати одразу
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-1.5 pt-1 max-h-48 overflow-y-auto">
                {parsedBookLessons.map((ch, idx) => (
                  <div
                    key={ch.id || idx}
                    className="p-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[11px] flex justify-between items-center gap-2"
                  >
                    <span className="font-bold text-[var(--color-primary-dark)]">
                      Урок {idx + 1}: {ch.title}
                    </span>
                    <span className="text-[var(--color-muted)] shrink-0">
                      {ch.blocks.length} етапів
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="status-panel status-panel--success space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-bold">
                  ✅ Урок «{parsedTitle}» готовий ({parsedBlocks.length} етапів)
                </span>
                <div className="flex flex-wrap gap-2">
                  {onAddToQueue && (
                    <Button variant="accent" size="sm" onClick={handleAddCompiledToQueue} className="font-bold">
                      ➕ Додати до списку
                    </Button>
                  )}
                  {convertedYaml && (
                    <Button variant="outline" size="sm" onClick={handleDownloadConvertedYaml} className="font-bold">
                      💾 Завантажити .yaml
                    </Button>
                  )}
                  <Button
                    variant={onAddToQueue ? 'outline' : 'accent'}
                    size="sm"
                    onClick={handleLaunch}
                    className="font-bold"
                  >
                    🚀 Імпортувати одразу
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5 pt-1 max-h-48 overflow-y-auto">
                {parsedBlocks.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[11px] flex justify-between items-center gap-2"
                  >
                    <span className="font-bold text-[var(--color-primary-dark)] shrink-0">
                      #{idx + 1} {getHumanBlockTypeLabel(b.type)}
                    </span>
                    <span className="text-[var(--color-muted)] truncate max-w-xs">
                      {(b as any).text ||
                        (b as any).ruleSummary ||
                        (b as any).contentSummary ||
                        (b as any).headline ||
                        (b as any).question ||
                        (b as any).notebookPrompt ||
                        (b as any).instruction ||
                        (b as any).title ||
                        'Етап сценарію'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
