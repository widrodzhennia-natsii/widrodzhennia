import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (/\.(tsx|ts|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Recursively resolves local `@import "./..."` / `@import '../...'` CSS statements
 * so modularized partials under `src/styles/components/*` and `src/styles/variables/*`
 * are audited with the exact same strictness as monolithic CSS files.
 */
function readCssWithImports(entryFilePath, visited = new Set()) {
  const resolved = path.resolve(entryFilePath);
  if (visited.has(resolved) || !fs.existsSync(resolved)) return '';
  visited.add(resolved);

  const raw = fs.readFileSync(resolved, 'utf8');
  const dir = path.dirname(resolved);
  return raw.replace(
    /@import\s+["'](\.[^"']+)["']\s*;/g,
    (_, relImport) => `\n${readCssWithImports(path.join(dir, relImport), visited)}\n`
  );
}

const errors = [];

// 1. Check Global CSS containment & modal/popover viewport invariants
const componentsCss = readCssWithImports(path.join(SRC_DIR, 'styles/components.css'));
const resetCss = readCssWithImports(path.join(SRC_DIR, 'styles/reset.css'));
const layoutCss = readCssWithImports(path.join(SRC_DIR, 'styles/layout.css'));
const variablesCss = readCssWithImports(path.join(SRC_DIR, 'styles/variables.css'));
const comfortCss = readCssWithImports(path.join(SRC_DIR, 'styles/comfort.css'));

if (!/\.btn\s*\{[^}]*?white-space:\s*normal;/.test(componentsCss) || !/\.btn\s*\{[^}]*?max-width:\s*100%;/.test(componentsCss)) {
  errors.push('src/styles/components.css: `.btn` must declare `white-space: normal` and `max-width: 100%` so buttons wrap inside narrow frames.');
}
if (!/\.card\s*\{[^}]*?min-width:\s*0;/.test(componentsCss) || !/\.card\s*\{[^}]*?max-width:\s*100%;/.test(componentsCss)) {
  errors.push('src/styles/components.css: `.card` must declare `min-width: 0` and `max-width: 100%`.');
}
if (!/\.modal-overlay\s*\{[^}]*?overflow-y:\s*auto;/.test(componentsCss) || !/\.modal-overlay\s*\{[^}]*?max-width:\s*100(?:vw|%);/.test(componentsCss)) {
  errors.push('src/styles/components.css: `.modal-overlay` must declare `overflow-y: auto` and `max-width: 100%` (or `100vw`).');
}
if (
  !/\.modal-content\s*\{[^}]*?min-width:\s*0;/.test(componentsCss) ||
  !/\.modal-content\s*\{[^}]*?max-height:\s*calc\(100dvh\s*-\s*16px\);/.test(componentsCss) ||
  !/\.modal-content\s*\{[^}]*?overflow-x:\s*hidden;/.test(componentsCss)
) {
  errors.push('src/styles/components.css: `.modal-content` must declare `min-width: 0`, `max-height: calc(100dvh - 16px)`, and `overflow-x: hidden`.');
}
if (
  !/\.viewport-popover\s*\{[^}]*?position:\s*fixed;/.test(componentsCss) ||
  !/\.viewport-popover\s*\{[^}]*?max-width:\s*calc\(100(?:vw|%)\s*-\s*16px\);/.test(componentsCss) ||
  !/\.viewport-popover\s*\{[^}]*?max-height:\s*calc\(100dvh\s*-\s*16px\);/.test(componentsCss)
) {
  errors.push('src/styles/components.css: `.viewport-popover` must declare `position: fixed`, `max-width: calc(100% - 16px)` (or `100vw`), and `max-height: calc(100dvh - 16px)`.');
}
if (/\.(radial-theme-popover|settings-popover)\s*\{[^}]*?position:\s*absolute;/.test(componentsCss)) {
  errors.push('src/styles/components.css: Popover classes must not use `position: absolute`; use `<ViewportPopover>` (`position: fixed` + viewport clamping).');
}
if (/html\[data-theme=["']mono-(?:light|dark)["']\]\s*\{[^}]*?filter:/.test(variablesCss)) {
  errors.push('src/styles/variables.css: Do not apply `filter` directly on `html` (traps `position: fixed` modals/popovers); target `#root` and fixed portal layers.');
}
if (/(?:^|\n)\s*(?:html|body)[^{]*\{[^}]*?\bfilter\s*:/.test(comfortCss)) {
  errors.push('src/styles/comfort.css: Do not apply `filter` directly on `html` or `body`; use `.irlen-tint-overlay` fixed non-blocking portal.');
}
if (
  !/\[data-theme=["']contrast-light["']\]/.test(variablesCss) ||
  !/\[data-theme=["']contrast-dark["']\]/.test(variablesCss)
) {
  errors.push('src/styles/variables.css: Missing high-contrast specialty theme blocks (`contrast-light` and `contrast-dark`).');
}
if (
  !/\[data-cvd=["']deuteranopia-protanopia["']\]/.test(variablesCss) ||
  !/\[data-high-contrast=["']true["']\]/.test(variablesCss)
) {
  errors.push('src/styles/variables.css: Missing orthogonal accessibility modifiers (`[data-cvd="deuteranopia-protanopia"]` or `[data-high-contrast="true"]`).');
}
if (!/prefers-contrast:\s*more/.test(comfortCss) || !/forced-colors:\s*active/.test(comfortCss)) {
  errors.push('src/styles/comfort.css: Missing `@media (prefers-contrast: more)` or `@media (forced-colors: active)` accessibility rules.');
}
if (!/overflow-x:\s*clip/.test(resetCss)) {
  errors.push('src/styles/reset.css: root containers must declare `overflow-x: clip`.');
}
if (!/color-scheme:\s*dark/.test(variablesCss) || !/color-scheme:\s*dark/.test(resetCss)) {
  errors.push('src/styles/variables.css & reset.css: Dark themes must declare `color-scheme: dark` for WebKit/Neutralino native controls.');
}
if (!/select[\s\S]*appearance:\s*none/.test(componentsCss) || !/select[\s\S]*appearance:\s*none/.test(resetCss)) {
  errors.push('src/styles/reset.css & components/primitives.css: Global `select` must declare `appearance: none` so WebKit keeps theme background and readable text.');
}
if (!/\.main-container\s*\{[^}]*?min-width:\s*0;/.test(layoutCss)) {
  errors.push('src/styles/layout.css: `.main-container` must declare `min-width: 0`.');
}
if (
  !/\.flex-prose-safe\s*\{[^}]*?min\((?:240|340)px,\s*100%\)/.test(componentsCss) ||
  !/\.combined-block-grid\s*\{[^}]*?auto-fit/.test(componentsCss)
) {
  errors.push('src/styles/components/primitives.css: Missing `.flex-prose-safe` or `.combined-block-grid` anti-narrow-strip rules.');
}

function extractBalancedDivBlock(lines, startIdx) {
  let depth = 0;
  const collected = [];
  for (let i = startIdx; i < Math.min(lines.length, startIdx + 140); i += 1) {
    const line = lines[i];
    collected.push(line);
    const opens = (line.match(/<div\b/g) || []).length;
    const closes = (line.match(/<\/div>/g) || []).length;
    depth += opens - closes;
    if (i > startIdx && depth <= 0) break;
  }
  return collected.join('\n');
}

// 2. Scan JSX/TSX for multi-button flex containers with shrink-0 or unguarded popovers
for (const file of walk(SRC_DIR)) {
  if (!file.endsWith('.tsx')) continue;
  const rel = path.relative(ROOT, file);
  const lines = fs.readFileSync(file, 'utf8').split('\n');

  lines.forEach((line, idx) => {
    const t = line.trim();
    const ln = idx + 1;

    // Contradictory flex-wrap + shrink-0 on button/control wrapper
    if (/flex-wrap/.test(t) && /\bshrink-0\b/.test(t)) {
      errors.push(`${rel}:${ln}: Avoid combining \`flex-wrap\` with \`shrink-0\` (blocks wrapping inside narrower parent frames).`);
    }

    // Hero/multi-button row with shrink-0 holding >=3 interactive buttons/controls
    if (/<div[^>]*\bshrink-0\b/.test(t) && !/avatar|icon|dialogue-avatar|emote|w-\d+/.test(t)) {
      const block = extractBalancedDivBlock(lines, idx);
      const btnMatches = block.match(/<Button|<button|<RadialThemeMenu/g) || [];
      if (btnMatches.length >= 3) {
        errors.push(`${rel}:${ln}: Multi-button container (${btnMatches.length} controls) should not use \`shrink-0\`; use \`flex-wrap min-w-0 max-w-full\`.`);
      }
    }

    // Guard against unportaled popover classes bypassing ViewportPopover
    if ((/className=.*(radial-theme-popover|settings-popover)/.test(t)) && !file.endsWith('RadialThemeMenu.tsx') && !file.endsWith('HeaderSettingsMenu.tsx')) {
      errors.push(`${rel}:${ln}: Use \`<ViewportPopover>\` for popovers instead of raw absolute popover classes.`);
    }

    // Guard against narrow-strip prose squeezing in flex-wrap or responsive flex-row combined blocks (prose + buttons/actions)
    if (
      (/<div[^>]*\bflex-wrap\b/.test(t) || /<div[^>]*\b(?:sm|md|lg|xl):flex-row\b/.test(t)) &&
      !/modal-overlay|density-seg-group/.test(t)
    ) {
      const block = extractBalancedDivBlock(lines, idx);
      const hasSqueezedProse =
        /<(div|span|p|RichBlockText)\b[^>]*\b(?:flex-1\s+min-w-0|min-w-0\s+flex-1)\b/.test(block) &&
        !/\bflex-prose-safe\b|\bflex-\[1_1_/.test(block) &&
        !/<(input|MathExpressionInput)\b/.test(block);
      const hasSiblingControls = /<(Button|button|ReadAloudBar)\b/.test(block);
      if (hasSqueezedProse && hasSiblingControls) {
        errors.push(
          `${rel}:${ln}: Combined \`flex-wrap\` / \`flex-row\` block pairs prose (\`flex-1 min-w-0\`) with controls; use \`.flex-prose-safe\` (and \`flex-wrap\`) so text never squeezes into a narrow vertical column.`
        );
      }
    }
  });
}

// 3. Engine Portrait Mode Guardrails (src/engines/**/*.tsx)
const ENGINES_DIR = path.join(SRC_DIR, 'engines');
const ENGINE_SVG_SUBCOMPONENT_ALLOWLIST = new Set([
  'src/engines/number-line-scales/ScaleInstrumentSvg.tsx',
]);

for (const file of walk(ENGINES_DIR)) {
  if (!file.endsWith('.tsx') || file.includes('__tests__') || file.endsWith('.test.tsx')) continue;
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split('\n');

  const rendersCanvas = /<canvas\b/.test(src);
  const rendersSvg = /<svg\b/.test(src);
  if ((rendersCanvas || rendersSvg) && !ENGINE_SVG_SUBCOMPONENT_ALLOWLIST.has(rel)) {
    const usesStage = /\b(SafeCanvasStage|CanvasStageShell)\b/.test(src);
    if (!usesStage) {
      errors.push(
        `${rel}: Engines rendering <canvas> or diagram <svg> must wrap scenes in <SafeCanvasStage> or <CanvasStageShell> for mobile portrait expandability.`
      );
    }
  }

  lines.forEach((line, idx) => {
    const ln = idx + 1;
    const panMatch = line.match(/(?<![a-z]:)aspect-\[(?:20\/7|26\/9|3\/1|23\/13)\]/);
    if (panMatch) {
      errors.push(
        `${rel}:${ln}: Unprefixed panoramic \`${panMatch[0]}\` compresses portrait viewport; use \`sm:\` prefix or dynamic portrait logicalHeight.`
      );
    }

    const minWMatch = line.match(/\bmin-w-\[(1[89]\d|2\d\d)px\]/);
    if (minWMatch) {
      errors.push(
        `${rel}:${ln}: Fixed \`${minWMatch[0]}\` risks narrow-screen overflow; use \`min-w-[min(${minWMatch[1]}px,100%)]\`.`
      );
    }
  });
}

if (errors.length > 0) {
  console.error('UI bounds audit failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}

console.log('UI bounds audit passed: zero button-group shrink-0, narrow-strip prose, portrait engine, modal, or popover viewport overflow risks detected.');
