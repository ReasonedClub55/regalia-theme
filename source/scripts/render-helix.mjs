#!/usr/bin/env node
// Draws source/screenshots/helix.png: the real Helix editor with the generated themes, dark and Paper side by side.
// Runs Helix in tmux, captures its exact terminal output (24-bit colors and all) and draws that as HTML.
// Needs Helix (HELIX=/path/to/hx, its runtime next to it or in HELIX_RUNTIME), tmux and Playwright.
//   HELIX=~/helix/hx npm run helix:render
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, cpSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const hx = process.env.HELIX || "hx";
const runtime = process.env.HELIX_RUNTIME || join(dirname(hx), "runtime");
const W = 96, H = 26;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SAMPLE = `"""Regalia sample: a tiny port scanner."""
import os
import socket
from dataclasses import dataclass

TIMEOUT = 0.5  # seconds per port


@dataclass
class Result:
    host: str
    port: int
    open: bool = False


def scan(host: str, ports: list[int]) -> list[Result]:
    results = []
    for port in ports:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(TIMEOUT)
            ok = s.connect_ex((host, port)) == 0
        results.append(Result(host, port, open=ok))
    return results


if __name__ == "__main__":
    for r in scan("127.0.0.1", [22, 80, 443]):
        print(f"{r.host}:{r.port:<5} {'open' if r.open else 'closed'}\\n")
`;

const tmp = mkdtempSync(join(tmpdir(), "regalia-helix-"));
const tmux = (sock, ...a) => execFileSync("tmux", ["-L", sock, ...a], { encoding: "utf8" });

async function capture(theme, keys, sock) {
  const cfg = join(tmp, `cfg-${sock}`, "helix");
  mkdirSync(join(cfg, "themes"), { recursive: true });
  cpSync(join(root, "apps/cli-tools/helix"), join(cfg, "themes"), { recursive: true });
  writeFileSync(join(cfg, "config.toml"), `theme = "${theme}"\n\n[editor]\ntrue-color = true\ncolor-modes = true\ncursorline = true\n\n[editor.indent-guides]\nrender = true\n`);
  const env = `env -i HOME=${tmp} PATH=${process.env.PATH} TERM=xterm-256color XDG_CONFIG_HOME=${join(tmp, `cfg-${sock}`)} HELIX_RUNTIME=${runtime}`;
  tmux(sock, "-f", "/dev/null", "new-session", "-d", "-s", "s", "-x", String(W), "-y", String(H), "-c", join(tmp, "work"), `${env} ${hx} scanner.py`);
  await sleep(2500);
  for (const k of keys) { tmux(sock, "send-keys", "-t", "s", ...k); await sleep(700); }
  await sleep(1500);
  const out = tmux(sock, "capture-pane", "-t", "s", "-p", "-e", "-N");
  tmux(sock, "kill-server");
  return out;
}

// ── ANSI (as tmux captures it) -> HTML ──
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function toHtml(ansi, bgDefault, fgDefault) {
  const lines = ansi.replace(/\n$/, "").split("\n").slice(0, H);
  return lines.map((line) => {
    let st = {}, html = "", col = 0;
    const parts = line.split(/(\x1b\[[0-9;:]*m)/);
    for (const part of parts) {
      const m = part.match(/^\x1b\[([0-9;:]*)m$/);
      if (m) {
        const a = (m[1] || "0").split(";");
        for (let i = 0; i < a.length; i++) {
          const c = a[i];
          if (c === "0" || c === "") st = {};
          else if (c === "1") st.b = 1; else if (c === "2") st.dim = 1; else if (c === "3") st.i = 1;
          else if (c === "4" || /^4:[1-5]$/.test(c)) st.u = c === "4:3" ? "wavy" : c === "4:4" ? "dotted" : c === "4:5" ? "dashed" : "solid";
          else if (c === "4:0" || c === "24") delete st.u;
          else if (c === "7") st.rev = 1; else if (c === "9") st.s = 1;
          else if (c === "22") { delete st.b; delete st.dim; } else if (c === "23") delete st.i; else if (c === "27") delete st.rev; else if (c === "29") delete st.s;
          else if ((c === "38" || c === "48" || c === "58") && a[i + 1] === "2") {
            const hex = "#" + a.slice(i + 2, i + 5).map((v) => Number(v).toString(16).padStart(2, "0")).join("");
            st[c === "38" ? "fg" : c === "48" ? "bg" : "uc"] = hex; i += 4;
          } else if (c === "39") delete st.fg; else if (c === "49") delete st.bg; else if (c === "59") delete st.uc;
        }
        continue;
      }
      if (!part) continue;
      let fg = st.fg || fgDefault, bg = st.bg || bgDefault;
      if (st.rev) [fg, bg] = [bg, fg];
      const css = [`color:${fg}`, `background:${bg}`, st.b && "font-weight:700", st.i && "font-style:italic", st.dim && "opacity:.6",
        (st.u || st.s) && `text-decoration:${[st.u && "underline", st.s && "line-through"].filter(Boolean).join(" ")} ${st.u || "solid"} ${st.uc || fg}`].filter(Boolean).join(";");
      html += `<span style="${css}">${esc(part)}</span>`;
      col += [...part].length;
    }
    if (col < W) html += `<span style="background:${bgDefault}">${" ".repeat(W - col)}</span>`;
    return html;
  }).join("\n");
}

try {
  mkdirSync(join(tmp, "work"));
  writeFileSync(join(tmp, "work", "scanner.py"), SAMPLE);
  for (const f of ["report.md", "ports.toml", "notes.txt"]) writeFileSync(join(tmp, "work", f), "\n");
  const shots = [];
  for (const [theme, label] of [["regalia", "regalia"], ["regalia_paper", "regalia_paper"]]) {
    const pal = Object.fromEntries([...readFileSync(join(root, `apps/cli-tools/helix/${theme}.toml`), "utf8").split("[palette]")[1].matchAll(/^(\S+)\s*=\s*"([^"]+)"/gm)].map((m) => [m[1], m[2]]));
    const code = await capture(theme, [["17gg"], ["w"], ["e"]], `${theme}-a`);
    const pick = await capture(theme, [["Space"], ["f"], ["s", "c", "a"]], `${theme}-b`);
    shots.push({ label, bg: pal.bg, fg: pal.fg, code: toHtml(code, pal.bg, pal.fg), pick: toHtml(pick, pal.bg, pal.fg) });
  }
  const font = pathToFileURL(join(root, "web/fonts/jetbrains-mono-500.woff2")).href;
  const fontB = pathToFileURL(join(root, "web/fonts/jetbrains-mono-700.woff2")).href;
  const page = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:JBM;src:url(${font})}@font-face{font-family:JBM;font-weight:700;src:url(${fontB})}
body{margin:0;background:#0a0a0a;display:flex;gap:24px;padding:24px;font:14px/1.32 JBM,monospace}
.col{display:flex;flex-direction:column;gap:16px}.tag{font:700 12px JBM;letter-spacing:3px;color:#888}
pre{margin:0;padding:10px 12px;font:inherit;white-space:pre;border:1px solid #402848}
</style>${shots.map((s) => `<div class="col"><div class="tag">/// ${s.label.toUpperCase()}</div><pre style="background:${s.bg};color:${s.fg}">${s.code}</pre><pre style="background:${s.bg};color:${s.fg}">${s.pick}</pre></div>`).join("")}`;
  writeFileSync(join(tmp, "page.html"), page);
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
    await tab.goto(pathToFileURL(join(tmp, "page.html")).href);
    await tab.evaluate(() => document.fonts.ready);
    const box = await tab.evaluate(() => { const r = document.body.getBoundingClientRect(); return { w: Math.ceil(document.body.scrollWidth), h: Math.ceil(r.height) }; });
    await tab.setViewportSize({ width: box.w, height: box.h });
    writeFileSync(join(root, "source/screenshots/helix.png"), await tab.screenshot({ fullPage: true }));
    console.log(`source/screenshots/helix.png: ${box.w}x${box.h} @2x`);
  } finally { await browser.close(); }
} finally { rmSync(tmp, { recursive: true, force: true }); }
