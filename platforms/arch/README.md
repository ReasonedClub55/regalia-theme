# Arch Linux

From your repo checkout, run the installer as your usual user. If Fastfetch is missing, install it with `sudo pacman -Syu fastfetch` first.

```sh
bash terminal/install.sh
```

Open a fresh Bash or Zsh tab to see the snapshot. The installer configures interactive shell startup for your account. [Startup and troubleshooting](../README.md)

**Colors and status in the shell.** Add `--shell` for the Regalia shell hook (prompt, `ls`/grep/man/fzf colors, Zsh syntax colors) and `--tmux` for the tmux status bar with host, IP and VPN. The [terminal guide](../../terminal/README.md) also has color schemes for Kitty, Alacritty, Ghostty, Konsole and xfce4-terminal.

**Native desktop.** The terminal emulator owns the background. In xfce4-terminal, open **Preferences → Appearance**, choose **Background image**, and browse to your chosen PNG in `terminal/backgrounds/`. In QTerminal, use its **Background image** preference. Other emulators have their own settings and image support.

**Arch in Windows Terminal.** Choose the PNG in your Arch profile's **Appearance** settings using the [Windows Terminal guide](../windows/README.md). The shell startup step belongs inside Arch.

The machine labels are independent of the distribution. Pick the artwork for your machine. Manage Linux panels in the desktop environment you use. To undo the terminal setup, run `bash terminal/install.sh --uninstall` and clear the selected image.
