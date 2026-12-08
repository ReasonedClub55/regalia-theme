# Regalia terminal

The Regalia look for your shell: one Starship prompt shared by **PowerShell, Bash and
Zsh** on **Windows, Linux and macOS**, matching color schemes for the common terminal apps,
and a host / IP / VPN status bar. Plum-black void, violet slab with black ink, cyan `///` prefix,
and slanted sharp cuts that echo the notched corners.

```
///  ◢  user ◤ …/regalia-app/src ◤  main !1?2  v22 ◤──────────────── ⧗ 4s ×1  zsh 14:02
❯
```

For the Fastfetch snapshot when a terminal opens, start with the [setup guides](../platforms/README.md).
This page covers the rest.

## Quick start

Keep the checkout somewhere permanent: everything below points at it, so `git pull` updates every shell.

**Linux / WSL** (Bash and Zsh). Add the options you want to the Fastfetch installer:

```bash
bash terminal/install.sh --starship --shell --tmux
```

| Option | Adds |
|---|---|
| (none) | the Fastfetch snapshot when an interactive shell opens |
| `--starship` | the Regalia Starship prompt in Zsh |
| `--shell` | the [shell hook](#the-shell-hook) in Bash and Zsh: prompt, colors, Windows Terminal tab status |
| `--tmux` | the tmux theme with the [status bar](#status-bar-host-ip-connection) |
| `--uninstall` | removes everything the installer added |

Rerunning it replaces its own entries, so it is safe to run again after moving the checkout.

**Windows** (PowerShell 7 or Windows PowerShell 5.1):

```powershell
& $HOME\regalia-theme\terminal\install.ps1 -PatchWindowsTerminal
```

If Windows PowerShell refuses to run scripts, start it as
`powershell -ExecutionPolicy Bypass -File $HOME\regalia-theme\terminal\install.ps1 ...` (this run only).

| Step | What it does |
|---|---|
| Starship | installs it with winget, else scoop (asks first) |
| Font | JetBrainsMono Nerd Font for your user, no admin (asks first) |
| Profile hook | dot-sources `shell\regalia.ps1` from the PowerShell 7 **and** 5.1 profiles |
| Windows Terminal | the "Regalia" color scheme as a fragment; `-PatchWindowsTerminal` makes it the default, sets the font and adds the violet tab theme |
| WezTerm | writes `~\.wezterm.lua` if WezTerm is installed and has no config yet |

It backs up each file it changes once (`*.regalia-bak`), asks before downloading (`-Yes` skips the questions)
and undoes its changes with `-Uninstall`. On **WSL**, the window is a Windows app: run `install.ps1` on Windows
for the font and Windows Terminal, and `install.sh` inside WSL for the shell.

## What's in here

```
starship.toml              the prompt (Nerd Font)
starship-plain.toml        same look, ASCII only (REGALIA_PLAIN=1)
shell/regalia.sh           bash + zsh: prompt, LS_COLORS, grep, man pages, fzf, zsh highlighting, tab status
shell/regalia.ps1          PowerShell: prompt, PSReadLine syntax colors, $PSStyle file colors, fzf, tab status
emulators/
  wezterm.lua              full config with the status bar (identical on all three OSes)
  regalia-status.lua       the WezTerm status bar on its own (already built into wezterm.lua)
  windows-terminal.json    color scheme fragment
  windows-terminal-settings.jsonc   theme + profile defaults to paste, or merged by -PatchWindowsTerminal
  kitty.conf  alacritty.toml  ghostty/Regalia  Regalia.itermcolors
  Regalia.colorscheme      QTerminal (Kali's default) + Konsole
  xfce4-terminal.theme     xfce4-terminal preset
fastfetch/
  regalia.jsonc            system summary with the Regalia skull in braille, 24-bit gradient
  regalia-plain.jsonc      same layout, ASCII-only skull
  regalia-skull.ansi       the logo on its own: cat it (Get-Content in PowerShell)
  vpn-windows.ps1          the Windows VPN line, readable (the configs run it base64-encoded)
tmux/
  regalia.conf             tmux theme + the same bottom status bar
  regalia-status.sh        prints the bar's right side (POSIX sh)
start-fastfetch.sh  start-fastfetch.ps1  init-starship.zsh  install.sh  install.ps1  patch-windows-terminal.ps1
```

Everything in `shell/`, `emulators/`, `fastfetch/`, `tmux/` and the two `starship*.toml` files is **generated** from
`tokens/regalia.tokens.json` + `src/terminal/*`. Change a color there, run `npm run build`,
and every shell, prompt and terminal picks it up.

## The rules it follows

- **Font**: terminals need monospace, so it's **JetBrains Mono** (Nerd Font build for the icons).
  Rajdhani stays in the web/UI layer.
- **Colors**: the exact token palette. Violet `#c800ff` is the accent, cyan `#00f0ff` is the signal color and the
  cursor, and red/orange/yellow/green appear only when something has a status (error, slow command, dirty repo, done).
- **Black ink on signal fills**: the user slab is black on violet. Root turns the name into a red badge.
- **Sharp**: slanted cuts (`◢` `◤`), block cursor, square tabs, `fzf --border=sharp`, nothing rounded.
- **Same syntax colors in every shell**: command = cyan, keyword = red, option = violet-bright,
  string = cerulean, variable/number = orange, comment = faint.

## The shell hook

`shell/regalia.sh` (Bash, Zsh) and `shell/regalia.ps1` (PowerShell) set:

- the **prompt**: Starship with `starship.toml`, or a built-in prompt with the same slab look when Starship is missing;
- **colors**: `LS_COLORS` (ls, eza, fd, zsh completion), grep matches, man pages, fzf, Zsh syntax highlighting and
  autosuggestions, PSReadLine and `$PSStyle` (file listings, tables, errors, progress);
- **`fastfetch`** typed by hand uses the Regalia layout, unless you keep your own `~/.config/fastfetch/config.jsonc`.
  The snapshot when a terminal opens stays with `start-fastfetch`, so it never shows twice;
- **the tab title in Windows Terminal**: `folder // host LAN-IP // VPN 10.10.14.7` (or `VPN off`), refreshed at each
  prompt, with the network checked at most every 10 seconds. Windows Terminal has no status bar, so this stands in for one;
- `COLORTERM=truecolor` in terminals that support 24-bit color without saying so.

Knobs, set before the hook loads (top of `~/.bashrc`/`~/.zshrc`, or `$PROFILE`):

| Variable | Effect |
|---|---|
| `REGALIA_PLAIN=1` | ASCII prompt and fastfetch logo, no Nerd Font needed (servers, old consoles) |
| `REGALIA_NO_PROMPT=1` | keep your current prompt, only apply colors |
| `REGALIA_NO_LS=1` | (bash/zsh) leave `LS_COLORS` alone |
| `REGALIA_TITLE=0` | leave the Windows Terminal tab title alone |

## Terminal setup, by app

**WezTerm** (works the same on Windows, Linux and macOS): `~/.wezterm.lua` →
`return dofile('/path/to/regalia-theme/terminal/emulators/wezterm.lua')`. `install.ps1` writes this for you if you
have no config yet. Tabs use the same slanted cuts as the prompt, and the [status bar](#status-bar-host-ip-connection) runs along the bottom.

**Windows Terminal**: `install.ps1` adds the scheme as a fragment. `-PatchWindowsTerminal` (needs PowerShell 7
installed, but the installer itself can run from either PowerShell) also sets it as the default for every profile, sets the
font and block cursor, and adds a violet-tab theme. Or paste `emulators/windows-terminal-settings.jsonc` into settings.json yourself.

**QTerminal** (Kali's default): copy `emulators/Regalia.colorscheme` to `~/.config/qterminal.org/color-schemes/`, then pick
**Regalia** under Preferences → Appearance → Color scheme.

**xfce4-terminal**: copy `emulators/xfce4-terminal.theme` to `~/.local/share/xfce4/terminal/colorschemes/`, then pick
**Regalia** under Preferences → Colors → Presets.

**Konsole**: copy `emulators/Regalia.colorscheme` to `~/.local/share/konsole/` and pick it in the profile.

**Kitty**: `include /path/to/regalia-theme/terminal/emulators/kitty.conf` (uses Kitty's `slant` tab style).

**Alacritty**: in `alacritty.toml`: `[general]` → `import = ["/path/to/regalia-theme/terminal/emulators/alacritty.toml"]`.

**Ghostty**: copy `emulators/ghostty/Regalia` to `~/.config/ghostty/themes/`, then `theme = Regalia`.

**iTerm2**: Settings → Profiles → Colors → Color Presets → Import → `emulators/Regalia.itermcolors`. Set the font to JetBrainsMono Nerd Font.

## Status bar: host, IP, connection

![status bar](../screenshots/status-bar.png)

<sub>tmux with the generated theme, sample values.</sub>

A strip along the bottom of the window. It starts in the bottom-right corner and builds leftward:

```
[ tabs ... ]                     14:02 ◢ VPN 10.10.14.7 ◢ 192.168.1.20 ◢ HOSTNAME ┘
```

| Block | Shows |
|---|---|
| hostname (violet, in the corner) | short host name, domain stripped |
| IP (panel) | IPv4 of the interface holding the default route (Wi-Fi/Ethernet) |
| connection | cyan `VPN <tunnel IP>` when a tunnel is up (tun/tap/wg/utun/ppp, Tailscale, WireGuard, OpenVPN, AnyConnect, GlobalProtect…); green interface name when online; red `OFFLINE` when nothing has an address |
| clock (dim, far left) | `HH:MM` |

Docker/Podman bridges, veth pairs, VirtualBox/VMware/Hyper-V/WSL adapters and loopback are ignored, so the IP is
the one other machines can reach. A full-tunnel VPN that takes over the default route still shows your LAN IP
next to the tunnel IP. Network state is cached and re-read every 10 s (WezTerm) or 5 s (tmux), never per redraw.

It's built for two places, because the terminal app is what draws a bar, not the shell:

**WezTerm** (Windows, Linux, macOS; on by default in `emulators/wezterm.lua`). It reads `ipconfig` on Windows,
`route`/`ifconfig` on macOS, `ip` on Linux (falling back to `ifconfig`, then `hostname -I`). Options, set before the `dofile`:

```lua
-- ~/.wezterm.lua
REGALIA_STATUS = { position = 'top', show_clock = false, refresh_seconds = 30 }   -- or false to turn it off
return dofile('/path/to/regalia-theme/terminal/emulators/wezterm.lua')
```

Keys: `position` (`'bottom'`/`'top'`), `refresh_seconds`, `show_clock`, `show_ip`, `show_connection`, `show_hostname`, `plain` (no Nerd Font glyphs).

**tmux** 3.2+ (Linux, WSL, macOS). `bash terminal/install.sh --tmux` adds this to `~/.tmux.conf`; or add it yourself:

```tmux
set -g @regalia_dir '/path/to/regalia-theme/terminal/tmux'
source-file '/path/to/regalia-theme/terminal/tmux/regalia.conf'
```

Knobs, set before `source-file`: `set -g @regalia_plain 1` (no glyphs), `set -g @regalia_clock 0`, `set -g @regalia_position top`.
Run `sh terminal/tmux/regalia-status.sh --raw` to see what it detects.

**Windows Terminal, QTerminal, Kitty, Alacritty, Ghostty, iTerm2** can't run a script into their own window frame. Use
WezTerm, or run tmux inside them (on Windows: inside WSL). Windows Terminal shows the status in its tab title instead,
through the [shell hook](#the-shell-hook).

## Fastfetch

![fastfetch layout](../screenshots/fastfetch.png)

<sub>Layout preview drawn from the generated config with sample values.</sub>

The skull in braille with its magenta → violet → cyan → green gradient, violet keys, cyan `///` section headers,
usage bars that go green → yellow → red, and a **NETWORK** section that matches the status bar: the LAN IP and
interface, then the VPN tunnel IP in cyan (or `off`). The last two rows show your 16 terminal colors.
The [setup guides](../platforms/README.md) show it when a terminal opens.

The VPN line uses `tmux/regalia-status.sh` on Linux and macOS (found through `$REGALIA_TERMINAL`, which the startup
launcher and the shell hook set) and .NET's network list on Windows: tunnel adapters such as WireGuard, OpenVPN,
Tailscale, AnyConnect and GlobalProtect, and built-in Windows VPN connections. An adapter that is up but holds only a
`169.254.x.x` address is not connected, so it shows `off`. `fastfetch/vpn-windows.ps1` is the readable copy of what runs.

## Optional extras that pick up the colors automatically

- **eza / fd / zsh completion** read `LS_COLORS`.
- **fzf** gets the theme through `FZF_DEFAULT_OPTS` (your own options still apply after it).
- **zsh-syntax-highlighting / zsh-autosuggestions**: styles are pre-set; just load the plugins.
