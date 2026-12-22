// Regalia for CLI tools: bat, delta + git, btop, lazygit, ripgrep, jq -> apps/cli-tools/*
// Called by source/scripts/build.mjs after the VS Code themes, so bat/delta syntax colors match the editor exactly.
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
// mix a color into a background: alpha-composite, for diff tints on the terminal background
export const tint = (fg, bg, a) => toHex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));

// nearest xterm-256 color (jq 1.7 rejects 24-bit codes: they exceed its per-color length limit)
export function xterm256(hex) {
  const [r, g, b] = rgb(hex);
  const steps = [0, 95, 135, 175, 215, 255];
  const near = (v) => steps.reduce((bi, s, i) => (Math.abs(s - v) < Math.abs(steps[bi] - v) ? i : bi), 0);
  const ci = [near(r), near(g), near(b)];
  const cube = 16 + 36 * ci[0] + 6 * ci[1] + ci[2];
  const cubeRgb = ci.map((i) => steps[i]);
  const grayIdx = Math.max(0, Math.min(23, Math.round(((r + g + b) / 3 - 8) / 10)));
  const gray = 8 + grayIdx * 10;
  const d = (c) => (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
  return d(cubeRgb) <= d([gray, gray, gray]) ? cube : 232 + grayIdx;
}

const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ── bat: .tmTheme converted from the VS Code theme (same scopes, same colors) ──
function tmTheme(vs, name, uuid) {
  const c = vs.colors;
  const kv = (k, v) => `\t\t\t\t<key>${k}</key>\n\t\t\t\t<string>${xml(v)}</string>`;
  const global = {
    background: c["editor.background"], foreground: c["editor.foreground"], caret: c["editorCursor.foreground"],
    lineHighlight: c["editor.lineHighlightBackground"], selection: c["editor.selectionBackground"],
    gutter: c["editorGutter.background"], gutterForeground: c["editorLineNumber.foreground"],
    findHighlight: c["editor.findMatchBackground"], guide: c["editorIndentGuide.background1"],
    activeGuide: c["editorIndentGuide.activeBackground1"], invisibles: c["editorWhitespace.foreground"],
    // bat draws its grid, header and line numbers with these
    lineNumber: c["editorLineNumber.foreground"],
  };
  const rules = vs.tokenColors.map((r) => {
    const s = [];
    if (r.settings.foreground) s.push(kv("foreground", r.settings.foreground));
    if (r.settings.fontStyle !== undefined) s.push(kv("fontStyle", r.settings.fontStyle));
    return `\t\t<dict>\n\t\t\t<key>name</key>\n\t\t\t<string>${xml(r.name)}</string>\n\t\t\t<key>scope</key>\n\t\t\t<string>${xml(r.scope.join(", "))}</string>\n\t\t\t<key>settings</key>\n\t\t\t<dict>\n${s.join("\n")}\n\t\t\t</dict>\n\t\t</dict>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- {{banner}} -->
<plist version="1.0">
<dict>
\t<key>name</key>
\t<string>${name}</string>
\t<key>uuid</key>
\t<string>${uuid}</string>
\t<key>settings</key>
\t<array>
\t\t<dict>
\t\t\t<key>settings</key>
\t\t\t<dict>
${Object.entries(global).map(([k, v]) => kv(k, v)).join("\n")}
\t\t\t</dict>
\t\t</dict>
${rules.join("\n")}
\t</array>
</dict>
</plist>
`;
}

export function buildCliTools(root, tokens, vscode, banner) {
  const out = join(root, "apps", "cli-tools");
  let count = 0;
  const write = (rel, text) => {
    const f = join(out, rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
    count++;
  };
  const b = tokens.color.brand, s = tokens.color.surface, i = tokens.color.ink, T = tokens.terminal;

  // ── bat ──
  write("bat/Regalia.tmTheme", tmTheme(vscode.dark, "Regalia", "5c0b1d2e-7a1f-4c55-9e0a-c800ff00f0ff").replace("{{banner}}", banner));
  write("bat/Regalia Paper.tmTheme", tmTheme(vscode.paper, "Regalia Paper", "5c0b1d2e-7a1f-4c55-9e0a-6a00a000626b").replace("{{banner}}", banner));

  // ── git colors + delta ──
  const minusBg = tint(b.red, s.void, 0.16), minusEmph = tint(b.red, s.void, 0.38);
  const plusBg = tint(b.green, s.void, 0.1), plusEmph = tint(b.green, s.void, 0.26);
  write("git/regalia.gitconfig", `# ${banner}
# Regalia colors for git, plus a "regalia" feature for delta (https://github.com/dandavison/delta).
# Load it from ~/.gitconfig (the installers add this line for you):
#
#   [include]
#       path = /path/to/regalia-theme/apps/cli-tools/git/regalia.gitconfig
#
# It sets colors only. To page diffs through delta:  git config --global core.pager delta
# (the installers do that too, but only when delta is installed and you have no pager set).

[color]
	ui = auto
[color "branch"]
	current = "${b.violet}" bold
	local = "${i.muted}"
	remote = "${b.cyan}"
	upstream = "${b.cerulean}"
	plain = "${i.dim}"
[color "diff"]
	meta = "${b.violet}" bold
	frag = "${b.cyan}"
	func = "${i.dim}"
	commit = "${b.cyan}" bold
	old = "${b.red}"
	new = "${b.green}"
	whitespace = "${b.red}" reverse
	oldMoved = "${b["violet-bright"]}"
	newMoved = "${b.cerulean}"
[color "status"]
	header = "${i.dim}"
	branch = "${b.violet}" bold
	localBranch = "${b.violet}" bold
	remoteBranch = "${b.cyan}"
	nobranch = "${b.red}" bold
	added = "${b.green}"
	updated = "${b.green}"
	changed = "${b.yellow}"
	untracked = "${b.red}"
	unmerged = "${b.orange}" bold
[color "decorate"]
	HEAD = "${b.violet}" bold
	branch = "${b.cyan}"
	remoteBranch = "${b.cerulean}"
	tag = "${b.yellow}" bold
	stash = "${b.orange}"
	grafted = "${i.dim}"
[color "grep"]
	match = "${b.violet}" bold
	filename = "${b.cyan}"
	linenumber = "${i.dim}"
	separator = "${i.faint}"
	function = "${i.dim}"
[color "interactive"]
	prompt = "${b.violet}" bold
	header = "${i.dim}"
	help = "${i.dim}"
	error = "${b.red}" bold
[color "blame"]
	highlightRecent = "${i.dim},1 year ago,${i.muted},1 month ago,${b.violet}"
[color "remote"]
	hint = "${i.dim}"
	warning = "${b.yellow}"
	success = "${b.green}"
	error = "${b.red}" bold

[delta]
	features = regalia
[delta "regalia"]
	dark = true
	syntax-theme = Regalia
	true-color = always
	line-numbers = true
	line-numbers-left-format = "{nm:>4} "
	line-numbers-right-format = "{np:>4} │ "
	line-numbers-left-style = "${s.steel}"
	line-numbers-right-style = "${s.steel}"
	line-numbers-minus-style = "${b.red}"
	line-numbers-plus-style = "${b.green}"
	line-numbers-zero-style = "${i.faint}"
	minus-style = syntax "${minusBg}"
	minus-emph-style = syntax "${minusEmph}"
	minus-non-emph-style = syntax "${minusBg}"
	plus-style = syntax "${plusBg}"
	plus-emph-style = syntax "${plusEmph}"
	plus-non-emph-style = syntax "${plusBg}"
	zero-style = syntax
	whitespace-error-style = "${b.red}" reverse
	file-style = "${b.violet}" bold
	file-decoration-style = "${b.violet}" ul
	file-added-label = "[+]"
	file-removed-label = "[-]"
	file-modified-label = "[~]"
	file-renamed-label = "[>]"
	hunk-header-style = file line-number syntax
	hunk-header-decoration-style = "${s.steel}" box
	hunk-header-file-style = "${b["violet-bright"]}"
	hunk-header-line-number-style = "${b.cyan}" bold
	commit-style = "${b.cyan}" bold
	commit-decoration-style = "${b.violet}" box
	blame-palette = "${s.void} ${s.near} ${s.panel}"
	blame-code-style = syntax
	merge-conflict-begin-symbol = "◢"
	merge-conflict-end-symbol = "◤"
	merge-conflict-ours-diff-header-style = "${b.yellow}" bold
	merge-conflict-theirs-diff-header-style = "${b.cyan}" bold
	map-styles = bold purple => "${b["violet-bright"]}" "${tint(b.violet, s.void, 0.18)}", bold blue => "${b.cerulean}" "${tint(b.cerulean, s.void, 0.16)}", bold cyan => "${b.cyan}" "${tint(b.cyan, s.void, 0.14)}", bold yellow => "${b.yellow}" "${tint(b.yellow, s.void, 0.12)}"
	navigate = true
[delta "regalia-paper"]
	light = true
	syntax-theme = Regalia Paper
	minus-style = syntax "#fde8ec"
	minus-emph-style = syntax "#f7bfcb"
	plus-style = syntax "#e6f4e1"
	plus-emph-style = syntax "#bfe3b3"
	line-numbers-left-style = "#cccccc"
	line-numbers-right-style = "#cccccc"
	file-style = "#6a00a0" bold
	file-decoration-style = "#6a00a0" ul
	hunk-header-decoration-style = "#cccccc" box
	hunk-header-line-number-style = "#00626b" bold
	commit-style = "#00626b" bold
`);

  // ── btop ──
  const bt = {
    main_bg: s.void, main_fg: i.normal, title: i.white, hi_fg: b.violet, selected_bg: T.selection, selected_fg: i.white,
    inactive_fg: i.faint, graph_text: i.dim, meter_bg: s.panel, proc_misc: b.cyan, cpu_box: s.steel, mem_box: s.steel,
    net_box: s.steel, proc_box: s.steel, div_line: s.rim,
    temp_start: b.cerulean, temp_mid: b.violet, temp_end: b.red,
    cpu_start: b.cyan, cpu_mid: b.violet, cpu_end: b.red,
    free_start: tint(b.green, s.void, 0.45), free_mid: tint(b.green, s.void, 0.7), free_end: b.green,
    cached_start: tint(b.cerulean, s.void, 0.45), cached_mid: tint(b.cerulean, s.void, 0.7), cached_end: b.cerulean,
    available_start: tint(b.cyan, s.void, 0.45), available_mid: tint(b.cyan, s.void, 0.7), available_end: b.cyan,
    used_start: b["violet-deep"], used_mid: b.violet, used_end: b.red,
    download_start: tint(b.cyan, s.void, 0.35), download_mid: tint(b.cyan, s.void, 0.65), download_end: b.cyan,
    upload_start: tint(b.violet, s.void, 0.35), upload_mid: tint(b.violet, s.void, 0.65), upload_end: b["violet-bright"],
    process_start: b.cyan, process_mid: b.violet, process_end: b.red,
  };
  write("btop/regalia.theme", `# ${banner}\n# Regalia for btop. linux/install.sh copies it to ~/.config/btop/themes/ and sets color_theme = "regalia"\n# (and rounded_corners = False: Regalia is sharp).\n\n` +
    Object.entries(bt).map(([k, v]) => `theme[${k}]="${v}"`).join("\n") + "\n");

  // ── lazygit (layered under your own config via LG_CONFIG_FILE, see shell hooks) ──
  write("lazygit/regalia.yml", `# ${banner}
# Regalia for lazygit. The shell hooks load it BEFORE your own config, so anything you set wins:
#   LG_CONFIG_FILE="<this file>,<your config.yml>"
gui:
  border: single
  theme:
    activeBorderColor: ["${b.violet}", bold]
    inactiveBorderColor: ["${s.steel}"]
    searchingActiveBorderColor: ["${b.cyan}", bold]
    optionsTextColor: ["${b.cyan}"]
    selectedLineBgColor: ["${T.selection}"]
    inactiveViewSelectedLineBgColor: ["${s.raised}"]
    cherryPickedCommitFgColor: ["${b.cyan}"]
    cherryPickedCommitBgColor: ["${s.steel}"]
    markedBaseCommitFgColor: ["${b.cyan}"]
    markedBaseCommitBgColor: ["${s.steel}"]
    unstagedChangesColor: ["${b.red}"]
    defaultFgColor: ["${i.normal}"]
`);

  // ── ripgrep ──
  const rg = (hex) => rgb(hex).map((v) => "0x" + v.toString(16).padStart(2, "0")).join(",");
  write("ripgrep/regalia.ripgreprc", `# ${banner}
# Regalia colors for ripgrep. The shell hooks point RIPGREP_CONFIG_PATH here unless you set your own.
# Colors only: no search behavior is changed.
--colors=match:none
--colors=match:fg:${rg(b.violet)}
--colors=match:style:bold
--colors=path:none
--colors=path:fg:${rg(b.cyan)}
--colors=line:none
--colors=line:fg:${rg(i.dim)}
--colors=column:none
--colors=column:fg:${rg(i.dim)}
`);

  // jq: null:false:true:numbers:strings:arrays:objects:object-keys (256-color codes, see xterm256)
  const jq = [i.dim, b.orange, b.orange, b.orange, b.cerulean, i.muted, i.muted, b["violet-bright"]].map((h) => `38;5;${xterm256(h)}`).join(":");

  return { count, jq };
}
