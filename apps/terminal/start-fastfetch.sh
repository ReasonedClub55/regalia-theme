#!/bin/sh
# Called from an interactive Bash or Zsh rc file.
[ -t 1 ] && command -v fastfetch >/dev/null 2>&1 || exit 0
config_dir=${XDG_CONFIG_HOME:-"$HOME/.config"}/fastfetch
for name in config.jsonc config.json; do
  if [ -f "$config_dir/$name" ]; then
    exec fastfetch -c "$config_dir/$name"
  fi
done

terminal_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd) || exit 1
# The VPN line in the Regalia layout finds tmux/regalia-status.sh through this.
export REGALIA_TERMINAL="$terminal_dir"
config=regalia.jsonc
[ "${REGALIA_FETCH_LOGO:-}" = blocks ] && config=regalia-blocks.jsonc
[ "${REGALIA_PLAIN:-0}" = 1 ] && config=regalia-plain.jsonc
width=$(tput cols 2>/dev/null) || width=0
if [ "$width" -gt 0 ] && [ "$width" -lt 110 ]; then
  set -- --logo-position top
else
  set --
fi
exec fastfetch -c "$terminal_dir/fastfetch/$config" "$@"
