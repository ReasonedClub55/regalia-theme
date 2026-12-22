#!/usr/bin/env bash
# Run on Linux with Bash, Zsh, tmux and util-linux script.
set -euo pipefail
for need in zsh tmux script; do
  command -v "$need" >/dev/null || { echo "This test needs $need. On Debian or Kali: sudo apt install zsh tmux bsdutils" >&2; exit 1; }
done
root=$(cd -- "$(dirname -- "$0")/../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp/home" TERM=xterm
# These could point the installer at your real config folders, so the test drops them.
unset ZDOTDIR SUDO_USER BASH_ENV XDG_CONFIG_HOME XDG_DATA_HOME XDG_STATE_HOME XDG_CACHE_HOME GIT_CONFIG_GLOBAL STARSHIP_CONFIG TMUX
mkdir -p "$HOME" "$tmp/bin" "$HOME/zsh settings"
printf '%s\n' 'ZDOTDIR="$HOME/zsh settings"' > "$HOME/.zshenv"
printf '%s\n' '# personal settings' > "$HOME/zsh settings/.zshrc"
printf '%s\n' '# personal settings' > "$HOME/bashrc"
ln -s bashrc "$HOME/.bashrc"
export PATH="$tmp/bin:$PATH"
cat > "$tmp/bin/fastfetch" <<'FAKE'
#!/bin/sh
printf 'snapshot\n' >> "$HOME/calls"
FAKE
chmod +x "$tmp/bin/fastfetch"

# Keep a space in the checkout path to exercise the installed shell quoting.
mkdir -p "$tmp/theme checkout"
(cd "$root" && cp -R apps linux windows wallpapers "$tmp/theme checkout/")
cd "$tmp/theme checkout"
bash linux/setup/terminal.sh
bash linux/setup/terminal.sh
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  [[ $(grep -c ' # regalia-fastfetch-startup$' "$rc") == 1 ]]
done
script -qec 'bash --noprofile -ic ". ~/.bashrc"' /dev/null </dev/null >/dev/null
script -qec 'zsh -ic "source \"\$ZDOTDIR/.zshrc\""' /dev/null </dev/null >/dev/null
[[ $(wc -l < "$HOME/calls") == 2 ]]
bash -c '. ~/.bashrc'
zsh -c '. "$ZDOTDIR/.zshrc"'
[[ $(wc -l < "$HOME/calls") == 2 ]]

# Exercise an upgrade from the Fastfetch-only install. Kali sets PROMPT in .zshrc.
printf '%s\n' 'PROMPT="Kali shell>"' >> "$HOME/zsh settings/.zshrc"
mkdir -p "$HOME/.local/bin"
cat > "$HOME/.local/bin/starship" <<'FAKE'
#!/bin/sh
[ "$1 $2" = 'init zsh' ] || exit 1
echo 'PROMPT="Regalia shell>"'
FAKE
chmod +x "$HOME/.local/bin/starship"
# Prefer the test double even on hosts with a system Starship installation.
ln -s "$HOME/.local/bin/starship" "$tmp/bin/starship"
bash linux/setup/terminal.sh --starship
bash linux/setup/terminal.sh --starship
[[ $(grep -c ' # regalia-starship-prompt$' "$HOME/zsh settings/.zshrc") == 1 ]]
cat > "$tmp/check-prompt.zsh" <<'CHECK'
[[ $PROMPT == 'Regalia shell>' && $STARSHIP_CONFIG == "$PWD/apps/terminal/starship.toml" ]]
CHECK
script -qec "zsh -ic '. $tmp/check-prompt.zsh'" /dev/null </dev/null >/dev/null
[[ $(wc -l < "$HOME/calls") == 3 ]]

# The shell hook and the tmux theme, installed twice: one entry each.
printf '%s\n' '# personal tmux settings' > "$HOME/.tmux.conf"
bash linux/setup/terminal.sh --starship --shell --tmux
bash linux/setup/terminal.sh --starship --shell --tmux
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  [[ $(grep -c ' # regalia-shell-hook$' "$rc") == 1 ]]
  [[ $(grep -c ' # regalia-fastfetch-startup$' "$rc") == 1 ]]
done
[[ $(grep -c '^# regalia-tmux$' "$HOME/.tmux.conf") == 1 ]]
# The hook finds this checkout and sets the colors, and the snapshot still shows once per shell.
cat > "$tmp/check-hook.sh" <<'CHECK'
[[ $REGALIA_TERMINAL == "$PWD/apps/terminal" && $LS_COLORS == *'di=1;38;2;'* && $STARSHIP_CONFIG == "$PWD/apps/terminal/starship.toml" ]] || exit 9
CHECK
script -qec "bash --noprofile -ic '. ~/.bashrc; . $tmp/check-hook.sh'" /dev/null </dev/null >/dev/null
script -qec "zsh -ic '. $tmp/check-hook.sh; . $tmp/check-prompt.zsh'" /dev/null </dev/null >/dev/null
[[ $(wc -l < "$HOME/calls") == 5 ]]
# tmux loads the theme from the checkout (the path has a space in it).
sock="regalia-test-$$"
tmux -L "$sock" -f "$HOME/.tmux.conf" new-session -d
[[ $(tmux -L "$sock" show -gv @regalia_dir) == "$PWD/apps/terminal/tmux" ]]
[[ $(tmux -L "$sock" show -gv status-right) == *'regalia-status.sh'* ]]
tmux -L "$sock" kill-server

# --vscode hands the packaged extension to each VS Code command it finds.
cat > "$tmp/bin/code" <<'FAKE'
#!/bin/sh
printf '%s\n' "$*" >> "$HOME/code-calls"
FAKE
chmod +x "$tmp/bin/code"
bash linux/setup/terminal.sh --vscode
[[ $(cat "$HOME/code-calls") == "--install-extension $PWD/apps/vscode/regalia-theme.vsix --force" ]]

# --tools: bat under its Debian name, git with delta, and btop. Twice: one entry each.
cat > "$tmp/bin/batcat" <<'FAKE'
#!/bin/sh
case $1 in
  --config-dir) echo "$HOME/.config/bat" ;;
  --config-file) echo "$HOME/.config/bat/config" ;;
esac
FAKE
printf '#!/bin/sh\n' > "$tmp/bin/delta"
printf '#!/bin/sh\n' > "$tmp/bin/btop"
chmod +x "$tmp/bin/batcat" "$tmp/bin/delta" "$tmp/bin/btop"
export GIT_CONFIG_NOSYSTEM=1
bash linux/setup/terminal.sh --tools
bash linux/setup/terminal.sh --tools
[[ -f "$HOME/.config/bat/themes/Regalia.tmTheme" && -f "$HOME/.config/bat/themes/Regalia Paper.tmTheme" ]]
[[ $(grep -c '^--theme="Regalia"$' "$HOME/.config/bat/config") == 1 ]]
[[ $(git config --global --get-all include.path) == "$PWD/apps/cli-tools/git/regalia.gitconfig" ]]
[[ $(git config --global --get core.pager) == delta ]]
grep -Fxq 'color_theme = "regalia"' "$HOME/.config/btop/btop.conf"
[[ -f "$HOME/.config/btop/themes/regalia.theme" ]]

# btop saves its whole config on exit. Uninstall resets our two settings and keeps the rest.
printf 'color_theme = "regalia"\nrounded_corners = False\nupdate_ms = 500\n' > "$HOME/.config/btop/btop.conf"
[[ ! -e "$HOME/.config/btop/btop.conf.regalia-bak" ]]   # there was no config of the user's to back up

# --font: only the archive with the right checksum is installed.
cat > "$tmp/bin/curl" <<'FAKE'
#!/bin/sh
while [ $# -gt 0 ]; do [ "$1" = -o ] && out=$2; shift; done
cp "$HOME/font.tar.xz" "$out"
FAKE
printf '#!/bin/sh\n' > "$tmp/bin/fc-list"
printf '#!/bin/sh\n' > "$tmp/bin/fc-cache"
chmod +x "$tmp/bin/curl" "$tmp/bin/fc-list" "$tmp/bin/fc-cache"
mkdir "$tmp/font" && touch "$tmp/font/JetBrainsMonoNerdFont-Regular.ttf" "$tmp/font/JetBrainsMonoNerdFontMono-Regular.ttf" "$tmp/font/OFL.txt"
tar -cJf "$HOME/font.tar.xz" -C "$tmp/font" .
fonts=$HOME/.local/share/fonts/regalia-jetbrains-mono
if ! grep -qi microsoft /proc/version; then
  bash linux/setup/terminal.sh --font 2>&1 | grep 'does not match its checksum' >/dev/null
  [[ ! -e $fonts ]]
  sed -i "s/^font_sha=.*/font_sha=$(sha256sum < "$HOME/font.tar.xz" | cut -d' ' -f1)/" linux/setup/terminal.sh
  bash linux/setup/terminal.sh --font
  [[ -f $fonts/JetBrainsMonoNerdFont-Regular.ttf && -f $fonts/OFL.txt && ! -e $fonts/JetBrainsMonoNerdFontMono-Regular.ttf ]]
fi

bash linux/setup/terminal.sh --uninstall
[[ ! -e $fonts ]]
[[ $(cat "$HOME/.config/btop/btop.conf") == $'color_theme = "Default"\nrounded_corners = True\nupdate_ms = 500' ]]
[[ ! -e "$HOME/.config/btop/themes/regalia.theme" && ! -e "$HOME/.config/bat/themes/Regalia.tmTheme" ]]
[[ -L "$HOME/.bashrc" ]]
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  grep -Fxq '# personal settings' "$rc"
  if grep -Eq 'regalia-fastfetch-startup|regalia-starship-prompt|regalia-shell-hook' "$rc"; then exit 1; fi
done
grep -Fxq '# personal tmux settings' "$HOME/.tmux.conf"
[[ ! -e "$HOME/.config/bat/config" ]]   # it held only our lines
[[ -z $(git config --global --get-all include.path || true) ]]
if grep -q 'regalia' "$HOME/.tmux.conf"; then exit 1; fi

# A btop config of the user's own gets its two settings back, also after installing twice.
printf 'color_theme = "nord"\nrounded_corners = True\nupdate_ms = 900\n' > "$HOME/.config/btop/btop.conf"
cp "$HOME/.config/btop/btop.conf" "$tmp/btop-before"; cp "$(readlink -f "$HOME/.bashrc")" "$tmp/bashrc-before"
bash linux/setup/terminal.sh --tools >/dev/null
bash linux/setup/terminal.sh --tools >/dev/null
grep -Fxq 'color_theme = "regalia"' "$HOME/.config/btop/btop.conf"
bash linux/setup/terminal.sh --uninstall >/dev/null
cmp "$HOME/.config/btop/btop.conf" "$tmp/btop-before"
cmp "$HOME/.bashrc" "$tmp/bashrc-before"
echo 'Terminal installer checks passed.'
