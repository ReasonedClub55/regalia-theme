// GitHub: a profile README kit (github/profile/, copied into the ReasonedClub55/ReasonedClub55 repo)
// and a personal GitHub restyle for Stylus (github/userstyle/). Both from the Regalia tokens.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (fg, bg, a) => toHex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));
const alpha = (hex, a) => `rgba(${rgb(hex).join(", ")}, ${a})`;

// the profile's two looks: Regalia dark, and Paper (the light, ink-on-white mode) for GitHub's light theme
export function profilePalette(t) {
  const b = t.color.brand, s = t.color.surface, i = t.color.ink, p = t.paper;
  const deepBlue = mix(b.cerulean, "#000000", 0.6); // cerulean deepened to read on white
  const brand = { voidHex: s.void.slice(1).toUpperCase(), accentHex: b.violet.slice(1).toUpperCase() };
  return {
    dark: {
      bg: s.void, panel: s.near, border: s.steel, grid: s.panel,
      fg: i.normal, strong: i.white, muted: i.muted, dim: i.dim, faint: i.faint,
      accent: b.violet, signal: b.cyan,
      cycle: [b.violet, b.cyan, b.cerulean, b.yellow, b.orange, b.red], // stat tiles take the first four; no green
      cool: [b.violet, b.cyan, b.cerulean, b.yellow], // stack chips and project squares: violet, the blues and yellow
      ...brand,
    },
    light: {
      bg: p.bg, panel: p["bg-panel"], border: p.border, grid: p["bg-grid"],
      fg: p.fg, strong: p["fg-strong"], muted: p["fg-muted"], dim: p["fg-dim"], faint: p["fg-faint"],
      accent: p.accent, signal: p.link,
      cycle: [p.accent, p.link, deepBlue, p.warning, p.failure, p.danger],
      cool: [p.accent, p.link, deepBlue, p.warning],
      ...brand,
    },
  };
}

// GitHub's own color variables (Primer). Every name here was checked against @primer/primitives 11.10.1.
export function userstyleVars(t) {
  const b = t.color.brand, s = t.color.surface, i = t.color.ink, x = t.syntax;
  return {
    "bgColor-default": s.void,
    "bgColor-muted": s.near,
    "bgColor-inset": s.grid,
    "bgColor-emphasis": s.steel,
    "bgColor-neutral-muted": alpha(s.steel, 0.6),
    "bgColor-accent-emphasis": b["violet-deep"],
    "bgColor-accent-muted": alpha(b.violet, 0.15),
    "bgColor-success-emphasis": mix(b.green, s.void, 0.45),
    "bgColor-done-emphasis": b["violet-deep"],
    "bgColor-attention-muted": alpha(b.yellow, 0.12),
    "fgColor-default": i.normal,
    "fgColor-muted": i.soft,
    "fgColor-accent": b.cyan,
    "fgColor-link": b.cyan,
    "fgColor-onEmphasis": i.white,
    "fgColor-success": b.green,
    "fgColor-danger": b.red,
    "fgColor-severe": b.orange,
    "fgColor-attention": b.yellow,
    "fgColor-done": b["violet-bright"],
    "borderColor-default": s.steel,
    "borderColor-muted": s.rim,
    "borderColor-emphasis": i.dim,
    "borderColor-accent-emphasis": b.violet,
    "button-primary-bgColor-rest": b.violet,
    "button-primary-bgColor-hover": b["violet-bright"],
    "button-primary-bgColor-active": b["violet-deep"],
    "button-primary-borderColor-rest": b.violet,
    "button-primary-borderColor-hover": b["violet-bright"],
    "button-primary-fgColor-rest": i.black,
    "button-default-bgColor-rest": s.panel,
    "button-default-bgColor-hover": s.raised,
    "button-default-borderColor-rest": s.steel,
    "control-bgColor-rest": s.near,
    "control-borderColor-rest": s.steel,
    "overlay-bgColor": s.near,
    "header-bgColor": s.grid,
    "header-fgColor-default": i.normal,
    "header-fgColor-logo": b.violet,
    "focus-outlineColor": b.cyan,
    "underlineNav-borderColor-active": b.violet,
    "selection-bgColor": alpha(b.violet, 0.35),
    "contribution-default-bgColor-0": s.panel,
    "contribution-default-bgColor-1": mix(b.violet, s.void, 0.3),
    "contribution-default-bgColor-2": mix(b.violet, s.void, 0.5),
    "contribution-default-bgColor-3": mix(b.violet, s.void, 0.75),
    "contribution-default-bgColor-4": b.violet,
    "contribution-default-borderColor-0": "rgba(0, 0, 0, 0)",
    "contribution-default-borderColor-1": "rgba(0, 0, 0, 0)",
    "color-prettylights-syntax-comment": x.comment,
    "color-prettylights-syntax-constant": x.value,
    "color-prettylights-syntax-entity": x.function,
    "color-prettylights-syntax-entity-tag": x.tag,
    "color-prettylights-syntax-keyword": x.keyword,
    "color-prettylights-syntax-string": x.string,
    "color-prettylights-syntax-variable": x.property,
    "color-prettylights-syntax-storage-modifier-import": x.normal,
    "color-prettylights-syntax-markup-heading": b.violet,
  };
}

function userstyle(t, version, banner) {
  const vars = userstyleVars(t);
  const body = Object.entries(vars).map(([k, v]) => `    --${k}: ${v} !important;`).join("\n");
  return `/* ==UserStyle==
@name         Regalia for GitHub
@namespace    github.com/ReasonedClub55/regalia-theme
@version      ${version}
@description  GitHub in Regalia colors: plum-black pages, violet buttons and contribution graph, cyan links. Only you see it.
@license      MIT
@preprocessor default
==/UserStyle== */
/* ${banner} */
@-moz-document domain("github.com") {
  /* GitHub keeps its colors in variables on <html>; these win over every GitHub theme, light or dark */
  html[data-color-mode] {
${body}
    color-scheme: dark;
  }
  ::selection { background-color: ${alpha(t.color.brand.violet, 0.35)}; }
}
`;
}

export async function buildGitHub(root, t, version, banner) {
  const dir = join(root, "github/profile");
  const kit = join(dir, "regalia");
  mkdirSync(join(kit, "fonts"), { recursive: true });
  const palette = profilePalette(t);
  writeFileSync(join(kit, "palette.json"), JSON.stringify({ $comment: banner, ...palette }, null, 2) + "\n");
  for (const f of ["rajdhani-700.woff2", "jetbrains-mono-700.woff2", "jetbrains-mono-500.woff2", "OFL-Rajdhani.txt", "OFL-JetBrainsMono.txt"]) {
    copyFileSync(join(root, "fonts", f), join(kit, "fonts", f));
  }
  copyFileSync(join(root, "art/regalia-skull.png"), join(kit, "skull.png"));
  const { renderAll } = await import(pathToFileURL(join(kit, "render.mjs")).href);
  const profile = JSON.parse(readFileSync(join(dir, "profile.json"), "utf8"));
  // this repo never holds real numbers: the stats card here is the "waiting for the first run" one
  const files = renderAll(profile, palette, null);
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  mkdirSync(join(root, "github/userstyle"), { recursive: true });
  writeFileSync(join(root, "github/userstyle/regalia-github.user.css"), userstyle(t, version, banner));
  return { count: Object.keys(files).length + 7 };
}
