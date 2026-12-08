// Checks for the Windows Terminal HUD pack. Run: node tests/wt-hud.test.mjs   (or: npm run test:hud)
// Guards what a rebuild could break: the generated shader, the installer switch, and the tab-title hooks.
// If glslangValidator is installed the shader is also compiled as HLSL (Windows Terminal itself uses fxc, ps_4_0).
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name}\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`); }
};
const read = (f) => readFileSync(f, "utf8");

const hlsl = read("terminal/emulators/windows-terminal-hud.hlsl");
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
      "terminal/emulators/windows-terminal-hud.hlsl", "-o", join(dir, "hud.spv")], { stdio: "pipe" });
    eq("shader: compiles as HLSL (glslang)", true, true);
  } catch (e) {
    eq("shader: compiles as HLSL (glslang)", String(e.stdout || e.message).trim(), "");
  } finally { rmSync(dir, { recursive: true, force: true }); }
} else console.log("skip: glslangValidator not installed, shader compile not checked");

const inst = read("terminal/install.ps1");
eq("install.ps1: has -WindowsTerminalHud switch", /\[switch\]\$WindowsTerminalHud/.test(inst), true);
eq("install.ps1: HUD fragment sets pixelShaderPath", inst.includes("experimental.pixelShaderPath") && inst.includes("windows-terminal-hud.hlsl"), true);
eq("install.ps1: HUD profile padding is a margin around the frame", inst.includes("'padding'                      = '12, 10'"), true);
eq("install.ps1: ASCII only (PowerShell 5.1 reads BOM-less files as ANSI)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(inst), true);
// Windows PowerShell 5.1 + $ErrorActionPreference = 'Stop' turns a program's redirected stderr (e.g. a Node warning
// from code.cmd) into a fatal error. Every redirect of a program's output must go through Invoke-Native.
const outside = inst.replace(/function Invoke-Native \{[\s\S]*?\n\}\n/, "");
eq("install.ps1: no stderr redirects outside Invoke-Native", outside.split("\n").filter((l) => /(2>\s*\$null|\*>\s*\$null|2>&1)/.test(l)), []);
eq("install.ps1: VS Code / bat / git / wsl go through Invoke-Native", ["Invoke-Native $ed", "Invoke-Native $batExe.Source @('cache'", "Invoke-Native git", "Invoke-Native wsl.exe"].every((x) => inst.includes(x)), true);
const patch = read("terminal/patch-windows-terminal.ps1");
eq("patch-windows-terminal.ps1: ASCII, PowerShell 7, called from install.ps1 (in-process or via pwsh)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(patch) && patch.startsWith("#Requires -Version 7") && inst.includes("'patch-windows-terminal.ps1'") && inst.includes("Invoke-Native $pwsh.Source"), true);

for (const f of ["terminal/shell/regalia.ps1", "src/terminal/regalia.ps1"]) {
  const ps = read(f);
  eq(`${f}: tab title only inside Windows Terminal`, /\$env:WT_SESSION/.test(ps) && /REGALIA_TITLE -ne '0'/.test(ps), true);
  eq(`${f}: prompt wrapper does not nest on re-source`, /notmatch 'Update-RegaliaTitle'/.test(ps), true);
  eq(`${f}: ASCII only`, /^[\x09\x0a\x0d\x20-\x7e]*$/.test(ps), true);
}
const sh = read("terminal/shell/regalia.sh");
eq("regalia.sh: tab title via OSC 0 when WT_SESSION is set", /WT_SESSION/.test(sh) && sh.includes("\\033]0;") && /REGALIA_TITLE/.test(sh), true);

for (const f of ["README.md", "terminal/README.md"]) eq(`${f}: documents -WindowsTerminalHud`, read(f).includes("-WindowsTerminalHud"), true);
eq("terminal/README.md: shows the HUD screenshot", read("terminal/README.md").includes("windows-terminal-hud.png"), true);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
