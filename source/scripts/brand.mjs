import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { tokens } from "../../web/tokens.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const dark = tokens.semantic;
const { violet, cyan } = tokens.color.brand;
const escape = (text) => text.replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
const data = (file, mediaType) =>
  `data:${mediaType};base64,${readFileSync(join(root, file)).toString("base64")}`;
const fonts = `<style>
  @font-face{font-family:Rajdhani;font-weight:700;src:url(${data("web/fonts/rajdhani-700.woff2", "font/woff2")})}
  @font-face{font-family:JetBrains;font-weight:700;src:url(${data("web/fonts/jetbrains-mono-700.woff2", "font/woff2")})}
</style>`;
const skull = data("logo/skull.png", "image/png");
const notch = (w, h, cut) => `M0 0H${w - cut}L${w} ${cut}V${h}H${cut}L0 ${h - cut}Z`;
const svg = (w, h, title, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escape(title)}">
  <title>${escape(title)}</title>
  ${body}
</svg>\n`.replace(/^[ \t]+$/gm, "");

function card({ title, subtitle, label, height, lines = [title] }) {
  const w = 1200;
  const compact = height < 400;
  const art = compact ? 238 : 395;
  const artX = compact ? 898 : 740;
  const artY = (height - art) / 2;
  const cap = compact ? 740 : 638;
  const size = compact ? 90 : 88;
  const baseline = compact ? 171 : 300 - (lines.length - 1) * 37;
  return svg(w, height, `${title} — ${subtitle}`, `
    ${fonts}
    <defs>
      <linearGradient id="title" x2="1" y2="1">
        <stop stop-color="${violet}"/><stop offset="1" stop-color="${cyan}"/>
      </linearGradient>
      <clipPath id="label"><rect x="58" y="${baseline + (lines.length - 1) * 74 + 18}" width="${cap}" height="46"/></clipPath>
    </defs>
    <path d="${notch(w, height, 38)}" fill="${dark.bg}"/>
    <path d="M58 38H${w - 84}M84 ${height - 38}H${w - 58}" stroke="${dark.border}"/>
    <path d="M58 38h86" stroke="${violet}" stroke-width="3"/>
    <path d="M${w - 144} ${height - 38}h86" stroke="${cyan}" stroke-width="3"/>
    <image href="${skull}" x="${artX}" y="${artY}" width="${art}" height="${art}"/>
    <text x="58" y="${compact ? 100 : 142}" fill="${cyan}" font-family="JetBrains,monospace" font-weight="700" font-size="18" letter-spacing="2">/// ${escape(label)}</text>
    ${lines.map((line, index) => `
    <text x="58" y="${baseline + index * 74}" fill="url(#title)" font-family="Rajdhani,system-ui,sans-serif" font-weight="700" font-size="${size}" data-max-width="${cap}">${escape(line)}</text>`).join("")}
    <text x="58" y="${baseline + (lines.length - 1) * 74 + 46}" clip-path="url(#label)" fill="${dark["fg-muted"]}" font-family="JetBrains,monospace" font-weight="700" font-size="${compact ? 22 : 18}" data-max-width="${cap}">${escape(subtitle)}</text>`);
}

function badge(label, accent, width, surface = dark.bg, border = surface) {
  return svg(width, 28, label, `<path fill="${surface}" stroke="${border}" stroke-width="2" d="${notch(width, 28, 6)}"/>
  <path fill="${accent}" d="M0 0h4v22l-4-4Z"/>
  <text x="12" y="18" fill="${accent}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1">${label}</text>`);
}

function icon(size, maskable = false) {
  const body = `<path fill="${dark.bg}" d="${notch(64, 64, 10)}"/>
  <path fill="${violet}" d="M13 16l9 5 10-10 10 10 9-5v21l-8 8v8H21v-8l-8-8Z"/>
  <path fill="${dark.bg}" d="M18 28h11v8h-8l-3-3Zm17 0h11v5l-3 3h-8Zm-5 10h4v5h-4Zm-3 9h3v6h-3Zm7 0h3v6h-3Z"/>
  <path fill="${cyan}" d="M35 20h7v3h-7Z"/>`;
  return svg(size, size, "Regalia skull", maskable
    ? `<rect width="${size}" height="${size}" fill="${dark.bg}"/><g transform="translate(${size / 5} ${size / 5}) scale(${size * 0.6 / 64})">${body}</g>`
    : `<g transform="scale(${size / 64})">${body}</g>`);
}

async function screenshot(browser, markup, width, height, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
    await page.setContent(`<!doctype html><style>body{margin:0;background:${transparent ? "transparent" : dark["bg-alt"]}}svg{display:block}</style>${markup}`);
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const text of document.querySelectorAll("[data-max-width]")) {
        const max = Number(text.dataset.maxWidth);
        const length = text.getComputedTextLength();
        if (length > max) {
          const size = Number(text.getAttribute("font-size"));
          const fitted = Math.max(size * 0.74, size * max / length);
          text.setAttribute("font-size", fitted);
          if (text.getComputedTextLength() > max) {
            text.setAttribute("textLength", max);
            text.setAttribute("lengthAdjust", "spacingAndGlyphs");
          }
        }
      }
    });
    return await page.screenshot({ omitBackground: transparent });
  } finally {
    await page.close();
  }
}

function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(([size, bytes], index) => {
    const entry = 6 + index * 16;
    header[entry] = header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(bytes.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += bytes.length;
  });
  return Buffer.concat([header, ...images.map(([, bytes]) => bytes)]);
}

const { values } = parseArgs({ options: {
  title: { type: "string", default: "Regalia Theme" },
  subtitle: { type: "string", default: "One theme for your terminal, desktop, editor and browser" },
  output: { type: "string", default: join(root, "logo/social-preview.png") },
  kit: { type: "boolean" },
} });
const title = values.title.trim();
const subtitle = values.subtitle.trim();
const chars = (value) => Array.from(value);
if (!title || chars(title).length > 60 || chars(subtitle).length > 60 || /[\x00-\x1f]/.test(title + subtitle)) {
  throw new Error("Set a nonempty title and a subtitle of up to 60 characters each, without control characters.");
}
const lines = [];
let remaining = chars(title);
while (remaining.length > 20) {
  const space = remaining.slice(0, 21).lastIndexOf(" ");
  const split = space >= 10 ? space : 20;
  lines.push(remaining.slice(0, split).join(""));
  remaining = chars(remaining.slice(split).join("").trimStart());
}
if (remaining.length) lines.push(remaining.join(""));

const { chromium } = await import("playwright");
const browser = await chromium.launch({ executablePath: process.env.REGALIA_CHROMIUM_PATH });
try {
  if (values.kit) {
    const write = (path, content) => writeFileSync(join(root, "logo", path), content);
    write("banner.svg", card({ title: "Regalia Theme", subtitle: "One theme for your terminal, desktop, editor and browser", label: "REGALIA / THEME", height: 300 }));
    write("profile-banner.svg", card({ title: "ReasonedClub55", subtitle: "Regalia Theme", label: "REGALIA / GITHUB PROFILE", height: 300 }));
    write("badge-regalia.svg", badge("REGALIA", violet, 74));
    write("badge-dark.svg", badge("DARK", cyan, 51));
    write("badge-paper.svg", badge("PAPER", tokens.paper.accent, 60, tokens.paper.bg, tokens.paper.border));
    write("icons/favicon.svg", icon(64));
    const small = [];
    for (const size of [16, 32, 48, 180, 192, 512]) {
      const png = await screenshot(browser, icon(size), size, size, true);
      if (size <= 48) small.push([size, png]);
      else write(`icons/icon-${size}.png`, png);
    }
    write("icons/favicon.ico", ico(small));
    write("icons/icon-maskable-512.png", await screenshot(browser, icon(512, true), 512, 512));
  }
  writeFileSync(resolve(values.output), await screenshot(browser, card({
    title, subtitle, label: "REGALIA / PROJECT", height: 630, lines,
  }), 1200, 630));
} finally {
  await browser.close();
}
