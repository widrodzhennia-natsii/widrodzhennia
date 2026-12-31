import { MicroFeedDeckOptions, MicroFrame } from '../../core/contracts/microFeed.contract';
import { buildMicroFeedDeck } from '../../core/pedagogy/microFeedDeckBuilder';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { preloadKatex } from '../../components/ui/richtext/MathFormulaRenderer';

let modalChunkPromise: Promise<{ default: React.ComponentType }> | null = null;
let idleScheduled = false;

interface PrewarmedDeckEntry {
  signature: string;
  createdAt: number;
  promise: Promise<MicroFrame[]>;
}

let prewarmedDeck: PrewarmedDeckEntry | null = null;

export function preloadMicroFeedChunk(): Promise<{ default: React.ComponentType }> {
  if (!modalChunkPromise) {
    modalChunkPromise = import('./MicroFeedModal').then((m) => ({
      default: m.MicroFeedModal,
    }));
  }
  return modalChunkPromise;
}

function buildOptionsSignature(options: MicroFeedDeckOptions): string {
  return JSON.stringify({
    grades: [...options.targetGradeIds].sort(),
    cat: [...(options.subjectCategoryFilter || [])].sort(),
    subj: options.subjectIdFilter || '',
    chap: options.chapterIdFilter || '',
    focus: options.focusMode,
    order: options.topicOrderMode || 'mixed_topics',
    source: options.contentSourceMode || 'all',
    stubs: Boolean(options.includeSandboxStubs),
    count: options.count,
    chains: options.preferSystemicChains,
    nonce: options.variantNonce || 0,
    longText: Boolean(options.showLongPreparedTexts),
    comic: options.enableAnimatedComicCards !== false,
    humor: options.enablePlayfulComicHumor !== false,
    customLen: options.customSlides?.length || 0,
  });
}

export function prewarmMicroFeedDeck(options: MicroFeedDeckOptions): Promise<MicroFrame[]> {
  void preloadMicroFeedChunk();
  void preloadKatex().catch(() => {});
  const signature = buildOptionsSignature(options);
  const now = Date.now();
  if (prewarmedDeck && prewarmedDeck.signature === signature && now - prewarmedDeck.createdAt < 30_000) {
    return prewarmedDeck.promise;
  }
  const promise = buildMicroFeedDeck(options).catch((err) => {
    if (prewarmedDeck?.signature === signature) {
      prewarmedDeck = null;
    }
    throw err;
  });
  prewarmedDeck = { signature, createdAt: now, promise };
  return promise;
}

export function consumePrewarmedMicroFeedDeck(
  options: MicroFeedDeckOptions
): Promise<MicroFrame[]> | null {
  if (!prewarmedDeck) return null;
  const signature = buildOptionsSignature(options);
  const ageMs = Date.now() - prewarmedDeck.createdAt;
  if (prewarmedDeck.signature === signature && ageMs < 30_000) {
    const match = prewarmedDeck.promise;
    prewarmedDeck = null;
    return match;
  }
  return null;
}

export function scheduleMicroFeedIdlePrefetch(gradeId: string): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;

  const runPrefetch = () => {
    void preloadMicroFeedChunk();
    void preloadKatex().catch(() => {});
    void ContentLoaderService.loadGradeContent(gradeId || 'grade_5');
    void import('../../core/storage/db').then((m) => m.db.getAllSrsCards()).catch(() => []);
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(runPrefetch, { timeout: 1800 });
  } else {
    window.setTimeout(runPrefetch, 1200);
  }
}
