export type AppRuntimeKind = 'tauri' | 'neutralino' | 'android' | 'web';

interface NeutralinoRuntimeWindow {
  __TAURI_INTERNALS__?: Record<string, unknown>;
  __TAURI__?: Record<string, unknown>;
  NL_OS?: unknown;
  Neutralino?: {
    os?: {
      showSaveDialog?: (title: string, options?: Record<string, unknown>) => Promise<string>;
    };
    filesystem?: {
      writeBinaryFile?: (path: string, data: ArrayBuffer) => Promise<void>;
      writeFile?: (path: string, data: string) => Promise<void>;
    };
  };
}

export function detectAppRuntime(): AppRuntimeKind {
  if (typeof window === 'undefined') return 'web';
  const win = window as unknown as NeutralinoRuntimeWindow;
  if (win.__TAURI_INTERNALS__ || win.__TAURI__) {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    return /Android/i.test(ua) ? 'android' : 'tauri';
  }
  if (win.Neutralino || typeof win.NL_OS === 'string') {
    return 'neutralino';
  }
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    return 'android';
  }
  return 'web';
}

export function triggerBrowserBlobDownload(filename: string, data: BlobPart, mimeType: string): void {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Saves text or binary files natively in Tauri/Neutralino when available,
 * and falls back reliably to standard browser Blob download everywhere else.
 */
export async function saveExportFileAcrossRuntimes(
  filename: string,
  content: string | Uint8Array,
  mimeType: string
): Promise<void> {
  const runtime = detectAppRuntime();

  if (runtime === 'tauri') {
    try {
      const dialogMod = await import('@tauri-apps/plugin-dialog');
      const fsMod = await import('@tauri-apps/plugin-fs');
      const targetPath = await dialogMod.save({ defaultPath: filename });
      if (targetPath) {
        if (typeof content === 'string') {
          await fsMod.writeTextFile(targetPath, content);
        } else {
          await fsMod.writeFile(targetPath, content);
        }
        return;
      }
    } catch {
      // Fallback cleanly to browser download when Tauri plugin is unavailable (e.g. mobile/browser preview)
    }
  }

  const neuApi = (window as unknown as NeutralinoRuntimeWindow).Neutralino;
  if (runtime === 'neutralino' && neuApi?.os?.showSaveDialog && neuApi?.filesystem) {
    try {
      const targetPath = await neuApi.os.showSaveDialog('Зберегти файл', {
        defaultPath: filename,
      });
      if (targetPath) {
        if (typeof content === 'string' && neuApi.filesystem.writeFile) {
          await neuApi.filesystem.writeFile(targetPath, content);
          return;
        }
        if (content instanceof Uint8Array && neuApi.filesystem.writeBinaryFile) {
          const copy = new Uint8Array(content.byteLength);
          copy.set(content);
          await neuApi.filesystem.writeBinaryFile(targetPath, copy.buffer);
          return;
        }
      }
    } catch {
      // Fallback cleanly to browser download
    }
  }

  const blobPart: BlobPart =
    typeof content === 'string' ? content : (new Uint8Array(content) as unknown as BlobPart);
  triggerBrowserBlobDownload(filename, blobPart, mimeType);
}

export async function clearSafeNativeCacheIfSupported(): Promise<boolean> {
  if (detectAppRuntime() !== 'tauri') return false;
  try {
    const coreMod = await import('@tauri-apps/api/core');
    await coreMod.invoke('clear_safe_webview_cache');
    return true;
  } catch {
    return false;
  }
}
