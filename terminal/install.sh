#!/usr/bin/env bash
# Enable the Regalia Fastfetch snapshot for this user's interactive Linux shells.
set -euo pipefail

case "${1:-}" in
  '') action=install ;;
  --uninstall) action=uninstall ;;
  *) echo 'Usage: bash terminal/install.sh [--uninstall]' >&2; exit 2 ;;
esac
if [[ -n ${SUDO_USER:-} && $SUDO_USER != "$(id -un)" ]]; then
  echo 'Run this installer as your normal user so it configures your shell.' >&2
  exit 1
fi
if [[ $action == install ]] && ! command -v fastfetch >/dev/null; then
  echo 'Fastfetch is missing. On Kali run: sudo apt install fastfetch' >&2
  echo 'On Arch use: sudo pacman -Syu fastfetch. Then rerun this installer.' >&2
  exit 1
fi

terminal_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
printf -v launcher '%q' "$terminal_dir/start-fastfetch.sh"
# Bash and Zsh expand $$ to the shell PID. Re-sourcing the rc file skips a second banner.
marker=' # regalia-fastfetch-startup'
entry='case $- in *i*) if [ -t 1 ] && [ "${_regalia_fastfetch_pid:-}" != "$$" ] && [ -r '"$launcher"' ]; then _regalia_fastfetch_pid=$$; sh '"$launcher"'; fi ;; esac'"$marker"

rc_files=("$HOME/.bashrc")
zsh_dir=${ZDOTDIR:-$HOME}
if command -v zsh >/dev/null; then
  # Zsh can set an unexported ZDOTDIR in .zshenv before it reads .zshrc.
  zsh_dir=$(zsh -c 'print -rn -- "${ZDOTDIR:-$HOME}"')
  rc_files+=("${zsh_dir:?}/.zshrc")
elif [[ -f $zsh_dir/.zshrc ]]; then
  rc_files+=("$zsh_dir/.zshrc")
fi

for rc in "${rc_files[@]}"; do
  if [[ -f $rc ]] && grep -Fqx -- "$entry" "$rc" && [[ $action == install ]]; then
    printf 'Already enabled in %s\n' "$rc"
    continue
  fi
  if [[ -f $rc ]] && grep -q ' # regalia-fastfetch-startup$' "$rc"; then
    sed --follow-symlinks -i '/ # regalia-fastfetch-startup$/d' "$rc"
  fi
  if [[ $action == uninstall ]]; then
    continue
  fi
  if [[ -f $rc ]] && grep -Eq '^[[:space:]]*\*i\*\)[[:space:]]+sh "\$HOME/regalia-theme/terminal/start-fastfetch\.sh" ;;' "$rc" &&
      [[ $terminal_dir == "$HOME/regalia-theme/terminal" ]]; then
    printf 'Keeping the existing manual Fastfetch entry in %s\n' "$rc"
    continue
  fi
  mkdir -p -- "$(dirname -- "$rc")"
  printf '\n%s\n' "$entry" >> "$rc"
  printf 'Enabled in %s\n' "$rc"
done
if [[ $action == install ]]; then
  echo 'Open a new Bash or Zsh terminal tab to see Fastfetch.'
else
  echo 'Removed installer-managed Fastfetch startup entries.'
fi
