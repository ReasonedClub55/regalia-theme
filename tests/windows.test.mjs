// Checks for desktop/windows/* and desktop/install.ps1 (Windows 11 desktop theme).
// Run: node tests/windows.test.mjs
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const read = (p) => readFileSync(p, "utf8");

const tokens = JSON.parse(read("dist/tokens.json"));
const pal = JSON.parse(read("desktop/windows/palette.json"));

// ── 1. palette.json matches tokens/regalia.tokens.json ───────────────────────
ok("palette: violet matches token", pal.hex.violet === tokens.color.brand.violet);
ok("palette: void matches token", pal.hex.void === tokens.color.surface.void);
ok("palette: grid matches token", pal.hex.grid === tokens.color.surface.grid);
ok("palette: cyan matches token", pal.hex.cyan === tokens.color.brand.cyan);
ok("palette: selection matches token", pal.hex.sel === tokens.terminal.selection);

ok("palette: dark mode enabled for apps & system", pal.registry.personalize.AppsUseLightTheme === 0 && pal.registry.personalize.SystemUsesLightTheme === 0);
ok("palette: taskbar ColorPrevalence=0 (dark bar, not solid neon)", pal.registry.personalize.ColorPrevalence === 0);
ok("palette: DWM ColorPrevalence=1 (violet window borders)", pal.registry.dwm.ColorPrevalence === 1);
ok("palette: DWM AccentColor is ABGR #c800ff", pal.registry.dwm.AccentColorHex === "ffff00c8" && pal.registry.dwm.AccentColor === 0xffff00c8);
ok("palette: DWM AccentColorInactive is ABGR #1b111f", pal.registry.dwm.AccentColorInactiveHex === "ff1f111b" && pal.registry.dwm.AccentColorInactive === 0xff1f111b);
ok("palette: DWM ColorizationColor is ARGB #c4c800ff", pal.registry.dwm.ColorizationColorHex === "c4c800ff" && pal.registry.dwm.ColorizationColor === 0xc4c800ff);
ok("palette: AutoColorization disabled (wallpaper does not override violet)", pal.registry.desktop.AutoColorization === 0);

const ap = pal.registry.explorerAccent.AccentPalette;
ok("palette: AccentPalette is 32 bytes (8 x RGBA)", Array.isArray(ap) && ap.length === 32 && ap.every((b) => Number.isInteger(b) && b >= 0 && b <= 255));
ok("palette: AccentPalette every 4th byte is 0x00", [3, 7, 11, 15, 19, 23, 27, 31].every((i) => ap[i] === 0));
const slotHex = (idx) => "#" + ap.slice(idx * 4, idx * 4 + 3).map((b) => b.toString(16).padStart(2, "0")).join("");
ok("palette: AccentPalette slot 1 (dark-mode primary) is violet-bright", slotHex(1) === tokens.color.brand["violet-bright"], slotHex(1));
ok("palette: AccentPalette slot 3 (base accent) is violet", slotHex(3) === tokens.color.brand.violet, slotHex(3));
ok("palette: AccentPalette slot 5 (dark2) is selection", slotHex(5) === tokens.terminal.selection, slotHex(5));
ok("palette: AccentPalette slot 7 (secondary) is cyan", slotHex(7) === tokens.color.brand.cyan, slotHex(7));
ok("palette: Win32 selection & marquee colors", pal.registry.colors.Hilight === "69 9 86" && pal.registry.colors.HotTrackingColor === "200 0 255" && pal.registry.colors.HilightText === "255 255 255");

// ── 2. Regalia.theme ─────────────────────────────────────────────────────────
const theme = read("desktop/windows/Regalia.theme");
ok("theme: CRLF line endings", theme.includes("\r\n") && !/(?<!\r)\n/.test(theme));
for (const sec of ["[Theme]", "[Control Panel\\Colors]", "[Control Panel\\Desktop]", "[VisualStyles]", "[MasterThemeSelector]"]) {
  ok(`theme: has ${sec}`, theme.includes(sec));
}
ok("theme: dark mode & AutoColorization=0", theme.includes("SystemMode=Dark") && theme.includes("AppMode=Dark") && theme.includes("AutoColorization=0"));
ok("theme: does not force Regalia skull wallpaper", theme.includes("Wallpaper=\r\n") && !theme.includes("regalia-3840x2160.jpg"));
ok("theme: ColorizationColor is 0XC4C800FF", theme.includes("ColorizationColor=0XC4C800FF"));

// ── 3. regalia-colors.reg ────────────────────────────────────────────────────
const reg = read("desktop/windows/regalia-colors.reg");
ok("reg: Windows Registry Editor v5 header + CRLF", reg.startsWith("Windows Registry Editor Version 5.00\r\n") && !/(?<!\r)\n/.test(reg));
for (const key of [
  "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize]",
  "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\DWM]",
  "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent]",
  "[HKEY_CURRENT_USER\\Control Panel\\Desktop]",
  "[HKEY_CURRENT_USER\\Control Panel\\Colors]",
]) {
  ok(`reg: has ${key}`, reg.includes(key));
}
ok("reg: does not modify WallPaper", !/"WallPaper"/i.test(reg));
const hexMatch = reg.match(/"AccentPalette"=hex:([0-9a-f,]+)/);
ok("reg: AccentPalette matches palette.json bytes", !!hexMatch && hexMatch[1].split(",").map((x) => parseInt(x, 16)).join(",") === ap.join(","));
ok("reg: DWM DWORDs present", reg.includes('"AccentColor"=dword:ffff00c8') && reg.includes('"AccentColorInactive"=dword:ff1f111b') && reg.includes('"ColorizationColor"=dword:c4c800ff'));

// ── 4. desktop/install.ps1 checks ────────────────────────────────────────────
const ps1 = read("desktop/install.ps1");
ok("install.ps1: pure ASCII (PowerShell 5.1 safe)", /^[\x00-\x7f]*$/.test(ps1));
ok("install.ps1: no PS7-only -AsHashtable or L suffix", !ps1.includes("-AsHashtable") && !/0x[0-9a-f]+L\b/i.test(ps1));
ok("install.ps1: balanced curly braces", (ps1.match(/\{/g) || []).length === (ps1.match(/\}/g) || []).length);
ok("install.ps1: reads the generated palette.json", ps1.includes("palette.json"));
ok("install.ps1: leaves the desktop background alone unless -Wallpaper", ps1.includes("if (-not $Wallpaper)") && ps1.includes("left untouched"));
ok("install.ps1: -Wallpaper backs up and restores the old background", ps1.includes("$State.wallpaper.changed = $true") && ps1.includes("wallpaper restored"));
ok("install.ps1: picks the wallpaper render closest to the screen shape", ["3840, 2160", "2880, 1800", "2560, 1920", "3440, 1440"].every((s) => ps1.includes(`@(${s})`)) && ps1.includes("GetSystemMetrics"));
ok("install.ps1: every wallpaper it can pick exists", ["3840x2160", "2880x1800", "2560x1920", "3440x1440"].every((s) => existsSync(`desktop/wallpaper/regalia-${s}.jpg`)));
ok("install.ps1: supports -Uninstall, -DryRun, -Yes, -Wallpaper", ["-Uninstall", "-DryRun", "-Yes", "-Wallpaper"].every((f) => ps1.includes(`$${f.slice(1)}`)));
ok("install.ps1: records restore state before writing", ps1.includes("windows-restore.json") && ps1.includes("Remember-RegValue"));
ok("install.ps1: keeps backups made by older versions instead of deleting them", ps1.includes("windows-restore-older.json"));
ok("install.ps1: uses BitConverter for signed Int32 REG_DWORD", ps1.includes("ConvertTo-RegDword") && ps1.includes("BitConverter]::ToInt32"));
ok("install.ps1: Rajdhani TTFs ship next to it", ["Medium", "SemiBold", "Bold"].every((w) => existsSync(`desktop/fonts/Rajdhani-${w}.ttf`)) && existsSync("desktop/fonts/OFL-Rajdhani.txt"));
ok("no Windhawk or WezTerm in the Windows desktop", !/windhawk|wezterm/i.test(read("scripts/windows.mjs")) && !/wezterm|Styler|ApplyWindhawk|windhawk\//i.test(read("desktop/windows/README.md")) && !existsSync("desktop/windows/windhawk"));
ok("install.ps1: installs and writes nothing for Windhawk, needs no admin", !/wezterm|winget|ApplyWindhawk|InstallWindhawk|HKLM:\\SOFTWARE\\Windhawk|Administrator/i.test(ps1));
ok("docs: desktop/windows/README.md exists", existsSync("desktop/windows/README.md"));

// ── 5. Parse + dry run under PowerShell, when pwsh is available (PWSH=/path/to/pwsh to point at one) ──
const pwsh = process.env.PWSH || "pwsh";
const run = spawnSync(pwsh, ["-NoProfile", "-NonInteractive", "-Command",
  "$e=$null; [System.Management.Automation.Language.Parser]::ParseFile('desktop/install.ps1',[ref]$null,[ref]$e) | Out-Null; if ($e.Count) { $e; exit 2 }; ./desktop/install.ps1 -DryRun"],
  { encoding: "utf8", env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: "1", POWERSHELL_UPDATECHECK: "Off" } });
if (run.error) {
  console.log(`skip: ${pwsh} not found, install.ps1 dry run not checked`);
} else {
  const out = run.stdout.replace(/\x1b\[[0-9;]*m/g, "");
  ok("install.ps1: parses and dry-runs under pwsh", run.status === 0 && out.includes("dry-run complete"), run.stdout + run.stderr);
  ok("install.ps1 dry run: plans DWM, AccentPalette and selection writes", out.includes("DWM -> AccentColor (DWord)") && out.includes("AccentPalette (Binary)") && out.includes("Hilight (String)"));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
