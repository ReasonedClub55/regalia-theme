#!/usr/bin/env bash
# Enable the Regalia Fastfetch snapshot for this user's interactive Linux shells.
#   --starship   also the Regalia Starship prompt in Zsh
#   --shell      also the Regalia shell hook in Bash and Zsh: prompt, ls/grep/man/fzf colors,
#                Zsh syntax colors, and the host/IP/VPN status in a Windows Terminal tab title
#   --tmux       also the Regalia tmux theme with the bottom status bar (host, IP, VPN)
#   --vscode     also install the Regalia VS Code extension (code, codium, cursor)
#   --tools      also theme the CLI tools you have: bat, git (+ delta), btop
#   --uninstall  remove everything this installer added
set -euo pipefail

usage='Usage: bash terminal/install.sh [--starship] [--shell] [--tmux] [--vscode] [--tools] | --uninstall'
action=install; with_starship=0; with_shell=0; with_tmux=0; with_vscode=0; with_tools=0
for arg in "$@"; do
  case $arg in
    --starship) with_starship=1 ;;
    --shell) with_shell=1 ;;
    --tmux) with_tmux=1 ;;
    --vscode) with_vscode=1 ;;
    --tools) with_tools=1 ;;
    --uninstall) action=uninstall ;;
    *) echo "$usage" >&2; exit 2 ;;
  esac
done
if [[ $action == uninstall && $# -ne 1 ]]; then
  echo "$usage" >&2
  exit 2
fi
if [[ -n ${SUDO_USER:-} && $SUDO_USER != "$(id -un)" ]]; then
  echo 'Run this installer as your normal user so it configures your shell.' >&2
  exit 1
fi
if [[ $action != uninstall ]] && ! command -v fastfetch >/dev/null; then
  echo 'Fastfetch is missing. On Kali run: sudo apt install fastfetch' >&2
  echo 'On Arch use: sudo pacman -Syu fastfetch. Then rerun this installer.' >&2
  exit 1
fi

if [[ $with_starship == 1 ]]; then
  if ! command -v zsh >/dev/null; then
    echo 'The --starship option configures Zsh. Install Zsh first.' >&2
    exit 1
  fi
  if ! command -v starship >/dev/null && [[ ! -x $HOME/.local/bin/starship ]]; then
    echo 'Starship is missing. Install it from https://starship.rs/guide/ and rerun with --starship.' >&2
    exit 1
  fi
fi
if [[ $with_tmux == 1 ]] && ! command -v tmux >/dev/null; then
  echo 'tmux is missing. On Kali run: sudo apt install tmux. On Arch: sudo pacman -S tmux.' >&2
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
  if [[ -f $rc ]] && grep -Fqx -- "$entry" "$rc" && [[ $action != uninstall ]]; then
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
# Source the prompt hook in Zsh itself after Kali has assigned its default PROMPT.
zsh_rc="$zsh_dir/.zshrc"
if [[ $with_starship == 1 || $action == uninstall ]]; then
  if [[ -f $zsh_rc ]] && grep -q ' # regalia-starship-prompt$' "$zsh_rc"; then
    sed --follow-symlinks -i '/ # regalia-starship-prompt$/d' "$zsh_rc"
  fi
  if [[ $with_starship == 1 ]]; then
    printf -v hook '%q' "$terminal_dir/init-starship.zsh"
    printf '[ -r %s ] && . %s # regalia-starship-prompt\n' "$hook" "$hook" >> "$zsh_rc"
    printf 'Enabled the Regalia Starship prompt in %s\n' "$zsh_rc"
  fi
fi

# The shell hook: same rc files, sourced last so it sees the distro's own prompt and aliases.
if [[ $with_shell == 1 || $action == uninstall ]]; then
  printf -v hook '%q' "$terminal_dir/shell/regalia.sh"
  for rc in "${rc_files[@]}"; do
    if [[ -f $rc ]] && grep -q ' # regalia-shell-hook$' "$rc"; then
      sed --follow-symlinks -i '/ # regalia-shell-hook$/d' "$rc"
    fi
    if [[ $with_shell == 1 ]]; then
      printf '[ -r %s ] && . %s # regalia-shell-hook\n' "$hook" "$hook" >> "$rc"
      printf 'Enabled the Regalia shell hook in %s\n' "$rc"
    fi
  done
fi

# tmux reads ~/.tmux.conf, or ~/.config/tmux/tmux.conf when that is the only one.
tmux_conf=$HOME/.tmux.conf
xdg_tmux=${XDG_CONFIG_HOME:-$HOME/.config}/tmux/tmux.conf
[[ ! -f $tmux_conf && -f $xdg_tmux ]] && tmux_conf=$xdg_tmux
if [[ $with_tmux == 1 || $action == uninstall ]]; then
  for conf in "$HOME/.tmux.conf" "$xdg_tmux"; do
    if [[ -f $conf ]] && grep -q '^# regalia-tmux$' "$conf"; then
      # The marker line and the two tmux commands that follow it.
      sed --follow-symlinks -i '/^# regalia-tmux$/,+2d' "$conf"
    fi
  done
  if [[ $with_tmux == 1 ]]; then
    # tmux quotes: single quotes, and a path with a ' in it cannot be written there.
    if [[ $terminal_dir == *"'"* ]]; then
      echo "The tmux theme needs a checkout path without a single quote: $terminal_dir" >&2
      exit 1
    fi
    mkdir -p -- "$(dirname -- "$tmux_conf")"
    printf "# regalia-tmux\nset -g @regalia_dir '%s'\nsource-file '%s'\n" "$terminal_dir/tmux" "$terminal_dir/tmux/regalia.conf" >> "$tmux_conf"
    printf 'Enabled the Regalia tmux theme in %s. In a running tmux: tmux source-file %q\n' "$tmux_conf" "$tmux_conf"
  fi
fi

# The VS Code family installs the packaged extension; --uninstall leaves it (remove it from the Extensions view).
if [[ $with_vscode == 1 ]]; then
  vsix=$(cd -- "$terminal_dir/.." && pwd -P)/vscode/regalia-theme.vsix
  editors=()
  for ed in code code-insiders codium cursor; do command -v "$ed" >/dev/null && editors+=("$ed"); done
  if [[ ${#editors[@]} == 0 ]]; then
    echo "No VS Code command (code, codium, cursor) on PATH. Install $vsix from the Extensions view: ... > Install from VSIX." >&2
  fi
  for ed in "${editors[@]}"; do
    if "$ed" --install-extension "$vsix" --force >/dev/null 2>&1; then
      printf 'Installed the Regalia extension in %s. Pick it with Ctrl+K Ctrl+T.\n' "$ed"
    else
      printf 'Could not install the Regalia extension in %s.\n' "$ed" >&2
    fi
  done
fi

# CLI tools. ripgrep, jq and lazygit need no files: the shell hook (--shell) points them at the theme.
bat_bin=$(command -v bat || command -v batcat || true)   # Debian and Kali call it batcat
if [[ $with_tools == 1 || $action == uninstall ]]; then
  if [[ -n $bat_bin ]]; then
    bat_cfg=$("$bat_bin" --config-file)
    if [[ -f $bat_cfg ]] && grep -q '^# regalia-bat$' "$bat_cfg"; then
      sed --follow-symlinks -i '/^# regalia-bat$/,+1d' "$bat_cfg"   # the marker and the --theme line after it
    fi
  fi
  gitinc=$terminal_dir/tools/git/regalia.gitconfig
  if command -v git >/dev/null; then
    git config --global --unset-all include.path '/tools/git/regalia\.gitconfig$' || true
  fi
fi
if [[ $with_tools == 1 ]]; then
  if [[ -n $bat_bin ]]; then
    bat_dir=$("$bat_bin" --config-dir)
    mkdir -p -- "$bat_dir/themes" "$(dirname -- "$bat_cfg")"
    cp -- "$terminal_dir/tools/bat/"*.tmTheme "$bat_dir/themes/"
    if ! "$bat_bin" cache --build >/dev/null 2>&1; then
      echo 'bat: could not rebuild its theme cache, so the Regalia theme is not selected.' >&2
    elif [[ -f $bat_cfg ]] && grep -q '^--theme' "$bat_cfg"; then
      echo 'bat: themes installed. Your bat config already picks a --theme; use --theme=Regalia to switch.'
    else
      printf '# regalia-bat\n--theme="Regalia"\n' >> "$bat_cfg"
      printf 'bat: Regalia theme selected in %s\n' "$bat_cfg"
    fi
  fi
  if command -v git >/dev/null; then
    git config --global --add include.path "$gitinc"
    echo 'git: Regalia colors included from ~/.gitconfig'
    if command -v delta >/dev/null && [[ -z $(git config --global --get core.pager || true) ]]; then
      git config --global core.pager delta
      git config --global interactive.diffFilter 'delta --color-only'
      echo "delta: set as git's pager"
    fi
  fi
  if command -v btop >/dev/null; then
    btop_dir=${XDG_CONFIG_HOME:-$HOME/.config}/btop
    mkdir -p -- "$btop_dir/themes"
    cp -- "$terminal_dir/tools/btop/regalia.theme" "$btop_dir/themes/"
    if [[ -f $btop_dir/btop.conf ]]; then
      [[ -f $btop_dir/btop.conf.regalia-bak ]] || cp -- "$btop_dir/btop.conf" "$btop_dir/btop.conf.regalia-bak"
      awk '/^color_theme[ =]/{print "color_theme = \"regalia\""; t=1; next} /^rounded_corners[ =]/{print "rounded_corners = False"; r=1; next} {print}
        END{if(!t) print "color_theme = \"regalia\""; if(!r) print "rounded_corners = False"}' "$btop_dir/btop.conf" > "$btop_dir/btop.conf.tmp"
      mv -- "$btop_dir/btop.conf.tmp" "$btop_dir/btop.conf"
    else
      printf 'color_theme = "regalia"\nrounded_corners = False\n' > "$btop_dir/btop.conf"
    fi
    echo 'btop: Regalia theme, square corners (your old btop.conf is in btop.conf.regalia-bak)'
  fi
fi

if [[ $action != uninstall ]]; then
  echo 'Open a new Bash or Zsh terminal tab to see Fastfetch.'
else
  echo 'Removed installer-managed Fastfetch, Starship, shell hook, tmux, bat and git entries. btop keeps its theme; restore btop.conf.regalia-bak to undo it.'
fi
