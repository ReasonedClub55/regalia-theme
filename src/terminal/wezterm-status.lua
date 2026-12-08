{{banner_lua}}
-- Regalia status bar for WezTerm: a HUD strip along the bottom of the window,
-- anchored in the bottom-right corner and growing left:
--
--   [tabs ...]                       14:02 ◢ VPN 10.10.14.7 ◢ 192.168.1.20 ◢ HOSTNAME ┘
--
-- Loaded by wezterm.lua. Works on Windows (ipconfig), macOS (ifconfig) and
-- Linux (ip, falling back to ifconfig, then hostname -I).
-- Network info is cached and refreshed every `refresh_seconds`, not every tick.

local M = {}

M.C = {
  void = '{{void}}', near = '{{near}}', panel = '{{panel}}', raised = '{{raised}}', steel = '{{steel}}',
  violet = '{{violet}}', cyan = '{{cyan}}', green = '{{green}}', red = '{{red}}', yellow = '{{yellow}}',
  white = '{{white}}', muted = '{{muted}}', dim = '{{dim}}', faint = '{{faint}}', black = '{{black}}',
}

M.defaults = {
  position = 'bottom',      -- 'bottom' or 'top'
  refresh_seconds = 10,     -- how often to re-read network state
  show_clock = true,
  show_ip = true,
  show_connection = true,
  show_hostname = true,
  plain = false,            -- true: no Nerd Font glyphs
}

-- ── interface classification ───────────────────────────────────────────────
local VPN_PATTERNS = {
  '^tun', '^tap', '^wg', '^ppp', '^utun', '^ipsec', '^gpd', '^cscotun', '^zt', '^nordlynx', '^proton',
  'tailscale', 'wireguard', 'openvpn', 'wintun', 'vpn', 'globalprotect', 'fortinet', 'forticlient',
  'cisco', 'anyconnect', 'zerotier', 'nordvpn', 'mullvad',
  -- Windows adapter kinds: tunnels (WireGuard, OpenVPN, Wintun) show as "Unknown adapter", dial-up/built-in VPN as PPP
  '^unknown adapter', '^unbekannter adapter', '^adaptateur inconnu', '^ppp adapter', '^ppp%-adapter', '^carte ppp',
}
local VIRTUAL_PATTERNS = {
  '^lo', '^docker', '^br%-', '^veth', '^virbr', '^vmnet', '^vboxnet', '^cni', '^flannel', '^kube',
  '^lxc', '^lxd', '^podman', '^ifb', '^dummy', '^bridge', '^awdl', '^llw', '^anpi', '^ap%d',
  'vethernet', 'virtualbox', 'vmware', 'hyper%-v', 'loopback', 'bluetooth', 'npcap',
}

local function matches_any(name, patterns)
  local n = (name or ''):lower()
  for _, p in ipairs(patterns) do
    if n:find(p) then return true end
  end
  return false
end

function M.is_vpn(name) return matches_any(name, VPN_PATTERNS) end
function M.is_virtual(name) return matches_any(name, VIRTUAL_PATTERNS) end

local function is_ipv4(s) return s and s:match('^%d+%.%d+%.%d+%.%d+$') ~= nil end
local function usable(ip)
  return is_ipv4(ip) and not ip:match('^127%.') and not ip:match('^169%.254%.') and ip ~= '0.0.0.0'
end

-- ── parsers: text in, list of { iface, ip, gateway? } out ───────────────────

-- Linux: `ip -4 -o addr show`
function M.parse_ip_addr(text)
  local out = {}
  for line in (text or ''):gmatch('[^\n]+') do
    local iface, ip = line:match('^%d+:%s+([^%s]+)%s+inet%s+(%d+%.%d+%.%d+%.%d+)')
    if iface and usable(ip) then
      iface = iface:gsub('@.*$', '')
      out[#out + 1] = { iface = iface, ip = ip }
    end
  end
  return out
end

-- Linux: `ip -4 route show default`  ->  interface name of the default route
function M.parse_ip_route(text)
  return (text or ''):match('default[^\n]-%sdev%s+([^%s]+)')
end

-- macOS / BSD / old Linux: `ifconfig`
function M.parse_ifconfig(text)
  local out, iface = {}, nil
  for line in (text or ''):gmatch('[^\n]+') do
    local name = line:match('^([%w%._%-]+):?%s+[fL]') or line:match('^([%w%._%-]+):%s')
    if name and not line:match('^%s') then iface = name:gsub(':$', '') end
    local ip = line:match('^%s+inet%s+addr:(%d+%.%d+%.%d+%.%d+)') or line:match('^%s+inet%s+(%d+%.%d+%.%d+%.%d+)')
    if iface and usable(ip) then out[#out + 1] = { iface = iface, ip = ip } end
  end
  return out
end

-- macOS: `route -n get default`
function M.parse_route_get(text)
  return (text or ''):match('interface:%s*([^%s]+)')
end

-- Windows: `ipconfig` (English and most localized builds: matches "IPv4" + "Gateway")
function M.parse_ipconfig(text)
  local out, cur, in_gateway = {}, nil, false
  for raw in (text or ''):gmatch('[^\n]+') do
    local line = raw:gsub('\r', '')
    if line:match('^%S') then
      -- adapter header: "Ethernet adapter Ethernet:" / "Unknown adapter OpenVPN TAP:" / "PPP adapter Work VPN:"
      local header = line:match('^(.-):%s*$')
      in_gateway = false
      if header and header:lower():find('adapter') then
        cur = { iface = header:match('[Aa]dapter%s+(.+)$') or header, kind = header, ip = nil, gateway = false }
        out[#out + 1] = cur
      else
        cur = nil
      end
    elseif cur then
      local ip = line:match('IPv4[^:]*:%s*(%d+%.%d+%.%d+%.%d+)')
      if ip then cur.ip = ip; in_gateway = false end
      local gw = line:match('[Gg]ateway[^:]*:%s*(.*)$')
      if gw then
        in_gateway = true
        if gw:match('%d+%.%d+%.%d+%.%d+') then cur.gateway = true end
      elseif in_gateway then
        if line:match('^%s+%d+%.%d+%.%d+%.%d+%s*$') then cur.gateway = true
        elseif not line:match('^%s+[%x:%%]+%s*$') then in_gateway = false end
      end
    end
  end
  local list = {}
  for _, a in ipairs(out) do
    if usable(a.ip) then list[#list + 1] = a end
  end
  return list
end

-- Linux last resort: `hostname -I` (no interface names)
function M.parse_hostname_i(text, default_iface)
  local out = {}
  for ip in (text or ''):gmatch('%S+') do
    if usable(ip) then out[#out + 1] = { iface = (#out == 0 and default_iface) or '?', ip = ip } end
  end
  return out
end

-- Linux: /proc/net/route -> default route interface (destination 00000000)
function M.parse_proc_route(text)
  for line in (text or ''):gmatch('[^\n]+') do
    local iface, dest = line:match('^(%S+)%s+(%x+)')
    if dest == '00000000' then return iface end
  end
end

-- ── classify: pick the LAN address and any VPN address ──────────────────────
function M.classify(list, default_iface)
  local info = { online = false, primary = nil, vpn = nil }
  local fallback
  for _, a in ipairs(list or {}) do
    if M.is_vpn(a.iface) or (a.kind and M.is_vpn(a.kind)) then
      info.vpn = info.vpn or a
    elseif not (M.is_virtual(a.iface) or (a.kind and M.is_virtual(a.kind))) then
      local preferred = (default_iface and a.iface == default_iface) or a.gateway
      if preferred and not info.primary then info.primary = a end
      fallback = fallback or a
    end
  end
  info.primary = info.primary or fallback
  info.online = (info.primary ~= nil) or (info.vpn ~= nil)
  return info
end

-- ── collection (runs the OS tools) ──────────────────────────────────────────
local function run(wezterm, argv)
  local ok, success, stdout = pcall(wezterm.run_child_process, argv)
  if ok and success then return stdout end
  return nil
end

local function read_file(path)
  local f = io.open(path, 'r')
  if not f then return nil end
  local s = f:read('*a')
  f:close()
  return s
end

function M.collect(wezterm)
  local triple = wezterm.target_triple or ''
  if triple:find('windows') then
    return M.classify(M.parse_ipconfig(run(wezterm, { 'ipconfig' })))
  elseif triple:find('darwin') then
    local default_iface = M.parse_route_get(run(wezterm, { '/sbin/route', '-n', 'get', 'default' }))
    return M.classify(M.parse_ifconfig(run(wezterm, { '/sbin/ifconfig' })), default_iface)
  else
    local addr = run(wezterm, { 'ip', '-4', '-o', 'addr', 'show' })
    if addr then
      return M.classify(M.parse_ip_addr(addr), M.parse_ip_route(run(wezterm, { 'ip', '-4', 'route', 'show', 'default' })))
    end
    local default_iface = M.parse_proc_route(read_file('/proc/net/route'))
    local ifc = run(wezterm, { 'ifconfig' }) or run(wezterm, { '/sbin/ifconfig' })
    if ifc then return M.classify(M.parse_ifconfig(ifc), default_iface) end
    return M.classify(M.parse_hostname_i(run(wezterm, { 'hostname', '-I' }), default_iface), default_iface)
  end
end

-- ── rendering: blocks laid out right-to-left from the corner ────────────────
local SLANT = '\u{e0ba}'   -- ◢ : each block's left edge
local G = { vpn = '\u{f023} ', up = '\u{f0ac} ', down = '\u{f00d} ', host = '\u{f108} ' } -- lock, globe, times, desktop

-- Returns a list of wezterm.format elements.
function M.segments(info, hostname, clock, opts)
  opts = opts or M.defaults
  local C = M.C
  local blocks = {}   -- in left-to-right screen order; the last one sits in the corner
  local function block(bg, fg, text, bold)
    blocks[#blocks + 1] = { bg = bg, fg = fg, text = text, bold = bold }
  end
  local g = opts.plain and { vpn = '', up = '', down = '', host = '' } or G

  if opts.show_connection then
    if info and info.vpn then
      block(C.near, C.cyan, ' ' .. g.vpn .. 'VPN ' .. info.vpn.ip .. ' ', true)
    elseif info and info.online then
      block(C.near, C.green, ' ' .. g.up .. (info.primary and info.primary.iface or 'online') .. ' ', false)
    else
      block(C.near, C.red, ' ' .. g.down .. 'OFFLINE ', true)
    end
  end
  if opts.show_ip and info and info.primary then
    block(C.panel, C.white, ' ' .. info.primary.ip .. ' ', false)
  end
  if opts.show_hostname then
    block(C.violet, C.black, ' ' .. g.host .. (hostname or '?'):gsub('%..*$', '') .. ' ', true)
  end

  local els = {}
  if opts.show_clock and clock then
    els[#els + 1] = { Foreground = { Color = C.dim } }
    els[#els + 1] = { Text = clock .. ' ' }
  end
  local prev_bg = C.void
  for _, b in ipairs(blocks) do
    if opts.plain then
      els[#els + 1] = { Background = { Color = prev_bg } }
      els[#els + 1] = { Text = ' ' }
    else
      els[#els + 1] = { Background = { Color = prev_bg } }
      els[#els + 1] = { Foreground = { Color = b.bg } }
      els[#els + 1] = { Text = SLANT }
    end
    els[#els + 1] = { Background = { Color = b.bg } }
    els[#els + 1] = { Foreground = { Color = b.fg } }
    els[#els + 1] = { Attribute = { Intensity = b.bold and 'Bold' or 'Normal' } }
    els[#els + 1] = { Text = b.text }
    prev_bg = b.bg
  end
  return els
end

-- ── wire it into a config ───────────────────────────────────────────────────
function M.apply(config, wezterm, opts)
  opts = opts or {}
  for k, v in pairs(M.defaults) do
    if opts[k] == nil then opts[k] = v end
  end
  config.tab_bar_at_bottom = (opts.position ~= 'top')
  config.status_update_interval = 1000
  config.hide_tab_bar_if_only_one_tab = false

  wezterm.on('update-status', function(window, pane)
    local g = wezterm.GLOBAL
    local now = os.time()
    if not g.regalia_net or (now - (g.regalia_net_at or 0)) >= opts.refresh_seconds then
      local ok, info = pcall(M.collect, wezterm)
      g.regalia_net = ok and info or { online = false }
      g.regalia_net_at = now
    end
    window:set_right_status(wezterm.format(M.segments(g.regalia_net, wezterm.hostname(), wezterm.strftime('%H:%M'), opts)))
    window:set_left_status('')
  end)
  return config
end

return M
