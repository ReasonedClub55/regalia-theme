# Run once by a Windows Terminal PowerShell profile using -NoExit -File.
$exe = Get-Command fastfetch -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (!$exe -or [Console]::IsOutputRedirected) { return }

$dirs = @((Join-Path $HOME '.config/fastfetch'))
if ($env:XDG_CONFIG_HOME) { $dirs += Join-Path $env:XDG_CONFIG_HOME 'fastfetch' }
if ($env:APPDATA) { $dirs += Join-Path $env:APPDATA 'fastfetch' }
foreach ($dir in $dirs) {
    foreach ($name in 'config.jsonc', 'config.json') {
        $userConfig = Join-Path $dir $name
        if (Test-Path -LiteralPath $userConfig -PathType Leaf) {
            & $exe.Source -c $userConfig
            return
        }
    }
}
$config = if ($env:REGALIA_PLAIN -eq '1') { 'regalia-plain.jsonc' } elseif ($env:REGALIA_FETCH_LOGO -eq 'blocks') { 'regalia-blocks.jsonc' } else { 'regalia.jsonc' }
$placement = @()
if ($Host.UI.RawUI.WindowSize.Width -gt 0 -and $Host.UI.RawUI.WindowSize.Width -lt 110) {
    $placement = @('--logo-position', 'top')
}
& $exe.Source -c (Join-Path $PSScriptRoot "fastfetch/$config") @placement
