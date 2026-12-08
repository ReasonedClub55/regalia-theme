-- Tests for terminal/emulators/regalia-status.lua (network parsing + segment layout).
-- Run: lua5.4 tests/wezterm-status.test.lua      (or: npm run test:lua)
-- Fixtures are real-world output shapes from Linux, macOS and Windows.

local S = dofile('terminal/emulators/regalia-status.lua')
local failures, passes = 0, 0
local function eq(name, got, want)
  if got == want then passes = passes + 1
  else failures = failures + 1; print(('FAIL %s\n   got:  %s\n   want: %s'):format(name, tostring(got), tostring(want))) end
end

-- ── Linux, `ip`: Wi-Fi default route, HTB-style OpenVPN tun0, docker bridge ──
local ip_addr = [[
1: lo    inet 127.0.0.1/8 scope host lo\       valid_lft forever preferred_lft forever
3: wlan0    inet 192.168.1.20/24 brd 192.168.1.255 scope global dynamic noprefixroute wlan0\       valid_lft 85000sec preferred_lft 85000sec
4: docker0    inet 172.17.0.1/16 brd 172.17.255.255 scope global docker0\       valid_lft forever preferred_lft forever
7: tun0    inet 10.10.14.7/23 scope global tun0\       valid_lft forever preferred_lft forever
]]
local route = 'default via 192.168.1.1 dev wlan0 proto dhcp src 192.168.1.20 metric 600\n'
local i = S.classify(S.parse_ip_addr(ip_addr), S.parse_ip_route(route))
eq('linux: lan ip', i.primary.ip, '192.168.1.20')
eq('linux: lan iface', i.primary.iface, 'wlan0')
eq('linux: vpn ip', i.vpn and i.vpn.ip, '10.10.14.7')
eq('linux: online', i.online, true)

-- VPN that pushes the default route through itself (redirect-gateway): LAN IP still found
i = S.classify(S.parse_ip_addr(ip_addr), S.parse_ip_route('default via 10.10.14.1 dev tun0\n'))
eq('linux full-tunnel: lan ip', i.primary.ip, '192.168.1.20')
eq('linux full-tunnel: vpn ip', i.vpn.ip, '10.10.14.7')

-- WireGuard + veth@ names
i = S.classify(S.parse_ip_addr('2: eth0    inet 10.0.0.5/24 scope global eth0\n9: wg0    inet 10.66.66.2/32 scope global wg0\n12: veth1a2b@if11    inet 172.18.0.1/16 scope global veth1a2b\n'), 'eth0')
eq('linux wg: vpn', i.vpn.iface, 'wg0')
eq('linux wg: lan', i.primary.ip, '10.0.0.5')

-- ── Linux without `ip` (this container): /proc/net/route + hostname -I ──
local proc_route = 'Iface\tDestination\tGateway \tFlags\nIface\nIface\neth0\t00000000\t010200C0\t0003\neth0\t000200C0\t00000000\t0001\n'
eq('proc route default iface', S.parse_proc_route(proc_route), 'eth0')
i = S.classify(S.parse_hostname_i('192.0.2.2 \n', 'eth0'), 'eth0')
eq('hostname -I: ip', i.primary.ip, '192.0.2.2')
eq('hostname -I: iface', i.primary.iface, 'eth0')

-- ── old net-tools ifconfig (Linux) ──
i = S.classify(S.parse_ifconfig([[
eth0      Link encap:Ethernet  HWaddr 00:0c:29:aa:bb:cc
          inet addr:192.168.56.101  Bcast:192.168.56.255  Mask:255.255.255.0
lo        Link encap:Local Loopback
          inet addr:127.0.0.1  Mask:255.0.0.0
tun0      Link encap:UNSPEC  HWaddr 00-00-00-00-00-00-00-00-00-00-00-00-00-00-00-00
          inet addr:10.8.0.6  P-t-P:10.8.0.5  Mask:255.255.255.255
]]))
eq('net-tools: lan', i.primary.ip, '192.168.56.101')
eq('net-tools: vpn', i.vpn.ip, '10.8.0.6')

-- ── macOS: ifconfig + route -n get default; utun with IPv4 = VPN ──
local mac = [[
lo0: flags=8049<UP,LOOPBACK,RUNNING,MULTICAST> mtu 16384
	inet 127.0.0.1 netmask 0xff000000
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether a4:83:e7:00:00:01
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
bridge0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 192.168.64.1 netmask 0xffffff00 broadcast 192.168.64.255
utun0: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 1380
	inet6 fe80::1%utun0 prefixlen 64 scopeid 0x10
utun4: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 1400
	inet 10.10.14.7 --> 10.10.14.7 netmask 0xfffffe00
]]
local mac_route = '   route to: default\ndestination: default\n       mask: default\n    gateway: 192.168.1.1\n  interface: en0\n      flags: <UP,GATEWAY,DONE,STATIC,PRCLONING>\n'
i = S.classify(S.parse_ifconfig(mac), S.parse_route_get(mac_route))
eq('mac: lan', i.primary.ip, '192.168.1.23')
eq('mac: lan iface', i.primary.iface, 'en0')
eq('mac: vpn', i.vpn and i.vpn.ip, '10.10.14.7')

-- ── Windows: ipconfig with OpenVPN TAP, WSL vEthernet, disconnected Wi-Fi ──
local win = table.concat({
  'Windows IP Configuration', '', '',
  'Ethernet adapter vEthernet (WSL):', '',
  '   Connection-specific DNS Suffix  . : ',
  '   IPv4 Address. . . . . . . . . . . : 172.25.160.1',
  '   Subnet Mask . . . . . . . . . . . : 255.255.240.0',
  '   Default Gateway . . . . . . . . . : ', '',
  'Ethernet adapter Ethernet:', '',
  '   Connection-specific DNS Suffix  . : lan',
  '   Link-local IPv6 Address . . . . . : fe80::1c2d:3e4f:5a6b:7c8d%12',
  '   IPv4 Address. . . . . . . . . . . : 192.168.1.20',
  '   Subnet Mask . . . . . . . . . . . : 255.255.255.0',
  '   Default Gateway . . . . . . . . . : fe80::1%12',
  '                                       192.168.1.1', '',
  'Unknown adapter OpenVPN TAP-Windows6:', '',
  '   Connection-specific DNS Suffix  . : ',
  '   IPv4 Address. . . . . . . . . . . : 10.10.14.7',
  '   Subnet Mask . . . . . . . . . . . : 255.255.254.0',
  '   Default Gateway . . . . . . . . . : ', '',
  'Wireless LAN adapter Wi-Fi:', '',
  '   Media State . . . . . . . . . . . : Media disconnected',
}, '\r\n')
i = S.classify(S.parse_ipconfig(win))
eq('windows: lan', i.primary.ip, '192.168.1.20')
eq('windows: vpn', i.vpn and i.vpn.ip, '10.10.14.7')
eq('windows: short iface name', i.primary.iface, 'Ethernet')
eq('windows: WSL vEthernet ignored', i.primary.ip ~= '172.25.160.1', true)

-- German Windows ("IPv4-Adresse", "Standardgateway"), WireGuard tunnel adapter
local win_de = table.concat({
  'Windows-IP-Konfiguration', '',
  'Drahtlos-LAN-Adapter WLAN:', '',
  '   IPv4-Adresse  . . . . . . . . . . : 192.168.178.44',
  '   Subnetzmaske  . . . . . . . . . . : 255.255.255.0',
  '   Standardgateway . . . . . . . . . : 192.168.178.1', '',
  'Unbekannter Adapter wg-home:', '',
  '   IPv4-Adresse  . . . . . . . . . . : 10.66.66.2',
  '   Standardgateway . . . . . . . . . : ',
}, '\r\n')
i = S.classify(S.parse_ipconfig(win_de))
eq('windows de: lan', i.primary.ip, '192.168.178.44')
eq('windows de: vpn', i.vpn and i.vpn.ip, '10.66.66.2')

-- Windows built-in VPN (PPP adapter), Hyper-V switch, no gateway anywhere
i = S.classify(S.parse_ipconfig(table.concat({
  'Ethernet adapter vEthernet (Default Switch):', '', '   IPv4 Address. . . . . . . . . . . : 172.30.0.1', '',
  'Wireless LAN adapter Wi-Fi:', '', '   IPv4 Address. . . . . . . . . . . : 10.0.0.12', '   Default Gateway . . . . . . . . . : ', '',
  'PPP adapter Work VPN:', '', '   IPv4 Address. . . . . . . . . . . : 172.16.5.9',
}, '\r\n')))
eq('windows ppp: vpn', i.vpn and i.vpn.ip, '172.16.5.9')
eq('windows ppp: lan falls back to Wi-Fi', i.primary.ip, '10.0.0.12')

-- ── offline ──
i = S.classify(S.parse_ip_addr('1: lo    inet 127.0.0.1/8 scope host lo\n'), nil)
eq('offline', i.online, false)

-- ── segments: right-to-left order ends with the hostname slab in the corner ──
local function texts(els)
  local t = {}
  for _, e in ipairs(els) do if e.Text then t[#t + 1] = e.Text end end
  return table.concat(t, '|')
end
local info = S.classify(S.parse_ip_addr(ip_addr), 'wlan0')
local txt = texts(S.segments(info, 'ws01.lab.local', '14:02', S.defaults))
eq('segments: order', txt, '14:02 |\u{e0ba}| \u{f023} VPN 10.10.14.7 |\u{e0ba}| 192.168.1.20 |\u{e0ba}| \u{f108} ws01 ')
local last_bg
for _, e in ipairs(S.segments(info, 'ws01', nil, S.defaults)) do if e.Background then last_bg = e.Background.Color end end
eq('segments: corner block is violet', last_bg, S.C.violet)
eq('segments: offline label', texts(S.segments({ online = false }, 'box', nil, S.defaults)):find('OFFLINE') ~= nil, true)
local plain = {}; for k, v in pairs(S.defaults) do plain[k] = v end; plain.plain = true
eq('segments: plain has no glyphs', texts(S.segments(info, 'ws01', nil, plain)):find('[\u{e000}-\u{f8ff}]') == nil, true)

-- ── end to end: load the generated wezterm.lua against a stub `wezterm` module ──
local function load_config(global_opts, triple, outputs)
  local handlers, logged = {}, {}
  local stub = {
    target_triple = triple, GLOBAL = {},
    config_builder = function() return {} end,
    font_with_fallback = function(t) return t end,
    truncate_right = function(s) return s end,
    on = function(ev, fn) handlers[ev] = fn end,
    log_error = function(m) logged[#logged + 1] = m end,
    hostname = function() return 'ws01.lab.local' end,
    strftime = function() return '14:02' end,
    format = function(els) return texts(els) end,
    run_child_process = function(argv)
      local out = outputs[argv[1]]
      return out ~= nil, out or '', ''
    end,
  }
  package.loaded.wezterm = stub
  REGALIA_STATUS = global_opts
  local config = dofile('terminal/emulators/wezterm.lua')
  REGALIA_STATUS = nil
  return config, handlers, logged
end
local linux_out = { ip = ip_addr }
local cfg, handlers, logged = load_config(nil, 'x86_64-unknown-linux-gnu', linux_out)
eq('e2e: no load errors', #logged, 0)
eq('e2e: tab bar at bottom', cfg.tab_bar_at_bottom, true)
eq('e2e: update-status registered', type(handlers['update-status']), 'function')
local right, left
local win = { set_right_status = function(_, s) right = s end, set_left_status = function(_, s) left = s end }
handlers['update-status'](win, {})
eq('e2e: right status drawn', right ~= nil and right:find('VPN 10.10.14.7', 1, true) ~= nil, true)
eq('e2e: hostname in corner', right and right:sub(-#' ws01 ') == ' ws01 ' or right, true)
cfg, handlers = load_config({ position = 'top', show_clock = false }, 'x86_64-pc-windows-msvc', { ipconfig = 'Ethernet adapter Ethernet:\r\n\r\n   IPv4 Address. . . . . . . . . . . : 192.168.50.4\r\n   Default Gateway . . . . . . . . . : 192.168.50.1\r\n' })
eq('e2e opts: top', cfg.tab_bar_at_bottom, false)
handlers['update-status'](win, {})
eq('e2e windows: ip shown', right:find('192.168.50.4', 1, true) ~= nil, true)
eq('e2e opts: no clock', right:find('14:02', 1, true), nil)
cfg, handlers = load_config(false, 'x86_64-unknown-linux-gnu', linux_out)
eq('e2e: REGALIA_STATUS=false disables', handlers['update-status'], nil)

print(('%d passed, %d failed'):format(passes, failures))
os.exit(failures == 0 and 0 or 1)
