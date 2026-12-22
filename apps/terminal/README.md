# Regalia terminal settings

The [Windows](../../windows/README.md) and [Linux](../../linux/README.md) installers set all of this up. This page is for changing how it behaves, and for terminals they don't cover.

```
///  ◢  user ◤ …/my-app/src ◤  main !1?2  v22 ◤──────────────── ⧗ 4s ×1  zsh 14:02
❯
```

## Settings

Set these before the Regalia line in `~/.bashrc`, `~/.zshrc` or your PowerShell `$PROFILE`. In Bash and Zsh that's `export REGALIA_PLAIN=1`, in PowerShell `$env:REGALIA_PLAIN = '1'`.

| Setting | What it does |
|---|---|
| `REGALIA_PLAIN=1` | plain text only, no icons. For servers and old consoles |
| `REGALIA_NO_PROMPT=1` | keeps your own prompt and only sets the colors |
| `REGALIA_NO_LS=1` | keeps your own `ls` colors (Bash and Zsh) |
| `REGALIA_TITLE=0` | leaves the Windows Terminal tab title alone |
| `REGALIA_FETCH_LOGO=blocks` | a solid skull in fastfetch instead of the dotted one |

## fastfetch

![fastfetch layout](../../source/screenshots/fastfetch.png)

<sub>Drawn from the config, with sample data.</sub>

Needs fastfetch 2.48 or newer. If you have your own fastfetch config, that one is used instead.

The network lines show your local IP and your VPN's IP, or `off`. They recognize WireGuard, OpenVPN, Tailscale, AnyConnect and GlobalProtect, plus the VPNs built into Windows.

## tmux status bar

![status bar](../../source/screenshots/status-bar.png)

<sub>Real tmux with the theme, and sample data.</sub>

From the right: computer name, local IP, VPN (or the connection in use, like `wlan0`, or `OFFLINE`), and the time. It skips Docker, virtual machine and WSL adapters, so the IP is the one other computers can reach. Needs tmux 3.2 or newer.

Put any of these in `~/.tmux.conf`, above the Regalia lines:

```tmux
set -g @regalia_plain 1
set -g @regalia_clock 0
set -g @regalia_position top
```

If it shows the wrong network, this prints what it found:

```bash
sh apps/terminal/tmux/regalia-status.sh --raw
```

## Other terminals

The color files are in [color-schemes](color-schemes/). Set the font to JetBrainsMono Nerd Font.

| Terminal | What to do |
|---|---|
| Kitty | add `include /path/to/regalia-theme/apps/terminal/color-schemes/kitty.conf` to `kitty.conf` |
| Alacritty | in `alacritty.toml`, under `[general]`, add `import = ["/path/to/regalia-theme/apps/terminal/color-schemes/alacritty.toml"]` |
| Ghostty | copy `ghostty/Regalia` to `~/.config/ghostty/themes/` and set `theme = Regalia` |
| iTerm2 | **Settings > Profiles > Colors > Color Presets > Import**, then pick `Regalia.itermcolors` |
| Konsole | copy `Regalia.colorscheme` to `~/.local/share/konsole/` and pick it in your profile |
| QTerminal | copy `Regalia.colorscheme` to `~/.config/qterminal.org/color-schemes/` and pick it under **Preferences > Appearance** |
| xfce4-terminal | copy `xfce4-terminal.theme` to `~/.local/share/xfce4/terminal/colorschemes/` and pick it under **Preferences > Colors** |

On a Mac, or for a server without the installer, add this to `~/.bashrc` or `~/.zshrc`:

```bash
source /path/to/regalia-theme/apps/terminal/shell/regalia.sh
```
