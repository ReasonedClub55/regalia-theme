# Kali Linux

From your repo checkout, run the installer as your usual user. If Fastfetch is missing, install it with `sudo apt install fastfetch` first.

```sh
bash terminal/install.sh
```

Open a fresh Bash or Zsh tab to see the snapshot. The installer configures interactive shell startup for your account. [Startup and troubleshooting](../README.md)

**Regalia command prompt in Zsh.** For the cyan `///` prefix, violet user segment, current directory, and `❯` input line, run `bash terminal/install.sh --starship` and open a new tab. This requires [Starship](https://starship.rs/guide/). It also recognizes the earlier installer's `~/.local/bin/starship`. The icon version uses a Nerd Font. Set `REGALIA_PLAIN=1` before the managed entries in `.zshrc` for the ASCII version. The installer references the theme in this checkout and preserves your personal Starship config file.

**Colors and status in the shell.** `bash terminal/install.sh --shell` adds the Regalia shell hook to Bash and Zsh: the same prompt (Starship, or a built-in look-alike), `ls`/grep/man/fzf colors, and Zsh syntax colors. `--tmux` adds the tmux theme with a bottom status bar showing host, IP and VPN. `--tools` themes bat, git (with delta) and btop. Options combine, for example `--starship --shell --tmux --tools`. Details are in the [terminal guide](../../terminal/README.md).

**The whole desktop.** `bash desktop/install.sh` themes Xfce to match: GTK apps, window borders, the panel, notifications, Qt apps, QTerminal and xfce4-terminal colors, Rajdhani window titles and the skull wallpaper. It keeps your QTerminal background image. Add `--login-screen` for the LightDM greeter; `--uninstall` puts everything back. Details are in the [desktop guide](../../desktop/README.md).

**QTerminal colors only.** Copy `terminal/emulators/Regalia.colorscheme` to `~/.config/qterminal.org/color-schemes/`, then pick **Regalia** in QTerminal's **Appearance** preferences. For xfce4-terminal, see the [terminal guide](../../terminal/README.md#terminal-setup-by-app).

**Kali desktop with QTerminal.** Open QTerminal preferences, find **Background image** under **Appearance**, and select `terminal/backgrounds/kali.png` from the checkout. If your version offers sizing modes, choose one that keeps the corner label in view.

**Kali in Windows Terminal.** Set the image on your Kali profile using the [Windows Terminal guide](../windows/README.md). Choose a path accessible from Windows. Fastfetch itself runs inside Kali.

Without `desktop/install.sh`, keep Xfce panel customization in your own desktop settings. To undo this setup, run `bash terminal/install.sh --uninstall` and clear the background image in the terminal that displays it.
