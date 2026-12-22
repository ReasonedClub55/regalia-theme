#!/usr/bin/env bash
# Regalia installer for Linux and WSL. Run it as your normal user.
#
#   bash linux/install.sh                  the terminal, and the desktop if Xfce is running
#   bash linux/install.sh --terminal       only the terminal: prompt, colors, fastfetch, tmux, command-line tools
#   bash linux/install.sh --desktop        only the desktop: windows, wallpaper, notifications, terminal apps
#   bash linux/install.sh --login-screen   also the Kali login screen (asks for sudo)
#   bash linux/install.sh --check          only look at the login screen and say if it lost the theme
#   bash linux/install.sh --yes            don't ask questions
#   bash linux/install.sh --uninstall      undo it (add --terminal or --desktop to undo one part)
#
# This runs setup/terminal.sh and setup/desktop.sh. Run those yourself to choose single pieces.
set -uo pipefail

setup=$(cd -- "$(dirname -- "$0")" && pwd -P)/setup
terminal=0; desktop=0; login=0; uninstall=0; yes=0; desktop_args=()
for arg in "$@"; do
  case $arg in
    --terminal) terminal=1 ;;
    --desktop) desktop=1 ;;
    --login-screen) login=1; desktop_args+=("$arg") ;;
    --check) exec bash "$setup/desktop.sh" --check ;;
    -y|--yes) yes=1; desktop_args+=(--yes) ;;
    --uninstall) uninstall=1 ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg (see --help)" >&2; exit 2 ;;
  esac
done
if [[ -n ${SUDO_USER:-} && $SUDO_USER != "$(id -un)" ]]; then
  echo 'Run this as your normal user, without sudo.' >&2
  exit 1
fi

have() { command -v "$1" >/dev/null 2>&1; }
ask() {
  [[ $yes == 1 ]] && return 0
  local answer
  printf '%s [Y/n] ' "$1"
  read -r answer 2>/dev/null </dev/tty || return 1
  [[ -z $answer || $answer == [yY]* ]]
}

# With no part named: the terminal always, the desktop only where there is one to work on.
if [[ $terminal == 0 && $desktop == 0 ]]; then
  terminal=1
  if [[ $uninstall == 1 ]]; then
    if [[ -f ${XDG_STATE_HOME:-$HOME/.local/state}/regalia-theme/desktop-restore.sh || -L $HOME/.themes/Regalia ]]; then desktop=1; fi
  elif have xfconf-query && xfconf-query -c xsettings -l >/dev/null 2>&1; then
    desktop=1
  elif [[ $login == 0 ]]; then
    echo 'No Xfce desktop is running, so only the terminal is set up. (--desktop runs the desktop part anyway.)'
  fi
fi
if [[ $login == 1 ]]; then desktop=1; fi

failed=0
if [[ $terminal == 1 ]]; then
  if [[ $uninstall == 1 ]]; then
    bash "$setup/terminal.sh" --uninstall || failed=1
  else
    args=(--shell --tools)
    if have tmux; then args+=(--tmux); fi
    if have zsh && { have starship || [[ -x $HOME/.local/bin/starship ]]; }; then args+=(--starship); fi
    if grep -qi microsoft /proc/version 2>/dev/null; then
      echo 'WSL uses the fonts on Windows: run windows\install.ps1 there for JetBrainsMono Nerd Font.'
    elif ! { have fc-list && fc-list | grep -i 'JetBrainsMono Nerd Font' >/dev/null; }; then
      if ask 'Download JetBrainsMono Nerd Font? The prompt needs it for its shapes and icons.'; then args+=(--font); fi
    fi
    bash "$setup/terminal.sh" "${args[@]}" || failed=1
  fi
fi
if [[ $desktop == 1 ]]; then
  if [[ $uninstall == 1 ]]; then desktop_args+=(--uninstall); fi
  bash "$setup/desktop.sh" "${desktop_args[@]}" || failed=1
fi
if [[ $failed == 1 ]]; then echo 'Something above did not finish. Fix it and run this again.' >&2; fi
exit "$failed"
