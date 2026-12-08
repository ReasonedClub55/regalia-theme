// Renders desktop/wallpaper/regalia*.svg (one per screen shape) to JPEGs with the repo's JetBrains Mono.
// Needs Playwright (dev only): node scripts/render-wallpaper.cjs
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
(async () => {
  const root = join(__dirname, "..");
  const { WALLPAPERS, wallpaperSvgName } = await import("./desktop.mjs");
  const font = readFileSync(join(root, "fonts/jetbrains-mono-700.woff2")).toString("base64");
  const htmlFor = (svg) => `<!doctype html><style>@font-face{font-family:"JetBrains Mono";font-weight:700;src:url(data:font/woff2;base64,${font})}
    html,body{margin:0;background:#000}svg{display:block}</style>${svg}`;
  const browser = await chromium.launch();
  for (const [i, [w, h]] of WALLPAPERS.entries()) {
    const svg = readFileSync(join(root, "desktop/wallpaper", wallpaperSvgName([w, h], i)), "utf8");
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(htmlFor(svg));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(root, `desktop/wallpaper/regalia-${w}x${h}.jpg`), type: "jpeg", quality: 94 });
    await page.close();
  }
  await browser.close();
  console.log("wallpapers written");
})();
