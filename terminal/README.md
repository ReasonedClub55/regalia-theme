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
| `--vscode` | the [Regalia VS Code extension](../vscode/README.md), in `code`, `codium` or `cursor` |
| `--tools` | the [CLI tool themes](#cli-tools) for bat, git (+ delta) and btop, for the ones you have |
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
| Windows Terminal | the "Regalia" color scheme as a fragment; `-PatchWindowsTerminal` makes it the default, sets the font and adds the violet tab theme; `-WindowsTerminalHud` adds the [HUD profiles](#windows-terminal-hud) |
| VS Code | the [Regalia extension](../vscode/README.md), if `code` (or `codium`, `cursor`) is on PATH; `-NoVSCode` skips it |
| CLI tools | the [bat theme and git colors](#cli-tools) (+ delta), for the tools you have; `-NoTools` skips them |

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
  windows-terminal.json    color scheme fragment
  windows-terminal-settings.jsonc   theme + profile defaults to paste, or merged by -PatchWindowsTerminal
  windows-terminal-hud.hlsl          HUD pixel shader: notched frame, grid, glow, scanlines
  kitty.conf  alacritty.toml  ghostty/Regalia  Regalia.itermcolors
  Regalia.colorscheme      QTerminal (Kali's default) + Konsole
  xfce4-terminal.theme     xfce4-terminal preset
  vscode-settings.json     editor + terminal settings to pair with the VS Code extension
fastfetch/
  regalia.jsonc            system summary with the Regalia skull in braille, 24-bit gradient
  regalia-plain.jsonc      same layout, ASCII-only skull
  regalia-blocks.jsonc     same layout, the skull as solid block art (REGALIA_FETCH_LOGO=blocks)
  regalia-skull.ansi       the logo on its own: cat it (Get-Content in PowerShell)
  regalia-blocks.ansi      the block-art logo on its own
  vpn-windows.ps1          the Windows VPN line, readable (the configs run it base64-encoded)
tmux/
  regalia.conf             tmux theme + the same bottom status bar
  regalia-status.sh        prints the bar's right side (POSIX sh)
tools/
  bat/Regalia.tmTheme      bat syntax theme (+ Regalia Paper), also used by delta
  git/regalia.gitconfig    git colors + a delta feature ([include] it)
  btop/regalia.theme       btop theme
  lazygit/regalia.yml      lazygit theme, sharp borders
  ripgrep/regalia.ripgreprc  rg match colors
start-fastfetch.sh  start-fastfetch.ps1  init-starship.zsh  install.sh  install.ps1  patch-windows-terminal.ps1
```

Everything in `shell/`, `emulators/`, `fastfetch/`, `tmux/`, `tools/` and the two `starship*.toml` files is **generated** from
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
- the [CLI tools](#cli-tools) that read an environment variable: `RIPGREP_CONFIG_PATH`, `JQ_COLORS` and `LG_CONFIG_FILE`,
  each only if you haven't set it yourself;
- `COLORTERM=truecolor` in terminals that support 24-bit color without saying so.

Knobs, set before the hook loads (top of `~/.bashrc`/`~/.zshrc`, or `$PROFILE`):

| Variable | Effect |
|---|---|
| `REGALIA_PLAIN=1` | ASCII prompt and fastfetch logo, no Nerd Font needed (servers, old consoles) |
| `REGALIA_FETCH_LOGO=blocks` | fastfetch shows the skull as solid block art instead of braille dots (`REGALIA_PLAIN=1` still wins) |
| `REGALIA_NO_PROMPT=1` | keep your current prompt, only apply colors |
| `REGALIA_NO_LS=1` | (bash/zsh) leave `LS_COLORS` alone |
| `REGALIA_TITLE=0` | leave the Windows Terminal tab title alone |

## Terminal setup, by app

**Windows Terminal**: `install.ps1` adds the scheme as a fragment. `-PatchWindowsTerminal` (needs PowerShell 7
installed, but the installer itself can run from either PowerShell) also sets it as the default for every profile, sets the
font and block cursor, and adds a violet-tab theme. Or paste `emulators/windows-terminal-settings.jsonc` into settings.json yourself.

### Windows Terminal HUD

![Windows Terminal HUD shader](../screenshots/windows-terminal-hud.png)

<sub>The HUD shader rendered over a sample session (a WebGL port of the same HLSL, sample values).</sub>

```powershell
& $HOME\regalia-theme\terminal\install.ps1 -WindowsTerminalHud
```

Adds **Regalia HUD** profiles to the new-tab menu (PowerShell, plus one per WSL distro) as a fragment, so it works from
Windows PowerShell 5.1 and never edits settings.json. Restart Windows Terminal, then pick one, or make it the default
under Settings > Startup > Default profile. What they turn on:

- **The HUD shader** (`emulators/windows-terminal-hud.hlsl`): the notched violet frame and cyan corner brackets, a faint
  grid with tick marks behind the text, violet glow along the edges, a soft glow on colored text, light scanlines.
  It is drawn at your display's real scale. Switch parts off at the top of the file (`#define RG_GRID 0`, ...) and open
  a new tab. `RG_SWEEP 1` adds a moving scan band, but then Windows Terminal redraws every frame.
- **Status in the tab title** (the [shell hook](#the-shell-hook)): `folder // host LAN-IP // VPN`, in PowerShell and in
  bash/zsh under WSL (with `install.sh --shell` run there). `REGALIA_TITLE=0` turns it off.
- A plain margin around the frame, with the text set a few pixels in from it (`RG_INSET_X`/`RG_INSET_Y`). Windows Terminal
  puts its own padding outside the shader, so the shader moves the text itself; mouse selection lands that many pixels
  off, and setting both to 0 turns the shift off. Also: scrollbar hidden (the mouse wheel still scrolls), block cursor,
  Regalia colors.

To put the shader on a profile you already have, add to it in settings.json:
`"experimental.pixelShaderPath": "C:\\path\\to\\regalia-theme\\terminal\\emulators\\windows-terminal-hud.hlsl"`
and `"padding": "12, 10"`. `-Uninstall` removes the HUD profiles with the rest.

On Kali / Xfce, `../desktop/install.sh` sets up QTerminal and xfce4-terminal for you along with the rest of the desktop.

**QTerminal** (Kali's default): copy `emulators/Regalia.colorscheme` to `~/.config/qterminal.org/color-schemes/`, then pick
**Regalia** under Preferences → Appearance → Color scheme.

**xfce4-terminal**: copy `emulators/xfce4-terminal.theme` to `~/.local/share/xfce4/terminal/colorschemes/`, then pick
**Regalia** under Preferences → Colors → Presets.

**Konsole**: copy `emulators/Regalia.colorscheme` to `~/.local/share/konsole/` and pick it in the profile.

**Kitty**: `include /path/to/regalia-theme/terminal/emulators/kitty.conf` (uses Kitty's `slant` tab style).

**Alacritty**: in `alacritty.toml`: `[general]` → `import = ["/path/to/regalia-theme/terminal/emulators/alacritty.toml"]`.

**Ghostty**: copy `emulators/ghostty/Regalia` to `~/.config/ghostty/themes/`, then `theme = Regalia`.

**VS Code** (and VSCodium, Cursor): the editor theme is an extension in [`../vscode`](../vscode/README.md), **Regalia**
(dark) and **Regalia Paper** (light). `install.ps1` and `install.sh --vscode` install it for you. Then merge
`emulators/vscode-settings.json` (JetBrains Mono, block cursor, automatic light/dark switch) into your settings.json.

**iTerm2**: Settings → Profiles → Colors → Color Presets → Import → `emulators/Regalia.itermcolors`. Set the font to JetBrainsMono Nerd Font.

## Status bar: host, IP, connection

![status bar](../screenshots/status-bar.png)

<sub>tmux with the generated theme, sample values.</sub>

A strip along the bottom of tmux. It starts in the bottom-right corner and builds leftward:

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
next to the tunnel IP. Network state is cached and re-read every 5 s, never per redraw.

It needs **tmux** 3.2+ (Linux, WSL, macOS). `bash terminal/install.sh --tmux` adds this to `~/.tmux.conf`; or add it yourself:

```tmux
set -g @regalia_dir '/path/to/regalia-theme/terminal/tmux'
source-file '/path/to/regalia-theme/terminal/tmux/regalia.conf'
```

Knobs, set before `source-file`: `set -g @regalia_plain 1` (no glyphs), `set -g @regalia_clock 0`, `set -g @regalia_position top`.
Run `sh terminal/tmux/regalia-status.sh --raw` to see what it detects.

**Windows Terminal, QTerminal, Kitty, Alacritty, Ghostty, iTerm2** can't run a script into their own window frame, so
run tmux inside them (on Windows: inside WSL). Windows Terminal also shows the status in its tab title,
through the [shell hook](#the-shell-hook).

## Fastfetch

![fastfetch layout](../screenshots/fastfetch.png)

<sub>Layout preview drawn from the generated config with sample values.</sub>

The skull in braille with its magenta → violet → cyan → green gradient, violet keys, cyan `///` section headers,
usage bars that go green → yellow → red, and a **NETWORK** section that matches the status bar: the LAN IP and
interface, then the VPN tunnel IP in cyan (or `off`). The last two rows show your 16 terminal colors.
The [setup guides](../platforms/README.md) show it when a terminal opens.

Prefer a solid skull? Set `REGALIA_FETCH_LOGO=blocks` (`$env:REGALIA_FETCH_LOGO = 'blocks'` in PowerShell, or a
user environment variable on Windows so the startup snapshot sees it too) and fastfetch uses `regalia-blocks.jsonc`:
the same layout with the skull drawn in block characters, 48 × 23, closest to the artwork. It needs a truecolor
terminal but no Nerd Font. `cat terminal/fastfetch/regalia-blocks.ansi` shows it on its own.

The VPN line uses `tmux/regalia-status.sh` on Linux and macOS (found through `$REGALIA_TERMINAL`, which the startup
launcher and the shell hook set) and .NET's network list on Windows: tunnel adapters such as WireGuard, OpenVPN,
Tailscale, AnyConnect and GlobalProtect, and built-in Windows VPN connections. An adapter that is up but holds only a
`169.254.x.x` address is not connected, so it shows `off`. `fastfetch/vpn-windows.ps1` is the readable copy of what runs.

## CLI tools

![bat, delta and btop in Regalia](../screenshots/cli-tools.png)

<sub>Real output from bat, delta (via `git diff`) and btop with the generated themes.</sub>

The everyday tools get the same palette: keywords red, functions cyan, strings cerulean, numbers orange,
violet for structure. The bat theme is generated from the VS Code theme, so code looks the same in your editor,
in `bat` and in a `git diff`.

| Tool | What you get | How it's wired |
|---|---|---|
| **bat** | `Regalia` / `Regalia Paper` syntax themes | installer copies them, runs `bat cache --build`, selects `--theme="Regalia"` in bat's config unless yours already picks one |
| **git** | branch, status, diff, log decorations, blame (recent lines violet) | installer adds `[include] path = …/tools/git/regalia.gitconfig` to `~/.gitconfig` |
| **delta** | side gutters, tinted +/− lines, boxed hunk headers, Regalia syntax | same git include; installer sets `core.pager = delta` only if you have delta **and** no pager set |
| **btop** | full theme, square corners | installer copies the theme and sets `color_theme` + `rounded_corners = False` (Linux), backing up `btop.conf` once |
| **lazygit** | violet active border, deep-violet selected line, sharp borders | shell hook sets `LG_CONFIG_FILE` to the theme **plus** your own `config.yml` (yours wins) |
| **ripgrep** | bold violet matches, cyan paths, grey line numbers | shell hook sets `RIPGREP_CONFIG_PATH` |
| **jq** | keys violet, strings cerulean, numbers orange | shell hook sets `JQ_COLORS` (256-color: jq can't take 24-bit codes) |

Run `bash terminal/install.sh --tools` on Linux. On Windows, `install.ps1` does bat and git unless you pass `-NoTools`.
The installers only touch tools that are installed. `--uninstall` / `-Uninstall` removes the bat and git entries; a
`core.pager = delta` they set and the btop theme stay (restore `btop.conf.regalia-bak` to undo btop).
On Debian and Kali, bat is installed as `batcat`; the installer handles both names.

By hand:

```bash
git config --global --add include.path ~/regalia-theme/terminal/tools/git/regalia.gitconfig
```

```bash
mkdir -p "$(bat --config-dir)/themes" && cp ~/regalia-theme/terminal/tools/bat/*.tmTheme "$(bat --config-dir)/themes/" && bat cache --build
```

Want delta in the light theme? `git config --global delta.features regalia-paper`.

## Optional extras that pick up the colors automatically

- **eza / fd / zsh completion** read `LS_COLORS`.
- **fzf** gets the theme through `FZF_DEFAULT_OPTS` (your own options still apply after it).
- **zsh-syntax-highlighting / zsh-autosuggestions**: styles are pre-set; just load the plugins.
