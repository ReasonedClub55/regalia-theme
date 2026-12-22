<#
.SYNOPSIS
  Regalia terminal installer for Windows (PowerShell 5.1 or 7+). Also sets up pwsh on Linux/macOS.

.DESCRIPTION
  Each step skips itself if already done:
    1. installs Starship if missing (winget, else scoop)                      [Windows]
    2. installs JetBrainsMono Nerd Font for your user (no admin needed)      [Windows]
    3. hooks apps\terminal\shell\regalia.ps1 into your PowerShell profile(s), backed up first
       (Windows: both PowerShell 7 and Windows PowerShell 5.1 profiles)
    4. installs the "Regalia" Windows Terminal color scheme as a fragment     [Windows]
       -PatchWindowsTerminal also makes it the default + applies the Regalia tab theme
        (needs PowerShell 7 installed; works when this script is started from 5.1 too)
       -WindowsTerminalHud adds "Regalia HUD" profiles (PowerShell + each WSL distro): the HUD
        pixel shader (frame, grid, glow), status in the tab title. Works from Windows PowerShell 5.1.
    5. installs the Regalia VS Code extension if `code` (or codium/cursor) is on PATH (-NoVSCode skips)
    6. themes bat, git (+ delta) and Helix if installed; lazygit, ripgrep, jq are themed by the profile hook (-NoTools skips)

  The profile hook references THIS checkout, so `git pull` updates every shell at once.
  The Fastfetch snapshot when a tab opens is set up separately: see windows\README.md.

.EXAMPLE
  .\terminal.ps1
  .\terminal.ps1 -Yes -PatchWindowsTerminal
  .\terminal.ps1 -WindowsTerminalHud
  .\terminal.ps1 -Uninstall
#>
[CmdletBinding()]
param(
    [switch]$Yes,
    [switch]$NoStarship,
    [switch]$NoFont,
    [switch]$NoProfile,
    [switch]$NoEmulators,
    [switch]$NoVSCode,
    [switch]$NoTools,
    [switch]$PatchWindowsTerminal,
    [switch]$WindowsTerminalHud,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
# Pure ASCII on purpose: Windows PowerShell 5.1 reads BOM-less scripts as ANSI.

$Repo     = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Dir      = [IO.Path]::Combine($Repo, 'apps', 'terminal')
$ToolsDir = [IO.Path]::Combine($Repo, 'apps', 'cli-tools')
$WtDir    = [IO.Path]::Combine($Repo, 'windows', 'terminal')
$Hook     = [IO.Path]::Combine($Dir, 'shell', 'regalia.ps1')
$Begin    = '# >>> regalia-theme >>>'
$End      = '# <<< regalia-theme <<<'
# a fixed release, checked against the SHA-256 its makers publish; to update, change the version and both hashes
$FontBase = 'https://github.com/ryanoasis/nerd-fonts/releases/download/v3.5.1/JetBrainsMono'
$FontHash = @{
    'tar.xz' = '04d5e8f903693f9dd13e16f867e994834e681eb3c72c0d337a770dcda09010cf'
    'zip'    = 'fab782a66f7d3019da64f6572db9fc5d3a4bcb19f9fa13e2d8a62e3693d6396e'
}
$OnWindows = ($PSVersionTable.PSVersion.Major -lt 6) -or $IsWindows

# -- output in the house style ----------------------------------------------
$esc = [char]27
function Step($t) { Write-Host ""; Write-Host "$esc[1;38;2;0;240;255m///$esc[0m $esc[1;38;2;200;0;255m$t$esc[0m" }
function Ok($t)   { Write-Host "  $esc[38;2;57;255;20m+$esc[0m $t" }
function Skip($t) { Write-Host "  $esc[38;2;136;136;136m- $t$esc[0m" }
function Warn($t) { Write-Host "  $esc[38;2;252;238;10m!$esc[0m $t" }
function Ask($t) {
    if ($Yes) { return $true }
    $a = Read-Host "  ? $t [Y/n]"
    return ($a -eq '' -or $a -match '^[yY]')
}

# Run an external program without letting its stderr chatter (warnings, Node deprecation notices) stop the
# installer: Windows PowerShell 5.1 turns redirected stderr into error records, and under
# $ErrorActionPreference = 'Stop' the first one ends the script. Success is the exit code alone
# ($LASTEXITCODE stays set). -Output returns stdout as strings; otherwise all output is discarded.
function Invoke-Native {
    param([Parameter(Mandatory = $true)][string]$Exe, [string[]]$Arguments = @(), [switch]$Output)
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($Output) { return @(& $Exe @Arguments 2>$null | ForEach-Object { "$_" }) }
        & $Exe @Arguments *> $null
    } finally { $ErrorActionPreference = $old }
}

$Utf8Bom = New-Object System.Text.UTF8Encoding $true
function Read-Text($path) { if (Test-Path $path) { [IO.File]::ReadAllText($path) } else { '' } }
function Remove-Block([string]$text) {
    $pattern = '(?s)\r?\n?' + [regex]::Escape($Begin) + '.*?' + [regex]::Escape($End) + '\r?\n?'
    return ([regex]::Replace($text, $pattern, "`r`n")).TrimEnd()
}
function Set-Block($path, $body) {
    $dir = Split-Path -Parent $path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    if ((Test-Path $path) -and -not (Test-Path "$path.regalia-bak")) { Copy-Item $path "$path.regalia-bak" }
    $text = Remove-Block (Read-Text $path)
    $nl = [Environment]::NewLine
    $new = $text + $(if ($text) { $nl + $nl } else { '' }) + $Begin + $nl + $body + $nl + $End + $nl
    [IO.File]::WriteAllText($path, $new, $Utf8Bom)
}

# Helix's config.toml: every line Regalia adds ends in "# regalia-helix", so -Uninstall takes exactly those out.
# Same rules as linux/setup/terminal.sh: theme only if you haven't picked one; true-color and color-modes only where [editor]
# doesn't set them. Returns the new text; $script:HelixThemeKept says whether your own theme was left in place.
function Get-HelixTable([string]$line) {
    if ($line -notmatch '^[ \t]*\[') { return $null }
    return (($line -replace '^[ \t]*\[+[ \t]*', '') -replace '[ \t]*\].*$', '')
}
function Add-HelixConfig([string]$text) {
    $tag = ' # regalia-helix'
    $nl = if ($text -match "`r`n") { "`r`n" } else { "`n" }
    $lines = if ($text) { @($text -split "\r?\n") } else { @() }
    if ($lines.Count -and $lines[-1] -eq '') { $lines = @($lines | Select-Object -SkipLast 1) }
    $tbl = ''; $theme = $false; $ours = $false; $ed = $false; $dotted = $false; $tc = $false; $cm = $false
    foreach ($l in $lines) {
        $t = Get-HelixTable $l
        if ($null -ne $t) { $tbl = $t; if ($t -eq 'theme') { $theme = $true }; if ($t -eq 'editor') { $ed = $true }; continue }
        if ($tbl -eq '' -and $l -match '^[ \t]*"?theme"?[ \t]*=') { $theme = $true; if ($l -match ' # regalia-helix$') { $ours = $true } }
        if ($tbl -eq '' -and $l -match '^[ \t]*"?editor"?[ \t]*\.') { $dotted = $true }
        if ($tbl -eq 'editor' -and $l -match '^[ \t]*"?true-color"?[ \t]*=') { $tc = $true }
        if ($tbl -eq 'editor' -and $l -match '^[ \t]*"?color-modes"?[ \t]*=') { $cm = $true }
    }
    $out = New-Object System.Collections.Generic.List[string]
    if (-not $theme) { $out.Add('theme = "regalia"' + $tag) }
    foreach ($l in $lines) {
        $out.Add($l)
        if ((Get-HelixTable $l) -eq 'editor' -and $l -notmatch '^[ \t]*\[\[') {
            if (-not $tc) { $out.Add('true-color = true' + $tag) }
            if (-not $cm) { $out.Add('color-modes = true' + $tag) }
        }
    }
    if (-not $ed -and -not $dotted) { $out.Add(''); $out.Add('[editor]' + $tag); $out.Add('true-color = true' + $tag); $out.Add('color-modes = true' + $tag) }
    $script:HelixThemeKept = ($theme -and -not $ours)
    return (($out -join $nl) + $nl)
}
function Remove-HelixConfig([string]$text) {
    $nl = if ($text -match "`r`n") { "`r`n" } else { "`n" }
    $lines = @($text -split "\r?\n")
    $trail = ($lines.Count -and $lines[-1] -eq '')
    if ($trail) { $lines = @($lines | Select-Object -SkipLast 1) }
    $keep = @($lines | Where-Object { -not ($_ -match ' # regalia-helix$' -and $_ -notmatch '^[ \t]*\[') })
    $drop = @{}
    for ($i = 0; $i -lt $keep.Count; $i++) {
        if ($keep[$i] -match '^[ \t]*\[editor\] # regalia-helix$') {
            $j = $i + 1
            while ($j -lt $keep.Count -and $keep[$j] -match '^[ \t]*(#.*)?$') { $j++ }
            if ($j -ge $keep.Count -or $keep[$j] -match '^[ \t]*\[') { if ($i -gt 0 -and $keep[$i - 1] -eq '') { $drop[$i - 1] = $true }; $drop[$i] = $true }
            else { $keep[$i] = '[editor]' }
        }
    }
    $res = @(for ($i = 0; $i -lt $keep.Count; $i++) { if (-not $drop[$i]) { $keep[$i] } })
    if (-not $res.Count) { return '' }
    return (($res -join $nl) + $(if ($trail) { $nl } else { '' }))
}
function Get-HelixDir {
    if ($OnWindows -and $env:APPDATA) { return [IO.Path]::Combine($env:APPDATA, 'helix') }
    $base = if ($env:XDG_CONFIG_HOME) { $env:XDG_CONFIG_HOME } else { [IO.Path]::Combine($HOME, '.config') }
    return [IO.Path]::Combine($base, 'helix')
}

# Windows Terminal fragment with the "Regalia HUD" profiles. Fragments need no settings.json edit
# (so this works on Windows PowerShell 5.1 too) and go away with the fragment folder.
function New-RegaliaHudFragment([string]$Root, [string]$Shell, [string[]]$Distros) {
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $guidFor = { param($key) '{' + ([guid]::new($md5.ComputeHash([Text.Encoding]::UTF8.GetBytes('regalia-hud:' + $key)))).ToString() + '}' }
    $look = [ordered]@{
        'colorScheme'                  = 'Regalia'
        'font'                         = [ordered]@{ 'face' = 'JetBrainsMono Nerd Font'; 'size' = 11 }
        'cursorShape'                  = 'filledBox'
        'padding'                      = '12, 10'
        'opacity'                      = 100
        'useAcrylic'                   = $false
        'scrollbarState'               = 'hidden'
        'intenseTextStyle'             = 'bold'
        'suppressApplicationTitle'     = $false
        'experimental.pixelShaderPath' = [IO.Path]::Combine($Root, 'windows', 'terminal', 'hud.hlsl')
        'icon'                         = [IO.Path]::Combine($Root, 'apps', 'vscode', 'icon.png')
    }
    $list = @()
    $p = [ordered]@{ 'name' = 'Regalia HUD'; 'guid' = (& $guidFor 'powershell'); 'commandline' = "$Shell -NoLogo"; 'startingDirectory' = '%USERPROFILE%' }
    foreach ($k in $look.Keys) { $p[$k] = $look[$k] }
    $list += $p
    foreach ($d in $Distros) {
        $p = [ordered]@{ 'name' = "Regalia HUD ($d)"; 'guid' = (& $guidFor "wsl:$d"); 'commandline' = "wsl.exe -d $d --cd ~" }
        foreach ($k in $look.Keys) { $p[$k] = $look[$k] }
        $list += $p
    }
    return ([ordered]@{ 'profiles' = $list } | ConvertTo-Json -Depth 8)
}
function Get-WslDistros {
    if (-not (Get-Command wsl.exe -CommandType Application -ErrorAction SilentlyContinue)) { return @() }
    $raw = Invoke-Native wsl.exe @('--list', '--quiet') -Output   # UTF-16 output: strip the NULs
    if ($LASTEXITCODE -ne 0) { return @() }
    return @($raw | ForEach-Object { ($_ -replace "`0", '').Trim() } | Where-Object { $_ -match '^[A-Za-z0-9._-]+$' -and $_ -notmatch '^docker-desktop' })
}

# settings.json can hold full paths into this folder that you added yourself: a background picture, the command that
# starts fastfetch, the HUD shader. This points them at this folder, wherever an older copy or layout had them.
function Update-RegaliaPaths([string]$Text, [string]$Root) {
    $full = { param([string[]]$Parts) ([IO.Path]::Combine([string[]](@($Root) + $Parts))).Replace('\', '\\') }
    $Text = [regex]::Replace($Text, '("backgroundImage"\s*:\s*")[^"]*(?:terminal[\\/]+backgrounds|wallpapers[\\/]+terminal)[\\/]+([\w-]+\.png)"', {
        param($m)
        if (-not (Test-Path ([IO.Path]::Combine($Root, 'wallpapers', 'terminal', $m.Groups[2].Value)))) { return $m.Value }
        $m.Groups[1].Value + (& $full @('wallpapers', 'terminal', $m.Groups[2].Value)) + '"'
    })
    $Text = [regex]::Replace($Text, '("experimental\.pixelShaderPath"\s*:\s*")[^"]*(?:windows-terminal-hud|terminal[\\/]+hud)\.hlsl"', {
        param($m) $m.Groups[1].Value + (& $full @('windows', 'terminal', 'hud.hlsl')) + '"'
    })
    return [regex]::Replace($Text, '(?:[A-Za-z]:|%\w+%|~)(?:(?! -)[^"<>|*?:%])*[\\/]terminal[\\/]+start-fastfetch\.ps1', {
        param($m) & $full @('apps', 'terminal', 'start-fastfetch.ps1')
    })
}

# The execution policy new windows will use, as scope and policy. This run may have been started with
# -ExecutionPolicy Bypass, which ends with it (the Process scope), so that one is left out.
function Get-LastingPolicy([string]$Exe) {
    $query = 'Get-ExecutionPolicy -List | ForEach-Object { [string]$_.Scope + [char]61 + $_.ExecutionPolicy }'
    foreach ($line in (Invoke-Native $Exe @('-NoProfile', '-NonInteractive', '-Command', $query) -Output)) {
        $scope, $policy = $line.Trim() -split '=', 2
        if ($policy -and $scope -ne 'Process' -and $policy -ne 'Undefined') { return @($scope, $policy) }
    }
    return @('Default', 'Restricted')   # nothing set anywhere: Windows blocks scripts
}

function Get-ProfileTargets {
    if ($OnWindows) {
        $docs = [Environment]::GetFolderPath('MyDocuments')   # follows OneDrive redirection
        @((Join-Path $docs 'PowerShell\profile.ps1'), (Join-Path $docs 'WindowsPowerShell\profile.ps1'))
    } else {
        @($PROFILE.CurrentUserAllHosts)
    }
}

function Get-WTSettingsPaths {
    $l = $env:LOCALAPPDATA
    @(
        "$l\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json",
        "$l\Packages\Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe\LocalState\settings.json",
        "$l\Microsoft\Windows Terminal\settings.json"
    ) | Where-Object { Test-Path $_ }
}
$WTFragment = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Terminal\Fragments\Regalia\regalia.json' } else { $null }

Write-Host "$esc[1;38;2;0;240;255m/// REGALIA$esc[0m $esc[38;2;136;136;136mterminal installer$esc[0m"

# -- uninstall ---------------------------------------------------------------
if ($Uninstall) {
    Step 'Removing hooks'
    foreach ($p in Get-ProfileTargets) {
        $t = Read-Text $p
        if (-not $t.Contains($Begin)) { continue }
        $rest = Remove-Block $t
        if ($rest.Trim()) { [IO.File]::WriteAllText($p, $rest + [Environment]::NewLine, $Utf8Bom); Ok "cleaned $p" }
        else { Remove-Item -LiteralPath $p -Force; Ok "removed $p (nothing else was in it)" }
    }
    if ($WTFragment -and (Test-Path $WTFragment)) { Remove-Item (Split-Path -Parent $WTFragment) -Recurse -Force; Ok 'removed Windows Terminal fragments (Regalia scheme, HUD profiles)' }
    $batExe = Get-Command bat -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($batExe) {
        $batCfg = @(Invoke-Native $batExe.Source @('--config-file') -Output)[0]
        $t = Read-Text $batCfg
        if ($t.Contains($Begin)) { [IO.File]::WriteAllText($batCfg, (Remove-Block $t), (New-Object System.Text.UTF8Encoding $false)); Ok "cleaned $batCfg" }
    }
    if (Get-Command git -ErrorAction SilentlyContinue) {
        $inc = @(Invoke-Native git @('config', '--global', '--get-all', 'include.path') -Output) | Where-Object { $_ -like '*regalia.gitconfig' }
        if ($inc) { Invoke-Native git @('config', '--global', '--unset-all', 'include.path', 'regalia\.gitconfig'); Ok 'removed the Regalia include from ~/.gitconfig' }
    }
    $hxDir = Get-HelixDir
    $hxCfg = [IO.Path]::Combine($hxDir, 'config.toml')
    $t = Read-Text $hxCfg
    if ($t -match ' # regalia-helix') {
        $t = Remove-HelixConfig $t
        if ($t) { [IO.File]::WriteAllText($hxCfg, $t, (New-Object System.Text.UTF8Encoding $false)) } else { Remove-Item $hxCfg -Force }
        Ok "cleaned $hxCfg"
    }
    foreach ($f in 'regalia.toml', 'regalia_paper.toml') { $p = [IO.Path]::Combine($hxDir, 'themes', $f); if (Test-Path $p) { Remove-Item $p -Force } }
    Skip 'Starship, the font, theme files, settings.json backups, a delta core.pager and the RemoteSigned script setting were left in place'
    return
}

# -- 1. starship -------------------------------------------------------------
Step 'Starship prompt'
if ($NoStarship) { Skip 'skipped (-NoStarship)' }
elseif (Get-Command starship -ErrorAction SilentlyContinue) { Ok ("already installed: " + ((& starship --version) | Select-Object -First 1)) }
elseif (-not $OnWindows) { Warn 'not found: brew install starship (or see starship.rs), then re-run this' }
elseif ((Get-Command winget -ErrorAction SilentlyContinue) -and (Ask 'Install Starship with winget?')) {
    winget install --id Starship.Starship --exact --silent --accept-source-agreements --accept-package-agreements | Out-Null
    Ok 'installed via winget (available in new terminals)'
}
elseif ((Get-Command scoop -ErrorAction SilentlyContinue) -and (Ask 'Install Starship with scoop?')) {
    scoop install starship | Out-Null
    Ok 'installed via scoop'
}
else { Warn 'not installed: the profile hook falls back to a built-in prompt with the same look' }

# -- 2. font -----------------------------------------------------------------
function Get-FontArchive([string]$Type, [string]$Path) {
    Invoke-WebRequest "$FontBase.$Type" -OutFile $Path -UseBasicParsing
    if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $FontHash[$Type]) {
        Remove-Item -LiteralPath $Path -Force
        throw "the downloaded font does not match its checksum"
    }
}
Step 'JetBrainsMono Nerd Font'
if ($NoFont) { Skip 'skipped (-NoFont)' }
elseif (-not $OnWindows) { Skip 'not Windows: on Linux, run bash linux/setup/terminal.sh --font' }
else {
    $regPath  = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
    $haveFont = $false
    foreach ($k in @($regPath, 'HKLM:\Software\Microsoft\Windows NT\CurrentVersion\Fonts')) {
        $props = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
        if ($props -and ($props.PSObject.Properties.Name -match 'JetBrainsMono\s*Nerd Font|JetBrainsMonoNerdFont')) { $haveFont = $true }
    }
    if ($haveFont) { Ok 'already installed' }
    elseif (Ask 'Download and install JetBrainsMono Nerd Font for your user (no admin)?') {
        $tmp = Join-Path ([IO.Path]::GetTempPath()) ('regalia-font-' + [guid]::NewGuid().ToString('N'))
        New-Item -ItemType Directory -Path $tmp | Out-Null
        $oldPP = $ProgressPreference; $ProgressPreference = 'SilentlyContinue'   # 5.1 downloads crawl with the progress bar
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            $extracted = $false
            if (Get-Command tar.exe -ErrorAction SilentlyContinue) {
                try {
                    Get-FontArchive 'tar.xz' "$tmp\font.tar.xz"
                    Invoke-Native tar.exe @('-xf', "$tmp\font.tar.xz", '-C', $tmp)
                    $extracted = [bool](Get-ChildItem $tmp -Filter 'JetBrainsMonoNerdFont-*.ttf')
                } catch { $extracted = $false }
            }
            if (-not $extracted) {   # older Windows tar can't do .xz: fall back to the (big) zip
                Get-FontArchive 'zip' "$tmp\font.zip"
                Expand-Archive "$tmp\font.zip" -DestinationPath $tmp -Force
            }
            $fontDir = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'
            New-Item -ItemType Directory -Path $fontDir -Force | Out-Null
            $files = Get-ChildItem $tmp -Filter 'JetBrainsMonoNerdFont-*.ttf'
            foreach ($f in $files) {
                $dest = Join-Path $fontDir $f.Name
                Copy-Item $f.FullName $dest -Force
                $style = $f.BaseName -replace '^JetBrainsMonoNerdFont-', ''
                New-ItemProperty -Path $regPath -Name "JetBrainsMono Nerd Font $style (TrueType)" -Value $dest -PropertyType String -Force | Out-Null
            }
            Ok "installed $($files.Count) styles (restart open terminals to see it)"
        } catch { Warn "font not installed: $($_.Exception.Message)" }
        finally {
            $ProgressPreference = $oldPP
            Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
        }
    } else { Warn 'skipped: icons in the prompt need a Nerd Font (or set $env:REGALIA_PLAIN = 1)' }
}

# -- 3. profile hook ---------------------------------------------------------
Step 'PowerShell profile'
if ($NoProfile) { Skip 'skipped (-NoProfile)' }
else {
    if ($OnWindows) {
        # Downloaded-as-zip checkouts carry the "from the internet" mark, which RemoteSigned blocks
        Get-ChildItem $Dir, $PSScriptRoot -Recurse -Filter '*.ps1' | Unblock-File -ErrorAction SilentlyContinue
        # Windows PowerShell and PowerShell 7 each keep their own setting, and both get the profile
        foreach ($exe in @('powershell.exe', 'pwsh.exe')) {
            if (-not (Get-Command $exe -CommandType Application -ErrorAction SilentlyContinue)) { continue }
            $name = if ($exe -eq 'pwsh.exe') { 'PowerShell 7' } else { 'Windows PowerShell' }
            $scope, $policy = Get-LastingPolicy $exe
            if ($policy -notin @('Restricted', 'AllSigned')) { continue }
            if ($scope -in @('MachinePolicy', 'UserPolicy')) { Warn "${name}: your organization blocks scripts ($policy), so the prompt will not load there"; continue }
            if (Ask "$name blocks scripts ($policy), so the prompt would not load. Allow local scripts for your account (RemoteSigned)?") {
                # judged by reading it back: under -ExecutionPolicy Bypass this reports an error even when it worked
                Invoke-Native $exe @('-NoProfile', '-NonInteractive', '-Command', 'Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force')
                if ((Get-LastingPolicy $exe)[1] -eq 'RemoteSigned') { Ok "${name}: local scripts allowed for your account (RemoteSigned)" }
                else { Warn "${name}: could not allow local scripts, so the prompt will not load. Run: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned" }
            } else { Warn "${name}: the prompt will not load until local scripts are allowed" }
        }
    }
    $hookPath = $Hook.Replace("'", "''")
    $body = "# Regalia terminal theme: $Dir`r`n`$regaliaHook = '$hookPath'`r`nif (Test-Path `$regaliaHook) { . `$regaliaHook }`r`nRemove-Variable regaliaHook -ErrorAction SilentlyContinue"
    if (-not $OnWindows) { $body = $body.Replace("`r`n", "`n") }
    foreach ($p in Get-ProfileTargets) { Set-Block $p $body; Ok $p }
    Skip 'originals saved once as *.regalia-bak'
}

# -- 4. terminal emulators ---------------------------------------------------
Step 'Terminal emulators'
if ($NoEmulators) { Skip 'skipped (-NoEmulators)' }
else {
    if ($OnWindows -and $WTFragment) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $WTFragment) -Force | Out-Null
        Copy-Item (Join-Path $WtDir 'colors.json') $WTFragment -Force
        Ok 'Windows Terminal: "Regalia" color scheme installed (fragment)'

        $hudFile = Join-Path (Split-Path -Parent $WTFragment) 'regalia-hud.json'
        # An existing HUD profile is rewritten on every run: it holds the full path of the shader in this folder
        if ($WindowsTerminalHud -or (Test-Path $hudFile)) {
            $shell = if (Get-Command pwsh.exe -CommandType Application -ErrorAction SilentlyContinue) { 'pwsh.exe' } else { 'powershell.exe' }
            $distros = @(Get-WslDistros)
            [IO.File]::WriteAllText($hudFile, (New-RegaliaHudFragment $Repo $shell $distros), (New-Object System.Text.UTF8Encoding $false))
            $names = @('Regalia HUD') + @($distros | ForEach-Object { "Regalia HUD ($_)" })
            Ok ('Windows Terminal HUD profiles: ' + ($names -join ', '))
            Skip 'restart Windows Terminal, then pick one from the new-tab menu (default: Settings > Startup > Default profile)'
            Skip 'tab title shows folder // host LAN-IP // VPN; $env:REGALIA_TITLE = ''0'' turns it off'
        } else {
            Skip 'Windows Terminal HUD (frame, grid, glow shader + status in the tab title): re-run with -WindowsTerminalHud'
        }

        $wtFiles = @(Get-WTSettingsPaths)
        foreach ($f in $wtFiles) {
            $old = [IO.File]::ReadAllText($f)
            $new = Update-RegaliaPaths $old $Repo
            if ($new -cne $old) {
                Copy-Item $f "$f.regalia-$(Get-Date -Format 'yyyyMMdd-HHmmss')-paths.bak"
                [IO.File]::WriteAllText($f, $new, (New-Object System.Text.UTF8Encoding $false))
                Ok 'Windows Terminal: your background picture and fastfetch command now point at this folder'
            }
            foreach ($m in [regex]::Matches($new, '"backgroundImage"\s*:\s*"([^"]+)"')) { Skip "Windows Terminal background picture: $($m.Groups[1].Value.Replace('\\', '\'))" }
        }
        if ($PatchWindowsTerminal) {
            # The merge needs PowerShell 7 (settings.json has comments). From 5.1 it runs through pwsh.exe.
            $patch = Join-Path $PSScriptRoot 'patch-windows-terminal.ps1'
            $snippetFile = Join-Path $WtDir 'settings.jsonc'
            $pwsh = Get-Command pwsh -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
            if (-not $wtFiles) {
                Warn 'Windows Terminal settings.json not found (open Windows Terminal once, then re-run)'
            } elseif ($PSVersionTable.PSVersion.Major -lt 7 -and -not $pwsh) {
                Warn '-PatchWindowsTerminal needs PowerShell 7: winget install Microsoft.PowerShell, then re-run. Or paste windows\terminal\settings.jsonc by hand.'
            } else {
                $done = @(); $err = $null
                try {
                    if ($PSVersionTable.PSVersion.Major -ge 7) { $done = @(& $patch -Snippet $snippetFile -Files ($wtFiles -join '|')) }
                    else {
                        $done = @(Invoke-Native $pwsh.Source @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $patch, '-Snippet', $snippetFile, '-Files', ($wtFiles -join '|')) -Output)
                        if ($LASTEXITCODE -ne 0) { $err = "pwsh exited with $LASTEXITCODE" }
                    }
                } catch { $err = $_.Exception.Message }
                foreach ($line in ($done | Where-Object { $_ -like '*|*' })) {
                    $f, $bak = $line -split '\|', 2
                    Ok "Windows Terminal: Regalia set as default theme + scheme ($f; backup $(Split-Path -Leaf $bak); comments in it were dropped)"
                }
                if ($err) { Warn "Windows Terminal patch stopped ($err). Backups sit next to settings.json; or paste windows\terminal\settings.jsonc by hand." }
            }
        } else {
            Skip 'Windows Terminal: re-run with -PatchWindowsTerminal to make Regalia the default, or pick it under Settings > Profiles > Defaults > Appearance'
        }
    }
}

# -- 5. VS Code ----------------------------------------------------------------
Step 'VS Code'
$vsix = [IO.Path]::Combine($Repo, 'apps', 'vscode', 'regalia-theme.vsix')
$editors = @('code', 'code-insiders', 'codium', 'cursor') | Where-Object { Get-Command $_ -ErrorAction SilentlyContinue }
if ($NoVSCode) { Skip 'skipped (-NoVSCode)' }
elseif (-not $editors) { Skip 'VS Code CLI (code) not on PATH: install apps\vscode\regalia-theme.vsix from the Extensions view (... > Install from VSIX)' }
else {
    foreach ($ed in $editors) {
        Invoke-Native $ed @('--install-extension', $vsix, '--force')   # code.cmd may print Node warnings on stderr
        if ($LASTEXITCODE -eq 0) { Ok "${ed}: Regalia extension installed (Ctrl+K Ctrl+T > Regalia; settings: apps\vscode\settings.json)" }
        else { Skip "${ed}: could not install $vsix" }
    }
}

# -- 6. CLI tools --------------------------------------------------------------
Step 'CLI tools'
if ($NoTools) { Skip 'skipped (-NoTools)' }
else {
    $noBom = New-Object System.Text.UTF8Encoding $false
    $batExe = Get-Command bat -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $batExe) { $batExe = Get-Command batcat -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 }
    if ($batExe) {
        $batDir = @(Invoke-Native $batExe.Source @('--config-dir') -Output)[0]
        $batCfg = @(Invoke-Native $batExe.Source @('--config-file') -Output)[0]
        $themes = [IO.Path]::Combine($batDir, 'themes')
        New-Item -ItemType Directory -Force -Path $themes, (Split-Path -Parent $batCfg) | Out-Null
        Get-ChildItem ([IO.Path]::Combine($ToolsDir, 'bat')) -Filter '*.tmTheme' | Copy-Item -Destination $themes -Force
        Invoke-Native $batExe.Source @('cache', '--build')
        if ($LASTEXITCODE -eq 0) {
            $own = (Remove-Block (Read-Text $batCfg)) -split "`n" | Where-Object { $_ -match '^--theme' }
            if ($own) { Skip 'bat: themes installed; your bat config already picks a --theme (use --theme=Regalia to switch)' }
            else {
                # bat reads its config as plain UTF-8: no BOM
                if ((Test-Path $batCfg) -and -not (Test-Path "$batCfg.regalia-bak")) { Copy-Item $batCfg "$batCfg.regalia-bak" }
                $t = Remove-Block (Read-Text $batCfg)
                $nl = [Environment]::NewLine
                [IO.File]::WriteAllText($batCfg, $t + $(if ($t) { $nl + $nl } else { '' }) + $Begin + $nl + '--theme="Regalia"' + $nl + $End + $nl, $noBom)
                Ok "bat: Regalia theme ($batCfg)"
            }
        } else { Skip "bat: 'bat cache --build' failed, theme not selected" }
    } else { Skip 'bat not installed (winget install sharkdp.bat)' }

    if (Get-Command git -ErrorAction SilentlyContinue) {
        $gitInc = [IO.Path]::Combine($ToolsDir, 'git', 'regalia.gitconfig') -replace '\\', '/'
        $have = @(Invoke-Native git @('config', '--global', '--get-all', 'include.path') -Output)
        $old = @($have | Where-Object { $_ -like '*tools/git/regalia.gitconfig' -and $_ -ne $gitInc })
        if ($old) {   # this folder was moved or renamed
            Invoke-Native git @('config', '--global', '--unset-all', 'include.path', 'tools/git/regalia\.gitconfig')
            $have = @()
        }
        if ($have -contains $gitInc) { Ok 'git: Regalia colors already included' }
        else { Invoke-Native git @('config', '--global', '--add', 'include.path', $gitInc); Ok 'git: Regalia colors (include in ~/.gitconfig)' }
        if (Get-Command delta -ErrorAction SilentlyContinue) {
            $pager = @(Invoke-Native git @('config', '--global', '--get', 'core.pager') -Output)[0]
            if (-not $pager) {
                Invoke-Native git @('config', '--global', 'core.pager', 'delta')
                Invoke-Native git @('config', '--global', 'interactive.diffFilter', 'delta --color-only')
                Ok "delta: set as git's pager"
            } else { Skip "delta: core.pager is already set ($pager); left alone" }
        } else { Skip 'delta not installed (winget install dandavison.delta)' }
    } else { Skip 'git not installed' }

    $hxExe = Get-Command hx, helix -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hxExe) {
        $hxDir = Get-HelixDir
        $hxCfg = [IO.Path]::Combine($hxDir, 'config.toml')
        New-Item -ItemType Directory -Force -Path ([IO.Path]::Combine($hxDir, 'themes')) | Out-Null
        foreach ($f in 'regalia.toml', 'regalia_paper.toml') { Copy-Item ([IO.Path]::Combine($ToolsDir, 'helix', $f)) ([IO.Path]::Combine($hxDir, 'themes', $f)) -Force }
        $t = Read-Text $hxCfg
        if ($t -and -not (Test-Path "$hxCfg.regalia-bak")) { Copy-Item $hxCfg "$hxCfg.regalia-bak" }
        # Helix reads config.toml as plain UTF-8: no BOM
        [IO.File]::WriteAllText($hxCfg, (Add-HelixConfig (Remove-HelixConfig $t)), $noBom)
        if ($script:HelixThemeKept) { Skip 'Helix: themes installed; your config.toml already picks a theme (set theme = "regalia" to switch)' }
        else { Ok "Helix: Regalia theme ($hxCfg; :theme regalia_paper for the light one)" }
    } else { Skip 'Helix not installed (winget install Helix.Helix)' }

    if ((Get-Command btop -ErrorAction SilentlyContinue) -and -not $IsWindows -and $PSVersionTable.PSVersion.Major -ge 6) {
        Skip 'btop: run linux/setup/terminal.sh --tools for its theme'
    }
    Skip 'lazygit, ripgrep, jq: themed by the profile hook (no files changed)'
}

Step 'Done'
Write-Host "  Open a new terminal. Font: $esc[1;38;2;200;0;255mJetBrainsMono Nerd Font$esc[0m (Windows Terminal: set by -PatchWindowsTerminal)."
Write-Host "  $esc[38;2;136;136;136mPrompt config: $(Join-Path $Dir 'starship.toml')$esc[0m"
