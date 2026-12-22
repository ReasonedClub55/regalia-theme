// Checks for apps/terminal/fastfetch/*.jsonc. Run: node source/tests/fastfetch.test.mjs   (or: npm run test:fastfetch)
// Schema validation against fastfetch's json_schema.json was done when these were written; this guards the
// things a rebuild could break: valid JSON, logo size, gradient colors, ASCII-only plain variant.
import { readFileSync } from "node:fs";
import { LOGO_W, LOGO_H, BLOCKS_W, BLOCKS_H } from "../scripts/fastfetch.mjs";

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name}\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`); }
};
const load = (f) => JSON.parse(readFileSync(f, "utf8").split("\n").filter((l) => !l.startsWith("//")).join("\n"));
const SGR = /^(1;)?38;2;\d{1,3};\d{1,3};\d{1,3}$/;

for (const variant of ["regalia", "regalia-plain"]) {
  const c = load(`apps/terminal/fastfetch/${variant}.jsonc`);
  const rows = c.logo.source.split("\n");
  const vis = (r) => [...r.replace(/\x1b\[[0-9;]*m/g, "")].length;
  eq(`${variant}: raw logo declares its size`, [c.logo.type, c.logo.width, c.logo.height], ["data-raw", LOGO_W, LOGO_H]);
  eq(`${variant}: logo has ${LOGO_H} rows`, rows.length, LOGO_H);
  eq(`${variant}: skull rows all ${LOGO_W} cells`, rows.slice(0, -2).every((r) => vis(r) === LOGO_W), true);
  eq(`${variant}: wordmark fits`, vis(rows.at(-1)) <= LOGO_W && rows.at(-1).includes("R E G A L I A"), true);
  const codes = [...c.logo.source.matchAll(/\x1b\[([0-9;]*)m/g)].map((m) => m[1]).filter((x) => x !== "0");
  eq(`${variant}: logo colors are 24-bit SGR`, codes.length > 100 && codes.every((v) => SGR.test(v)), true);
  eq(`${variant}: every skull row resets color`, rows.slice(0, -2).every((r) => r.endsWith("\x1b[0m")), true);
  const rgbs = codes.map((x) => x.split(";").slice(-3).map(Number));
  eq(`${variant}: gradient spans magenta to gold`, rgbs.some(([r, g]) => r > 170 && g < 40) && rgbs.some(([r, g, b]) => r > 190 && g > 150 && g < 190 && b < 70), true);
  eq(`${variant}: key/output colors are 24-bit SGR`, Object.values(c.display.color).every((v) => SGR.test(v)), true);
  const types = c.modules.map((m) => (typeof m === "string" ? m : m.type));
  for (const t of ["title", "os", "localip", "command", "memory", "disk", "colors"]) eq(`${variant}: has ${t}`, types.includes(t), true);
  eq(`${variant}: starts with a blank line, next to the logo and above the text`, [types[0], c.logo.padding.top], ["break", 2]);
  const vpn = c.modules.filter((m) => m.key === "VPN");
  eq(`${variant}: one VPN line per OS family`, vpn.map((m) => m.condition), [{ "!system": "Windows" }, { system: "Windows" }]);
  // fastfetch runs this through `cmd /c` and re-quotes it: any " or $ in the text gets mangled (the script was printed
  // as text with its $variables blanked). So: -EncodedCommand only, nothing cmd could touch, and it decodes to vpn-windows.ps1.
  const m = vpn[1].text.match(/^powershell -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand ([A-Za-z0-9+/=]+)$/);
  eq(`${variant}: Windows VPN line is a bare -EncodedCommand (no quotes, $, %, ^, &, |, <, >)`, !!m && !/["$%^&|<>]/.test(vpn[1].text), true);
  eq(`${variant}: Windows VPN line fits cmd's 8191-char limit`, vpn[1].text.length < 8000, true);
  const ps1 = readFileSync("apps/terminal/fastfetch/vpn-windows.ps1", "utf8").split("\n").filter((l) => !l.startsWith("#")).join("\n");
  eq(`${variant}: encoded VPN script is vpn-windows.ps1`, m && Buffer.from(m[1], "base64").toString("utf16le") + "\n", ps1);
  eq(`${variant}: Windows VPN check skips the slow CIM cmdlets and link-local addresses`, !/Get-NetAdapter|Get-NetIPAddress|Get-VpnConnection/.test(ps1) && ps1.includes("NetworkInterface]::GetAllNetworkInterfaces()") && ps1.includes("169.254."), true);
  const keys = c.modules.filter((m) => m.key).map((m) => m.key.replace(/\{.*\}/, "").trim());
  eq(`${variant}: keys fit key width`, keys.every((k) => k.length <= c.display.key.width), true);
}
const plain = readFileSync("apps/terminal/fastfetch/regalia-plain.jsonc", "utf8");
const nonAscii = [...new Set([...plain].filter((ch) => ch.charCodeAt(0) > 127))];
eq("plain: pure ASCII", nonAscii, []);
const full = load("apps/terminal/fastfetch/regalia.jsonc");
eq("full: skull drawn in braille", /[\u2801-\u28ff]/.test(full.logo.source), true);
const ansi = readFileSync("apps/terminal/fastfetch/regalia-skull.ansi", "utf8");
eq("regalia-skull.ansi matches the logo", ansi, full.logo.source + "\n");

// ── block-art skull: regalia-blocks.jsonc (REGALIA_FETCH_LOGO=blocks) ─────────
{
  const b = load("apps/terminal/fastfetch/regalia-blocks.jsonc");
  const main = load("apps/terminal/fastfetch/regalia.jsonc");
  const rows = b.logo.source.split("\n");
  const vis = (r) => [...r.replace(/\x1b\[[0-9;]*m/g, "")].length;
  eq("blocks: raw logo declares its size", [b.logo.type, b.logo.width, b.logo.height], ["data-raw", BLOCKS_W, BLOCKS_H]);
  eq("blocks: 48x23 art plus blank row and wordmark", [BLOCKS_W, rows.length], [48, 25]);
  eq("blocks: art rows all 48 cells", rows.slice(0, -2).every((r) => vis(r) === 48), true);
  eq("blocks: every art row resets color (no background bleeding into the info)", rows.slice(0, -2).every((r) => !r.includes("\x1b") || r.endsWith("\x1b[0m")), true);
  eq("blocks: wordmark fits", vis(rows.at(-1)) <= 48 && rows.at(-1).includes("R E G A L I A"), true);
  eq("blocks: same layout as regalia.jsonc apart from the logo", JSON.stringify({ ...b, logo: 0 }), JSON.stringify({ ...main, logo: 0 }));
  eq("regalia-blocks.ansi matches the logo", readFileSync("apps/terminal/fastfetch/regalia-blocks.ansi", "utf8"), b.logo.source + "\n");
  const sh = readFileSync("apps/terminal/start-fastfetch.sh", "utf8");
  eq("start-fastfetch.sh: REGALIA_FETCH_LOGO=blocks picks it, REGALIA_PLAIN still wins", /REGALIA_FETCH_LOGO:-\}" = blocks \] && config=regalia-blocks\.jsonc\n\[ "\$\{REGALIA_PLAIN/.test(sh), true);
  const ps = readFileSync("apps/terminal/start-fastfetch.ps1", "utf8");
  eq("start-fastfetch.ps1: plain first, then blocks", /REGALIA_PLAIN -eq '1'\) \{ 'regalia-plain\.jsonc' \} elseif \(\$env:REGALIA_FETCH_LOGO -eq 'blocks'\) \{ 'regalia-blocks\.jsonc' \}/.test(ps), true);
  for (const f of ["apps/terminal/shell/regalia.sh", "apps/terminal/shell/regalia.ps1"])
    eq(`${f}: fastfetch function knows the blocks logo`, readFileSync(f, "utf8").includes("regalia-blocks.jsonc"), true);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
