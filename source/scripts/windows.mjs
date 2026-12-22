// Regalia for the Windows 11 desktop -> windows/desktop/*
//   palette.json                   token-derived registry values consumed by windows/setup/desktop.ps1
//   Regalia.theme                  native Windows 11 .theme file (dark mode, violet accent, no skull wallpaper)
//   regalia-colors.reg             standalone Registry file (DWM borders, AccentPalette, dark mode, selection)
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

// Short names for the token colors the desktop themes use.
export function palette(tokens) {
  const b = tokens.color.brand, s = tokens.color.surface, i = tokens.color.ink;
  return {
    violet: b.violet, bright: b["violet-bright"], deep: b["violet-deep"], cyan: b.cyan, cerulean: b.cerulean,
    red: b.red, orange: b.orange, yellow: b.yellow, green: b.green,
    void: s.void, near: s.near, panel: s.panel, raised: s.raised, rim: s.rim, steel: s.steel, grid: s.grid,
    white: i.white, fg: i.normal, muted: i.muted, soft: i.soft, dim: i.dim, faint: i.faint, black: i.black,
    sel: tokens.terminal.selection,
  };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (fg, bg, a) => toHex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));
const hex2 = (n) => Math.round(n).toString(16).padStart(2, "0");

// Windows color encodings:
//   RGB space string -> Control Panel\Colors ("R G B")
//   ABGR DWORD       -> DWM AccentColor, AccentColorInactive, Explorer\Accent\*ColorMenu (0xAABBGGRR)
//   ARGB DWORD       -> DWM ColorizationColor, ColorizationAfterglow, .theme ColorizationColor (0xAARRGGBB)
export const rgbSpace = (hex) => rgb(hex).join(" ");
export const abgrDword = (hex, alpha = 0xff) => {
  const [r, g, b] = rgb(hex);
  return `${hex2(alpha)}${hex2(b)}${hex2(g)}${hex2(r)}`;
};
export const argbDword = (hex, alpha = 0xc4) => {
  const [r, g, b] = rgb(hex);
  return `${hex2(alpha)}${hex2(r)}${hex2(g)}${hex2(b)}`;
};

// 8-slot Windows 11 Explorer\Accent\AccentPalette (32 bytes: [R, G, B, 0x00] x 8):
//   0: AccentLight3  (dark-mode hover tint)
//   1: AccentLight2  (dark-mode primary WinUI accent: toggles, sliders, links, buttons)
//   2: AccentLight1  (dark-mode pressed state)
//   3: Accent        (base brand accent: Regalia violet)
//   4: AccentDark1   (deep accent)
//   5: AccentDark2   (deep violet selection)
//   6: AccentDark3   (dark purple panel)
//   7: Secondary     (HUD cyan)
export function accentPaletteHex(P) {
  return [
    mix(P.white, P.violet, 0.55),
    P.bright,
    mix(P.bright, P.violet, 0.5),
    P.violet,
    P.deep,
    P.sel,
    P.panel,
    P.cyan,
  ];
}

export function accentPaletteBytes(P) {
  return accentPaletteHex(P).flatMap((hex) => [...rgb(hex), 0x00]);
}

// ── Native Windows 11 palette data (consumed by windows/setup/desktop.ps1) ─────────
function buildPaletteData(P) {
  const accentHex = accentPaletteHex(P);
  const accentBytes = accentPaletteBytes(P);
  return {
    hex: {
      void: P.void,
      near: P.near,
      panel: P.panel,
      raised: P.raised,
      rim: P.rim,
      steel: P.steel,
      grid: P.grid,
      violet: P.violet,
      violetBright: P.bright,
      violetDeep: P.deep,
      cyan: P.cyan,
      red: P.red,
      sel: P.sel,
      fg: P.fg,
      white: P.white,
      dim: P.dim,
      black: P.black,
    },
    accentPaletteHex: accentHex,
    registry: {
      personalize: {
        AppsUseLightTheme: 0,
        SystemUsesLightTheme: 0,
        ColorPrevalence: 0,
        EnableTransparency: 0,
      },
      dwm: {
        ColorPrevalence: 1,
        EnableWindowColorization: 1,
        AccentColor: parseInt(abgrDword(P.violet, 0xff), 16),
        AccentColorHex: abgrDword(P.violet, 0xff),
        AccentColorInactive: parseInt(abgrDword(P.near, 0xff), 16),
        AccentColorInactiveHex: abgrDword(P.near, 0xff),
        ColorizationColor: parseInt(argbDword(P.violet, 0xc4), 16),
        ColorizationColorHex: argbDword(P.violet, 0xc4),
        ColorizationAfterglow: parseInt(argbDword(P.violet, 0xc4), 16),
        ColorizationAfterglowHex: argbDword(P.violet, 0xc4),
      },
      explorerAccent: {
        AccentColorMenu: parseInt(abgrDword(P.violet, 0xff), 16),
        AccentColorMenuHex: abgrDword(P.violet, 0xff),
        StartColorMenu: parseInt(abgrDword(P.near, 0xff), 16),
        StartColorMenuHex: abgrDword(P.near, 0xff),
        AccentPalette: accentBytes,
      },
      desktop: {
        AutoColorization: 0,
      },
      colors: {
        Hilight: rgbSpace(P.sel),
        HilightText: rgbSpace(P.white),
        HotTrackingColor: rgbSpace(P.violet),
        TitleText: rgbSpace(P.fg),
        InactiveTitleText: rgbSpace(P.dim),
        ActiveBorder: rgbSpace(P.violet),
        InactiveBorder: rgbSpace(P.steel),
      },
    },
  };
}

// ── Native .theme file (optional clickable theme; solid void bg, no skull) ──
function windowsThemeFile(P, data, banner) {
  const c = data.registry.colors;
  const lines = [
    `; ${banner}`,
    "; Regalia Windows 11 theme (native dark mode, violet accent, dark violet selection).",
    "; Note: applying a .theme file in Windows resets the desktop background to a solid color.",
    "; Run windows\\setup\\desktop.ps1 instead to keep your current desktop wallpaper untouched.",
    "",
    "[Theme]",
    "DisplayName=Regalia",
    "",
    "[Control Panel\\Colors]",
    `Background=${rgbSpace(P.void)}`,
    `Hilight=${c.Hilight}`,
    `HilightText=${c.HilightText}`,
    `HotTrackingColor=${c.HotTrackingColor}`,
    `TitleText=${c.TitleText}`,
    `InactiveTitleText=${c.InactiveTitleText}`,
    `ActiveBorder=${c.ActiveBorder}`,
    `InactiveBorder=${c.InactiveBorder}`,
    "",
    "[Control Panel\\Desktop]",
    "Wallpaper=",
    "TileWallpaper=0",
    "WallpaperStyle=10",
    "",
    "[VisualStyles]",
    "Path=%SystemRoot%\\resources\\themes\\Aero\\Aero.msstyles",
    "ColorStyle=NormalColor",
    "Size=NormalSize",
    "AutoColorization=0",
    `ColorizationColor=0X${data.registry.dwm.ColorizationColorHex.toUpperCase()}`,
    "SystemMode=Dark",
    "AppMode=Dark",
    "",
    "[MasterThemeSelector]",
    "MTSM=RJSPBS",
    "",
  ];
  return lines.join("\r\n");
}

// ── Standalone .reg file (leaves wallpaper untouched) ────────────────────────
function windowsRegFile(data, banner) {
  const { personalize: p, dwm, explorerAccent: ea, desktop, colors } = data.registry;
  const dw = (n) => "dword:" + (n >>> 0).toString(16).padStart(8, "0");
  const hexBytes = ea.AccentPalette.map((b) => hex2(b)).join(",");
  const lines = [
    "Windows Registry Editor Version 5.00",
    "",
    `; ${banner}`,
    "; Regalia Windows 11 native colors, dark mode, DWM window borders and AccentPalette.",
    "; Leaves your desktop background untouched. Back up keys (or use windows\\setup\\desktop.ps1) first.",
    "",
    "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize]",
    `"AppsUseLightTheme"=${dw(p.AppsUseLightTheme)}`,
    `"SystemUsesLightTheme"=${dw(p.SystemUsesLightTheme)}`,
    `"ColorPrevalence"=${dw(p.ColorPrevalence)}`,
    `"EnableTransparency"=${dw(p.EnableTransparency)}`,
    "",
    "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\DWM]",
    `"ColorPrevalence"=${dw(dwm.ColorPrevalence)}`,
    `"EnableWindowColorization"=${dw(dwm.EnableWindowColorization)}`,
    `"AccentColor"=${dw(dwm.AccentColor)}`,
    `"AccentColorInactive"=${dw(dwm.AccentColorInactive)}`,
    `"ColorizationColor"=${dw(dwm.ColorizationColor)}`,
    `"ColorizationAfterglow"=${dw(dwm.ColorizationAfterglow)}`,
    "",
    "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent]",
    `"AccentColorMenu"=${dw(ea.AccentColorMenu)}`,
    `"StartColorMenu"=${dw(ea.StartColorMenu)}`,
    `"AccentPalette"=hex:${hexBytes}`,
    "",
    "[HKEY_CURRENT_USER\\Control Panel\\Desktop]",
    `"AutoColorization"=${dw(desktop.AutoColorization)}`,
    "",
    "[HKEY_CURRENT_USER\\Control Panel\\Colors]",
    ...Object.entries(colors).map(([k, v]) => `"${k}"="${v}"`),
    "",
  ];
  return lines.join("\r\n");
}

export function buildWindowsDesktop(root, tokens, banner) {
  const P = palette(tokens);
  const out = join(root, "windows", "desktop");
  const data = buildPaletteData(P);

  const files = {
    "palette.json": JSON.stringify({ _generated: banner, ...data }, null, 2) + "\n",
    "Regalia.theme": windowsThemeFile(P, data, banner),
    "regalia-colors.reg": windowsRegFile(data, banner),
  };

  let count = 0;
  for (const [rel, body] of Object.entries(files)) {
    const p = join(out, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body);
    count++;
  }
  return { count };
}
