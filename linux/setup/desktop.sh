#!/usr/bin/env bash
# Regalia desktop installer: Kali Linux and any other Xfce desktop.
# (On other desktops the GTK 4 / libadwaita, Qt and terminal parts still apply.)
#
#   ./desktop.sh                 interactive
#   ./desktop.sh --yes           no questions
#   ./desktop.sh --login-screen  also theme the LightDM login screen and Xfce lock screen (asks for sudo)
#   ./desktop.sh --check         only report whether the login screen is still Regalia, and what undid it
#   ./desktop.sh --uninstall     put your previous themes, wallpaper and terminal settings back
#
# What it does (every setting it changes is saved first, and --uninstall restores it):
#   1. fonts: Rajdhani for window titles, into ~/.local/share/fonts
#   2. the "Regalia" GTK 3 + window border + notification theme, linked into ~/.themes
#   3. GTK 4 / libadwaita colors, imported from ~/.config/gtk-4.0/gtk.css (marked block)
#   4. Xfce: GTK theme, window borders, title font, notifications, wallpaper, icons
#   5. terminals: QTerminal (Kali's default) and xfce4-terminal colors, font, block cursor
#   6. Qt apps: a qt5ct / qt6ct palette, and QT_QPA_PLATFORMTHEME=qt5ct in ~/.xsessionrc if your session lacks it
#   7. the login screen, only with --login-screen (a plain run tells you if something has reset it since)
#
# Shell prompt, fastfetch and CLI tools come from terminal.sh, next to this file.
set -euo pipefail

YES=0; LOGIN=0; UNINSTALL=0; CHECK=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes) YES=1 ;;
    --login-screen) LOGIN=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --check) CHECK=1 ;;
    -h|--help) sed -n '2,19p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg (see --help)" >&2; exit 2 ;;
  esac
done

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DIR="$REPO/linux/desktop"
CFG="${XDG_CONFIG_HOME:-$HOME/.config}"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
STATE="${XDG_STATE_HOME:-$HOME/.local/state}/regalia-theme"
RESTORE="$STATE/desktop-restore.sh"
WALLS="3840x2160 2880x1800 2560x1920 3440x1440"   # 16:9, 16:10, 4:3, 21:9 (source/scripts/desktop.mjs WALLPAPERS)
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
  # a key written "key = value" (as Kali writes the login screen's file) counts as the same key
  awk -v s="[$2]" -v k="$3" -v v="$4" '
    function iskey(l) { sub(/^[ \t]+/, "", l); if (index(l, k) != 1) return 0; l = substr(l, length(k) + 1); sub(/^[ \t]+/, "", l); return substr(l, 1, 1) == "=" }
    $0==s { print; seen=1; ins=1; next }
    /^\[/ { if (ins && !done) { print k "=" v; done=1 } ins=0; print; next }
    ins && iskey($0) { if (!done) { print k "=" v; done=1 } next }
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
  awk -v w="${1:-0}" -v h="${2:-0}" -v list="$WALLS" -v dir="$REPO/wallpapers/desktop" 'BEGIN {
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

# ── login screen: where it lives and what it reads ─────────────────────────
# REGALIA_SYSROOT points these steps at a stand-in "/" with no sudo (the tests use it); normally it is unset.
SYS="${REGALIA_SYSROOT:-}"
as_root() { if [ -n "$SYS" ]; then "$@"; else sudo "$@"; fi; }
GREETER="$SYS/etc/lightdm/lightdm-gtk-greeter.conf"
LOGIN_THEME="$SYS/usr/share/themes/Regalia"
LOGIN_WALLS="$SYS/usr/share/backgrounds/regalia"
LOGIN_FONTS="$SYS/usr/local/share/fonts/regalia"
login_installed() { # themed on an earlier run: the theme copy is there, or the greeter file still names it
  if [ -d "$LOGIN_THEME" ]; then return 0; fi
  grep -qs '^ *theme-name *= *Regalia' "$GREETER"
}
# every file lightdm-gtk-greeter reads, in its own order (a later file wins, so the main file in /etc comes last)
greeter_files() {
  local d f
  for d in /usr/local/share /usr/share /etc/xdg /etc; do
    for f in "$SYS$d"/lightdm/lightdm-gtk-greeter.conf.d/*.conf "$SYS$d/lightdm/lightdm-gtk-greeter.conf"; do
      if [ -f "$f" ]; then printf '%s\n' "$f"; fi
    done
  done
}
# greeter_get KEY: "VALUE<tab>FILE" for the [greeter] setting that wins, nothing when no file sets it
greeter_get() {
  local f
  greeter_files | while IFS= read -r f; do
    awk -v k="$1" -v f="${f#"$SYS"}" '
      /^[ \t]*#/ { next }
      /^[ \t]*\[/ { g = $0; gsub(/^[ \t]*\[|\][ \t\r]*$/, "", g); if (g == "-greeter") print "\t" f; next }
      g == "greeter" {
        l = $0; sub(/^[ \t]+/, "", l); sub(/[ \t\r]+$/, "", l)
        if (l == "-" k) { print "\t" f; next }
        i = index(l, "="); if (!i) next
        key = substr(l, 1, i - 1); sub(/[ \t]+$/, "", key); if (key != k) next
        v = substr(l, i + 1); sub(/^[ \t]+/, "", v); print v "\t" f }' "$f"
  done | tail -n 1
}
# lightdm_get KEY: the [Seat:*] setting LightDM itself ends up with
lightdm_get() {
  local f
  for f in "$SYS"/usr/share/lightdm/lightdm.conf.d/*.conf "$SYS"/etc/lightdm/lightdm.conf.d/*.conf "$SYS/etc/lightdm/lightdm.conf"; do
    if [ -f "$f" ]; then awk -v k="$1" '
      /^[ \t]*#/ { next }
      /^[ \t]*\[/ { g = $0; gsub(/^[ \t]*\[|\][ \t\r]*$/, "", g); next }
      g == "Seat:*" || g == "SeatDefaults" || g == "Seat:seat0" {
        l = $0; sub(/^[ \t]+/, "", l); i = index(l, "="); if (!i) next
        key = substr(l, 1, i - 1); sub(/[ \t]+$/, "", key); if (key != k) next
        v = substr(l, i + 1); sub(/^[ \t]+/, "", v); sub(/[ \t\r]+$/, "", v); print v }' "$f"; fi
  done | tail -n 1
}
# login_problems: one line for each thing that keeps Regalia off the login screen (nothing = all good)
login_problems() {
  local dm gs xg ex v val from bg
  dm=$(cat "$SYS/etc/X11/default-display-manager" 2>/dev/null || true)
  if [ -n "$dm" ] && [ "${dm##*/}" != lightdm ]; then
    printf 'the login screen comes from %s, not LightDM, so these settings are never read\n' "${dm##*/}"; return 0
  fi
  gs=$(lightdm_get greeter-session)
  if [ -n "$gs" ]; then
    xg="$SYS/usr/share/xgreeters/$gs.desktop"
    if [ -e "$xg" ]; then
      ex=$(sed -n 's/^Exec=//p' "$xg" | head -n 1)
      case "$ex" in
        *lightdm-gtk-greeter*) ;;
        *) printf 'LightDM starts "%s", not lightdm-gtk-greeter (pick it again: sudo update-alternatives --config lightdm-greeter)\n' "${ex:-$gs}" ;;
      esac
    fi
  fi
  v=$(greeter_get theme-name); val=${v%%"	"*}; from=${v#*"	"}
  if [ "$val" != Regalia ]; then
    if [ -n "$v" ]; then printf 'theme-name is "%s" in %s (it should say Regalia)\n' "${val:-<removed>}" "$from"
    else printf 'theme-name is not set in %s\n' "${GREETER#"$SYS"}"; fi
  fi
  if [ ! -f "$LOGIN_THEME/gtk-3.0/gtk.css" ]; then
    printf 'the theme copy %s is missing\n' "${LOGIN_THEME#"$SYS"}"
  else
    if ! cmp -s "$LOGIN_THEME/gtk-3.0/gtk.css" "$DIR/themes/Regalia/gtk-3.0/gtk.css"; then
      printf 'the theme copy in %s is older than this checkout\n' "${LOGIN_THEME#"$SYS"}"
    fi
    if [ -n "$(find "$LOGIN_THEME" ! -perm -o=r 2>/dev/null | head -n 1)" ]; then
      printf 'the login screen cannot read every file in %s (they are private to root)\n' "${LOGIN_THEME#"$SYS"}"
    fi
  fi
  v=$(greeter_get background); bg=${v%%"	"*}
  case "$bg" in
    "") ;;
    /usr/share/backgrounds/regalia/*)
      if [ ! -f "$SYS$bg" ]; then printf 'the wallpaper %s is missing\n' "$bg"
      elif [ ! -r "$SYS$bg" ] || [ -n "$(find "$SYS$bg" ! -perm -o=r 2>/dev/null)" ]; then printf 'the login screen cannot read the wallpaper %s\n' "$bg"; fi ;;
    *) [ "$val" = Regalia ] && printf 'background is %s, not the Regalia wallpaper\n' "$bg" ;;
  esac
  return 0
}

printf '%s/// REGALIA%s %sdesktop installer%s\n' "$C" "$R" "$D" "$R"

# ── --check: report on the login screen, change nothing ────────────────────
if [ "$CHECK" = 1 ]; then
  step "Login screen"
  if ! login_installed; then skip "not themed yet (bash linux/install.sh --login-screen does it)"; exit 0; fi
  PROBLEMS=$(login_problems)
  if [ -z "$PROBLEMS" ]; then ok "Regalia theme, wallpaper and font are all in place"; exit 0; fi
  printf '%s\n' "$PROBLEMS" | while IFS= read -r p; do warn "$p"; done
  printf '\n  Put it back with: %s --login-screen\n' "$0"
  exit 1
fi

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
  if login_installed && ask "Also remove the login screen theme (needs sudo)?"; then
    if [ -f "$GREETER.regalia-bak" ]; then as_root mv -f "$GREETER.regalia-bak" "$GREETER"; fi
    as_root rm -rf "$LOGIN_THEME" "$LOGIN_WALLS" "$LOGIN_FONTS"
    ok "login screen restored"
  fi
  skip "the Rajdhani font stays in ~/.local/share/fonts/regalia (harmless; delete it if you like)"
  printf '\n  Log out and back in to see everything restored.\n'
  exit 0
fi

# ── 1. fonts ────────────────────────────────────────────────────────────────
step "Fonts"
mkdir -p "$DATA/fonts/regalia"
cp "$REPO"/apps/fonts/Rajdhani-*.ttf "$REPO/apps/fonts/OFL-Rajdhani.txt" "$DATA/fonts/regalia/"
have fc-cache && fc-cache -f "$DATA/fonts/regalia" >/dev/null 2>&1 || true
ok "Rajdhani (window titles) -> ~/.local/share/fonts/regalia"
MONO=""
if have fc-list && fc-list 2>/dev/null | grep -i "JetBrainsMono Nerd Font" >/dev/null; then MONO="JetBrainsMono Nerd Font"
elif have fc-list && fc-list 2>/dev/null | grep -i "JetBrains Mono" >/dev/null; then MONO="JetBrains Mono"; fi
[ -z "$MONO" ] || ok "terminal font: $MONO"
[ "$MONO" = "JetBrainsMono Nerd Font" ] || warn "JetBrainsMono Nerd Font not found, so the prompt's icons will look wrong: run linux/setup/terminal.sh --font, then re-run this"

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
strip_css_block "$G4"
[ -s "$G4" ] && [ ! -f "$G4.regalia-bak" ] && cp "$G4" "$G4.regalia-bak"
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
  cp "$REPO/apps/terminal/color-schemes/Regalia.colorscheme" "$CFG/qterminal.org/color-schemes/Regalia.colorscheme"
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
  cp "$REPO/apps/terminal/color-schemes/xfce4-terminal.theme" "$DATA/xfce4/terminal/colorschemes/regalia.theme"
  if [ "$XFCE" = 1 ]; then
    T="$REPO/apps/terminal/color-schemes/xfce4-terminal.theme"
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

# ── 7. login screen (and the Xfce lock screen, which uses the same theme) ──
step "Login screen"
if [ "$LOGIN" = 0 ]; then
  if login_installed; then
    # themed on an earlier run: say so if a system update or a newer checkout has put it out of step
    PROBLEMS=$(login_problems)
    if [ -z "$PROBLEMS" ]; then ok "still Regalia"
    else
      printf '%s\n' "$PROBLEMS" | while IFS= read -r p; do warn "login screen: $p"; done
      warn "re-run with --login-screen to put it back (uses sudo)"
    fi
  else skip "skipped (add --login-screen to theme it; uses sudo)"; fi
elif [ ! -f "$GREETER" ] && ! have lightdm-gtk-greeter && [ ! -x "$SYS/usr/sbin/lightdm-gtk-greeter" ]; then skip "LightDM GTK greeter not found"
elif ask "Theme the login screen? This copies the theme into /usr/share and edits ${GREETER#"$SYS"} (sudo)"; then
  as_root mkdir -p "$SYS/usr/share/themes" "$LOGIN_WALLS" "$LOGIN_FONTS"
  as_root rm -rf "$LOGIN_THEME"
  as_root cp -rL "$DIR/themes/Regalia" "$LOGIN_THEME"
  as_root cp "$WALL" "$LOGIN_WALLS/"
  as_root cp "$REPO"/apps/fonts/Rajdhani-*.ttf "$LOGIN_FONTS/"
  # the greeter runs as its own user, so everything it reads has to be readable by all (whatever your umask)
  as_root chmod -R a+rX "$LOGIN_THEME" "$LOGIN_WALLS" "$LOGIN_FONTS"
  as_root fc-cache -f "$LOGIN_FONTS" >/dev/null 2>&1 || true
  if [ -f "$GREETER" ] && [ ! -f "$GREETER.regalia-bak" ]; then as_root cp -p "$GREETER" "$GREETER.regalia-bak"; fi
  TMP=$(mktemp)
  if [ -f "$GREETER" ]; then cat "$GREETER" > "$TMP"; fi
  ini_set "$TMP" greeter theme-name Regalia
  ini_set "$TMP" greeter background "/usr/share/backgrounds/regalia/$(basename "$WALL")"
  ini_set "$TMP" greeter user-background false
  ini_set "$TMP" greeter font-name "Rajdhani SemiBold 13"
  as_root mkdir -p "$(dirname "$GREETER")"
  as_root install -m 644 "$TMP" "$GREETER"; rm -f "$TMP"
  PROBLEMS=$(login_problems)
  if [ -z "$PROBLEMS" ]; then ok "login screen: Regalia theme + wallpaper (see it at your next login or lock)"
  else printf '%s\n' "$PROBLEMS" | while IFS= read -r p; do warn "login screen: $p"; done; fi
fi

printf '\n%s///%s done. Open apps pick up GTK changes live; restart Qt apps and QTerminal.\n' "$C" "$R"
printf '    %sUndo everything: %s --uninstall%s\n' "$D" "$0" "$R"
