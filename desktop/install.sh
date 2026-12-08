#!/usr/bin/env bash
# Regalia desktop installer: Kali Linux and any other Xfce desktop.
# (On other desktops the GTK 4 / libadwaita, Qt and terminal parts still apply.)
#
#   ./install.sh                 interactive
#   ./install.sh --yes           no questions
#   ./install.sh --login-screen  also theme the LightDM login screen (asks for sudo)
#   ./install.sh --uninstall     put your previous themes, wallpaper and terminal settings back
#
# What it does (every setting it changes is saved first, and --uninstall restores it):
#   1. fonts: Rajdhani for window titles, into ~/.local/share/fonts
#   2. the "Regalia" GTK 3 + window border + notification theme, linked into ~/.themes
#   3. GTK 4 / libadwaita colors, imported from ~/.config/gtk-4.0/gtk.css (marked block)
#   4. Xfce: GTK theme, window borders, title font, notifications, wallpaper, icons
#   5. terminals: QTerminal (Kali's default) and xfce4-terminal colors, font, block cursor
#   6. Qt apps: a qt5ct / qt6ct palette, and QT_QPA_PLATFORMTHEME=qt5ct in ~/.xsessionrc if your session lacks it
#   7. the login screen, only with --login-screen
#
# Shell prompt, fastfetch and CLI tools come from ../terminal/install.sh.
set -euo pipefail

YES=0; LOGIN=0; UNINSTALL=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes) YES=1 ;;
    --login-screen) LOGIN=1 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help) sed -n '2,18p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg (see --help)" >&2; exit 2 ;;
  esac
done

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(dirname "$DIR")"
CFG="${XDG_CONFIG_HOME:-$HOME/.config}"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
STATE="${XDG_STATE_HOME:-$HOME/.local/state}/regalia-theme"
RESTORE="$STATE/desktop-restore.sh"
WALLS="3840x2160 2880x1800 2560x1920 3440x1440"   # 16:9, 16:10, 4:3, 21:9 (scripts/desktop.mjs WALLPAPERS)
CSS_BEGIN="/* >>> regalia-theme >>> */"
CSS_END="/* <<< regalia-theme <<< */"
SH_BEGIN="# >>> regalia-theme >>>"
SH_END="# <<< regalia-theme <<<"

if [ -t 1 ]; then
  C=$'\e[1;38;2;0;240;255m'; V=$'\e[1;38;2;200;0;255m'; G=$'\e[38;2;57;255;20m'
  Y=$'\e[38;2;252;238;10m'; D=$'\e[38;2;136;136;136m'; R=$'\e[0m'
else C=""; V=""; G=""; Y=""; D=""; R=""; fi
step() { printf '\n%s///%s %s%s%s\n' "$C" "$R" "$V" "$1" "$R"; }
ok()   { printf '  %s+%s %s\n' "$G" "$R" "$1"; }
skip() { printf '  %s-%s %s%s%s\n' "$D" "$R" "$D" "$1" "$R"; }
warn() { printf '  %s!%s %s\n' "$Y" "$R" "$1"; }
ask()  { [ "$YES" = 1 ] && return 0; printf '  %s?%s %s [Y/n] ' "$C" "$R" "$1"; read -r a </dev/tty || a=n; [ -z "$a" ] || [ "$a" = y ] || [ "$a" = Y ]; }
have() { command -v "$1" >/dev/null 2>&1; }

# ── remembering what was there before ──────────────────────────────────────
mkdir -p "$STATE"
remember() { # remember KEY "shell line that undoes it"  (first call per key wins)
  grep -qxF "#> $1" "$RESTORE" 2>/dev/null && return 0
  printf '#> %s\n%s\n' "$1" "$2" >> "$RESTORE"
}
XFCE=0; have xfconf-query && xfconf-query -c xsettings -l >/dev/null 2>&1 && XFCE=1
xf_get() { xfconf-query -c "$1" -p "$2" 2>/dev/null; }
xf_set() { # xf_set CHANNEL PROPERTY TYPE VALUE
  local old
  if old=$(xf_get "$1" "$2"); then remember "xfconf $1 $2" "$(printf 'xfconf-query -c %q -p %q -s %q' "$1" "$2" "$old")"
  else remember "xfconf $1 $2" "$(printf 'xfconf-query -c %q -p %q -r 2>/dev/null || true' "$1" "$2")"; fi
  xfconf-query -c "$1" -p "$2" -n -t "$3" -s "$4"
}
gs_set() { # gs_set SCHEMA KEY VALUE
  have gsettings || return 0
  gsettings list-keys "$1" 2>/dev/null | grep -x "$2" >/dev/null || return 0
  remember "gsettings $1 $2" "$(printf 'gsettings set %q %q %q' "$1" "$2" "$(gsettings get "$1" "$2")")"
  gsettings set "$1" "$2" "$3"
}
keep_file() { # keep_file PATH: back it up once (or note it was new) before we edit it
  if [ -f "$1" ]; then
    [ -f "$1.regalia-bak" ] || cp "$1" "$1.regalia-bak"
    remember "file $1" "$(printf 'mv -f %q %q' "$1.regalia-bak" "$1")"
  else remember "file $1" "$(printf 'rm -f %q' "$1")"; fi
}
ini_set() { # ini_set FILE SECTION KEY VALUE
  mkdir -p "$(dirname "$1")"; [ -f "$1" ] || : > "$1"
  awk -v s="[$2]" -v k="$3" -v v="$4" '
    $0==s { print; seen=1; ins=1; next }
    /^\[/ { if (ins && !done) { print k "=" v; done=1 } ins=0; print; next }
    ins && index($0, k "=")==1 { if (!done) { print k "=" v; done=1 } next }
    { print }
    END { if (!done) { if (!seen) print s; print k "=" v } }' "$1" > "$1.regalia-tmp" && mv "$1.regalia-tmp" "$1"
}
strip_block() { # strip_block FILE BEGIN END: remove our marked block, keep everything else
  [ -f "$1" ] && grep -qF "$2" "$1" || return 0
  awk -v b="$2" -v e="$3" '$0==b{skip=1;next} $0==e{skip=0;next} !skip' "$1" > "$1.regalia-tmp" && mv "$1.regalia-tmp" "$1"
}
strip_css_block() { strip_block "$1" "$CSS_BEGIN" "$CSS_END"; }
# wallpaper whose shape is closest to a W x H screen, so "zoom" crops as little as possible
wall_for() {
  awk -v w="${1:-0}" -v h="${2:-0}" -v list="$WALLS" -v dir="$DIR/wallpaper" 'BEGIN {
    n = split(list, a, " "); best = a[1]; bd = 1e9
    if (w > 0 && h > 0) for (i = 1; i <= n; i++) {
      split(a[i], d, "x"); x = log((d[1] / d[2]) / (w / h)); if (x < 0) x = -x
      if (x < bd) { bd = x; best = a[i] } }
    print dir "/regalia-" best ".jpg" }'
}
# "NAME WIDTH HEIGHT" for each active monitor (xrandr), empty without X/xrandr
MONITORS=$(command -v xrandr >/dev/null 2>&1 && xrandr --listactivemonitors 2>/dev/null |
  awk 'NR > 1 { split($3, g, "x"); split(g[1], w, "/"); split(g[2], h, "/"); print $NF, w[1], h[1] }' || true)
# shellcheck disable=SC2086
WALL=$(wall_for $(printf '%s\n' "$MONITORS" | awk 'NR == 1 { print $2, $3 }'))

printf '%s/// REGALIA%s %sdesktop installer%s\n' "$C" "$R" "$D" "$R"

# ── uninstall ───────────────────────────────────────────────────────────────
if [ "$UNINSTALL" = 1 ]; then
  step "Restoring your previous settings"
  if [ -f "$RESTORE" ]; then
    grep -v '^#>' "$RESTORE" | while IFS= read -r line; do bash -c "$line" 2>/dev/null || true; done
    rm -f "$RESTORE"; ok "themes, wallpaper, fonts settings and terminal settings put back"
  else skip "nothing recorded: was the desktop installer run on this account?"; fi
  for t in Regalia Regalia-xhdpi; do
    if [ -L "$HOME/.themes/$t" ]; then rm -f "$HOME/.themes/$t"; ok "removed ~/.themes/$t"; fi
    [ -e "$HOME/.themes/$t.regalia-bak" ] && mv "$HOME/.themes/$t.regalia-bak" "$HOME/.themes/$t"
  done
  strip_css_block "$CFG/gtk-4.0/gtk.css" && ok "cleaned ~/.config/gtk-4.0/gtk.css"
  if grep -qF "$SH_BEGIN" "$HOME/.xsessionrc" 2>/dev/null; then
    strip_block "$HOME/.xsessionrc" "$SH_BEGIN" "$SH_END"; ok "cleaned ~/.xsessionrc (QT_QPA_PLATFORMTHEME)"
    [ -s "$HOME/.xsessionrc" ] || rm -f "$HOME/.xsessionrc"   # it was ours alone
  fi
  rm -f "$CFG/qterminal.org/color-schemes/Regalia.colorscheme" "$DATA/xfce4/terminal/colorschemes/regalia.theme" \
        "$CFG/qt5ct/colors/Regalia.conf" "$CFG/qt6ct/colors/Regalia.conf"
  if [ -d /usr/share/themes/Regalia ] && ask "Also remove the login screen theme (needs sudo)?"; then
    if [ -f /etc/lightdm/lightdm-gtk-greeter.conf.regalia-bak ]; then sudo mv -f /etc/lightdm/lightdm-gtk-greeter.conf.regalia-bak /etc/lightdm/lightdm-gtk-greeter.conf; fi
    sudo rm -rf /usr/share/themes/Regalia /usr/share/backgrounds/regalia /usr/local/share/fonts/regalia
    ok "login screen restored"
  fi
  skip "the Rajdhani font stays in ~/.local/share/fonts/regalia (harmless; delete it if you like)"
  printf '\n  Log out and back in to see everything restored.\n'
  exit 0
fi

# ── 1. fonts ────────────────────────────────────────────────────────────────
step "Fonts"
mkdir -p "$DATA/fonts/regalia"
cp "$DIR"/fonts/Rajdhani-*.ttf "$DIR/fonts/OFL-Rajdhani.txt" "$DATA/fonts/regalia/"
have fc-cache && fc-cache -f "$DATA/fonts/regalia" >/dev/null 2>&1 || true
ok "Rajdhani (window titles) -> ~/.local/share/fonts/regalia"
MONO=""
if have fc-list && fc-list 2>/dev/null | grep -i "JetBrainsMono Nerd Font" >/dev/null; then MONO="JetBrainsMono Nerd Font"
elif have fc-list && fc-list 2>/dev/null | grep -i "JetBrains Mono" >/dev/null; then MONO="JetBrains Mono"; fi
if [ -n "$MONO" ]; then ok "terminal font: $MONO"
else warn "JetBrainsMono Nerd Font not found: run ../terminal/install.sh first for the prompt icons, then re-run this"; fi

# ── 2. theme files ──────────────────────────────────────────────────────────
step "GTK, window border and notification theme"
mkdir -p "$HOME/.themes"
for t in Regalia Regalia-xhdpi; do
  if [ -e "$HOME/.themes/$t" ] && [ ! -L "$HOME/.themes/$t" ]; then mv "$HOME/.themes/$t" "$HOME/.themes/$t.regalia-bak"; fi
  ln -sfn "$DIR/themes/$t" "$HOME/.themes/$t"
done
ok "~/.themes/Regalia -> this checkout (git pull updates it)"

# ── 3. GTK 4 / libadwaita ───────────────────────────────────────────────────
step "GTK 4 / libadwaita apps"
G4="$CFG/gtk-4.0/gtk.css"; mkdir -p "$(dirname "$G4")"
[ -f "$G4" ] && [ ! -f "$G4.regalia-bak" ] && cp "$G4" "$G4.regalia-bak"
strip_css_block "$G4"
printf '%s\n@import url("file://%s/gtk-4.0/regalia.css");\n%s\n' "$CSS_BEGIN" "$DIR" "$CSS_END" >> "$G4"
ok "imported from ~/.config/gtk-4.0/gtk.css"
gs_set org.gnome.desktop.interface color-scheme "'prefer-dark'"
gs_set org.gnome.desktop.interface gtk-theme "'Regalia'"

# ── 4. Xfce ─────────────────────────────────────────────────────────────────
step "Xfce desktop"
if [ "$XFCE" = 0 ]; then
  skip "no running Xfce session found (xfconf): select 'Regalia' in your desktop's appearance settings"
else
  xf_set xsettings /Net/ThemeName string Regalia; ok "GTK theme: Regalia"
  WM=Regalia
  case "$(xf_get xfwm4 /general/theme || true)" in *hdpi*) WM=Regalia-xhdpi ;; esac
  [ "$(xf_get xsettings /Gdk/WindowScalingFactor || echo 1)" = 2 ] && WM=Regalia-xhdpi
  xf_set xfwm4 /general/theme string "$WM"; ok "window borders: $WM"
  xf_set xfwm4 /general/title_font string "Rajdhani Bold 12"
  xf_set xfwm4 /general/title_alignment string left; ok "window titles: Rajdhani Bold, left aligned"
  [ -n "$MONO" ] && xf_set xsettings /Gtk/MonospaceFontName string "$MONO 11"
  xf_set xfce4-notifyd /theme string Regalia; ok "notifications: Regalia"
  # wallpaper on every monitor xfdesktop knows about (or that xrandr reports)
  PROPS=$(xfconf-query -c xfce4-desktop -l 2>/dev/null | grep -E '/last-image$' || true)
  if [ -z "$PROPS" ] && have xrandr; then
    PROPS=$(xrandr --listactivemonitors 2>/dev/null | awk 'NR>1{print "/backdrop/screen0/monitor" $NF "/workspace0/last-image"}')
  fi
  n=0
  for p in $PROPS; do
    mon=${p#*/monitor}; mon=${mon%%/*}   # /backdrop/screen0/monitorVirtual-1/workspace0/last-image -> Virtual-1
    size=$(printf '%s\n' "$MONITORS" | awk -v m="$mon" '$1 == m { print $2, $3; exit }')
    # shellcheck disable=SC2086
    if [ -n "$size" ]; then w=$(wall_for $size); else w=$WALL; fi
    xf_set xfce4-desktop "$p" string "$w"
    xf_set xfce4-desktop "${p%/last-image}/image-style" int 5
    n=$((n + 1))
  done
  if [ "$n" -gt 0 ]; then ok "wallpaper set on $n workspace/monitor slot(s), matched to each screen's shape"; else warn "no monitor found for the wallpaper: set $WALL in Desktop settings"; fi
  for icons in Flat-Remix-Violet-Dark Flat-Remix-Purple-Dark; do
    if [ -d "/usr/share/icons/$icons" ] || [ -d "$HOME/.icons/$icons" ] || [ -d "$DATA/icons/$icons" ]; then
      CUR=$(xf_get xsettings /Net/IconThemeName || true)
      if [ "$CUR" != "$icons" ] && ask "Switch icons from $CUR to $icons (Kali's icon set, in violet)?"; then
        xf_set xsettings /Net/IconThemeName string "$icons"; ok "icons: $icons"
      fi
      break
    fi
  done
fi

# ── 5. terminals ────────────────────────────────────────────────────────────
step "Terminals"
if have qterminal || [ -d "$CFG/qterminal.org" ]; then
  mkdir -p "$CFG/qterminal.org/color-schemes"
  cp "$REPO/terminal/emulators/Regalia.colorscheme" "$CFG/qterminal.org/color-schemes/Regalia.colorscheme"
  QINI="$CFG/qterminal.org/qterminal.ini"
  qt_apply() {
    ini_set "$QINI" General colorScheme Regalia
    ini_set "$QINI" General KeyboardCursorShape 0
    [ -n "$MONO" ] && ini_set "$QINI" General fontFamily "$MONO"
    return 0
  }
  keep_file "$QINI"
  if pgrep -u "$(id -u)" -x qterminal >/dev/null 2>&1; then
    # QTerminal writes its whole config when it closes, which would undo an edit made now.
    # So wait in the background and apply it right after the last QTerminal window closes.
    setsid bash -c "$(declare -f ini_set qt_apply); QINI=$(printf %q "$QINI"); MONO=$(printf %q "$MONO");
      while pgrep -u $(id -u) -x qterminal >/dev/null 2>&1; do sleep 2; done; sleep 1; qt_apply" >/dev/null 2>&1 < /dev/null &
    ok "QTerminal: Regalia is applied as soon as you close every QTerminal window"
    skip "(or right now: File > Preferences > Appearance > Color scheme: Regalia)"
  else
    qt_apply; ok "QTerminal: Regalia colors, ${MONO:-default font}, block cursor"
  fi
else skip "QTerminal not installed"; fi
if have xfce4-terminal; then
  mkdir -p "$DATA/xfce4/terminal/colorschemes"
  cp "$REPO/terminal/emulators/xfce4-terminal.theme" "$DATA/xfce4/terminal/colorschemes/regalia.theme"
  if [ "$XFCE" = 1 ]; then
    T="$REPO/terminal/emulators/xfce4-terminal.theme"
    val() { sed -n "s/^$1=//p" "$T"; }
    xf_set xfce4-terminal /color-foreground string "$(val ColorForeground)"
    xf_set xfce4-terminal /color-background string "$(val ColorBackground)"
    xf_set xfce4-terminal /color-cursor string "$(val ColorCursor)"
    xf_set xfce4-terminal /color-cursor-foreground string "$(val ColorCursorForeground)"
    xf_set xfce4-terminal /color-cursor-use-default bool false
    xf_set xfce4-terminal /color-selection string "$(val ColorSelection)"
    xf_set xfce4-terminal /color-selection-background string "$(val ColorSelectionBackground)"
    xf_set xfce4-terminal /color-selection-use-default bool false
    xf_set xfce4-terminal /color-palette string "$(val ColorPalette)"
    xf_set xfce4-terminal /tab-activity-color string "$(val TabActivityColor)"
    xf_set xfce4-terminal /misc-cursor-shape string TERMINAL_CURSOR_SHAPE_BLOCK
    if [ -n "$MONO" ]; then xf_set xfce4-terminal /font-use-system bool false; xf_set xfce4-terminal /font-name string "$MONO 11"; fi
    ok "xfce4-terminal: Regalia colors (open windows update now)"
  else ok "xfce4-terminal: preset added (Preferences > Colors > Presets > Regalia)"; fi
else skip "xfce4-terminal not installed"; fi

# ── 6. Qt apps ──────────────────────────────────────────────────────────────
step "Qt apps (QTerminal menus, Wireshark, ...)"
QTDONE=0
for ct in qt5ct qt6ct; do
  if have "$ct" || [ -d "$CFG/$ct" ]; then
    mkdir -p "$CFG/$ct/colors"
    cp "$DIR/qt/Regalia.conf" "$CFG/$ct/colors/Regalia.conf"
    keep_file "$CFG/$ct/$ct.conf"
    ini_set "$CFG/$ct/$ct.conf" Appearance color_scheme_path "$CFG/$ct/colors/Regalia.conf"
    ini_set "$CFG/$ct/$ct.conf" Appearance custom_palette true
    ini_set "$CFG/$ct/$ct.conf" Appearance style Fusion
    ok "$ct: Regalia palette, Fusion style"; QTDONE=1
  fi
done
if [ "$QTDONE" = 0 ]; then skip "qt5ct / qt6ct not installed (sudo apt install qt5ct qt6ct), Qt apps keep their colors"
elif [ -z "${QT_QPA_PLATFORMTHEME:-}" ]; then
  # Qt apps only read the palette when the session names the qt5ct platform theme (qt6ct answers to "qt5ct" too)
  if grep -q 'QT_QPA_PLATFORMTHEME' "$HOME/.xsessionrc" 2>/dev/null; then
    skip "~/.xsessionrc already sets QT_QPA_PLATFORMTHEME: log out and in once for Qt apps to pick it up"
  else
    printf '%s\n# Qt apps (QTerminal, Wireshark, ...) read the Regalia palette through qt5ct / qt6ct\nexport QT_QPA_PLATFORMTHEME=qt5ct\n%s\n' \
      "$SH_BEGIN" "$SH_END" >> "$HOME/.xsessionrc"
    ok "~/.xsessionrc: QT_QPA_PLATFORMTHEME=qt5ct. Log out and in once for Qt apps to pick it up"
  fi
elif [ "$QT_QPA_PLATFORMTHEME" != qt5ct ] && [ "$QT_QPA_PLATFORMTHEME" != qt6ct ]; then
  warn "QT_QPA_PLATFORMTHEME is '$QT_QPA_PLATFORMTHEME', so Qt apps won't use the Regalia palette (qt5ct would)"
fi

# ── 7. login screen ─────────────────────────────────────────────────────────
step "Login screen"
GREETER=/etc/lightdm/lightdm-gtk-greeter.conf
if [ "$LOGIN" = 0 ]; then skip "skipped (add --login-screen to theme it; uses sudo)"
elif [ ! -f "$GREETER" ] && ! have lightdm-gtk-greeter && [ ! -x /usr/sbin/lightdm-gtk-greeter ]; then skip "LightDM GTK greeter not found"
elif ask "Theme the login screen? This copies the theme into /usr/share and edits $GREETER (sudo)"; then
  sudo mkdir -p /usr/share/themes /usr/share/backgrounds/regalia /usr/local/share/fonts/regalia
  sudo rm -rf /usr/share/themes/Regalia && sudo cp -rL "$DIR/themes/Regalia" /usr/share/themes/Regalia
  sudo cp "$WALL" /usr/share/backgrounds/regalia/
  sudo cp "$DIR"/fonts/Rajdhani-*.ttf /usr/local/share/fonts/regalia/ && sudo fc-cache -f /usr/local/share/fonts/regalia >/dev/null 2>&1 || true
  [ -f "$GREETER" ] && [ ! -f "$GREETER.regalia-bak" ] && sudo cp "$GREETER" "$GREETER.regalia-bak"
  TMP=$(mktemp); [ -f "$GREETER" ] && cat "$GREETER" > "$TMP"
  ini_set "$TMP" greeter theme-name Regalia
  ini_set "$TMP" greeter background "/usr/share/backgrounds/regalia/$(basename "$WALL")"
  ini_set "$TMP" greeter user-background false
  ini_set "$TMP" greeter font-name "Rajdhani SemiBold 13"
  sudo cp "$TMP" "$GREETER" && rm -f "$TMP"
  ok "login screen: Regalia theme + wallpaper (see it at your next login)"
fi

printf '\n%s///%s done. Open apps pick up GTK changes live; restart Qt apps and QTerminal.\n' "$C" "$R"
printf '    %sUndo everything: %s --uninstall%s\n' "$D" "$0" "$R"
