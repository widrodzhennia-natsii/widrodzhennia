import { stripInlineMarkup } from '../utils/stripInlineMarkup';

export type SpeechStatus = 'idle' | 'speaking' | 'paused' | 'unavailable';

export interface CompressedAudioClipAdapter {
  readonly id: string;
  canResolve: (clipKey: string) => boolean;
  play: (clipKey: string) => Promise<void>;
  stop: () => void;
}

export interface SpeechSnapshot {
  status: SpeechStatus;
  activeSourceId: string | null;
  supported: boolean;
  hasUkrainianVoice: boolean;
}

type SpeechListener = (snapshot: SpeechSnapshot) => void;

class SystemSpeechService {
  private listeners = new Set<SpeechListener>();
  private clipAdapters: CompressedAudioClipAdapter[] = [];
  private activeSourceId: string | null = null;
  private status: SpeechStatus = 'idle';
  private activeClipAdapter: CompressedAudioClipAdapter | null = null;

  public isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  public registerClipAdapter(adapter: CompressedAudioClipAdapter): void {
    if (!this.clipAdapters.some((a) => a.id === adapter.id)) {
      this.clipAdapters.push(adapter);
    }
  }

  public getUkrainianVoice(): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return null;
      return (
        voices.find((v) => v.lang.toLowerCase() === 'uk-ua') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('uk')) ||
        null
      );
    } catch {
      return null;
    }
  }

  public getSnapshot(): SpeechSnapshot {
    const supported = this.isSupported();
    return {
      status: supported ? this.status : 'unavailable',
      activeSourceId: this.activeSourceId,
      supported,
      hasUkrainianVoice: Boolean(this.getUkrainianVoice()),
    };
  }

  public subscribe(listener: SpeechListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public async speak(
    rawText: string,
    options: { sourceId: string; clipKey?: string; rate?: number; pitch?: number; lang?: string }
  ): Promise<void> {
    const cleanText = stripInlineMarkup(rawText).replace(/\s+/g, ' ').trim();
    if (!cleanText) return;

    this.stop();

    if (options.clipKey) {
      const adapter = this.clipAdapters.find((a) => a.canResolve(options.clipKey!));
      if (adapter) {
        this.activeClipAdapter = adapter;
        this.activeSourceId = options.sourceId;
        this.status = 'speaking';
        this.emit();
        try {
          await adapter.play(options.clipKey);
        } finally {
          if (this.activeSourceId === options.sourceId) {
            this.activeClipAdapter = null;
            this.activeSourceId = null;
            this.status = 'idle';
            this.emit();
          }
        }
        return;
      }
    }

    if (!this.isSupported()) {
      this.status = 'unavailable';
      this.activeSourceId = options.sourceId;
      this.emit();
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const requestedLang = options.lang;
      if (requestedLang && !requestedLang.toLowerCase().startsWith('uk')) {
        const voices = window.speechSynthesis.getVoices();
        const langPrefix = requestedLang.slice(0, 2).toLowerCase();
        const matched =
          voices.find((v) => v.lang.toLowerCase() === requestedLang.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
          null;
        if (matched) {
          utterance.voice = matched;
          utterance.lang = matched.lang;
        } else {
          utterance.lang = requestedLang;
        }
      } else {
        const ukVoice = this.getUkrainianVoice();
        if (ukVoice) {
          utterance.voice = ukVoice;
          utterance.lang = ukVoice.lang;
        } else {
          utterance.lang = requestedLang || 'uk-UA';
        }
      }
      utterance.rate = options.rate ?? 0.96;
      utterance.pitch = options.pitch ?? 1.0;

      this.activeSourceId = options.sourceId;
      this.status = 'speaking';
      this.emit();

      utterance.onend = () => {
        if (this.activeSourceId === options.sourceId) {
          this.activeSourceId = null;
          this.status = 'idle';
          this.emit();
        }
      };

      utterance.onerror = () => {
        if (this.activeSourceId === options.sourceId) {
          this.activeSourceId = null;
          this.status = 'idle';
          this.emit();
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.activeSourceId = null;
      this.status = 'idle';
      this.emit();
    }
  }

  public pause(): void {
    if (!this.isSupported()) return;
    try {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        this.status = 'paused';
        this.emit();
      }
    } catch {
      // ignore synthesis pause failures
    }
  }

  public resume(): void {
    if (!this.isSupported()) return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        this.status = 'speaking';
        this.emit();
      }
    } catch {
      // ignore synthesis resume failures
    }
  }

  public stop(): void {
    if (this.activeClipAdapter) {
      try {
        this.activeClipAdapter.stop();
      } catch {
        // ignore clip stop errors
      }
      this.activeClipAdapter = null;
    }

    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel failures
      }
    }

    this.activeSourceId = null;
    this.status = this.isSupported() ? 'idle' : 'unavailable';
    this.emit();
  }
}

export const systemSpeechService = new SystemSpeechService();
