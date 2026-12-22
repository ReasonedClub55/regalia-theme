// Regalia fastfetch configs (apps/terminal/fastfetch/*.jsonc), built from the token palette.
// Built as objects and serialized, so the shell snippets inside never need hand-escaping.
import { readFileSync } from "node:fs";

// ── logo: the Regalia skull in braille dots, one 24-bit color per column (the gradient) ──
// Source: logo/skull-braille.json (dot masks in U+2800 bit order + column colors).
// Printed as a raw ANSI logo ("data-raw"), so fastfetch needs its width and height.
const ART = JSON.parse(readFileSync(new URL("../../logo/skull-braille.json", import.meta.url), "utf8"));
export const LOGO_W = ART.rows[0].length; // cells per logo row
export const LOGO_H = ART.rows.length + 2; // skull rows, a blank row, the wordmark

// Alternate logo: the same skull as solid block art (logo/skull-blocks.ansi, 24-bit color, made with chafa).
// Pick it with REGALIA_FETCH_LOGO=blocks; the shell hooks and start-fastfetch then load regalia-blocks.jsonc.
const BLOCKS = readFileSync(new URL("../../logo/skull-blocks.ansi", import.meta.url), "utf8").replace(/\n+$/, "").split("\n");
const visible = (s) => [...s.replace(/\x1b\[[0-9;]*m/g, "")].length;
export const BLOCKS_W = Math.max(...BLOCKS.map(visible));
export const BLOCKS_H = BLOCKS.length + 2;

function wordmark(width, sgr) {
  const E = (code) => `\x1b[${code}m`;
  const word = "/// R E G A L I A", pad = " ".repeat(Math.floor((width - word.length) / 2));
  return pad + E(sgr("cyan", true)) + "///" + E(0) + E(sgr("dim")) + word.slice(3) + E(0);
}

export function blockRows(sgr) {
  return [...BLOCKS, "", wordmark(BLOCKS_W, sgr)];
}

// ASCII stand-in for one 2x4 braille cell (plain variant): pick by how many dots and where they sit
function asciiCell(v) {
  const n = v.toString(2).replace(/0/g, "").length;
  if (!n) return " ";
  if (n >= 7) return "#";
  if (n >= 5) return "%";
  const top = v & 0x1b, bottom = v & 0xe4;   // dot rows 0-1 vs 2-3
  const left = v & 0x47, right = v & 0xb8;   // dot column 0 vs 1
  if (top && bottom) return left && right ? ":" : "|";
  if (n >= 3) return top ? "\"" : "=";
  return top ? "'" : ".";
}

export function skullRows(plain, sgr) {
  const E = (code) => `\x1b[${code}m`;
  const rows = ART.rows.map((row) => {
    let out = "", cur = "";
    row.forEach((v, c) => {
      if (!v) { out += " "; return; }
      const code = "38;2;" + ART.colors[c].join(";");
      if (code !== cur) { out += E(code); cur = code; }
      out += plain ? asciiCell(v) : String.fromCodePoint(0x2800 + v);
    });
    return out + E(0);
  });
  rows.push("");
  rows.push(wordmark(LOGO_W, sgr));
  return rows;
}

export function vpnWindowsScript(P, rgb) { return buildFastfetch(P, rgb, false, true); }

export function buildFastfetch(P, rgb, plain, scriptOnly, logo = "braille") {
  const sgr = (name, bold) => (bold ? "1;" : "") + "38;2;" + rgb(P[name]).join(";");
  const esc = (name, bold) => `\\033[${sgr(name, bold)}m`; // for printf in sh
  const fmt = (name, bold) => `{#${sgr(name, bold)}}`;     // fastfetch format color

  const header = (label) => ({
    type: "custom",
    format: `${fmt("cyan", true)}///{#} ${fmt("white", true)}${label}{#} ${fmt("steel")}${plain ? "-".repeat(28 - label.length) : "─".repeat(28 - label.length)}{#}`,
  });

  // VPN line. Unix: reuse the tmux status script's detection (needs the shell hook's $REGALIA_TERMINAL).
  const vpnUnix = [
    `f="\${REGALIA_TERMINAL:-$HOME/regalia-theme/apps/terminal}/tmux/regalia-status.sh"`,
    `if [ -f "$f" ]; then sh "$f" --raw; else echo "0||||"; fi | awk -F'|' '{ if ($3 != "") printf "${esc("cyan", true)}%s${esc("dim")} / %s\\033[0m\\n", $3, $2; else printf "${esc("dim")}off\\033[0m\\n" }'`,
  ].join("; ");
  // Windows: the first adapter that is up, looks like a tunnel (by name or description, or a built-in
  // RAS/PPP VPN) and has a real IPv4 address. A 169.254.x.x address means the tunnel is not connected.
  // Straight from .NET: the CIM cmdlets (Get-NetAdapter, Get-VpnConnection) take a second or two to load.
  // fastfetch runs command text through `cmd /c` and re-quotes it, so a script passed as -Command "..."
  // reaches PowerShell as a quoted string: it prints the text with every $variable blanked instead of running it.
  // -EncodedCommand (base64 of UTF-16LE) has no quotes or $ for cmd to touch. Readable copy: fastfetch/vpn-windows.ps1
  const e = (name, bold) => `[char]27+'[${sgr(name, bold)}m'`;
  const vpnWinScript = [
    "$rx = 'wireguard|wintun|tap-windows|openvpn|tailscale|anyconnect|cisco|pangp|globalprotect|fortinet|forticlient|zerotier|nordlynx|mullvad|proton|vpn'",
    "$hit = $null; $ip = $null",
    "foreach ($n in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {",
    "  if ($n.OperationalStatus -ne 'Up' -or -not ($n.NetworkInterfaceType -eq 'Ppp' -or ($n.Description + ' ' + $n.Name) -match $rx)) { continue }",
    "  $v4 = @($n.GetIPProperties().UnicastAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not $_.Address.ToString().StartsWith('169.254.') })",
    "  if ($v4) { $hit = $n; $ip = $v4[0].Address.ToString(); break }",
    "}",
    `if ($hit) { ${e("cyan", true)} + $ip + ${e("dim")} + ' / ' + $hit.Name + [char]27 + '[0m' } ` +
      `else { ${e("dim")} + 'off' + [char]27 + '[0m' }`,
  ].join("\n");
  const vpnWin = "powershell -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand " + Buffer.from(vpnWinScript, "utf16le").toString("base64");

  if (scriptOnly) return vpnWinScript + "\n";
  const key = (k) => k; // string keys, aligned by display.key.width
  const bar = plain ? { elapsed: "#", total: "-" } : { elapsed: "■", total: "■" };

  return {
    $schema: "https://github.com/fastfetch-cli/fastfetch/raw/dev/doc/json_schema.json",
    logo: {
      type: "data-raw",
      source: (logo === "blocks" ? blockRows(sgr) : skullRows(plain, sgr)).join("\n"),
      width: logo === "blocks" ? BLOCKS_W : LOGO_W,
      height: logo === "blocks" ? BLOCKS_H : LOGO_H,
      padding: { top: 2, left: 1, right: 3 },
    },
    display: {
      separator: "  ",
      key: { width: 11 },
      color: { keys: sgr("violet", true), title: sgr("violet", true), output: sgr("normal"), separator: sgr("faint") },
      bar: {
        char: bar,
        border: null,
        width: 14,
        color: { elapsed: "auto", total: sgr("steel"), border: sgr("steel") },
      },
      percent: {
        type: ["num", "num-color"],
        color: { green: sgr("green"), yellow: sgr("yellow"), red: sgr("red", true) },
      },
    },
    modules: [
      "break",   // a blank first line, so the text never touches the HUD frame at the top of the window
      {
        type: "title",
        format: `${fmt("violet", true)}{user-name}${fmt("faint")}@${fmt("cyan", true)}{host-name}{#}`,
      },
      header("SYSTEM"),
      { type: "os", key: key("OS") },
      { type: "host", key: key("MACHINE") },
      { type: "kernel", key: key("KERNEL") },
      { type: "uptime", key: key("UPTIME") },
      { type: "packages", key: key("PACKAGES") },
      { type: "shell", key: key("SHELL") },
      { type: "terminal", key: key("TERMINAL") },
      header("HARDWARE"),
      { type: "cpu", key: key("CPU"), format: "{name} ({cores-logical})" },
      { type: "gpu", key: key("GPU"), format: "{name}" },
      { type: "memory", key: key("MEMORY"), format: "{percentage-bar} {used} / {total} {percentage}" },
      { type: "disk", key: key("DISK {mountpoint}"), format: "{size-percentage-bar} {size-used} / {size-total} {size-percentage}" },
      header("NETWORK"),
      {
        type: "localip",
        key: key("LAN"),
        defaultRouteOnly: true,
        showIpv4: true,
        showIpv6: false,
        showPrefixLen: false,
        format: `{ipv4} ${fmt("dim")}/ {ifname}{#}`,
      },
      { type: "command", key: key("VPN"), text: vpnUnix, condition: { "!system": "Windows" } },
      { type: "command", key: key("VPN"), text: vpnWin, condition: { system: "Windows" } },
      "break",
      { type: "colors", symbol: "block", paddingLeft: 0, block: { width: 3 } },
    ],
  };
}

export function fastfetchFile(obj, banner, plain, file = plain ? "regalia-plain.jsonc" : "regalia.jsonc") {
  const variant = plain ? ", ASCII variant: no Nerd Font needed" : file.includes("blocks") ? ", block-art skull (REGALIA_FETCH_LOGO=blocks)" : "";
  const head = [
    `// ${banner}`,
    `// Regalia for fastfetch 2.48+ (Windows, Linux, macOS)${variant}.`,
    "//   fastfetch -c /path/to/regalia-theme/apps/terminal/fastfetch/" + file,
    "// The Regalia shell hooks do this for you when you have no fastfetch config of your own.",
    "",
  ].join("\n");
  return head + JSON.stringify(obj, null, 2) + "\n";
}
