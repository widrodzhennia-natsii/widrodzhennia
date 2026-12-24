(function () {
  try {
    var saved = localStorage.getItem('nush_theme_v1') || 'cream';
    if (saved === 'paper') saved = 'cream';
    var allowed = [
      'cream', 'sage', 'nordic', 'lavender',
      'comfort-light', 'contrast-light',
      'focus', 'cozy', 'comfort-dark', 'contrast-dark',
      'mono-light', 'mono-dark'
    ];
    var mode = allowed.indexOf(saved) !== -1 ? saved : 'cream';
    document.body.className = 'theme-' + mode;
    document.documentElement.setAttribute('data-theme', mode);
    if (
      mode === 'focus' ||
      mode === 'cozy' ||
      mode === 'comfort-dark' ||
      mode === 'contrast-dark' ||
      mode === 'mono-dark'
    ) {
      document.documentElement.classList.add('dark');
    }

    var rawComfort = localStorage.getItem('nush_comfort_v1');
    var comfort = rawComfort ? JSON.parse(rawComfort) : {};
    var scale = [1, 1.15, 1.3, 1.5].indexOf(Number(comfort.fontScale)) !== -1 ? Number(comfort.fontScale) : 1;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var calm = comfort.calmMode !== undefined ? Boolean(comfort.calmMode) : reduced;

    document.documentElement.setAttribute('data-font-scale', String(scale));
    document.body.setAttribute('data-easy-font', String(Boolean(comfort.easyReadingFont)));
    document.body.setAttribute('data-airiness', comfort.textAiriness === 'relaxed' ? 'relaxed' : 'normal');
    document.body.setAttribute('data-calm-mode', String(calm));
    document.body.setAttribute('data-reading-ruler', String(Boolean(comfort.readingRuler)));
    document.body.setAttribute('data-comfort-preset', String(Boolean(comfort.comfortPresetActive)));
  } catch (e) {}
})();
