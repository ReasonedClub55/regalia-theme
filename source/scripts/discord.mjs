// Discord: the constants block inside the three senders (bash, Python, PowerShell) and the avatar SVGs.
// The senders themselves are hand-written; only the block between the ">>> regalia constants" markers is generated.
// PNG avatars (what Discord shows) are rendered from the SVGs by source/scripts/render-discord.mjs.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const LEVELS = ["start", "info", "ok", "warn", "fail"];
export const TAGS = { start: "[ >> ]", info: "[INFO]", ok: "[ OK ]", warn: "[WARN]", fail: "[FAIL]" };
export const ACCENTS = ["violet", "cyan", "cerulean", "green", "yellow", "orange", "red"];
export const AVATAR_BASE = "https://raw.githubusercontent.com/ReasonedClub55/regalia-theme/main/apps/discord/avatars";

// 12 x 12 pixel glyphs: # = the avatar's color, + = white
export const MACHINE_GLYPHS = {
  desktop: ["............", ".##########.", ".#........#.", ".#.++++++.#.", ".#.+......#.", ".#.++++...#.", ".#........#.", ".##########.", ".....##.....", ".....##.....", "...######...", "............"],
  laptop: ["............", "..########..", "..#......#..", "..#.++++.#..", "..#.+....#..", "..#.++...#..", "..#......#..", "..########..", ".##########.", "############", "............", "............"],
  server: ["............", ".##########.", ".#++....#.#.", ".##########.", ".#++....#.#.", ".##########.", ".#++....#.#.", ".##########.", "............", ".....##.....", "...######...", "............"],
  pi: ["............", ".#.#.#.#.#..", ".##########.", ".#........#.", ".#.++..++.#.", ".#.++..++.#.", ".#........#.", ".#.###....#.", ".##########.", "..#.#.#.#.#.", "............", "............"],
  vm: ["............", "...########.", "...#++++++#.", "...#......#.", ".########.#.", ".#++++++#.#.", ".#......###.", ".#......#...", ".#......#...", ".########...", "............", "............"],
  cloud: ["............", "............", "....####....", "...#....#...", ".###....###.", "#..........#", "#..+.++.+..#", "#..........#", ".##########.", "............", "............", "............"],
};
export const SCRIPT_GLYPHS = {
  backup: [".....++.....", ".....++.....", ".....++.....", "...++++++...", "....++++....", ".....++.....", "............", ".#........#.", ".#........#.", ".##########.", "............", "............"],
  scan: ["............", "..#####.....", ".#.....#....", "#..+++..#...", "#..+....#...", "#.......#...", ".#.....#....", "..######....", ".......###..", "........###.", ".........##.", "............"],
  monitor: ["............", ".........##.", ".........##.", "......##.##.", "......##.##.", "...##.##.##.", "...##.##.##.", "##.##.##.##.", "##.##.##.##.", "............", "++++++++++++", "............"],
  update: ["............", "....####....", "..##....#+..", ".#......+++.", ".#.......+..", "#...........", "...........#", "..+.......#.", ".+++......#.", "..+#....##..", "....####....", "............"],
  deploy: [".....##.....", "....####....", "....#++#....", "....#++#....", "....####....", "...######...", "...######...", "..##.##.##..", "..#..##..#..", ".....++.....", "....+..+....", "............"],
  alert: [".....##.....", ".....##.....", "....####....", "....#++#....", "...##++##...", "...##++##...", "..###++###..", "..########..", ".####++####.", ".##########.", "............", "............"],
  cron: ["...######...", "..#......#..", ".#...++...#.", "#....++....#", "#....++....#", "#....+++++.#", "#..........#", "#..........#", ".#........#.", "..#......#..", "...######...", "............"],
  security: ["............", ".##########.", ".#........#.", ".#...++...#.", ".#..+..+..#.", ".#..++++..#.", ".#..++++..#.", "..#......#..", "...#....#...", "....#..#....", ".....##.....", "............"],
  network: ["............", ".##......##.", ".##......##.", "...#....#...", "....#..#....", ".....++.....", ".....++.....", "....#..#....", "...#....#...", ".##......##.", ".##......##.", "............"],
};
// the generic script avatar: Regalia's pixel skull (the same shape as logo/icons/favicon.svg)
const SKULL = (c, w) => `<g transform="translate(50 50) scale(2.4375)"><path fill="${c}" d="M13 16l9 5 10-10 10 10 9-5v21l-8 8v8H21v-8l-8-8Z"/><path fill="#000000" fill-opacity=".75" d="M18 28h11v8h-8l-3-3Zm17 0h11v5l-3 3h-8Zm-5 10h4v5h-4Zm-3 9h3v6h-3Zm7 0h3v6h-3Z"/><path fill="${w}" d="M35 20h7v3h-7Z"/></g>`;
export const SCRIPT_KINDS = [...Object.keys(SCRIPT_GLYPHS), "script"];
export const MACHINE_KINDS = Object.keys(MACHINE_GLYPHS);

export function accents(t) {
  const b = t.color.brand;
  return { violet: b.violet, cyan: b.cyan, cerulean: b.cerulean, green: b.green, yellow: b.yellow, orange: b.orange, red: b.red };
}
// each kind of script gets its own color, so a glance at the avatar says what kind of job it is
export const SCRIPT_COLORS = { backup: "green", scan: "cyan", monitor: "cerulean", update: "yellow", deploy: "orange", alert: "red", cron: "cyan", security: "violet", network: "cerulean", script: "violet" };
export function levelColors(t) {
  const b = t.color.brand;
  return { start: b.violet, info: b.cyan, ok: b.green, warn: b.yellow, fail: b.red };
}
export const toInt = (hex) => parseInt(hex.slice(1), 16);

// a 256 px avatar: Discord crops it to a circle, so everything sits inside the inscribed circle
export function avatarSvg(t, glyph, color) {
  const s = t.color.surface, w = t.color.ink.white;
  const cell = 13, o = 50; // 156 px of glyph: its corners stay inside the circle Discord crops to
  const px = glyph === "skull" ? SKULL(color, w) : glyph.flatMap((row, y) => [...row].map((ch, x) =>
    ch === "." ? "" : `<rect x="${o + x * cell}" y="${o + y * cell}" width="${cell}" height="${cell}" fill="${ch === "#" ? color : w}"/>`)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<rect width="256" height="256" fill="${s.void}"/>
<circle cx="128" cy="128" r="116" fill="${s.near}" stroke="${s.steel}" stroke-width="4"/>
<path d="M40 128A88 88 0 0 1 128 40" fill="none" stroke="${color}" stroke-width="6"/>
<path d="M216 128A88 88 0 0 1 128 216" fill="none" stroke="${s.steel}" stroke-width="6"/>
${px}
</svg>
`;
}

function constants(t, lang) {
  const lc = levelColors(t);
  const ints = Object.fromEntries(LEVELS.map((l) => [l, toInt(lc[l])]));
  const head = "regalia constants (GENERATED by source/scripts/build.mjs from source/colors.json: edit those, then npm run build)";
  if (lang === "sh") return [
    `# >>> ${head} >>>`,
    `declare -A RG_COLOR=(${LEVELS.map((l) => `[${l}]=${ints[l]}`).join(" ")})`,
    `declare -A RG_TAG=(${LEVELS.map((l) => `[${l}]='${TAGS[l]}'`).join(" ")})`,
    `RG_KINDS="${SCRIPT_KINDS.join(" ")}"`,
    `RG_MACHINES="${MACHINE_KINDS.join(" ")}"`,
    `RG_ACCENTS="${ACCENTS.join(" ")}"`,
    `RG_AVATARS="${AVATAR_BASE}"`,
    `# <<< regalia constants <<<`];
  if (lang === "py") return [
    `# >>> ${head} >>>`,
    `COLORS = {${LEVELS.map((l) => `"${l}": ${ints[l]}`).join(", ")}}`,
    `TAGS = {${LEVELS.map((l) => `"${l}": "${TAGS[l]}"`).join(", ")}}`,
    `KINDS = [${SCRIPT_KINDS.map((k) => `"${k}"`).join(", ")}]`,
    `MACHINES = [${MACHINE_KINDS.map((k) => `"${k}"`).join(", ")}]`,
    `ACCENTS = [${ACCENTS.map((k) => `"${k}"`).join(", ")}]`,
    `AVATARS = "${AVATAR_BASE}"`,
    `# <<< regalia constants <<<`];
  return [
    `# >>> ${head} >>>`,
    `$script:RgColors = @{ ${LEVELS.map((l) => `${l} = ${ints[l]}`).join("; ")} }`,
    `$script:RgTags = @{ ${LEVELS.map((l) => `${l} = '${TAGS[l]}'`).join("; ")} }`,
    `$script:RgKinds = @(${SCRIPT_KINDS.map((k) => `'${k}'`).join(", ")})`,
    `$script:RgMachines = @(${MACHINE_KINDS.map((k) => `'${k}'`).join(", ")})`,
    `$script:RgAccents = @(${ACCENTS.map((k) => `'${k}'`).join(", ")})`,
    `$script:RgAvatars = '${AVATAR_BASE}'`,
    `# <<< regalia constants <<<`];
}
export function withConstants(src, t, lang) {
  const re = /# >>> regalia constants[^\n]*\n[\s\S]*?# <<< regalia constants <<</;
  if (!re.test(src)) throw new Error("no regalia constants block");
  return src.replace(re, constants(t, lang).join("\n"));
}

export function avatarFiles(t) {
  const a = accents(t);
  const files = {};
  for (const [kind, g] of Object.entries(MACHINE_GLYPHS)) for (const c of ACCENTS) files[`machine-${kind}-${c}.svg`] = avatarSvg(t, g, a[c]);
  for (const kind of SCRIPT_KINDS) files[`script-${kind}.svg`] = avatarSvg(t, kind === "script" ? "skull" : SCRIPT_GLYPHS[kind], a[SCRIPT_COLORS[kind]]);
  return files;
}

export function buildDiscord(root, t) {
  const dir = join(root, "apps/discord");
  for (const [file, lang] of [["regalia-discord.sh", "sh"], ["regalia_discord.py", "py"], ["RegaliaDiscord.psm1", "ps"]]) {
    const p = join(dir, file);
    writeFileSync(p, withConstants(readFileSync(p, "utf8"), t, lang));
  }
  mkdirSync(join(dir, "avatars/src"), { recursive: true });
  const files = avatarFiles(t);
  for (const [f, svg] of Object.entries(files)) writeFileSync(join(dir, "avatars/src", f), svg);
  return { count: Object.keys(files).length + 3 };
}
