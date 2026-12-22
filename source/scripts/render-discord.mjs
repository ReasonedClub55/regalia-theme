#!/usr/bin/env node
// Renders apps/discord/avatars/*.png (256 px, what Discord shows) from apps/discord/avatars/src/*.svg, and draws
// source/screenshots/discord-embeds.png: real payloads from the Python sender, laid out the way Discord shows them.
// Needs Playwright and python3. The sample machines are made up.
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const av = join(root, "apps/discord/avatars");
const browser = await chromium.launch();
try {
  // ── avatars ──
  const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  const svgs = readdirSync(join(av, "src")).filter((f) => f.endsWith(".svg")).sort();
  for (const f of svgs) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${readFileSync(join(av, "src", f), "utf8")}`);
    writeFileSync(join(av, f.replace(/\.svg$/, ".png")), await page.screenshot({ clip: { x: 0, y: 0, width: 256, height: 256 } }));
  }
  console.log(`apps/discord/avatars: ${svgs.length} PNGs`);

  // ── preview ──
  const tmp = mkdtempSync(join(tmpdir(), "regalia-discord-"));
  const log = join(tmp, "scan.log");
  writeFileSync(log, "nmap 7.95 starting\nscanning 24 hosts\nwarn: 2 hosts did not answer ping\nERROR: smb share on .14 refused the login\nreport written ok\n");
  const sample = (env, args) => JSON.parse(execFileSync("python3", [join(root, "apps/discord/regalia_discord.py"), ...args, "--dry-run"], {
    env: { ...process.env, REGALIA_DISCORD_AVATARS: pathToFileURL(av).href, REGALIA_DISCORD_NOW: "2026-12-11T06:14:00Z", ...env },
  }).toString());
  const msgs = [
    sample({ REGALIA_MACHINE: "kali-box", REGALIA_MACHINE_KIND: "laptop", REGALIA_MACHINE_COLOR: "violet" },
      ["-l", "fail", "-t", "Nightly scan found problems", "-d", "24 hosts scanned, 1 refused the login.", "-f", "Hosts=24", "-f", "Open ports=61", "-k", "scan", "-n", "nightly-scan", "--log", log, "--lines", "5", "--took", "754"]),
    sample({ REGALIA_MACHINE: "win-desktop", REGALIA_MACHINE_KIND: "desktop", REGALIA_MACHINE_COLOR: "cyan" },
      ["-l", "ok", "-t", "Backup finished", "-d", "Documents and projects copied to the NAS.", "-f", "Files=412", "-f", "Size=3.1 GB", "-f", "Changed=27", "-k", "backup", "-n", "backup", "--took", "192"]),
    sample({ REGALIA_MACHINE: "pi-node", REGALIA_MACHINE_KIND: "pi", REGALIA_MACHINE_COLOR: "green" },
      ["-l", "warn", "-t", "Disk almost full", "-d", "/srv is at 91%.", "-f", "Free=2.7 GB", "-k", "monitor", "-n", "disk-watch"]),
    sample({ REGALIA_MACHINE: "vps", REGALIA_MACHINE_KIND: "cloud", REGALIA_MACHINE_COLOR: "orange" },
      ["-l", "start", "-t", "Deploy started", "-d", "Rolling out build 418.", "-k", "deploy", "-n", "deploy"]),
  ];
  rmSync(tmp, { recursive: true, force: true });

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // Discord's own colors for ```ansi blocks
  const ANSI = { 31: "#dc322f", 32: "#859900", 33: "#b58900", 36: "#2aa198", 35: "#d33682", 34: "#268bd2" };
  const md = (s) => {
    const block = s.match(/^```ansi\n([\s\S]*)\n```$/);
    if (block) return `<pre>${block[1].split("\n").map((l) => {
      const m = l.match(/^\x1b\[(\d+)m(.*)\x1b\[0m$/);
      return m ? `<span style="color:${ANSI[m[1]]}">${esc(m[2])}</span>` : esc(l);
    }).join("\n")}</pre>`;
    return esc(s).replace(/\n/g, "<br>");
  };
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  const msg = (p) => {
    const e = p.embeds[0];
    const fields = (e.fields || []).map((f) => `<div class="f ${f.inline ? "in" : "wide"}"><b>${esc(f.name)}</b><div>${md(f.value)}</div></div>`).join("");
    return `<div class="msg"><img class="av" src="${p.avatar_url}"><div class="body">
      <div class="who"><span class="name">${esc(p.username)}</span><span class="app">APP</span><span class="time">Today at 1:14 AM</span></div>
      <div class="embed" style="border-color:${hex(e.color)}">
        <div class="author"><img src="${e.author.icon_url}">${esc(e.author.name)}</div>
        <div class="title">${esc(e.title)}</div>
        ${e.description ? `<div class="desc">${md(e.description)}</div>` : ""}
        ${fields ? `<div class="fields">${fields}</div>` : ""}
        <div class="foot">${esc(e.footer.text)} • Today at 1:14 AM</div>
      </div></div></div>`;
  };
  const sheet = readdirSync(av).filter((f) => f.endsWith(".png"));
  const scripts = sheet.filter((f) => f.startsWith("script-"));
  const machines = ["desktop", "laptop", "server", "pi", "vm", "cloud"].map((k) => `machine-${k}-violet.png`);
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; background: #313338; color: #dbdee1; font: 16px/1.375 "gg sans", "Noto Sans", "Helvetica Neue", Arial, sans-serif; width: 1100px; }
    .chan { padding: 14px 20px; border-bottom: 1px solid #26272b; font-weight: 600; color: #f2f3f5; } .chan span { color: #80848e; margin-right: 6px; }
    .msg { display: flex; gap: 16px; padding: 10px 20px 6px; } .av { width: 40px; height: 40px; border-radius: 50%; flex: none; }
    .who { display: flex; align-items: center; gap: 6px; } .name { color: #f2f3f5; font-weight: 600; }
    .app { background: #5865f2; color: #fff; font-size: 10px; font-weight: 700; padding: 1px 4px; border-radius: 3px; } .time { color: #949ba4; font-size: 12px; margin-left: 2px; }
    .embed { margin-top: 4px; max-width: 520px; background: #2b2d31; border-left: 4px solid; border-radius: 4px; padding: 8px 16px 16px 12px; }
    .author { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #f2f3f5; margin-top: 8px; } .author img { width: 24px; height: 24px; border-radius: 50%; }
    .title { margin-top: 8px; font-weight: 600; color: #f2f3f5; } .desc { margin-top: 8px; font-size: 14px; }
    .fields { display: flex; flex-wrap: wrap; gap: 8px 0; margin-top: 8px; font-size: 14px; } .f { min-width: 33%; } .f.wide { width: 100%; } .f b { color: #f2f3f5; display: block; margin-bottom: 2px; }
    pre { margin: 4px 0 0; background: #1e1f22; border: 1px solid #1e1f22; border-radius: 4px; padding: 7px; font: 13px/1.4 Consolas, "JetBrains Mono", monospace; white-space: pre-wrap; color: #b5bac1; }
    .foot { margin-top: 8px; font-size: 12px; color: #b5bac1; }
    .sheet { padding: 18px 20px 24px; border-top: 1px solid #26272b; margin-top: 10px; } .sheet h4 { margin: 0 0 10px; color: #949ba4; font-size: 12px; letter-spacing: .04em; }
    .row { display: flex; gap: 14px; margin-bottom: 16px; flex-wrap: wrap; } .row figure { margin: 0; text-align: center; font-size: 12px; color: #949ba4; width: 72px; } .row img { width: 64px; height: 64px; border-radius: 50%; display: block; margin: 0 auto 4px; }
  </style><div class="chan"><span>#</span>alerts</div>${msgs.map(msg).join("")}
  <div class="sheet"><h4>SCRIPT AVATARS (the message's picture)</h4><div class="row">${scripts.map((f) => `<figure><img src="${pathToFileURL(join(av, f)).href}">${f.slice(7, -4)}</figure>`).join("")}</div>
  <h4>MACHINE ICONS (next to the author line), each in 7 colors</h4><div class="row">${machines.map((f) => `<figure><img src="${pathToFileURL(join(av, f)).href}">${f.split("-")[1]}</figure>`).join("")}${["cyan", "cerulean", "green", "yellow", "orange", "red"].map((c) => `<figure><img src="${pathToFileURL(join(av, `machine-server-${c}.png`)).href}">server · ${c}</figure>`).join("")}</div></div>`;
  const dir = mkdtempSync(join(tmpdir(), "regalia-discord-page-"));
  writeFileSync(join(dir, "p.html"), html);
  const tab = await browser.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 2 });
  await tab.goto(pathToFileURL(join(dir, "p.html")).href, { waitUntil: "load" });
  const h = await tab.evaluate(() => document.body.scrollHeight);
  await tab.setViewportSize({ width: 1100, height: h });
  writeFileSync(join(root, "source/screenshots/discord-embeds.png"), await tab.screenshot({ fullPage: true }));
  rmSync(dir, { recursive: true, force: true });
  console.log(`source/screenshots/discord-embeds.png: 1100x${h} @2x`);
} finally {
  await browser.close();
}
