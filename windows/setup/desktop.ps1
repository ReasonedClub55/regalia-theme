<#
.SYNOPSIS
  Regalia desktop installer for Windows 11 (PowerShell 5.1 or 7+).

.DESCRIPTION
  Themes Windows 11 in the Regalia palette. Your desktop background is left alone
  unless you say yes to the Regalia wallpaper or pass -Wallpaper.
  Every setting it changes is saved once to %LOCALAPPDATA%\regalia-theme\windows-restore.json,
  and -Uninstall puts everything back.

  What it applies:
    1. Fonts: Rajdhani (Medium, SemiBold, Bold) for your user (no admin needed)
    2. Dark mode and crisp surfaces (AppsUseLightTheme=0, SystemUsesLightTheme=0, transparency off)
    3. Window borders and title bars (DWM): violet for the active window (#c800ff), near-black for the rest (#1b111f)
    4. Accent palette and selection: 8-step Regalia AccentPalette + deep violet selection & marquee
    5. Desktop background: asks first, or -Wallpaper (the Regalia skull, in the size closest to your screen's shape).
       If you already use it, it is set again so you get the newest version

  Terminal prompt, Windows Terminal, VS Code and CLI tools are separate:
    .\windows\setup\terminal.ps1 -PatchWindowsTerminal

.EXAMPLE
  .\windows\setup\desktop.ps1
  .\windows\setup\desktop.ps1 -Yes
  .\windows\setup\desktop.ps1 -Wallpaper
  .\windows\setup\desktop.ps1 -DryRun
  .\windows\setup\desktop.ps1 -Uninstall
#>
[CmdletBinding()]
param(
    [switch]$Yes,
    [switch]$DryRun,
    [switch]$Wallpaper,
    [switch]$KeepTransparency,
    [switch]$NoFonts,
    [switch]$NoRestartExplorer,
    [switch]$Uninstall,
    [string]$StateDir
)

$ErrorActionPreference = 'Stop'
# Pure ASCII on purpose: Windows PowerShell 5.1 reads BOM-less scripts as ANSI.

$Repo      = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$WinDir    = [IO.Path]::Combine($Repo, 'windows', 'desktop')
$FontsDir  = [IO.Path]::Combine($Repo, 'apps', 'fonts')
$WallDir   = [IO.Path]::Combine($Repo, 'wallpapers', 'desktop')
$PalFile   = Join-Path $WinDir 'palette.json'
$OnWindows = ($PSVersionTable.PSVersion.Major -lt 6) -or $IsWindows

if (-not $StateDir) {
    $baseState = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { Join-Path $HOME '.local/state' }
    $StateDir  = Join-Path $baseState 'regalia-theme'
}
$RestoreFile = Join-Path $StateDir 'windows-restore.json'

# -- output in the house style -----------------------------------------------
$esc = [char]27
function Step($t) { Write-Host ""; Write-Host "$esc[1;38;2;0;240;255m///$esc[0m $esc[1;38;2;200;0;255m$t$esc[0m" }
function Ok($t)   { Write-Host "  $esc[38;2;57;255;20m+$esc[0m $t" }
function Skip($t) { Write-Host "  $esc[38;2;136;136;136m- $t$esc[0m" }
function Warn($t) { Write-Host "  $esc[38;2;252;238;10m!$esc[0m $t" }
function Ask($t) {
    if ($Yes) { return $true }
    if ($DryRun) { return $false }
    $a = Read-Host "  ? $t [Y/n]"
    return ($a -eq '' -or $a -match '^[yY]')
}

Write-Host "$esc[1;38;2;0;240;255m/// REGALIA$esc[0m $esc[38;2;136;136;136mdesktop installer (Windows 11)$esc[0m"
if ($DryRun) { Warn 'dry-run mode: no registry keys, files, or processes will be modified' }

if (-not $OnWindows -and -not $DryRun) {
    Warn 'This script is for Windows 11. On Linux / Kali, run ./linux/setup/desktop.sh instead.'
    exit 1
}

if (-not (Test-Path $PalFile)) {
    throw "Missing generated palette file: $PalFile (run 'npm run build' first)"
}
$Palette = Get-Content -Path $PalFile -Raw | ConvertFrom-Json

# -- Win32 interop for live theme broadcast, fonts, and opt-in wallpaper -----
if ($OnWindows -and -not $DryRun -and -not ('Regalia.Win32' -as [type])) {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
namespace Regalia {
    public static class Win32 {
        public const int HWND_BROADCAST = 0xffff;
        public const uint WM_SETTINGCHANGE = 0x001A;
        public const uint WM_SYSCOLORCHANGE = 0x0015;
        public const uint WM_FONTCHANGE = 0x001D;
        public const uint SMTO_ABORTIFHUNG = 0x0002;
        public const uint SPI_SETDESKWALLPAPER = 0x0014;
        public const uint SPIF_UPDATEINIFILE = 0x01;
        public const uint SPIF_SENDCHANGE = 0x02;

        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern IntPtr SendMessageTimeoutW(
            IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam,
            uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);

        [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]
        public static extern int AddFontResourceW(string lpszFilename);

        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool SystemParametersInfoW(
            uint uiAction, uint uiParam, string pvParam, uint fWinIni);

        [DllImport("user32.dll")]
        public static extern int GetSystemMetrics(int nIndex);
    }
}
"@
}

function ConvertTo-RegDword([long]$v) {
    # Works identically for unsigned uint32 (e.g. 4294901960) and signed int32 (e.g. -65336) on PS 5.1 and 7+.
    return [BitConverter]::ToInt32([BitConverter]::GetBytes($v), 0)
}

function Broadcast-ThemeChange {
    if (-not $OnWindows -or $DryRun) { return }
    $r = [UIntPtr]::Zero
    $b = [IntPtr][Regalia.Win32]::HWND_BROADCAST
    [void][Regalia.Win32]::SendMessageTimeoutW($b, [Regalia.Win32]::WM_SETTINGCHANGE, [UIntPtr]::Zero, 'ImmersiveColorSet', [Regalia.Win32]::SMTO_ABORTIFHUNG, 1000, [ref]$r)
    [void][Regalia.Win32]::SendMessageTimeoutW($b, [Regalia.Win32]::WM_SETTINGCHANGE, [UIntPtr]::Zero, 'WindowsThemeElement', [Regalia.Win32]::SMTO_ABORTIFHUNG, 1000, [ref]$r)
    [void][Regalia.Win32]::SendMessageTimeoutW($b, [Regalia.Win32]::WM_SYSCOLORCHANGE, [UIntPtr]::Zero, $null, [Regalia.Win32]::SMTO_ABORTIFHUNG, 1000, [ref]$r)
}

# -- Restore state management (first write per key wins) ---------------------
function New-EmptyState {
    return [ordered]@{
        version   = 1
        createdAt = (Get-Date).ToString('o')
        registry  = [ordered]@{}
        wallpaper = [ordered]@{ changed = $false; path = ''; style = ''; tile = '' }
    }
}

function Load-State {
    if (-not (Test-Path $RestoreFile)) { return (New-EmptyState) }
    $raw = Get-Content -Path $RestoreFile -Raw | ConvertFrom-Json
    $state = New-EmptyState
    if ($raw.createdAt) { $state.createdAt = $raw.createdAt }
    if ($raw.registry) {
        foreach ($p in $raw.registry.PSObject.Properties) {
            $state.registry[$p.Name] = $p.Value
        }
    }
    if ($raw.wallpaper) {
        $state.wallpaper.changed = [bool]$raw.wallpaper.changed
        $state.wallpaper.path    = [string]$raw.wallpaper.path
        $state.wallpaper.style   = [string]$raw.wallpaper.style
        $state.wallpaper.tile    = [string]$raw.wallpaper.tile
    }
    # Older versions of this script also backed up Windhawk mod settings.
    # Carry those entries along untouched so they are never lost.
    foreach ($p in $raw.PSObject.Properties) {
        if (-not $state.Contains($p.Name)) { $state[$p.Name] = $p.Value }
    }
    return $state
}

function Save-State($state) {
    if ($DryRun) { return }
    if (-not (Test-Path $StateDir)) { New-Item -ItemType Directory -Path $StateDir -Force | Out-Null }
    $json = $state | ConvertTo-Json -Depth 12
    [IO.File]::WriteAllText($RestoreFile, $json + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding $false))
}

function Get-RegistryRawValue($psPath, $name) {
    if (-not (Test-Path $psPath)) { return $null }
    $item = Get-Item -Path $psPath -ErrorAction SilentlyContinue
    if (-not $item) { return $null }
    $val = $item.GetValue($name, $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
    if ($null -eq $val) { return $null }
    $kind = $item.GetValueKind($name).ToString()
    if ($kind -eq 'Binary') {
        return [ordered]@{ existed = $true; kind = $kind; value = [Convert]::ToBase64String([byte[]]$val) }
    }
    return [ordered]@{ existed = $true; kind = $kind; value = $val }
}

function Remember-RegValue($state, $psPath, $name) {
    $id = "$psPath|$name"
    if ($state.registry.Contains($id)) { return }
    $cur = if ($OnWindows) { Get-RegistryRawValue $psPath $name } else { $null }
    if ($null -eq $cur) {
        $state.registry[$id] = [ordered]@{ path = $psPath; name = $name; existed = $false; kind = ''; value = $null }
    } else {
        $state.registry[$id] = [ordered]@{ path = $psPath; name = $name; existed = $true; kind = $cur.kind; value = $cur.value }
    }
}

function Set-RegTracked($state, $psPath, $name, $kind, $value) {
    if ($DryRun) {
        Skip "[dry-run] $psPath -> $name ($kind)"
        return
    }
    Remember-RegValue $state $psPath $name
    if (-not (Test-Path $psPath)) { New-Item -Path $psPath -Force | Out-Null }
    switch ($kind) {
        'DWord'  { New-ItemProperty -Path $psPath -Name $name -PropertyType DWord  -Value (ConvertTo-RegDword $value) -Force | Out-Null }
        'Binary' { New-ItemProperty -Path $psPath -Name $name -PropertyType Binary -Value ([byte[]]$value)            -Force | Out-Null }
        'String' { New-ItemProperty -Path $psPath -Name $name -PropertyType String -Value ([string]$value)            -Force | Out-Null }
        default  { throw "Unsupported registry kind: $kind" }
    }
}

function Restore-RegEntry($entry) {
    $psPath = $entry.path
    $name   = $entry.name
    if (-not $entry.existed) {
        if (Test-Path $psPath) { Remove-ItemProperty -Path $psPath -Name $name -ErrorAction SilentlyContinue }
        return
    }
    if (-not (Test-Path $psPath)) { New-Item -Path $psPath -Force | Out-Null }
    switch ($entry.kind) {
        'DWord'        { New-ItemProperty -Path $psPath -Name $name -PropertyType DWord        -Value (ConvertTo-RegDword $entry.value)             -Force | Out-Null }
        'QWord'        { New-ItemProperty -Path $psPath -Name $name -PropertyType QWord        -Value ([long]$entry.value)                          -Force | Out-Null }
        'Binary'       { New-ItemProperty -Path $psPath -Name $name -PropertyType Binary       -Value ([Convert]::FromBase64String($entry.value))   -Force | Out-Null }
        'ExpandString' { New-ItemProperty -Path $psPath -Name $name -PropertyType ExpandString -Value ([string]$entry.value)                        -Force | Out-Null }
        'MultiString'  { New-ItemProperty -Path $psPath -Name $name -PropertyType MultiString  -Value ([string[]]$entry.value)                      -Force | Out-Null }
        default        { New-ItemProperty -Path $psPath -Name $name -PropertyType String       -Value ([string]$entry.value)                        -Force | Out-Null }
    }
}

function Test-RegaliaWallpaper([string]$path) { return $path -match '(^|[\\/])regalia-\d+x\d+\.jpg$' }

function Restart-ExplorerShell {
    if ($NoRestartExplorer -or $DryRun -or -not $OnWindows) { return }
    if (-not (Ask 'Restart Explorer now so the accent changes take effect?')) {
        Skip 'Explorer not restarted (sign out and back in, or restart explorer.exe from Task Manager)'
        return
    }
    Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 700
    if (-not (Get-Process -Name explorer -ErrorAction SilentlyContinue)) {
        Start-Process explorer.exe
    }
    Ok 'Explorer restarted'
}

# ============================================================================
# UNINSTALL
# ============================================================================
if ($Uninstall) {
    Step 'Restoring previous Windows 11 settings'
    if (-not (Test-Path $RestoreFile)) {
        Skip "nothing recorded at $RestoreFile (was windows\setup\desktop.ps1 run on this account?)"
        return
    }
    $state = Load-State
    $regCount = 0
    foreach ($k in $state.registry.Keys) {
        if ($DryRun) { Skip "[dry-run] restore $k" }
        else { Restore-RegEntry $state.registry[$k]; $regCount++ }
    }
    if (-not $DryRun) { Ok "restored $regCount registry setting(s)" }

    if ($state.wallpaper.changed) {
        if ($DryRun) {
            Skip "[dry-run] restore wallpaper -> $($state.wallpaper.path)"
        } else {
            $deskKey = 'HKCU:\Control Panel\Desktop'
            if ($state.wallpaper.style -ne '') { Set-ItemProperty -Path $deskKey -Name 'WallpaperStyle' -Value $state.wallpaper.style }
            if ($state.wallpaper.tile  -ne '') { Set-ItemProperty -Path $deskKey -Name 'TileWallpaper'  -Value $state.wallpaper.tile }
            [void][Regalia.Win32]::SystemParametersInfoW(
                [Regalia.Win32]::SPI_SETDESKWALLPAPER, 0, $state.wallpaper.path,
                [Regalia.Win32]::SPIF_UPDATEINIFILE -bor [Regalia.Win32]::SPIF_SENDCHANGE)
            Ok "wallpaper restored ($($state.wallpaper.path))"
        }
    }

    if ($state.Contains('windhawk') -and @($state.windhawk.PSObject.Properties).Count -gt 0) {
        Warn 'the restore file also holds Windhawk mod settings saved by an older version of this script; they were not restored'
        $keep = Join-Path $StateDir 'windows-restore-older.json'
        if ($DryRun) { Skip "[dry-run] keep it as $keep" }
        else { Move-Item -Path $RestoreFile -Destination $keep -Force; Skip "kept as $keep" }
    }

    if (-not $DryRun -and (Test-Path $RestoreFile)) {
        Remove-Item -Path $RestoreFile -Force -ErrorAction SilentlyContinue
    }
    Broadcast-ThemeChange
    Restart-ExplorerShell
    Skip 'Rajdhani font stays in %LOCALAPPDATA%\Microsoft\Windows\Fonts (harmless; remove in Settings > Fonts if you like)'
    return
}

# ============================================================================
# INSTALL
# ============================================================================
$State = Load-State

# -- 1. Fonts ----------------------------------------------------------------
Step 'Fonts'
if ($NoFonts) {
    Skip 'skipped (-NoFonts)'
} else {
    $regFonts = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
    $fontDest = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts' } else { '' }
    $ttfs = @(Get-ChildItem -Path $FontsDir -Filter 'Rajdhani-*.ttf' -ErrorAction SilentlyContinue)
    if (-not $ttfs) {
        Warn "Rajdhani TTF files not found under $FontsDir"
    } elseif ($DryRun) {
        Skip "[dry-run] install $($ttfs.Count) Rajdhani font file(s) -> $fontDest"
    } else {
        New-Item -ItemType Directory -Path $fontDest -Force | Out-Null
        if (-not (Test-Path $regFonts)) { New-Item -Path $regFonts -Force | Out-Null }
        foreach ($f in $ttfs) {
            $dst = Join-Path $fontDest $f.Name
            Copy-Item -Path $f.FullName -Destination $dst -Force
            $weight = $f.BaseName -replace '^Rajdhani-', ''
            New-ItemProperty -Path $regFonts -Name "Rajdhani $weight (TrueType)" -Value $dst -PropertyType String -Force | Out-Null
            [void][Regalia.Win32]::AddFontResourceW($dst)
        }
        $r = [UIntPtr]::Zero
        [void][Regalia.Win32]::SendMessageTimeoutW([IntPtr][Regalia.Win32]::HWND_BROADCAST, [Regalia.Win32]::WM_FONTCHANGE, [UIntPtr]::Zero, $null, [Regalia.Win32]::SMTO_ABORTIFHUNG, 1000, [ref]$r)
        Ok "Rajdhani ($($ttfs.Count) weights) -> %LOCALAPPDATA%\Microsoft\Windows\Fonts"
    }

    if ($OnWindows -and -not $DryRun) {
        $haveMono = $false
        foreach ($k in @($regFonts, 'HKLM:\Software\Microsoft\Windows NT\CurrentVersion\Fonts')) {
            $props = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
            if ($props -and ($props.PSObject.Properties.Name -match 'JetBrainsMono\s*Nerd Font|JetBrainsMonoNerdFont|JetBrains Mono')) { $haveMono = $true }
        }
        if ($haveMono) { Ok 'JetBrains Mono / Nerd Font detected' }
        else { Skip 'JetBrainsMono Nerd Font not found: run .\windows\setup\terminal.ps1 for the terminal font' }
    }
}

# -- 2. Dark mode & surfaces -------------------------------------------------
Step 'Windows 11 dark mode and surfaces'
$persKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
$pReg    = $Palette.registry.personalize
Set-RegTracked $State $persKey 'AppsUseLightTheme'    'DWord' $pReg.AppsUseLightTheme
Set-RegTracked $State $persKey 'SystemUsesLightTheme' 'DWord' $pReg.SystemUsesLightTheme
Set-RegTracked $State $persKey 'ColorPrevalence'      'DWord' $pReg.ColorPrevalence
if ($KeepTransparency) {
    Skip 'transparency kept as-is (-KeepTransparency)'
} else {
    Set-RegTracked $State $persKey 'EnableTransparency' 'DWord' $pReg.EnableTransparency
}
if (-not $DryRun) { Ok 'dark mode enabled; taskbar stays dark (not flooded solid violet)' }

# -- 3. Window borders & title bars (DWM) ------------------------------------
Step 'Window borders and title bars (DWM)'
$deskKey = 'HKCU:\Control Panel\Desktop'
$dwmKey  = 'HKCU:\Software\Microsoft\Windows\DWM'
$dwmReg  = $Palette.registry.dwm
Set-RegTracked $State $deskKey 'AutoColorization'         'DWord' $Palette.registry.desktop.AutoColorization
Set-RegTracked $State $dwmKey  'ColorPrevalence'          'DWord' $dwmReg.ColorPrevalence
Set-RegTracked $State $dwmKey  'EnableWindowColorization' 'DWord' $dwmReg.EnableWindowColorization
Set-RegTracked $State $dwmKey  'AccentColor'              'DWord' $dwmReg.AccentColor
Set-RegTracked $State $dwmKey  'AccentColorInactive'      'DWord' $dwmReg.AccentColorInactive
Set-RegTracked $State $dwmKey  'ColorizationColor'        'DWord' $dwmReg.ColorizationColor
Set-RegTracked $State $dwmKey  'ColorizationAfterglow'    'DWord' $dwmReg.ColorizationAfterglow
if (-not $DryRun) {
    Ok "active border/title: $($Palette.hex.violet), inactive: $($Palette.hex.near), wallpaper auto-tint disabled"
}

# -- 4. Accent palette & Win32 selection colors ------------------------------
Step 'Accent palette and selection colors'
$accKey  = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent'
$accReg  = $Palette.registry.explorerAccent
$colKey  = 'HKCU:\Control Panel\Colors'
Set-RegTracked $State $accKey 'AccentColorMenu' 'DWord'  $accReg.AccentColorMenu
Set-RegTracked $State $accKey 'StartColorMenu'  'DWord'  $accReg.StartColorMenu
Set-RegTracked $State $accKey 'AccentPalette'   'Binary' ([byte[]]$accReg.AccentPalette)
foreach ($prop in $Palette.registry.colors.PSObject.Properties) {
    Set-RegTracked $State $colKey $prop.Name 'String' $prop.Value
}
if (-not $DryRun) {
    Ok "8-step Regalia AccentPalette + deep violet selection ($($Palette.hex.sel)) and marquee ($($Palette.hex.violet))"
}

# -- 5. Desktop background (yours stays unless you say yes or pass -Wallpaper)
Step 'Desktop background'
# One render per screen shape (source/scripts/desktop.mjs WALLPAPERS), so "Fill" never crops the frame.
$walls = @(@(3840, 2160), @(2880, 1800), @(2560, 1920), @(3440, 1440))
$nowWall = if ($OnWindows) { [string](Get-ItemProperty -Path 'HKCU:\Control Panel\Desktop' -Name 'WallPaper' -ErrorAction SilentlyContinue).WallPaper } else { '' }
if (-not $Wallpaper -and (Test-RegaliaWallpaper $nowWall)) {
    $Wallpaper = $true   # already in use: set it again, since the picture or this folder may have changed
} elseif (-not $Wallpaper -and -not $Yes -and -not $DryRun) {
    $Wallpaper = (Read-Host '  ? Also set the Regalia wallpaper? -Uninstall puts your current one back [y/N]') -match '^[yY]'
}
if (-not $Wallpaper) {
    Skip 'left untouched (pass -Wallpaper to use the Regalia wallpaper)'
} else {
    $sw = 16; $sh = 9
    if ($OnWindows -and ('Regalia.Win32' -as [type])) {
        $sw = [Regalia.Win32]::GetSystemMetrics(0); $sh = [Regalia.Win32]::GetSystemMetrics(1)
        if ($sw -le 0 -or $sh -le 0) { $sw = 16; $sh = 9 }
    }
    $best = $walls | Sort-Object { [Math]::Abs(($_[0] / $_[1]) - ($sw / $sh)) } | Select-Object -First 1
    $WallPath = Join-Path $WallDir ("regalia-{0}x{1}.jpg" -f $best[0], $best[1])
    if (-not (Test-Path $WallPath)) {
        Warn "Regalia wallpaper not found at $WallPath"
    } elseif ($DryRun) {
        Skip "[dry-run] set wallpaper -> $WallPath"
    } else {
        if (-not $State.wallpaper.changed) {
            $curWall  = (Get-ItemProperty -Path $deskKey -Name 'WallPaper'      -ErrorAction SilentlyContinue).WallPaper
            $curStyle = (Get-ItemProperty -Path $deskKey -Name 'WallpaperStyle' -ErrorAction SilentlyContinue).WallpaperStyle
            $curTile  = (Get-ItemProperty -Path $deskKey -Name 'TileWallpaper'  -ErrorAction SilentlyContinue).TileWallpaper
            $State.wallpaper.changed = $true
            $State.wallpaper.path    = [string]$curWall
            $State.wallpaper.style   = [string]$curStyle
            $State.wallpaper.tile    = [string]$curTile
        }
        Set-ItemProperty -Path $deskKey -Name 'WallpaperStyle' -Value '10'
        Set-ItemProperty -Path $deskKey -Name 'TileWallpaper'  -Value '0'
        [void][Regalia.Win32]::SystemParametersInfoW(
            [Regalia.Win32]::SPI_SETDESKWALLPAPER, 0, $WallPath,
            [Regalia.Win32]::SPIF_UPDATEINIFILE -bor [Regalia.Win32]::SPIF_SENDCHANGE)
        Ok "wallpaper set: $WallPath ($($sw)x$($sh) screen)"
    }
}

# -- 6. Persist restore state & refresh shell --------------------------------
Save-State $State
Broadcast-ThemeChange
Restart-ExplorerShell

Step 'Done'
if ($DryRun) {
    Ok 'dry-run complete (nothing was changed)'
} else {
    Ok "previous settings backed up to $RestoreFile"
    Skip 'Undo everything anytime: .\windows\setup\desktop.ps1 -Uninstall'
    Skip 'For PowerShell prompt, Windows Terminal, VS Code and CLI tools: .\windows\setup\terminal.ps1 -PatchWindowsTerminal'
}
