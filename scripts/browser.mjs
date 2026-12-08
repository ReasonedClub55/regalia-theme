// Regalia for web browsers: Firefox + Chrome (and Chromium / Brave / Edge) -> browser/*
//   browser/firefox/theme/          Official Firefox WebExtension static theme (+ regalia-firefox.xpi)
//   browser/firefox/chrome/         Optional userChrome.css + userContent.css for full notched HUD geometry
//   browser/chrome/theme/           Official Chrome MV3 theme (+ regalia-chrome.zip)
//   browser/preview.html            Side-by-side interactive showcase of both browser themes
// Called by scripts/build.mjs. Zero dependencies.
// PNG assets and .xpi/.zip packages are rendered/packed by scripts/render-browser.mjs (`npm run browser:package`).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (fg, bg, a) => toHex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));

export function palette(tokens) {
  const b = tokens.color.brand, s = tokens.color.surface, i = tokens.color.ink;
  return {
    violet: b.violet,
    bright: b["violet-bright"],
    deep: b["violet-deep"],
    cyan: b.cyan,
    cerulean: b.cerulean,
    red: b.red,
    orange: b.orange,
    yellow: b.yellow,
    green: b.green,
    void: s.void,
    near: s.near,
    panel: s.panel,
    raised: s.raised,
    rim: s.rim,
    steel: s.steel,
    grid: s.grid,
    white: i.white,
    fg: i.normal,
    muted: i.muted,
    soft: i.soft,
    dim: i.dim,
    faint: i.faint,
    black: i.black,
    sel: tokens.terminal.selection,
    terminal: tokens.terminal,
  };
}

// ── Shared vector primitives (all integer-aligned for razor-sharp rendering) ──

// Regalia Crown emblem (from vscode/icon.svg, token-driven, crisp notched corners + cyan L-brackets)
export function crownIconSvg(P) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <!-- Regalia crown: three points, cyan jewels, notched corners, HUD L-brackets -->
  <path d="M0 0 H224 L256 32 V256 H32 L0 224 Z" fill="${P.void}"/>
  <path d="M8 8 H220 L248 36 V248 H36 L8 220 Z" fill="none" stroke="${P.violet}" stroke-opacity="0.55" stroke-width="3"/>
  <path d="M8 52 V8 H52" fill="none" stroke="${P.cyan}" stroke-width="5"/>
  <path d="M248 204 V248 H204" fill="none" stroke="${P.cyan}" stroke-width="5"/>
  <path d="M48 84 L48 168 L208 168 L208 84 L164 140 L128 84 L92 140 Z" fill="${P.violet}"/>
  <rect x="48" y="176" width="160" height="12" fill="${P.deep}"/>
  <rect x="42" y="62" width="12" height="12" fill="${P.cyan}"/>
  <rect x="122" y="62" width="12" height="12" fill="${P.cyan}"/>
  <rect x="202" y="62" width="12" height="12" fill="${P.cyan}"/>
  <path d="M48 208 H58 L50 222 H40 Z M64 208 H74 L66 222 H56 Z M80 208 H90 L82 222 H72 Z" fill="${P.cyan}"/>
</svg>
`;
}

// Dedicated 16x16 pixel-grid crown icon so every pixel stays razor-sharp with zero subpixel blur
function crownIcon16Svg(P) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">
  <!-- Notched 16x16 void badge -->
  <path d="M0 0 H14 V1 H15 V2 H16 V16 H2 V15 H1 V14 H0 Z" fill="${P.void}"/>
  <!-- Crisp 1px violet frame + cyan L-brackets -->
  <rect x="4" y="0" width="10" height="1" fill="${P.violet}" fill-opacity="0.7"/>
  <rect x="15" y="2" width="1" height="10" fill="${P.violet}" fill-opacity="0.7"/>
  <rect x="2" y="15" width="10" height="1" fill="${P.violet}" fill-opacity="0.7"/>
  <rect x="0" y="4" width="1" height="10" fill="${P.violet}" fill-opacity="0.7"/>
  <rect x="14" y="1" width="1" height="1" fill="${P.violet}"/>
  <rect x="1" y="14" width="1" height="1" fill="${P.violet}"/>
  <rect x="0" y="0" width="4" height="1" fill="${P.cyan}"/>
  <rect x="0" y="0" width="1" height="4" fill="${P.cyan}"/>
  <rect x="12" y="15" width="4" height="1" fill="${P.cyan}"/>
  <rect x="15" y="12" width="1" height="4" fill="${P.cyan}"/>
  <!-- Three cyan jewels -->
  <rect x="3" y="3" width="2" height="2" fill="${P.cyan}"/>
  <rect x="7" y="3" width="2" height="2" fill="${P.cyan}"/>
  <rect x="11" y="3" width="2" height="2" fill="${P.cyan}"/>
  <!-- Crisp pixel crown + deep base bar -->
  <path d="M3 6 H4 V8 H6 V7 H7 V6 H9 V7 H10 V8 H12 V6 H13 V11 H3 Z" fill="${P.violet}"/>
  <rect x="3" y="12" width="10" height="1" fill="${P.deep}"/>
</svg>
`;
}

// Compact geometric crown mark (no background box) placed at (x, y) with scale s (base 40x32)
function crownGlyph(P, x, y, s = 1, opacity = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${opacity}">
    <path d="M2 8 L2 25 L38 25 L38 8 L28 19 L20 8 L12 19 Z" fill="${P.violet}"/>
    <rect x="2" y="27" width="36" height="3" fill="${P.deep}"/>
    <rect x="0" y="1" width="4" height="4" fill="${P.cyan}"/>
    <rect x="18" y="1" width="4" height="4" fill="${P.cyan}"/>
    <rect x="36" y="1" width="4" height="4" fill="${P.cyan}"/>
  </g>`;
}

// Three slanted /// Regalia slashes (from components.css, xfwm4 menu, starship.toml)
function slashesGlyph(color, x, y, h = 10, w = 3, gap = 6, slant = 3, opacity = 1) {
  let d = "";
  for (let k = 0; k < 3; k++) {
    const sx = x + k * gap;
    d += `M${sx + slant} ${y} H${sx + slant + w} L${sx + w} ${y + h} H${sx} Z `;
  }
  return `<path d="${d.trim()}" fill="${color}" opacity="${opacity}"/>`;
}

// Decode art/regalia-braille.json into crisp vector dot rects (grouped by column color for compact SVG)
// Unicode Braille U+2800 bit order:
//   col 0: bits 0(0x01), 1(0x02), 2(0x04), 6(0x40) -> dy = 0,1,2,3
//   col 1: bits 3(0x08), 4(0x10), 5(0x20), 7(0x80) -> dy = 0,1,2,3
const BRAILLE_BITS = [
  [0x01, 0, 0], [0x02, 0, 1], [0x04, 0, 2], [0x40, 0, 3],
  [0x08, 1, 0], [0x10, 1, 1], [0x20, 1, 2], [0x80, 1, 3],
];

function brailleSkullSvgGroup(braille, ox, oy, cellW, cellH, dotSize, opacity = 1) {
  const cols = braille.rows[0].length;
  const rows = braille.rows.length;
  const dxStep = cellW / 2;
  const dyStep = cellH / 4;
  const paths = [];
  for (let c = 0; c < cols; c++) {
    let d = "";
    for (let r = 0; r < rows; r++) {
      const v = braille.rows[r][c];
      if (!v) continue;
      for (const [mask, bx, by] of BRAILLE_BITS) {
        if (v & mask) {
          const px = (ox + c * cellW + bx * dxStep).toFixed(1);
          const py = (oy + r * cellH + by * dyStep).toFixed(1);
          d += `M${px} ${py}h${dotSize}v${dotSize}h-${dotSize}z`;
        }
      }
    }
    if (d) {
      const [cr, cg, cb] = braille.colors[c];
      paths.push(`    <path d="${d}" fill="rgb(${cr},${cg},${cb})"/>`);
    }
  }
  return `  <g opacity="${opacity}" shape-rendering="crispEdges">\n${paths.join("\n")}\n  </g>`;
}

// ── Firefox header SVGs (vector, infinite DPI sharpness, exact integer pixel lines) ──

function firefoxHeaderGridSvg(P, banner) {
  const W = 576, H = 200, STEP = 48;
  const vLines = [];
  for (let x = STEP; x < W; x += STEP) vLines.push(`<rect x="${x}" y="3" width="1" height="${H - 3}"/>`);
  const hLines = [];
  for (let y = STEP; y < H; y += STEP) hLines.push(`<rect x="0" y="${y}" width="${W}" height="1"/>`);
  const ticks = [];
  for (const x of [192, 384]) {
    for (const y of [48, 96, 144]) {
      ticks.push(`<rect x="${x - 4}" y="${y}" width="9" height="1" fill="${P.violet}" fill-opacity="0.35"/>`);
      ticks.push(`<rect x="${x}" y="${y - 4}" width="1" height="9" fill="${P.violet}" fill-opacity="0.35"/>`);
      ticks.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${P.cyan}" fill-opacity="0.7"/>`);
    }
  }
  const scanlines = [];
  for (let y = 4; y < H; y += 3) scanlines.push(`<rect x="0" y="${y}" width="${W}" height="1"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">
  <!-- ${banner} -->
  <defs>
    <linearGradient id="topGlow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.violet}" stop-opacity="0.14"/>
      <stop offset="0.35" stop-color="${P.violet}" stop-opacity="0.03"/>
      <stop offset="1" stop-color="${P.violet}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#topGlow)"/>
  <g fill="${P.steel}" fill-opacity="0.28">${vLines.join("")}</g>
  <g fill="${P.steel}" fill-opacity="0.22">${hLines.join("")}</g>
  <g>${ticks.join("")}</g>
  <g fill="${P.black}" fill-opacity="0.14">${scanlines.join("")}</g>
  <!-- Crisp 2px Regalia violet top rail + 1px inner glow -->
  <rect x="0" y="0" width="${W}" height="2" fill="${P.violet}"/>
  <rect x="0" y="2" width="${W}" height="1" fill="${P.violet}" fill-opacity="0.32"/>
</svg>
`;
}

function firefoxHeaderLeftSvg(P, banner) {
  const W = 360, H = 200;
  // Crisp top-left cyan L-bracket + 45-deg bevel into violet + subtle /// signature + ruler ticks
  const ticks = [88, 96, 104, 112, 120, 128].map(
    (x, idx) => `<rect x="${x}" y="3" width="1" height="${idx % 2 === 0 ? 4 : 2}" fill="${idx === 0 ? P.cyan : P.violet}" fill-opacity="${idx === 0 ? 0.85 : 0.45}"/>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- ${banner} -->
  <g shape-rendering="crispEdges">
    <rect x="0" y="0" width="68" height="2" fill="${P.cyan}"/>
    <rect x="0" y="2" width="2" height="36" fill="${P.cyan}"/>
    <rect x="2" y="2" width="64" height="1" fill="${P.cyan}" fill-opacity="0.38"/>
    <rect x="2" y="2" width="1" height="32" fill="${P.cyan}" fill-opacity="0.38"/>
    ${ticks}
  </g>
  <!-- 45-degree bevel seam transitioning cyan bracket into violet rail -->
  <polygon points="68,0 74,0 72,2 68,2" fill="${P.cyan}"/>
  <polygon points="74,0 80,0 78,2 72,2" fill="${P.bright}"/>
  <!-- Subtle /// HUD mark tucked tight to the top-left corner -->
  ${slashesGlyph(P.cyan, 8, 5, 6, 2, 4, 2, 0.5)}
</svg>
`;
}

function firefoxHeaderRightSvg(P, braille, banner) {
  const W = 420, H = 200;
  // Crisp top-right notched 45-deg HUD bevel + subtle telemetry crown/braille watermark clear of window buttons
  // Mini braille strip: sample center 18 cols x 7 rows as an abstract HUD dot strip at ultra-subtle opacity
  let miniDots = "";
  const ox = 152, oy = 10;
  for (let c = 0; c < 18; c++) {
    const srcCol = 13 + c;
    const [cr, cg, cb] = braille.colors[srcCol];
    let d = "";
    for (let r = 0; r < 6; r++) {
      const v = braille.rows[6 + r * 2][srcCol];
      if (!v) continue;
      if (v & 0x07) d += `M${ox + c * 5} ${oy + r * 4}h2v2h-2z`;
      if (v & 0x38) d += `M${ox + c * 5 + 2} ${oy + r * 4 + 2}h2v2h-2z`;
    }
    if (d) miniDots += `<path d="${d}" fill="rgb(${cr},${cg},${cb})"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- ${banner} -->
  <defs>
    <linearGradient id="rightFade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${P.violet}" stop-opacity="0"/>
      <stop offset="0.65" stop-color="${P.violet}" stop-opacity="0.1"/>
      <stop offset="1" stop-color="${P.cyan}" stop-opacity="0.16"/>
    </linearGradient>
  </defs>
  <rect x="120" y="3" width="300" height="44" fill="url(#rightFade)"/>
  <!-- Subtle braille HUD dot matrix echo + Regalia crown emblem -->
  <g opacity="0.24" shape-rendering="crispEdges">${miniDots}</g>
  ${crownGlyph(P, 260, 7, 0.85, 0.28)}
  <!-- Top-right 45-degree notched HUD corner (matches xfwm4 window corner) -->
  <polygon points="${W - 18},0 ${W},0 ${W},18" fill="${P.black}" fill-opacity="0.85"/>
  <polygon points="${W - 21},0 ${W - 18},0 ${W},18 ${W},21" fill="${P.cyan}"/>
  <g shape-rendering="crispEdges">
    <rect x="${W - 84}" y="0" width="64" height="2" fill="${P.cyan}"/>
    <rect x="${W - 2}" y="20" width="2" height="30" fill="${P.cyan}"/>
    <rect x="${W - 84}" y="2" width="62" height="1" fill="${P.cyan}" fill-opacity="0.35"/>
    <!-- Tiny status wedge (matches wallpaper ONLINE mark) -->
    <polygon points="${W - 96},9 ${W - 90},9 ${W - 90},3" fill="${P.violet}" fill-opacity="0.8"/>
  </g>
</svg>
`;
}

// ── Chrome image SVGs (rendered 1:1 to exact lossless PNGs by scripts/render-browser.mjs) ──

function chromeFrameSvg(P, mode) {
  const W = 576, H = 120, STEP = 48;
  const active = mode === "active";
  const incog = mode === "incognito";
  const incogInactive = mode === "incognito-inactive";
  const base = (active || incogInactive) ? P.grid : P.void;
  const rail = active ? P.violet : incog ? P.cyan : incogInactive ? mix(P.cyan, P.void, 0.28) : P.steel;
  const glow = active ? mix(P.violet, P.grid, 0.28) : incog ? mix(P.cyan, P.void, 0.25) : mix(P.steel, base, 0.4);
  const gridColor = (active || incog) ? P.near : mix(P.near, base, 0.6);
  const tickColor = active ? P.steel : incog ? mix(P.cyan, P.void, 0.32) : P.panel;
  const dotColor = active ? P.violet : incog ? P.cyan : P.steel;

  const vLines = [];
  for (let x = STEP; x < W; x += STEP) vLines.push(`<rect x="${x}" y="3" width="1" height="${H - 3}"/>`);
  const ticks = [];
  for (const x of [192, 384]) {
    for (const y of [24, 72]) {
      ticks.push(`<rect x="${x - 3}" y="${y}" width="7" height="1" fill="${tickColor}"/>`);
      ticks.push(`<rect x="${x}" y="${y - 3}" width="1" height="7" fill="${tickColor}"/>`);
      ticks.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${dotColor}" fill-opacity="${active || incog ? 0.65 : 0.35}"/>`);
    }
  }
  const scanlines = [];
  for (let y = 4; y < H; y += 3) scanlines.push(`<rect x="0" y="${y}" width="${W}" height="1"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${base}"/>
      <stop offset="1" stop-color="${mix(P.void, base, 0.55)}"/>
    </linearGradient>
    <linearGradient id="railAura" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${rail}" stop-opacity="${active || incog ? 0.14 : 0.05}"/>
      <stop offset="0.35" stop-color="${rail}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#bgGrad)"/>
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#railAura)"/>
  <g fill="${gridColor}">${vLines.join("")}<rect x="0" y="24" width="${W}" height="1"/><rect x="0" y="72" width="${W}" height="1"/></g>
  <g>${ticks.join("")}</g>
  <g fill="${P.black}" fill-opacity="0.12">${scanlines.join("")}</g>
  <rect x="0" y="0" width="${W}" height="2" fill="${rail}"/>
  <rect x="0" y="2" width="${W}" height="1" fill="${glow}"/>
</svg>
`;
}

function chromeFrameOverlaySvg(P, active) {
  const W = 320, H = 64;
  const primary = active ? P.cyan : P.steel;
  const secondary = active ? P.violet : P.rim;
  const ticks = [84, 92, 100, 108, 116].map(
    (x, idx) => `<rect x="${x}" y="3" width="1" height="${idx % 2 === 0 ? 3 : 2}" fill="${idx === 0 ? primary : secondary}" fill-opacity="${active ? 0.75 : 0.45}"/>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <g shape-rendering="crispEdges">
    <rect x="0" y="0" width="64" height="2" fill="${primary}"/>
    <rect x="0" y="2" width="2" height="30" fill="${primary}"/>
    <rect x="2" y="2" width="60" height="1" fill="${primary}" fill-opacity="${active ? 0.38 : 0.2}"/>
    ${ticks}
  </g>
  <polygon points="64,0 72,0 70,2 64,2" fill="${primary}"/>
  <polygon points="72,0 78,0 76,2 70,2" fill="${secondary}"/>
</svg>
`;
}

function chromeToolbarSvg(P) {
  const W = 576, H = 120, STEP = 48;
  const vLines = [];
  for (let x = STEP; x < W; x += STEP) vLines.push(`<rect x="${x}" y="3" width="1" height="${H - 3}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">
  <rect x="0" y="0" width="${W}" height="${H}" fill="${P.near}"/>
  <g fill="${P.panel}" fill-opacity="0.55">${vLines.join("")}</g>
  <!-- Crisp 2px violet active-tab top edge (mirrors VS Code tab.activeBorderTop & Firefox tab_line) -->
  <rect x="0" y="0" width="${W}" height="2" fill="${P.violet}"/>
  <rect x="0" y="2" width="${W}" height="1" fill="${mix(P.violet, P.near, 0.3)}"/>
</svg>
`;
}

function chromeTabBgSvg(P, mode) {
  const W = 192, H = 80;
  const styles = {
    active:             { bg: P.void, top: P.rim, grid: P.near },
    inactive:           { bg: P.grid, top: P.panel, grid: mix(P.void, P.grid, 0.6) },
    incognito:          { bg: P.void, top: mix(P.cyan, P.void, 0.25), grid: P.near },
    "incognito-inactive": { bg: P.grid, top: mix(P.cyan, P.grid, 0.14), grid: mix(P.void, P.grid, 0.6) },
  }[mode];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">
  <rect x="0" y="0" width="${W}" height="${H}" fill="${styles.bg}"/>
  <rect x="48" y="1" width="1" height="${H - 1}" fill="${styles.grid}" fill-opacity="0.7"/>
  <rect x="96" y="1" width="1" height="${H - 1}" fill="${styles.grid}" fill-opacity="0.7"/>
  <rect x="144" y="1" width="1" height="${H - 1}" fill="${styles.grid}" fill-opacity="0.7"/>
  <rect x="0" y="0" width="${W}" height="1" fill="${styles.top}"/>
</svg>
`;
}

// Chrome NTP attribution badge (bottom-right corner, transparent PNG, crisp notched HUD pill)
function chromeNtpAttributionSvg(P) {
  const W = 224, H = 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <polygon points="0,0 214,0 224,10 224,32 10,32 0,22" fill="${P.void}" fill-opacity="0.96"/>
  <polygon points="1,1 213,1 223,11 223,31 11,31 1,21" fill="none" stroke="${P.violet}" stroke-opacity="0.88" stroke-width="2"/>
  <polygon points="1,1 4,1 4,24 1,21" fill="${P.cyan}"/>
  ${crownGlyph(P, 15, 7, 0.56, 1)}
  ${slashesGlyph(P.cyan, 47, 11, 10, 2.5, 5.5, 3, 1)}
  <text x="73" y="21" font-family="JetBrains Mono, monospace" font-weight="700" font-size="13" letter-spacing="4.5" fill="${P.fg}">REGALIA</text>
  <polygon points="204,23 212,23 212,15" fill="${P.violet}" fill-opacity="0.9"/>
</svg>
`;
}

// Masterpiece New Tab Page SVG (1920x1080):
// Synthesizes EVERY visual signature across regalia-theme:
//   - Pixel-art Regalia skull (art/regalia-skull.png) with crisp pixelated rendering
//   - Braille dot-matrix skull (art/regalia-braille.json) decoded to crisp vector squares
//   - Regalia Crown emblem (vscode/icon.svg)
//   - 48px HUD grid + 192px crosshair + ticks + subtle scanlines (windows-terminal-hud.hlsl & desktop/wallpaper)
//   - Opposite-corner 45-deg notched frames + cyan L-brackets (components.css & xfwm4)
//   - Slanted /// slashes & ribbon cuts (starship.toml)
//   - 8-color ANSI normal + bright swatch strip & token telemetry (fastfetch)
//   - Safe inner 1200x680 command bay (100% visible even on 1280x800 laptops) + clean center lane for browser search/shortcuts!
export function ntpBackgroundSvg(P, skullDataUri, braille, version, banner) {
  const W = 1920, H = 1080, STEP = 48;

  // 1. 48px tactical grid (exact integer 1px rects)
  let gridRects = "";
  for (let x = STEP; x < W; x += STEP) gridRects += `<rect x="${x}" y="0" width="1" height="${H}"/>`;
  for (let y = STEP; y < H; y += STEP) gridRects += `<rect x="0" y="${y}" width="${W}" height="1"/>`;

  // 2. 192px crosshair + ticks (exact integer 1px rects)
  let tickRects = "";
  for (let x = STEP * 4; x < W; x += STEP * 4) {
    for (let y = STEP * 4; y < H; y += STEP * 4) {
      tickRects += `<rect x="${x - 6}" y="${y}" width="13" height="1"/><rect x="${x}" y="${y - 6}" width="1" height="13"/>`;
    }
  }

  // 3. Subtle horizontal scanlines (every 3px)
  let scanRects = "";
  for (let y = 0; y < H; y += 3) scanRects += `<rect x="0" y="${y}" width="${W}" height="1"/>`;

  // 4. Outer vertical coordinate rulers (visible on 1920x1080+ monitors)
  let rulerSvg = "";
  const rulerMarks = ["00", "04", "08", "12", "16", "20", "24", "28"];
  rulerMarks.forEach((lbl, idx) => {
    const ry = 144 + idx * 112;
    rulerSvg += `<rect x="64" y="${ry}" width="10" height="1" fill="${P.steel}"/>`;
    rulerSvg += `<text x="82" y="${ry + 4}" font-family="JetBrains Mono, monospace" font-weight="700" font-size="11" letter-spacing="2" fill="${P.faint}">${lbl}</text>`;
    rulerSvg += `<rect x="${W - 74}" y="${ry}" width="10" height="1" fill="${P.steel}"/>`;
    rulerSvg += `<text x="${W - 82}" y="${ry + 4}" font-family="JetBrains Mono, monospace" font-weight="700" font-size="11" letter-spacing="2" text-anchor="end" fill="${P.faint}">${lbl}</text>`;
  });

  // 5. Inner safe command bay geometry: 1200 x 680 centered at (360, 200) -> (1560, 880)
  const bx = 360, by = 200, bw = 1200, bh = 680, bn = 28;
  const bx2 = bx + bw, by2 = by + bh;

  // Left specimen card: x=388..660 (272w), y=256..824 (568h)
  const lx = 388, ly = 256, lw = 272, lh = 568, ln = 16;
  // Right telemetry card: x=1260..1532 (272w), y=256..824 (568h)
  const rx = 1260, ry = 256, rw = 272, rh = 568, rn = 16;
  // Center command bay (uncluttered dark lane for Chrome/Firefox logo, search box, shortcuts): x=684..1236 (552w)
  const cx = 960;

  // Pixel-art skull dimensions (art/regalia-skull.png is 983x961)
  const skullW = 216, skullH = Math.round(216 * (961 / 983)); // 216 x 211
  const skullX = lx + Math.floor((lw - skullW) / 2); // 416
  const skullY = ly + 92; // 348

  // Braille dot-matrix skull (45 cols x 23 rows -> rendered at 4.8px x 8.4px per cell = 216 x 193)
  const brailleGroup = brailleSkullSvgGroup(braille, rx + 28, ry + 86, 4.8, 8.4, 1.8, 0.96);

  // 8-color ANSI swatch rows (normal + bright, straight from fastfetch & terminal screenshots)
  const T = P.terminal;
  const ansiNorm = [T.black, T.red, T.green, T.yellow, T.blue, T.magenta, T.cyan, T.white];
  const ansiBright = [T["bright-black"], T["bright-red"], T["bright-green"], T["bright-yellow"], T["bright-blue"], T["bright-magenta"], T["bright-cyan"], T["bright-white"]];
  let swatches = "";
  const swX = rx + 24, swY = ry + 484, swW = 28, swH = 14;
  ansiNorm.forEach((c, idx) => {
    swatches += `<rect x="${swX + idx * swW}" y="${swY}" width="${swW}" height="${swH}" fill="${c}"/>`;
  });
  ansiBright.forEach((c, idx) => {
    swatches += `<rect x="${swX + idx * swW}" y="${swY + swH}" width="${swW}" height="${swH}" fill="${c}"/>`;
  });

  // Left card bottom signal spectrum bar echoing the pixel skull's magenta -> violet -> cyan -> green sweep
  const mono = `font-family="JetBrains Mono, monospace" font-weight="700"`;
  const uiFont = `font-family="Rajdhani, sans-serif" font-weight="700"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- ${banner} -->
  <defs>
    <radialGradient id="voidAura" cx="50%" cy="48%" r="54%">
      <stop offset="0" stop-color="${P.violet}" stop-opacity="0.14"/>
      <stop offset="0.48" stop-color="${P.violet}" stop-opacity="0.04"/>
      <stop offset="1" stop-color="${P.violet}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cyanAura" cx="76%" cy="50%" r="32%">
      <stop offset="0" stop-color="${P.cyan}" stop-opacity="0.07"/>
      <stop offset="1" stop-color="${P.cyan}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="skullSpectrum" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${P.violet}"/>
      <stop offset="0.45" stop-color="${P.cerulean}"/>
      <stop offset="0.78" stop-color="${P.cyan}"/>
      <stop offset="1" stop-color="${P.green}"/>
    </linearGradient>
    <linearGradient id="titleGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.violet}"/>
      <stop offset="0.35" stop-color="${P.violet}"/>
      <stop offset="0.85" stop-color="${P.cyan}"/>
      <stop offset="1" stop-color="${P.cyan}"/>
    </linearGradient>
    <!-- Seamless edge fade into #120c14 so 4K / ultrawide screens never show a hard boundary -->
    <linearGradient id="fadeL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.void}" stop-opacity="1"/><stop offset="1" stop-color="${P.void}" stop-opacity="0"/></linearGradient>
    <linearGradient id="fadeR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.void}" stop-opacity="0"/><stop offset="1" stop-color="${P.void}" stop-opacity="1"/></linearGradient>
    <linearGradient id="fadeT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.void}" stop-opacity="1"/><stop offset="1" stop-color="${P.void}" stop-opacity="0"/></linearGradient>
    <linearGradient id="fadeB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.void}" stop-opacity="0"/><stop offset="1" stop-color="${P.void}" stop-opacity="1"/></linearGradient>
  </defs>

  <!-- Base plum-black void -->
  <rect width="${W}" height="${H}" fill="${P.void}"/>

  <!-- Tactical 48px grid + 192px crosshair ticks -->
  <g fill="${P.near}" shape-rendering="crispEdges">${gridRects}</g>
  <g fill="${P.steel}" fill-opacity="0.7" shape-rendering="crispEdges">${tickRects}</g>

  <!-- Ambient radial glow -->
  <rect width="${W}" height="${H}" fill="url(#voidAura)"/>
  <rect width="${W}" height="${H}" fill="url(#cyanAura)"/>

  <!-- Subtle scanlines (from Windows Terminal HUD shader) -->
  <g fill="${P.black}" fill-opacity="0.08" shape-rendering="crispEdges">${scanRects}</g>

  <!-- Outer architectural HUD frame (1920x1080 monitors) -->
  <path d="M48 48 H1836 L1872 84 V1032 H84 L48 996 Z" fill="none" stroke="${P.violet}" stroke-opacity="0.26" stroke-width="1.5"/>
  <path d="M48 96 V48 H96" fill="none" stroke="${P.cyan}" stroke-opacity="0.7" stroke-width="2.5"/>
  <path d="M1872 984 V1032 H1824" fill="none" stroke="${P.cyan}" stroke-opacity="0.7" stroke-width="2.5"/>
  <g>${rulerSvg}</g>

  <!-- Inner HUD command bay (1200x680 — 100% uncropped even on 1280x800 laptops) -->
  <path d="M${bx} ${by} H${bx2 - bn} L${bx2} ${by + bn} V${by2} H${bx + bn} L${bx} ${by2 - bn} Z" fill="${P.grid}" fill-opacity="0.42"/>
  <path d="M${bx} ${by} H${bx2 - bn} L${bx2} ${by + bn} V${by2} H${bx + bn} L${bx} ${by2 - bn} Z" fill="none" stroke="${P.violet}" stroke-opacity="0.58" stroke-width="2"/>
  <!-- Bold cyan HUD L-brackets on opposite corners -->
  <path d="M${bx} ${by + 56} V${by} H${bx + 56}" fill="none" stroke="${P.cyan}" stroke-width="3"/>
  <path d="M${bx2} ${by2 - 56} V${by2} H${bx2 - 56}" fill="none" stroke="${P.cyan}" stroke-width="3"/>

  <!-- Top telemetry bar inside command bay -->
  ${slashesGlyph(P.cyan, bx + 28, by + 16, 12, 3, 6, 3.5, 1)}
  <text x="${bx + 54}" y="${by + 27}" ${mono} font-size="13" letter-spacing="4" fill="${P.muted}">REGALIA</text>
  <polygon points="${bx + 152},${by + 14} ${bx + 162},${by + 14} ${bx + 154},${by + 30} ${bx + 144},${by + 30}" fill="${P.violet}"/>
  <text x="${bx + 170}" y="${by + 27}" ${mono} font-size="11" letter-spacing="3" fill="${P.dim}">BROWSER HUD // CHROME + FIREFOX</text>
  <polygon points="${bx2 - 128},${by + 27} ${bx2 - 120},${by + 27} ${bx2 - 120},${by + 19}" fill="${P.violet}"/>
  <text x="${bx2 - 44}" y="${by + 27}" ${mono} font-size="12" letter-spacing="3.5" text-anchor="end" fill="${P.dim}">ONLINE</text>
  <rect x="${bx + 28}" y="${by + 40}" width="${bw - 56}" height="1" fill="${P.steel}" shape-rendering="crispEdges"/>
  <rect x="${bx + 28}" y="${by + 40}" width="116" height="1" fill="${P.cyan}" shape-rendering="crispEdges"/>

  <!-- ══ LEFT PANEL: Pixel-Art Regalia Skull (art/regalia-skull.png) ══ -->
  <path d="M${lx} ${ly} H${lx + lw - ln} L${lx + lw} ${ly + ln} V${ly + lh} H${lx + ln} L${lx} ${ly + lh - ln} Z" fill="${P.void}" fill-opacity="0.88"/>
  <path d="M${lx} ${ly} H${lx + lw - ln} L${lx + lw} ${ly + ln} V${ly + lh} H${lx + ln} L${lx} ${ly + lh - ln} Z" fill="none" stroke="${P.steel}" stroke-width="1.5"/>
  <path d="M${lx} ${ly} H${lx + lw - ln} L${lx + lw} ${ly + ln}" fill="none" stroke="${P.violet}" stroke-width="2"/>
  ${slashesGlyph(P.cyan, lx + 18, ly + 18, 9, 2.5, 5, 2.5, 1)}
  <text x="${lx + 44}" y="${ly + 26}" ${mono} font-size="11" letter-spacing="2.5" fill="${P.muted}">UNIT // SKULL</text>
  <rect x="${lx + 18}" y="${ly + 38}" width="${lw - 36}" height="1" fill="${P.rim}" shape-rendering="crispEdges"/>
  <!-- Targeting corner reticles around skull viewport -->
  <g fill="${P.cyan}" fill-opacity="0.75" shape-rendering="crispEdges">
    <rect x="${lx + 18}" y="${skullY - 16}" width="14" height="1"/><rect x="${lx + 18}" y="${skullY - 16}" width="1" height="14"/>
    <rect x="${lx + lw - 32}" y="${skullY - 16}" width="14" height="1"/><rect x="${lx + lw - 19}" y="${skullY - 16}" width="1" height="14"/>
    <rect x="${lx + 18}" y="${skullY + skullH + 16}" width="14" height="1"/><rect x="${lx + 18}" y="${skullY + skullH + 3}" width="1" height="14"/>
    <rect x="${lx + lw - 32}" y="${skullY + skullH + 16}" width="14" height="1"/><rect x="${lx + lw - 19}" y="${skullY + skullH + 3}" width="1" height="14"/>
  </g>
  <image href="${skullDataUri}" x="${skullX}" y="${skullY}" width="${skullW}" height="${skullH}" style="image-rendering:pixelated;image-rendering:crisp-edges"/>
  <!-- Left panel bottom metadata + skull spectrum bar -->
  <rect x="${lx + 18}" y="${ly + 402}" width="${lw - 36}" height="1" fill="${P.rim}" shape-rendering="crispEdges"/>
  <text x="${lx + 20}" y="${ly + 428}" ${mono} font-size="10" letter-spacing="2.5" fill="${P.dim}">SPECTRUM</text>
  <text x="${lx + lw - 20}" y="${ly + 428}" ${mono} font-size="10" letter-spacing="2" text-anchor="end" fill="${P.cyan}">VIOLET -&gt; GREEN</text>
  <rect x="${lx + 20}" y="${ly + 440}" width="${lw - 40}" height="5" fill="url(#skullSpectrum)" shape-rendering="crispEdges"/>
  <text x="${lx + 20}" y="${ly + 474}" ${mono} font-size="10" letter-spacing="2" fill="${P.faint}">GEOMETRY</text>
  <text x="${lx + lw - 20}" y="${ly + 474}" ${mono} font-size="10" letter-spacing="2" text-anchor="end" fill="${P.muted}">45 DEG NOTCH</text>
  <text x="${lx + 20}" y="${ly + 498}" ${mono} font-size="10" letter-spacing="2" fill="${P.faint}">RADIUS</text>
  <text x="${lx + lw - 20}" y="${ly + 498}" ${mono} font-size="10" letter-spacing="2" text-anchor="end" fill="${P.muted}">0-2PX SHARP</text>
  <text x="${lx + 20}" y="${ly + 522}" ${mono} font-size="10" letter-spacing="2" fill="${P.faint}">INK ON FILL</text>
  <text x="${lx + lw - 20}" y="${ly + 522}" ${mono} font-size="10" letter-spacing="2" text-anchor="end" fill="${P.violet}">BLACK #000000</text>
  <!-- Violet ribbon block (Starship / VS Code status bar nod) -->
  <polygon points="${lx + 20},${ly + 536} ${lx + 114},${ly + 536} ${lx + 106},${ly + 554} ${lx + 20},${ly + 554}" fill="${P.violet}"/>
  <text x="${lx + 30}" y="${ly + 549}" ${mono} font-size="10" letter-spacing="2" fill="${P.black}">REGALIA</text>
  <polygon points="${lx + 118},${ly + 536} ${lx + 252},${ly + 536} ${lx + 252},${ly + 554} ${lx + 110},${ly + 554}" fill="${P.panel}"/>
  <text x="${lx + 124}" y="${ly + 549}" ${mono} font-size="10" letter-spacing="2" fill="${P.cyan}">ACTIVE // 01</text>

  <!-- ══ CENTER BAY: Clean dark focus zone for browser logo, search box & shortcuts ══ -->
  <!-- Subtle corner alignment marks only (keeps search + shortcuts 100% legible and uncluttered) -->
  <g fill="${P.steel}" fill-opacity="0.8" shape-rendering="crispEdges">
    <rect x="684" y="256" width="18" height="1"/><rect x="684" y="256" width="1" height="18"/>
    <rect x="1218" y="256" width="18" height="1"/><rect x="1235" y="256" width="1" height="18"/>
    <rect x="684" y="726" width="18" height="1"/><rect x="684" y="709" width="1" height="18"/>
    <rect x="1218" y="726" width="18" height="1"/><rect x="1235" y="709" width="1" height="18"/>
  </g>
  <!-- Bottom center pedestal: Regalia Crown + gradient REGALIA wordmark (safely below shortcuts) -->
  <rect x="748" y="746" width="424" height="1" fill="${P.steel}" shape-rendering="crispEdges"/>
  <rect x="912" y="746" width="96" height="2" fill="${P.violet}" shape-rendering="crispEdges"/>
  ${crownGlyph(P, cx - 146, 766, 1.05, 1)}
  ${slashesGlyph(P.cyan, cx - 90, 773, 18, 4.5, 9.5, 5, 1)}
  <text x="${cx - 46}" y="795" ${uiFont} font-size="38" letter-spacing="14" fill="url(#titleGrad)">REGALIA</text>
  <text x="${cx}" y="818" ${mono} font-size="10" letter-spacing="4" text-anchor="middle" fill="${P.faint}">PLUM-BLACK VOID // VIOLET SIGNAL // CYAN HUD</text>

  <!-- ══ RIGHT PANEL: Braille Dot-Matrix Skull + Fastfetch Token Telemetry ══ -->
  <path d="M${rx} ${ry} H${rx + rw - rn} L${rx + rw} ${ry + rn} V${ry + rh} H${rx + rn} L${rx} ${ry + rh - rn} Z" fill="${P.void}" fill-opacity="0.88"/>
  <path d="M${rx} ${ry} H${rx + rw - rn} L${rx + rw} ${ry + rn} V${ry + rh} H${rx + rn} L${rx} ${ry + rh - rn} Z" fill="none" stroke="${P.steel}" stroke-width="1.5"/>
  <path d="M${rx} ${ry} H${rx + rw - rn} L${rx + rw} ${ry + rn}" fill="none" stroke="${P.cyan}" stroke-width="2"/>
  ${slashesGlyph(P.cyan, rx + 18, ry + 18, 9, 2.5, 5, 2.5, 1)}
  <text x="${rx + 44}" y="${ry + 26}" ${mono} font-size="11" letter-spacing="2.5" fill="${P.muted}">MATRIX // 45x23</text>
  <rect x="${rx + 18}" y="${ry + 38}" width="${rw - 36}" height="1" fill="${P.rim}" shape-rendering="crispEdges"/>
  ${brailleGroup}
  <rect x="${rx + 18}" y="${ry + 318}" width="${rw - 36}" height="1" fill="${P.rim}" shape-rendering="crispEdges"/>
  <!-- Fastfetch-style token telemetry readout -->
  <text x="${rx + 22}" y="${ry + 344}" ${mono} font-size="10" letter-spacing="2.5" fill="${P.cyan}">/// <tspan fill="${P.white}">TOKENS</tspan></text>
  <rect x="${rx + 22}" y="${ry + 360}" width="10" height="10" fill="${P.void}" stroke="${P.steel}" stroke-width="1" shape-rendering="crispEdges"/>
  <text x="${rx + 42}" y="${ry + 369}" ${mono} font-size="11" letter-spacing="2" fill="${P.violet}">VOID</text>
  <text x="${rx + rw - 22}" y="${ry + 369}" ${mono} font-size="11" letter-spacing="1.5" text-anchor="end" fill="${P.muted}">${P.void.toUpperCase()}</text>

  <rect x="${rx + 22}" y="${ry + 386}" width="10" height="10" fill="${P.near}" stroke="${P.steel}" stroke-width="1" shape-rendering="crispEdges"/>
  <text x="${rx + 42}" y="${ry + 395}" ${mono} font-size="11" letter-spacing="2" fill="${P.violet}">NEAR</text>
  <text x="${rx + rw - 22}" y="${ry + 395}" ${mono} font-size="11" letter-spacing="1.5" text-anchor="end" fill="${P.muted}">${P.near.toUpperCase()}</text>

  <rect x="${rx + 22}" y="${ry + 412}" width="10" height="10" fill="${P.violet}" shape-rendering="crispEdges"/>
  <text x="${rx + 42}" y="${ry + 421}" ${mono} font-size="11" letter-spacing="2" fill="${P.violet}">SIGNAL</text>
  <text x="${rx + rw - 22}" y="${ry + 421}" ${mono} font-size="11" letter-spacing="1.5" text-anchor="end" fill="${P.fg}">${P.violet.toUpperCase()}</text>

  <rect x="${rx + 22}" y="${ry + 438}" width="10" height="10" fill="${P.cyan}" shape-rendering="crispEdges"/>
  <text x="${rx + 42}" y="${ry + 447}" ${mono} font-size="11" letter-spacing="2" fill="${P.violet}">HUD</text>
  <text x="${rx + rw - 22}" y="${ry + 447}" ${mono} font-size="11" letter-spacing="1.5" text-anchor="end" fill="${P.cyan}">${P.cyan.toUpperCase()}</text>

  <!-- 16-color ANSI strip (normal + bright rows) -->
  <text x="${rx + 22}" y="${ry + 474}" ${mono} font-size="10" letter-spacing="2.5" fill="${P.faint}">ANSI // 16-COLOR PALETTE</text>
  <g shape-rendering="crispEdges">${swatches}</g>
  <rect x="${swX}" y="${swY}" width="${swW * 8}" height="${swH * 2}" fill="none" stroke="${P.steel}" stroke-width="1" shape-rendering="crispEdges"/>
  <text x="${rx + 22}" y="${ry + 544}" ${mono} font-size="10" letter-spacing="2" fill="${P.faint}">TYPE</text>
  <text x="${rx + rw - 22}" y="${ry + 544}" ${mono} font-size="10" letter-spacing="1.2" text-anchor="end" fill="${P.muted}">RAJDHANI + JB MONO</text>

  <!-- Bottom telemetry bar inside command bay -->
  <rect x="${bx + 28}" y="${by2 - 42}" width="${bw - 56}" height="1" fill="${P.steel}" shape-rendering="crispEdges"/>
  <rect x="${bx2 - 144}" y="${by2 - 42}" width="116" height="1" fill="${P.violet}" shape-rendering="crispEdges"/>
  <text x="${bx + 36}" y="${by2 - 18}" ${mono} font-size="12" letter-spacing="3.5" fill="${P.faint}">SYS // VOID-${P.void.slice(1).toUpperCase()} // SIGNAL-${P.violet.slice(1).toUpperCase()} // HUD-${P.cyan.slice(1).toUpperCase()}</text>
  <text x="${bx2 - 28}" y="${by2 - 18}" ${mono} font-size="12" letter-spacing="3.5" text-anchor="end" fill="${P.faint}">REGALIA // V${version}</text>

  <!-- Soft outer edge vignette into #120c14 for seamless tiling on >1080p monitors -->
  <rect x="0" y="0" width="36" height="${H}" fill="url(#fadeL)"/>
  <rect x="${W - 36}" y="0" width="36" height="${H}" fill="url(#fadeR)"/>
  <rect x="0" y="0" width="${W}" height="32" fill="url(#fadeT)"/>
  <rect x="0" y="${H - 32}" width="${W}" height="32" fill="url(#fadeB)"/>
</svg>
`;
}

// ── Firefox WebExtension static theme manifest ──────────────────────────────
export function firefoxManifest(P, version) {
  return {
    manifest_version: 2,
    name: "Regalia",
    version,
    description: "Plum-black void, violet signal, cyan HUD, and sharp technical grid lines. The Regalia design system for Firefox.",
    author: "ReasonedClub55",
    homepage_url: "https://github.com/ReasonedClub55/regalia-theme",
    browser_specific_settings: {
      gecko: {
        id: "regalia-theme@reasonedclub55.github.io",
        strict_min_version: "109.0",
      },
    },
    icons: {
      48: "icons/icon-48.png",
      96: "icons/icon-96.png",
    },
    theme: {
      images: {
        additional_backgrounds: [
          "images/header-left.svg",
          "images/header-right.svg",
          "images/header-grid.svg",
        ],
      },
      properties: {
        additional_backgrounds_alignment: ["left top", "right top", "left top"],
        additional_backgrounds_tiling: ["no-repeat", "no-repeat", "repeat-x"],
        backgrounds_area: "top_toolbars",
        color_scheme: "dark",
        content_color_scheme: "dark",
      },
      colors: {
        frame: P.grid,
        frame_inactive: P.void,
        tab_selected: P.near,
        tab_text: P.white,
        tab_background_text: P.soft,
        tab_line: P.violet,
        tab_loading: P.cyan,
        toolbar: P.near,
        toolbar_text: P.fg,
        bookmark_text: P.muted,
        toolbar_top_separator: P.steel,
        toolbar_bottom_separator: P.steel,
        toolbar_vertical_separator: P.rim,
        toolbar_field: P.void,
        toolbar_field_text: P.fg,
        toolbar_field_border: P.steel,
        toolbar_field_focus: P.void,
        toolbar_field_text_focus: P.white,
        toolbar_field_border_focus: P.cyan,
        toolbar_field_highlight: P.sel,
        toolbar_field_highlight_text: P.white,
        icons: P.muted,
        icons_attention: P.cyan,
        button_background_hover: P.raised,
        button_background_active: P.sel,
        popup: P.near,
        popup_text: P.fg,
        popup_border: P.violet,
        popup_highlight: P.sel,
        popup_highlight_text: P.white,
        sidebar: P.void,
        sidebar_text: P.fg,
        sidebar_border: P.steel,
        sidebar_highlight: P.sel,
        sidebar_highlight_text: P.white,
        ntp_background: P.void,
        ntp_card_background: P.panel,
        ntp_text: P.fg,
      },
    },
  };
}

// ── Chrome MV3 theme manifest (strictly verified against Chromium browser_theme_pack.cc) ──
export function chromeManifest(P, version) {
  return {
    manifest_version: 3,
    name: "Regalia",
    version,
    description: "Plum-black void, violet signal, cyan HUD, pixel & braille skull cockpit New Tab Page. The Regalia design system for Chrome, Brave, and Edge.",
    author: "ReasonedClub55",
    homepage_url: "https://github.com/ReasonedClub55/regalia-theme",
    icons: {
      16: "icons/icon-16.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
    theme: {
      images: {
        theme_frame: "images/theme_frame.png",
        theme_frame_inactive: "images/theme_frame_inactive.png",
        theme_frame_incognito: "images/theme_frame_incognito.png",
        theme_frame_incognito_inactive: "images/theme_frame_incognito_inactive.png",
        theme_frame_overlay: "images/theme_frame_overlay.png",
        theme_frame_overlay_inactive: "images/theme_frame_overlay_inactive.png",
        theme_toolbar: "images/theme_toolbar.png",
        theme_tab_background: "images/theme_tab_background.png",
        theme_tab_background_inactive: "images/theme_tab_background_inactive.png",
        theme_tab_background_incognito: "images/theme_tab_background_incognito.png",
        theme_tab_background_incognito_inactive: "images/theme_tab_background_incognito_inactive.png",
        theme_ntp_background: "images/theme_ntp_background.png",
        theme_ntp_attribution: "images/theme_ntp_attribution.png",
      },
      colors: {
        frame: rgb(P.grid),
        frame_inactive: rgb(P.void),
        frame_incognito: rgb(P.void),
        frame_incognito_inactive: rgb(P.grid),
        toolbar: rgb(P.near),
        toolbar_text: rgb(P.fg),
        toolbar_button_icon: rgb(P.muted),
        tab_text: rgb(P.white),
        tab_background_text: rgb(P.soft),
        tab_background_text_inactive: rgb(P.dim),
        tab_background_text_incognito: rgb(P.soft),
        tab_background_text_incognito_inactive: rgb(P.dim),
        background_tab: rgb(P.void),
        background_tab_inactive: rgb(P.grid),
        background_tab_incognito: rgb(P.void),
        background_tab_incognito_inactive: rgb(P.grid),
        bookmark_text: rgb(P.muted),
        button_background: rgb(P.panel),
        omnibox_background: rgb(P.void),
        omnibox_text: rgb(P.fg),
        ntp_background: rgb(P.void),
        ntp_header: rgb(P.panel),
        ntp_text: rgb(P.fg),
        ntp_link: rgb(P.cyan),
      },
      tints: {
        buttons: [-1.0, -1.0, -1.0],
        frame: [-1.0, -1.0, -1.0],
        frame_inactive: [-1.0, -1.0, -1.0],
        frame_incognito: [-1.0, -1.0, -1.0],
        frame_incognito_inactive: [-1.0, -1.0, -1.0],
        background_tab: [-1.0, -1.0, -1.0],
      },
      properties: {
        ntp_background_alignment: "center",
        ntp_background_repeat: "no-repeat",
        ntp_logo_alternate: 1,
      },
    },
  };
}

// ── Optional Firefox userChrome.css (full Regalia geometry: 0px radii, notched tabs, cyan focus) ──
function firefoxUserChromeCss(P, banner) {
  return `/* ${banner} */
/* Regalia Firefox HUD Chrome Pack (optional companion to regalia-firefox.xpi).
   Brings full Regalia geometry to Firefox: sharp 0px corners, notched active tab with 2px violet
   top edge, cyan focus ring on the URL bar, Rajdhani / JetBrains Mono type, red close hover,
   and violet-accented menus.
   Enable toolkit.legacyUserProfileCustomizations.stylesheets = true in about:config. */

:root {
  --rg-void: ${P.void};
  --rg-near: ${P.near};
  --rg-panel: ${P.panel};
  --rg-raised: ${P.raised};
  --rg-rim: ${P.rim};
  --rg-steel: ${P.steel};
  --rg-grid: ${P.grid};
  --rg-violet: ${P.violet};
  --rg-violet-bright: ${P.bright};
  --rg-violet-deep: ${P.deep};
  --rg-cyan: ${P.cyan};
  --rg-red: ${P.red};
  --rg-fg: ${P.fg};
  --rg-white: ${P.white};
  --rg-muted: ${P.muted};
  --rg-dim: ${P.dim};
  --rg-black: ${P.black};
  --rg-sel: ${P.sel};

  --tab-border-radius: 0px !important;
  --toolbarbutton-border-radius: 0px !important;
  --urlbar-icon-border-radius: 0px !important;
  --arrowpanel-border-radius: 0px !important;
  --panel-border-radius: 0px !important;
  --focus-outline-color: ${P.cyan} !important;
  --lwt-tab-line-color: ${P.violet} !important;
  --tab-loading-fill: ${P.cyan} !important;
  font-family: "Rajdhani", "Segoe UI", system-ui, sans-serif !important;
}

/* ── Sharp corners everywhere ───────────────────────────────────────────── */
#TabsToolbar,
.tabbrowser-tab,
.tab-background,
#urlbar-background,
#searchbar,
.toolbarbutton-1,
.toolbarbutton-badge-stack,
#PlacesToolbarItems > .bookmark-item,
menupopup,
panel,
.panel-arrowcontent,
findbar,
.findbar-textbox {
  border-radius: 0px !important;
}

/* ── Tabs: recessed void at rest, notched top-right corner + 2px violet rail when active ── */
.tab-background {
  margin-block: 0 !important;
  box-shadow: none !important;
  border-top: 1px solid transparent !important;
}

.tabbrowser-tab:not([selected="true"]):hover .tab-background {
  background-color: var(--rg-panel) !important;
  border-top-color: var(--rg-steel) !important;
}

.tabbrowser-tab[selected="true"] .tab-background {
  background-color: var(--rg-near) !important;
  border-top: 2px solid var(--rg-violet) !important;
  border-inline: 1px solid var(--rg-steel) !important;
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%) !important;
}

:root[privatebrowsingmode="temporary"] .tabbrowser-tab[selected="true"] .tab-background {
  border-top-color: var(--rg-cyan) !important;
}

.tab-label {
  font-weight: 600 !important;
  letter-spacing: 0.03em !important;
}

/* Crimson close button hover (matches xfwm4 & GTK 3) */
.tab-close-button:hover {
  background-color: var(--rg-red) !important;
  color: var(--rg-black) !important;
  fill: var(--rg-black) !important;
}

/* ── Navigation bar & URL bar: JetBrains Mono + cyan HUD focus ring ─────── */
#nav-bar {
  background-color: var(--rg-near) !important;
  border-top: 1px solid var(--rg-steel) !important;
  border-bottom: 1px solid var(--rg-steel) !important;
}

#urlbar-background,
#searchbar {
  background-color: var(--rg-void) !important;
  border: 1px solid var(--rg-steel) !important;
  box-shadow: none !important;
}

#urlbar[focused="true"] > #urlbar-background,
#urlbar[open] > #urlbar-background,
#searchbar:focus-within {
  border-color: var(--rg-cyan) !important;
  box-shadow: 0 0 0 1px rgba(0, 240, 255, 0.35), 0 0 14px rgba(0, 240, 255, 0.16) !important;
}

#urlbar-input,
#urlbar-scheme,
.urlbarView-url {
  font-family: "JetBrains Mono", ui-monospace, monospace !important;
  font-size: 13px !important;
}

.urlbarView-row[selected] {
  background-color: var(--rg-sel) !important;
  color: var(--rg-white) !important;
  box-shadow: inset 3px 0 0 var(--rg-violet) !important;
}

.urlbarView-url {
  color: var(--rg-cyan) !important;
}

/* ── Popups, context menus, bookmarks, findbar ──────────────────────────── */
menupopup {
  --panel-background: var(--rg-near) !important;
  --panel-color: var(--rg-fg) !important;
  --panel-border-color: var(--rg-violet) !important;
}

menuitem[_moz-menuactive="true"],
menu[_moz-menuactive="true"] {
  background-color: var(--rg-sel) !important;
  color: var(--rg-white) !important;
  box-shadow: inset 3px 0 0 var(--rg-violet) !important;
}

#PersonalToolbar {
  background-color: var(--rg-near) !important;
  border-bottom: 1px solid var(--rg-steel) !important;
}

#PlacesToolbarItems > .bookmark-item:hover {
  background-color: var(--rg-raised) !important;
  color: var(--rg-white) !important;
}

#sidebar-box {
  background-color: var(--rg-void) !important;
  border-inline-end: 1px solid var(--rg-steel) !important;
}

#sidebar-header {
  background-color: var(--rg-grid) !important;
  border-bottom: 1px solid var(--rg-steel) !important;
  font-family: "JetBrains Mono", monospace !important;
  text-transform: uppercase !important;
  letter-spacing: 0.08em !important;
}

findbar {
  background-color: var(--rg-near) !important;
  border-top: 1px solid var(--rg-violet) !important;
}
`;
}

// ── Optional Firefox userContent.css (New Tab Page HUD + internal about: pages) ──
function firefoxUserContentCss(P, banner) {
  return `/* ${banner} */
/* Regalia Firefox Content Pack (optional companion to userChrome.css).
   Applies the Regalia HUD cockpit backdrop (ntp-background.png), notched tiles,
   cyan search focus, and plum-black surfaces to about:newtab, about:home,
   about:privatebrowsing, about:blank, about:preferences, and about:addons. */

@-moz-document url("about:newtab"), url("about:home"), url("about:blank") {
  :root {
    --newtab-background-color: ${P.void} !important;
    --newtab-background-color-secondary: ${P.near} !important;
    --newtab-text-primary-color: ${P.fg} !important;
    --newtab-primary-action-background: ${P.violet} !important;
    --newtab-primary-action-background-dimmed: ${P.deep} !important;
    --newtab-focus-outline: rgba(0, 240, 255, 0.55) !important;
    --newtab-focus-border: ${P.cyan} !important;
  }

  body {
    background-color: ${P.void} !important;
    background-image: url("ntp-background.png") !important;
    background-position: center center !important;
    background-repeat: no-repeat !important;
    background-size: auto !important;
    background-attachment: fixed !important;
    color: ${P.fg} !important;
    font-family: "Rajdhani", "Segoe UI", system-ui, sans-serif !important;
  }

  .search-wrapper .search-handoff-button,
  .search-wrapper input {
    background-color: rgba(18, 12, 20, 0.92) !important;
    border: 1px solid ${P.steel} !important;
    border-radius: 0px !important;
    color: ${P.fg} !important;
    font-family: "JetBrains Mono", ui-monospace, monospace !important;
    box-shadow: none !important;
  }

  .search-wrapper .search-handoff-button:hover,
  .search-wrapper input:focus {
    border-color: ${P.cyan} !important;
    box-shadow: 0 0 0 1px rgba(0, 240, 255, 0.35), 0 0 18px rgba(0, 240, 255, 0.16) !important;
  }

  .top-site-outer .tile,
  .card-outer {
    background-color: rgba(27, 17, 31, 0.92) !important;
    border: 1px solid ${P.steel} !important;
    border-radius: 0px !important;
    clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px)) !important;
    box-shadow: none !important;
  }

  .top-site-outer:hover .tile,
  .card-outer:hover {
    border-color: ${P.violet} !important;
    background-color: rgba(44, 28, 50, 0.96) !important;
  }

  .top-site-outer .title {
    color: ${P.muted} !important;
    font-family: "JetBrains Mono", ui-monospace, monospace !important;
    font-size: 11px !important;
    letter-spacing: 0.04em !important;
  }
}

@-moz-document url("about:privatebrowsing") {
  body {
    background-color: ${P.void} !important;
    color: ${P.fg} !important;
    font-family: "Rajdhani", "Segoe UI", system-ui, sans-serif !important;
  }

  .search-handoff-button {
    background-color: ${P.near} !important;
    border: 1px solid ${P.cyan} !important;
    border-radius: 0px !important;
  }
}

@-moz-document url-prefix("about:preferences"), url-prefix("about:addons") {
  :root {
    --in-content-page-background: ${P.void} !important;
    --in-content-box-background: ${P.near} !important;
    --in-content-box-border-color: ${P.steel} !important;
    --in-content-page-color: ${P.fg} !important;
    --in-content-accent-color: ${P.violet} !important;
    --in-content-accent-color-active: ${P.bright} !important;
    --in-content-link-color: ${P.cyan} !important;
    --in-content-focus-outline-color: ${P.cyan} !important;
  }

  * {
    scrollbar-color: ${P.steel} ${P.void};
    scrollbar-width: thin;
  }
}
`;
}

// ── Interactive Preview HTML (renders BOTH Firefox & Chrome themes side-by-side) ──
function previewHtml(P, version, banner) {
  return `<!doctype html>
<!-- ${banner} -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Regalia Browser Themes — Firefox &amp; Chrome Showcase</title>
<link rel="stylesheet" href="../dist/fonts.css">
<link rel="stylesheet" href="../dist/tokens.css">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #07050a;
    color: var(--rg-fg);
    font-family: var(--rg-font-ui);
    padding: 36px 40px 48px;
    min-height: 100vh;
  }
  .page { max-width: 1480px; margin: 0 auto; }
  .hero {
    display: flex; align-items: flex-end; justify-content: space-between;
    border-bottom: 1px solid var(--rg-surface-steel);
    padding-bottom: 16px; margin-bottom: 28px;
  }
  .hero-left { display: flex; align-items: center; gap: 16px; }
  .hero-icon { width: 44px; height: 44px; display: block; }
  .hero-title {
    font-family: var(--rg-font-ui); font-size: 28px; font-weight: 700;
    letter-spacing: 0.14em; text-transform: uppercase; line-height: 1;
    background: linear-gradient(to bottom, ${P.violet} 15%, ${P.cyan} 90%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  .hero-sub {
    font-family: var(--rg-font-mono); font-size: 11px; font-weight: 700;
    letter-spacing: 0.12em; text-transform: uppercase; color: var(--rg-fg-dim);
    margin-top: 6px;
  }
  .hero-sub span { color: var(--rg-cyan); }
  .hero-meta {
    font-family: var(--rg-font-mono); font-size: 11px; font-weight: 700;
    letter-spacing: 0.1em; color: var(--rg-fg-faint); text-align: right;
  }
  .hero-meta b { color: var(--rg-violet); }

  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
  @media (max-width: 1180px) { .grid { grid-template-columns: 1fr; } }

  .section-label {
    display: flex; align-items: center; justify-content: space-between;
    font-family: var(--rg-font-mono); font-size: 11px; font-weight: 700;
    letter-spacing: 0.12em; text-transform: uppercase; color: var(--rg-fg-muted);
    margin-bottom: 10px;
  }
  .section-label .slashes { color: var(--rg-cyan); margin-right: 6px; }
  .section-label .tag {
    background: var(--rg-surface-panel); border: 1px solid var(--rg-surface-steel);
    color: var(--rg-cyan); padding: 2px 8px; font-size: 10px;
  }

  /* ── Shared Browser Window Shell ── */
  .win {
    border: 1px solid var(--rg-violet);
    background: var(--rg-void);
    box-shadow: 0 20px 56px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(200, 0, 255, 0.25);
    overflow: hidden;
  }
  .win--chrome { border-color: var(--rg-surface-steel); box-shadow: 0 20px 56px rgba(0, 0, 0, 0.78); }

  /* ── Firefox Mockup (uses real generated SVGs!) ── */
  .ff-frame {
    background-color: ${P.grid};
    background-image:
      url("firefox/theme/images/header-left.svg"),
      url("firefox/theme/images/header-right.svg"),
      url("firefox/theme/images/header-grid.svg");
    background-position: left top, right top, left top;
    background-repeat: no-repeat, no-repeat, repeat-x;
    height: 40px;
    display: flex; align-items: flex-end; justify-content: space-between;
    padding: 0 10px 0 14px;
  }
  .ff-tabs { display: flex; align-items: flex-end; gap: 2px; height: 34px; }
  .ff-tab {
    height: 33px; min-width: 148px; padding: 0 12px;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    font-size: 13px; font-weight: 600; letter-spacing: 0.03em;
    color: ${P.soft}; background: rgba(18, 12, 20, 0.65);
    border-top: 1px solid transparent;
  }
  .ff-tab--active {
    background: ${P.near}; color: ${P.white};
    border-top: 2px solid ${P.violet};
    border-left: 1px solid ${P.steel}; border-right: 1px solid ${P.steel};
    clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);
  }
  .ff-tab-dot { width: 7px; height: 7px; background: ${P.cyan}; display: inline-block; flex-shrink: 0; }
  .ff-tab-dot--v { background: ${P.violet}; }
  .ff-close { font-family: var(--rg-font-mono); font-size: 11px; color: ${P.dim}; padding: 1px 4px; }
  .ff-tab--active .ff-close { color: ${P.muted}; }
  .win-ctrls { display: flex; align-items: center; gap: 6px; padding-bottom: 10px; font-family: var(--rg-font-mono); font-size: 11px; color: ${P.muted}; }
  .win-ctrl { width: 22px; height: 22px; display: grid; place-items: center; background: rgba(18, 12, 20, 0.6); border: 1px solid ${P.rim}; }
  .win-ctrl--close { background: ${P.red}; color: ${P.black}; border-color: ${P.red}; font-weight: 800; }

  .toolbar {
    background: ${P.near};
    border-top: 1px solid ${P.steel};
    border-bottom: 1px solid ${P.steel};
    height: 40px; padding: 0 10px;
    display: flex; align-items: center; gap: 8px;
  }
  .tb-btn {
    width: 26px; height: 26px; display: grid; place-items: center;
    color: ${P.muted}; font-family: var(--rg-font-mono); font-size: 13px;
    border: 1px solid transparent;
  }
  .tb-btn--hover { background: ${P.raised}; border-color: ${P.steel}; color: ${P.white}; }
  .tb-btn--attn { color: ${P.cyan}; }
  .urlbar {
    flex: 1; height: 28px; padding: 0 10px;
    background: ${P.void}; border: 1px solid ${P.cyan};
    box-shadow: 0 0 0 1px rgba(0, 240, 255, 0.25);
    display: flex; align-items: center; justify-content: space-between;
    font-family: var(--rg-font-mono); font-size: 12px; color: ${P.white};
  }
  .urlbar--rest { border-color: ${P.steel}; box-shadow: none; color: ${P.fg}; }
  .urlbar-sel { background: ${P.sel}; color: ${P.white}; padding: 1px 3px; }
  .urlbar-badge { color: ${P.cyan}; font-size: 11px; margin-right: 8px; }

  .bookmarks {
    background: ${P.near}; border-bottom: 1px solid ${P.steel};
    height: 26px; padding: 0 12px;
    display: flex; align-items: center; gap: 16px;
    font-family: var(--rg-font-mono); font-size: 11px; color: ${P.muted};
  }
  .bm-sep { width: 1px; height: 12px; background: ${P.rim}; }

  .ff-body { display: grid; grid-template-columns: 168px 1fr; height: 386px; position: relative; }
  .ff-sidebar {
    background: ${P.void}; border-right: 1px solid ${P.steel};
    display: flex; flex-direction: column;
  }
  .ff-sb-head {
    background: ${P.grid}; border-bottom: 1px solid ${P.steel};
    padding: 8px 10px; font-family: var(--rg-font-mono); font-size: 10px;
    font-weight: 700; letter-spacing: 0.1em; color: ${P.cyan};
  }
  .ff-sb-item {
    padding: 7px 10px; font-size: 12px; color: ${P.muted};
    border-left: 3px solid transparent;
    font-family: var(--rg-font-mono);
  }
  .ff-sb-item--sel {
    background: ${P.sel}; color: ${P.white}; border-left-color: ${P.violet};
  }

  .ff-popup {
    position: absolute; top: 8px; right: 14px; width: 256px;
    background: ${P.near}; border: 1px solid ${P.violet};
    box-shadow: 0 14px 32px rgba(0, 0, 0, 0.78);
    padding: 4px 0; z-index: 4;
  }
  .ff-pop-row {
    padding: 6px 12px; font-size: 11px; color: ${P.fg};
    display: flex; justify-content: space-between; align-items: center; gap: 14px;
    white-space: nowrap;
    font-family: var(--rg-font-mono);
  }
  .ff-pop-row--hi { background: ${P.sel}; color: ${P.white}; box-shadow: inset 3px 0 0 ${P.violet}; }
  .ff-pop-sep { height: 1px; background: ${P.steel}; margin: 4px 0; }

  .ntp-viewport {
    position: relative; overflow: hidden;
    background-color: ${P.void};
    background-image: url("chrome/theme/images/theme_ntp_background.png");
    background-position: center center;
    background-size: 146% auto;
    background-repeat: no-repeat;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding-bottom: 34px;
  }
  .ntp-search {
    width: 224px; height: 30px;
    background: rgba(18, 12, 20, 0.92); border: 1px solid ${P.steel};
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 10px; font-family: var(--rg-font-mono); font-size: 10px; color: ${P.dim};
    margin-bottom: 12px;
  }
  .ntp-search span { color: ${P.cyan}; }
  .ntp-tiles { display: grid; grid-template-columns: repeat(4, 48px); gap: 8px; }
  .ntp-tile {
    height: 44px; background: rgba(35, 22, 40, 0.92); border: 1px solid ${P.steel};
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 7px, 100% 100%, 7px 100%, 0 calc(100% - 7px));
    font-family: var(--rg-font-mono); font-size: 9px; color: ${P.muted};
  }
  .ntp-tile b { color: ${P.cyan}; font-size: 11px; }
  .ntp-tile--v b { color: ${P.violet}; }

  /* ── Chrome Mockup (uses real rendered PNGs!) ── */
  .ch-frame {
    background-color: ${P.grid};
    background-image:
      url("chrome/theme/images/theme_frame_overlay.png"),
      url("chrome/theme/images/theme_frame.png");
    background-position: left top, left top;
    background-repeat: no-repeat, repeat-x;
    height: 40px;
    display: flex; align-items: flex-end; justify-content: space-between;
    padding: 0 10px 0 14px;
  }
  .ch-toolbar {
    background-color: ${P.near};
    background-image: url("chrome/theme/images/theme_toolbar.png");
    background-position: left -32px;
    background-repeat: repeat-x;
  }
  .ch-tab {
    height: 33px; min-width: 152px; padding: 0 12px;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    font-size: 13px; font-weight: 600;
    color: ${P.soft};
    background-image: url("chrome/theme/images/theme_tab_background.png");
    background-repeat: repeat-x;
  }
  .ch-tab--active {
    color: ${P.white};
    background-image: url("chrome/theme/images/theme_toolbar.png");
    background-position: left top;
    background-repeat: repeat-x;
    border-left: 1px solid ${P.steel}; border-right: 1px solid ${P.steel};
  }
  .ch-ntp {
    height: 386px;
    background-size: 134% auto;
  }
  .ch-attr {
    position: absolute; right: 12px; bottom: 10px; height: 24px; display: block;
  }

  /* ── Chrome State Strip: Inactive + Incognito headers ── */
  .state-strip {
    margin-top: 22px; display: grid; grid-template-columns: 1fr 1fr; gap: 28px;
  }
  .mini-bar { border: 1px solid ${P.steel}; overflow: hidden; }
  .ch-frame--inactive {
    background-image:
      url("chrome/theme/images/theme_frame_overlay_inactive.png"),
      url("chrome/theme/images/theme_frame_inactive.png");
  }
  .ch-frame--incog {
    background-image: url("chrome/theme/images/theme_frame_incognito.png");
    background-repeat: repeat-x;
  }
  .ch-tab--incog {
    background-image: url("chrome/theme/images/theme_tab_background_incognito.png");
    color: ${P.soft};
  }
  .ch-tab--incog-active {
    background: ${P.near}; color: ${P.white};
    border-top: 2px solid ${P.cyan};
    border-left: 1px solid ${P.steel}; border-right: 1px solid ${P.steel};
  }
  .incog-pill {
    background: ${P.cyan}; color: ${P.black};
    font-family: var(--rg-font-mono); font-size: 10px; font-weight: 700;
    padding: 2px 7px; letter-spacing: 0.08em; margin-bottom: 8px;
  }
</style>
</head>
<body>
<div class="page">
  <header class="hero">
    <div class="hero-left">
      <img class="hero-icon" src="firefox/theme/icons/icon.svg" alt="Regalia Crown">
      <div>
        <div class="hero-title">REGALIA // BROWSER THEMES</div>
        <div class="hero-sub"><span>///</span> FIREFOX STATIC WEBEXTENSION + USERCHROME HUD &nbsp;&bull;&nbsp; CHROME / BRAVE / EDGE MV3 THEME</div>
      </div>
    </div>
    <div class="hero-meta">
      VOID <b>${P.void.toUpperCase()}</b> &middot; SIGNAL <b>${P.violet.toUpperCase()}</b> &middot; HUD <b>${P.cyan.toUpperCase()}</b><br>
      VERSION ${version} &middot; WCAG AA/AAA VERIFIED
    </div>
  </header>

  <main class="grid">
    <!-- ══ FIREFOX ══ -->
    <section>
      <div class="section-label">
        <div><span class="slashes">///</span>FIREFOX THEME + OPTIONAL USERCHROME HUD</div>
        <div class="tag">regalia-firefox.xpi</div>
      </div>
      <div class="win">
        <div class="ff-frame">
          <div class="ff-tabs">
            <div class="ff-tab ff-tab--active">
              <span><i class="ff-tab-dot"></i> Regalia — New Tab</span>
              <span class="ff-close">&times;</span>
            </div>
            <div class="ff-tab">
              <span><i class="ff-tab-dot ff-tab-dot--v"></i> ReasonedClub55</span>
              <span class="ff-close">&times;</span>
            </div>
          </div>
          <div class="win-ctrls">
            <div class="win-ctrl">_</div>
            <div class="win-ctrl">&#9633;</div>
            <div class="win-ctrl win-ctrl--close">&times;</div>
          </div>
        </div>
        <div class="toolbar">
          <div class="tb-btn">&larr;</div>
          <div class="tb-btn">&rarr;</div>
          <div class="tb-btn tb-btn--hover">&#8635;</div>
          <div class="urlbar">
            <div><span class="urlbar-badge">/// HTTPS</span>github.com/<span class="urlbar-sel">ReasonedClub55/regalia-theme</span></div>
            <div style="color:${P.cyan}">&#9733;</div>
          </div>
          <div class="tb-btn tb-btn--attn">&#8595;</div>
          <div class="tb-btn">&#8801;</div>
        </div>
        <div class="bookmarks">
          <span>[vault]</span><span>[ops]</span><span class="bm-sep"></span><span style="color:${P.cyan}">/// docs</span><span>tokens.json</span>
        </div>
        <div class="ff-body">
          <aside class="ff-sidebar">
            <div class="ff-sb-head">/// BOOKMARKS</div>
            <div class="ff-sb-item ff-sb-item--sel">regalia-theme</div>
            <div class="ff-sb-item">MDN WebExtensions</div>
            <div class="ff-sb-item">Kali Docs</div>
            <div class="ff-sb-item">Starship Prompt</div>
            <div class="ff-sb-item">JetBrains Mono</div>
          </aside>
          <div class="ntp-viewport">
            <div class="ntp-search">Search or enter address <span>_</span></div>
            <div class="ntp-tiles">
              <div class="ntp-tile"><b>GH</b><span>GitHub</span></div>
              <div class="ntp-tile ntp-tile--v"><b>MD</b><span>Docs</span></div>
              <div class="ntp-tile"><b>SH</b><span>Shell</span></div>
              <div class="ntp-tile ntp-tile--v"><b>VS</b><span>Code</span></div>
            </div>
          </div>
          <div class="ff-popup">
            <div class="ff-pop-row ff-pop-row--hi"><span>New Tab</span><span>Ctrl+T</span></div>
            <div class="ff-pop-row"><span>New Private Window</span><span>Ctrl+Shift+P</span></div>
            <div class="ff-pop-sep"></div>
            <div class="ff-pop-row"><span>Bookmarks</span><span>&rsaquo;</span></div>
            <div class="ff-pop-row"><span>Themes &amp; Add-ons</span><span>Ctrl+Shift+A</span></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ══ CHROME ══ -->
    <section>
      <div class="section-label">
        <div><span class="slashes">///</span>CHROME / BRAVE / EDGE MV3 THEME</div>
        <div class="tag">regalia-chrome.zip</div>
      </div>
      <div class="win win--chrome">
        <div class="ch-frame">
          <div class="ff-tabs">
            <div class="ch-tab ch-tab--active">
              <span><i class="ff-tab-dot"></i> New Tab</span>
              <span class="ff-close">&times;</span>
            </div>
            <div class="ch-tab">
              <span><i class="ff-tab-dot ff-tab-dot--v"></i> regalia-theme</span>
              <span class="ff-close">&times;</span>
            </div>
          </div>
          <div class="win-ctrls">
            <div class="win-ctrl">_</div>
            <div class="win-ctrl">&#9633;</div>
            <div class="win-ctrl">&times;</div>
          </div>
        </div>
        <div class="toolbar ch-toolbar">
          <div class="tb-btn">&larr;</div>
          <div class="tb-btn">&rarr;</div>
          <div class="tb-btn">&#8635;</div>
          <div class="urlbar urlbar--rest">
            <div><span class="urlbar-badge">///</span>Search Google or type a URL</div>
            <div style="color:${P.dim}">&#9734;</div>
          </div>
          <div class="tb-btn">&#8942;</div>
        </div>
        <div class="bookmarks">
          <span>[regalia]</span><span>[terminal]</span><span class="bm-sep"></span><span style="color:${P.cyan}">/// preview</span><span>github</span>
        </div>
        <div class="ntp-viewport ch-ntp">
          <div class="ntp-search">Search Google or type a URL <span>&#8981;</span></div>
          <div class="ntp-tiles">
            <div class="ntp-tile"><b>GH</b><span>GitHub</span></div>
            <div class="ntp-tile ntp-tile--v"><b>RG</b><span>Tokens</span></div>
            <div class="ntp-tile"><b>DEV</b><span>Tools</span></div>
            <div class="ntp-tile ntp-tile--v"><b>HUD</b><span>Preview</span></div>
          </div>
          <img class="ch-attr" src="chrome/theme/images/theme_ntp_attribution.png" alt="Regalia">
        </div>
      </div>
    </section>
  </main>

  <!-- ── Chrome Window States: Inactive (Steel Rail) & Incognito (Cyan Stealth Rail) ── -->
  <section class="state-strip">
    <div>
      <div class="section-label">
        <div><span class="slashes">///</span>CHROME INACTIVE WINDOW (STEEL RAIL)</div>
        <div class="tag">theme_frame_inactive.png</div>
      </div>
      <div class="mini-bar">
        <div class="ch-frame ch-frame--inactive">
          <div class="ff-tabs">
            <div class="ch-tab ch-tab--active" style="opacity:0.86"><span>Inactive Window — Active Tab</span></div>
            <div class="ch-tab" style="background-image:url('chrome/theme/images/theme_tab_background_inactive.png');color:${P.dim}"><span>Background Tab</span></div>
          </div>
          <div class="win-ctrls" style="color:${P.dim}"><span>_</span><span>&#9633;</span><span>&times;</span></div>
        </div>
      </div>
    </div>
    <div>
      <div class="section-label">
        <div><span class="slashes">///</span>CHROME INCOGNITO MODE (CYAN STEALTH RAIL)</div>
        <div class="tag">theme_frame_incognito.png</div>
      </div>
      <div class="mini-bar">
        <div class="ch-frame ch-frame--incog">
          <div class="ff-tabs">
            <div class="ch-tab ch-tab--incog-active"><span>Incognito — Stealth Session</span></div>
            <div class="ch-tab ch-tab--incog"><span>Background Tab</span></div>
          </div>
          <div class="incog-pill">INCOGNITO</div>
        </div>
      </div>
    </div>
  </section>
</div>
</body>
</html>
`;
}

// ── Export SVG specs for scripts/render-browser.mjs to rasterize cleanly to PNGs ──
export function browserRasterSpecs(root, tokens, version, banner) {
  const P = palette(tokens);
  const skull = "data:image/png;base64," + readFileSync(join(root, "art/regalia-skull.png")).toString("base64");
  const braille = JSON.parse(readFileSync(join(root, "art/regalia-braille.json"), "utf8"));
  const icon = crownIconSvg(P);
  const ntpSvg = ntpBackgroundSvg(P, skull, braille, version, banner);

  return [
    // Extension icons (transparent PNGs)
    { out: "browser/firefox/theme/icons/icon-48.png",  width: 48,   height: 48,   transparent: true,  svg: icon },
    { out: "browser/firefox/theme/icons/icon-96.png",  width: 96,   height: 96,   transparent: true,  svg: icon },
    { out: "browser/chrome/theme/icons/icon-16.png",   width: 16,   height: 16,   transparent: true,  svg: crownIcon16Svg(P) },
    { out: "browser/chrome/theme/icons/icon-48.png",   width: 48,   height: 48,   transparent: true,  svg: icon },
    { out: "browser/chrome/theme/icons/icon-128.png",  width: 128,  height: 128,  transparent: true,  svg: icon },
    // Chrome frames, overlays, toolbar, background tabs
    { out: "browser/chrome/theme/images/theme_frame.png",                        width: 576,  height: 120,  transparent: false, svg: chromeFrameSvg(P, "active") },
    { out: "browser/chrome/theme/images/theme_frame_inactive.png",               width: 576,  height: 120,  transparent: false, svg: chromeFrameSvg(P, "inactive") },
    { out: "browser/chrome/theme/images/theme_frame_incognito.png",              width: 576,  height: 120,  transparent: false, svg: chromeFrameSvg(P, "incognito") },
    { out: "browser/chrome/theme/images/theme_frame_incognito_inactive.png",     width: 576,  height: 120,  transparent: false, svg: chromeFrameSvg(P, "incognito-inactive") },
    { out: "browser/chrome/theme/images/theme_frame_overlay.png",                width: 320,  height: 64,   transparent: true,  svg: chromeFrameOverlaySvg(P, true) },
    { out: "browser/chrome/theme/images/theme_frame_overlay_inactive.png",       width: 320,  height: 64,   transparent: true,  svg: chromeFrameOverlaySvg(P, false) },
    { out: "browser/chrome/theme/images/theme_toolbar.png",                      width: 576,  height: 120,  transparent: false, svg: chromeToolbarSvg(P) },
    { out: "browser/chrome/theme/images/theme_tab_background.png",               width: 192,  height: 80,   transparent: false, svg: chromeTabBgSvg(P, "active") },
    { out: "browser/chrome/theme/images/theme_tab_background_inactive.png",      width: 192,  height: 80,   transparent: false, svg: chromeTabBgSvg(P, "inactive") },
    { out: "browser/chrome/theme/images/theme_tab_background_incognito.png",     width: 192,  height: 80,   transparent: false, svg: chromeTabBgSvg(P, "incognito") },
    { out: "browser/chrome/theme/images/theme_tab_background_incognito_inactive.png", width: 192, height: 80, transparent: false, svg: chromeTabBgSvg(P, "incognito-inactive") },
    // New Tab Page centerpiece + attribution badge
    { out: "browser/chrome/theme/images/theme_ntp_background.png",               width: 1920, height: 1080, transparent: false, svg: ntpSvg },
    { out: "browser/chrome/theme/images/theme_ntp_attribution.png",              width: 224,  height: 32,   transparent: true,  svg: chromeNtpAttributionSvg(P) },
    // Same crisp NTP backdrop shared with Firefox userContent.css pack
    { out: "browser/firefox/chrome/ntp-background.png",                          width: 1920, height: 1080, transparent: false, svg: ntpSvg },
  ];
}

// ── Build all generated text / JSON / SVG / CSS files (zero dependencies) ───
export function buildBrowser(root, tokens, version, banner) {
  const P = palette(tokens);
  const braille = JSON.parse(readFileSync(join(root, "art/regalia-braille.json"), "utf8"));

  const files = {
    "browser/firefox/theme/manifest.json": JSON.stringify(firefoxManifest(P, version), null, 2) + "\n",
    "browser/firefox/theme/icons/icon.svg": crownIconSvg(P),
    "browser/firefox/theme/images/header-grid.svg": firefoxHeaderGridSvg(P, banner),
    "browser/firefox/theme/images/header-left.svg": firefoxHeaderLeftSvg(P, banner),
    "browser/firefox/theme/images/header-right.svg": firefoxHeaderRightSvg(P, braille, banner),
    "browser/firefox/chrome/userChrome.css": firefoxUserChromeCss(P, banner),
    "browser/firefox/chrome/userContent.css": firefoxUserContentCss(P, banner),
    "browser/chrome/theme/manifest.json": JSON.stringify(chromeManifest(P, version), null, 2) + "\n",
    "browser/preview.html": previewHtml(P, version, banner),
  };

  let count = 0;
  for (const [rel, body] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, body);
    count++;
  }
  return { count, palette: P };
}
