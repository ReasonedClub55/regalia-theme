// Checks for apps/browser/* (Firefox static theme + optional userChrome HUD + Chrome MV3 theme).
// Run: node source/tests/browser.test.mjs
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => {
  if (cond) pass++;
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
};
const read = (p) => readFileSync(p, "utf8");
const tokens = JSON.parse(read("web/tokens.json"));

// ── WCAG 2.1 contrast ratio helper ──────────────────────────────────────────
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toRgb = (v) => (Array.isArray(v) ? v.slice(0, 3) : hexToRgb(v));
const lin = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (fg, bg) => {
  const [a, b] = [lum(toRgb(fg)), lum(toRgb(bg))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

// PNG header parser (signature + IHDR width/height)
function pngInfo(path) {
  if (!existsSync(path)) return null;
  const buf = readFileSync(path);
  const sig = buf.subarray(0, 8).toString("hex");
  if (sig !== "89504e470d0a1a0a" || buf.subarray(12, 16).toString("ascii") !== "IHDR") return null;
  return { size: buf.length, w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colorType: buf[25] };
}

function zipEntries(path) {
  if (!existsSync(path)) return null;
  const out = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" });
  return new Set(out.trim().split("\n").filter(Boolean));
}

// ── 1. Firefox WebExtension static theme ────────────────────────────────────
const ffManifest = JSON.parse(read("apps/browser/firefox/theme/manifest.json"));
ok("firefox: manifest_version 2 with gecko id", ffManifest.manifest_version === 2 && /@/.test(ffManifest.browser_specific_settings?.gecko?.id || ""));
ok("firefox: declares dark chrome and content color schemes", ffManifest.theme?.properties?.color_scheme === "dark" && ffManifest.theme?.properties?.content_color_scheme === "dark");
ok("firefox: restricts header images to top_toolbars", ffManifest.theme?.properties?.backgrounds_area === "top_toolbars");

const MDN_FF_COLOR_KEYS = new Set([
  "bookmark_text", "button_background_active", "button_background_hover",
  "frame", "frame_inactive", "icons", "icons_attention",
  "ntp_background", "ntp_card_background", "ntp_text",
  "popup", "popup_border", "popup_highlight", "popup_highlight_text", "popup_text",
  "sidebar", "sidebar_border", "sidebar_highlight", "sidebar_highlight_text", "sidebar_text",
  "tab_background_separator", "tab_background_text", "tab_line", "tab_loading", "tab_selected", "tab_text",
  "toolbar", "toolbar_bottom_separator", "toolbar_field", "toolbar_field_border",
  "toolbar_field_border_focus", "toolbar_field_focus", "toolbar_field_highlight",
  "toolbar_field_highlight_text", "toolbar_field_separator", "toolbar_field_text",
  "toolbar_field_text_focus", "toolbar_text", "toolbar_top_separator", "toolbar_vertical_separator",
]);
const ffColors = ffManifest.theme?.colors || {};
const badFfKeys = Object.keys(ffColors).filter((k) => !MDN_FF_COLOR_KEYS.has(k));
ok("firefox: every color key is valid per MDN spec", badFfKeys.length === 0, badFfKeys.join(", "));
ok("firefox: token-aligned core roles", ffColors.frame === tokens.color.surface.grid
  && ffColors.toolbar === tokens.color.surface.near
  && ffColors.tab_line === tokens.color.brand.violet
  && ffColors.tab_loading === tokens.color.brand.cyan
  && ffColors.toolbar_field_border_focus === tokens.color.brand.cyan
  && ffColors.toolbar_field_highlight === tokens.terminal.selection
  && ffColors.ntp_background === tokens.color.surface.void);

// Firefox additional_backgrounds alignment/tiling parity + SVG integrity
const ffBgs = ffManifest.theme?.images?.additional_backgrounds || [];
ok("firefox: 3 layered SVG header backgrounds with matching alignment & tiling",
  ffBgs.length === 3
  && ffManifest.theme.properties.additional_backgrounds_alignment.length === 3
  && ffManifest.theme.properties.additional_backgrounds_tiling.length === 3);

for (const rel of ffBgs) {
  const full = `apps/browser/firefox/theme/${rel}`;
  const svg = existsSync(full) ? read(full) : "";
  ok(`firefox: ${rel} exists and is well-formed SVG`, svg.startsWith("<svg ") && svg.includes("</svg>") && /height="200"/.test(svg));
}
for (const [sz, rel] of Object.entries(ffManifest.icons || {})) {
  const info = pngInfo(`apps/browser/firefox/theme/${rel}`);
  ok(`firefox: icon ${sz}px PNG valid`, info && info.w === Number(sz) && info.h === Number(sz));
}
ok("firefox: SVG crown icon exists", read("apps/browser/firefox/theme/icons/icon.svg").includes("viewBox=\"0 0 256 256\""));

// Firefox WCAG AA contrast checks (>= 4.5:1)
const ffPairs = [
  ["tab_text / tab_selected", ffColors.tab_text, ffColors.tab_selected],
  ["tab_background_text / frame", ffColors.tab_background_text, ffColors.frame],
  ["tab_background_text / frame_inactive", ffColors.tab_background_text, ffColors.frame_inactive],
  ["toolbar_text / toolbar", ffColors.toolbar_text, ffColors.toolbar],
  ["bookmark_text / toolbar", ffColors.bookmark_text, ffColors.toolbar],
  ["icons / toolbar", ffColors.icons, ffColors.toolbar],
  ["icons_attention / toolbar", ffColors.icons_attention, ffColors.toolbar],
  ["toolbar_field_text / toolbar_field", ffColors.toolbar_field_text, ffColors.toolbar_field],
  ["toolbar_field_text_focus / toolbar_field_focus", ffColors.toolbar_field_text_focus, ffColors.toolbar_field_focus],
  ["toolbar_field_highlight_text / toolbar_field_highlight", ffColors.toolbar_field_highlight_text, ffColors.toolbar_field_highlight],
  ["popup_text / popup", ffColors.popup_text, ffColors.popup],
  ["popup_highlight_text / popup_highlight", ffColors.popup_highlight_text, ffColors.popup_highlight],
  ["sidebar_text / sidebar", ffColors.sidebar_text, ffColors.sidebar],
  ["sidebar_highlight_text / sidebar_highlight", ffColors.sidebar_highlight_text, ffColors.sidebar_highlight],
  ["ntp_text / ntp_background", ffColors.ntp_text, ffColors.ntp_background],
  ["ntp_text / ntp_card_background", ffColors.ntp_text, ffColors.ntp_card_background],
];
for (const [label, fg, bg] of ffPairs) {
  const r = contrast(fg, bg);
  ok(`firefox contrast AA: ${label} (${r.toFixed(2)}:1)`, r >= 4.5);
}

// ── 2. Chrome MV3 theme (verified against Chromium browser_theme_pack.cc) ────
const chManifest = JSON.parse(read("apps/browser/chrome/theme/manifest.json"));
ok("chrome: manifest_version 3 with zero permissions", chManifest.manifest_version === 3 && !chManifest.permissions && !chManifest.host_permissions);

const CHROME_COLOR_KEYS = new Set([
  "background_tab", "background_tab_inactive", "background_tab_incognito", "background_tab_incognito_inactive",
  "bookmark_text", "button_background", "frame", "frame_inactive", "frame_incognito", "frame_incognito_inactive",
  "ntp_background", "ntp_header", "ntp_link", "ntp_text", "omnibox_background", "omnibox_text",
  "tab_background_text", "tab_background_text_inactive", "tab_background_text_incognito", "tab_background_text_incognito_inactive",
  "tab_text", "toolbar", "toolbar_button_icon", "toolbar_text",
]);
const CHROME_IMAGE_KEYS = new Set([
  "theme_frame", "theme_frame_inactive", "theme_frame_incognito", "theme_frame_incognito_inactive",
  "theme_toolbar", "theme_tab_background", "theme_tab_background_inactive", "theme_tab_background_incognito",
  "theme_tab_background_incognito_inactive", "theme_ntp_background", "theme_frame_overlay",
  "theme_frame_overlay_inactive", "theme_button_background", "theme_ntp_attribution", "theme_window_control_background",
]);
const CHROME_TINT_KEYS = new Set(["background_tab", "buttons", "frame", "frame_inactive", "frame_incognito", "frame_incognito_inactive"]);
const CHROME_PROP_KEYS = new Set(["ntp_background_alignment", "ntp_background_repeat", "ntp_logo_alternate"]);

const chColors = chManifest.theme?.colors || {};
const chImages = chManifest.theme?.images || {};
const chTints = chManifest.theme?.tints || {};
const chProps = chManifest.theme?.properties || {};

ok("chrome: all color keys are in Chromium kOverwritableColorTable", Object.keys(chColors).every((k) => CHROME_COLOR_KEYS.has(k)), Object.keys(chColors).filter((k) => !CHROME_COLOR_KEYS.has(k)).join(", "));
ok("chrome: all color values are 3 integer RGB channels 0..255", Object.values(chColors).every((v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)));
ok("chrome: all image keys are in Chromium kPersistingImages", Object.keys(chImages).every((k) => CHROME_IMAGE_KEYS.has(k)));
ok("chrome: all tint keys are in Chromium kTintTable", Object.keys(chTints).every((k) => CHROME_TINT_KEYS.has(k)));
ok("chrome: all display property keys are in Chromium kDisplayProperties", Object.keys(chProps).every((k) => CHROME_PROP_KEYS.has(k)));
ok("chrome: NTP centered, no-repeat, alternate white logo", chProps.ntp_background_alignment === "center" && chProps.ntp_background_repeat === "no-repeat" && chProps.ntp_logo_alternate === 1);

const expectedChromeDims = {
  theme_frame: [576, 120],
  theme_frame_inactive: [576, 120],
  theme_frame_incognito: [576, 120],
  theme_frame_incognito_inactive: [576, 120],
  theme_frame_overlay: [320, 64],
  theme_frame_overlay_inactive: [320, 64],
  theme_toolbar: [576, 120],
  theme_tab_background: [192, 80],
  theme_tab_background_inactive: [192, 80],
  theme_tab_background_incognito: [192, 80],
  theme_tab_background_incognito_inactive: [192, 80],
  theme_ntp_background: [1920, 1080],
  theme_ntp_attribution: [224, 32],
};
for (const [slot, rel] of Object.entries(chImages)) {
  const info = pngInfo(`apps/browser/chrome/theme/${rel}`);
  const [ew, eh] = expectedChromeDims[slot];
  ok(`chrome: ${slot} is valid ${ew}x${eh} PNG`, info && info.w === ew && info.h === eh, info ? `${info.w}x${info.h}` : "missing/invalid");
}
for (const [sz, rel] of Object.entries(chManifest.icons || {})) {
  const info = pngInfo(`apps/browser/chrome/theme/${rel}`);
  ok(`chrome: icon ${sz}px PNG valid`, info && info.w === Number(sz) && info.h === Number(sz));
}

// Chrome WCAG AA contrast checks (>= 4.5:1)
const chPairs = [
  ["tab_text / toolbar", chColors.tab_text, chColors.toolbar],
  ["toolbar_text / toolbar", chColors.toolbar_text, chColors.toolbar],
  ["toolbar_button_icon / toolbar", chColors.toolbar_button_icon, chColors.toolbar],
  ["bookmark_text / toolbar", chColors.bookmark_text, chColors.toolbar],
  ["tab_background_text / frame", chColors.tab_background_text, chColors.frame],
  ["tab_background_text / background_tab", chColors.tab_background_text, chColors.background_tab],
  ["tab_background_text_inactive / frame_inactive", chColors.tab_background_text_inactive, chColors.frame_inactive],
  ["tab_background_text_incognito / frame_incognito", chColors.tab_background_text_incognito, chColors.frame_incognito],
  ["omnibox_text / omnibox_background", chColors.omnibox_text, chColors.omnibox_background],
  ["ntp_text / ntp_background", chColors.ntp_text, chColors.ntp_background],
  ["ntp_link / ntp_background", chColors.ntp_link, chColors.ntp_background],
];
for (const [label, fg, bg] of chPairs) {
  const r = contrast(fg, bg);
  ok(`chrome contrast AA: ${label} (${r.toFixed(2)}:1)`, r >= 4.5);
}

// ── 3. Packaged archives (.xpi and .zip) ────────────────────────────────────
const xpi = zipEntries("apps/browser/firefox/regalia-firefox.xpi");
ok("firefox xpi: exists with manifest + all referenced assets",
  xpi && xpi.has("manifest.json")
  && ffBgs.every((f) => xpi.has(f))
  && Object.values(ffManifest.icons).every((f) => xpi.has(f)));

const chZip = zipEntries("apps/browser/chrome/regalia-chrome.zip");
ok("chrome zip: exists with manifest + all referenced PNGs and icons",
  chZip && chZip.has("manifest.json")
  && Object.values(chImages).every((f) => chZip.has(f))
  && Object.values(chManifest.icons).every((f) => chZip.has(f)));

// ── 4. Optional Firefox userChrome / userContent HUD pack + installer ───────
for (const cssFile of ["apps/browser/firefox/chrome/userChrome.css", "apps/browser/firefox/chrome/userContent.css"]) {
  const css = read(cssFile);
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  ok(`${cssFile}: balanced braces (${opens}/${closes}) and uses Regalia tokens`, opens > 5 && opens === closes && css.includes("#c800ff") && css.includes("#00f0ff") && css.includes("#120c14"));
}
const ffNtp = pngInfo("apps/browser/firefox/chrome/ntp-background.png");
ok("new tab: Firefox and Chrome use the same picture", readFileSync("apps/browser/firefox/chrome/ntp-background.png").equals(readFileSync("apps/browser/chrome/theme/images/theme_ntp_background.png")));
const chromeCss = read("apps/browser/firefox/chrome/userChrome.css");
ok("firefox chrome pack: styles the address bar under its old (#) and new (.) names", ["background", "input"].every((n) => chromeCss.includes(`#urlbar-${n},`) && chromeCss.includes(`.urlbar-${n},`)));
ok("firefox chrome pack: ntp-background.png is 1920x1080 PNG", ffNtp && ffNtp.w === 1920 && ffNtp.h === 1080);

try {
  execFileSync("bash", ["-n", "apps/browser/firefox/install-chrome-css.sh"]);
  ok("firefox installer: bash syntax valid", true);
} catch (e) {
  ok("firefox installer: bash syntax valid", false, String(e));
}
for (const root of [".config/mozilla/firefox", ".mozilla/firefox"]) {   // new profiles since Firefox 147, and older ones
  const home = mkdtempSync(join(tmpdir(), "rg-ff-")), prof = join(home, root, "abc.default-release");
  mkdirSync(prof, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: "" };
  const run = (...args) => spawnSync("bash", ["apps/browser/firefox/install-chrome-css.sh", ...args], { env }).status;
  ok(`firefox installer: finds and cleans a profile in ~/${root}`, run() === 0 && existsSync(join(prof, "chrome/userChrome.css")) && run("--uninstall") === 0 && !existsSync(join(prof, "chrome/userChrome.css")));
  rmSync(home, { recursive: true, force: true });
}
{
  const prof = mkdtempSync(join(tmpdir(), "regalia-ff-")), css = join(prof, "chrome/userChrome.css"), png = join(prof, "chrome/ntp-background.png");
  const run = (...args) => spawnSync("bash", ["apps/browser/firefox/install-chrome-css.sh", "--profile", prof, ...args]).status;
  mkdirSync(join(prof, "chrome"));
  writeFileSync(css, "/* mine */"); writeFileSync(png, "mine");
  run("--uninstall");
  ok("firefox installer: --uninstall never deletes files it didn't install", existsSync(css) && existsSync(png));
  run(); run(); run("--uninstall");
  ok("firefox installer: installed twice, --uninstall still gives your files back", read(css) === "/* mine */" && read(png) === "mine" && !existsSync(join(prof, "chrome/userContent.css")));
  rmSync(css); rmSync(png); run(); run(); run("--uninstall");
  ok("firefox installer: installed twice, --uninstall removes everything it added", readdirSync(join(prof, "chrome")).length === 0);
  rmSync(prof, { recursive: true, force: true });
}
ok("firefox installer: executable", (statSync("apps/browser/firefox/install-chrome-css.sh").mode & 0o111) !== 0);
ok("firefox installer: no early-exit grep in pipelines", !/\|\s*grep\s+-[a-zA-Z]*q/.test(read("apps/browser/firefox/install-chrome-css.sh")));

// ── 5. Preview HTML & rendered showcase screenshot ──────────────────────────
const preview = read("apps/browser/preview.html");
ok("preview: references both Firefox SVGs and Chrome PNGs",
  preview.includes("firefox/theme/images/header-grid.svg")
  && preview.includes("chrome/theme/images/theme_ntp_background.png")
  && preview.includes("chrome/theme/images/theme_ntp_attribution.png"));
const shot = pngInfo("source/screenshots/browser-themes.png");
ok("screenshot: source/screenshots/browser-themes.png is valid high-res PNG", shot && shot.w === 1560 && shot.h >= 760 && shot.size > 50000);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
