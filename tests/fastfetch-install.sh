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

bash terminal/install.sh --uninstall
[[ -L "$HOME/.bashrc" ]]
for rc in "$HOME/.bashrc" "$HOME/zsh settings/.zshrc"; do
  grep -Fxq '# personal settings' "$rc"
  if grep -Fq 'regalia-fastfetch-startup' "$rc"; then exit 1; fi
done
echo 'Fastfetch installer checks passed.'
