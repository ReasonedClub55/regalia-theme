{{banner}}
# Regalia shell theme for Bash + Zsh (Linux, macOS, WSL, Git Bash).
# Source it from ~/.bashrc or ~/.zshrc (bash linux/setup/terminal.sh --shell does this for you):
#
#   source "/path/to/regalia-theme/apps/terminal/shell/regalia.sh"
#
# Knobs (set BEFORE sourcing):
#   REGALIA_PLAIN=1        ASCII prompt, no Nerd Font needed
#   REGALIA_FETCH_LOGO=blocks  fastfetch shows the block-art skull instead of the braille one
#   REGALIA_NO_PROMPT=1    leave your prompt alone, only apply colors
#   REGALIA_NO_LS=1        don't touch LS_COLORS / LSCOLORS
#   REGALIA_TITLE=0        Windows Terminal (WSL): don't put the status in the tab title

# ── locate this checkout (works in bash and zsh) ────────────────────────────
if [ -n "${ZSH_VERSION:-}" ]; then
  _rg_src="${(%):-%x}"
else
  _rg_src="${BASH_SOURCE[0]}"
fi
REGALIA_TERMINAL="$(cd "$(dirname "$_rg_src")/.." && pwd)"
export REGALIA_TERMINAL
unset _rg_src

# ── 1. prompt: Starship, or a built-in fallback with the same look ─────────
# Starship's official install script puts it in ~/.local/bin, which some distros leave off PATH.
if ! command -v starship >/dev/null 2>&1 && [ -x "$HOME/.local/bin/starship" ]; then
  PATH="$HOME/.local/bin:$PATH"
fi
if [ "${REGALIA_PLAIN:-0}" = "1" ]; then
  export STARSHIP_CONFIG="$REGALIA_TERMINAL/starship-plain.toml"
else
  export STARSHIP_CONFIG="$REGALIA_TERMINAL/starship.toml"
fi

if [ "${REGALIA_NO_PROMPT:-0}" != "1" ]; then
  if command -v starship >/dev/null 2>&1; then
    if [ -n "${ZSH_VERSION:-}" ]; then
      eval "$(starship init zsh)"
    else
      eval "$(starship init bash)"
    fi
  elif [ -n "${ZSH_VERSION:-}" ]; then
    # zsh fallback: /// [ user ][ path ]  then  ❯ (red on error)
    setopt PROMPT_SUBST
    PROMPT=$'\n%B%F{{{cyan}}}/// %f%b%K{{{violet}}}%F{{{void}}}%B %n %b%f%k%K{{{panel}}}%F{{{white}}}%B %3~ %b%f%k\n%(?.%F{{{violet}}}.%F{{{red}}})%B❯%b%f '
    RPROMPT=''
  else
    # bash fallback
    _rg_prompt() {
      local s=$?
      local e=$'\e'
      local char_color="${e}[1;38;2;{{violet.rgb}}m"
      [ "$s" -ne 0 ] && char_color="${e}[1;38;2;{{red.rgb}}m"
      PS1="\n\[${e}[1;38;2;{{cyan.rgb}}m\]/// \[${e}[0m\]\[${e}[1;48;2;{{violet.rgb}};38;2;{{void.rgb}}m\] \u \[${e}[0m\]\[${e}[1;48;2;{{panel.rgb}};38;2;{{white.rgb}}m\] \w \[${e}[0m\]\n\[${char_color}\]"$'❯'"\[${e}[0m\] "
    }
    case "${PROMPT_COMMAND:-}" in
      *_rg_prompt*) ;;
      *) PROMPT_COMMAND="_rg_prompt${PROMPT_COMMAND:+;$PROMPT_COMMAND}" ;;
    esac
  fi
fi

# ── 2. ls colors ────────────────────────────────────────────────────────────
# GNU ls / eza / fd / zsh completion read LS_COLORS (24-bit). BSD ls (macOS) reads LSCOLORS (ANSI 16).
if [ "${REGALIA_NO_LS:-0}" != "1" ]; then
  _rg_violet='38;2;{{violet.rgb}}'; _rg_cyan='38;2;{{cyan.rgb}}'; _rg_green='38;2;{{green.rgb}}'
  _rg_yellow='38;2;{{yellow.rgb}}'; _rg_orange='38;2;{{orange.rgb}}'; _rg_red='38;2;{{red.rgb}}'
  _rg_blue='38;2;{{cerulean.rgb}}'; _rg_bright='38;2;{{violet-bright.rgb}}'; _rg_faint='38;2;{{faint.rgb}}'
  _rg_dim='38;2;{{dim.rgb}}'
  LS_COLORS="rs=0:no=0:fi=0:di=1;${_rg_violet}:ln=${_rg_cyan}:or=${_rg_red}:mi=${_rg_red}"
  LS_COLORS="${LS_COLORS}:ex=1;${_rg_green}:so=${_rg_bright}:pi=${_rg_yellow}:bd=${_rg_orange}:cd=${_rg_orange}"
  LS_COLORS="${LS_COLORS}:su=48;2;{{red.rgb}};38;2;0;0;0:sg=48;2;{{yellow.rgb}};38;2;0;0;0"
  LS_COLORS="${LS_COLORS}:tw=48;2;{{violet.rgb}};38;2;0;0;0:ow=1;${_rg_violet};48;2;{{panel.rgb}}:st=48;2;{{cyan.rgb}};38;2;0;0;0"
  for _rg_ext in zip tar gz tgz xz bz2 7z rar zst deb rpm iso dmg msi cab; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=${_rg_orange}"; done
  for _rg_ext in png jpg jpeg gif webp svg ico bmp tiff mp4 mkv mov webm mp3 flac wav ogg; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=${_rg_blue}"; done
  for _rg_ext in md txt rst org pdf docx xlsx pptx csv; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=${_rg_bright}"; done
  for _rg_ext in json yaml yml toml ini conf cfg xml env lock; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=${_rg_yellow}"; done
  for _rg_ext in bak tmp swp log old orig cache; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=${_rg_faint}"; done
  for _rg_ext in pem key crt cer p12 pfx kdbx gpg asc; do LS_COLORS="${LS_COLORS}:*.${_rg_ext}=1;${_rg_red}"; done
  export LS_COLORS
  unset _rg_ext _rg_violet _rg_cyan _rg_green _rg_yellow _rg_orange _rg_red _rg_blue _rg_bright _rg_faint _rg_dim

  # macOS / BSD ls: dir=bold magenta, link=cyan, exec=bold green, archives can't be colored here
  export CLICOLOR=1
  export LSCOLORS="FxgxfxdxCxbxbxabadafFa"

  # Use color by default where it's opt-in
  if ls --color=auto / >/dev/null 2>&1; then alias ls='ls --color=auto'; fi
  alias grep='grep --color=auto'
fi

# ── 3. grep, man pages, fzf ─────────────────────────────────────────────────
export GREP_COLORS="ms=1;38;2;{{violet.rgb}}:mc=1;38;2;{{violet.rgb}}:fn=38;2;{{cyan.rgb}}:ln=38;2;{{dim.rgb}}:bn=38;2;{{dim.rgb}}:se=38;2;{{faint.rgb}}"

# man pages through less: bold -> violet, underline -> cyan, standout -> black on violet
export LESS_TERMCAP_md=$'\e[1;38;2;{{violet.rgb}}m'
export LESS_TERMCAP_me=$'\e[0m'
export LESS_TERMCAP_us=$'\e[38;2;{{cyan.rgb}}m'
export LESS_TERMCAP_ue=$'\e[0m'
export LESS_TERMCAP_so=$'\e[1;48;2;{{violet.rgb}};38;2;0;0;0m'
export LESS_TERMCAP_se=$'\e[0m'
export GROFF_NO_SGR=1

# fzf: sharp border, violet pointer, "/// " prompt. Prepended once; your own options still win.
_rg_fzf="--color=fg:{{muted}},bg:-1,hl:{{violet}},fg+:{{white}},bg+:{{panel}},hl+:{{violet-bright}},info:{{dim}},prompt:{{violet}},pointer:{{violet}},marker:{{green}},spinner:{{cyan}},header:{{cerulean}},border:{{steel}},gutter:-1,query:{{white}} --border=sharp --prompt='/// ' --pointer='▌' --marker='+'"
case "${FZF_DEFAULT_OPTS:-}" in
  *"bg+:{{panel}}"*) ;;
  *) export FZF_DEFAULT_OPTS="${_rg_fzf}${FZF_DEFAULT_OPTS:+ $FZF_DEFAULT_OPTS}" ;;
esac
unset _rg_fzf

# ── 4. zsh only: syntax highlighting, autosuggestions, completion colors ───
# Shell syntax mapping (same as PowerShell): command=cyan, keyword=red,
# option=violet-bright, string=cerulean, variable/number=orange, comment=faint.
if [ -n "${ZSH_VERSION:-}" ]; then
  typeset -gA ZSH_HIGHLIGHT_STYLES
  ZSH_HIGHLIGHT_STYLES[default]='fg={{normal}}'
  ZSH_HIGHLIGHT_STYLES[unknown-token]='fg={{red}},bold'
  ZSH_HIGHLIGHT_STYLES[reserved-word]='fg={{red}}'
  ZSH_HIGHLIGHT_STYLES[command]='fg={{cyan}}'
  ZSH_HIGHLIGHT_STYLES[builtin]='fg={{cyan}}'
  ZSH_HIGHLIGHT_STYLES[alias]='fg={{cyan}}'
  ZSH_HIGHLIGHT_STYLES[function]='fg={{cyan}}'
  ZSH_HIGHLIGHT_STYLES[precommand]='fg={{cyan}},underline'
  ZSH_HIGHLIGHT_STYLES[commandseparator]='fg={{violet}}'
  ZSH_HIGHLIGHT_STYLES[path]='fg={{muted}},underline'
  ZSH_HIGHLIGHT_STYLES[globbing]='fg={{violet-bright}}'
  ZSH_HIGHLIGHT_STYLES[single-hyphen-option]='fg={{violet-bright}}'
  ZSH_HIGHLIGHT_STYLES[double-hyphen-option]='fg={{violet-bright}}'
  ZSH_HIGHLIGHT_STYLES[single-quoted-argument]='fg={{cerulean}}'
  ZSH_HIGHLIGHT_STYLES[double-quoted-argument]='fg={{cerulean}}'
  ZSH_HIGHLIGHT_STYLES[dollar-quoted-argument]='fg={{cerulean}}'
  ZSH_HIGHLIGHT_STYLES[back-quoted-argument]='fg={{violet}}'
  ZSH_HIGHLIGHT_STYLES[dollar-double-quoted-argument]='fg={{orange}}'
  ZSH_HIGHLIGHT_STYLES[assign]='fg={{orange}}'
  ZSH_HIGHLIGHT_STYLES[redirection]='fg={{violet}}'
  ZSH_HIGHLIGHT_STYLES[comment]='fg={{faint}},italic'
  ZSH_HIGHLIGHT_STYLES[arg0]='fg={{cyan}}'
  ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE='fg={{faint}}'
  zstyle ':completion:*' list-colors "${(s.:.)LS_COLORS}"
  zstyle ':completion:*:descriptions' format $'%F{{{cyan}}}/// %d%f'
fi

# ── 5. fastfetch: Regalia layout, unless you keep a fastfetch config of your own ──
# This only changes what typing `fastfetch` shows. The snapshot when a terminal opens comes from
# start-fastfetch.sh (bash linux/setup/terminal.sh), so it is never shown twice.
if command -v fastfetch >/dev/null 2>&1; then
  _rg_ff_dir="${XDG_CONFIG_HOME:-$HOME/.config}/fastfetch"
  if [ ! -f "$_rg_ff_dir/config.jsonc" ] && [ ! -f "$_rg_ff_dir/config.json" ]; then
    unalias fastfetch 2>/dev/null
    fastfetch() {
      # the skull logo needs ~110 columns beside the info: in a narrower window it goes on top
      _rg_ff_cols=${COLUMNS:-$(tput cols 2>/dev/null)}
      if [ "${_rg_ff_cols:-200}" -lt 110 ] 2>/dev/null; then set -- --logo-position top "$@"; fi
      unset _rg_ff_cols
      if [ "${REGALIA_PLAIN:-0}" = "1" ]; then
        command fastfetch -c "$REGALIA_TERMINAL/fastfetch/regalia-plain.jsonc" "$@"
      elif [ "${REGALIA_FETCH_LOGO:-}" = "blocks" ]; then
        command fastfetch -c "$REGALIA_TERMINAL/fastfetch/regalia-blocks.jsonc" "$@"
      else
        command fastfetch -c "$REGALIA_TERMINAL/fastfetch/regalia.jsonc" "$@"
      fi
    }
  fi
  unset _rg_ff_dir
fi

# ── 6. CLI tools: colors only, and only where you haven't set your own ─────────
# true color for bat/delta/fzf in terminals that support it but don't say so
if [ -z "${COLORTERM:-}" ]; then
  case "${TERM_PROGRAM:-}" in vscode|iTerm.app|ghostty) export COLORTERM=truecolor ;; esac
  [ -n "${WT_SESSION:-}${KITTY_WINDOW_ID:-}${ALACRITTY_WINDOW_ID:-}" ] && export COLORTERM=truecolor
fi
[ -z "${RIPGREP_CONFIG_PATH:-}" ] && export RIPGREP_CONFIG_PATH="${REGALIA_TERMINAL%/*}/cli-tools/ripgrep/regalia.ripgreprc"
[ -z "${JQ_COLORS:-}" ] && export JQ_COLORS='{{jq_colors}}'
# lazygit: Regalia first, your own config.yml after it (so yours wins)
if [ -z "${LG_CONFIG_FILE:-}" ] && command -v lazygit >/dev/null 2>&1; then
  _rg_lg="${REGALIA_TERMINAL%/*}/cli-tools/lazygit/regalia.yml"
  for _rg_own in "${XDG_CONFIG_HOME:-$HOME/.config}/lazygit/config.yml" "$HOME/Library/Application Support/lazygit/config.yml"; do
    if [ -f "$_rg_own" ]; then _rg_lg="$_rg_lg,$_rg_own"; break; fi
  done
  export LG_CONFIG_FILE="$_rg_lg"
  unset _rg_lg _rg_own
fi

# ── 7. Windows Terminal tab title (WSL): folder // host LAN-IP // VPN ────────
# Windows Terminal has no status bar, so the HUD status goes in the tab title, refreshed at each
# prompt (network looked up at most every 10 s, by the tmux status script). REGALIA_TITLE=0 turns it off.
if [ -n "${WT_SESSION:-}" ] && [ "${REGALIA_TITLE:-1}" != "0" ]; then
  _rg_title_at=0
  _rg_title_net=""
  _rg_title() {
    _rg_now=${EPOCHSECONDS:-$(date +%s)}
    if [ $((_rg_now - _rg_title_at)) -ge 10 ]; then
      _rg_title_net=$(sh "$REGALIA_TERMINAL/tmux/regalia-status.sh" --raw 2>/dev/null |
        awk -F'|' '{ printf "%s %s // VPN %s", $6, ($5 != "" ? $5 : "offline"), ($3 != "" ? $3 : "off") }')
      _rg_title_at=$_rg_now
    fi
    case "$PWD" in "$HOME") _rg_leaf="~" ;; /) _rg_leaf="/" ;; *) _rg_leaf=${PWD##*/} ;; esac
    # a folder name can hold escape codes (an unpacked archive, a hostile share): never pass them to the terminal
    _rg_leaf=${_rg_leaf//[[:cntrl:]]/}
    printf '\033]0;%s // %s\007' "$_rg_leaf" "$_rg_title_net"
  }
  if [ -n "${ZSH_VERSION:-}" ]; then
    zmodload zsh/datetime 2>/dev/null
    autoload -Uz add-zsh-hook && add-zsh-hook precmd _rg_title
  else
    case "${PROMPT_COMMAND:-}" in
      *_rg_title*) ;;
      *) PROMPT_COMMAND="${PROMPT_COMMAND:+$PROMPT_COMMAND;}_rg_title" ;;
    esac
  fi
fi

# ── 8. Windows Terminal: an empty row under the prompt ───────────────────────
# So the prompt never sits on the HUD frame at the bottom of the window. Moves down three rows (a blank one
# and the prompt's two), which scrolls if there is no room, and back up. Not in tmux: it has its own last row.
if [ -n "${WT_SESSION:-}" ] && [ -z "${TMUX:-}" ]; then
  _rg_gap() { printf '\033D\033D\033D\033[3A'; }
  if [ -n "${ZSH_VERSION:-}" ]; then
    autoload -Uz add-zsh-hook && add-zsh-hook precmd _rg_gap
  else
    case "${PROMPT_COMMAND:-}" in
      *_rg_gap*) ;;
      *) PROMPT_COMMAND="${PROMPT_COMMAND:+$PROMPT_COMMAND;}_rg_gap" ;;
    esac
  fi
fi
