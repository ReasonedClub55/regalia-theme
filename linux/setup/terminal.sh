#!/usr/bin/env bash
# Regalia for the Linux and WSL terminal. With no options it only shows the fastfetch system summary when a
# terminal opens. (linux/install.sh picks the usual options for you.)
#   --starship   also the Regalia Starship prompt in Zsh
#   --shell      also the Regalia shell hook in Bash and Zsh: prompt, ls/grep/man/fzf colors,
#                Zsh syntax colors, and the host/IP/VPN status in a Windows Terminal tab title
#   --tmux       also the Regalia tmux theme with the bottom status bar (host, IP, VPN)
#   --vscode     also install the Regalia VS Code extension (code, codium, cursor)
#   --tools      also theme the CLI tools you have: bat, git (+ delta), btop, Helix
#   --font       also download JetBrainsMono Nerd Font, which the prompt's shapes and icons need
#   --uninstall  remove everything this installer added
set -euo pipefail

usage='Usage: bash linux/setup/terminal.sh [--starship] [--shell] [--tmux] [--vscode] [--tools] [--font] | --uninstall'
action=install; with_starship=0; with_shell=0; with_tmux=0; with_vscode=0; with_tools=0; with_font=0
for arg in "$@"; do
  case $arg in
    --starship) with_starship=1 ;;
    --shell) with_shell=1 ;;
    --tmux) with_tmux=1 ;;
    --vscode) with_vscode=1 ;;
    --tools) with_tools=1 ;;
    --font) with_font=1 ;;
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
  echo 'fastfetch is not installed, so new terminals open without the system summary. To add it later:'
  echo '  Kali: sudo apt install fastfetch    Arch: sudo pacman -S fastfetch'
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

repo=$(cd -- "$(dirname -- "$0")/../.." && pwd -P)
terminal_dir=$repo/apps/terminal
tools_dir=$repo/apps/cli-tools

# The font: a fixed release, checked against the SHA-256 its makers publish (the Windows installer uses the same one).
font_url=https://github.com/ryanoasis/nerd-fonts/releases/download/v3.5.1/JetBrainsMono.tar.xz
font_sha=04d5e8f903693f9dd13e16f867e994834e681eb3c72c0d337a770dcda09010cf
font_dir=${XDG_DATA_HOME:-$HOME/.local/share}/fonts/regalia-jetbrains-mono
install_font() {
  local tmp
  tmp=$(mktemp -d)
  if ! { curl -fsSL -o "$tmp/font.tar.xz" "$font_url" 2>/dev/null || wget -qO "$tmp/font.tar.xz" "$font_url" 2>/dev/null; }; then
    echo 'Font not installed: the download failed (it needs curl or wget).' >&2
  elif ! printf '%s  %s\n' "$font_sha" "$tmp/font.tar.xz" | sha256sum -c --status; then
    echo 'Font not installed: the download does not match its checksum.' >&2
  elif ! tar -xJf "$tmp/font.tar.xz" -C "$tmp"; then
    echo 'Font not installed: could not unpack it (it needs xz: sudo apt install xz-utils).' >&2
  else
    mkdir -p -- "$font_dir"
    cp -- "$tmp"/JetBrainsMonoNerdFont-*.ttf "$tmp/OFL.txt" "$font_dir/"
    if command -v fc-cache >/dev/null; then fc-cache -f "$font_dir" >/dev/null 2>&1 || true; fi
    echo "Installed JetBrainsMono Nerd Font in $font_dir. Pick it in your terminal's settings."
  fi
  rm -rf -- "$tmp"
}
if [[ $with_font == 1 ]]; then
  if grep -qi microsoft /proc/version 2>/dev/null; then
    echo 'WSL shows text with the Windows font: run windows\install.ps1 on Windows for it.'
  elif command -v fc-list >/dev/null && fc-list | grep -i 'JetBrainsMono Nerd Font' >/dev/null; then
    echo 'JetBrainsMono Nerd Font is already installed.'
  else
    install_font
  fi
fi
if [[ $action == uninstall && -d $font_dir ]]; then
  rm -rf -- "$font_dir"
  if command -v fc-cache >/dev/null; then fc-cache -f >/dev/null 2>&1 || true; fi
fi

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
  if [[ -f $rc ]] && own=$(grep -n 'start-fastfetch\.sh' "$rc"); then
    printf '%s also starts fastfetch from a line you added yourself. Delete that line: %s\n' "$rc" "$own"
  fi
  mkdir -p -- "$(dirname -- "$rc")"
  if [[ -s $rc && -n $(tail -c 1 -- "$rc") ]]; then printf '\n' >> "$rc"; fi   # its last line had no line break
  printf '%s\n' "$entry" >> "$rc"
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
  vsix=$repo/apps/vscode/regalia-theme.vsix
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
hx_bin=$(command -v hx || command -v helix || true)      # Arch calls it helix
hx_dir=${XDG_CONFIG_HOME:-$HOME/.config}/helix
# Helix's config.toml: every line Regalia adds ends in "# regalia-helix", so --uninstall can take exactly those out.
# theme only if you haven't picked one; true-color (Helix refuses a hex theme when the terminal doesn't say it has
# 24-bit color, e.g. over SSH) and color-modes only where [editor] doesn't set them already.
helix_config_add() {
  awk -v tag=' # regalia-helix' '
    function header(l) { return l ~ /^[ \t]*\[/ }
    function key(l, k) { return l ~ ("^[ \t]*\"?" k "\"?[ \t]*=") }
    NR == FNR {
      if (header($0)) { t = $0; sub(/^[ \t]*\[+[ \t]*/, "", t); sub(/[ \t]*\].*$/, "", t); tbl = t; if (t == "theme") theme = 1; if (t == "editor") ed = 1; next }
      if (tbl == "" && key($0, "theme")) { theme = 1; if ($0 ~ / # regalia-helix$/) ours = 1 }
      if (tbl == "" && $0 ~ /^[ \t]*"?editor"?[ \t]*\./) dotted = 1
      if (tbl == "editor" && key($0, "true-color")) tc = 1
      if (tbl == "editor" && key($0, "color-modes")) cm = 1
      next
    }
    FNR == 1 && !theme { print "theme = \"regalia\"" tag }
    { print }
    header($0) { t = $0; sub(/^[ \t]*\[+[ \t]*/, "", t); sub(/[ \t]*\].*$/, "", t)
      if (t == "editor" && $0 !~ /^[ \t]*\[\[/) { if (!tc) print "true-color = true" tag; if (!cm) print "color-modes = true" tag } }
    END {
      if (FNR == 0 && !theme) print "theme = \"regalia\"" tag
      if (!ed && !dotted) { print ""; print "[editor]" tag; print "true-color = true" tag; print "color-modes = true" tag }
      if (theme && !ours) print "regalia-helix: theme already set" > "/dev/stderr"
    }' "$1" "$1"
}
helix_config_remove() {
  awk '
    / # regalia-helix$/ && !/^[ \t]*\[/ { next }
    { line[++n] = $0 }
    END {
      for (i = 1; i <= n; i++) {
        if (line[i] ~ /^[ \t]*\[editor\] # regalia-helix$/) {
          for (j = i + 1; j <= n && line[j] ~ /^[ \t]*(#.*)?$/; j++) ;
          if (j > n || line[j] ~ /^[ \t]*\[/) { if (i > 1 && line[i - 1] == "") drop[i - 1] = 1; drop[i] = 1 } else line[i] = "[editor]"
        }
      }
      for (i = 1; i <= n; i++) if (!drop[i]) print line[i]
    }' "$1"
}
if [[ $with_tools == 1 || $action == uninstall ]]; then
  if [[ -n $bat_bin ]]; then
    bat_cfg=$("$bat_bin" --config-file)
    if [[ -f $bat_cfg ]] && grep -q '^# regalia-bat$' "$bat_cfg"; then
      sed --follow-symlinks -i '/^# regalia-bat$/,+1d' "$bat_cfg"   # the marker and the --theme line after it
      [[ -s $bat_cfg ]] || rm -f -- "$bat_cfg"
    fi
    if [[ $action == uninstall ]]; then
      bat_themes=$("$bat_bin" --config-dir)/themes
      if [[ -f $bat_themes/Regalia.tmTheme ]]; then
        rm -f -- "$bat_themes/Regalia.tmTheme" "$bat_themes/Regalia Paper.tmTheme"
        "$bat_bin" cache --build >/dev/null 2>&1 || true
      fi
    fi
  fi
  gitinc=$tools_dir/git/regalia.gitconfig
  if command -v git >/dev/null; then
    git config --global --unset-all include.path '[/-]tools/git/regalia\.gitconfig$' || true
  fi
  if [[ -f $hx_dir/config.toml ]] && grep -q ' # regalia-helix$' "$hx_dir/config.toml"; then
    helix_config_remove "$hx_dir/config.toml" > "$hx_dir/config.toml.tmp"
    mv -- "$hx_dir/config.toml.tmp" "$hx_dir/config.toml"
  fi
  if [[ $action == uninstall ]]; then
    rm -f -- "$hx_dir/themes/regalia.toml" "$hx_dir/themes/regalia_paper.toml"
    [[ ! -f $hx_dir/config.toml || -s $hx_dir/config.toml ]] || rm -f -- "$hx_dir/config.toml"   # the empty one we started
  fi
fi
# btop: put the two settings back, from the backup if there is one, and keep anything else changed since.
btop_dir=${XDG_CONFIG_HOME:-$HOME/.config}/btop
btop_conf=$btop_dir/btop.conf
btop_set() { # btop_set THEME ROUNDED
  awk -v t="color_theme = $1" -v r="rounded_corners = $2" '/^color_theme[ =]/{print t; a=1; next} /^rounded_corners[ =]/{print r; b=1; next} {print}
    END{if(!a) print t; if(!b) print r}' "$btop_conf" > "$btop_conf.tmp"
  cat -- "$btop_conf.tmp" > "$btop_conf"; rm -f -- "$btop_conf.tmp"
}
btop_is_ours() { [[ -f $btop_conf ]] && grep -Eq '^color_theme *= *".*regalia' "$btop_conf"; }
btop_was() { # btop_was KEY DEFAULT
  local v
  v=$(sed -n "s/^$1 *= *//p" "$btop_conf.regalia-bak" 2>/dev/null | head -n 1 || true)
  if [[ -z $v || $v == *regalia* ]]; then v=$2; fi
  printf '%s' "$v"
}
if [[ $action == uninstall ]]; then
  if btop_is_ours; then
    if grep -Evq '^(color_theme|rounded_corners) *=' "$btop_conf"; then btop_set "$(btop_was color_theme '"Default"')" "$(btop_was rounded_corners True)"
    else rm -f -- "$btop_conf"; fi   # only our two lines were in it
  fi
  rm -f -- "$btop_dir/themes/regalia.theme" "$btop_conf.regalia-bak"
fi
if [[ $with_tools == 1 ]]; then
  if [[ -n $bat_bin ]]; then
    bat_dir=$("$bat_bin" --config-dir)
    mkdir -p -- "$bat_dir/themes" "$(dirname -- "$bat_cfg")"
    cp -- "$tools_dir/bat/"*.tmTheme "$bat_dir/themes/"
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
    mkdir -p -- "$btop_dir/themes"
    cp -- "$tools_dir/btop/regalia.theme" "$btop_dir/themes/"
    if [[ -f $btop_conf ]]; then
      if ! btop_is_ours && [[ ! -f $btop_conf.regalia-bak ]]; then cp -- "$btop_conf" "$btop_conf.regalia-bak"; fi
      btop_set '"regalia"' False
    else
      printf 'color_theme = "regalia"\nrounded_corners = False\n' > "$btop_conf"
    fi
    echo 'btop: Regalia theme, square corners'
  fi
  if [[ -n $hx_bin ]]; then
    mkdir -p -- "$hx_dir/themes"
    cp -- "$tools_dir/helix/regalia.toml" "$tools_dir/helix/regalia_paper.toml" "$hx_dir/themes/"
    touch -- "$hx_dir/config.toml"
    [[ ! -s $hx_dir/config.toml || -f $hx_dir/config.toml.regalia-bak ]] || cp -- "$hx_dir/config.toml" "$hx_dir/config.toml.regalia-bak"
    if helix_config_add "$hx_dir/config.toml" > "$hx_dir/config.toml.tmp" 2> "$hx_dir/config.toml.note"; then
      mv -- "$hx_dir/config.toml.tmp" "$hx_dir/config.toml"
    else
      rm -f -- "$hx_dir/config.toml.tmp"
    fi
    if [[ -s $hx_dir/config.toml.note ]]; then
      echo 'Helix: themes installed. Your config.toml already picks a theme; set theme = "regalia" (or regalia_paper) to switch.'
    else
      printf 'Helix: Regalia theme selected in %s (:theme regalia_paper for the light one)\n' "$hx_dir/config.toml"
    fi
    rm -f -- "$hx_dir/config.toml.note"
  fi
fi

if [[ $action != uninstall ]]; then
  echo 'Open a new Bash or Zsh terminal tab to see Fastfetch.'
else
  echo "Removed the Regalia entries, font and tool themes. If the installer set delta as git's pager, that stays (git config --global --unset core.pager)."
fi
