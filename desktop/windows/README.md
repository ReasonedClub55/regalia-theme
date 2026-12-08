# Regalia desktop (Windows 11)

Windows 11 in the same look as the prompt and the editor: dark apps and shell, a violet edge on the
focused window, a plum-black title bar on the others, vivid violet toggles and sliders, deep violet
selection, and Rajdhani installed for your account.

Your **desktop background is left alone** unless you pass `-Wallpaper`.

## Install

```powershell
.\desktop\install.ps1
```

Works in both Windows PowerShell 5.1 and PowerShell 7+, with no admin rights needed. Every value it
changes is recorded once to `%LOCALAPPDATA%\regalia-theme\windows-restore.json`.

Undo everything at any time:

```powershell
.\desktop\install.ps1 -Uninstall
```

Useful flags:

| Flag | What it does |
|---|---|
| `-Yes` | Non-interactive (accepts prompts like restarting Explorer) |
| `-DryRun` | Show every planned change without writing to the registry or disk |
| `-Wallpaper` | Also set the Regalia skull wallpaper, in the render closest to your screen's shape (16:9, 16:10, 4:3 or 21:9). Your old background is backed up and `-Uninstall` puts it back |
| `-KeepTransparency` | Leave Windows 11 transparency effects on |
| `-NoFonts` | Skip installing Rajdhani |
| `-NoRestartExplorer` | Do not restart `explorer.exe` at the end |
| `-Uninstall` | Put every recorded registry value (and the wallpaper, if you used `-Wallpaper`) back |

The PowerShell prompt, Windows Terminal, VS Code, fastfetch and CLI tools are separate:
`.\terminal\install.ps1 -PatchWindowsTerminal`.

## What you get

All of it is plain Windows settings. Nothing is patched and nothing else is installed.

| Part | Look | Where it goes |
|---|---|---|
| **Dark mode & surfaces** | dark apps and shell (`AppsUseLightTheme=0`, `SystemUsesLightTheme=0`), taskbar stays dark instead of solid neon (`ColorPrevalence=0`), transparency off for solid surfaces | `HKCU\...\Themes\Personalize` |
| **Window borders & title bars** | `#c800ff` violet active border and title bar, `#1b111f` plum-black inactive title bar, wallpaper auto-tinting off (`AutoColorization=0`) | `HKCU\Software\Microsoft\Windows\DWM` |
| **Windows 11 AccentPalette** | custom 8-step violet/plum/cyan ramp so dark-mode toggles, sliders, active pills and links stay vivid `#d94dff` / `#c800ff` instead of washed-out lavender | `HKCU\...\Explorer\Accent` |
| **Selection & desktop marquee** | deep violet `#450956` selection with white ink, `#c800ff` violet drag-selection box | `HKCU\Control Panel\Colors` |
| **Fonts** | Rajdhani (Medium, SemiBold, Bold), installed for your account only | `%LOCALAPPDATA%\Microsoft\Windows\Fonts` |

## What's in here

```
desktop/
  install.ps1                installer + -Uninstall restore
  fonts/                     Rajdhani TTFs (SIL OFL, shared with the Linux desktop)
  wallpaper/                 regalia-WxH.jpg, used only with -Wallpaper (shared with the Linux desktop)
  windows/
    palette.json             generated registry values read by install.ps1
    Regalia.theme            optional double-click .theme (resets your wallpaper, see below)
    regalia-colors.reg       standalone registry export (leaves your wallpaper alone)
```

Everything under `desktop/windows/` except this README is **generated** from
`tokens/regalia.tokens.json` by `npm run build`.

## Notes

- **Why `install.ps1` does not just open `Regalia.theme`:** applying a `.theme` file always replaces
  your desktop background. `install.ps1` writes the registry values directly so your wallpaper
  stays.
- **Classic Win32 apps stay readable:** only selection, marquee, title text and border colors are
  changed in `Control Panel\Colors`. `Window` and `ButtonFace` are left alone so old apps that
  hard-code dark text never become unreadable.
- **Ran an earlier version of this script?** If its restore file also holds Windhawk mod settings,
  `-Uninstall` restores everything else, tells you, and keeps that file as
  `windows-restore-older.json` instead of deleting it.
