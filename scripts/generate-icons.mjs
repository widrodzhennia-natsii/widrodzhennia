import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const SOURCE_SVG_PATH = path.join(rootDir, 'Відродження.svg');
const PUBLIC_DIR = path.join(rootDir, 'public');
const TAURI_ICONS_DIR = path.join(rootDir, 'src-tauri', 'icons');
const ROOT_APP_ICON_PATH = path.join(rootDir, 'app-icon.png');

function stripEditorMetadata(svgSource) {
  return svgSource
    .replace(/<\?xml[^>]*\?>\s*/i, '')
    .replace(/<!--[\s\S]*?-->\s*/g, '')
    .replace(/<sodipodi:namedview[\s\S]*?\/>\s*/g, '')
    .replace(/\s+(?:inkscape|sodipodi):[a-zA-Z0-9_-]+="[^"]*"/g, '')
    .replace(/\s+xmlns:(?:inkscape|sodipodi)="[^"]*"/g, '')
    .replace(/\n\s*\n+/g, '\n');
}

function parseSvgSections(cleanSvg) {
  const defsEnd = cleanSvg.indexOf('</defs>');
  const rectStart = cleanSvg.indexOf('<rect');
  const rectEnd = cleanSvg.indexOf('/>', rectStart) + 2;
  const svgClose = cleanSvg.lastIndexOf('</svg>');

  if (defsEnd === -1 || rectStart === -1 || rectEnd <= rectStart || svgClose === -1) {
    throw new Error('Unexpected structure in Відродження.svg: missing <defs>, <rect>, or </svg>.');
  }

  return {
    svgHeaderWithDefs: cleanSvg.slice(0, defsEnd).trimEnd(),
    artworkBody: cleanSvg.slice(rectEnd, svgClose).trim(),
  };
}

function buildSvgVariants(svgSource) {
  const clean = stripEditorMetadata(svgSource);
  const { svgHeaderWithDefs, artworkBody } = parseSvgSections(clean);

  // Separate background glow/rays from the foreground sun+sword+book+eyes emblem
  // so Android adaptive foreground can keep the emblem comfortably in the 66dp safe zone
  // while letting rays softly fill the 108dp parallax canvas without rectangular edge seams.
  const sunMarker = '<circle\n     cx="293.5"\n     cy="297.8"';
  const sunSplitIdx = artworkBody.indexOf(sunMarker);
  const rearRaysAndHalo = sunSplitIdx > 0 ? artworkBody.slice(0, sunSplitIdx).trim() : '';
  const centralEmblem = sunSplitIdx > 0 ? artworkBody.slice(sunSplitIdx).trim() : artworkBody;

  // 1) Web & Browser SVG (public/icon.svg): clipped squircle twilight badge + theme-adaptive rim
  const webIconSvg = `${svgHeaderWithDefs}
    <clipPath id="badgeClip">
      <rect width="600" height="600" rx="124" ry="124" />
    </clipPath>
    <style>
      #badgeFrame { stroke: #182440; stroke-opacity: 0.30; }
      @media (prefers-color-scheme: dark) {
        #badgeFrame { stroke: #ffd966; stroke-opacity: 0.38; }
      }
    </style>
  </defs>
  <g clip-path="url(#badgeClip)">
    <rect width="600" height="600" fill="url(#bgGrad)" />
    ${artworkBody}
  </g>
  <rect id="badgeFrame" x="3" y="3" width="594" height="594" rx="121" ry="121" fill="none" stroke="#ffd966" stroke-opacity="0.30" stroke-width="6" />
</svg>
`;

  // 2) Desktop / PWA "any" badge SVG (no @media CSS so resvg stays completely silent)
  const badgeRasterSvg = `${svgHeaderWithDefs}
    <clipPath id="badgeClip">
      <rect width="600" height="600" rx="124" ry="124" />
    </clipPath>
  </defs>
  <g clip-path="url(#badgeClip)">
    <rect width="600" height="600" fill="url(#bgGrad)" />
    ${artworkBody}
  </g>
  <rect x="3" y="3" width="594" height="594" rx="121" ry="121" fill="none" stroke="#ffd966" stroke-opacity="0.28" stroke-width="6" />
</svg>
`;

  // 3) Full-bleed safe-zone SVG (for PWA maskable 512x512 & iOS apple-touch-icon 180x180)
  const maskableSvg = `${svgHeaderWithDefs}
  </defs>
  <rect width="600" height="600" fill="url(#bgGrad)" />
  <g transform="translate(300,292) scale(0.82) translate(-300,-326)">
    ${artworkBody}
  </g>
</svg>
`;

  // 4) Android Adaptive Background SVG (full-bleed twilight sky)
  const androidBgSvg = `${svgHeaderWithDefs}
  </defs>
  <rect width="600" height="600" fill="url(#bgGrad)" />
</svg>
`;

  // 5) Android Adaptive Foreground SVG (transparent canvas; full rays + 68%-scaled safe-zone emblem)
  const androidFgSvg = `${svgHeaderWithDefs}
  </defs>
  <g transform="translate(300,296) scale(0.82) translate(-300,-322)">
    ${rearRaysAndHalo}
  </g>
  <g transform="translate(300,298) scale(0.70) translate(-300,-326)">
    ${centralEmblem}
  </g>
</svg>
`;

  return { webIconSvg, badgeRasterSvg, maskableSvg, androidBgSvg, androidFgSvg };
}

function runTauriIcon(args) {
  const localTauriCli = path.join(rootDir, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
  if (fs.existsSync(localTauriCli)) {
    execFileSync(process.execPath, [localTauriCli, 'icon', ...args], {
      cwd: rootDir,
      stdio: 'inherit',
    });
    return;
  }

  const isWin = process.platform === 'win32';
  const npxCmd = isWin ? 'npx.cmd' : 'npx';
  execFileSync(npxCmd, ['tauri', 'icon', ...args], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin,
  });
}

function main() {
  if (!fs.existsSync(SOURCE_SVG_PATH)) {
    throw new Error(`Missing source icon SVG: ${SOURCE_SVG_PATH}`);
  }

  const rawSvg = fs.readFileSync(SOURCE_SVG_PATH, 'utf8');
  const { webIconSvg, badgeRasterSvg, maskableSvg, androidBgSvg, androidFgSvg } =
    buildSvgVariants(rawSvg);

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.mkdirSync(TAURI_ICONS_DIR, { recursive: true });

  // Write canonical web SVG
  fs.writeFileSync(path.join(PUBLIC_DIR, 'icon.svg'), webIconSvg, 'utf8');
  console.log('[icons] Updated public/icon.svg from Відродження.svg');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'widrodzhennia-icons-'));
  try {
    const badgeSvgPath = path.join(tmpDir, 'badge.svg');
    const maskableSvgPath = path.join(tmpDir, 'maskable.svg');
    const androidBgSvgPath = path.join(tmpDir, 'android-bg.svg');
    const androidFgSvgPath = path.join(tmpDir, 'android-fg.svg');
    const manifestJsonPath = path.join(tmpDir, 'tauri-icon-manifest.json');
    const pwaTmpOut = path.join(tmpDir, 'pwa-out');

    fs.writeFileSync(badgeSvgPath, badgeRasterSvg, 'utf8');
    fs.writeFileSync(maskableSvgPath, maskableSvg, 'utf8');
    fs.writeFileSync(androidBgSvgPath, androidBgSvg, 'utf8');
    fs.writeFileSync(androidFgSvgPath, androidFgSvg, 'utf8');
    fs.mkdirSync(pwaTmpOut, { recursive: true });

    fs.writeFileSync(
      manifestJsonPath,
      JSON.stringify(
        {
          default: 'badge.svg',
          bg_color: '#182440',
          android_bg: 'android-bg.svg',
          android_fg: 'android-fg.svg',
          android_fg_scale: 100,
        },
        null,
        2
      ),
      'utf8'
    );

    // 1) Generate all Tauri Desktop (Windows/macOS/Linux), Appx, iOS, and Android Adaptive icons
    runTauriIcon([manifestJsonPath, '-o', TAURI_ICONS_DIR]);

    // 2) Generate root app-icon.png (1024x1024) + PWA standard PNGs (192x192, 512x512)
    runTauriIcon([badgeSvgPath, '-p', '192', '-p', '512', '-p', '1024', '-o', pwaTmpOut]);
    fs.copyFileSync(path.join(pwaTmpOut, '192x192.png'), path.join(PUBLIC_DIR, 'pwa-192x192.png'));
    fs.copyFileSync(path.join(pwaTmpOut, '512x512.png'), path.join(PUBLIC_DIR, 'pwa-512x512.png'));
    fs.copyFileSync(path.join(pwaTmpOut, '1024x1024.png'), ROOT_APP_ICON_PATH);

    // 3) Generate PWA maskable (512x512) & iOS apple-touch-icon (180x180)
    runTauriIcon([maskableSvgPath, '-p', '180', '-p', '512', '-o', pwaTmpOut]);
    fs.copyFileSync(
      path.join(pwaTmpOut, '180x180.png'),
      path.join(PUBLIC_DIR, 'apple-touch-icon.png')
    );
    fs.copyFileSync(
      path.join(pwaTmpOut, '512x512.png'),
      path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png')
    );

    console.log(
      '[icons] Successfully generated Web SVG, PWA PNGs (192/512/maskable), iOS apple-touch-icon, app-icon.png, and src-tauri/icons/*.'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
