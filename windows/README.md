# Regalia on Windows 11

![Windows Terminal with the Regalia HUD](../source/screenshots/windows-terminal-hud.png)

<sub>Drawn from the theme's shader, with sample data.</sub>

## Install

Open PowerShell in the `regalia-theme` folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\windows\install.ps1
```

It works in PowerShell 7 and Windows PowerShell 5.1, and needs no admin rights. When it's done, restart Windows Terminal and pick **Regalia HUD** from the new-tab menu. To make it the default, set it under **Settings > Startup > Default profile**.

If you move the folder later, run the installer again.

| Option | What it does |
|---|---|
| `-Terminal` | only the terminal |
| `-Desktop` | only the Windows colors |
| `-Wallpaper` | sets the Regalia wallpaper without asking |
| `-Yes` | doesn't ask questions |
| `-Uninstall` | undoes it |

## What changes

**The terminal**

- The prompt in PowerShell, colored file lists, and colors while you type.
- Windows Terminal: the Regalia colors, font and tabs become the default for every profile. This one step needs PowerShell 7 (`winget install Microsoft.PowerShell`).
- Two kinds of new profile in Windows Terminal: **Regalia HUD**, and one for each WSL system you have. They add the violet frame, a faint grid and a soft glow.
- The tab title shows your folder, computer name, local IP and VPN.
- The Regalia theme for VS Code, bat, git, delta and Helix, for the ones you have.

**The Windows colors**

- Dark mode, with transparency off.
- A violet border and title bar on the window you're using.
- Violet for switches, sliders, links and selected text.
- The Regalia wallpaper, if you say yes when it asks.
- The Rajdhani font, installed for your account.

These are ordinary Windows settings. No system files are changed.

## Undo it

```powershell
powershell -ExecutionPolicy Bypass -File .\windows\install.ps1 -Uninstall
```

This puts your old Windows settings back and takes Regalia out of your PowerShell profile, git, bat and Helix. A few things stay:

- your Windows Terminal `settings.json` keeps the Regalia look. The original is saved next to it as `settings.json.regalia-<date>.bak` (the oldest one, if there are several).
- Starship, the two fonts and the VS Code extension. Remove them like any other app, font or extension.
- delta as git's pager, and the permission to run local PowerShell scripts.

## Extras

### Show the system summary in new tabs

Install fastfetch:

```powershell
winget install --id Fastfetch-cli.Fastfetch --exact
```

Then in Windows Terminal, open the profile's settings and change **Command line** to this, with your own path:

```text
pwsh.exe -NoExit -File "C:\path\to\regalia-theme\apps\terminal\start-fastfetch.ps1"
```

Use `powershell.exe` instead of `pwsh.exe` if you don't have PowerShell 7.

### Turn off parts of the HUD

The top of `windows\terminal\hud.hlsl` has a switch for each part: frame, grid, glow and scan lines. Change `1` to `0` and open a new tab. To use the HUD on a profile you already have, add these lines to it in `settings.json`:

```json
"experimental.pixelShaderPath": "C:\\path\\to\\regalia-theme\\windows\\terminal\\hud.hlsl",
"padding": "12, 10"
```

### Use a background picture instead

Pick one from [wallpapers](../wallpapers/README.md#terminal-backgrounds) under the profile's **Appearance** settings, and set the stretch mode to **Uniform**. Then add `"padding": "52, 52, 44, 56"` to the profile in `settings.json` so the text stays inside the frame. Use a picture or the HUD, not both, because each one draws a frame. If you move the folder, the installer finds the picture's new place for you.

### Pick single pieces

`windows\setup\terminal.ps1` and `windows\setup\desktop.ps1` do the work, and you can run them yourself.

| Script | Options |
|---|---|
| `terminal.ps1` | `-PatchWindowsTerminal` and `-WindowsTerminalHud` turn those two on. `-NoStarship`, `-NoFont`, `-NoProfile`, `-NoEmulators`, `-NoVSCode` and `-NoTools` skip a step |
| `desktop.ps1` | `-DryRun` lists the changes without making them. `-KeepTransparency`, `-NoFonts` and `-NoRestartExplorer` skip a step |

Avoid double-clicking `windows\desktop\Regalia.theme` unless you want to lose your background: Windows replaces it whenever you apply a theme file. `regalia-colors.reg`, next to it, sets the same colors and leaves the background alone.

## More

- [Terminal settings](../apps/terminal/README.md): turn off the prompt or the tab title, plain-text mode, status bar
- [Command-line tools](../apps/cli-tools/README.md)
- WSL has its own shell, so run the [Linux installer](../linux/README.md) inside it too.
