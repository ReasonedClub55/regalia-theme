// Draws source/screenshots/ios.png: an iPhone lock screen and home screen with the Regalia wallpapers and the
// Scriptable widget. The widgets come from running iphone/regalia-hud.js against
// source/tests/scriptable-stub.mjs and drawing the layout it builds; the phone around them is a mockup.
// Needs Playwright (dev only) and the wallpaper JPEGs: node source/scripts/render-wallpaper.cjs ios && node source/scripts/render-ios.mjs
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runWidget, readWidgetSource } from "../tests/scriptable-stub.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const tokens = JSON.parse(readFileSync(join(root, "web/tokens.json"), "utf8"));
const B = tokens.color.brand, S = tokens.color.surface, I = tokens.color.ink;
const b64 = (p) => readFileSync(join(root, p)).toString("base64");
const skull = `data:image/png;base64,${b64("logo/skull.png")}`;
const wall = (k) => `data:image/jpeg;base64,${b64(`wallpapers/phone/regalia-${k}.jpg`)}`;

// widget sizes in points on a 440pt-wide iPhone (Pro Max)
const SIZES = { small: [170, 170], medium: [364, 170], large: [364, 382] };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const weight = { regular: 400, medium: 500, bold: 700 };

function draw(node, tint) {
  const kids = () => (node.children ?? []).map((c) => draw(c, tint)).join("");
  const color = (c) => (tint ? tint : c ? c.hex : I.white);
  const fontCss = (f) => (f ? `font:${weight[f.weight]} ${f.size}px 'JetBrains Mono';` : "font:500 13px 'JetBrains Mono';");
  switch (node.type) {
    case "widget": {
      const [w, h] = SIZES[node.family] ?? [0, 0];
      const pad = node.padding ?? [16, 16, 16, 16];
      const bg = node.backgroundGradient ? `background:linear-gradient(${node.backgroundGradient.colors.map((c) => c.hex).join(",")});` : "";
      const box = tint ? "" : `width:${w}px;height:${h}px;border-radius:22px;padding:${pad.map((p) => p + "px").join(" ")};box-shadow:0 0 0 1px ${S.rim};`;
      return `<div style="display:flex;flex-direction:column;box-sizing:border-box;${box}${bg}">${kids()}</div>`;
    }
    case "stack": {
      const dir = node.layout === "vertical" ? "column" : "row";
      const size = node.size ? `${node.size.width ? `width:${node.size.width}px;flex:none;` : ""}${node.size.height ? `height:${node.size.height}px;` : ""}` : "";
      return `<div style="display:flex;flex-direction:${dir};${node.alignContent === "center" ? "align-items:center;" : ""}${node.spacing ? `gap:${node.spacing}px;` : ""}${size}${node.backgroundColor ? `background:${node.backgroundColor.hex};` : ""}">${kids()}</div>`;
    }
    case "spacer":
      return node.length == null ? `<div style="flex:1"></div>` : `<div style="flex:0 0 ${node.length}px"></div>`;
    case "text":
      return `<span style="white-space:nowrap;color:${color(node.textColor)};${fontCss(node.font)}${node.align === "center" ? "text-align:center;" : ""}">${esc(node.text)}</span>`;
    case "date":
      return `<span style="white-space:nowrap;color:${color(node.textColor)};${fontCss(node.font)}">10:42</span>`;
    case "image": {
      const s = node.imageSize ?? { width: 60, height: 60 };
      return `<img src="${skull}" style="width:${s.width}px;height:${s.height}px;object-fit:contain">`;
    }
  }
  throw new Error("cannot draw " + node.type);
}

async function widget(family, opts = {}) {
  const { widget: w } = await runWidget(readWidgetSource(root), { family, ...opts });
  w.family = family;
  return w;
}

const icon = (name, letter) => `<div class="app"><div class="icon"><span>${letter}</span></div><div class="label">${name}</div></div>`;
const apps = [["Termius", "&gt;_"], ["Scriptable", "{}"], ["Files", "▤"], ["Notes", "≡"], ["Photos", "◐"], ["Mail", "✉"], ["Maps", "◇"], ["Music", "♪"], ["Clock", "◷"], ["Weather", "☼"], ["Camera", "◉"], ["Calendar", "9"]];
const dock = [["Phone", "☏"], ["Safari", "◎"], ["Messages", "▭"], ["Settings", "⚙"]];

const medium = draw(await widget("medium"));
const small = draw(await widget("small"));
const rect = draw(await widget("accessoryRectangular"), "rgba(255,255,255,.86)");
const circ = draw(await widget("accessoryCircular"), "rgba(255,255,255,.86)");

const font = (f, w, file) => `@font-face{font-family:"${f}";font-weight:${w};src:url(data:font/woff2;base64,${b64(`web/fonts/${file}`)})}`;
const html = `<!doctype html><meta charset="utf-8"><style>
${font("JetBrains Mono", 400, "jetbrains-mono-400.woff2")}${font("JetBrains Mono", 500, "jetbrains-mono-500.woff2")}${font("JetBrains Mono", 700, "jetbrains-mono-700.woff2")}
${font("Rajdhani", 500, "rajdhani-500.woff2")}${font("Rajdhani", 700, "rajdhani-700.woff2")}
body{margin:0;background:${S.grid};display:flex;justify-content:center;gap:56px;padding:48px 0 40px;font-family:Rajdhani;color:${I.muted}}
.col{display:flex;flex-direction:column;align-items:center;gap:18px}
.cap{font:700 15px 'JetBrains Mono';letter-spacing:3px;color:${I.dim}}.cap b{color:${B.cyan}}
.phone{width:440px;height:956px;border-radius:64px;position:relative;overflow:hidden;box-shadow:0 0 0 12px #08060a,0 0 0 14px ${S.steel};background-size:cover}
.island{position:absolute;top:14px;left:50%;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000}
.status{position:absolute;top:22px;left:44px;right:40px;display:flex;justify-content:space-between;font:700 17px Rajdhani;color:#fff}
.lockdate{position:absolute;top:96px;width:100%;text-align:center;font:600 22px Rajdhani;color:rgba(255,255,255,.86)}
.lockclock{position:absolute;top:110px;width:100%;text-align:center;font:700 124px/1.05 Rajdhani;color:${B.violet}}
.lockw{position:absolute;top:262px;left:50%;transform:translateX(-50%);display:flex;gap:14px;align-items:center}
.lockw .r{width:170px;height:72px;padding:8px 10px;box-sizing:border-box;border-radius:14px;background:rgba(255,255,255,.08)}
.lockw .c{width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center}
.btn{position:absolute;bottom:52px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.14)}
.bar{position:absolute;bottom:9px;left:50%;width:150px;margin-left:-75px;height:5px;border-radius:3px;background:rgba(255,255,255,.8)}
.home{position:absolute;top:70px;left:38px;right:38px;display:grid;grid-template-columns:repeat(4,64px);justify-content:space-between;row-gap:22px}
.home .wide{grid-column:span 4}.home .sq{grid-column:span 2;grid-row:span 2}
.app{display:flex;flex-direction:column;align-items:center;gap:6px}
.icon{width:64px;height:64px;border-radius:15px;background:linear-gradient(#1f1424,#130c16);display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1px rgba(200,0,255,.18)}
.icon span{font:700 26px 'JetBrains Mono';color:${B.violet};text-shadow:0 0 12px rgba(200,0,255,.45)}
.label{font:600 13px Rajdhani;color:rgba(255,255,255,.82)}
.dock{position:absolute;bottom:26px;left:20px;right:20px;height:96px;border-radius:34px;background:rgba(40,24,48,.55);backdrop-filter:blur(18px);display:flex;justify-content:space-around;align-items:center}
.dock .label{display:none}
</style>
<div class="col"><div class="phone" style="background-image:url(${wall("iphone-lock")})">
  <div class="island"></div>
  <div class="lockdate">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}</div><div class="lockclock">10:42</div>
  <div class="lockw"><div class="r">${rect}</div><div class="c">${circ}</div></div>
  <div class="btn" style="left:46px"></div><div class="btn" style="right:46px"></div><div class="bar"></div>
</div><div class="cap"><b>///</b> LOCK SCREEN</div></div>
<div class="col"><div class="phone" style="background-image:url(${wall("iphone-home")})">
  <div class="island"></div><div class="status"><span>10:42</span><span>62%</span></div>
  <div class="home"><div class="wide">${medium}</div><div class="sq">${small}</div>${apps.map((a) => icon(...a)).join("")}</div>
  <div class="dock">${dock.map((a) => icon(...a)).join("")}</div><div class="bar"></div>
</div><div class="cap"><b>///</b> HOME SCREEN · TINTED ICONS</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 1110 }, deviceScaleFactor: 2 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, "source/screenshots/ios.png") });
await browser.close();
console.log("source/screenshots/ios.png written");
