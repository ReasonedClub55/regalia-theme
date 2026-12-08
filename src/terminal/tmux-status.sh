#!/bin/sh
{{banner}}
# Regalia status bar for tmux: prints the right side of the bottom bar,
# anchored in the bottom-right corner and growing left:
#
#   ◢ VPN 10.10.14.7 ◢ 192.168.1.20 ◢ HOSTNAME
#
# Called by regalia.conf as #(sh regalia-status.sh). tmux caches the output for
# status-interval seconds, so this runs every few seconds, not every redraw.
# POSIX sh: Linux (ip, or /proc + ifconfig, or hostname -I), WSL, macOS (route + ifconfig).
#
#   regalia-status.sh            tmux-styled output (Nerd Font slants + icons)
#   regalia-status.sh --plain    no Nerd Font glyphs
#   regalia-status.sh --raw      "online|vpn_iface|vpn_ip|lan_iface|lan_ip|host", for scripts/debugging

mode=tmux
case "${1:-}" in --plain) mode=plain ;; --raw) mode=raw ;; esac
PATH="$PATH:/sbin:/usr/sbin"
proc_route=${REGALIA_PROC_ROUTE:-/proc/net/route}   # overridable for tests

# ── 1. "iface ip" pairs, and the interface holding the default route ─────────
pairs=''
default_if=''
if command -v ip >/dev/null 2>&1; then
  pairs=$(ip -4 -o addr show 2>/dev/null | awk '{ split($4, a, "/"); print $2, a[1] }')
  default_if=$(ip -4 route show default 2>/dev/null | awk '{ for (i = 1; i < NF; i++) if ($i == "dev") { print $(i + 1); exit } }')
fi
if [ -z "$pairs" ] && command -v ifconfig >/dev/null 2>&1; then
  # BSD/macOS ("inet 1.2.3.4") and net-tools ("inet addr:1.2.3.4") styles
  pairs=$(ifconfig 2>/dev/null | awk '
    /^[^ \t]/ { iface = $1; sub(/:$/, "", iface) }
    /^[ \t]+inet / { ip = $2; sub(/^addr:/, "", ip); print iface, ip }')
fi
if [ -z "$default_if" ]; then
  if [ -r "$proc_route" ]; then
    default_if=$(awk 'NR > 1 && $2 == "00000000" { print $1; exit }' "$proc_route")
  elif command -v route >/dev/null 2>&1; then
    default_if=$(route -n get default 2>/dev/null | awk '/interface:/ { print $2; exit }')
  fi
fi
if [ -z "$pairs" ] && command -v hostname >/dev/null 2>&1; then
  # last resort: addresses only, credited to the default interface
  pairs=$(hostname -I 2>/dev/null | awk -v d="${default_if:-lan}" '{ for (i = 1; i <= NF; i++) if ($i ~ /^[0-9.]+$/) print d, $i }')
fi

# ── 2. classify: VPN tunnel, real LAN, or virtual noise ────────────────────
result=$(printf '%s\n' "$pairs" | awk -v def="$default_if" '
  function lower(s) { return tolower(s) }
  function is_vpn(n) {
    n = lower(n)
    return n ~ /^(tun|tap|wg|ppp|utun|ipsec|gpd|cscotun|zt|nordlynx|proton)/ ||
           n ~ /(tailscale|wireguard|openvpn|wintun|vpn|globalprotect|fortinet|cisco|anyconnect|zerotier|mullvad)/
  }
  function is_virtual(n) {
    n = lower(n)
    return n ~ /^(lo|docker|br-|veth|virbr|vmnet|vboxnet|cni|flannel|kube|lxc|lxd|podman|ifb|dummy|bridge|awdl|llw|anpi|ap[0-9])/
  }
  function usable(ip) { return ip ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && ip !~ /^127\./ && ip !~ /^169\.254\./ && ip != "0.0.0.0" }
  NF >= 2 {
    iface = $1; sub(/@.*/, "", iface); ip = $2
    if (!usable(ip)) next
    if (is_vpn(iface)) { if (vpn_ip == "") { vpn_if = iface; vpn_ip = ip } }
    else if (!is_virtual(iface)) {
      if (iface == def && lan_ip == "") { lan_if = iface; lan_ip = ip }
      else if (fb_ip == "") { fb_if = iface; fb_ip = ip }
    }
  }
  END {
    if (lan_ip == "") { lan_if = fb_if; lan_ip = fb_ip }
    online = (lan_ip != "" || vpn_ip != "") ? 1 : 0
    printf "%s|%s|%s|%s|%s", online, vpn_if, vpn_ip, lan_if, lan_ip
  }')

host=$(hostname -s 2>/dev/null || uname -n)
host=${host%%.*}
[ -n "$host" ] || host='?'

if [ "$mode" = raw ]; then
  printf '%s|%s\n' "$result" "$host"
  exit 0
fi

IFS='|' read -r online vpn_if vpn_ip lan_if lan_ip <<EOF
$result
EOF

# ── 3. draw: blocks left to right, the hostname slab sits in the corner ─────
if [ "$mode" = plain ]; then
  SLANT=' '; I_VPN=''; I_UP=''; I_DOWN=''; I_HOST=''
else
  SLANT=$(printf '\356\202\272')        # U+E0BA ◢
  I_VPN=$(printf '\357\200\243 ')       # U+F023 lock
  I_UP=$(printf '\357\202\254 ')        # U+F0AC globe
  I_DOWN=$(printf '\357\200\215 ')      # U+F00D times
  I_HOST=$(printf '\357\204\210 ')      # U+F108 desktop
fi

prev='{{void}}'
out=''
block() { # bg fg attr text
  if [ "$mode" = plain ]; then
    out="$out#[bg=$prev] "
  else
    out="$out#[bg=$prev,fg=$1,nobold]$SLANT"
  fi
  out="$out#[bg=$1,fg=$2,$3] $4 "
  prev=$1
}

if [ -n "$vpn_ip" ]; then
  block '{{near}}' '{{cyan}}' bold "${I_VPN}VPN $vpn_ip"
elif [ "$online" = 1 ]; then
  block '{{near}}' '{{green}}' nobold "${I_UP}${lan_if:-online}"
else
  block '{{near}}' '{{red}}' bold "${I_DOWN}OFFLINE"
fi
[ -n "$lan_ip" ] && block '{{panel}}' '{{white}}' nobold "$lan_ip"
block '{{violet}}' '{{black}}' bold "${I_HOST}${host}"

printf '%s#[default]\n' "$out"
