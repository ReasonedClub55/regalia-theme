// Regalia for the Helix editor -> apps/cli-tools/helix/{regalia,regalia_paper}.toml
// Built from the same palettes as the VS Code themes, so code looks the same in both editors.
// Helix has no transparency: the see-through colors VS Code uses (selection, find matches, inlay hint
// backgrounds) are blended into the background here.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { darkPalette, paperPalette } from "./vscode.mjs";
import { tint } from "./clitools.mjs";

// every color the theme uses, by role: the [palette] table of the theme file
export function helixPalette(p) {
  const dark = p.type === "dark";
  return {
    bg: p.bg, "bg-alt": p.bgAlt, panel: p.panel, raised: p.raised, rim: p.rim, steel: p.steel,
    fg: p.fg, strong: p.strong, muted: p.muted, soft: p.soft, dim: p.dim, faint: p.faint, "on-accent": p.onAccent,
    accent: p.accent, "accent-bright": p.accentHover, info: p.info, link: p.link,
    success: p.success, warning: p.warning, failure: p.failure, danger: p.danger,
    // modes, when editor.color-modes is on: normal cyan (the terminal cursor), insert violet, select blue
    "mode-normal": p.info, "mode-insert": p.accent, "mode-select": p.syn.string,
    cursor: p.cursor, "cursor-secondary": tint(p.cursor, p.bg, 0.45),
    selection: dark ? p.selection : tint(p.accent, p.bg, 0.16),
    "selection-secondary": tint(p.accent, p.bg, dark ? 0.16 : 0.08),
    "match-bg": tint(p.info, p.bg, dark ? 0.16 : 0.12),
    "line-bg": dark ? p.bgAlt : "#f6f0fa",
    "inlay-bg": tint(p.panel, p.bg, 0.7),
    "linenr": dark ? p.faint : "#a0a0a0",
    whitespace: tint(dark ? p.faint : p.steel, p.bg, 0.6),
    "frame-bg": tint(p.warning, p.bg, dark ? 0.16 : 0.12),
    "tabstop-bg": tint(p.accent, p.bg, dark ? 0.18 : 0.1),
    // syntax, exactly as in VS Code
    keyword: p.syn.keyword, func: p.syn.func, string: p.syn.string, type: p.syn.type, property: p.syn.property,
    value: p.syn.value, comment: p.syn.comment, punct: p.syn.punct, operator: p.syn.operator, tag: p.syn.tag,
    regex: p.syn.regex, escape: p.syn.escape, variable: p.syn.variable, param: p.syn.param, attr: p.syn.attr,
    heading: p.syn.heading,
  };
}

// scope -> style, using palette names
export function helixStyles() {
  const st = (fg, more = {}) => ({ ...(fg && { fg }), ...more });
  const it = (fg) => st(fg, { modifiers: ["italic"] });
  const bold = (fg) => st(fg, { modifiers: ["bold"] });
  const curl = (color) => ({ underline: { color, style: "curl" } });
  return {
    // ── syntax ──
    attribute: it("attr"),
    type: st("type"),
    "type.builtin": it("type"),
    "type.parameter": it("property"),
    "type.enum.variant": st("value"),
    constructor: st("type"),
    constant: st("value"),
    "constant.character": st("string"),
    "constant.character.escape": st("escape"),
    string: st("string"),
    "string.regexp": st("regex"),
    "string.special": st("escape"),
    "string.special.path": st("string", { underline: { style: "line" } }),
    "string.special.url": st("link", { underline: { style: "line" } }),
    "string.special.symbol": st("value"),
    comment: it("comment"),
    "comment.unused": st("comment"),
    variable: st("variable"),
    "variable.builtin": it("keyword"),
    "variable.parameter": it("param"),
    "variable.other.member": st("property"),
    "variable.other.member.private": it("property"),
    label: st("tag"),
    punctuation: st("punct"),
    "punctuation.special": st("keyword"),
    keyword: st("keyword"),
    operator: st("operator"),
    function: st("func"),
    tag: st("tag"),
    namespace: st("type"),
    special: bold("accent-bright"), // also the matched letters in pickers
    embedded: st("variable"),
    "markup.heading": bold("heading"),
    "markup.list": st("accent"),
    "markup.bold": bold("strong"),
    "markup.italic": it("fg"),
    "markup.strikethrough": st("dim", { modifiers: ["crossed_out"] }),
    "markup.link.url": st("link", { underline: { style: "line" } }),
    "markup.link.label": st("property"),
    "markup.link.text": st("link"),
    "markup.quote": it("dim"),
    "markup.raw": st("string"),
    "diff.plus": st("success"),
    "diff.minus": st("danger"),
    "diff.delta": st("warning"),
    "diff.delta.moved": st("info"),
    "diff.delta.conflict": st("failure"),

    // ── editor ──
    "ui.background": { bg: "bg" },
    "ui.background.separator": st("rim"),
    "ui.text": st("fg"),
    "ui.text.focus": st("strong", { bg: "panel", modifiers: ["bold"] }),
    "ui.text.inactive": st("dim"),
    "ui.text.info": st("muted"),
    "ui.text.directory": st("info"),
    "ui.text.symlink": st("accent-bright"),
    "ui.cursor": st("fg", { bg: "cursor-secondary" }),
    "ui.cursor.primary": st("on-accent", { bg: "cursor" }),
    "ui.cursor.match": st("info", { bg: "match-bg", modifiers: ["bold"] }),
    "ui.cursor.primary.normal": st("on-accent", { bg: "mode-normal" }),
    "ui.cursor.primary.insert": st("on-accent", { bg: "mode-insert" }),
    "ui.cursor.primary.select": st("on-accent", { bg: "mode-select" }),
    "ui.cursorline.primary": { bg: "line-bg" },
    "ui.cursorline.secondary": { bg: "line-bg" },
    "ui.cursorcolumn.primary": { bg: "line-bg" },
    "ui.cursorcolumn.secondary": { bg: "line-bg" },
    "ui.selection": { bg: "selection-secondary" },
    "ui.selection.primary": { bg: "selection" },
    "ui.highlight": { bg: "match-bg" },
    "ui.highlight.frameline": { bg: "frame-bg" },
    "ui.linenr": st("linenr"),
    "ui.linenr.selected": bold("info"),
    "ui.gutter": { bg: "bg" },
    "ui.gutter.selected": { bg: "line-bg" },
    "ui.statusline": st("muted", { bg: "panel" }),
    "ui.statusline.inactive": st("dim", { bg: "bg-alt" }),
    "ui.statusline.separator": st("rim"),
    "ui.statusline.normal": st("on-accent", { bg: "mode-normal", modifiers: ["bold"] }),
    "ui.statusline.insert": st("on-accent", { bg: "mode-insert", modifiers: ["bold"] }),
    "ui.statusline.select": st("on-accent", { bg: "mode-select", modifiers: ["bold"] }),
    "ui.bufferline": st("dim", { bg: "bg-alt" }),
    "ui.bufferline.active": st("strong", { bg: "bg", underline: { color: "accent", style: "line" } }),
    "ui.bufferline.background": { bg: "bg-alt" },
    "ui.popup": st("fg", { bg: "bg-alt" }),
    "ui.popup.info": st("fg", { bg: "bg-alt" }),
    "ui.picker.header": { bg: "bg-alt" },
    "ui.picker.header.column": st("muted"),
    "ui.picker.header.column.active": st("accent-bright", { modifiers: ["bold", "underlined"] }),
    "ui.window": st("rim"),
    "ui.help": st("fg", { bg: "bg-alt" }),
    "ui.menu": st("fg", { bg: "bg-alt" }),
    "ui.menu.selected": st("strong", { bg: "selection" }),
    "ui.menu.scroll": st("steel", { bg: "bg-alt" }),
    "ui.virtual.ruler": { bg: "bg-alt" },
    "ui.virtual.whitespace": st("whitespace"),
    "ui.virtual.indent-guide": st("rim"),
    "ui.virtual.inlay-hint": st("dim", { bg: "inlay-bg" }),
    "ui.virtual.inlay-hint.parameter": st("dim", { bg: "inlay-bg", modifiers: ["italic"] }),
    "ui.virtual.inlay-hint.type": st("dim", { bg: "inlay-bg", modifiers: ["italic"] }),
    "ui.virtual.wrap": st("faint"),
    "ui.virtual.jump-label": st("warning", { modifiers: ["bold"] }),
    "ui.debug.breakpoint": st("danger"),
    "ui.debug.active": st("warning"),
    error: st("danger"),
    warning: st("warning"),
    info: st("info"),
    hint: st("accent-bright"),
    "diagnostic.error": curl("danger"),
    "diagnostic.warning": curl("warning"),
    "diagnostic.info": curl("info"),
    "diagnostic.hint": { underline: { color: "accent-bright", style: "dotted" } },
    "diagnostic.unnecessary": { modifiers: ["dim"] },
    "diagnostic.deprecated": { modifiers: ["crossed_out"] },
    tabstop: { bg: "tabstop-bg", modifiers: ["italic"] },
  };
}

// ── TOML out ──
const q = (s) => JSON.stringify(s); // TOML basic strings: the same escapes as JSON for these values
function val(v) {
  if (typeof v === "string") return q(v);
  if (Array.isArray(v)) return `[${v.map(val).join(", ")}]`;
  return `{ ${Object.entries(v).map(([k, x]) => `${k} = ${val(x)}`).join(", ")} }`;
}
export function helixTheme(p, name, banner) {
  const pal = helixPalette(p);
  const styles = helixStyles();
  const width = Math.max(...Object.keys(styles).map((k) => q(k).length));
  const lines = [
    `# Regalia${p.type === "light" ? " Paper" : ""} for Helix: ${name}.toml`,
    `# ${banner}`,
    `# Use it: copy this file into ~/.config/helix/themes/ (%AppData%\\helix\\themes\\ on Windows) and put`,
    `#   theme = "${name}"`,
    `# at the top of config.toml. For mode colors in the status line and cursor, add  color-modes = true  under [editor].`,
    "",
    ...Object.entries(styles).map(([k, v]) => `${q(k).padEnd(width)} = ${val(v)}`),
    "",
    "[palette]",
    ...Object.entries(pal).map(([k, v]) => `${k.padEnd(20)} = ${q(v)}`),
    "",
  ];
  return lines.join("\n");
}

export function buildHelix(root, tokens, banner) {
  const out = join(root, "apps", "cli-tools", "helix");
  mkdirSync(out, { recursive: true });
  const files = { "regalia.toml": helixTheme(darkPalette(tokens), "regalia", banner), "regalia_paper.toml": helixTheme(paperPalette(tokens), "regalia_paper", banner) };
  for (const [f, text] of Object.entries(files)) writeFileSync(join(out, f), text);
  return { count: Object.keys(files).length };
}
