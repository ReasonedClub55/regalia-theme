{{banner}}
# Regalia shell theme for PowerShell 7+ (Windows/Linux/macOS) and Windows PowerShell 5.1.
# Dot-source it from your profile (windows\setup\terminal.ps1 does this for you):
#
#   . "C:\path\to\regalia-theme\apps\terminal\shell\regalia.ps1"
#
# Knobs (set BEFORE dot-sourcing):
#   $env:REGALIA_PLAIN = '1'       ASCII prompt, no Nerd Font needed
#   $env:REGALIA_FETCH_LOGO = 'blocks'  fastfetch shows the block-art skull instead of the braille one
#   $env:REGALIA_NO_PROMPT = '1'   leave your prompt alone, only apply colors
#   $env:REGALIA_TITLE = '0'       Windows Terminal: don't put the status in the tab title
#
# This file is deliberately pure ASCII so Windows PowerShell 5.1 reads it correctly.

$script:RegaliaTerminal = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$env:REGALIA_TERMINAL = $script:RegaliaTerminal
$script:RegaliaTools = Join-Path (Split-Path -Parent $script:RegaliaTerminal) 'cli-tools'
$rgEsc = [char]27

if ($PSVersionTable.PSVersion.Major -lt 6) {
    # Windows PowerShell 5.1: make Nerd Font glyphs survive the console
    try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
}

# -- 1. prompt: Starship, or a built-in fallback with the same look ----------
if ($env:REGALIA_PLAIN -eq '1') {
    $env:STARSHIP_CONFIG = Join-Path $script:RegaliaTerminal 'starship-plain.toml'
} else {
    $env:STARSHIP_CONFIG = Join-Path $script:RegaliaTerminal 'starship.toml'
}

if ($env:REGALIA_NO_PROMPT -ne '1') {
    if (Get-Command starship -ErrorAction SilentlyContinue) {
        Invoke-Expression (& starship init powershell)
    } else {
        function global:prompt {
            $ok = $?
            $rgEsc = [char]27
            $arrow = if ($env:REGALIA_PLAIN -eq '1') { '>' } else { [string][char]0x276F }
            $charColor = if ($ok) { "$rgEsc[1;38;2;{{violet.rgb}}m" } else { "$rgEsc[1;38;2;{{red.rgb}}m" }
            $path = $ExecutionContext.SessionState.Path.CurrentLocation.Path
            if ($path.StartsWith($HOME)) { $path = '~' + $path.Substring($HOME.Length) }
            $path = $path -replace '\p{Cc}', ''   # a folder name can hold escape codes (Linux, macOS): never print them
            $user = [Environment]::UserName
            "`n$rgEsc[1;38;2;{{cyan.rgb}}m/// $rgEsc[0m" +
            "$rgEsc[1;48;2;{{violet.rgb}};38;2;{{void.rgb}}m $user $rgEsc[0m" +
            "$rgEsc[1;48;2;{{panel.rgb}};38;2;{{white.rgb}}m $path $rgEsc[0m`n" +
            "$charColor$arrow$rgEsc[0m "
        }
    }
}

# -- 2. PSReadLine: command-line syntax colors -------------------------------
# Same mapping as zsh: command=cyan, keyword=red, parameter=violet-bright,
# string=cerulean, variable/number=orange, comment=faint, type=violet.
if (Get-Module -ListAvailable -Name PSReadLine) {
    Import-Module PSReadLine -ErrorAction SilentlyContinue
    $rgColors = @{
        Command            = "$rgEsc[38;2;{{cyan.rgb}}m"
        Keyword            = "$rgEsc[38;2;{{red.rgb}}m"
        Parameter          = "$rgEsc[38;2;{{violet-bright.rgb}}m"
        Operator           = "$rgEsc[38;2;{{muted.rgb}}m"
        String             = "$rgEsc[38;2;{{cerulean.rgb}}m"
        Variable           = "$rgEsc[38;2;{{orange.rgb}}m"
        Number             = "$rgEsc[38;2;{{orange.rgb}}m"
        Type               = "$rgEsc[38;2;{{violet.rgb}}m"
        Member             = "$rgEsc[38;2;{{violet-bright.rgb}}m"
        Comment            = "$rgEsc[3;38;2;{{faint.rgb}}m"
        Default            = "$rgEsc[38;2;{{normal.rgb}}m"
        Error              = "$rgEsc[1;38;2;{{red.rgb}}m"
        Emphasis           = "$rgEsc[1;38;2;{{cyan.rgb}}m"
        Selection          = "$rgEsc[48;2;{{term-selection.rgb}};38;2;{{white.rgb}}m"
        ContinuationPrompt = "$rgEsc[38;2;{{violet.rgb}}m"
    }
    try { Set-PSReadLineOption -Colors $rgColors } catch { }
    # PSReadLine 2.1+ only
    try { Set-PSReadLineOption -Colors @{ InlinePrediction = "$rgEsc[38;2;{{faint.rgb}}m" } } catch { }
    try {
        Set-PSReadLineOption -Colors @{
            ListPrediction         = "$rgEsc[38;2;{{violet.rgb}}m"
            ListPredictionSelected = "$rgEsc[48;2;{{panel.rgb}}m"
        }
    } catch { }
    try { Set-PSReadLineOption -ContinuationPrompt '/// ' } catch { }
    Remove-Variable rgColors -ErrorAction SilentlyContinue
}

# -- 3. $PSStyle: Get-ChildItem colors, tables, errors, progress (PS 7.2+) ----
if ($PSVersionTable.PSVersion -ge [version]'7.2' -and $null -ne $PSStyle) {
    $PSStyle.FileInfo.Directory    = "$rgEsc[1;38;2;{{violet.rgb}}m"
    $PSStyle.FileInfo.SymbolicLink = "$rgEsc[38;2;{{cyan.rgb}}m"
    $PSStyle.FileInfo.Executable   = "$rgEsc[1;38;2;{{green.rgb}}m"
    $rgExt = @{
        "$rgEsc[38;2;{{orange.rgb}}m"        = '.zip .tar .gz .tgz .xz .bz2 .7z .rar .zst .msi .cab .iso'
        "$rgEsc[38;2;{{cerulean.rgb}}m"      = '.png .jpg .jpeg .gif .webp .svg .ico .bmp .mp4 .mkv .mov .mp3 .wav .flac'
        "$rgEsc[38;2;{{violet-bright.rgb}}m" = '.md .txt .pdf .docx .xlsx .pptx .csv'
        "$rgEsc[38;2;{{yellow.rgb}}m"        = '.json .yaml .yml .toml .ini .conf .cfg .xml .env .lock'
        "$rgEsc[38;2;{{faint.rgb}}m"         = '.bak .tmp .log .old .orig .cache'
        "$rgEsc[1;38;2;{{red.rgb}}m"         = '.pem .key .crt .cer .p12 .pfx .kdbx .gpg .asc'
        "$rgEsc[38;2;{{green.rgb}}m"         = '.ps1 .psm1 .psd1 .sh .bat .cmd .exe'
    }
    foreach ($style in $rgExt.Keys) {
        foreach ($ext in $rgExt[$style].Split(' ')) { $PSStyle.FileInfo.Extension[$ext] = $style }
    }
    Remove-Variable rgExt, style, ext -ErrorAction SilentlyContinue

    $PSStyle.Formatting.TableHeader     = "$rgEsc[1;38;2;{{violet.rgb}}m"
    try { $PSStyle.Formatting.CustomTableHeaderLabel = "$rgEsc[1;3;38;2;{{violet.rgb}}m" } catch { }  # 7.3+
    $PSStyle.Formatting.FormatAccent    = "$rgEsc[1;38;2;{{cyan.rgb}}m"
    $PSStyle.Formatting.ErrorAccent     = "$rgEsc[1;38;2;{{cyan.rgb}}m"
    $PSStyle.Formatting.Error           = "$rgEsc[38;2;{{red.rgb}}m"
    $PSStyle.Formatting.Warning         = "$rgEsc[38;2;{{yellow.rgb}}m"
    $PSStyle.Formatting.Verbose         = "$rgEsc[38;2;{{cyan.rgb}}m"
    $PSStyle.Formatting.Debug           = "$rgEsc[38;2;{{dim.rgb}}m"
    $PSStyle.Progress.Style             = "$rgEsc[1;38;2;{{violet.rgb}}m"
}

# -- 4. tools shared with bash/zsh -------------------------------------------
# fzf (Windows build reads the same variable)
$rgFzf = "--color=fg:{{muted}},bg:-1,hl:{{violet}},fg+:{{white}},bg+:{{panel}},hl+:{{violet-bright}},info:{{dim}},prompt:{{violet}},pointer:{{violet}},marker:{{green}},spinner:{{cyan}},header:{{cerulean}},border:{{steel}},gutter:-1,query:{{white}} --border=sharp --prompt=`"/// `" --marker=+"
if (-not ("$env:FZF_DEFAULT_OPTS" -like '*bg+:{{panel}}*')) {
    $env:FZF_DEFAULT_OPTS = ($rgFzf + ' ' + "$env:FZF_DEFAULT_OPTS").Trim()
}
Remove-Variable rgFzf -ErrorAction SilentlyContinue

# Linux/macOS pwsh: also color GNU ls / eza if you shell out to them
if (-not $IsWindows -and $PSVersionTable.PSVersion.Major -ge 6 -and -not $env:LS_COLORS) {
    $env:LS_COLORS = "di=1;38;2;{{violet.rgb}}:ln=38;2;{{cyan.rgb}}:ex=1;38;2;{{green.rgb}}:or=38;2;{{red.rgb}}:mi=38;2;{{red.rgb}}:pi=38;2;{{yellow.rgb}}:so=38;2;{{violet-bright.rgb}}"
}

# -- 5. fastfetch: Regalia layout, unless you keep a fastfetch config of your own
# This only changes what typing `fastfetch` shows. The snapshot when a tab opens comes from
# start-fastfetch.ps1 (see windows\README.md), so it is never shown twice.
if (Get-Command fastfetch -CommandType Application -ErrorAction SilentlyContinue) {
    $rgFfOwn = @([IO.Path]::Combine($HOME, '.config', 'fastfetch', 'config.jsonc'), [IO.Path]::Combine($HOME, '.config', 'fastfetch', 'config.json'))
    if ($env:APPDATA) { $rgFfOwn += [IO.Path]::Combine($env:APPDATA, 'fastfetch', 'config.jsonc') }
    if (-not ($rgFfOwn | Where-Object { Test-Path $_ })) {
        function global:fastfetch {
            $exe = (Get-Command fastfetch -CommandType Application | Select-Object -First 1).Source
            $cfg = if ($env:REGALIA_PLAIN -eq '1') { 'regalia-plain.jsonc' } elseif ($env:REGALIA_FETCH_LOGO -eq 'blocks') { 'regalia-blocks.jsonc' } else { 'regalia.jsonc' }
            # the skull logo needs ~110 columns beside the info: in a narrower window it goes on top
            $top = @(); try { if ($Host.UI.RawUI.WindowSize.Width -lt 110) { $top = @('--logo-position', 'top') } } catch { }
            & $exe -c ([IO.Path]::Combine($env:REGALIA_TERMINAL, 'fastfetch', $cfg)) @top @args
        }
    }
    Remove-Variable rgFfOwn -ErrorAction SilentlyContinue
}

# -- 6. CLI tools: colors only, and only where you haven't set your own ---------
if (-not $env:COLORTERM -and ($env:WT_SESSION -or $env:TERM_PROGRAM -in @('vscode', 'iTerm.app', 'ghostty'))) {
    $env:COLORTERM = 'truecolor'
}
if (-not $env:RIPGREP_CONFIG_PATH) { $env:RIPGREP_CONFIG_PATH = [IO.Path]::Combine($script:RegaliaTools, 'ripgrep', 'regalia.ripgreprc') }
if (-not $env:JQ_COLORS) { $env:JQ_COLORS = '{{jq_colors}}' }
if (-not $env:LG_CONFIG_FILE -and (Get-Command lazygit -CommandType Application -ErrorAction SilentlyContinue)) {
    $rgLg = @([IO.Path]::Combine($script:RegaliaTools, 'lazygit', 'regalia.yml'))
    $rgLgOwn = @([IO.Path]::Combine($HOME, '.config', 'lazygit', 'config.yml'))
    if ($env:APPDATA) { $rgLgOwn = @([IO.Path]::Combine($env:APPDATA, 'lazygit', 'config.yml')) + $rgLgOwn }
    if ($env:XDG_CONFIG_HOME) { $rgLgOwn = @([IO.Path]::Combine($env:XDG_CONFIG_HOME, 'lazygit', 'config.yml')) + $rgLgOwn }
    $rgLgFound = $rgLgOwn | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($rgLgFound) { $rgLg += $rgLgFound }
    $env:LG_CONFIG_FILE = $rgLg -join ','
    Remove-Variable rgLg, rgLgOwn, rgLgFound -ErrorAction SilentlyContinue
}

# -- 7. Windows Terminal tab title: the HUD status (folder // host LAN-IP // VPN) --
# Windows Terminal has no status bar, so the status goes in the tab title, refreshed at each prompt
# (network looked up at most every 10 s, straight from .NET: a few ms). REGALIA_TITLE=0 turns it off.
if ($env:WT_SESSION -and $function:prompt -and
    $function:prompt.ToString() -notmatch 'Update-RegaliaTitle') {
    $global:RegaliaNetAt = [datetime]::MinValue
    $global:RegaliaNet = ''
    function global:Get-RegaliaNet {
        $vpnRx = 'wireguard|wintun|tap-windows|openvpn|tailscale|anyconnect|cisco|pangp|globalprotect|fortinet|forticlient|zerotier|nordlynx|mullvad|proton|vpn'
        $lan = ''; $vpn = ''
        try {
            foreach ($n in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
                if ($n.OperationalStatus -ne 'Up' -or $n.NetworkInterfaceType -eq 'Loopback') { continue }
                $props = $n.GetIPProperties()
                $v4 = @($props.UnicastAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not $_.Address.ToString().StartsWith('169.254.') })
                if (-not $v4) { continue }
                $ip = $v4[0].Address.ToString()
                if ($n.NetworkInterfaceType -eq 'Ppp' -or ($n.Description + ' ' + $n.Name) -match $vpnRx) {
                    if (-not $vpn) { $vpn = $ip }
                } elseif (-not $lan -and @($props.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.ToString() -ne '0.0.0.0' })) {
                    $lan = $ip
                }
            }
        } catch { }
        $sep = ' // '
        $lanTxt = if ($lan) { ' ' + $lan } else { ' offline' }
        $vpnTxt = if ($vpn) { 'VPN ' + $vpn } else { 'VPN off' }
        $name = try { [System.Net.Dns]::GetHostName() } catch { [Environment]::MachineName }
        $name + $lanTxt + $sep + $vpnTxt
    }
    function global:Update-RegaliaTitle {
        $now = [datetime]::UtcNow
        if (($now - $global:RegaliaNetAt).TotalSeconds -ge 10) { $global:RegaliaNet = Get-RegaliaNet; $global:RegaliaNetAt = $now }
        $here = $ExecutionContext.SessionState.Path.CurrentLocation.Path
        $leaf = if ($here -eq $HOME) { '~' } else { Split-Path -Leaf $here }
        if (-not $leaf) { $leaf = $here }
        $leaf = $leaf -replace '\p{Cc}', ''   # a folder name can hold escape codes (Linux, macOS): keep them out of the title
        try { $Host.UI.RawUI.WindowTitle = $leaf + ' // ' + $global:RegaliaNet } catch { }
    }
    # run the prompt you already have (Starship or the built-in one) first, so it still sees $? untouched
    $global:RegaliaInnerPrompt = $function:prompt
    function global:prompt {
        $out = & $global:RegaliaInnerPrompt
        if ($env:REGALIA_TITLE -ne '0') { Update-RegaliaTitle }
        # Keep an empty row under the prompt, so it never sits on the HUD frame at the bottom of the window:
        # down three rows (a blank one and the prompt's two), which scrolls if there is no room, and back up.
        $rgEsc = [char]27
        [Console]::Write("${rgEsc}D${rgEsc}D${rgEsc}D${rgEsc}[3A")
        $out
    }
}

Remove-Variable rgEsc -ErrorAction SilentlyContinue
