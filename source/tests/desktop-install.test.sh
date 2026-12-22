#!/usr/bin/env bash
# Runs linux/setup/desktop.sh in a throwaway HOME with stand-in programs and a fake xfconf store, then uninstalls,
# and checks what changed on disk and in settings. Run: bash source/tests/desktop-install.test.sh
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
pass=0; fail=0
check() { if eval "$2"; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "FAIL $1"; fi; }

# stand-ins: an Xfce settings store kept in a flat file, plus the apps the installer looks for
mkdir -p "$T/bin" "$T/home"
cat > "$T/bin/xfconf-query" <<'EOF'
#!/usr/bin/env bash
DB="$HOME/.xfconf-fake"; touch "$DB"
ch=""; p=""; val=""; mode=get; list=0
while [ $# -gt 0 ]; do case "$1" in
  -c) ch=$2; shift ;; -p) p=$2; shift ;; -s) val=$2; mode=set; shift ;; -t) shift ;; -n) ;; -r) mode=rm ;; -l) list=1 ;; -v) ;; esac; shift; done
key="$ch|$p"
if [ "$list" = 1 ]; then grep "^$ch|" "$DB" | cut -d'|' -f2 | cut -d= -f1; exit 0; fi
case $mode in
  get) line=$(grep -F "$key=" "$DB" | head -1); [ -n "$line" ] || exit 1; printf '%s\n' "${line#*=}" ;;
  set) grep -vF "$key=" "$DB" > "$DB.t"; printf '%s=%s\n' "$key" "$val" >> "$DB.t"; mv "$DB.t" "$DB" ;;
  rm)  grep -vF "$key=" "$DB" > "$DB.t"; mv "$DB.t" "$DB" ;;
esac
EOF
for app in qterminal xfce4-terminal qt5ct; do printf '#!/bin/sh\nexit 0\n' > "$T/bin/$app"; done
printf '#!/bin/sh\necho "/x/JetBrainsMonoNerdFont-Regular.ttf: JetBrainsMono Nerd Font:style=Regular"\n' > "$T/bin/fc-list"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/fc-cache"
printf '#!/bin/sh\nexit 1\n' > "$T/bin/pgrep"      # no QTerminal running
printf '#!/bin/sh\nexit 1\n' > "$T/bin/gsettings"  # keep the real desktop's settings out of it
# two screens: a 16:10 laptop panel and a 4:3 VM window
printf '#!/bin/sh\necho "Monitors: 2"\necho " 0: +*Virtual1 1600/423x1000/264+0+0  Virtual1"\necho " 1: +Virtual2 1024/271x768/203+1600+0  Virtual2"\n' > "$T/bin/xrandr"
chmod +x "$T/bin/"*
# a stand-in "/" for the login screen steps (REGALIA_SYSROOT: no sudo, nothing outside $T is touched)
S="$T/sys"; mkdir -p "$S/etc/lightdm" "$S/etc/X11" "$S/usr/sbin" "$S/usr/share/lightdm/lightdm.conf.d" "$S/usr/share/xgreeters"
export REGALIA_SYSROOT="$S"
export HOME="$T/home" PATH="$T/bin:$PATH" XDG_CONFIG_HOME= XDG_DATA_HOME= XDG_STATE_HOME= QT_QPA_PLATFORMTHEME=
H="$HOME"; DB="$H/.xfconf-fake"

# what the user had before
printf 'xsettings|/Net/ThemeName=Kali-Dark\nxfwm4|/general/theme=Kali-Dark\nxfwm4|/general/title_font=Cantarell Bold 9\nxfce4-desktop|/backdrop/screen0/monitorVirtual1/workspace0/last-image=/usr/share/backgrounds/kali.png\nxfce4-desktop|/backdrop/screen0/monitorVirtual2/workspace0/last-image=/usr/share/backgrounds/kali.png\n' > "$DB"
printf 'export LANG=en_US.UTF-8\n' > "$H/.xsessionrc"
mkdir -p "$H/.config/gtk-4.0" "$H/.config/qterminal.org"
printf '/* my own tweak */\nwindow { padding: 1px; }\n' > "$H/.config/gtk-4.0/gtk.css"
printf '[General]\ncolorScheme=Kali-Dark\nfontSize=11\n' > "$H/.config/qterminal.org/qterminal.ini"
cp "$DB" "$T/before.db"; cp "$H/.xsessionrc" "$T/xs.before"; cp "$H/.config/gtk-4.0/gtk.css" "$T/gtk4.before"; cp "$H/.config/qterminal.org/qterminal.ini" "$T/qini.before"

"$ROOT/linux/setup/desktop.sh" --yes > "$T/out.txt" 2>&1; rc=$?; [ -n "${DEBUG:-}" ] && cat "$T/out.txt"
get() { grep -F "$1|$2=" "$DB" | head -1 | cut -d= -f2-; }
check "install exits 0" "[ $rc = 0 ]"
check "GTK theme set" "[ \"\$(get xsettings /Net/ThemeName)\" = Regalia ]"
check "window borders set" "[ \"\$(get xfwm4 /general/theme)\" = Regalia ]"
check "title font Rajdhani" "[ \"\$(get xfwm4 /general/title_font)\" = 'Rajdhani Bold 12' ]"
check "wallpaper: 16:10 screen gets the 16:10 render" "get xfce4-desktop /backdrop/screen0/monitorVirtual1/workspace0/last-image | grep -q 'wallpapers/desktop/regalia-2880x1800.jpg'"
check "wallpaper: 4:3 screen gets the 4:3 render" "get xfce4-desktop /backdrop/screen0/monitorVirtual2/workspace0/last-image | grep -q 'wallpapers/desktop/regalia-2560x1920.jpg'"
check "wallpaper: every picked file exists" "for f in \$(grep -F 'last-image=' '$DB' | cut -d= -f2-); do [ -f \"\$f\" ] || exit 1; done"
check "wallpaper zoomed" "[ \"\$(get xfce4-desktop /backdrop/screen0/monitorVirtual1/workspace0/image-style)\" = 5 ]"
check "notifications themed" "[ \"\$(get xfce4-notifyd /theme)\" = Regalia ]"
check "xfce4-terminal palette" "get xfce4-terminal /color-palette | grep -q '^#231628;#fe1038'"
check "xfce4-terminal font" "[ \"\$(get xfce4-terminal /font-name)\" = 'JetBrainsMono Nerd Font 11' ]"
check "theme linked into ~/.themes" "[ -L '$H/.themes/Regalia' ] && [ -f '$H/.themes/Regalia/gtk-3.0/gtk.css' ] && [ -f '$H/.themes/Regalia-xhdpi/xfwm4/themerc' ]"
check "gtk4 import added, user CSS kept" "grep -q 'gtk-4.0/regalia.css' '$H/.config/gtk-4.0/gtk.css' && grep -q 'my own tweak' '$H/.config/gtk-4.0/gtk.css'"
check "qterminal scheme copied" "[ -f '$H/.config/qterminal.org/color-schemes/Regalia.colorscheme' ]"
check "qterminal ini: scheme, font, cursor; other keys kept" "grep -qx 'colorScheme=Regalia' '$H/.config/qterminal.org/qterminal.ini' && grep -qx 'fontFamily=JetBrainsMono Nerd Font' '$H/.config/qterminal.org/qterminal.ini' && grep -qx 'KeyboardCursorShape=0' '$H/.config/qterminal.org/qterminal.ini' && grep -qx 'fontSize=11' '$H/.config/qterminal.org/qterminal.ini'"
check "qterminal ini: one [General] section" "[ \$(grep -c '^\[General\]' '$H/.config/qterminal.org/qterminal.ini') = 1 ]"
check "qt5ct palette + config" "[ -f '$H/.config/qt5ct/colors/Regalia.conf' ] && grep -qx 'custom_palette=true' '$H/.config/qt5ct/qt5ct.conf' && grep -qx 'style=Fusion' '$H/.config/qt5ct/qt5ct.conf'"
check "Rajdhani installed" "[ -f '$H/.local/share/fonts/regalia/Rajdhani-Bold.ttf' ]"
check "xsessionrc: qt5ct exported in a marked block, own lines kept" "grep -qx 'export QT_QPA_PLATFORMTHEME=qt5ct' '$H/.xsessionrc' && grep -qx 'export LANG=en_US.UTF-8' '$H/.xsessionrc' && grep -qx '# >>> regalia-theme >>>' '$H/.xsessionrc'"
check "login screen skipped without the flag" "grep -q 'skipped (add --login-screen' '$T/out.txt'"

"$ROOT/linux/setup/desktop.sh" --yes > /dev/null 2>&1
check "re-run: one gtk4 block" "[ \$(grep -c 'regalia-theme >>>' '$H/.config/gtk-4.0/gtk.css') = 1 ]"
check "re-run: xsessionrc not duplicated" "[ \$(grep -c QT_QPA_PLATFORMTHEME '$H/.xsessionrc') = 1 ]"
check "re-run: originals still remembered" "grep -q 'Kali-Dark' '$H/.local/state/regalia-theme/desktop-restore.sh'"

"$ROOT/linux/setup/desktop.sh" --uninstall --yes > /dev/null 2>&1; rc=$?
check "uninstall exits 0" "[ $rc = 0 ]"
check "uninstall: settings exactly as before" "diff <(sort '$T/before.db') <(sort '$DB') >/dev/null"
check "uninstall: gtk4 css as before" "diff '$T/gtk4.before' '$H/.config/gtk-4.0/gtk.css' >/dev/null"
check "uninstall: qterminal ini as before" "diff '$T/qini.before' '$H/.config/qterminal.org/qterminal.ini' >/dev/null"
check "uninstall: xsessionrc as before" "diff '$T/xs.before' '$H/.xsessionrc' >/dev/null"
check "uninstall: theme links removed" "[ ! -e '$H/.themes/Regalia' ] && [ ! -e '$H/.themes/Regalia-xhdpi' ]"
check "uninstall: qt5ct config removed (it was new)" "[ ! -f '$H/.config/qt5ct/qt5ct.conf' ]"

# ── login screen, on a stand-in Kali: its own greeter file, written "key = value" ──
printf '/usr/sbin/lightdm\n' > "$S/etc/X11/default-display-manager"
printf '[Seat:*]\ngreeter-session=lightdm-greeter\n' > "$S/usr/share/lightdm/lightdm.conf.d/01_debian.conf"
printf '[Desktop Entry]\nName=LightDM GTK+ Greeter\nExec=lightdm-gtk-greeter\n' > "$S/usr/share/xgreeters/lightdm-gtk-greeter.desktop"
ln -s lightdm-gtk-greeter.desktop "$S/usr/share/xgreeters/lightdm-greeter.desktop"
printf '#!/bin/sh\nexit 0\n' > "$S/usr/sbin/lightdm-gtk-greeter"; chmod +x "$S/usr/sbin/lightdm-gtk-greeter"
cat > "$S/etc/lightdm/lightdm-gtk-greeter.conf" <<'EOF'
[greeter]
background = /usr/share/desktop-base/kali-theme/login/background
theme-name = Kali-Light
font-name = Cantarell 11
icon-theme-name = Flat-Remix-Blue-Light
indicators = ~host;~spacer;~session;~layout;~a11y;~clock;~power;
clock-format = %d %b, %H:%M
default-user-image = #emblem-kali
keyboard = onboard
EOF
GC="$S/etc/lightdm/lightdm-gtk-greeter.conf"; cp "$GC" "$T/greeter.kali"
greet() { grep -E "^[ ]*$1[ ]*=" "$GC" | sed 's/^[^=]*= *//'; }

"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: not themed yet, nothing to fix" "[ $rc = 0 ] && grep -q 'not themed yet' '$T/chk.txt'"

# a private umask, as some hardened setups use: the greeter (its own user) must still read every file
( umask 077; "$ROOT/linux/setup/desktop.sh" --yes --login-screen > "$T/login.txt" 2>&1 ); rc=$?
[ -n "${DEBUG:-}" ] && cat "$T/login.txt"
check "login: exits 0" "[ $rc = 0 ]"
check "login: theme-name Regalia, once (Kali's spaced line replaced)" "[ \"\$(greet theme-name)\" = Regalia ] && [ \$(grep -c '^ *theme-name' '$GC') = 1 ]"
check "login: wallpaper, font, own background off" "greet background | grep -q '^/usr/share/backgrounds/regalia/regalia-2880x1800.jpg$' && [ \"\$(greet font-name)\" = 'Rajdhani SemiBold 13' ] && [ \"\$(greet user-background)\" = false ]"
check "login: Kali's other settings kept" "grep -q 'indicators = ~host' '$GC' && grep -q 'keyboard = onboard' '$GC' && grep -q '^\\[greeter\\]' '$GC' && [ \$(grep -c '^\\[greeter\\]' '$GC') = 1 ]"
check "login: Kali's file backed up as it was" "cmp -s '$T/greeter.kali' '$GC.regalia-bak'"
check "login: theme, wallpaper and fonts copied" "cmp -s '$ROOT/linux/desktop/themes/Regalia/gtk-3.0/gtk.css' '$S/usr/share/themes/Regalia/gtk-3.0/gtk.css' && [ -f '$S/usr/share/backgrounds/regalia/regalia-2880x1800.jpg' ] && [ -f '$S/usr/local/share/fonts/regalia/Rajdhani-SemiBold.ttf' ]"
check "login: every copied file readable by all despite umask 077" "[ -z \"\$(find '$S/usr/share/themes/Regalia' '$S/usr/share/backgrounds/regalia' '$S/usr/local/share/fonts/regalia' '$GC' ! -perm -o=r)\" ]"
check "login: reports success" "grep -q 'login screen: Regalia theme' '$T/login.txt' && ! grep -q '!' '$T/login.txt'"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: all good after install" "[ $rc = 0 ] && grep -q 'all in place' '$T/chk.txt'"
"$ROOT/linux/setup/desktop.sh" --yes > "$T/out2.txt" 2>&1
check "plain run: says the login screen is still Regalia" "grep -q 'still Regalia' '$T/out2.txt'"

# a drop-in can't beat the main file: lightdm-gtk-greeter reads /etc/lightdm/lightdm-gtk-greeter.conf last
mkdir -p "$S/etc/lightdm/lightdm-gtk-greeter.conf.d"; printf '[greeter]\ntheme-name=Kali-Dark\n' > "$S/etc/lightdm/lightdm-gtk-greeter.conf.d/50-other.conf"
"$ROOT/linux/setup/desktop.sh" --check > /dev/null 2>&1; rc=$?
check "check: a drop-in loses to the main file" "[ $rc = 0 ]"
rm -rf "$S/etc/lightdm/lightdm-gtk-greeter.conf.d"

# a Kali update puts its own file back
cp "$GC" "$T/greeter.regalia"; cp "$T/greeter.kali" "$GC"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: notices Kali's file came back" "[ $rc = 1 ] && grep -q 'theme-name is \"Kali-Light\" in /etc/lightdm/lightdm-gtk-greeter.conf' '$T/chk.txt' && grep -q -- '--login-screen' '$T/chk.txt'"
check "check: no stand-in path leaks into messages" "! grep -qF '$S' '$T/chk.txt'"
"$ROOT/linux/setup/desktop.sh" --yes > "$T/out3.txt" 2>&1; rc=$?
check "plain run: warns, still exits 0" "[ $rc = 0 ] && grep -q 'login screen: theme-name is \"Kali-Light\"' '$T/out3.txt' && grep -q 're-run with --login-screen' '$T/out3.txt'"
check "plain run: leaves the system files alone" "cmp -s '$T/greeter.kali' '$GC'"
"$ROOT/linux/setup/desktop.sh" --yes --login-screen > /dev/null 2>&1
check "re-run --login-screen: back to Regalia, first backup kept" "[ \"\$(greet theme-name)\" = Regalia ] && cmp -s '$T/greeter.kali' '$GC.regalia-bak'"

# a newer checkout than the copy the login screen reads
printf '/* old */\n' > "$S/usr/share/themes/Regalia/gtk-3.0/gtk.css"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: notices a stale theme copy" "[ $rc = 1 ] && grep -q 'older than this checkout' '$T/chk.txt'"
"$ROOT/linux/setup/desktop.sh" --yes --login-screen > /dev/null 2>&1
# a root-only file in the copy
chmod 600 "$S/usr/share/themes/Regalia/gtk-3.0/gtk.css"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: notices files the greeter can't read" "[ $rc = 1 ] && grep -q 'cannot read' '$T/chk.txt'"
chmod 644 "$S/usr/share/themes/Regalia/gtk-3.0/gtk.css"
# "-theme-name" in a later file takes the key away
printf '[greeter]\n-theme-name\n' >> "$GC"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: follows a removed key" "[ $rc = 1 ] && grep -q '<removed>' '$T/chk.txt'"
"$ROOT/linux/setup/desktop.sh" --yes --login-screen > /dev/null 2>&1
# another greeter picked for LightDM
printf '[Desktop Entry]\nExec=slick-greeter\n' > "$S/usr/share/xgreeters/slick-greeter.desktop"
ln -sfn slick-greeter.desktop "$S/usr/share/xgreeters/lightdm-greeter.desktop"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: notices another greeter" "[ $rc = 1 ] && grep -q 'starts \"slick-greeter\"' '$T/chk.txt'"
ln -sfn lightdm-gtk-greeter.desktop "$S/usr/share/xgreeters/lightdm-greeter.desktop"
printf '/usr/sbin/gdm3\n' > "$S/etc/X11/default-display-manager"
"$ROOT/linux/setup/desktop.sh" --check > "$T/chk.txt" 2>&1; rc=$?
check "check: notices another display manager" "[ $rc = 1 ] && grep -q 'comes from gdm3' '$T/chk.txt'"
printf '/usr/sbin/lightdm\n' > "$S/etc/X11/default-display-manager"

"$ROOT/linux/setup/desktop.sh" --uninstall --yes > /dev/null 2>&1; rc=$?
check "uninstall: Kali's greeter file exactly as before" "[ $rc = 0 ] && cmp -s '$T/greeter.kali' '$GC' && [ ! -e '$GC.regalia-bak' ]"
check "uninstall: login copies removed" "[ ! -e '$S/usr/share/themes/Regalia' ] && [ ! -e '$S/usr/share/backgrounds/regalia' ] && [ ! -e '$S/usr/local/share/fonts/regalia' ]"

echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
