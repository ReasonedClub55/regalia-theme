# Regalia on Linux and WSL

![Regalia on an Xfce desktop](../source/screenshots/kali-desktop.png)

<sub>A real screenshot of Xfce with this theme. The current skull colors were edited in.</sub>

## Install

In the `regalia-theme` folder, as your normal user (no sudo):

```bash
bash linux/install.sh
```

It sets up the terminal, and the desktop too if you're running Xfce, which is what Kali uses. Open a new terminal to see it. If you move the folder later, run the installer again.

Install these first if you want them. The installer uses what it finds:

```bash
sudo apt install fastfetch tmux zsh
```

On Arch it's `sudo pacman -S fastfetch tmux zsh`. If you have [Starship](https://starship.rs/guide/), the prompt uses it.

| Option | What it does |
|---|---|
| `--terminal` | only the terminal |
| `--desktop` | only the desktop |
| `--login-screen` | also the login screen and lock screen. Asks for sudo |
| `--yes` | doesn't ask questions |
| `--uninstall` | undoes it |

## What changes

**The terminal**

- The prompt in Bash and Zsh, and colors for `ls`, `grep`, man pages and fzf.
- fastfetch, a summary of your system, when a terminal opens.
- tmux gets a bar along the bottom with your computer name, IP and VPN.
- The Regalia theme for bat, git, delta, btop and Helix, for the ones you have.

**The desktop (Xfce)**

- Windows, panel, menus and notifications.
- The wallpaper, in the version closest to your screen's shape, on every monitor.
- QTerminal and xfce4-terminal: colors and font.
- GTK 4 and Qt apps, such as Wireshark.

## Undo it

```bash
bash linux/install.sh --uninstall
```

This puts back your old theme, wallpaper and settings. It leaves the Rajdhani font in `~/.local/share/fonts/regalia`, and delta as git's pager if the installer set it.

## If something looks wrong

**QTerminal still has its old colors.** It saves its settings when it closes, which would undo the change. If you ran the installer from QTerminal, close every QTerminal window and open a new one.

**Qt apps are still light.** Log out and back in once.

**The login screen lost the theme.** A Kali update can put its own settings back, and `git pull` doesn't update the login screen's copy. This tells you what happened without changing anything:

```bash
bash linux/install.sh --check
```

This fixes it:

```bash
bash linux/install.sh --login-screen
```

**The prompt shows boxes instead of icons.** Your terminal isn't using JetBrainsMono Nerd Font. Pick it in the terminal's settings. On WSL, the font has to be installed on Windows, and the [Windows installer](../windows/README.md) does that.

**fastfetch shows twice.** You already start it from your own `~/.bashrc` or `~/.zshrc`. Delete that line.

## Extras

### GNOME, KDE and others

`--desktop` still sets up GTK 4 apps and the Qt colors. Pick the rest yourself in your desktop's appearance settings. For Konsole, see [other terminals](../apps/terminal/README.md#other-terminals).

### Pick single pieces

`linux/setup/terminal.sh` and `linux/setup/desktop.sh` do the work, and you can run them yourself. `terminal.sh` takes `--shell`, `--starship`, `--tmux`, `--tools`, `--vscode` and `--font`.

You can also switch parts of the desktop on and off in Xfce's own settings: **Appearance**, **Window Manager** and **Notifications** all list **Regalia**.

Java programs such as Burp Suite and Ghidra draw their own windows, so they don't change. Both have a dark mode in their settings.

## More

- [Terminal settings](../apps/terminal/README.md): turn off the prompt, plain-text mode, status bar, fastfetch
- [Command-line tools](../apps/cli-tools/README.md)
- [VS Code](../apps/vscode/README.md)
