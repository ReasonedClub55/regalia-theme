#!/usr/bin/env node
// Draws screenshots/github-profile.png: github/profile/README.md as GitHub shows it, in GitHub's dark and light
// themes side by side (the <picture> tags pick the matching SVGs, as on github.com). Needs Playwright.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "github/profile");
const kit = await import(pathToFileURL(join(dir, "regalia/render.mjs")).href);
const profile = JSON.parse(readFileSync(join(dir, "profile.json"), "utf8"));
const palette = JSON.parse(readFileSync(join(dir, "regalia/palette.json"), "utf8"));
// the stats card lives on the profile repository's stats branch: draw the "waiting" card locally in its place
const tmp = mkdtempSync(join(tmpdir(), "regalia-gh-"));
for (const [f, c] of Object.entries(kit.renderStats(palette, null))) writeFileSync(join(tmp, f), c);
const md = readFileSync(join(dir, "README.md"), "utf8").replaceAll(kit.statsBase(profile.user), pathToFileURL(tmp + "/").href);

// just enough Markdown for the profile README: comments, paragraphs, **bold**, [links](url)
const inline = (s) => s.replace(/\*\*\[([^\]]+)\]\(([^)]+)\)\*\*/g, '<a href="$2"><b>$1</b></a>')
  .replace(/\[\*\*([^*]+)\*\*\]\(([^)]+)\)/g, '<a href="$2"><b>$1</b></a>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const html = md.replace(/<!--[\s\S]*?-->/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  .map((b) => (b.startsWith("<") ? b : `<p>${inline(b)}</p>`)).join("\n");

const column = (mode) => {
  const dark = mode === "dark";
  // a page whose media queries answer like the viewer's GitHub theme: inline the matching <source>
  const body = html.replace(/<picture>\s*<source media="\(prefers-color-scheme: dark\)" srcset="([^"]+)">\s*<img ([^>]*?)src="([^"]+)"([^>]*)>\s*<\/picture>/g,
    (_, darkSrc, a, lightSrc, b) => `<img ${a}src="${dark ? darkSrc : lightSrc}"${b}>`);
  return `<section class="${mode}"><div class="file"><div class="bar">ReasonedClub55 / README.md</div><article>${body}</article></div></section>`;
};

const page = `<!doctype html><meta charset="utf-8"><base href="${pathToFileURL(dir + "/").href}">
<style>
  body { margin: 0; display: flex; font: 16px/1.5 -apple-system, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; }
  section { width: 900px; padding: 32px 34px; box-sizing: border-box; }
  .dark { background: #0d1117; color: #f0f6fc; } .light { background: #ffffff; color: #1f2328; }
  .file { border: 1px solid; border-radius: 6px; overflow: hidden; }
  .dark .file { border-color: #3d444d; } .light .file { border-color: #d1d9e0; }
  .bar { font-size: 12px; padding: 8px 16px; font-weight: 600; } .dark .bar { background: #151b23; } .light .bar { background: #f6f8fa; }
  article { padding: 24px 32px; } article img { max-width: 100%; vertical-align: top; }
  article p { margin: 0 0 16px; } a { text-decoration: none; } .dark a { color: #4493f8; } .light a { color: #0969da; }
</style>${column("dark")}${column("light")}`;

const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: 1800, height: 800 }, deviceScaleFactor: 2 });
  await tab.emulateMedia({ reducedMotion: "reduce" }); // a still frame: the scan line parked, the cursor lit
  // a file page, so it may load the SVGs next to the README (an inline page may not read file: URLs)
  writeFileSync(join(tmp, "preview.html"), page);
  await tab.goto(pathToFileURL(join(tmp, "preview.html")).href, { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  const h = await tab.evaluate(() => Math.max(...[...document.querySelectorAll("section")].map((s) => s.scrollHeight)));
  await tab.setViewportSize({ width: 1800, height: h });
  writeFileSync(join(root, "screenshots/github-profile.png"), await tab.screenshot({ fullPage: true }));
  console.log(`screenshots/github-profile.png: 1800x${h} @2x`);
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
