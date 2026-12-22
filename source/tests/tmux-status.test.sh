#!/bin/sh
# Tests for apps/terminal/tmux/regalia-status.sh with stubbed network tools.
# Run: sh source/tests/tmux-status.test.sh      (or: npm run test:sh)
set -u
cd "$(dirname "$0")/../.." || exit 1
SCRIPT="$PWD/apps/terminal/tmux/regalia-status.sh"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
pass=0; fail=0

# stub <name> <stdout>: a fake command that prints fixed output
stub() { printf '#!/bin/sh\ncat <<'"'"'__X__'"'"'\n%s\n__X__\n' "$2" > "$T/bin/$1"; chmod +x "$T/bin/$1"; }
# fresh: only these commands. The script also looks in /sbin and /usr/sbin, so the real network tools are covered by
# silent stand-ins: a test never reads (or prints) this machine's own addresses.
fresh() {
  rm -rf "$T/bin"; mkdir -p "$T/bin"
  for c in awk cat; do ln -s "$(command -v $c)" "$T/bin/$c"; done
  for c in ip ifconfig route; do printf '#!/bin/sh\nexit 1\n' > "$T/bin/$c"; chmod +x "$T/bin/$c"; done
  stub hostname 'host.example'
}
check() { # name expected [args]
  name=$1; want=$2; shift 2
  got=$(PATH="$T/bin" REGALIA_PROC_ROUTE="$T/route" /bin/sh "$SCRIPT" "$@")
  if [ "$got" = "$want" ]; then pass=$((pass + 1)); else fail=$((fail + 1)); printf 'FAIL %s\n   got:  %s\n   want: %s\n' "$name" "$got" "$want"; fi
}

# Linux, ip: Wi-Fi default route, OpenVPN tun0, docker bridge
fresh
cat > "$T/bin/ip" <<'X'
#!/bin/sh
case "$*" in
  *addr*) printf '%s\n' '1: lo    inet 127.0.0.1/8 scope host lo\' '3: wlan0    inet 192.0.2.20/24 brd 192.0.2.255 scope global wlan0\' '4: docker0    inet 203.0.113.1/16 scope global docker0\' '7: tun0    inet 198.51.100.7/23 scope global tun0\' ;;
  *route*) echo 'default via 192.0.2.1 dev wlan0 proto dhcp metric 600' ;;
esac
X
chmod +x "$T/bin/ip"
check 'linux ip + tun0' '1|tun0|198.51.100.7|wlan0|192.0.2.20|host' --raw

# WireGuard + container veth (veth has an @peer suffix in ip -o output)
cat > "$T/bin/ip" <<'X'
#!/bin/sh
case "$*" in
  *addr*) printf '%s\n' '2: veth1a2b@if5    inet 203.0.113.1/16 scope global veth1a2b' '3: enp3s0    inet 192.0.2.50/24 scope global enp3s0' '9: wg0    inet 198.51.100.2/32 scope global wg0' ;;
  *route*) echo 'default via 192.0.2.1 dev enp3s0' ;;
esac
X
check 'linux wg0' '1|wg0|198.51.100.2|enp3s0|192.0.2.50|host' --raw

# macOS: no ip, BSD ifconfig + route get; utun without IPv4 is not a VPN
fresh
stub ifconfig 'lo0: flags=8049<UP,LOOPBACK,RUNNING,MULTICAST> mtu 16384
	inet 127.0.0.1 netmask 0xff000000
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet6 fe80::1c2b%en0 prefixlen 64 secured scopeid 0x6
	inet 192.0.2.14 netmask 0xffffff00 broadcast 192.0.2.255
utun0: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 1380
	inet6 fe80::ab%utun0 prefixlen 64 scopeid 0xc
bridge100: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 203.0.113.1 netmask 0xffffff00 broadcast 203.0.113.255'
stub route '   route to: default
destination: default
    gateway: 192.0.2.1
  interface: en0'
check 'macos' '1|||en0|192.0.2.14|host' --raw

# Linux without ip: net-tools ifconfig + /proc/net/route
fresh
stub ifconfig 'eth0      Link encap:Ethernet  HWaddr 00:16:3e:00:00:01
          inet addr:192.0.2.3  Bcast:192.0.2.255  Mask:255.255.255.0

lo        Link encap:Local Loopback
          inet addr:127.0.0.1  Mask:255.0.0.0'
printf 'Iface\tDestination\tGateway\tFlags\nlo\t0000007F\t00000000\t0001\neth0\t00000000\t010200C0\t0003\n' > "$T/route"
check 'net-tools' '1|||eth0|192.0.2.3|host' --raw
rm -f "$T/route"

# offline: only loopback
fresh
stub ifconfig 'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536
        inet 127.0.0.1  netmask 255.0.0.0'
check 'offline raw' '0|||||host' --raw
check 'offline plain' '#[bg=#120c14] #[bg=#1b111f,fg=#fe1038,bold] OFFLINE #[bg=#1b111f] #[bg=#c800ff,fg=#000000,bold] host #[default]' --plain

# styled output: corner block is the violet hostname block, last thing before #[default]
fresh
stub ifconfig 'en0: flags=8863<UP> mtu 1500
	inet 192.0.2.14 netmask 0xffffff00'
out=$(PATH="$T/bin" REGALIA_PROC_ROUTE="$T/route" /bin/sh "$SCRIPT")
case "$out" in *'#[bg=#c800ff,fg=#000000,bold] '*' host #[default]') pass=$((pass + 1)) ;; *) fail=$((fail + 1)); echo "FAIL styled corner: $out" ;; esac

echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
