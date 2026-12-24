let andikaLoadPromise: Promise<void> | null = null;

/**
 * Ліниво підвантажує локальні файли шрифту `Andika` з бандла
 * лише тоді, коли увімкнено режим легкого читання (`easyReadingFont`).
 */
export function loadEasyReadingFont(): Promise<void> {
  if (andikaLoadPromise) return andikaLoadPromise;

  andikaLoadPromise = Promise.all([
    import('@fontsource/andika/cyrillic-400.css'),
    import('@fontsource/andika/cyrillic-700.css'),
    import('@fontsource/andika/cyrillic-ext-400.css'),
    import('@fontsource/andika/cyrillic-ext-700.css'),
    import('@fontsource/andika/latin-400.css'),
    import('@fontsource/andika/latin-700.css'),
  ])
    .then(() => undefined)
    .catch((err) => {
      andikaLoadPromise = null;
      throw err;
    });

  return andikaLoadPromise;
}

export function isEasyReadingFontLoaded(): boolean {
  return andikaLoadPromise !== null;
}
