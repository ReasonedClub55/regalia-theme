// Checks for the VS Code extension (apps/vscode/). Run: node source/tests/vscode.test.mjs   (or: npm run test:vscode)
// Theme color keys were checked against VS Code's documented theme-color reference when written.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };

// minimal zip reader (central directory -> entries)
function unzip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    files[name] = method === 8 ? inflateRawSync(data) : data;
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

// WCAG contrast
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const vsix = unzip(readFileSync("apps/vscode/regalia-theme.vsix"));
const pkg = JSON.parse(readFileSync("apps/vscode/package.json", "utf8"));
ok("vsix: package.json matches apps/vscode/package.json", vsix["extension/package.json"] && JSON.parse(vsix["extension/package.json"]).version === pkg.version);

for (const { label, path } of pkg.contributes.themes) {
  const file = "apps/vscode/" + path.replace("./", "");
  const src = readFileSync(file, "utf8");
  const t = JSON.parse(src);
  ok(`${label}: vsix is up to date (run npm run vscode:package)`, vsix["extension/" + path.replace("./", "")]?.toString("utf8") === src);
  ok(`${label}: name matches contribution`, t.name === label);
  const bad = Object.entries(t.colors).filter(([, v]) => !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v));
  ok(`${label}: all colors are #rrggbb[aa]`, bad.length === 0, JSON.stringify(bad));
  const c = t.colors, bg = c["editor.background"];
  const syn = Object.fromEntries(t.tokenColors.map((r) => [r.name, r.settings.foreground]));
  const need = [
    ["editor text", c["editor.foreground"], bg, 7],
    ["comments", syn["Comments"], bg, 4.5],
    ["strings", syn["Strings"], bg, 4.5],
    ["functions", syn["Functions & methods"], bg, 4.5],
    ["keywords", syn["Keywords & control flow"], bg, 4.5],
    ["types", syn["Types, classes, interfaces"], bg, 4.5],
    ["numbers", syn["Numbers, booleans, constants"], bg, 4.5],
    ["status bar", c["statusBar.foreground"], c["statusBar.background"], 4.5],
    ["buttons", c["button.foreground"], c["button.background"], 4.5],
    ["side bar", c["sideBar.foreground"], c["sideBar.background"], 4.5],
    ["active tab", c["tab.activeForeground"], c["tab.activeBackground"], 7],
  ];
  for (const [what, fg, back, min] of need) {
    const r = contrast(fg.slice(0, 7), back.slice(0, 7));
    ok(`${label}: ${what} contrast >= ${min}`, r >= min, `(${fg} on ${back} = ${r.toFixed(2)})`);
  }
  ok(`${label}: strings and functions are different colors`, syn["Strings"] !== syn["Functions & methods"]);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
