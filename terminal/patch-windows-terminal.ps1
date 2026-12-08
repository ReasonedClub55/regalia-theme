#Requires -Version 7
<#
.SYNOPSIS
  Merges emulators\windows-terminal-settings.jsonc (Regalia tab theme + profile defaults) into Windows
  Terminal's settings.json. Called by install.ps1 -PatchWindowsTerminal; you don't need to run it yourself.
.DESCRIPTION
  Needs PowerShell 7: settings.json is JSON with comments, which only PowerShell 7's ConvertFrom-Json reads.
  install.ps1 runs this in-process under PowerShell 7, or through pwsh.exe when started from Windows
  PowerShell 5.1. Each file is backed up next to itself first; comments in it are dropped by the rewrite.
  Prints one line per file: "<settings.json>|<backup>".
#>
param(
    [Parameter(Mandatory = $true)][string]$Snippet,   # path to windows-terminal-settings.jsonc
    [Parameter(Mandatory = $true)][string]$Files      # settings.json paths joined with '|'
)
$ErrorActionPreference = 'Stop'
# Pure ASCII on purpose, like install.ps1.

$add = Get-Content $Snippet -Raw | ConvertFrom-Json -AsHashtable
foreach ($f in ($Files -split '\|' | Where-Object { $_ })) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backup = "$f.regalia-$stamp.bak"
    Copy-Item $f $backup
    $s = Get-Content $f -Raw | ConvertFrom-Json -AsHashtable
    if ($null -eq $s) { $s = @{} }
    $s['theme'] = 'Regalia'
    $themes = @()
    if ($s.ContainsKey('themes')) { $themes = @($s['themes'] | Where-Object { $_['name'] -ne 'Regalia' }) }
    $s['themes'] = @($themes + $add['themes'])
    if (-not $s.ContainsKey('profiles')) { $s['profiles'] = @{} }
    if ($s['profiles'] -is [System.Collections.IDictionary]) {
        if (-not $s['profiles'].ContainsKey('defaults')) { $s['profiles']['defaults'] = @{} }
        foreach ($k in $add['profiles']['defaults'].Keys) { $s['profiles']['defaults'][$k] = $add['profiles']['defaults'][$k] }
    }
    $s | ConvertTo-Json -Depth 64 | Set-Content $f -Encoding utf8
    "$f|$backup"
}
