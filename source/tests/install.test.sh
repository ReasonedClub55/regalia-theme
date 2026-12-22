#!/usr/bin/env bash
# linux/install.sh and windows/install.ps1: which parts each option runs. The parts themselves are stand-ins here;
# they have their own tests. Run: bash source/tests/install.test.sh
set -u
root=$(cd -- "$(dirname -- "$0")/../.." && pwd -P)
T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
pass=0; fail=0
is() { if [[ $2 == "$3" ]]; then pass=$((pass + 1)); else fail=$((fail + 1)); printf 'FAIL %s\n  got:  %s\n  want: %s\n' "$1" "$2" "$3"; fi; }

mkdir -p "$T/linux/setup" "$T/windows/setup" "$T/bin" "$T/home"
cp "$root/linux/install.sh" "$T/linux/"
for part in terminal desktop; do
  printf '#!/bin/sh\necho "%s: $*" >> "$LOG"\n[ "${BREAK:-}" != %s ]\n' $part $part > "$T/linux/setup/$part.sh"
done
# only these commands exist: no tmux, zsh, starship or Xfce until a test adds them
for c in bash sh id grep sed dirname; do ln -s "$(command -v $c)" "$T/bin/$c"; done
printf '#!/bin/sh\necho "JetBrainsMono Nerd Font"\n' > "$T/bin/fc-list"; chmod +x "$T/bin/fc-list"
unset SUDO_USER XDG_CONFIG_HOME XDG_DATA_HOME XDG_STATE_HOME XDG_CACHE_HOME
export HOME="$T/home" LOG="$T/log"
run() { : > "$LOG"; PATH="$T/bin" bash "$T/linux/install.sh" "$@" > "$T/out" 2>&1 < /dev/null; rc=$?; got=$(tr '\n' '|' < "$LOG"); }

run --yes;             is "no Xfce: only the terminal" "$rc $got" "0 terminal: --shell --tools|"
is "no Xfce: says so" "$(grep -c 'No Xfce desktop is running' "$T/out")" 1
for c in tmux zsh starship xfconf-query; do printf '#!/bin/sh\n' > "$T/bin/$c"; chmod +x "$T/bin/$c"; done
run;                   is "Xfce, tmux, zsh and Starship: all of it" "$rc $got" "0 terminal: --shell --tools --tmux --starship|desktop: |"
run --terminal;        is "--terminal" "$got" "terminal: --shell --tools --tmux --starship|"
run --desktop --yes;   is "--desktop --yes" "$got" "desktop: --yes|"
run --login-screen;    is "--login-screen: the usual parts, plus the login screen" "$got" "terminal: --shell --tools --tmux --starship|desktop: --login-screen|"
run --check;           is "--check only checks" "$got" "desktop: --check|"
run --nope;            is "an unknown option stops it" "$rc $got" "2 "
SUDO_USER=someone run; is "refuses sudo" "$rc $got" "1 "
run --help;            is "--help shows the options" "$rc $(grep -c -- '--uninstall' "$T/out")" "0 1"
BREAK=terminal run;    is "a failing part does not stop the other, and is reported" "$rc $got" "1 terminal: --shell --tools --tmux --starship|desktop: |"
run --uninstall;       is "--uninstall: no desktop part to undo" "$got" "terminal: --uninstall|"
mkdir -p "$HOME/.local/state/regalia-theme"; touch "$HOME/.local/state/regalia-theme/desktop-restore.sh"
run --uninstall --yes; is "--uninstall: both parts" "$got" "terminal: --uninstall|desktop: --yes --uninstall|"
printf '#!/bin/sh\n' > "$T/bin/fc-list"
if ! grep -qi microsoft /proc/version; then
  run --terminal --yes; is "no Nerd Font: gets it with --yes" "$got" "terminal: --shell --tools --tmux --starship --font|"
  if ! (: < /dev/tty) 2>/dev/null; then
    run --terminal;     is "no Nerd Font: never downloads without an answer" "$got" "terminal: --shell --tools --tmux --starship|"
  fi
fi

pwsh=${PWSH:-pwsh}
if ! command -v "$pwsh" >/dev/null; then
  echo "skip: $pwsh not found, windows/install.ps1 not checked"
else
  is "install.ps1: ASCII only (PowerShell 5.1 reads BOM-less files as ANSI)" "$(LC_ALL=C grep -c -P '[^\x09\x0d\x20-\x7e]' "$root/windows/install.ps1")" 0
  "$pwsh" -NoProfile -NonInteractive -File "$root/windows/install.ps1" > "$T/out" 2>&1
  is "install.ps1 on Linux: points at the Linux installer" "$? $(grep -c 'bash linux/install.sh' "$T/out")" "1 1"
  # the same script, told it is on Windows, next to stand-in parts that print what they were given
  sed 's/^\$OnWindows = .*/$OnWindows = $true/; /Unblock-File/d' "$root/windows/install.ps1" > "$T/windows/install.ps1"
  for part in terminal desktop; do
    grep -A 12 '^\[CmdletBinding' "$root/windows/setup/$part.ps1" | sed '/^)/q' > "$T/windows/setup/$part.ps1"
    printf '"%s: " + ((@($PSBoundParameters.GetEnumerator() | Where-Object { $_.Value } | ForEach-Object { $_.Key }) | Sort-Object) -join " ")\nif ($env:BREAK -eq "%s") { throw "broken" }\n' $part $part >> "$T/windows/setup/$part.ps1"
  done
  cat > "$T/all.ps1" <<'PS'
$i = "$PSScriptRoot/windows/install.ps1"
function Show($name, $out) { "$name = " + ($out -join '|') }
Show 'none' (& $i)
Show 'terminal' (& $i -Terminal -Yes)
Show 'desktop' (& $i -Desktop)
Show 'wallpaper' (& $i -Wallpaper)
Show 'uninstall' (& $i -Uninstall -Wallpaper)
Show 'uninstall one' (& $i -Uninstall -Desktop)
$env:BREAK = 'terminal'
Show 'broken' (& $i 6>&1)
"exit $LASTEXITCODE"
PS
  "$pwsh" -NoProfile -NonInteractive -File "$T/all.ps1" > "$T/out" 2>&1
  is "install.ps1: what each option runs" "$(cat "$T/out")" "none = terminal: PatchWindowsTerminal WindowsTerminalHud|desktop: 
terminal = terminal: PatchWindowsTerminal WindowsTerminalHud Yes
desktop = desktop: 
wallpaper = terminal: PatchWindowsTerminal WindowsTerminalHud|desktop: Wallpaper
uninstall = terminal: Uninstall|desktop: Uninstall
uninstall one = desktop: Uninstall
broken = terminal: PatchWindowsTerminal WindowsTerminalHud|desktop: ||Did not finish - terminal: broken
exit 1"
fi

echo "$pass passed, $fail failed"
[[ $fail == 0 ]]
