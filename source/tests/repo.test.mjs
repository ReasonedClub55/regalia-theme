// Checks the repository itself. Run: node source/tests/repo.test.mjs   (or: npm run test:repo)
//   1. nothing private in any file, including inside the packed extensions and in image metadata
//   2. nothing private in the commits: names, email addresses, messages
//   3. every relative link, image and import in the docs and web pages points at a file that exists
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { inflateRawSync } from "node:zlib";
import { dirname, join, normalize } from "node:path";

let pass = 0, fail = 0;
const ok = (name, bad) => { if (bad.length === 0) pass++; else { fail++; console.log(`FAIL ${name}\n   ${bad.slice(0, 20).join("\n   ")}`); } };
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
let inGit = true;
try { git("rev-parse", "HEAD"); } catch { inGit = false; }
if (!inGit) { console.log("skip: not a git checkout"); process.exit(0); }

// ── what counts as private ──────────────────────────────────────────────────
const NOREPLY = /^(?:[\w.+-]+@users\.noreply\.github\.com|noreply@(?:github|anthropic)\.com)$/i;
const EMAIL_OK = [
  /^info@indiantypefoundry\.com$/,                    // Rajdhani's license
  /^regalia-theme@reasonedclub55\.github\.io$/,       // the Firefox theme's add-on ID
  /@(?:[\w-]+\.)*(?:example|test|invalid)(?:\.(?:com|org|net))?$/i,
];
const ipOk = (ip) => {
  const [a, b, c, d] = ip.split(".").map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return true;                              // a version number or a path in a drawing
  return a === 127 || a === 255 || ip === "0.0.0.0" || (a === 169 && b === 254)     // this machine, netmasks, link-local
    || (a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113);  // set aside for docs
};
const all = (re, keep = () => true, show = (m) => m[0]) => (t) => [...t.matchAll(re)].filter(keep).map(show);
const mask = (m) => `${m[0].slice(0, 12)}...`;        // never print a whole secret into a log
const RULES = {
  "links to a private chat or coding session": all(/(?:claude\.ai\/(?:code\/session|chat|share)|chatgpt\.com\/(?:c|share|codex)|chat\.openai\.com|gemini\.google\.com\/(?:app|share))[\w/-]*|\bClaude-Session:|\bsession_[0-9A-Za-z]{20,}/g, undefined, mask),
  "email addresses": all(/[\w.+-]+@(?:[\w-]+\.)+[a-z]{2,}\b/gi, (m) => !NOREPLY.test(m[0]) && !EMAIL_OK.some((re) => re.test(m[0])) && !/\.(?:png|svg|jpe?g|service|css|js)$/i.test(m[0]), mask),
  "IP addresses": all(/(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.]*\d)/g, (m) => !ipOk(m[0])),
  "home folders": all(/(?:\/home\/|\/Users\/|[A-Z]:\\+Users\\+)(?!(?:you|user|me|name|username|Public|Default)\b)[A-Za-z][\w.-]*/g),
  "keys, tokens and webhooks": all(/-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{40,}|\bsk-[A-Za-z0-9_-]{24,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}|\bxox[abprs]-[\w-]{10,}|discord(?:app)?\.com\/api\/webhooks\/\d{6,}/g, undefined, mask),
};

// ── 1. files ────────────────────────────────────────────────────────────────
// Files in a zip (vsix, xpi and zip are all zips), read from its central directory.
function unzip(b) {
  const out = [];
  let end = b.length - 22;
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) return out;
  for (let i = 0, p = b.readUInt32LE(end + 16); i < b.readUInt16LE(end + 10); i++) {
    const method = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    const name = b.toString("utf8", p + 46, p + 46 + n), start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    const raw = b.subarray(start, start + size);
    if (!name.endsWith("/")) out.push([name, method === 8 ? inflateRawSync(raw) : raw]);
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
// Text notes, camera data and dates stored inside a PNG or JPEG.
function imageNotes(b) {
  const found = [];
  if (b.toString("latin1", 1, 4) === "PNG") {
    for (let i = 8; i < b.length;) {
      const len = b.readUInt32BE(i), type = b.toString("latin1", i + 4, i + 8);
      if (["tEXt", "iTXt", "zTXt", "eXIf", "tIME"].includes(type)) found.push(type);
      i += len + 12;
    }
  } else if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length - 4 && b[i] === 0xff && b[i + 1] !== 0xda;) {
      if (b[i + 1] === 0xe1 || b[i + 1] === 0xed || b[i + 1] === 0xfe) found.push(`segment ff${b[i + 1].toString(16)}`);
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return found;
}
const tracked = git("ls-files", "-z").split("\0").filter((f) => f && existsSync(f));
const self = "source/tests/repo.test.mjs";
const hits = Object.fromEntries(Object.keys(RULES).map((k) => [k, []])), notes = [], odd = [];
function scan(name, buf) {
  if (/\.(vsix|xpi|zip)$/i.test(name)) { for (const [n, b] of unzip(buf)) scan(`${name}: ${n}`, b); return; }
  if (/\.(png|jpe?g)$/i.test(name)) { const m = imageNotes(buf); if (m.length) notes.push(`${name}: ${m.join(", ")}`); return; }
  if (/\.(woff2?|ttf|ico)$/i.test(name)) return;
  const text = buf.toString(/\.pdf$/i.test(name) ? "latin1" : "utf8");
  for (const [rule, find] of Object.entries(RULES)) for (const h of find(text)) hits[rule].push(`${name}: ${h}`);
}
for (const f of tracked) {
  if (/(^|\/)(\.env(\..*)?|\.DS_Store|Thumbs\.db|desktop\.ini|id_(rsa|ed25519).*|.*\.(pem|key|pfx|p12|log|bak|orig|rej|swp|pyc))$/i.test(f)) odd.push(f);
  if (f !== self) scan(f, readFileSync(f));
}
for (const [rule, found] of Object.entries(hits)) ok(`files: no ${rule}`, found);
ok("files: no text notes, camera data or dates in images", notes);
ok("files: no leftovers (keys, logs, backups, .env)", odd);

// ── 2. commits ──────────────────────────────────────────────────────────────
const commits = git("log", "--format=%h%x1f%ae%x1f%ce%x1f%B%x1e").split("\x1e").map((c) => c.trim().split("\x1f")).filter((c) => c.length === 4);
ok("commits: only GitHub noreply addresses", commits.flatMap(([h, a, c]) => [a, c].filter((e) => !NOREPLY.test(e)).map((e) => `${h}: ...${e.slice(e.indexOf("@"))}`)));
for (const [rule, find] of Object.entries(RULES)) ok(`commits: no ${rule} in messages`, commits.flatMap(([h, , , msg]) => find(msg).map((m) => `${h}: ${m}`)));

// ── 3. links ────────────────────────────────────────────────────────────────
const anchors = (md) => new Set([...md.matchAll(/^#{1,6} +(.+)$/gm)].map((m) => m[1].toLowerCase().replace(/<[^>]*>|[`*]/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-")));
const dead = [];
for (const f of tracked.filter((t) => /\.(md|html)$/.test(t) && !t.startsWith("apps/vscode/"))) {
  const text = readFileSync(f, "utf8"), md = f.endsWith(".md");
  const refs = md
    ? [...text.replace(/```[\s\S]*?```/g, "").matchAll(/\]\(([^)\s]+)\)|<(?:img|a|source)\b[^>]*?\b(?:src|srcset|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2])
    : [...text.matchAll(/\b(?:src|href)="([^"]+)"|\bfrom\s+"([^"]+)"|\bimport\s+"([^"]+)"|url\(["']?([^"')]+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]);
  for (const ref of refs) {
    if (/^(?:[a-z][a-z+.-]*:|\/\/)/i.test(ref)) continue;
    const [path, hash] = decodeURIComponent(ref).split("#");
    const target = path ? normalize(join(dirname(f), path)) : f;
    if (!existsSync(target)) dead.push(`${f}: ${ref}`);
    else if (hash && target.endsWith(".md") && !anchors(readFileSync(target, "utf8")).has(hash)) dead.push(`${f}: ${ref} (no such heading)`);
  }
}
ok("links: every relative link, image and import exists", dead);

console.log(`repo: ${pass} passed, ${fail} failed (${tracked.length} files, ${commits.length} commits)`);
process.exit(fail ? 1 : 0);
