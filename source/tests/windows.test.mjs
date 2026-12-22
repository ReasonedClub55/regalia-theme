// Checks for windows/desktop/* and windows/setup/desktop.ps1 (Windows 11 desktop theme).
// Run: node source/tests/windows.test.mjs
import { readFileSync, existsSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const read = (p) => readFileSync(p, "utf8");

const tokens = JSON.parse(read("web/tokens.json"));
const pal = JSON.parse(read("windows/desktop/palette.json"));

// ── 1. palette.json matches source/colors.json ───────────────────────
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
const theme = read("windows/desktop/Regalia.theme");
ok("theme: CRLF line endings", theme.includes("\r\n") && !/(?<!\r)\n/.test(theme));
for (const sec of ["[Theme]", "[Control Panel\\Colors]", "[Control Panel\\Desktop]", "[VisualStyles]", "[MasterThemeSelector]"]) {
  ok(`theme: has ${sec}`, theme.includes(sec));
}
ok("theme: dark mode & AutoColorization=0", theme.includes("SystemMode=Dark") && theme.includes("AppMode=Dark") && theme.includes("AutoColorization=0"));
ok("theme: does not force Regalia skull wallpaper", theme.includes("Wallpaper=\r\n") && !theme.includes("regalia-3840x2160.jpg"));
ok("theme: ColorizationColor is 0XC4C800FF", theme.includes("ColorizationColor=0XC4C800FF"));

// ── 3. regalia-colors.reg ────────────────────────────────────────────────────
const reg = read("windows/desktop/regalia-colors.reg");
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

// ── 4. windows/setup/desktop.ps1 checks ────────────────────────────────────────────
const ps1 = read("windows/setup/desktop.ps1");
ok("desktop.ps1: pure ASCII (PowerShell 5.1 safe)", /^[\x00-\x7f]*$/.test(ps1));
ok("desktop.ps1: no PS7-only -AsHashtable or L suffix", !ps1.includes("-AsHashtable") && !/0x[0-9a-f]+L\b/i.test(ps1));
ok("desktop.ps1: balanced curly braces", (ps1.match(/\{/g) || []).length === (ps1.match(/\}/g) || []).length);
ok("desktop.ps1: reads the generated palette.json", ps1.includes("palette.json"));
ok("desktop.ps1: leaves the desktop background alone unless you say yes or pass -Wallpaper", ps1.includes("if (-not $Wallpaper)") && ps1.includes("left untouched") && /elseif \(-not \$Wallpaper -and -not \$Yes -and -not \$DryRun\)/.test(ps1));
ok("desktop.ps1: -Wallpaper backs up and restores the old background", ps1.includes("$State.wallpaper.changed = $true") && ps1.includes("wallpaper restored"));
ok("desktop.ps1: picks the wallpaper render closest to the screen shape", ["3840, 2160", "2880, 1800", "2560, 1920", "3440, 1440"].every((s) => ps1.includes(`@(${s})`)) && ps1.includes("GetSystemMetrics"));
ok("desktop.ps1: every wallpaper it can pick exists", ["3840x2160", "2880x1800", "2560x1920", "3440x1440"].every((s) => existsSync(`wallpapers/desktop/regalia-${s}.jpg`)));
ok("desktop.ps1: supports -Uninstall, -DryRun, -Yes, -Wallpaper", ["-Uninstall", "-DryRun", "-Yes", "-Wallpaper"].every((f) => ps1.includes(`$${f.slice(1)}`)));
ok("desktop.ps1: records restore state before writing", ps1.includes("windows-restore.json") && ps1.includes("Remember-RegValue"));
ok("desktop.ps1: keeps backups made by older versions instead of deleting them", ps1.includes("windows-restore-older.json"));
ok("desktop.ps1: uses BitConverter for signed Int32 REG_DWORD", ps1.includes("ConvertTo-RegDword") && ps1.includes("BitConverter]::ToInt32"));
const termInst = read("windows/setup/terminal.ps1");
ok("windows/setup/terminal.ps1: the font is a fixed release with a SHA-256 for each archive", /nerd-fonts\/releases\/download\/v[\d.]+\//.test(termInst) && !/releases\/latest/.test(termInst) && (termInst.match(/= '[0-9a-f]{64}'/g) || []).length === 2 && (termInst.match(/Invoke-WebRequest/g) || []).length === 1);
ok("desktop.ps1: Rajdhani TTFs ship next to it", ["Medium", "SemiBold", "Bold"].every((w) => existsSync(`apps/fonts/Rajdhani-${w}.ttf`)) && existsSync("apps/fonts/OFL-Rajdhani.txt"));
ok("no Windhawk or WezTerm in the Windows desktop", !/windhawk|wezterm/i.test(read("source/scripts/windows.mjs")) && !/wezterm|Styler|ApplyWindhawk|windhawk\//i.test(read("windows/README.md")) && !existsSync("windows/desktop/windhawk"));
ok("desktop.ps1: installs and writes nothing for Windhawk, needs no admin", !/wezterm|winget|ApplyWindhawk|InstallWindhawk|HKLM:\\SOFTWARE\\Windhawk|Administrator/i.test(ps1));
ok("docs: windows/README.md exists", existsSync("windows/README.md"));

// ── 5. Parse + dry run under PowerShell, when pwsh is available (PWSH=/path/to/pwsh to point at one) ──
const pwsh = process.env.PWSH || "pwsh";
const run = spawnSync(pwsh, ["-NoProfile", "-NonInteractive", "-Command",
  "$e=$null; [System.Management.Automation.Language.Parser]::ParseFile('windows/setup/desktop.ps1',[ref]$null,[ref]$e) | Out-Null; if ($e.Count) { $e; exit 2 }; ./windows/setup/desktop.ps1 -DryRun"],
  { encoding: "utf8", env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: "1", POWERSHELL_UPDATECHECK: "Off" } });
if (run.error) {
  console.log(`skip: ${pwsh} not found, desktop.ps1 dry run not checked`);
} else {
  const out = run.stdout.replace(/\x1b\[[0-9;]*m/g, "");
  ok("desktop.ps1: parses and dry-runs under pwsh", run.status === 0 && out.includes("dry-run complete"), run.stdout + run.stderr);
  ok("desktop.ps1 dry run: plans DWM, AccentPalette and selection writes", out.includes("DWM -> AccentColor (DWord)") && out.includes("AccentPalette (Binary)") && out.includes("Hilight (String)"));
}

// ── 6. windows/setup/terminal.ps1: script blocking and uninstall, with stand-ins for Windows ──
if (!run.error) {
  const T = mkdtempSync(join(tmpdir(), "regalia-win-"));
  // Stand-in powershell.exe: lists the scopes in Windows' own order; its CurrentUser value lives in a file.
  writeFileSync(join(T, "powershell.exe"), `#!/bin/sh
case "$*" in
  *"Set-ExecutionPolicy -Scope CurrentUser"*) echo RemoteSigned > "$FAKE/user"; echo overridden >&2; exit 1 ;;
  *) printf 'MachinePolicy=%s\\nUserPolicy=Undefined\\nProcess=Bypass\\nCurrentUser=%s\\nLocalMachine=Undefined\\n' "$(cat "$FAKE/machine")" "$(cat "$FAKE/user")" ;;
esac
`, { mode: 0o755 });
  const ps = (script, env = {}) => spawnSync(pwsh, ["-NoProfile", "-NonInteractive", "-Command", script],
    { encoding: "utf8", env: { ...process.env, FAKE: T, PATH: `${T}:${process.env.PATH}`, POWERSHELL_TELEMETRY_OPTOUT: "1", ...env } });
  // Runs the installer's own policy lines: its functions, then the block between the two markers.
  const policyRun = (machine, user) => {
    writeFileSync(join(T, "machine"), machine); writeFileSync(join(T, "user"), user);
    const block = termInst.slice(termInst.indexOf("        foreach ($exe in @('powershell.exe', 'pwsh.exe'))"), termInst.indexOf("    $hookPath = $Hook"));
    const r = ps(`$ErrorActionPreference='Stop'; $Yes=$true; $esc=[char]27
      $ast=[Management.Automation.Language.Parser]::ParseFile("$PWD/windows/setup/terminal.ps1",[ref]$null,[ref]$null)
      foreach ($f in $ast.FindAll({param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -in 'Ok','Skip','Warn','Ask','Invoke-Native','Get-LastingPolicy'},$true)) { Invoke-Expression $f.Extent.Text }
      ${block.slice(0, block.lastIndexOf("    }"))}`);
    return { out: (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ""), user: readFileSync(join(T, "user"), "utf8").trim() };
  };
  let r = policyRun("Undefined", "Undefined");
  ok("windows/setup/terminal.ps1: a fresh PC gets scripts allowed even when run with -ExecutionPolicy Bypass", r.user === "RemoteSigned" && r.out.includes("+ Windows PowerShell: local scripts allowed"), r.out);
  r = policyRun("Undefined", "Unrestricted");
  ok("windows/setup/terminal.ps1: a setting that already allows scripts is left alone", r.user === "Unrestricted" && r.out.trim() === "", r.out);
  r = policyRun("AllSigned", "Undefined");
  ok("windows/setup/terminal.ps1: an organization's policy is reported, not changed", r.user === "Undefined" && r.out.includes("your organization blocks scripts"), r.out);

  // Paths in Windows Terminal's settings.json: old layouts and other copies of this folder, run twice, and what isn't ours.
  const wt = String.raw`{ // my notes ✓
  "a": { "backgroundImage": "C:\\Users\\me\\regalia-theme\\terminal\\backgrounds\\regalia.png", "backgroundImageOpacity": 0.5 },
  "b": { "backgroundImage" : "%USERPROFILE%/old copy/wallpapers/terminal/kali.png" },
  "c": { "backgroundImage": "C:\\Pictures\\regalia.png" }, "d": { "backgroundImage": "C:\\regalia-theme\\terminal\\backgrounds\\deleted.png" },
  "e": { "commandline": "\"C:\\Program Files\\PowerShell\\7\\pwsh.exe\" -NoExit -File \"C:\\My Themes\\regalia-theme\\terminal\\start-fastfetch.ps1\"" },
  "f": { "commandline": "C:\\pwsh.exe -NoExit -File D:\\regalia-theme\\terminal\\start-fastfetch.ps1" },
  "g": { "experimental.pixelShaderPath": "C:\\regalia-theme\\terminal\\emulators\\windows-terminal-hud.hlsl" } }`;
  const root = process.cwd(), wtFile = join(T, "settings.json");
  writeFileSync(wtFile, wt);
  const pathRun = ps(`$ast=[Management.Automation.Language.Parser]::ParseFile("$PWD/windows/setup/terminal.ps1",[ref]$null,[ref]$null)
    foreach ($f in $ast.FindAll({param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Update-RegaliaPaths'},$true)) { Invoke-Expression $f.Extent.Text }
    $once = Update-RegaliaPaths ([IO.File]::ReadAllText('${wtFile}')) "$PWD"
    [IO.File]::WriteAllText('${wtFile}', $once); if ((Update-RegaliaPaths $once "$PWD") -cne $once) { 'changes again' }`);
  const wtWant = wt.replace(String.raw`C:\\Users\\me\\regalia-theme\\terminal\\backgrounds\\regalia.png`, `${root}/wallpapers/terminal/regalia.png`)
    .replace("%USERPROFILE%/old copy/wallpapers/terminal/kali.png", `${root}/wallpapers/terminal/kali.png`)
    .replace(String.raw`C:\\My Themes\\regalia-theme\\terminal\\start-fastfetch.ps1`, `${root}/apps/terminal/start-fastfetch.ps1`)
    .replace(String.raw`D:\\regalia-theme\\terminal\\start-fastfetch.ps1`, `${root}/apps/terminal/start-fastfetch.ps1`)
    .replace(String.raw`C:\\regalia-theme\\terminal\\emulators\\windows-terminal-hud.hlsl`, `${root}/windows/terminal/hud.hlsl`);
  ok("terminal.ps1: Windows Terminal paths move to this folder, everything else stays", readFileSync(wtFile, "utf8") === wtWant && pathRun.stdout.trim() === "", pathRun.stdout + pathRun.stderr + readFileSync(wtFile, "utf8"));
  const walls = ps(`$ast=[Management.Automation.Language.Parser]::ParseFile("$PWD/windows/setup/desktop.ps1",[ref]$null,[ref]$null)
    foreach ($f in $ast.FindAll({param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Test-RegaliaWallpaper'},$true)) { Invoke-Expression $f.Extent.Text }
    'C:\\r\\desktop\\wallpaper\\regalia-3840x2160.jpg', 'C:\\r\\wallpapers\\desktop\\regalia-3440x1440.jpg', 'C:\\Pictures\\me.jpg', '' | ForEach-Object { Test-RegaliaWallpaper $_ }`);
  ok("desktop.ps1: knows the Regalia wallpaper, old folder or new", walls.stdout.trim().split(/\s+/).join() === "True,True,False,False", walls.stdout + walls.stderr);

  // Uninstall: a profile that held only our block goes away; one with other lines keeps them.
  const home = join(T, "home"), prof = join(home, ".config/powershell/profile.ps1");
  mkdirSync(join(home, ".config/powershell"), { recursive: true });
  const inst = (args) => ps(`& "$PWD/windows/setup/terminal.ps1" ${args}`, { HOME: home, XDG_CONFIG_HOME: "", XDG_CACHE_HOME: join(T, "cache") });
  inst("-Yes -NoStarship -NoFont -NoEmulators -NoVSCode -NoTools");
  const made = existsSync(prof); inst("-Uninstall");
  ok("windows/setup/terminal.ps1 -Uninstall: removes a profile it created", made && !existsSync(prof));
  writeFileSync(prof, "Set-Alias ll Get-ChildItem\n");
  inst("-Yes -NoStarship -NoFont -NoEmulators -NoVSCode -NoTools"); inst("-Uninstall");
  ok("windows/setup/terminal.ps1 -Uninstall: keeps your own profile lines", existsSync(prof) && read(prof).replace(/^\ufeff/, "").trim() === "Set-Alias ll Get-ChildItem");

  // Regalia's folder was moved: running it again swaps the old git include for the new one and keeps yours.
  const gitEnv = { HOME: home, XDG_CONFIG_HOME: "", XDG_CACHE_HOME: join(T, "cache"), GIT_CONFIG_NOSYSTEM: "1" };
  writeFileSync(join(home, ".gitconfig"), "[include]\n\tpath = ~/mine.gitconfig\n\tpath = C:/old/regalia-theme/terminal/tools/git/regalia.gitconfig\n");
  for (let i = 0; i < 2; i++) ps(`& "$PWD/windows/setup/terminal.ps1" -Yes -NoStarship -NoFont -NoProfile -NoEmulators -NoVSCode`, gitEnv);
  const inc = spawnSync("git", ["config", "--global", "--get-all", "include.path"], { encoding: "utf8", env: { ...process.env, ...gitEnv } }).stdout.trim().split("\n");
  ok("windows/setup/terminal.ps1: a moved folder leaves one git include, and keeps yours", inc.length === 2 && inc[0] === "~/mine.gitconfig" && inc[1].endsWith("/apps/cli-tools/git/regalia.gitconfig"), inc.join(", "));
  rmSync(T, { recursive: true, force: true });
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
