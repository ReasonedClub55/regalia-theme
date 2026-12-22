// Regalia for the Linux desktop (Xfce first: Kali's default) -> linux/desktop/* + wallpapers/desktop/*
//   themes/Regalia/          GTK 3 theme (Adwaita-dark underneath, Regalia on top) + xfwm4 + notifications
//   themes/Regalia-xhdpi/    the same window borders at 2x for HiDPI screens
//   gtk-4.0/regalia.css      libadwaita / GTK 4 colors (imported from ~/.config/gtk-4.0/gtk.css)
//   qt/Regalia.conf          qt5ct / qt6ct palette
//   wallpapers/desktop/*.svg wallpaper sources, one per screen shape, skull from logo/skull.png
//                            (JPEGs rendered by source/scripts/render-wallpaper.cjs; the installers pick the closest shape per monitor)
// The QTerminal/Konsole and xfce4-terminal color schemes come from source/scripts/terminal.mjs.
import { writeFileSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { palette } from "./windows.mjs";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (fg, bg, a) => toHex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));

// ── xfwm4: window borders drawn as pixel art, upscaled for HiDPI ─────────────
const TH = 26, B = 2, CUT = 8, CW = 12; // title height, border, chamfer, top-right corner width
const GLYPHS = {
  close: ["##....##", ".##..##.", "..####..", "...##...", "...##...", "..####..", ".##..##.", "##....##"],
  maximize: ["########", "########", "#......#", "#......#", "#......#", "#......#", "#......#", "########"],
  "maximize-toggled": ["..######", "..######", "..#....#", "######.#", "######.#", "#....###", "#....#..", "######.."],
  hide: ["........", "........", "........", "........", "........", "........", "########", "########"],
  shade: ["........", "........", "...##...", "..####..", ".##..##.", "##....##", "........", "........"],
  "shade-toggled": ["........", "........", "##....##", ".##..##.", "..####..", "...##...", "........", "........"],
  stick: [".......#", "......##", ".....###", "....####", "...#####", "..######", ".#######", "########"],
  "stick-toggled": ["########", "########", "########", "########", "########", "########", "########", "########"],
  // the house /// mark: three 2px slashes
  menu: Array.from({ length: 8 }, (_, y) => {
    const row = Array(13).fill(".");
    for (let k = 0; k < 3; k++) { const x = 4 * k + ((7 - y) >> 1); row[x] = row[x + 1] = "#"; }
    return row.join("");
  }),
};

function xpm(name, px, scale) {
  const H = px.length * scale, W = px[0].length * scale;
  const colors = [...new Set(px.flat())];
  const keys = ".#abcdefghijklmnopqrstuvwxyz";
  const key = new Map(colors.map((c, i) => [c, keys[i]]));
  const rows = [];
  for (const r of px) {
    const line = r.map((c) => key.get(c).repeat(scale)).join("");
    for (let k = 0; k < scale; k++) rows.push(line);
  }
  const id = name.replace(/[^a-z0-9]/gi, "_");
  return `/* XPM */\nstatic char * ${id}_xpm[] = {\n"${W} ${H} ${colors.length} 1",\n` +
    colors.map((c) => `"${key.get(c)}\tc ${c === "none" ? "None" : c}",`).join("\n") + "\n" +
    rows.map((r) => `"${r}"`).join(",\n") + "\n};\n";
}

function xfwm4(P, scale) {
  const files = {};
  const grid = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y)));
  for (const state of ["active", "inactive"]) {
    const on = state === "active";
    const accent = on ? P.violet : P.steel, outer = on ? P.violet : P.steel;
    const bg = P.grid, sep = on ? P.steel : P.rim, inner = P.grid;
    const title = (x, y) => (y < 2 ? accent : y === TH - 1 ? sep : bg);
    for (let n = 1; n <= 5; n++) files[`title-${n}-${state}`] = grid(4, TH, title);
    files[`top-left-${state}`] = grid(B, TH, (x, y) => (x === 0 ? outer : title(x, y)));
    // top-right: the notched corner, cut on a 45-degree line like every Regalia panel
    files[`top-right-${state}`] = grid(CW, TH, (x, y) => {
      const d = CW - 1 - x + y;
      if (d < CUT) return "none";
      if (d < CUT + 2) return accent;
      if (x === CW - 1) return outer;
      return title(x, y);
    });
    files[`left-${state}`] = grid(B, 4, (x) => (x === 0 ? outer : inner));
    files[`right-${state}`] = grid(B, 4, (x) => (x === B - 1 ? outer : inner));
    files[`bottom-${state}`] = grid(4, B, (x, y) => (y === B - 1 ? outer : inner));
    files[`bottom-left-${state}`] = grid(B, B, (x, y) => (x === 0 || y === B - 1 ? outer : inner));
    files[`bottom-right-${state}`] = grid(B, B, (x, y) => (x === B - 1 || y === B - 1 ? outer : inner));
  }
  // buttons: TH x TH, glyph centred; states active / inactive / prelight / pressed
  for (const [btn, glyph] of Object.entries(GLYPHS)) {
    const gw = glyph[0].length, gh = glyph.length, ox = (TH - gw) >> 1, oy = 2 + ((TH - 3 - gh) >> 1);
    for (const state of ["active", "inactive", "prelight", "pressed"]) {
      const close = btn === "close";
      const accent = state === "inactive" ? P.steel : P.violet, sep = state === "inactive" ? P.rim : P.steel;
      const bg = { active: P.grid, inactive: P.grid, prelight: close ? P.red : P.raised, pressed: close ? mix(P.red, P.black, 0.75) : P.violet }[state];
      const ink = {
        active: btn === "menu" ? P.cyan : btn.endsWith("-toggled") && btn !== "maximize-toggled" ? P.violet : P.muted,
        inactive: P.faint, prelight: close ? P.black : P.bright, pressed: P.black,
      }[state];
      files[`${btn}-${state}`] = grid(TH, TH, (x, y) => {
        if (y < 2) return accent;
        if (y === TH - 1) return sep;
        const gx = x - ox, gy = y - oy;
        if (gx >= 0 && gx < gw && gy >= 0 && gy < gh && glyph[gy][gx] === "#") return ink;
        return bg;
      });
    }
  }
  const out = {};
  for (const [name, px] of Object.entries(files)) out[`${name}.xpm`] = xpm(name, px, scale);
  out.themerc = [
    "# {{banner}}",
    "# Regalia window borders: black title bar, violet top edge, notched top-right corner, square buttons.",
    `active_text_color=${P.fg}`, `inactive_text_color=${P.dim}`,
    `button_offset=${(CW - B) * scale}`, "button_spacing=0", "full_width_title=true", "maximized_offset=0",
    "show_app_icon=false", `title_horizontal_offset=${8 * scale}`,
    `title_vertical_offset_active=${scale}`, `title_vertical_offset_inactive=${scale}`,
    "title_shadow_active=false", "title_shadow_inactive=false",
    "shadow_delta_x=0", "shadow_delta_y=0", "shadow_delta_width=0", "shadow_delta_height=0", "shadow_opacity=55",
    "",
  ].join("\n");
  return out;
}

// ── GTK 3 ───────────────────────────────────────────────────────────────────
// Adwaita-dark (built into GTK) underneath for metrics; everything visible is restyled here.
// SHARP raises specificity so the zero radius beats Adwaita's more specific rules.
const SHARP = ":not(.rg-a):not(.rg-b):not(.rg-c):not(.rg-d):not(.rg-e)";
// Give every Regalia selector the SHARP boost so it beats Adwaita's state rules (:backdrop, :hover:checked, ...)
// whatever their specificity. Our own rules keep their order relative to each other.
function boost(css) {
  return css.replace(/([^{}]+)\{(?!\{)/g, (m, head) => {
    const cut = Math.max(head.lastIndexOf(";"), head.lastIndexOf("*/"));
    const pre = head.slice(0, cut + (head[cut] === "*" ? 2 : 1)), sel = head.slice(cut + (head[cut] === "*" ? 2 : 1));
    if (!sel.trim() || sel.includes("rg-a")) return m;
    const lead = sel.match(/^\s*/)[0];
    return pre + lead + sel.trim().split(/\s*,\s*/).map((x) => x + SHARP).join(", ") + " {";
  });
}
function gtk3(P) {
  const named = {
    rg_void: P.void, rg_near: P.near, rg_panel: P.panel, rg_raised: P.raised, rg_rim: P.rim, rg_steel: P.steel, rg_grid: P.grid,
    rg_fg: P.fg, rg_white: P.white, rg_black: P.black, rg_muted: P.muted, rg_soft: P.soft, rg_dim: P.dim, rg_faint: P.faint,
    rg_violet: P.violet, rg_bright: P.bright, rg_deep: P.deep, rg_cyan: P.cyan, rg_cerulean: P.cerulean,
    rg_red: P.red, rg_orange: P.orange, rg_yellow: P.yellow, rg_green: P.green, rg_sel: P.sel,
    // standard names other apps and themes look up
    theme_bg_color: P.near, theme_fg_color: P.fg, theme_base_color: P.void, theme_text_color: P.fg,
    theme_selected_bg_color: P.sel, theme_selected_fg_color: P.white,
    insensitive_bg_color: P.near, insensitive_fg_color: P.faint, insensitive_base_color: P.void,
    theme_unfocused_bg_color: P.near, theme_unfocused_fg_color: P.muted, theme_unfocused_base_color: P.void,
    theme_unfocused_text_color: P.muted, theme_unfocused_selected_bg_color: P.sel, theme_unfocused_selected_fg_color: P.white,
    borders: P.steel, unfocused_borders: P.rim, warning_color: P.yellow, error_color: P.red, success_color: P.green,
    wm_title: P.fg, wm_unfocused_title: P.dim, wm_bg: P.grid, wm_unfocused_bg: P.grid, content_view_bg: P.void,
    accent_color: P.violet, accent_bg_color: P.violet, accent_fg_color: P.black,
  };
  return boost(`/* {{banner}} */
/* Regalia GTK 3: near-black backgrounds, violet accent with black text, cyan focus, square corners. */
@import url("resource:///org/gtk/libgtk/theme/Adwaita/gtk-contained-dark.css");

${Object.entries(named).map(([k, v]) => `@define-color ${k} ${v};`).join("\n")}

/* ── sharp, flat, no glow ─────────────────────────────────────────────── */
*${SHARP} { border-radius: 0; -gtk-outline-radius: 0; text-shadow: none; -gtk-icon-shadow: none; background-image: none;
  outline-color: alpha(@rg_cyan, 0.9); outline-style: solid; outline-width: 1px; }
radio${SHARP}:not(.rg-f), radio${SHARP}:not(.rg-f):checked { border-radius: 100%; }
button${SHARP}, entry${SHARP}, headerbar${SHARP}, .titlebar${SHARP}, switch${SHARP}, notebook${SHARP} > header${SHARP},
popover${SHARP}, menu${SHARP}, .menu${SHARP}, tooltip${SHARP}, scale${SHARP} slider${SHARP}, spinbutton${SHARP} { box-shadow: none; }

/* ── base ─────────────────────────────────────────────────────────────── */
window, .background, dialog { color: @rg_fg; background-color: @rg_near; }
window:backdrop, .background:backdrop { color: @rg_muted; }
.view, view, iconview, textview text, treeview.view, list, .list, grid.view, flowbox, .content-view { color: @rg_fg; background-color: @rg_void; }
*:disabled, label:disabled { color: @rg_faint; }
label.dim-label, .dim-label { color: @rg_dim; }
separator, separator.horizontal, separator.vertical { background-color: @rg_steel; min-height: 1px; min-width: 1px; }
paned > separator, paned.horizontal > separator, paned.vertical > separator { background-color: @rg_steel; background-image: none; }
frame > border, .frame, scrolledwindow.frame, viewport.frame { border-color: @rg_steel; }
*:link, button:link, button.link, button:link > label { color: @rg_cyan; }
*:visited, button:visited, button:visited > label { color: @rg_bright; }

/* selection: deep violet + white, like the editor */
*:selected, *:selected:focus, .view:selected, .view:selected:focus, .view:selected:hover,
iconview:selected, iconview:selected:focus, treeview.view:selected, treeview.view:selected:focus,
row:selected, list row:selected, row:selected:hover, flowbox flowboxchild:selected, calendar:selected,
selection, selection:focus, entry selection, entry selection:focus, label selection, label selection:focus,
textview text selection, textview text selection:focus, .view text selection, .view text selection:focus,
spinbutton:not(.vertical) selection, spinbutton:not(.vertical) selection:focus, iconview text selection:focus
  { color: @rg_white; background-color: @rg_sel; }
row:hover, list row:hover, treeview.view:hover, .view:hover:not(:selected) { background-color: alpha(@rg_violet, 0.08); }
row:selected, list row:selected, placessidebar row:selected, stacksidebar row:selected { box-shadow: inset 3px 0 @rg_violet; }

/* ── header bars / title bars (client-side) ──────────────────────────── */
headerbar, .titlebar:not(headerbar), headerbar:backdrop, .titlebar:backdrop:not(headerbar) {
  color: @rg_fg; background-color: @rg_grid; border-color: @rg_steel; border-style: none none solid none; border-width: 0 0 1px 0; }
headerbar:backdrop, .titlebar:backdrop { color: @rg_dim; }
headerbar .title, .titlebar .title { font-weight: bold; }
headerbar .subtitle, .titlebar .subtitle { color: @rg_dim; }
decoration, .csd decoration, window.csd decoration { border-radius: 0; box-shadow: 0 0 0 1px @rg_violet, 0 6px 24px rgba(0, 0, 0, 0.7); }
decoration:backdrop, window.csd decoration:backdrop { box-shadow: 0 0 0 1px @rg_steel, 0 4px 14px rgba(0, 0, 0, 0.6); }
.maximized decoration, .fullscreen decoration, .tiled decoration { box-shadow: none; }
.solid-csd decoration { box-shadow: inset 0 0 0 1px @rg_violet; }
.csd.popup decoration, .ssd decoration { box-shadow: 0 0 0 1px @rg_steel, 0 4px 12px rgba(0, 0, 0, 0.6); }

/* ── buttons: dark purple, violet with black text when pressed ──── */
button, button.text-button, button.image-button, combobox button, spinbutton button,
headerbar button, .titlebar button, .linked > button, toolbar button, .toolbar button {
  color: @rg_fg; background-color: @rg_panel; border: 1px solid @rg_steel; }
button:hover, combobox button:hover, headerbar button:hover, .linked > button:hover, toolbar button:hover {
  color: @rg_white; background-color: @rg_raised; border-color: @rg_violet; }
button:active, button:checked, button:checked:hover, headerbar button:active, headerbar button:checked,
.linked > button:active, .linked > button:checked, toolbar button:checked, toolbar button:active, combobox button:checked {
  color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
button:checked:hover, button:active:hover { background-color: @rg_bright; border-color: @rg_bright; }
button:disabled, headerbar button:disabled, .linked > button:disabled, button:checked:disabled {
  color: @rg_faint; background-color: @rg_near; border-color: @rg_rim; }
button:backdrop:not(:checked):not(:active) { color: @rg_muted; background-color: @rg_panel; border-color: @rg_rim; }
button:checked:backdrop { color: @rg_black; background-color: @rg_deep; border-color: @rg_deep; }
button.flat, button.flat:backdrop, headerbar button.flat, .titlebar button.titlebutton, toolbar button.flat, popover button.flat,
button.sidebar-button, notebook button.flat, .inline-toolbar button.flat, actionbar button.flat {
  background-color: transparent; border-color: transparent; }
button.flat:hover, headerbar button.flat:hover, .titlebar button.titlebutton:hover, toolbar button.flat:hover, button.sidebar-button:hover {
  color: @rg_white; background-color: @rg_raised; border-color: @rg_steel; }
button.flat:checked, button.flat:active, toolbar button.flat:checked { color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
.titlebar button.titlebutton.close:hover, headerbar button.titlebutton.close:hover { color: @rg_black; background-color: @rg_red; border-color: @rg_red; }
button.suggested-action, headerbar button.suggested-action, .linked > button.suggested-action {
  color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; font-weight: bold; }
button.suggested-action:hover, headerbar button.suggested-action:hover { color: @rg_black; background-color: @rg_bright; border-color: @rg_bright; }
button.suggested-action:active, button.suggested-action:checked { color: @rg_black; background-color: @rg_deep; border-color: @rg_deep; }
button.destructive-action, headerbar button.destructive-action, .linked > button.destructive-action {
  color: @rg_black; background-color: @rg_red; border-color: @rg_red; font-weight: bold; }
button.destructive-action:hover, headerbar button.destructive-action:hover { color: @rg_black; background-color: #ff5470; border-color: #ff5470; }
button.suggested-action:disabled, button.destructive-action:disabled { color: @rg_faint; background-color: @rg_near; border-color: @rg_rim; }
button:focus, button:focus:hover { outline-color: @rg_cyan; }

/* ── text fields ─────────────────────────────────────────────────────── */
entry, spinbutton:not(.vertical), spinbutton.vertical > entry, .linked > entry, headerbar entry, toolbar entry, combobox entry {
  color: @rg_fg; background-color: @rg_void; border: 1px solid @rg_steel; caret-color: @rg_cyan; }
entry:focus, spinbutton:focus:not(.vertical), .linked > entry:focus, headerbar entry:focus, combobox entry:focus { border-color: @rg_cyan; }
entry:disabled, spinbutton:disabled { color: @rg_faint; background-color: @rg_near; border-color: @rg_rim; }
entry:backdrop, spinbutton:backdrop { border-color: @rg_rim; }
entry.error, entry.error:focus { color: @rg_red; border-color: @rg_red; }
entry.warning, entry.warning:focus { color: @rg_yellow; border-color: @rg_yellow; }
entry image, entry image.left, entry image.right { color: @rg_dim; }
entry image:hover { color: @rg_violet; }
entry progress { border-color: @rg_violet; background-color: transparent; }
entry placeholder, entry .placeholder { color: @rg_faint; }
spinbutton:not(.vertical) button { color: @rg_muted; background-color: transparent; border-style: none none none solid; border-color: @rg_steel; }
spinbutton:not(.vertical) button:hover { color: @rg_violet; background-color: @rg_raised; }
spinbutton:not(.vertical) button:active { color: @rg_black; background-color: @rg_violet; }

/* ── checks, radios, switches ────────────────────────────────────────── */
check, radio, treeview.view check, treeview.view radio {
  color: @rg_black; background-color: @rg_void; border: 1px solid @rg_steel; }
check:hover, radio:hover { border-color: @rg_violet; }
check:checked, check:indeterminate, radio:checked, radio:indeterminate,
treeview.view check:checked, treeview.view radio:checked, check:checked:hover, radio:checked:hover {
  color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
check:disabled, radio:disabled { background-color: @rg_near; border-color: @rg_rim; }
check:checked:disabled, radio:checked:disabled { color: @rg_dim; background-color: @rg_rim; border-color: @rg_rim; }
menu menuitem check, menu menuitem radio, menu menuitem check:checked, menu menuitem radio:checked,
modelbutton check, modelbutton radio { background-color: transparent; border-color: transparent; color: @rg_violet; }
menu menuitem:hover check, menu menuitem:hover radio { color: @rg_white; }
switch { color: @rg_muted; background-color: @rg_void; border: 1px solid @rg_steel; }
switch:checked { color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
switch slider, switch:hover slider { background-color: @rg_soft; border: 1px solid @rg_void; }
switch:checked slider, switch:checked:hover slider { background-color: @rg_black; border-color: @rg_violet; }
switch:disabled { background-color: @rg_near; border-color: @rg_rim; }
switch:disabled slider { background-color: @rg_rim; }

/* ── ranges ──────────────────────────────────────────────────────────── */
scale trough, progressbar trough, levelbar trough, scale fill { background-color: @rg_rim; border-color: @rg_rim; }
scale highlight, scale highlight:disabled { background-color: @rg_violet; border-color: @rg_violet; }
scale slider { background-color: @rg_fg; border: 1px solid @rg_black; }
scale slider:hover, scale slider:active { background-color: @rg_violet; border-color: @rg_black; }
scale slider:disabled { background-color: @rg_rim; }
progressbar progress { background-color: @rg_cyan; border-color: @rg_cyan; }
progressbar text { color: @rg_muted; }
levelbar block { border-color: transparent; }
levelbar block.empty { background-color: @rg_rim; }
levelbar block.filled.low, levelbar block.low { background-color: @rg_yellow; }
levelbar block.filled.high, levelbar block.high { background-color: @rg_green; }
levelbar block.full { background-color: @rg_cyan; }
scale marks, scale value { color: @rg_dim; }

/* ── notebooks (tabs): violet edge on the open tab, like VS Code ──────── */
notebook > header, notebook > header.top, notebook > header.bottom, notebook > header.left, notebook > header.right {
  background-color: @rg_grid; border-color: @rg_steel; }
notebook > header tab, notebook > header.top > tabs > tab, notebook > header.bottom > tabs > tab,
notebook > header.left > tabs > tab, notebook > header.right > tabs > tab {
  color: @rg_dim; background-color: transparent; border: none; box-shadow: none; }
notebook > header tab:hover, notebook > header.top > tabs > tab:hover, notebook > header.bottom > tabs > tab:hover {
  color: @rg_fg; background-color: @rg_near; box-shadow: none; }
notebook > header tab:checked, notebook > header.top > tabs > tab:checked, notebook > header.top > tabs > tab:checked:hover {
  color: @rg_white; background-color: @rg_void; box-shadow: inset 0 2px @rg_violet; }
notebook > header.bottom > tabs > tab:checked, notebook > header.bottom > tabs > tab:checked:hover { color: @rg_white; background-color: @rg_void; box-shadow: inset 0 -2px @rg_violet; }
notebook > header.left > tabs > tab:checked, notebook > header.left > tabs > tab:checked:hover { color: @rg_white; background-color: @rg_void; box-shadow: inset 2px 0 @rg_violet; }
notebook > header.right > tabs > tab:checked, notebook > header.right > tabs > tab:checked:hover { color: @rg_white; background-color: @rg_void; box-shadow: inset -2px 0 @rg_violet; }
notebook > header tab button.flat { color: @rg_dim; }
notebook > header tab button.flat:hover { color: @rg_black; background-color: @rg_red; border-color: @rg_red; }
notebook > stack:not(:only-child) { background-color: @rg_void; }

/* ── scrollbars ──────────────────────────────────────────────────────── */
scrollbar, scrollbar:backdrop { background-color: @rg_void; border-color: @rg_rim; }
scrollbar slider { background-color: @rg_steel; }
scrollbar slider:hover { background-color: alpha(@rg_violet, 0.6); }
scrollbar slider:hover:active, scrollbar slider:active { background-color: @rg_violet; }
scrollbar.overlay-indicator:not(.dragging):not(.hovering) slider { background-color: @rg_dim; border: 1px solid @rg_black; }
scrollbar.overlay-indicator.hovering, scrollbar.overlay-indicator.dragging { background-color: alpha(@rg_void, 0.9); }
scrolledwindow undershoot, scrolledwindow overshoot { background-image: none; background-color: transparent; }

/* ── menus, popovers, tooltips ───────────────────────────────────────── */
menubar, .menubar { color: @rg_fg; background-color: @rg_grid; box-shadow: inset 0 -1px @rg_steel; }
menubar > menuitem:hover, .menubar > menuitem:hover { color: @rg_white; background-color: @rg_raised; box-shadow: inset 0 -2px @rg_violet; }
menu, .menu, .context-menu, .csd menu, .csd .menu, .csd .context-menu {
  color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_steel; padding: 4px 0; }
menu menuitem, .menu menuitem, .context-menu menuitem { color: @rg_fg; background-color: transparent; }
menu menuitem:hover, .menu menuitem:hover, .context-menu menuitem:hover {
  color: @rg_white; background-color: @rg_sel; box-shadow: inset 3px 0 @rg_violet; }
menu menuitem:disabled, .menu menuitem:disabled { color: @rg_faint; }
menu menuitem accelerator, .menu menuitem accelerator { color: @rg_dim; }
menu menuitem:hover accelerator { color: @rg_muted; }
menu menuitem arrow, menu menuitem:hover arrow { color: @rg_dim; }
menu separator, .menu separator { background-color: @rg_steel; margin: 3px 0; }
menu > arrow, .menu > arrow { background-color: @rg_near; border-color: @rg_steel; color: @rg_dim; }
popover, popover.background, popover.menu, popover.background.menu {
  color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_steel; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6); }
popover modelbutton:hover, popover.menu modelbutton:hover { color: @rg_white; background-color: @rg_sel; }
modelbutton.flat:hover, .menuitem.button.flat:hover { color: @rg_white; background-color: @rg_sel; }
tooltip, tooltip.background, .tooltip, .tooltip.background, tooltip.background.csd {
  color: @rg_fg; background-color: @rg_grid; border: 1px solid @rg_violet; box-shadow: none; }
tooltip *, .tooltip * { color: @rg_fg; background-color: transparent; }

/* ── lists, trees, sidebars ──────────────────────────────────────────── */
treeview.view header button, treeview.view header button:backdrop, columnview > header > button {
  color: @rg_dim; background-color: @rg_grid; border-color: @rg_rim; border-style: none solid solid none; font-weight: bold; }
treeview.view header button:hover { color: @rg_fg; background-color: @rg_raised; }
treeview.view header button:active { color: @rg_black; background-color: @rg_violet; }
treeview.view.expander, treeview.view.expander:hover { color: @rg_dim; }
treeview.view.expander:selected, treeview.view.expander:selected:hover { color: @rg_white; }
treeview.view.dnd { border-color: @rg_violet; }
treeview entry, treeview entry.flat { background-color: @rg_void; border-color: @rg_cyan; }
.sidebar, sidebar, placessidebar, stacksidebar, .sidebar.view, placessidebar.sidebar, placessidebar list {
  color: @rg_fg; background-color: @rg_near; border-color: @rg_steel; }
placessidebar row image, .sidebar row image { color: @rg_dim; }
placessidebar row:selected image, .sidebar row:selected image { color: @rg_white; }
list.boxed-list, .frame list, list row.activatable:hover { background-color: alpha(@rg_violet, 0.08); }
iconview.view:selected { color: @rg_white; background-color: @rg_sel; }

/* ── bars, infobars, misc ────────────────────────────────────────────── */
toolbar, .toolbar, .inline-toolbar, searchbar, searchbar > revealer > box, actionbar > revealer > box, .search-bar {
  color: @rg_fg; background-color: @rg_near; border-color: @rg_steel; }
statusbar { color: @rg_dim; background-color: @rg_grid; }
infobar.info > revealer > box, infobar.question > revealer > box, infobar.info, infobar.question {
  color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_cyan; }
infobar.warning > revealer > box, infobar.warning { color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_yellow; }
infobar.error > revealer > box, infobar.error { color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_red; }
.app-notification, .app-notification.frame { color: @rg_fg; background-color: @rg_near; border: 1px solid @rg_violet; }
.osd, .osd.background, overlay > .osd { color: @rg_fg; background-color: alpha(@rg_grid, 0.9); border: 1px solid @rg_steel; }
calendar, calendar.view { color: @rg_fg; background-color: @rg_void; border-color: @rg_steel; }
calendar.header, calendar.button { color: @rg_muted; background-color: @rg_grid; }
calendar:indeterminate { color: @rg_faint; }
expander title > arrow, expander arrow { color: @rg_dim; }
expander title:hover > arrow { color: @rg_violet; }
.error, label.error { color: @rg_red; } .warning, label.warning { color: @rg_yellow; } .success, label.success { color: @rg_green; }
messagedialog .titlebar, messagedialog.csd .titlebar { background-color: @rg_near; border: none; }
messagedialog .dialog-action-area button, messagedialog.csd .dialog-action-area button { border-color: @rg_steel; }
filechooser .path-bar button, .path-bar button { color: @rg_muted; }
filechooser .path-bar button:checked, .path-bar button:checked { color: @rg_black; }
spinner, spinner:checked { color: @rg_cyan; }
rubberband, .rubberband, flowbox rubberband, treeview.view rubberband, .content-view rubberband {
  background-color: alpha(@rg_violet, 0.18); border: 1px solid @rg_violet; }
cursor-handle { color: @rg_cyan; }

/* ── Xfce: panel, Whisker menu, desktop icons, Thunar ────────────────── */
.xfce4-panel.background, .xfce4-panel, #XfcePanelWindow { color: @rg_fg; background-color: @rg_grid; border-color: @rg_steel; }
.xfce4-panel button, .xfce4-panel button.flat, .xfce4-panel .toggle { color: @rg_muted; background-color: transparent; border-color: transparent; }
.xfce4-panel button:hover, .xfce4-panel button.flat:hover { color: @rg_white; background-color: @rg_raised; border-color: transparent; }
.xfce4-panel button:checked, .xfce4-panel button.flat:checked, .xfce4-panel button:active {
  color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
.xfce4-panel label { color: inherit; }
#tasklist-button:checked, .tasklist button:checked { color: @rg_white; background-color: @rg_sel; box-shadow: inset 0 -2px @rg_violet; border-color: transparent; }
#whiskermenu-window, #whiskermenu-window.background { background-color: @rg_near; border: 1px solid @rg_violet; }
#whiskermenu-window treeview.view, #whiskermenu-window iconview.view, #whiskermenu-window scrolledwindow { background-color: transparent; }
#whiskermenu-window entry { background-color: @rg_void; border-color: @rg_steel; }
#whiskermenu-window entry:focus { border-color: @rg_cyan; }
#whiskermenu-window button.flat:checked, #whiskermenu-window button.radio:checked { color: @rg_black; background-color: @rg_violet; }
XfdesktopIconView.view, XfdesktopIconView.view:active { color: @rg_white; background-color: transparent; text-shadow: 0 1px 2px #000000; }
XfdesktopIconView.view:selected, XfdesktopIconView.view:active:selected { color: @rg_white; background-color: alpha(@rg_violet, 0.45); }
XfdesktopIconView.rubberband { background-color: alpha(@rg_violet, 0.18); border: 1px solid @rg_violet; }
.thunar toolbar, .thunar .standard-view, .thunar .shortcuts-pane { border-color: @rg_steel; }
.thunar statusbar { color: @rg_dim; }

/* ── LightDM GTK greeter (login screen) + xfce4-screensaver (lock screen) */
#login_window, #restart_dialog, #shutdown_dialog {
  color: @rg_fg; background-color: alpha(@rg_near, 0.94); border: 1px solid @rg_violet; box-shadow: 0 0 0 1px @rg_black, 0 10px 40px rgba(0, 0, 0, 0.8); }
#login_window #user_image { border: 1px solid @rg_steel; }
#login_window #greeting_label, #login_window label { color: @rg_fg; }
#login_window #message_label { color: @rg_yellow; }
#panel_window, #panel_window menubar { color: @rg_fg; background-color: alpha(@rg_grid, 0.88); box-shadow: inset 0 -1px @rg_steel; }
#panel_window menubar > menuitem:hover { color: @rg_white; background-color: @rg_raised; }
#login_window entry { background-color: @rg_void; }
#login_window #login_button, #login_window button.suggested-action { color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
#login_window #buttonbox_frame { background-color: @rg_grid; border-top: 1px solid @rg_steel; }
#login_window #buttonbox_frame button { color: @rg_fg; background-color: @rg_raised; border-color: @rg_steel; }
#login_window #buttonbox_frame #login_button { color: @rg_black; background-color: @rg_violet; border-color: @rg_violet; }
`);
}

// ── libadwaita / GTK 4 (user stylesheet: wins over the app theme) ──────────
function gtk4(P) {
  const c = {
    accent_color: P.bright, accent_bg_color: P.violet, accent_fg_color: P.black,
    destructive_color: "#ff5470", destructive_bg_color: P.red, destructive_fg_color: P.black,
    success_color: P.green, success_bg_color: P.green, success_fg_color: P.black,
    warning_color: P.yellow, warning_bg_color: P.yellow, warning_fg_color: P.black,
    error_color: "#ff5470", error_bg_color: P.red, error_fg_color: P.black,
    window_bg_color: P.near, window_fg_color: P.fg, view_bg_color: P.void, view_fg_color: P.fg,
    headerbar_bg_color: P.grid, headerbar_fg_color: P.fg, headerbar_border_color: P.steel,
    headerbar_backdrop_color: P.grid, headerbar_shade_color: "rgba(0, 0, 0, 0.5)", headerbar_darker_shade_color: "rgba(0, 0, 0, 0.7)",
    sidebar_bg_color: P.near, sidebar_fg_color: P.fg, sidebar_backdrop_color: P.near, sidebar_border_color: P.steel, sidebar_shade_color: "rgba(0, 0, 0, 0.4)",
    secondary_sidebar_bg_color: P.void, secondary_sidebar_fg_color: P.fg, secondary_sidebar_backdrop_color: P.void,
    secondary_sidebar_border_color: P.steel, secondary_sidebar_shade_color: "rgba(0, 0, 0, 0.4)",
    card_bg_color: P.panel, card_fg_color: P.fg, card_shade_color: "rgba(0, 0, 0, 0.45)",
    dialog_bg_color: P.near, dialog_fg_color: P.fg,
    popover_bg_color: P.near, popover_fg_color: P.fg, popover_shade_color: "rgba(0, 0, 0, 0.5)",
    thumbnail_bg_color: P.panel, thumbnail_fg_color: P.fg, shade_color: "rgba(0, 0, 0, 0.45)", scrollbar_outline_color: "rgba(0, 0, 0, 0.6)",
  };
  return `/* {{banner}} */
/* Regalia for GTK 4 / libadwaita apps. Loaded from ~/.config/gtk-4.0/gtk.css, which outranks the app theme. */
${Object.entries(c).map(([k, v]) => `@define-color ${k} ${v};`).join("\n")}

/* nothing rounded (radio dots stay round so they read as radios) */
* { border-radius: 0; }
radio, checkbutton radio, .radio { border-radius: 100%; }
window.csd, window.csd > .titlebar, window.csd > headerbar { border-radius: 0; }
window.csd { box-shadow: 0 0 0 1px ${P.violet}, 0 6px 24px rgba(0, 0, 0, 0.7); }
window.csd:backdrop { box-shadow: 0 0 0 1px ${P.steel}, 0 4px 14px rgba(0, 0, 0, 0.6); }
window.maximized, window.fullscreen, window.tiled, window.tiled-top, window.tiled-left, window.tiled-right, window.tiled-bottom { box-shadow: none; }
headerbar { box-shadow: inset 0 -1px ${P.steel}; }
selection, text selection, label > selection { background-color: ${P.sel}; color: ${P.white}; }
tooltip, tooltip.background { background-color: ${P.grid}; border: 1px solid ${P.violet}; color: ${P.fg}; }
popover > contents, popover.menu > contents { border: 1px solid ${P.steel}; }
row:selected, .navigation-sidebar > row:selected { box-shadow: inset 3px 0 ${P.violet}; }
entry:focus-within, spinbutton:focus-within, .entry:focus-within { outline-color: ${P.cyan}; }
progressbar > trough > progress { background-color: ${P.cyan}; }
`;
}

// ── Xfce notifications ──────────────────────────────────────────────────────
function notify(P) {
  return `/* {{banner}} */
/* Regalia toasts for xfce4-notifyd: violet edge, dark purple background, square corners. */
#XfceNotifyWindow { color: ${P.fg}; background-color: ${P.near}; border: 1px solid ${P.steel}; border-left: 3px solid ${P.violet}; border-radius: 0; box-shadow: none; }
#XfceNotifyWindow:hover { border-color: ${P.violet}; }
#XfceNotifyWindow label#summary { color: ${P.white}; font-weight: bold; }
#XfceNotifyWindow label#body { color: ${P.muted}; }
#XfceNotifyWindow image#icon { color: ${P.violet}; }
#XfceNotifyWindow progressbar trough { background-color: ${P.rim}; border: none; border-radius: 0; min-height: 4px; }
#XfceNotifyWindow progressbar progress { background-color: ${P.cyan}; border: none; border-radius: 0; min-height: 4px; }
#XfceNotifyWindow button { color: ${P.fg}; background-color: ${P.panel}; background-image: none; border: 1px solid ${P.steel}; border-radius: 0; box-shadow: none; text-shadow: none; }
#XfceNotifyWindow button:hover { color: ${P.black}; background-color: ${P.violet}; border-color: ${P.violet}; }
#XfceNotifyWindow.critical { border-left-color: ${P.red}; }
`;
}

// ── Qt (qt5ct / qt6ct palette) ──────────────────────────────────────────────
function qtPalette(P) {
  const argb = (hex, a = "ff") => `#${a}${hex.slice(1)}`;
  // order: WindowText Button Light Midlight Dark Mid Text BrightText ButtonText Base Window Shadow
  //        Highlight HighlightedText Link LinkVisited AlternateBase NoRole ToolTipBase ToolTipText PlaceholderText
  const row = (txt, dim) => [txt, P.panel, P.steel, P.rim, P.grid, P.raised, txt, P.white, txt, P.void, P.near, P.black,
    dim ? P.rim : P.sel, dim ? P.dim : P.white, P.cyan, P.bright, P.near, P.black, P.grid, P.fg, P.faint].map((c) => argb(c));
  return `# {{banner}}
# Regalia palette for Qt apps (QTerminal, Wireshark, ...). Use with qt5ct / qt6ct, style Fusion.
[ColorScheme]
active_colors=${row(P.fg).join(", ")}
disabled_colors=${row(P.faint, true).join(", ")}
inactive_colors=${row(P.muted).join(", ")}
`;
}

// ── wallpaper ───────────────────────────────────────────────────────────────
// One render per common screen shape, so Xfce's "zoom" never crops the frame and corner labels:
// 16:9, 16:10 (most laptops, VMware's default), 4:3 / 5:4 (VirtualBox, older VMs), 21:9.
// The first one is regalia.svg; the others are regalia-WxH.svg. Each is rendered to regalia-WxH.jpg.
export const WALLPAPERS = [[3840, 2160], [2880, 1800], [2560, 1920], [3440, 1440]];
export const wallpaperSvgName = ([w, h], i) => (i === 0 ? "regalia.svg" : `regalia-${w}x${h}.svg`);
// skull: a PNG data URI (logo/skull.png), drawn centered above the wordmark
export function wallpaperSvg(P, skull, W = 3840, H = 2160) {
  const cx = W / 2, s = H / 2160; // skull and frame scale with height
  const SH = 860 * s, SW = SH * (983 / 961);                 // logo/skull.png is 983x961
  const sy = H * 0.47 - (SH + 150 * s) / 2, ty = sy + SH + 150 * s; // skull top, wordmark baseline
  const m = 72 * s, n = 56 * s; // frame margin, notch
  const step = 96 * s;
  let lines = "";
  for (let x = step; x < W; x += step) lines += `M${x.toFixed(1)} 0V${H}`;
  for (let y = step; y < H; y += step) lines += `M0 ${y.toFixed(1)}H${W}`;
  let ticks = "";
  for (let x = step * 4; x < W - m; x += step * 4)
    for (let y = step * 4; y < H - m; y += step * 4) ticks += `M${(x - 7 * s).toFixed(1)} ${y.toFixed(1)}h${(14 * s).toFixed(1)}M${x.toFixed(1)} ${(y - 7 * s).toFixed(1)}v${(14 * s).toFixed(1)}`;
  const font = `font-family="JetBrains Mono, monospace" font-weight="700"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- {{banner}} -->
  <defs>
    <radialGradient id="glow" cx="50%" cy="46%" r="60%">
      <stop offset="0" stop-color="${P.violet}" stop-opacity=".16"/>
      <stop offset=".45" stop-color="${P.violet}" stop-opacity=".04"/>
      <stop offset="1" stop-color="${P.violet}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.grid}" stop-opacity=".0"/>
      <stop offset="1" stop-color="${P.grid}" stop-opacity=".75"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${P.void}"/>
  <path d="${lines}" stroke="${P.near}" stroke-width="${(1.5 * s).toFixed(2)}"/>
  <path d="${ticks}" stroke="${P.steel}" stroke-width="${(2 * s).toFixed(2)}"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect width="${W}" height="${H}" fill="url(#fade)"/>
  <path d="M${m} ${m}H${W - m - n}L${W - m} ${m + n}V${H - m}H${m + n}L${m} ${H - m - n}Z" fill="none" stroke="${P.violet}" stroke-opacity=".38" stroke-width="${(2 * s).toFixed(2)}"/>
  <path d="M${m} ${m + 120 * s}V${m}H${m + 120 * s}" fill="none" stroke="${P.cyan}" stroke-width="${(4 * s).toFixed(2)}"/>
  <path d="M${W - m} ${H - m - 120 * s}V${H - m}H${W - m - 120 * s}" fill="none" stroke="${P.cyan}" stroke-width="${(4 * s).toFixed(2)}"/>
  <image href="${skull}" x="${(cx - SW / 2).toFixed(1)}" y="${sy.toFixed(1)}" width="${SW.toFixed(1)}" height="${SH.toFixed(1)}"/>
  <text x="${cx}" y="${ty.toFixed(1)}" ${font} font-size="${(64 * s).toFixed(1)}" letter-spacing="${(44 * s).toFixed(1)}" text-anchor="middle" fill="${P.muted}"><tspan fill="${P.cyan}" letter-spacing="${(4 * s).toFixed(1)}">///</tspan><tspan dx="${(40 * s).toFixed(1)}">REGALIA</tspan></text>
  <text x="${m + 40 * s}" y="${H - m - 40 * s}" ${font} font-size="${(26 * s).toFixed(1)}" letter-spacing="${(8 * s).toFixed(1)}" fill="${P.faint}">SYS // VOID-${P.void.slice(1).toUpperCase()} // SIGNAL-${P.violet.slice(1).toUpperCase()}</text>
  <text x="${W - m - 40 * s}" y="${m + 64 * s}" ${font} font-size="${(26 * s).toFixed(1)}" letter-spacing="${(8 * s).toFixed(1)}" text-anchor="end" fill="${P.faint}"><tspan fill="${P.violet}">&#9698;</tspan> ONLINE</text>
</svg>
`;
}

export function buildDesktop(root, tokens, banner) {
  const P = palette(tokens);
  const files = {};
  // fresh generated theme dirs so renamed/removed images never linger
  for (const d of ["themes/Regalia", "themes/Regalia-xhdpi"]) rmSync(join(root, "linux/desktop", d), { recursive: true, force: true });
  files["themes/Regalia/index.theme"] = `# {{banner}}
[Desktop Entry]
Type=X-GNOME-Metatheme
Name=Regalia
Comment=Black and violet, with square corners
Encoding=UTF-8

[X-GNOME-Metatheme]
GtkTheme=Regalia
MetacityTheme=Regalia
IconTheme=Adwaita
CursorTheme=Adwaita
ButtonLayout=menu:minimize,maximize,close
`;
  files["themes/Regalia/gtk-3.0/gtk.css"] = gtk3(P);
  // GTK silently drops a property that names an undefined color: fail the build instead
  const css = files["themes/Regalia/gtk-3.0/gtk.css"];
  const defined = new Set([...css.matchAll(/@define-color (\w+)/g)].map((m) => m[1]));
  const missing = [...new Set([...css.matchAll(/@(\w+)/g)].map((m) => m[1]))].filter((n) => !defined.has(n) && !["import", "define"].includes(n));
  if (missing.length) throw new Error("gtk.css uses undefined colors: " + missing.join(", "));
  files["themes/Regalia/gtk-3.0/gtk-dark.css"] = `/* {{banner}} */\n@import url("gtk.css");\n`;
  files["themes/Regalia/xfce-notify-4.0/gtk.css"] = notify(P);
  for (const [f, body] of Object.entries(xfwm4(P, 1))) files[`themes/Regalia/xfwm4/${f}`] = body;
  for (const [f, body] of Object.entries(xfwm4(P, 2))) files[`themes/Regalia-xhdpi/xfwm4/${f}`] = body;
  files["themes/Regalia-xhdpi/index.theme"] = `# {{banner}}\n[Desktop Entry]\nType=X-GNOME-Metatheme\nName=Regalia-xhdpi\nComment=Regalia window borders at 2x for HiDPI screens\nEncoding=UTF-8\n`;
  files["gtk-4.0/regalia.css"] = gtk4(P);
  files["qt/Regalia.conf"] = qtPalette(P);
  const skull = "data:image/png;base64," + readFileSync(join(root, "logo/skull.png")).toString("base64");
  WALLPAPERS.forEach((size, i) => { files[`wallpapers/desktop/${wallpaperSvgName(size, i)}`] = wallpaperSvg(P, skull, ...size); });
  let count = 0;
  for (const [rel, body] of Object.entries(files)) {
    const p = rel.startsWith("wallpapers/") ? join(root, rel) : join(root, "linux/desktop", rel);
    mkdirSync(dirname(p), { recursive: true });
    // XPMs stay byte-for-byte pixel data: no banner line inside
    writeFileSync(p, rel.endsWith(".xpm") ? body : body.replace("{{banner}}", banner));
    count++;
  }
  return { count, palette: P };
}
