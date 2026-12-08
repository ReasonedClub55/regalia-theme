#!/usr/bin/env bash
# Optional helper: installs Regalia's userChrome.css, userContent.css and ntp-background.png
# into a Firefox profile's chrome/ folder (with automatic backups and --uninstall support).
# Usage:
#   ./browser/firefox/install-chrome-css.sh [--profile /path/to/profile]
#   ./browser/firefox/install-chrome-css.sh --uninstall [--profile /path/to/profile]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$SCRIPT_DIR/chrome"
UNINSTALL=0
PROFILE_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --uninstall) UNINSTALL=1; shift ;;
    --profile) PROFILE_DIR="${2:-}"; shift 2 ;;
    -h|--help)
      echo "Usage: $0 [--profile /path/to/firefox/profile] [--uninstall]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

find_profile() {
  local roots=(
    "$HOME/.mozilla/firefox"
    "$HOME/snap/firefox/common/.mozilla/firefox"
    "$HOME/.var/app/org.mozilla.firefox/.mozilla/firefox"
    "$HOME/Library/Application Support/Firefox/Profiles"
  )
  local r p
  for r in "${roots[@]}"; do
    [[ -d "$r" ]] || continue
    for p in "$r"/*.default-release "$r"/*.default "$r"/*default-esr*; do
      if [[ -d "$p" ]]; then
        printf '%s\n' "$p"
        return 0
      fi
    done
  done
  return 1
}

if [[ -z "$PROFILE_DIR" ]]; then
  if ! PROFILE_DIR="$(find_profile)"; then
    echo "Could not auto-detect a Firefox profile. Pass --profile /path/to/profile." >&2
    exit 1
  fi
fi

if [[ ! -d "$PROFILE_DIR" ]]; then
  echo "Profile directory does not exist: $PROFILE_DIR" >&2
  exit 1
fi

CHROME_DIR="$PROFILE_DIR/chrome"
FILES=(userChrome.css userContent.css ntp-background.png)

if [[ "$UNINSTALL" -eq 1 ]]; then
  for f in "${FILES[@]}"; do
    if [[ -f "$CHROME_DIR/$f.regalia.bak" ]]; then
      mv "$CHROME_DIR/$f.regalia.bak" "$CHROME_DIR/$f"
      echo "Restored backup: $CHROME_DIR/$f"
    elif [[ -f "$CHROME_DIR/$f" ]]; then
      rm -f "$CHROME_DIR/$f"
      echo "Removed: $CHROME_DIR/$f"
    fi
  done
  echo "Regalia Firefox chrome CSS uninstalled. Restart Firefox to apply."
  exit 0
fi

mkdir -p "$CHROME_DIR"
for f in "${FILES[@]}"; do
  if [[ -f "$CHROME_DIR/$f" && ! -f "$CHROME_DIR/$f.regalia.bak" ]]; then
    cp "$CHROME_DIR/$f" "$CHROME_DIR/$f.regalia.bak"
    echo "Backed up existing: $CHROME_DIR/$f.regalia.bak"
  fi
  cp "$SRC_DIR/$f" "$CHROME_DIR/$f"
  echo "Installed: $CHROME_DIR/$f"
done

echo ""
echo "Done! Next steps in Firefox:"
echo "  1. Open about:config and set toolkit.legacyUserProfileCustomizations.stylesheets = true"
echo "  2. Restart Firefox."
