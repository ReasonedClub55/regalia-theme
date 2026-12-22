#!/usr/bin/env bash
# linux/setup/terminal.sh --tools and Helix: themes copied, config.toml edited only where it should be, and
# --uninstall putting each config back byte for byte. Needs Bash and Python 3.11+ (tomllib checks the TOML).
set -euo pipefail
root=$(cd -- "$(dirname -- "$0")/../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp/home" TERM=xterm XDG_CONFIG_HOME="$tmp/home/.config"
unset ZDOTDIR SUDO_USER BASH_ENV XDG_DATA_HOME XDG_STATE_HOME XDG_CACHE_HOME GIT_CONFIG_GLOBAL STARSHIP_CONFIG TMUX
mkdir -p "$HOME" "$tmp/bin"
export PATH="$tmp/bin:/usr/bin:/bin"
printf '#!/bin/sh\n' > "$tmp/bin/fastfetch"
printf '#!/bin/sh\n' > "$tmp/bin/helix"   # Arch's name for hx
chmod +x "$tmp/bin/fastfetch" "$tmp/bin/helix"
(cd "$root" && cp -R apps linux "$tmp/")
cd "$tmp"
cfg=$XDG_CONFIG_HOME/helix/config.toml
pass=0 fail=0
ok() { if eval "$2"; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "FAIL $1"; fi; }
toml() { python3 -I -c 'import sys, tomllib, json; print(json.dumps(tomllib.load(open(sys.argv[1], "rb"))))' "$cfg"; }
get() { toml | python3 -I -c 'import sys, json; d = json.load(sys.stdin); ks = sys.argv[1].split("."); [d := d.get(k, {}) if isinstance(d, dict) else {} for k in ks]; print(json.dumps(d))' "$1"; }
install() { bash linux/setup/terminal.sh --tools > "$tmp/out" 2>&1; }

# 1. no config.toml yet: Regalia picks the theme and turns on true color and mode colors
install; install
ok "themes copied" '[[ -f $XDG_CONFIG_HOME/helix/themes/regalia.toml && -f $XDG_CONFIG_HOME/helix/themes/regalia_paper.toml ]]'
ok "themes are the generated ones" 'cmp -s apps/cli-tools/helix/regalia.toml "$XDG_CONFIG_HOME/helix/themes/regalia.toml"'
ok "new config: theme regalia" '[[ $(get theme) == "\"regalia\"" ]]'
ok "new config: true-color and color-modes on" '[[ $(get editor.true-color) == true && $(get editor.color-modes) == true ]]'
ok "new config: twice, still one of each" '[[ $(grep -c " # regalia-helix$" "$cfg") == 4 ]]'
ok "says what it did" 'grep -q "Helix: Regalia theme selected" "$tmp/out"'
bash linux/setup/terminal.sh --uninstall > /dev/null
ok "uninstall: the config it made is gone, themes too" '[[ ! -e $cfg && ! -e $XDG_CONFIG_HOME/helix/themes/regalia.toml ]]'

# 2..6: your own config.toml, and what Regalia may and may not touch
check() { # name, contents, expected theme (JSON), expected true-color, expected color-modes
  local name=$1 want_theme=$3 want_tc=$4 want_cm=$5
  mkdir -p "$(dirname -- "$cfg")"; printf '%s' "$2" > "$cfg"; cp "$cfg" "$tmp/before"
  install; install
  ok "$name: valid TOML" 'toml > /dev/null'
  ok "$name: theme" '[[ $(get theme) == "$want_theme" ]]'
  ok "$name: true-color" '[[ $(get editor.true-color) == "$want_tc" ]]'
  ok "$name: color-modes" '[[ $(get editor.color-modes) == "$want_cm" ]]'
  ok "$name: backup is your file" 'cmp -s "$tmp/before" "$cfg.regalia-bak"'
  bash linux/setup/terminal.sh --uninstall > /dev/null
  ok "$name: uninstall puts it back byte for byte" 'cmp -s "$tmp/before" "$cfg"'
  rm -f "$cfg.regalia-bak"
}
check "your theme kept" $'theme = "onedark"\n\n[editor]\nline-number = "relative"\n\n[keys.normal]\nC-s = ":w"\n' '"onedark"' true true
ok "your theme kept: says how to switch" 'grep -q "already picks a theme" "$tmp/out"'
check "your true-color = false kept" $'[editor]\ntrue-color = false\n\n[editor.cursor-shape]\ninsert = "bar"\n' '"regalia"' false true
check "only a sub-table" $'[editor.cursor-shape]\ninsert = "bar"\n' '"regalia"' true true
check "dotted editor keys left alone" $'editor.line-number = "relative"\n' '"regalia"' '{}' '{}'
check "a [theme] table counts as a theme" $'[theme]\ndark = "onedark"\nlight = "onelight"\n' '{"dark": "onedark", "light": "onelight"}' true true
ok "a [theme] table: no top-level theme added" '! grep -q "^theme = " "$cfg"'

echo "$pass passed, $fail failed"
[[ $fail == 0 ]]
