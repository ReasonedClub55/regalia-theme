#!/usr/bin/env node
// Regalia GitHub profile: profile.json -> README.md + assets/*.svg (dark and light of each).
// Zero dependencies, Node 18+. Run from the profile repo:
//   node regalia/render.mjs           banner, headers, stack, project cards (stats card left as it is)
//   node regalia/render.mjs --stats   also fetch public numbers from the GitHub API for the stats card
// The workflow in .github/workflows/regalia-profile.yml runs it with --stats once a day and on every push.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

// ── helpers ─────────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
const notch = (x, y, w, h, c) => `M${x} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h}H${x + c}L${x} ${y + h - c}Z`;
const b64 = (file) => readFileSync(join(HERE, file)).toString("base64");
const FONT_FILES = { title: "fonts/rajdhani-700.woff2", mono: "fonts/jetbrains-mono-700.woff2", text: "fonts/jetbrains-mono-500.woff2" };
const FONT_CSS = {
  title: (d) => `@font-face{font-family:RgTitle;font-weight:700;src:url(data:font/woff2;base64,${d})}`,
  mono: (d) => `@font-face{font-family:RgMono;font-weight:700;src:url(data:font/woff2;base64,${d})}`,
  text: (d) => `@font-face{font-family:RgText;font-weight:500;src:url(data:font/woff2;base64,${d})}`,
};
const TITLE = "RgTitle,Rajdhani,system-ui,sans-serif";
const MONO = "RgMono,'JetBrains Mono',ui-monospace,monospace";
const TEXT = "RgText,'JetBrains Mono',ui-monospace,monospace";
const fontCache = {};
const fonts = (...names) => `<style>${names.map((n) => FONT_CSS[n](fontCache[n] ??= b64(FONT_FILES[n]))).join("")}</style>`;
// one line of JetBrains Mono: every glyph is 0.6 em wide
const monoWidth = (s, size, spacing = 0) => [...s].length * (size * 0.6 + spacing);
// Rajdhani Bold advance widths (em), for fitting the name in the banner
const RAJ = { a: .518, b: .526, c: .411, d: .526, e: .494, f: .354, g: .519, h: .523, i: .247, j: .247, k: .472, l: .247, m: .798, n: .523, o: .509, p: .526, q: .518, r: .349, s: .438, t: .353, u: .523, v: .468, w: .696, x: .462, y: .471, z: .449, A: .557, B: .555, C: .538, D: .553, E: .479, F: .45, G: .545, H: .576, I: .267, J: .521, K: .558, L: .449, M: .726, N: .585, O: .552, P: .53, Q: .569, R: .547, S: .539, T: .443, U: .56, V: .521, W: .807, X: .54, Y: .517, Z: .521, 0: .536, 1: .334, 2: .493, 3: .509, 4: .541, 5: .506, 6: .525, 7: .431, 8: .542, 9: .525, "-": .312, _: .372, " ": .2 };
const titleWidth = (s, size) => [...s].reduce((w, c) => w + (RAJ[c] ?? 0.55), 0) * size;
const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
${body.trim()}
</svg>
`;
// motion stays subtle, and stops for anyone who asked their system for less of it
const MOTION = `<style>@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>`;

// split text into at most `lines` lines of `max` characters, ending with an ellipsis if it doesn't fit
export function wrap(text, max, lines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const out = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if ([...next].length <= max) { cur = next; continue; }
    if (cur) out.push(cur);
    cur = [...w].length > max ? [...w].slice(0, max - 1).join("") + "…" : w;
    if (out.length === lines) break;
  }
  if (cur && out.length < lines) out.push(cur);
  if (out.length === lines && out.join(" ").length < words.join(" ").length) {
    const last = [...out[lines - 1]];
    out[lines - 1] = (last.length >= max ? last.slice(0, max - 1).join("") : last.join("")).replace(/[ .,;:]+$/, "") + "…";
  }
  return out;
}

// ── the two looks ───────────────────────────────────────────────────────────
// palette.json is generated from the Regalia tokens: { dark: {...}, light: {...} } with the same keys
export function looks(palette) {
  return ["dark", "light"].map((name) => ({ name, ...palette[name] }));
}

// ── pieces ──────────────────────────────────────────────────────────────────
export function banner(L, profile) {
  const W = 1200, H = 300, x0 = 64;
  const name = profile.user;
  let size = 96;
  const maxName = 720;
  if (titleWidth(name, size) > maxName) size = Math.floor(maxName / titleWidth(name, 1));
  const tagline = wrap(profile.tagline ?? "", 58, 1);
  const tagY = 220;
  const lastW = monoWidth(tagline[tagline.length - 1] ?? "", 20);
  const cursorY = tagY + (tagline.length - 1) * 30 - 17;
  const label = profile.label ?? "REGALIA // OPERATOR";
  const top = tagline.length ? 86 : 112; // no tagline: the label and name sit level with the skull
  return svg(W, H, `${name}${profile.tagline ? ` · ${profile.tagline}` : ""}`, `
${fonts("title", "mono", "text")}
${MOTION}
<style>
.cur{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
.scan{animation:scan 7s linear infinite}@keyframes scan{from{transform:translateY(0)}to{transform:translateY(${H + 60}px)}}
</style>
<defs>
  <linearGradient id="t" x2="1" y2="1"><stop stop-color="${L.accent}"/><stop offset="1" stop-color="${L.signal}"/></linearGradient>
  <linearGradient id="s" x2="0" y2="1"><stop stop-color="${L.signal}" stop-opacity="0"/><stop offset=".5" stop-color="${L.signal}" stop-opacity="${L.name === "dark" ? ".07" : ".06"}"/><stop offset="1" stop-color="${L.signal}" stop-opacity="0"/></linearGradient>
  <pattern id="g" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${L.grid}" stroke-width="1"/></pattern>
  <clipPath id="c"><path d="${notch(0, 0, W, H, 38)}"/></clipPath>
</defs>
<path d="${notch(0, 0, W, H, 38)}" fill="${L.bg}"/>
<g clip-path="url(#c)">
  <rect width="${W}" height="${H}" fill="url(#g)" opacity="${L.name === "dark" ? ".55" : ".8"}"/>
  <rect class="scan" y="-60" width="${W}" height="60" fill="url(#s)"/>
</g>
<path d="${notch(0.5, 0.5, W - 1, H - 1, 38)}" fill="none" stroke="${L.border}"/>
<path d="M${x0} 38h96" stroke="${L.accent}" stroke-width="3"/>
<path d="M${W - 160} ${H - 38}h96" stroke="${L.signal}" stroke-width="3"/>
<path d="M${W - 330} 52h-18v18M${W - 64} 52h18v18M${W - 330} ${H - 52}h-18v-18M${W - 64} ${H - 52}h18v-18" fill="none" stroke="${L.signal}" stroke-width="2"/>
<image href="data:image/png;base64,${b64("skull.png")}" x="${W - 318}" y="58" width="242" height="${H - 116}" preserveAspectRatio="xMidYMid meet"/>
<text x="${x0}" y="${top}" fill="${L.signal}" font-family="${MONO}" font-weight="700" font-size="18" letter-spacing="3">/// ${esc(label)}</text>
<text x="${x0 - 4}" y="${top + 16 + size * 0.72}" fill="url(#t)" font-family="${TITLE}" font-weight="700" font-size="${size}">${esc(name)}</text>
${tagline.map((l, i) => `<text x="${x0}" y="${tagY + i * 30}" fill="${L.muted}" font-family="${TEXT}" font-weight="500" font-size="20">${esc(l)}</text>`).join("\n")}
${tagline.length ? `<rect class="cur" x="${x0 + lastW + 6}" y="${cursorY}" width="11" height="21" fill="${L.signal}"/>` : ""}
<text x="${x0}" y="${H - 34}" fill="${L.dim}" font-family="${MONO}" font-weight="700" font-size="13" letter-spacing="2">VOID-${L.voidHex} // SIGNAL-${L.accentHex}</text>
`);
}

export function header(L, index, title) {
  const W = 1200, H = 64;
  const label = `/// ${title.toUpperCase()}`;
  const idx = String(index).padStart(2, "0");
  const ix = 28, tx = ix + monoWidth(idx, 22) + 18;
  const end = tx + monoWidth(label, 24, 3) + 22;
  return svg(W, H, title, `
${fonts("mono")}
<path d="${notch(0, 10, 12, 44, 4)}" fill="${L.accent}"/>
<text x="${ix}" y="41" fill="${L.dim}" font-family="${MONO}" font-weight="700" font-size="22">${idx}</text>
<text x="${tx}" y="42" font-family="${MONO}" font-weight="700" font-size="24" letter-spacing="3"><tspan fill="${L.signal}">///</tspan><tspan fill="${L.fg}">${esc(label.slice(3))}</tspan></text>
<path d="M${end} 32H${W - 40}l12 -12H${W}" fill="none" stroke="${L.border}" stroke-width="2"/>
<path d="M${W - 40} 32h-64" stroke="${L.signal}" stroke-width="2"/>
`);
}

export function stack(L, items) {
  const W = 1200, h = 40, gap = 12, size = 16, sp = 1;
  const set = L.cool ?? L.cycle;
  let x = 0, y = 0;
  const chips = items.map((label, i) => {
    const text = String(label).toUpperCase();
    const w = Math.ceil(30 + monoWidth(text, size, sp));
    if (x && x + w > W) { x = 0; y += h + gap; }
    const c = { x, y, w, text, color: set[i % set.length] };
    x += w + gap;
    return c;
  });
  const H = (chips.length ? y + h : 0) + 18; // room below, before the next header
  return svg(W, H, `Stack: ${items.join(", ")}`, `
${fonts("mono")}
${chips.map((c) => `<g transform="translate(${c.x} ${c.y + 1})"><path d="${notch(0, 0, c.w, h, 8)}" fill="${L.panel}" stroke="${L.border}"/><path d="M0 0h5v${h - 8}l-5 -5Z" fill="${c.color}"/><text x="18" y="26" fill="${c.color}" font-family="${MONO}" font-weight="700" font-size="${size}" letter-spacing="${sp}">${esc(c.text)}</text></g>`).join("\n")}
`);
}

export function project(L, user, p) {
  const W = 590, H = 180;
  const lines = wrap(p.description ?? "", 52, 2);
  const sq = L.cool ?? L.cycle;
  return svg(W, H, `${p.repo}${p.description ? `: ${p.description}` : ""}`, `
${fonts("title", "mono", "text")}
<path d="${notch(1, 1, W - 2, H - 2, 18)}" fill="${L.panel}" stroke="${L.border}" stroke-width="2"/>
<path d="M1 1h80" stroke="${L.accent}" stroke-width="4"/>
<text x="28" y="44" fill="${L.signal}" font-family="${MONO}" font-weight="700" font-size="14" letter-spacing="2">/// ${esc(user.toUpperCase())} / REPO</text>
<text x="26" y="86" fill="${L.strong}" font-family="${TITLE}" font-weight="700" font-size="38">${esc(p.repo)}</text>
${lines.map((l, i) => `<text x="28" y="${118 + i * 24}" fill="${L.muted}" font-family="${TEXT}" font-weight="500" font-size="16">${esc(l)}</text>`).join("\n")}
${sq.map((c, i) => `<rect x="${W - 28 - (sq.length - i) * 18}" y="34" width="14" height="14" fill="${c}"/>`).join("")}
<path d="M${W - 40} ${H - 26}h14v-14" fill="none" stroke="${L.signal}" stroke-width="2"/>
`);
}

const fmt = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));
export function statsCard(L, stats) {
  const W = 1200, H = 230;
  const tiles = stats
    ? [["PUBLIC REPOS", fmt(stats.repos)], ["STARS", fmt(stats.stars)], ["FOLLOWERS", fmt(stats.followers)], ["ON GITHUB SINCE", stats.since]]
    : [["PUBLIC REPOS", "--"], ["STARS", "--"], ["FOLLOWERS", "--"], ["ON GITHUB SINCE", "--"]];
  const tw = 150, tg = 14, tx = 28;
  const lx = tx + 4 * (tw + tg) + 22, lw = W - lx - 28;
  const langs = stats?.languages ?? [];
  let bar = "", legend = "";
  if (langs.length) {
    let x = lx;
    bar = langs.map((g, i) => {
      const w = i === langs.length - 1 ? lx + lw - x : Math.max(2, Math.round((lw * g.share) / 100));
      const r = `<rect x="${x}" y="88" width="${w}" height="16" fill="${L.cycle[i % L.cycle.length]}"/>`;
      x += w;
      return r;
    }).join("");
    legend = langs.map((g, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = lx + col * Math.floor(lw / 2), y = 140 + row * 30;
      return `<rect x="${x}" y="${y - 12}" width="12" height="12" fill="${L.cycle[i % L.cycle.length]}"/><text x="${x + 20}" y="${y}" fill="${L.fg}" font-family="${TEXT}" font-weight="500" font-size="15">${esc(g.name)} <tspan fill="${L.dim}">${g.share.toFixed(1)}%</tspan></text>`;
    }).join("\n");
  } else {
    bar = `<rect x="${lx}" y="88" width="${lw}" height="16" fill="none" stroke="${L.border}" stroke-dasharray="6 6"/>`;
    const note = wrap(stats ? "No language data yet." : "Filled in by the regalia-profile workflow on its first run.", Math.floor(lw / 9), 2);
    legend = note.map((l, i) => `<text x="${lx}" y="${146 + i * 24}" fill="${L.dim}" font-family="${TEXT}" font-weight="500" font-size="15">${esc(l)}</text>`).join("\n");
  }
  return svg(W, H, stats ? `GitHub stats: ${stats.repos} public repo${stats.repos === 1 ? "" : "s"}, ${stats.stars} star${stats.stars === 1 ? "" : "s"}, ${stats.followers} follower${stats.followers === 1 ? "" : "s"}` : "GitHub stats (waiting for the first workflow run)", `
${fonts("title", "mono", "text")}
<path d="${notch(1, 1, W - 2, H - 2, 24)}" fill="${L.bg}" stroke="${L.border}" stroke-width="2"/>
${tiles.map(([k, v], i) => {
  const x = tx + i * (tw + tg);
  return `<g transform="translate(${x} 40)"><path d="${notch(0, 0, tw, 150, 10)}" fill="${L.panel}" stroke="${L.border}"/><path d="M0 0h40" stroke="${L.cycle[i]}" stroke-width="3"/><text x="16" y="34" fill="${L.dim}" font-family="${MONO}" font-weight="700" font-size="12" letter-spacing="1">${k}</text><text x="14" y="112" fill="${stats ? L.cycle[i] : L.faint}" font-family="${TITLE}" font-weight="700" font-size="${[...String(v)].length > 4 ? 48 : 58}">${esc(v)}</text></g>`;
}).join("\n")}
<text x="${lx}" y="66" fill="${L.signal}" font-family="${MONO}" font-weight="700" font-size="14" letter-spacing="2">/// TOP LANGUAGES <tspan fill="${L.dim}">BY CODE IN PUBLIC REPOS</tspan></text>
${bar}
${legend}
`);
}

export function footer(L, user) {
  const W = 1200, H = 44;
  const text = "REGALIA // THEMED WITH github.com/ReasonedClub55/regalia-theme";
  return svg(W, H, "Regalia", `
${fonts("mono")}
<path d="M0 22H${W - monoWidth(text, 12, 2) - 40}" stroke="${L.border}" stroke-width="2"/>
<path d="M0 22h48" stroke="${L.accent}" stroke-width="2"/>
<text x="${W}" y="27" text-anchor="end" fill="${L.dim}" font-family="${MONO}" font-weight="700" font-size="12" letter-spacing="2">${esc(text)}</text>
`);
}

// ── stats from the GitHub API (public data only) ────────────────────────────
export async function fetchStats(user, { token, hide = [], fetchImpl = fetch } = {}) {
  const get = async (path) => {
    const r = await fetchImpl(`https://api.github.com${path}`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "regalia-profile", "x-github-api-version": "2022-11-28", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    if (!r.ok) throw new Error(`GitHub API ${path}: HTTP ${r.status}`);
    return r.json();
  };
  const u = await get(`/users/${encodeURIComponent(user)}`);
  let repos = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await get(`/users/${encodeURIComponent(user)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  repos = repos.filter((r) => !r.fork && !r.private);
  const bytes = {};
  for (const r of repos.slice(0, 40)) {
    for (const [lang, n] of Object.entries(await get(`/repos/${encodeURIComponent(user)}/${encodeURIComponent(r.name)}/languages`))) {
      if (!hide.includes(lang)) bytes[lang] = (bytes[lang] ?? 0) + n;
    }
  }
  return {
    repos: u.public_repos ?? repos.length,
    stars: repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0),
    followers: u.followers ?? 0,
    since: String(u.created_at ?? "").slice(0, 4) || "--",
    languages: topLanguages(bytes),
  };
}
export function topLanguages(bytes, n = 6) {
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  if (!total) return [];
  const sorted = Object.entries(bytes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = sorted.slice(0, n - 1);
  const rest = sorted.slice(n - 1).reduce((s, [, v]) => s + v, 0);
  if (sorted.length === n) top.push(sorted[n - 1]);
  else if (rest) top.push(["Other", rest]);
  return top.map(([name, v]) => ({ name, share: Math.round((v / total) * 1000) / 10 }));
}

// ── README ──────────────────────────────────────────────────────────────────
const pic = (base, alt, attrs = 'width="100%"', dir = "assets/") =>
  `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${dir}${base}-dark.svg">\n  <img alt="${esc(alt)}" src="${dir}${base}-light.svg" ${attrs}>\n</picture>`;
// the stats card lives on the profile repository's own "stats" branch, which the workflow replaces with one fresh
// commit each time: main keeps only your commits, and the README loads the card from there
export const statsBase = (user) => `https://raw.githubusercontent.com/${user}/${user}/stats/`;
export function sections(profile) {
  const s = [];
  if (profile.about?.length) s.push(["about", "About"]);
  if (profile.stack?.length) s.push(["stack", "Stack"]);
  if (profile.projects?.length) s.push(["projects", "Projects"]);
  if (profile.stats !== false) s.push(["stats", "Signal"]);
  if (profile.links?.length) s.push(["links", "Links"]);
  return s;
}
export function readme(profile) {
  const user = profile.user;
  const out = [`<!-- Generated by regalia/render.mjs from profile.json: edit profile.json, not this file. -->`, "", pic("banner", `${user}${profile.tagline ? ` · ${profile.tagline}` : ""}`), ""];
  for (const [slug, title] of sections(profile)) {
    out.push(pic(`header-${slug}`, title), "");
    if (slug === "about") out.push(...profile.about, "");
    if (slug === "stack") out.push(pic("stack", `Stack: ${profile.stack.join(", ")}`), "");
    if (slug === "projects") {
      out.push(`<p>`);
      for (const p of profile.projects) {
        out.push(`<a href="https://github.com/${user}/${p.repo}">${pic(`project-${p.repo}`, p.description ? `${p.repo}: ${p.description}` : p.repo, 'width="49%"').replace(/\n\s*/g, "")}</a>`);
      }
      out.push(`</p>`, "");
    }
    if (slug === "stats") out.push(pic("stats", "GitHub stats", undefined, statsBase(user)), "");
    if (slug === "links") out.push(profile.links.map((l) => `[**${l.label}**](${l.url})`).join(" &nbsp;·&nbsp; "), "");
  }
  out.push(pic("footer", "Regalia"), "");
  return out.join("\n");
}

// ── checking profile.json ───────────────────────────────────────────────────
export function validate(profile) {
  const errs = [];
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(profile.user ?? "")) errs.push("user: your GitHub username");
  for (const k of ["about", "stack", "projects", "links"]) if (profile[k] !== undefined && !Array.isArray(profile[k])) errs.push(`${k}: a list`);
  for (const p of profile.projects ?? []) if (!/^[A-Za-z0-9._-]+$/.test(p?.repo ?? "")) errs.push(`projects: "${p?.repo}" is not a repository name`);
  for (const l of profile.links ?? []) if (!l?.label || !/^https:\/\//.test(l?.url ?? "")) errs.push("links: each needs a label and an https:// url");
  if (errs.length) throw new Error("profile.json:\n  " + errs.join("\n  "));
  return profile;
}

// ── everything, as { "relative/path": content } ─────────────────────────────
export function renderAll(profile, palette) {
  validate(profile);
  const files = { "README.md": readme(profile) };
  const secs = sections(profile);
  for (const L of looks(palette)) {
    const n = L.name;
    files[`assets/banner-${n}.svg`] = banner(L, profile);
    secs.forEach(([slug, title], i) => { files[`assets/header-${slug}-${n}.svg`] = header(L, i + 1, title); });
    if (profile.stack?.length) files[`assets/stack-${n}.svg`] = stack(L, profile.stack);
    for (const p of profile.projects ?? []) files[`assets/project-${p.repo}-${n}.svg`] = project(L, profile.user, p);
    files[`assets/footer-${n}.svg`] = footer(L, profile.user);
  }
  return files;
}
// the stats branch: the card in both looks (stats null: the "waiting" card)
export function renderStats(palette, stats) {
  return Object.fromEntries(looks(palette).map((L) => [`stats-${L.name}.svg`, statsCard(L, stats)]));
}

// ── command line ────────────────────────────────────────────────────────────
//   node regalia/render.mjs              README.md and assets/, from profile.json (commit these)
//   node regalia/render.mjs --stats DIR  fetch the numbers and write the stats card into DIR (for the stats branch)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = dirname(HERE);
  const profile = JSON.parse(readFileSync(join(root, "profile.json"), "utf8"));
  const palette = JSON.parse(readFileSync(join(HERE, "palette.json"), "utf8"));
  const at = process.argv.indexOf("--stats");
  const write = (dir, files) => {
    for (const [rel, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, rel)), { recursive: true });
      writeFileSync(join(dir, rel), content);
    }
    return Object.keys(files).length;
  };
  if (at === -1) {
    console.log(`regalia profile: ${write(root, renderAll(profile, palette))} files`);
  } else {
    const dir = process.argv[at + 1];
    if (!dir || dir.startsWith("--")) {
      console.error("usage: node regalia/render.mjs --stats DIR");
      process.exit(2);
    }
    validate(profile);
    try {
      const stats = await fetchStats(profile.user, { token: process.env.GITHUB_TOKEN, hide: profile.hideLanguages ?? [] });
      write(dir, renderStats(palette, stats));
      console.log(`regalia stats card for ${profile.user}: ${dir}`);
    } catch (e) {
      console.error(`stats not drawn: ${e.message}`);
      process.exit(1);
    }
  }
}
