#!/usr/bin/env node
// Discord kit: the three senders build the same payload, stay inside Discord's limits, and send it safely.
// Run: node source/tests/discord.test.mjs   (the PowerShell checks run when pwsh is on PATH)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tokens } from "../../web/tokens.mjs";
import { withConstants, avatarFiles, levelColors, toInt, SCRIPT_KINDS, MACHINE_KINDS, ACCENTS } from "../scripts/discord.mjs";

const root = new URL("../..", import.meta.url).pathname;
const D = join(root, "apps/discord");
let pass = 0, fail = 0;
const ok = (name, cond, info = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${info ? `: ${info}` : ""}`); } };
const read = (p) => readFileSync(join(root, p), "utf8");
const T = mkdtempSync(join(tmpdir(), "regalia-discord-test-"));
const PWSH = spawnSync("pwsh", ["-v"]).status === 0 ? "pwsh" : null;
if (!PWSH) console.log("(pwsh not found: PowerShell checks skipped)");

// ── 1. generated parts ──────────────────────────────────────────────────────
for (const [f, lang] of [["regalia-discord.sh", "sh"], ["regalia_discord.py", "py"], ["RegaliaDiscord.psm1", "ps"]]) {
  const src = read(`apps/discord/${f}`);
  ok(`${f}: constants block matches the generator`, withConstants(src, tokens, lang) === src);
}
const lc = levelColors(tokens);
ok("level colors are the brand colors", lc.ok === tokens.color.brand.green && lc.fail === tokens.color.brand.red && lc.info === tokens.color.brand.cyan && lc.warn === tokens.color.brand.yellow && lc.start === tokens.color.brand.violet);
const av = avatarFiles(tokens);
ok("an avatar for every script kind and every machine kind in every color", Object.keys(av).length === SCRIPT_KINDS.length + MACHINE_KINDS.length * ACCENTS.length);
const tokenHex = new Set([...Object.values(tokens.color.brand), ...Object.values(tokens.color.surface), ...Object.values(tokens.color.ink)].map((c) => c.toLowerCase()));
for (const [f, svg] of Object.entries(av)) {
  const p = join(D, "avatars/src", f), png = join(D, "avatars", f.replace(".svg", ".png"));
  ok(`${f}: matches the generator`, existsSync(p) && readFileSync(p, "utf8") === svg);
  const b = existsSync(png) ? readFileSync(png) : Buffer.alloc(0);
  ok(`${f.replace(".svg", ".png")}: a 256 px PNG`, b.length > 500 && b.toString("latin1", 1, 4) === "PNG" && b.readUInt32BE(16) === 256 && b.readUInt32BE(20) === 256);
  ok(`${f}: token colors only`, [...svg.matchAll(/#[0-9a-f]{6}/gi)].every((m) => tokenHex.has(m[0].toLowerCase())));
}
ok("no stray avatar PNGs", readdirSync(join(D, "avatars")).filter((f) => f.endsWith(".png")).every((f) => f.replace(".png", ".svg") in av));

// ── 2. the same payload from all three ──────────────────────────────────────
const ENV = { ...process.env, REGALIA_MACHINE: "testbox", REGALIA_MACHINE_KIND: "server", REGALIA_MACHINE_COLOR: "cyan", REGALIA_DISCORD_NOW: "2026-12-11T05:00:00Z", REGALIA_DISCORD_AVATARS: "", REGALIA_DISCORD_WEBHOOK: "", REGALIA_DISCORD_CONFIG: join(T, "none.env"), LC_ALL: "C.UTF-8" };
const shArgs = (c) => [
  "-l", c.level, "-t", c.title, ...(c.desc !== undefined ? ["-d", c.desc] : []),
  ...(c.fields || []).flatMap(([n, v]) => ["-f", `${n}=${v}`]), ...(c.wide || []).flatMap(([n, v]) => ["-F", `${n}=${v}`]),
  "-k", c.kind, "-n", c.name, ...(c.log ? ["--log", c.log, "--lines", String(c.lines ?? 15)] : []), ...(c.took !== undefined ? ["--took", String(c.took)] : []), "--dry-run"];
const run = (cmd, args, env = ENV, input) => spawnSync(cmd, args, { env, input, encoding: "utf8" });
function psRun(c, env = ENV) {
  const spec = join(T, "spec.json");
  writeFileSync(spec, JSON.stringify(c));
  const script = `$ErrorActionPreference = 'Stop'; Import-Module '${join(D, "RegaliaDiscord.psm1")}'
$c = Get-Content -Raw -Encoding UTF8 '${spec}' | ConvertFrom-Json
$p = @{ Level = $c.level; Title = $c.title; Kind = $c.kind; Name = $c.name; DryRun = $true }
if ($null -ne $c.PSObject.Properties['desc']) { $p.Description = $c.desc }
if ($c.PSObject.Properties['fields']) { $f = [ordered]@{}; foreach ($x in $c.fields) { $f[$x[0]] = $x[1] }; $p.Fields = $f }
if ($c.PSObject.Properties['wide']) { $f = [ordered]@{}; foreach ($x in $c.wide) { $f[$x[0]] = $x[1] }; $p.WideFields = $f }
if ($c.PSObject.Properties['log']) { $p.LogPath = $c.log; if ($c.PSObject.Properties['lines']) { $p.Lines = $c.lines } }
if ($c.PSObject.Properties['took']) { $p.Took = $c.took }
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Send-RegaliaDiscord @p`;
  return run(PWSH, ["-NoProfile", "-NonInteractive", "-Command", script], env);
}
const parse = (r) => { try { return JSON.parse(r.stdout); } catch { return { error: r.stderr || r.stdout }; } };
const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
const cpLen = (s) => [...s].length;

const log1 = join(T, "a.log");
writeFileSync(log1, "starting\nwarn: disk 91%\nERROR: share unreachable\n```injected```\nall done ok\n");
const longLog = join(T, "long.log");
writeFileSync(longLog, Array.from({ length: 60 }, (_, i) => `line ${i} ${"x".repeat(i % 7 === 0 ? 260 : 40)}${i % 5 === 0 ? " failed" : ""}`).join("\n") + "\n");
const CASES = {
  full: { level: "fail", title: 'Nightly "scan" failed', desc: "line1\nline2\ttab \\ back", fields: [["Host", "ok"]], wide: [["Wide", "x y"]], kind: "scan", name: "nightly-scan", log: log1, took: 754 },
  unicode: { level: "ok", title: "Sauvegarde terminée ✓ 🚀", desc: "naïve café — 日本語 🎉\u0007bell\u001bstray", kind: "backup", name: "backup", took: 45 },
  longBody: { level: "info", title: "Long body", desc: "b".repeat(4000) + "🎉".repeat(96), fields: [["a", "v".repeat(1024)], ["b", "w".repeat(1024)]], kind: "update", name: "upd" },
  long: { level: "warn", title: "T".repeat(300), desc: "d".repeat(5000) + "🎉", fields: Array.from({ length: 30 }, (_, i) => [`f${i}`, "v".repeat(i === 0 ? 2000 : 200)]), kind: "monitor", name: "n".repeat(100), took: 7322 },
  names: { level: "info", title: "Hello", kind: "network", name: "Discord-Clyde-bot" },
  empty: { level: "start", title: "Empty field", fields: [["Blank", ""]], kind: "script", name: "x" },
  bigLog: { level: "fail", title: "Long log", kind: "cron", name: "cron-job", log: longLog, lines: 50 },
  noLog: { level: "info", title: "Missing log", kind: "alert", name: "alerts", log: join(T, "nope.log") },
};
const out = {};
for (const [name, c] of Object.entries(CASES)) {
  const sh = parse(run("bash", [join(D, "regalia-discord.sh"), ...shArgs(c)]));
  const py = parse(run("python3", [join(D, "regalia_discord.py"), ...shArgs(c)]));
  out[name] = sh;
  ok(`${name}: bash builds`, !sh.error, sh.error);
  ok(`${name}: Python builds the same`, canon(py) === canon(sh), py.error || "differs");
  if (PWSH) { const ps = parse(psRun(c)); ok(`${name}: PowerShell builds the same`, canon(ps) === canon(sh), ps.error || "differs"); }
}

// ── 3. what the payload says ────────────────────────────────────────────────
const e = (n) => out[n].embeds?.[0] ?? {};
ok("full: sidebar color is the fail red", e("full").color === toInt(tokens.color.brand.red));
ok("full: who sent it, in the name and the author line", out.full.username === "TESTBOX · nightly-scan" && e("full").author.name === "/// TESTBOX // NIGHTLY-SCAN");
ok("full: avatars by script kind and machine kind + color", out.full.avatar_url.endsWith("/discord/avatars/script-scan.png") && e("full").author.icon_url.endsWith("/discord/avatars/machine-server-cyan.png"));
ok("full: tag, footer with duration, timestamp", e("full").title === '[FAIL] Nightly "scan" failed' && e("full").footer.text === "REGALIA // FAIL // TOOK 12m 34s" && e("full").timestamp === "2026-12-11T05:00:00Z");
ok("full: inline and wide fields in order", e("full").fields[0].inline === true && e("full").fields[1].inline === false && e("full").fields[2].name.startsWith("/// LOG"));
const logv = e("full").fields[2].value;
ok("log: an ansi code block, red/yellow/green by severity", logv.startsWith("```ansi\n") && logv.endsWith("\n```") && logv.includes("\u001b[31mERROR: share unreachable\u001b[0m") && logv.includes("\u001b[33mwarn") && logv.includes("\u001b[32mall done ok"));
ok("log: can't close the code block early", (logv.match(/```/g) || []).length === 2);
ok("never pings anyone", Object.values(out).every((p) => JSON.stringify(p.allowed_mentions) === '{"parse":[]}'));
ok("unicode: kept as is, control characters dropped", e("unicode").title === "[ OK ] Sauvegarde terminée ✓ 🚀" && e("unicode").description === "naïve café — 日本語 🎉bellstray");
ok("took: seconds, minutes, hours", e("unicode").footer.text.endsWith("TOOK 45s") && e("long").footer.text.endsWith("TOOK 2h 02m"));
const L = e("long");
const total = cpLen(L.title) + cpLen(L.description) + cpLen(L.footer.text) + cpLen(L.author.name) + L.fields.reduce((s, f) => s + cpLen(f.name) + cpLen(f.value), 0);
ok("long: title cut to 256 with …", cpLen(L.title) === 256 && L.title.endsWith("…"));
ok("long: values cut to 1024, never more than 25 fields", cpLen(L.fields[0].value) === 1024 && L.fields[0].value.endsWith("…") && L.fields.length <= 25);
ok("long: within 6000 characters: the body gave way, then the last fields", total <= 6000 && L.description === "…" && L.fields.length < 25 && L.fields.at(-1).name === `f${L.fields.length - 1}`, `total ${total}`);
const B = e("longBody");
const btotal = cpLen(B.title) + cpLen(B.description) + cpLen(B.footer.text) + cpLen(B.author.name) + B.fields.reduce((s, f) => s + cpLen(f.name) + cpLen(f.value), 0);
ok("long body: cut to exactly 6000, fields kept, emoji counted as one character", btotal === 6000 && B.fields.length === 2 && B.description.endsWith("…"), `total ${btotal}`);
ok("long: name cut to 80", cpLen(out.long.username) === 80);
ok("names: no 'discord' or 'clyde' in the webhook name", !/discord|clyde/i.test(out.names.username) && out.names.username === "TESTBOX · Di-scord-Cl-yde-bot");
ok("empty field gets an invisible character (Discord refuses empty ones)", e("empty").fields[0].value === "​");
ok("no description, no fields: keys left out", !("description" in e("names")) && !("fields" in e("names")));
const big = e("bigLog").fields[0].value;
ok("big log: fits one field, keeps the newest lines", cpLen(big) <= 1024 && big.includes("line 59") && !big.includes("line 10 "));
ok("missing log: says so", e("noLog").fields[0].value === "(cannot read the log)");
const ovr = parse(run("python3", [join(D, "regalia_discord.py"), "-t", "x", "--dry-run"], { ...ENV, REGALIA_DISCORD_AVATARS: "https://example.com/av/" }));
ok("REGALIA_DISCORD_AVATARS moves the avatars", ovr.avatar_url === "https://example.com/av/script-script.png");
const stdin = parse(run("bash", [join(D, "regalia-discord.sh"), "-t", "x", "-n", "y", "-d", "-", "--dry-run"], ENV, "from stdin\n\n"));
const stdinPy = parse(run("python3", [join(D, "regalia_discord.py"), "-t", "x", "-n", "y", "-d", "-", "--dry-run"], ENV, "from stdin\n\n"));
ok("-d - reads the body from stdin (bash and Python alike)", stdin.embeds?.[0].description === "from stdin" && canon(stdin) === canon(stdinPy));

// settings file: read for cron jobs, never run, and the environment wins
const conf = join(T, "discord.env");
writeFileSync(conf, `# Regalia\nREGALIA_MACHINE="from-file"\nREGALIA_MACHINE_COLOR='red'\nREGALIA_MACHINE_KIND=pi\nEVIL=$(touch ${join(T, "pwned")})\nREGALIA_MACHINE_KIND2=vm\n`);
const fileEnv = { ...ENV, REGALIA_MACHINE: "", REGALIA_MACHINE_KIND: "", REGALIA_MACHINE_COLOR: "", REGALIA_DISCORD_CONFIG: conf };
const fromFile = [parse(run("bash", [join(D, "regalia-discord.sh"), "-t", "x", "-n", "y", "--dry-run"], fileEnv)),
  parse(run("python3", [join(D, "regalia_discord.py"), "-t", "x", "-n", "y", "--dry-run"], fileEnv))];
if (PWSH) fromFile.push(parse(psRun({ level: "info", title: "x", kind: "script", name: "y" }, fileEnv)));
ok("settings file: machine, kind and color read from discord.env", fromFile.every((p) => p.username === "FROM-FILE · y" && p.embeds?.[0].author.icon_url.endsWith("machine-pi-red.png")), JSON.stringify(fromFile.map((p) => p.username || p.error)));
ok("settings file: nothing in it is run", !existsSync(join(T, "pwned")));
const envWins = parse(run("bash", [join(D, "regalia-discord.sh"), "-t", "x", "-n", "y", "--dry-run"], { ...fileEnv, REGALIA_MACHINE: "from-env" }));
ok("settings file: the environment wins", envWins.username === "FROM-ENV · y");

// ── 4. bad input ────────────────────────────────────────────────────────────
for (const [why, args] of [["no title", ["-l", "ok"]], ["bad level", ["-t", "x", "-l", "loud"]], ["bad kind", ["-t", "x", "-k", "mining"]], ["bad field", ["-t", "x", "-f", "novalue"]]]) {
  const a = run("bash", [join(D, "regalia-discord.sh"), ...args, "--dry-run"]), b = run("python3", [join(D, "regalia_discord.py"), ...args, "--dry-run"]);
  ok(`refused: ${why} (bash, Python)`, a.status === 2 && b.status === 2 && !a.stdout && !b.stdout);
}
if (PWSH) ok("refused: bad level (PowerShell)", psRun({ level: "loud", title: "x", kind: "scan", name: "n" }).status !== 0);

// ── 5. sending, to a stand-in for Discord ───────────────────────────────────
const seen = [];
let limited = 0;
const server = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    seen.push({ url: req.url, ua: req.headers["user-agent"], type: req.headers["content-type"], body });
    if (req.url.startsWith("/api/webhooks/1/ok")) { res.writeHead(204); return res.end(); }
    if (req.url.startsWith("/api/webhooks/1/limited")) {
      if (limited++ % 2 === 0) { res.writeHead(429, { "content-type": "application/json" }); return res.end('{"message":"You are being rate limited.","retry_after":0.2}'); }
      res.writeHead(204); return res.end();
    }
    res.writeHead(400, { "content-type": "application/json" }); res.end('{"message":"Invalid Form Body","code":50035}');
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/api/webhooks/1`;
const spawnP = (cmd, args, env) => new Promise((res) => {
  const p = spawn(cmd, args, { env }); let so = "", se = "";
  p.stdout.on("data", (d) => (so += d)); p.stderr.on("data", (d) => (se += d));
  p.on("close", (status) => res({ status, stdout: so, stderr: se }));
});
const sendEnv = (url, test = "1") => ({ ...ENV, REGALIA_DISCORD_WEBHOOK: url, REGALIA_DISCORD_TEST: test });
const senders = [
  ["bash", (env, args) => spawnP("bash", [join(D, "regalia-discord.sh"), ...args], env)],
  ["Python", (env, args) => spawnP("python3", [join(D, "regalia_discord.py"), ...args], env)],
];
if (PWSH) senders.push(["PowerShell", (env, args) => spawnP(PWSH, ["-NoProfile", "-NonInteractive", "-Command",
  `try { Import-Module '${join(D, "RegaliaDiscord.psm1")}'; Send-RegaliaDiscord -Level ok -Title 'Sent' -Kind backup -Name sender } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }`], env)]);
const sendArgs = ["-l", "ok", "-t", "Sent", "-k", "backup", "-n", "sender"];
const expected = canon(parse(run("python3", [join(D, "regalia_discord.py"), ...sendArgs, "--dry-run"])));
for (const [who, send] of senders) {
  seen.length = 0;
  let r = await send(sendEnv(`${base}/ok`), sendArgs);
  ok(`${who}: sends`, r.status === 0 && seen.length === 1, r.stderr);
  ok(`${who}: posts the dry-run payload as JSON, with ?wait=true and its own user agent`,
    seen[0] && canon(JSON.parse(seen[0].body)) === expected && seen[0].url.endsWith("?wait=true") && seen[0].ua === "regalia-discord" && /^application\/json/.test(seen[0].type));
  seen.length = 0; limited = 0;
  r = await send(sendEnv(`${base}/limited`), sendArgs);
  ok(`${who}: waits and retries once when rate limited`, r.status === 0 && seen.length === 2, `${r.status} ${seen.length} ${r.stderr}`);
  seen.length = 0;
  r = await send(sendEnv(`${base}/bad-secret-token`), sendArgs);
  ok(`${who}: reports Discord's error`, r.status === 1 && r.stderr.includes("HTTP 400") && r.stderr.includes("Invalid Form Body"), r.stderr);
  ok(`${who}: never prints the webhook URL`, !r.stderr.includes("secret-token") && !r.stderr.includes("127.0.0.1"));
  seen.length = 0;
  r = await send(sendEnv(`${base}/ok`, ""), sendArgs);
  ok(`${who}: refuses a URL that isn't a Discord webhook`, r.status !== 0 && seen.length === 0 && /not a Discord webhook URL/.test(r.stderr));
  r = await send(sendEnv(""), sendArgs);
  ok(`${who}: asks for REGALIA_DISCORD_WEBHOOK`, r.status !== 0 && /REGALIA_DISCORD_WEBHOOK/.test(r.stderr));
}
// a command line can be read by every user on the machine (ps), so the secret URL must not be on curl's: a stand-in
// curl notes its arguments, then runs the real one
const realCurl = spawnSync("bash", ["-c", "command -v curl"], { encoding: "utf8" }).stdout.trim(), argLog = join(T, "curl-args.txt");
mkdirSync(join(T, "bin"));
writeFileSync(join(T, "bin/curl"), `#!/usr/bin/env bash\nprintf '%s\\n' "$@" >> '${argLog}'\nexec '${realCurl}' "$@"\n`, { mode: 0o755 });
seen.length = 0;
const tricky = ["-l", "ok", "-t", 'say "hi" \\ C:\\new\\temp', "-d", 'line 1\nline 2\ttab & %s \\" caf\u00e9 \u{1F480}', "-f", 'quote="', "-k", "backup", "-n", "sender"];
const hidden = await spawnP("bash", [join(D, "regalia-discord.sh"), ...tricky], { ...sendEnv(`${base}/ok-secret-token`), PATH: `${join(T, "bin")}:${process.env.PATH}` });
const curlArgs = existsSync(argLog) ? readFileSync(argLog, "utf8") : "";
ok("bash: the webhook URL is not on curl's command line", hidden.status === 0 && curlArgs.includes("regalia-discord") && !/secret-token|api\/webhooks/.test(curlArgs), curlArgs || hidden.stderr);
ok("bash: quotes, backslashes, newlines and emoji arrive as written", seen.length === 1 && canon(JSON.parse(seen[0].body)) === canon(parse(run("python3", [join(D, "regalia_discord.py"), ...tricky, "--dry-run"]))), seen[0]?.body);
server.close();
const re = /^https:\/\/((ptb|canary)\.)?discord(app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]+$/;
ok("accepted URL shapes: discord.com, discordapp.com, ptb, canary", ["https://discord.com/api/webhooks/1/a", "https://discordapp.com/api/webhooks/1/a-_", "https://ptb.discord.com/api/webhooks/1/a", "https://canary.discord.com/api/webhooks/1/a"].every((u) => re.test(u)));
ok("PowerShell module: pure ASCII (PowerShell 5.1 safe)", /^[\x09\x0a\x0d\x20-\x7e]*$/.test(read("apps/discord/RegaliaDiscord.psm1")));
ok("same URL rule in all three", [read("apps/discord/regalia-discord.sh"), read("apps/discord/regalia_discord.py"), read("apps/discord/RegaliaDiscord.psm1")].every((s) => s.includes("((ptb|canary)\\.)?discord(app)?\\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$")));

// ── 6. docs, privacy ────────────────────────────────────────────────────────
const readme = read("apps/discord/README.md");
ok("README: the webhook goes in an environment variable, never in a file", /REGALIA_DISCORD_WEBHOOK/.test(readme) && /secret/i.test(readme));
ok("README: per-machine setup for bash, PowerShell and Python", /REGALIA_MACHINE_KIND/.test(readme) && /Import-Module/.test(readme) && /from regalia_discord import send/.test(readme));
const all = [readme, read("apps/discord/regalia-discord.sh"), read("apps/discord/regalia_discord.py"), read("apps/discord/RegaliaDiscord.psm1")].join("\n");
ok("no real webhook URL anywhere", !/discord(app)?\.com\/api\/webhooks\/\d{6,}/.test(all));
ok("no IP addresses besides the local test address", [...all.matchAll(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g)].every((m) => m[0] === "127.0.0.1"));
ok("senders are executable", ["regalia-discord.sh", "regalia_discord.py"].every((f) => (spawnSync("test", ["-x", join(D, f)]).status === 0)));

rmSync(T, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
