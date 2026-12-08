#!/usr/bin/env bash
# Run on Linux with Bash, Zsh and util-linux script.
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

bash terminal/install.sh --uninstall
[[ -L "$HOME/.bashrc" ]]
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  grep -Fxq '# personal settings' "$rc"
  if grep -Eq 'regalia-fastfetch-startup|regalia-starship-prompt' "$rc"; then exit 1; fi
done
echo 'Fastfetch installer checks passed.'
