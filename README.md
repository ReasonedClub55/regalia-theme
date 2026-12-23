# Regalia Theme

![Regalia Theme](logo/banner.svg)

A black, violet and cyan theme for the whole computer: terminal, Windows 11, Kali / Xfce, VS Code, Obsidian, browsers, iPhone and web pages. Every color comes from one file, so it all matches.

![Windows Terminal with the Regalia HUD](source/screenshots/windows-terminal-hud.png)

| Kali / Xfce desktop | VS Code |
|---|---|
| ![Kali desktop](source/screenshots/kali-desktop.png) | ![VS Code, dark and light](source/screenshots/vscode.png) |

**Obsidian**

![A note in Obsidian](source/screenshots/obsidian.png)

<sub>The Kali picture is a real screenshot, with the current skull colors edited in. The other pictures are drawn from the theme files, with sample data.</sub>

## Install

Download it to a folder you will keep. The setup points at that folder, so `git pull` updates everything.

```bash
git clone https://github.com/ReasonedClub55/regalia-theme
```

**Windows 11**, in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\regalia-theme\windows\install.ps1
```

**Linux or WSL:**

```bash
bash regalia-theme/linux/install.sh
```

Add `-Uninstall` (Windows) or `--uninstall` (Linux) to the same command to undo it.

## What's where

| Folder | What's in it |
|---|---|
| [windows](windows/README.md) | the installer and guide for the Windows terminal and desktop |
| [linux](linux/README.md) | the same for Kali and other Linux systems, and WSL |
| [apps](apps/README.md) | VS Code, Obsidian, browsers, Discord messages, command-line tools, other terminals |
| [iphone](iphone/README.md) | wallpapers, a widget and settings to copy |
| [wallpapers](wallpapers/README.md) | every desktop, terminal and phone background |
| [logo](logo/README.md) | the skull, banners, badges and icons |
| [web](web/README.md) | CSS and colors for web pages and apps |
| source | the color file, the scripts that build the theme, and the tests |

## Before you run an installer

- It changes your own account only. The one thing that needs sudo is the Kali login screen, and that is off unless you ask for it.
- The only file it downloads itself is the JetBrainsMono Nerd Font, a fixed version checked against its SHA-256. It asks first. On Windows it can also install Starship, the prompt program, through winget or scoop. It asks first there too.
- Windows blocks PowerShell scripts by default, so it asks to allow local ones for your account (`RemoteSigned`). Without that, the prompt can't load.
- The prompt, the tab title and fastfetch show your computer name, local IP and VPN IP. None of it is sent anywhere, but check your screenshots before you share them.
- On Windows, fastfetch runs a base64-encoded PowerShell command to find your VPN, because that is the only way it can be called. [vpn-windows.ps1](apps/terminal/fastfetch/vpn-windows.ps1) is the readable version.

## Change the colors

Edit `source/colors.json`, then run `npm run build` (Node 22, nothing to install). It rewrites every theme file. Commit those too, because people install straight from this repo. `npm test` checks them.

## Credits

MIT licensed. The colors and the Obsidian theme started from the MIT-licensed "Cyber" theme, and the fonts are SIL OFL 1.1. Built with Claude Code. Details are in [NOTICE.md](NOTICE.md).
