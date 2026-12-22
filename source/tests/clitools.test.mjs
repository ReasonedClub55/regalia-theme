// Checks for apps/cli-tools/* and the CLI-tool parts of the shell hooks. Run: node source/tests/clitools.test.mjs
// (Verified against real bat 0.24, delta 0.16, btop 1.3, ripgrep 14, jq 1.7, git 2.43 and lazygit's schema when written.)
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { xterm256, tint } from "../scripts/clitools.mjs";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

// bat: one tmTheme rule per VS Code rule, so bat/delta highlight exactly like the editor
for (const [tm, vs] of [["Regalia", "regalia"], ["Regalia Paper", "regalia-paper"]]) {
  const x = readFileSync(`apps/cli-tools/bat/${tm}.tmTheme`, "utf8");
  const v = JSON.parse(readFileSync(`apps/vscode/themes/${vs}.json`, "utf8"));
  ok(`bat ${tm}: rule count matches VS Code`, (x.match(/<key>scope<\/key>/g) || []).length === v.tokenColors.length);
  ok(`bat ${tm}: background is the editor background`, x.includes(`<string>${v.colors["editor.background"]}</string>`));
  ok(`bat ${tm}: no unescaped ampersands`, !/&(?!amp;|lt;|gt;)/.test(x));
  ok(`bat ${tm}: every color is hex`, [...x.matchAll(/<key>(?:foreground|background|caret|selection|lineHighlight)<\/key>\s*<string>([^<]*)</g)].every((m) => HEX.test(m[1])));
}

// git: parses, and every color value is hex (+ attributes)
let gitOk = true;
try { execFileSync("git", ["--version"], { stdio: "ignore" }); } catch { gitOk = false; }
if (gitOk) {
  const list = execFileSync("git", ["config", "-f", "apps/cli-tools/git/regalia.gitconfig", "--list"], { encoding: "utf8" }).trim().split("\n");
  const colors = list.filter((l) => l.startsWith("color.") && l !== "color.ui=auto");
  ok("git: config parses and defines colors", colors.length > 30, `(${colors.length})`);
  const badGit = colors.filter((l) => !l.startsWith("color.blame") && !/^[^=]+=#[0-9a-f]{6}( (bold|reverse|dim|italic|ul))*$/i.test(l));
  ok("git: color values are #rrggbb [+ attributes]", badGit.length === 0, badGit.join(" "));
  ok("git: delta uses the Regalia bat theme", list.includes("delta.regalia.syntax-theme=Regalia"));
}

// btop
const btop = readFileSync("apps/cli-tools/btop/regalia.theme", "utf8").split("\n").filter((l) => l.startsWith("theme["));
ok("btop: all theme keys hex", btop.length >= 40 && btop.every((l) => /^theme\[[a-z_]+\]="#[0-9a-f]{6}"$/.test(l)), `(${btop.length})`);

// ripgrep: colors only
const rg = readFileSync("apps/cli-tools/ripgrep/regalia.ripgreprc", "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
ok("ripgrep: only --colors flags", rg.every((l) => l.startsWith("--colors=")));

// lazygit
const lg = readFileSync("apps/cli-tools/lazygit/regalia.yml", "utf8");
ok("lazygit: sharp single borders", /^\s+border: single$/m.test(lg));
ok("lazygit: theme colors are hex", [...lg.matchAll(/\["(#[^"]+)"/g)].every((m) => HEX.test(m[1])));

// jq: 8 fields, each short enough for jq 1.7, same in both hooks
const jqSh = readFileSync("apps/terminal/shell/regalia.sh", "utf8").match(/JQ_COLORS='([^']+)'/)[1];
const jqPs = readFileSync("apps/terminal/shell/regalia.ps1", "utf8").match(/JQ_COLORS = '([^']+)'/)[1];
ok("jq: same colors in bash/zsh and PowerShell", jqSh === jqPs);
ok("jq: 8 fields, each <= 12 chars", jqSh.split(":").length === 8 && jqSh.split(":").every((f) => f.length <= 12));

// helpers
ok("xterm256: pure violet -> 165", xterm256("#c800ff") === 165 || xterm256("#c800ff") === 164, String(xterm256("#c800ff")));
ok("xterm256: grays use the gray ramp", xterm256("#888888") === 102 || (xterm256("#888888") >= 232));
ok("tint: 0 alpha is the background", tint("#ff0000", "#120c14", 0) === "#120c14");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
