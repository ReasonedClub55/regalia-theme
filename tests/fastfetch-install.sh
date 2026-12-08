#!/usr/bin/env bash
# Run on Linux with Bash, Zsh, tmux and util-linux script.
set -euo pipefail
root=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp/home" TERM=xterm
unset ZDOTDIR SUDO_USER BASH_ENV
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
cp -R "$root/terminal" "$tmp/theme checkout/"
cd "$tmp/theme checkout"
bash terminal/install.sh
bash terminal/install.sh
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
bash terminal/install.sh --starship
bash terminal/install.sh --starship
[[ $(grep -c ' # regalia-starship-prompt$' "$HOME/zsh settings/.zshrc") == 1 ]]
cat > "$tmp/check-prompt.zsh" <<'CHECK'
[[ $PROMPT == 'Regalia shell>' && $STARSHIP_CONFIG == "$PWD/terminal/starship.toml" ]]
CHECK
script -qec "zsh -ic '. $tmp/check-prompt.zsh'" /dev/null </dev/null >/dev/null
[[ $(wc -l < "$HOME/calls") == 3 ]]

# The shell hook and the tmux theme, installed twice: one entry each.
printf '%s\n' '# personal tmux settings' > "$HOME/.tmux.conf"
bash terminal/install.sh --starship --shell --tmux
bash terminal/install.sh --starship --shell --tmux
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  [[ $(grep -c ' # regalia-shell-hook$' "$rc") == 1 ]]
  [[ $(grep -c ' # regalia-fastfetch-startup$' "$rc") == 1 ]]
done
[[ $(grep -c '^# regalia-tmux$' "$HOME/.tmux.conf") == 1 ]]
# The hook finds this checkout and sets the colors, and the snapshot still shows once per shell.
cat > "$tmp/check-hook.sh" <<'CHECK'
[[ $REGALIA_TERMINAL == "$PWD/terminal" && $LS_COLORS == *'di=1;38;2;'* && $STARSHIP_CONFIG == "$PWD/terminal/starship.toml" ]] || exit 9
CHECK
script -qec "bash --noprofile -ic '. ~/.bashrc; . $tmp/check-hook.sh'" /dev/null </dev/null >/dev/null
script -qec "zsh -ic '. $tmp/check-hook.sh; . $tmp/check-prompt.zsh'" /dev/null </dev/null >/dev/null
[[ $(wc -l < "$HOME/calls") == 5 ]]
# tmux loads the theme from the checkout (the path has a space in it).
sock="regalia-test-$$"
tmux -L "$sock" -f "$HOME/.tmux.conf" new-session -d
[[ $(tmux -L "$sock" show -gv @regalia_dir) == "$PWD/terminal/tmux" ]]
[[ $(tmux -L "$sock" show -gv status-right) == *'regalia-status.sh'* ]]
tmux -L "$sock" kill-server

# --vscode hands the packaged extension to each VS Code command it finds.
cat > "$tmp/bin/code" <<'FAKE'
#!/bin/sh
printf '%s\n' "$*" >> "$HOME/code-calls"
FAKE
chmod +x "$tmp/bin/code"
bash terminal/install.sh --vscode
[[ $(cat "$HOME/code-calls") == "--install-extension $PWD/vscode/regalia-theme.vsix --force" ]]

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
bash terminal/install.sh --tools
bash terminal/install.sh --tools
[[ -f "$HOME/.config/bat/themes/Regalia.tmTheme" && -f "$HOME/.config/bat/themes/Regalia Paper.tmTheme" ]]
[[ $(grep -c '^--theme="Regalia"$' "$HOME/.config/bat/config") == 1 ]]
[[ $(git config --global --get-all include.path) == "$PWD/terminal/tools/git/regalia.gitconfig" ]]
[[ $(git config --global --get core.pager) == delta ]]
grep -Fxq 'color_theme = "regalia"' "$HOME/.config/btop/btop.conf"
[[ -f "$HOME/.config/btop/themes/regalia.theme" ]]

bash terminal/install.sh --uninstall
[[ -L "$HOME/.bashrc" ]]
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  grep -Fxq '# personal settings' "$rc"
  if grep -Eq 'regalia-fastfetch-startup|regalia-starship-prompt|regalia-shell-hook' "$rc"; then exit 1; fi
done
grep -Fxq '# personal tmux settings' "$HOME/.tmux.conf"
if grep -q 'regalia' "$HOME/.config/bat/config"; then exit 1; fi
[[ -z $(git config --global --get-all include.path || true) ]]
if grep -q 'regalia' "$HOME/.tmux.conf"; then exit 1; fi
echo 'Terminal installer checks passed.'
