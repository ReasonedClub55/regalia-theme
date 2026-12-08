{{banner_lua}}
-- Regalia for WezTerm (https://wezfurlong.org/wezterm). One config for Windows, Linux, macOS.
--
-- Use it as your whole config:      ~/.wezterm.lua  ->  return dofile('/path/to/regalia-theme/terminal/emulators/wezterm.lua')
-- Or layer your own settings on it:
--     local config = dofile('/path/to/regalia-theme/terminal/emulators/wezterm.lua')
--     config.font_size = 13
--     return config

local wezterm = require 'wezterm'
local config = wezterm.config_builder and wezterm.config_builder() or {}

local C = {
  void = '{{void}}', near = '{{near}}', panel = '{{panel}}', raised = '{{raised}}', steel = '{{steel}}',
  violet = '{{violet}}', violet_bright = '{{violet-bright}}', cyan = '{{cyan}}',
  white = '{{white}}', normal = '{{normal}}', muted = '{{muted}}', dim = '{{dim}}', faint = '{{faint}}', black = '{{black}}',
}

-- ── colors ────────────────────────────────────────────────────────────────
config.color_schemes = {
  ['Regalia'] = {
    background = '{{term-background}}',
    foreground = '{{term-foreground}}',
    cursor_bg = '{{term-cursor}}',
    cursor_fg = '{{term-cursor-text}}',
    cursor_border = '{{term-cursor}}',
    selection_bg = '{{term-selection}}',
    selection_fg = '{{term-selection-text}}',
    scrollbar_thumb = C.steel,
    split = C.steel,
    compose_cursor = '{{orange}}',
    ansi = { '{{term-black}}', '{{term-red}}', '{{term-green}}', '{{term-yellow}}', '{{term-blue}}', '{{term-magenta}}', '{{term-cyan}}', '{{term-white}}' },
    brights = { '{{term-bright-black}}', '{{term-bright-red}}', '{{term-bright-green}}', '{{term-bright-yellow}}', '{{term-bright-blue}}', '{{term-bright-magenta}}', '{{term-bright-cyan}}', '{{term-bright-white}}' },
  },
}
config.color_scheme = 'Regalia'
config.colors = {
  tab_bar = {
    background = C.void,
    active_tab = { bg_color = C.violet, fg_color = C.black, intensity = 'Bold' },
    inactive_tab = { bg_color = C.near, fg_color = C.muted },
    inactive_tab_hover = { bg_color = C.panel, fg_color = C.violet_bright },
    new_tab = { bg_color = C.void, fg_color = C.dim },
    new_tab_hover = { bg_color = C.panel, fg_color = C.violet },
  },
}

-- ── type: terminals need monospace, so JetBrains Mono (Nerd Font for prompt icons)
config.font = wezterm.font_with_fallback {
  { family = 'JetBrainsMono Nerd Font', weight = 'Regular' },
  { family = 'JetBrains Mono', weight = 'Regular' },
}
config.font_size = 12.0
config.line_height = 1.1
config.bold_brightens_ansi_colors = 'No'

-- ── geometry: sharp, flat, no rounded chrome ─────────────────────────────
config.default_cursor_style = 'SteadyBlock'
config.window_padding = { left = 14, right = 14, top = 10, bottom = 8 }
config.window_background_opacity = 1.0
config.inactive_pane_hsb = { saturation = 0.85, brightness = 0.55 }
config.audible_bell = 'Disabled'
config.visual_bell = {
  fade_in_function = 'EaseIn', fade_in_duration_ms = 60,
  fade_out_function = 'EaseOut', fade_out_duration_ms = 140,
  target = 'CursorColor',
}

-- Retro tab bar = drawn with the terminal font, so tabs can use the same
-- slanted cuts as the prompt (fancy tab bar has its own rounded shapes).
config.use_fancy_tab_bar = false
config.tab_max_width = 32
config.show_new_tab_button_in_tab_bar = true

local SLANT_START = '\u{e0ba}'
local SLANT_END = '\u{e0bc}'

wezterm.on('format-tab-title', function(tab, tabs, panes, cfg, hover, max_width)
  local bg, fg = C.near, C.muted
  if tab.is_active then
    bg, fg = C.violet, C.black
  elseif hover then
    bg, fg = C.panel, C.violet_bright
  end
  local title = tab.tab_title
  if not title or #title == 0 then title = tab.active_pane.title end
  title = wezterm.truncate_right(title, math.max(4, max_width - 8))
  return {
    { Background = { Color = C.void } }, { Foreground = { Color = bg } }, { Text = SLANT_START },
    { Background = { Color = bg } }, { Foreground = { Color = fg } },
    { Attribute = { Intensity = tab.is_active and 'Bold' or 'Normal' } },
    { Text = ' ' .. (tab.tab_index + 1) .. ' ' .. title .. ' ' },
    { Background = { Color = C.void } }, { Foreground = { Color = bg } }, { Text = SLANT_END },
  }
end)

-- ── status bar: bottom HUD strip, anchored bottom-right, growing left ─────
--   14:02 ◢ VPN 10.10.14.7 ◢ 192.168.1.20 ◢ HOSTNAME
-- Customize before loading this file, e.g. in ~/.wezterm.lua:
--   REGALIA_STATUS = { position = 'top', show_clock = false, refresh_seconds = 30 }
--   return dofile('/path/to/regalia-theme/terminal/emulators/wezterm.lua')
-- Set REGALIA_STATUS = false to turn it off.
local regalia_status = (function()
{{status_module}}
end)()

local status_opts = rawget(_G, 'REGALIA_STATUS')
if status_opts ~= false then
  regalia_status.apply(config, wezterm, type(status_opts) == 'table' and status_opts or {})
end

-- ── shell: PowerShell 7 on Windows if installed, else the OS default ─────
if wezterm.target_triple:find 'windows' then
  local pwsh = 'C:\\Program Files\\PowerShell\\7\\pwsh.exe'
  local f = io.open(pwsh, 'r')
  if f then
    f:close()
    config.default_prog = { pwsh, '-NoLogo' }
  end
end

return config
