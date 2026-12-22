<#
.SYNOPSIS
  Regalia installer for Windows 11. Works in PowerShell 7 and Windows PowerShell 5.1, no admin needed.

.DESCRIPTION
  Sets up the terminal (prompt, colors, font, Windows Terminal, VS Code, command-line tools) and the
  Windows colors (dark mode, window borders, accent and selection colors).

  This runs setup\terminal.ps1 and setup\desktop.ps1. Run those yourself to choose single pieces.

.EXAMPLE
  .\windows\install.ps1              # both, and asks before it downloads anything
  .\windows\install.ps1 -Terminal    # only the terminal
  .\windows\install.ps1 -Desktop     # only the Windows colors
  .\windows\install.ps1 -Wallpaper   # both, and the Regalia wallpaper without asking
  .\windows\install.ps1 -Uninstall   # undo it (add -Terminal or -Desktop to undo one part)
#>
[CmdletBinding()]
param(
    [switch]$Terminal,
    [switch]$Desktop,
    [switch]$Wallpaper,
    [switch]$Yes,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
# Pure ASCII on purpose: Windows PowerShell 5.1 reads BOM-less scripts as ANSI.

$OnWindows = ($PSVersionTable.PSVersion.Major -lt 6) -or $IsWindows
if (-not $OnWindows) {
    Write-Host 'This installer is for Windows. On Linux, run: bash linux/install.sh'
    exit 1
}

$Setup = Join-Path $PSScriptRoot 'setup'
$runTerminal = $Terminal -or -not $Desktop
$runDesktop  = $Desktop -or $Wallpaper -or -not $Terminal

# A checkout downloaded as a ZIP carries the "from the internet" mark, which stops PowerShell from running its scripts
Get-ChildItem $Setup -Filter '*.ps1' | Unblock-File -ErrorAction SilentlyContinue

$failed = @()
if ($runTerminal) {
    $options = @{ Yes = $Yes }
    if ($Uninstall) { $options.Uninstall = $true }
    else { $options.PatchWindowsTerminal = $true; $options.WindowsTerminalHud = $true }
    try { & (Join-Path $Setup 'terminal.ps1') @options }
    catch { $failed += "terminal: $($_.Exception.Message)" }
}
if ($runDesktop) {
    $options = @{ Yes = $Yes }
    if ($Uninstall) { $options.Uninstall = $true }
    elseif ($Wallpaper) { $options.Wallpaper = $true }
    try { & (Join-Path $Setup 'desktop.ps1') @options }
    catch { $failed += "desktop: $($_.Exception.Message)" }
}

if ($failed) {
    Write-Host ''
    foreach ($f in $failed) { Write-Host "Did not finish - $f" }
    exit 1
}
