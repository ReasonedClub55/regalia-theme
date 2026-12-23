// Checks for the Obsidian theme (apps/obsidian/). Run: node source/tests/obsidian.test.mjs   (or: npm run test:obsidian)
import { readFileSync, readdirSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const read = (f) => readFileSync(f, "utf8");
const list = (s) => [...new Set(s)].join(", ");

const dir = "apps/obsidian/Regalia/";
const css = read(dir + "theme.css"), source = read("source/css/obsidian.css");
const rules = css.replace(/url\("data:[^"]*"\)/g, "url()").replace(/\/\*[\s\S]*?\*\//g, "");

// ── the folder people copy ──────────────────────────────────────────────────
const manifest = JSON.parse(read(dir + "manifest.json"));
ok("folder: only the theme, its manifest and the two licenses", readdirSync(dir).sort().join() === "LICENSE,OFL-Rajdhani.txt,manifest.json,theme.css", readdirSync(dir).join());
ok("manifest: the name matches the folder, or Obsidian will not find it", manifest.name === "Regalia");
ok("manifest: same version as package.json", manifest.version === JSON.parse(read("package.json")).version);
ok("license: credits the theme it started from", read(dir + "LICENSE").includes("Copyright (c) 2026 alex-yelisieiev"));

// ── the stylesheet ──────────────────────────────────────────────────────────
let depth = 0, lowest = 0;
for (const c of rules) { if (c === "{") depth++; else if (c === "}") lowest = Math.min(lowest, --depth); }
ok("css: every { has its }", depth === 0 && lowest === 0, `(ends at depth ${depth})`);
const remote = [...css.matchAll(/@import|url\((?!"data:)[^)]*\)|https?:\/\/[^\s"')]+/g)].map((m) => m[0])
  .filter((u) => !["http://www.w3.org/2000/svg", "https://github.com/ReasonedClub55/regalia-theme"].includes(u));
ok("css: loads nothing from the network", remote.length === 0, list(remote));
const defined = new Set([...rules.matchAll(/(--rg-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const missing = [...rules.matchAll(/var\((--rg-[a-z0-9-]+)/g)].map((m) => m[1]).filter((v) => !defined.has(v));
ok("css: every --rg- variable it uses is defined", missing.length === 0, list(missing));
ok("css: no {color} left unfilled", !/\{[a-z]+(\.[a-z-]+)+\}/.test(css));
for (const w of [400, 500, 600, 700])
  ok(`font: Rajdhani ${w} is the one in web/fonts`, css.includes(readFileSync(`web/fonts/rajdhani-${w}.woff2`).toString("base64")));

// White on screen, so they vanish on white paper unless the print-light rules make them dark.
const light = [...rules.matchAll(/@media print \{\s*:root:has\(\.print-light\) \{[\s\S]*?\n\}/g)].map((m) => m[0]).join("\n");
for (const what of [".markdown-rendered strong", ".markdown-rendered blockquote", ".metadata-properties-heading .metadata-properties-title"])
  ok(`print-light: sets the color of ${what}`, light.includes(what));

// Colors belong in source/colors.json. These are the exceptions: neutral greys, and pale tints for printing on white.
const EXTRA = "#444444 #333333 #121212 #002b2e #fffef0 #e8fbff #ffe8d6 #ffe8ed #fffde6 #fff3eb #ffeef1 #c9a3e6".split(" ");
const stray = [...source.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase()).filter((c) => !EXTRA.includes(c));
ok("source: colors come from source/colors.json", stray.length === 0, list(stray));

// ── the settings ────────────────────────────────────────────────────────────
const appearance = JSON.parse(read("apps/obsidian/settings/appearance.json"));
ok("appearance.json: picks this theme", appearance.cssTheme === manifest.name);
ok("appearance.json: the accent is Regalia violet", appearance.accentColor === JSON.parse(read("source/colors.json")).color.brand.violet.$value);
const hotkeys = JSON.parse(read("apps/obsidian/settings/hotkeys.json"));
const plugin = Object.keys(hotkeys).filter((id) => !/^(editor:[a-z-]+|daily-notes|insert-template)$/.test(id));
ok("hotkeys.json: only commands that come with Obsidian", plugin.length === 0, list(plugin));
const keys = Object.values(hotkeys).flat().map((k) => [...k.modifiers].sort().concat(k.key).join("+"));
ok("hotkeys.json: no shortcut is used twice", new Set(keys).size === keys.length, list(keys));

console.log(`obsidian: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
