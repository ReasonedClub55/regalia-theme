// Renders the wallpaper SVGs to JPEGs with the repo's JetBrains Mono. Needs Playwright (dev only).
//   node source/scripts/render-wallpaper.cjs        wallpapers/desktop/regalia*.svg (one per screen shape)
//   node source/scripts/render-wallpaper.cjs ios    wallpapers/phone/regalia-*.svg (iPhone lock, iPhone home, iPad)
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
(async () => {
  const root = join(__dirname, "../..");
  const jobs = [];
  if (process.argv[2] === "ios") {
    const { IOS_WALLPAPERS } = await import("./ios.mjs");
    for (const [kind, [w, h]] of Object.entries(IOS_WALLPAPERS))
      jobs.push({ w, h, svg: join(root, `wallpapers/phone/regalia-${kind}.svg`), jpg: join(root, `wallpapers/phone/regalia-${kind}.jpg`) });
  } else {
    const { WALLPAPERS, wallpaperSvgName } = await import("./desktop.mjs");
    for (const [i, [w, h]] of WALLPAPERS.entries())
      jobs.push({ w, h, svg: join(root, "wallpapers/desktop", wallpaperSvgName([w, h], i)), jpg: join(root, `wallpapers/desktop/regalia-${w}x${h}.jpg`) });
  }
  const font = readFileSync(join(root, "web/fonts/jetbrains-mono-700.woff2")).toString("base64");
  const htmlFor = (svg) => `<!doctype html><style>@font-face{font-family:"JetBrains Mono";font-weight:700;src:url(data:font/woff2;base64,${font})}
    html,body{margin:0;background:#000}svg{display:block}</style>${svg}`;
  const browser = await chromium.launch();
  for (const { w, h, svg, jpg } of jobs) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(htmlFor(readFileSync(svg, "utf8")));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: jpg, type: "jpeg", quality: 94 });
    await page.close();
  }
  await browser.close();
  console.log(`${jobs.length} wallpapers written`);
})();
