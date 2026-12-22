// Checks for the Windows Terminal HUD pack. Run: node source/tests/wt-hud.test.mjs   (or: npm run test:hud)
// Guards what a rebuild could break: the generated shader, the installer switch, and the tab-title hooks.
// If glslangValidator is installed the shader is also compiled as HLSL (Windows Terminal itself uses fxc, ps_4_0).
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name}\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`); }
};
const read = (f) => readFileSync(f, "utf8");

const hlsl = read("windows/terminal/hud.hlsl");
eq("shader: no unfilled {{tokens}}", /\{\{/.test(hlsl), false);
eq("shader: Windows Terminal entry point", /float4\s+main\(\s*float4\s+\w+\s*:\s*SV_POSITION\s*,\s*float2\s+\w+\s*:\s*TEXCOORD\s*\)\s*:\s*SV_TARGET/.test(hlsl), true);
for (const s of ["Texture2D shaderTexture", "SamplerState samplerState", "cbuffer PixelShaderSettings", "float Time", "float Scale", "float2 Resolution", "float4 Background"])
  eq(`shader: declares ${s}`, hlsl.replace(/[ \t]+/g, " ").includes(s), true);
for (const sw of ["RG_FRAME", "RG_GRID", "RG_EDGE_GLOW", "RG_TEXT_GLOW", "RG_SCANLINES", "RG_SWEEP"])
  eq(`shader: has #define ${sw}`, new RegExp(`^#define ${sw}\\s+[01]\\b`, "m").test(hlsl), true);
eq("shader: sweep (the only per-frame animation) is off by default", /^#define RG_SWEEP\s+0\b/m.test(hlsl), true);
// Windows Terminal applies "padding" as a margin outside the shader's canvas, so the text grid starts at (0,0):
// the frame must hug the canvas edge, and any gap between frame and text comes from shifting the text by whole pixels.
eq("shader: text inset switches are whole pixels", /^#define RG_INSET_X\s+\d+\b/m.test(hlsl) && /^#define RG_INSET_Y\s+\d+\b/m.test(hlsl), true);
// What the shift adds at the top and left is cut off at the bottom and right, where the last row and column often end.
eq("shader: the shift never cuts off the last row", /^#define RG_INSET_Y\s+0\b/m.test(hlsl) && +hlsl.match(/^#define RG_INSET_X\s+(\d+)/m)[1] <= 2, true);
eq("shader: the frame is drawn behind the text", (hlsl.match(/stroke\((d, s\) \* 0\.55|br, 2\.0 \* s\)) \* bg\)/g) || []).length, 2);
eq("shader: text read from the shifted coordinate (glow too)", /float2 shift = round\(/.test(hlsl) && !/Sample\(samplerState, tex\b/.test(hlsl), true);
eq("shader: frame on the canvas edge, not inset into the text", /float m = 0\.5 \+ 0\.5 \* s;/.test(hlsl), true);
for (const c of ["VIOLET", "CYAN", "STEEL"])
  eq(`shader: ${c} is a filled float3`, new RegExp(`static const float3 ${c}\\s*= float3\\([01]\\.\\d{4}, [01]\\.\\d{4}, [01]\\.\\d{4}\\);`).test(hlsl), true);
eq("shader: ASCII only (fxc chokes on some encodings)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(hlsl), true);

let glslang = null;
try { execFileSync("glslangValidator", ["--version"], { stdio: "ignore" }); glslang = true; } catch { glslang = false; }
if (glslang) {
  const dir = mkdtempSync(join(tmpdir(), "rg-hud-"));
  try {
    execFileSync("glslangValidator", ["-D", "-V", "-S", "frag", "-e", "main", "--auto-map-bindings", "--auto-map-locations",
      "windows/terminal/hud.hlsl", "-o", join(dir, "hud.spv")], { stdio: "pipe" });
    eq("shader: compiles as HLSL (glslang)", true, true);
  } catch (e) {
    eq("shader: compiles as HLSL (glslang)", String(e.stdout || e.message).trim(), "");
  } finally { rmSync(dir, { recursive: true, force: true }); }
} else console.log("skip: glslangValidator not installed, shader compile not checked");

const inst = read("windows/setup/terminal.ps1");
eq("terminal.ps1: has -WindowsTerminalHud switch", /\[switch\]\$WindowsTerminalHud/.test(inst), true);
eq("terminal.ps1: HUD fragment sets pixelShaderPath", inst.includes("experimental.pixelShaderPath") && inst.includes("hud.hlsl"), true);
eq("terminal.ps1: HUD profile padding is a margin around the frame", inst.includes("'padding'                      = '12, 10'"), true);
eq("terminal.ps1: ASCII only (PowerShell 5.1 reads BOM-less files as ANSI)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(inst), true);
// Windows PowerShell 5.1 + $ErrorActionPreference = 'Stop' turns a program's redirected stderr (e.g. a Node warning
// from code.cmd) into a fatal error. Every redirect of a program's output must go through Invoke-Native.
const outside = inst.replace(/function Invoke-Native \{[\s\S]*?\n\}\n/, "");
eq("terminal.ps1: no stderr redirects outside Invoke-Native", outside.split("\n").filter((l) => /(2>\s*\$null|\*>\s*\$null|2>&1)/.test(l)), []);
eq("terminal.ps1: VS Code / bat / git / wsl go through Invoke-Native", ["Invoke-Native $ed", "Invoke-Native $batExe.Source @('cache'", "Invoke-Native git", "Invoke-Native wsl.exe"].every((x) => inst.includes(x)), true);
const patch = read("windows/setup/patch-windows-terminal.ps1");
eq("patch-windows-terminal.ps1: ASCII, PowerShell 7, called from terminal.ps1 (in-process or via pwsh)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(patch) && patch.startsWith("#Requires -Version 7") && inst.includes("'patch-windows-terminal.ps1'") && inst.includes("Invoke-Native $pwsh.Source"), true);

for (const f of ["apps/terminal/shell/regalia.ps1", "source/terminal/regalia.ps1"]) {
  const ps = read(f);
  eq(`${f}: tab title only inside Windows Terminal`, /\$env:WT_SESSION/.test(ps) && /REGALIA_TITLE -ne '0'/.test(ps), true);
  eq(`${f}: prompt wrapper does not nest on re-source`, /notmatch 'Update-RegaliaTitle'/.test(ps), true);
  eq(`${f}: ASCII only`, /^[\x09\x0a\x0d\x20-\x7e]*$/.test(ps), true);
}
const sh = read("apps/terminal/shell/regalia.sh");
eq("regalia.sh: tab title via OSC 0 when WT_SESSION is set", /WT_SESSION/.test(sh) && sh.includes("\\033]0;") && /REGALIA_TITLE/.test(sh), true);

// The empty row under the prompt: down three rows (scrolling if needed) and back up, but not inside tmux.
if (process.platform !== "win32" && spawnSync("bash", ["--version"]).status === 0) {
  const gap = (env) => spawnSync("bash", ["--noprofile", "--norc", "-ic", '. apps/terminal/shell/regalia.sh; case "$PROMPT_COMMAND" in *_rg_gap*) _rg_gap ;; esac'],
    { encoding: "utf8", env: { ...process.env, TMUX: "", REGALIA_TITLE: "0", ...env } }).stdout;
  eq("regalia.sh: keeps an empty row under the prompt in Windows Terminal", gap({ WT_SESSION: "x" }), "\x1bD\x1bD\x1bD\x1b[3A");
  eq("regalia.sh: no empty row inside tmux", gap({ WT_SESSION: "x", TMUX: "/tmp/x,1,0" }), "");
}
eq("regalia.ps1: keeps an empty row under the prompt", read("apps/terminal/shell/regalia.ps1").includes('[Console]::Write("${rgEsc}D${rgEsc}D${rgEsc}D${rgEsc}[3A")'), true);

// A folder name can hold escape codes, which a terminal would act on (OSC 52 writes the clipboard). Stand in such a
// folder and look at what each shell really sends. Windows does not allow these names, so Linux and macOS only.
if (process.platform !== "win32") {
  const tmp = mkdtempSync(join(tmpdir(), "regalia-title-")), home = join(tmp, "home");
  const bad = join(tmp, "loot\x07\x1b]52;c;ZXZpbA==\x07"), good = join(tmp, "caf\u00e9 (1)");
  for (const d of [home, bad, good]) mkdirSync(d);
  const env = { ...process.env, HOME: home, WT_SESSION: "x", LC_ALL: "C.UTF-8" };
  const has = (c) => spawnSync(c, ["--version"]).status === 0;
  const out = (cmd, args, cwd, more) => spawnSync(cmd, args, { cwd, env: { ...env, ...more }, encoding: "utf8" }).stdout;
  for (const s of ["bash", "zsh"].filter(has)) {
    const title = (cwd) => out(s, ["-c", '. "$1"; _rg_title', s, join(process.cwd(), "apps/terminal/shell/regalia.sh")], cwd, { REGALIA_NO_PROMPT: "1" });
    eq(`regalia.sh (${s}): escape codes in a folder name stay out of the tab title`, /^\x1b\]0;loot\]52;c;ZXZpbA== \/\/ [^\x00-\x1f]*\x07$/.test(title(bad)), true);
    eq(`regalia.sh (${s}): an ordinary folder name is untouched`, title(good).startsWith("\x1b]0;caf\u00e9 (1) // "), true);
  }
  if (has("pwsh") && !has("starship")) {   // with Starship the prompt is not ours
    const prompt = (cwd) => out("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `. '${join(process.cwd(), "apps/terminal/shell/regalia.ps1")}'; [Console]::Out.Write((& $global:RegaliaInnerPrompt))`], cwd);
    eq("regalia.ps1: escape codes in a folder name stay out of the built-in prompt", /loot\]52;c;ZXZpbA== /.test(prompt(bad)), true);
    eq("regalia.ps1: an ordinary folder name is untouched", prompt(good).includes("caf\u00e9 (1) "), true);
  }
  rmSync(tmp, { recursive: true, force: true });
}
for (const f of ["apps/terminal/shell/regalia.ps1", "source/terminal/regalia.ps1"])
  eq(`${f}: strips control characters from the title and the built-in prompt`, (read(f).match(/-replace '\\p\{Cc\}', ''/g) || []).length, 2);

eq("windows/README.md: documents -WindowsTerminalHud", read("windows/README.md").includes("-WindowsTerminalHud"), true);
for (const f of ["README.md", "windows/README.md"]) eq(`${f}: shows the HUD screenshot`, read(f).includes("source/screenshots/windows-terminal-hud.png"), true);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
