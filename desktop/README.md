# Regalia desktop (Kali Linux / Xfce)

The rest of the machine in the same look as the prompt and the editor: plum-black windows, a violet
edge on whatever has focus, black ink on violet buttons, cyan focus rings, and nothing rounded.
Built for **Kali's default Xfce desktop**; the GTK 4, Qt and terminal parts work on other desktops too.

> Looking for **Windows 11**? See [windows/README.md](windows/README.md) (`.\desktop\install.ps1`).

![Regalia on an Xfce desktop](../screenshots/kali-desktop.png)

<sub>Real screenshot of xfwm4, xfce4-panel, xfdesktop, Thunar, QTerminal and a notification with these files.</sub>

## Install

```bash
cd ~/regalia-theme && git pull
./desktop/install.sh
```

Run it as your normal user (not with sudo). Open GTK apps restyle live; restart Qt apps.
Add `--login-screen` to also theme the login screen (asks for sudo). Undo everything with `--uninstall`:
every setting it changes is recorded first and put back exactly, and every file it edits is backed up.

The prompt, fastfetch and the CLI tools are separate: `./terminal/install.sh` (run that first if you haven't,
it also installs the JetBrainsMono Nerd Font the terminals use).

## What you get

| Part | Look | Where it goes |
|---|---|---|
| **GTK 3 apps** (Thunar, Mousepad, Xfce settings, file pickers, ...) | plum surfaces, violet slab buttons, deep-violet selection with a violet edge, cyan focus, square everything | theme `Regalia` in `~/.themes` (a link to this checkout, so `git pull` updates it) |
| **Window borders** (xfwm4) | black title bar, violet top edge and frame on the focused window, steel on the rest, the notched top-right corner, square buttons, cyan `///` window menu, Rajdhani titles | same theme; `Regalia-xhdpi` for 2x screens (picked automatically) |
| **Panel + Whisker menu** | black panel, violet slab on the active button, task buttons with a violet underline | part of the GTK theme |
| **GTK 4 / libadwaita apps** | the same palette and square corners | one import line in `~/.config/gtk-4.0/gtk.css` (your own CSS stays) |
| **Notifications** | plum toast, violet left edge, cyan progress bars | xfce4-notifyd theme `Regalia` |
| **QTerminal** (Kali's terminal) | the Regalia 16 colors, JetBrainsMono Nerd Font, block cursor | `~/.config/qterminal.org/` |
| **xfce4-terminal** | same | Xfce settings (open windows update at once) |
| **Qt apps** (Wireshark, QTerminal's menus, ...) | Regalia palette on the Fusion style | qt5ct / qt6ct, plus `QT_QPA_PLATFORMTHEME=qt5ct` in `~/.xsessionrc` if your session doesn't set it |
| **Wallpaper** | the pixel-art Regalia skull, `/// REGALIA`, a faint HUD grid and a notched frame | every monitor, in the render closest to its shape: 16:9, 16:10, 4:3 or 21:9 (so nothing is cropped) |
| **Icons** | if Kali's Flat-Remix icons are there in violet, the installer offers to switch to them | |
| **Login + lock screen** | Regalia GTK theme + wallpaper + Rajdhani on the LightDM greeter; Kali's Xfce lock screen uses the same look | only with `--login-screen` |

QTerminal saves its own settings when it closes, which would undo an edit made while it is open. If you
run the installer from QTerminal, it waits and applies the change the moment the last QTerminal window
closes; or pick it right away in **File > Preferences > Appearance > Color scheme: Regalia**.

Qt apps read qt5ct only when `QT_QPA_PLATFORMTHEME=qt5ct` is set for your session (qt6ct answers to that name too,
so Qt 5 and Qt 6 builds of QTerminal both follow it). If it isn't set, the installer adds it to `~/.xsessionrc` in a
marked block (`--uninstall` takes the block out again). Log out and in once, then QTerminal's menus, tabs and
scrollbar go dark too.

## Login screen lost the theme?

The login screen reads its own copy of the theme in `/usr/share/themes/Regalia` and its settings in
`/etc/lightdm/lightdm-gtk-greeter.conf`, not your home folder, so two things can take it away:

- **a Kali update or reinstall writes its own `lightdm-gtk-greeter.conf` back** (`theme-name = Kali-Light`).
  Files in `lightdm-gtk-greeter.conf.d/` can't win against it: the greeter reads that main file last.
- **`git pull` updates your desktop but not that copy**, which stays at the version you last installed.

Every plain run of `./desktop/install.sh` now looks and tells you if either has happened. To look without
changing anything:

```bash
./desktop/install.sh --check
```

It names what is off (the setting and the file it comes from, a stale or unreadable theme copy, a missing
wallpaper, or LightDM starting a different greeter) and exits 1. Put it back with:

```bash
./desktop/install.sh --login-screen
```

Your first backup of the greeter file (`lightdm-gtk-greeter.conf.regalia-bak`) is kept, so `--uninstall` still
restores the one you had before Regalia.

## Picking parts by hand

Everything is also selectable in Xfce's own settings once the theme is linked into `~/.themes`:
**Appearance > Style: Regalia**, **Window Manager > Style: Regalia** (or Regalia-xhdpi),
**Notifications > Theme: Regalia**, **Desktop > Background: `desktop/wallpaper/regalia-<size>.jpg`** (pick the one shaped like your screen).

## What's in here

```
themes/Regalia/
  gtk-3.0/gtk.css          GTK 3 theme: GTK's built-in Adwaita-dark underneath, Regalia on top
  xfwm4/                   window borders: themerc + 60 XPM images
  xfce-notify-4.0/gtk.css  notification toasts
themes/Regalia-xhdpi/      the window borders at 2x
gtk-4.0/regalia.css        libadwaita / GTK 4 colors
qt/Regalia.conf            qt5ct / qt6ct palette
wallpaper/                 regalia.svg + regalia-WxH.svg (sources) + regalia-{3840x2160,2880x1800,2560x1920,3440x1440}.jpg
fonts/                     Rajdhani TTFs for window titles (SIL OFL, see OFL-Rajdhani.txt)
install.sh
windows/  install.ps1      Windows 11: see windows/README.md
```

The QTerminal / Konsole scheme (`Regalia.colorscheme`) and the xfce4-terminal preset live with the other
terminal schemes in [`../terminal/emulators/`](../terminal/emulators/).

Everything except the fonts, the installer and this README is **generated** from
`tokens/regalia.tokens.json` by `npm run build` (`npm run wallpaper` re-renders the JPEGs; it needs Playwright).

## Notes

- Not GNOME or KDE: their own settings apps choose themes differently. The GTK 4 import, the Qt palette, the
  terminal schemes and the wallpaper still apply; select "Regalia" in their appearance settings by hand
  (Konsole: copy `terminal/emulators/Regalia.colorscheme` to `~/.local/share/konsole/`).
- Java tools (Burp Suite, Ghidra, ...) draw their own widgets and are not themed by this. Burp and Ghidra both have
  a dark mode in their own settings.
- Radio buttons stay round on purpose, so they still read as radios next to square check boxes.
