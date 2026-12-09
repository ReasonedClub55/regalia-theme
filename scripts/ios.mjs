// Regalia for iPhone and iPad -> mobile/ios/*
//   wallpaper/regalia-iphone-lock.svg   lock screen: top kept clear for the clock, skull low
//   wallpaper/regalia-iphone-home.svg   home screen: the same frame with a dimmed skull, so icons stay readable
//   wallpaper/regalia-ipad.svg          square, so it fills the screen in both orientations
//                                       (JPEGs rendered by: node scripts/render-wallpaper.cjs ios)
//   scriptable/regalia-hud.js           home-screen and lock-screen widget for the Scriptable app
// iOS has no system theming: the rest (tinted icons, lock-screen clock color, Termius colors) is a
// short list of settings in mobile/ios/README.md.
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { palette } from "./windows.mjs";

// iPhone: 1320x2868 is the largest current screen (Pro Max); iOS scales it down for smaller phones.
// iPad: square at the largest iPad side, because iPadOS crops one image for both orientations.
export const IOS_WALLPAPERS = {
  "iphone-lock": [1320, 2868],
  "iphone-home": [1320, 2868],
  ipad: [2732, 2732],
};

// skull: a PNG data URI (art/regalia-skull.png, 983x961)
export function iosWallpaperSvg(P, skull, kind) {
  const [W, H] = IOS_WALLPAPERS[kind];
  const phone = kind !== "ipad";
  const home = kind === "iphone-home";
  // s: 1 = one iPhone pixel at 3x. iPad content lives in the central square that both orientations show.
  const s = phone ? W / 1320 : (W * 0.75) / 1320;
  const cx = W / 2;
  // lock: the clock and its widgets take the top ~40%, so the skull sits low
  const cy = phone ? H * (home ? 0.47 : 0.6) : H / 2;
  const SW = (home ? 760 : 820) * s, SH = SW * (961 / 983);
  const sy = cy - (SH + 150 * s) / 2, ty = sy + SH + 130 * s;
  const step = 96 * s;
  let lines = "";
  for (let x = step; x < W; x += step) lines += `M${x.toFixed(1)} 0V${H}`;
  for (let y = step; y < H; y += step) lines += `M0 ${y.toFixed(1)}H${W}`;
  let ticks = "";
  for (let x = step * 3; x < W - step; x += step * 3)
    for (let y = step * 3; y < H - step; y += step * 3) ticks += `M${(x - 7 * s).toFixed(1)} ${y.toFixed(1)}h${(14 * s).toFixed(1)}M${x.toFixed(1)} ${(y - 7 * s).toFixed(1)}v${(14 * s).toFixed(1)}`;
  const font = `font-family="JetBrains Mono, monospace" font-weight="700"`;
  // the frame stays inside the phone's rounded corners; the iPad gets no frame (it would show as a box in landscape)
  // mt: the status bar (time, battery) sits above the frame's top edge
  const m = 84 * s, mt = 200 * s, n = 64 * s, br = 150 * s;
  const frame = phone
    ? `
  <path d="M${m} ${mt}H${W - m - n}L${W - m} ${mt + n}V${H - m}H${m + n}L${m} ${H - m - n}Z" fill="none" stroke="${P.violet}" stroke-opacity=".38" stroke-width="${(3 * s).toFixed(2)}"/>
  <path d="M${m} ${mt + br}V${mt}H${m + br}" fill="none" stroke="${P.cyan}" stroke-width="${(6 * s).toFixed(2)}"/>
  <path d="M${W - m} ${H - m - br}V${H - m}H${W - m - br}" fill="none" stroke="${P.cyan}" stroke-width="${(6 * s).toFixed(2)}"/>`
    : "";
  // home: icons cover most of the screen, so only a dimmed skull, no lettering for them to sit on
  const dim = home ? ` opacity=".32"` : "";
  const words = home
    ? ""
    : `
  <text x="${cx}" y="${ty.toFixed(1)}" ${font} font-size="${(64 * s).toFixed(1)}" letter-spacing="${(36 * s).toFixed(1)}" text-anchor="middle" fill="${P.muted}"><tspan fill="${P.cyan}" letter-spacing="${(4 * s).toFixed(1)}">///</tspan><tspan dx="${(32 * s).toFixed(1)}">REGALIA</tspan></text>
  <text x="${cx}" y="${(ty + 86 * s).toFixed(1)}" ${font} font-size="${(26 * s).toFixed(1)}" letter-spacing="${(8 * s).toFixed(1)}" text-anchor="middle" fill="${P.faint}">VOID-${P.void.slice(1).toUpperCase()} // SIGNAL-${P.violet.slice(1).toUpperCase()}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- {{banner}} -->
  <defs>
    <radialGradient id="glow" cx="50%" cy="${((cy / H) * 100).toFixed(1)}%" r="${phone ? 55 : 60}%">
      <stop offset="0" stop-color="${P.violet}" stop-opacity="${home ? ".10" : ".16"}"/>
      <stop offset=".45" stop-color="${P.violet}" stop-opacity=".04"/>
      <stop offset="1" stop-color="${P.violet}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.grid}" stop-opacity=".0"/>
      <stop offset="1" stop-color="${P.grid}" stop-opacity=".75"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${P.void}"/>
  <path d="${lines}" stroke="${P.near}" stroke-width="${(1.5 * s).toFixed(2)}"/>
  <path d="${ticks}" stroke="${P.steel}" stroke-width="${(2 * s).toFixed(2)}"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect width="${W}" height="${H}" fill="url(#fade)"/>${frame}
  <g${dim}>
  <image href="${skull}" x="${(cx - SW / 2).toFixed(1)}" y="${sy.toFixed(1)}" width="${SW.toFixed(1)}" height="${SH.toFixed(1)}"/>${words}
  </g>
</svg>
`;
}

// ── Scriptable widget ───────────────────────────────────────────────────────
// Plain JavaScript for https://scriptable.app (free). One script covers every widget size:
// small, medium and large on the home screen; rectangular, circular and inline on the lock screen.
export function scriptableWidget(P, banner) {
  const C = {
    void: P.void, near: P.near, panel: P.panel, rim: P.rim, violet: P.violet, cyan: P.cyan,
    fg: P.fg, muted: P.muted, dim: P.dim, faint: P.faint, green: P.green, yellow: P.yellow, red: P.red,
  };
  const colors = Object.entries(C).map(([k, v]) => `  ${k}: "${v}",`).join("\n");
  return `// Regalia HUD: a home-screen and lock-screen widget for Scriptable (iOS). Setup: mobile/ios/README.md
// ${banner}

// ── settings ────────────────────────────────────────────────────────────────
// Medium and large widgets show this phone's public IP, which means asking api.ipify.org for it
// each time the widget refreshes. Set false and the widget makes no network requests for it.
const SHOW_PUBLIC_IP = true;
// Medium and large widgets show the skull. It is downloaded once from the Regalia repo on GitHub
// and kept on the phone. Set false to leave it out.
const SHOW_SKULL = true;
const SKULL_URL = "https://raw.githubusercontent.com/ReasonedClub55/regalia-theme/main/art/regalia-skull.png";

// ── Regalia colors ──────────────────────────────────────────────────────────
const C = {
${colors}
};
const col = (k) => new Color(C[k]);
const mono = (size, weight) => (weight === "bold" ? Font.boldMonospacedSystemFont(size) : weight === "medium" ? Font.mediumMonospacedSystemFont(size) : Font.regularMonospacedSystemFont(size));

const family = config.widgetFamily || "medium"; // running it in the app previews the medium widget
const lockScreen = family.startsWith("accessory");
const big = family === "medium" || family === "large" || family === "extraLarge";

// ── data ────────────────────────────────────────────────────────────────────
const battery = Math.round(Device.batteryLevel() * 100);
const charging = Device.isCharging();
const battColor = charging ? "cyan" : battery > 50 ? "green" : battery > 20 ? "yellow" : "red";
const bar = (pct, cells) => {
  const on = Math.max(0, Math.min(cells, Math.round((pct / 100) * cells)));
  return ["\\u25A0".repeat(on), "\\u25A1".repeat(cells - on)];
};

async function publicIp() {
  if (!SHOW_PUBLIC_IP || !big) return null;
  try {
    const req = new Request("https://api.ipify.org?format=json");
    req.timeoutInterval = 6;
    const json = await req.loadJSON();
    return typeof json.ip === "string" ? json.ip : null;
  } catch (e) {
    return null;
  }
}

async function skull() {
  if (!SHOW_SKULL || !big) return null;
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(fm.documentsDirectory(), "regalia-skull.png");
    if (!fm.fileExists(path)) {
      const req = new Request(SKULL_URL);
      req.timeoutInterval = 10;
      fm.writeImage(path, await req.loadImage());
    }
    return fm.readImage(path);
  } catch (e) {
    return null;
  }
}

// ── layout helpers ──────────────────────────────────────────────────────────
function text(stack, value, color, font) {
  const t = stack.addText(value);
  t.textColor = col(color);
  t.font = font;
  t.lineLimit = 1;
  return t;
}
function header(stack, status) {
  const row = stack.addStack();
  row.centerAlignContent();
  text(row, "///", "cyan", mono(11, "bold"));
  row.addSpacer(5);
  text(row, "REGALIA", "muted", mono(11, "bold"));
  row.addSpacer();
  if (status) text(row, status[0], status[1], mono(9, "bold"));
}
function field(stack, label, labelWidth) {
  const row = stack.addStack();
  row.centerAlignContent();
  const l = row.addStack();
  l.size = new Size(labelWidth, 0);
  text(l, label, "violet", mono(11, "bold"));
  return row;
}
function battRow(stack, cells, labelWidth) {
  const row = field(stack, "BATT", labelWidth);
  const [on, off] = bar(battery, cells);
  if (on) text(row, on, battColor, mono(10, "bold"));
  if (off) text(row, off, "faint", mono(10, "bold"));
  row.addSpacer(6);
  text(row, battery + "%" + (charging ? " CHG" : ""), battColor, mono(11, "bold"));
}

// ── build ───────────────────────────────────────────────────────────────────
const w = new ListWidget();
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (lockScreen) {
  // Lock-screen widgets are drawn in one tint by iOS: layout only, no colors.
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const t = w.addText(battery + "%");
    t.font = mono(13, "bold");
    t.centerAlignText();
    const l = w.addText(charging ? "CHG" : "BATT");
    l.font = mono(8, "bold");
    l.centerAlignText();
  } else if (family === "accessoryInline") {
    w.addText("/// REGALIA " + battery + "%" + (charging ? " CHG" : ""));
  } else {
    const t = w.addText("/// REGALIA");
    t.font = mono(12, "bold");
    const d = w.addDate(new Date());
    d.applyTimeStyle();
    d.font = mono(16, "bold");
    const [on, off] = bar(battery, 8);
    const b = w.addText(on + off + " " + battery + "%");
    b.font = mono(11, "bold");
  }
} else {
  const [ip, img] = await Promise.all([publicIp(), skull()]);
  const g = new LinearGradient();
  g.colors = [col("near"), col("void")];
  g.locations = [0, 1];
  w.backgroundGradient = g;
  w.setPadding(14, 14, 14, 14);
  const status = !big || !SHOW_PUBLIC_IP ? null : ip ? ["\\u25E2 ONLINE", "cyan"] : ["\\u2715 OFFLINE", "red"];
  header(w, status);
  w.addSpacer();

  if (!big) {
    const d = w.addDate(new Date());
    d.applyTimeStyle();
    d.textColor = col("fg");
    d.font = mono(26, "bold");
    d.minimumScaleFactor = 0.6;
    const day = new DateFormatter();
    day.dateFormat = "EEE dd MMM";
    text(w, day.string(new Date()).toUpperCase(), "dim", mono(11, "medium"));
    w.addSpacer(8);
    battRow(w, 6, 40);
  } else {
    const body = w.addStack();
    body.centerAlignContent();
    if (img) {
      const pic = body.addImage(img);
      pic.imageSize = new Size(family === "medium" ? 76 : 120, family === "medium" ? 76 : 120);
      body.addSpacer(12);
    }
    const rows = body.addStack();
    rows.layoutVertically();
    rows.spacing = 4;
    const t = field(rows, "TIME", 44);
    const d = t.addDate(new Date());
    d.applyTimeStyle();
    d.textColor = col("fg");
    d.font = mono(15, "bold");
    const day = new DateFormatter();
    day.dateFormat = "EEE dd MMM";
    text(field(rows, "DATE", 44), day.string(new Date()).toUpperCase(), "fg", mono(11, "medium"));
    battRow(rows, 8, 44);
    if (SHOW_PUBLIC_IP) text(field(rows, "NET", 44), ip || "no connection", ip ? "cyan" : "dim", mono(11, "medium"));
    body.addSpacer();
  }
  w.addSpacer();
  if (family === "large") {
    // the 16-color strip from the terminal, as a footer
    const strip = w.addStack();
    for (const k of ["near", "red", "green", "yellow", "cyan", "violet", "muted"]) {
      const cell = strip.addStack();
      cell.size = new Size(20, 8);
      cell.backgroundColor = col(k);
    }
  }
}

if (config.runsInWidget) Script.setWidget(w);
else if (family === "small") await w.presentSmall();
else if (family === "large") await w.presentLarge();
else await w.presentMedium();
Script.complete();
`;
}

export function buildIOS(root, tokens, banner) {
  const P = palette(tokens);
  const out = join(root, "mobile/ios");
  const files = {};
  const skull = "data:image/png;base64," + readFileSync(join(root, "art/regalia-skull.png")).toString("base64");
  for (const kind of Object.keys(IOS_WALLPAPERS)) files[`wallpaper/regalia-${kind}.svg`] = iosWallpaperSvg(P, skull, kind);
  files["scriptable/regalia-hud.js"] = scriptableWidget(P, banner);
  let count = 0;
  for (const [rel, body] of Object.entries(files)) {
    const p = join(out, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body.replace("{{banner}}", banner));
    count++;
  }
  return { count, palette: P };
}
