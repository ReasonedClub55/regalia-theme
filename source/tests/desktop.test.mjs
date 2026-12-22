// Checks for desktop/* (Xfce / Kali theme). Run: node source/tests/desktop.test.mjs
// (Rendered for real in Xvfb with GTK 3.24, libadwaita 1.5, xfwm4 4.18, xfdesktop, xfce4-panel, xfce4-notifyd,
//  QTerminal 1.4 and xfce4-terminal 1.1 when written.)
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { WALLPAPERS, wallpaperSvgName } from "../scripts/desktop.mjs";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const read = (p) => readFileSync(p, "utf8");

// ── xfwm4: every image xfwm4 looks for exists, at 1x and 2x, and parses as XPM ──
const parts = ["title-1", "title-2", "title-3", "title-4", "title-5", "top-left", "top-right", "left", "right", "bottom", "bottom-left", "bottom-right"];
const buttons = ["close", "hide", "maximize", "maximize-toggled", "menu", "shade", "shade-toggled", "stick", "stick-toggled"];
const expected = [
  ...parts.flatMap((p) => ["active", "inactive"].map((s) => `${p}-${s}.xpm`)),
  ...buttons.flatMap((b) => ["active", "inactive", "prelight", "pressed"].map((s) => `${b}-${s}.xpm`)),
];
function parseXpm(text) {
  const strings = [...text.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  const [w, h, n, cpp] = strings[0].split(" ").map(Number);
  const colors = strings.slice(1, 1 + n), rows = strings.slice(1 + n);
  const keys = new Set(colors.map((c) => c.slice(0, cpp)));
  const good = cpp === 1 && rows.length === h && rows.every((r) => r.length === w && [...r].every((ch) => keys.has(ch)))
    && colors.every((c) => /^.\tc (None|#[0-9a-f]{6})$/i.test(c));
  return { w, h, good, rows, colors };
}
for (const [theme, scale] of [["Regalia", 1], ["Regalia-xhdpi", 2]]) {
  const dir = `linux/desktop/themes/${theme}/xfwm4`;
  const have = new Set(readdirSync(dir));
  ok(`${theme}: all ${expected.length} xfwm4 images exist`, expected.every((f) => have.has(f)), expected.filter((f) => !have.has(f)).join(" "));
  const bad = expected.filter((f) => have.has(f) && !parseXpm(read(`${dir}/${f}`)).good);
  ok(`${theme}: every XPM is well formed`, bad.length === 0, bad.join(" "));
  const t = parseXpm(read(`${dir}/title-3-active.xpm`)), b = parseXpm(read(`${dir}/close-active.xpm`));
  ok(`${theme}: title bar is ${26 * scale}px and buttons are square`, t.h === 26 * scale && b.w === b.h && b.h === t.h);
  const tr = parseXpm(read(`${dir}/top-right-active.xpm`));
  ok(`${theme}: top-right corner is notched (transparent)`, tr.colors.some((c) => c.endsWith("None")) && tr.rows[0][tr.w - 1] === tr.colors.find((c) => c.endsWith("None"))[0]);
  const rc = read(`${dir}/themerc`);
  ok(`${theme}: themerc keeps buttons clear of the notch`, rc.includes(`button_offset=${10 * scale}`));
  ok(`${theme}: themerc has text colors`, /active_text_color=#[0-9a-f]{6}/.test(rc) && /inactive_text_color=#[0-9a-f]{6}/.test(rc));
}

// ── GTK 3 ───────────────────────────────────────────────────────────────────
const g3 = read("linux/desktop/themes/Regalia/gtk-3.0/gtk.css");
ok("gtk3: builds on GTK's own Adwaita-dark", g3.startsWith("/* GENERATED") && g3.includes('@import url("resource:///org/gtk/libgtk/theme/Adwaita/gtk-contained-dark.css")'));
const defined = new Set([...g3.matchAll(/@define-color (\w+)/g)].map((m) => m[1]));
const used = [...new Set([...g3.matchAll(/@(\w+)/g)].map((m) => m[1]))].filter((n) => !["import", "define"].includes(n));
ok("gtk3: every @color used is defined", used.every((n) => defined.has(n)), used.filter((n) => !defined.has(n)).join(" "));
ok("gtk3: standard named colors for other apps", ["theme_bg_color", "theme_fg_color", "theme_selected_bg_color", "borders"].every((n) => defined.has(n)));
// every selector carries the specificity boost, so Adwaita's :backdrop/:hover rules can't win
const body = g3.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@[^;{]*;/g, "");
const selectors = [...body.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",")).map((s) => s.trim()).filter(Boolean);
const unboosted = selectors.filter((s) => !s.includes(":not(.rg-a):not(.rg-b):not(.rg-c):not(.rg-d):not(.rg-e)"));
ok("gtk3: every selector is boosted", selectors.length > 300 && unboosted.length === 0, `${selectors.length} selectors, unboosted: ${unboosted.slice(0, 3).join(" | ")}`);
const opens = (body.match(/\{/g) || []).length, closes = (body.match(/\}/g) || []).length;
ok("gtk3: braces balance", opens === closes, `${opens}/${closes}`);
ok("gtk3: sharp everywhere, radios stay round", /\*:not\(\.rg-a\)[^{]*\{ border-radius: 0;/.test(g3) && /radio:not\(\.rg-a\)[^{]*\{ border-radius: 100%; \}/.test(g3));
for (const sel of ["#XfcePanelWindow", "#whiskermenu-window", "XfdesktopIconView.view", "#login_window", "#panel_window"])
  ok(`gtk3: styles ${sel}`, g3.includes(sel));
ok("gtk3: dark variant points at the same file", read("linux/desktop/themes/Regalia/gtk-3.0/gtk-dark.css").includes('@import url("gtk.css")'));

// ── GTK 4 / libadwaita, notifications ───────────────────────────────────────
const g4 = read("linux/desktop/gtk-4.0/regalia.css");
for (const n of ["accent_bg_color", "accent_fg_color", "window_bg_color", "view_bg_color", "headerbar_bg_color", "popover_bg_color", "card_bg_color", "sidebar_bg_color"])
  ok(`gtk4: defines ${n}`, new RegExp(`@define-color ${n} (#[0-9a-f]{6}|rgba\\()`).test(g4));
ok("gtk4: black ink on the violet accent", g4.includes("@define-color accent_bg_color #c800ff;") && g4.includes("@define-color accent_fg_color #000000;"));
ok("gtk4: square corners", g4.includes("* { border-radius: 0; }"));
const nt = read("linux/desktop/themes/Regalia/xfce-notify-4.0/gtk.css");
ok("notifyd: violet edge on the toast window", /#XfceNotifyWindow \{[^}]*border-left: 3px solid #c800ff/.test(nt));
ok("notifyd: only literal colors (works under any GTK theme)", !/@\w+_color|@rg_/.test(nt));

// ── Qt and terminals ────────────────────────────────────────────────────────
const qt = read("linux/desktop/qt/Regalia.conf");
for (const k of ["active_colors", "disabled_colors", "inactive_colors"]) {
  const v = (qt.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1] || "";
  ok(`qt: ${k} has 21 #aarrggbb colors`, v.split(", ").length === 21 && v.split(", ").every((c) => /^#[0-9a-f]{8}$/.test(c)));
}
const ks = read("apps/terminal/color-schemes/Regalia.colorscheme");
const sections = [...ks.matchAll(/^\[([A-Za-z0-9]+)\]$/gm)].map((m) => m[1]);
const need = ["Background", "BackgroundIntense", "Foreground", "ForegroundIntense", "General", ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [`Color${i}`, `Color${i}Intense`])];
ok("qterminal/konsole: all color sections", need.every((s) => sections.includes(s)), need.filter((s) => !sections.includes(s)).join(" "));
ok("qterminal/konsole: background is the void", /\[Background\]\nColor=18,12,20/.test(ks));
const xt = read("apps/terminal/color-schemes/xfce4-terminal.theme");
ok("xfce4-terminal: 16-color palette", (xt.match(/^ColorPalette=(.*)$/m) || [, ""])[1].split(";").filter((c) => /^#[0-9a-f]{6}$/.test(c)).length === 16);
ok("xfce4-terminal: cyan cursor", xt.includes("ColorCursor=#00f0ff"));

// ── wallpaper, fonts, installer ─────────────────────────────────────────────
const skull = readFileSync("logo/skull.png");
ok("wallpaper: skull art is a PNG with transparency", skull.subarray(1, 4).toString() === "PNG" && skull.includes(Buffer.from("tRNS")));
const jpegSize = (buf) => { // width/height from the first SOF marker
  for (let i = 2; i < buf.length - 9; ) {
    if (buf[i] !== 0xff) return null;
    const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return null;
};
WALLPAPERS.forEach(([w, h], i) => {
  const svg = read(`wallpapers/desktop/${wallpaperSvgName([w, h], i)}`);
  ok(`wallpaper ${w}x${h}: svg with the skull`, svg.includes(`width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"`) && svg.includes(`href="data:image/png;base64,${skull.toString("base64")}"`));
  const jpg = `wallpapers/desktop/regalia-${w}x${h}.jpg`;
  const buf = existsSync(jpg) ? readFileSync(jpg) : Buffer.alloc(0);
  ok(`wallpaper ${w}x${h}: rendered JPEG at that size (npm run wallpaper)`, buf.length > 50000 && buf.subarray(0, 2).toString("hex") === "ffd8" && String(jpegSize(buf)) === String([w, h]));
});
ok("wallpaper: install.sh offers exactly the rendered sizes", read("linux/setup/desktop.sh").includes(`WALLS="${WALLPAPERS.map(([w, h]) => `${w}x${h}`).join(" ")}"`));
for (const f of ["Rajdhani-Medium.ttf", "Rajdhani-SemiBold.ttf", "Rajdhani-Bold.ttf", "OFL-Rajdhani.txt"])
  ok(`fonts: ${f}`, existsSync(`apps/fonts/${f}`));
ok("fonts: TTFs are TrueType (not woff2)", readFileSync("apps/fonts/Rajdhani-Bold.ttf").subarray(0, 4).toString("hex") === "00010000");
try { execFileSync("bash", ["-n", "linux/setup/desktop.sh"]); ok("installer: bash syntax", true); } catch (e) { ok("installer: bash syntax", false, String(e)); }
// with pipefail, `cmd | grep -q` fails when grep exits early and cmd gets SIGPIPE (fc-list with many fonts did)
for (const f of ["linux/setup/desktop.sh", "linux/setup/terminal.sh"])
  ok(`${f}: no early-exit grep in pipelines`, !/\|\s*grep\s+-[a-zA-Z]*q/.test(read(f)));
ok("installer: executable", (statSync("linux/setup/desktop.sh").mode & 0o111) !== 0);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
