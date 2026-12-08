// Regalia fastfetch configs (terminal/fastfetch/*.jsonc), built from the token palette.
import { readFileSync } from "node:fs";

// ── logo: the Regalia skull in braille dots, one 24-bit color per column (the gradient) ──
// Source: art/regalia-braille.json (dot masks in U+2800 bit order + column colors).
// Printed as a raw ANSI logo ("data-raw"), so fastfetch needs its width and height.
const ART = JSON.parse(readFileSync(new URL("../art/regalia-braille.json", import.meta.url), "utf8"));
const LOGO_W = ART.rows[0].length; // cells per logo row
const LOGO_H = ART.rows.length + 2; // skull rows, a blank row, the wordmark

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

function skullRows(plain, sgr) {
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
  const word = "/// R E G A L I A", pad = " ".repeat(Math.floor((LOGO_W - word.length) / 2));
  rows.push("");
  rows.push(pad + E(sgr("cyan", true)) + "///" + E(0) + E(sgr("dim")) + word.slice(3) + E(0));
  return rows;
}

export function buildFastfetch(palette, hexToChannels, plain) {
  const sgr = (name, bold) => (bold ? "1;" : "") + "38;2;" + hexToChannels(palette[name]).replaceAll(" ", ";");
  const fmt = (name, bold) => `{#${sgr(name, bold)}}`;     // fastfetch format color

  const header = (label) => ({
    type: "custom",
    format: `${fmt("cyan", true)}///{#} ${fmt("white", true)}${label}{#} ${fmt("steel")}${plain ? "-".repeat(28 - label.length) : "─".repeat(28 - label.length)}{#}`,
  });

  const bar = plain ? { elapsed: "#", total: "-" } : { elapsed: "■", total: "■" };

  return {
    $schema: "https://github.com/fastfetch-cli/fastfetch/raw/dev/doc/json_schema.json",
    logo: {
      type: "data-raw",
      source: skullRows(plain, sgr).join("\n"),
      width: LOGO_W,
      height: LOGO_H,
      padding: { top: 1, left: 1, right: 3 },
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
      {
        type: "title",
        format: `${fmt("violet", true)}{user-name}${fmt("faint")}@${fmt("cyan", true)}{host-name}{#}`,
      },
      header("SYSTEM"),
      { type: "os", key: "OS" },
      { type: "host", key: "MACHINE" },
      { type: "kernel", key: "KERNEL" },
      { type: "uptime", key: "UPTIME" },
      { type: "packages", key: "PACKAGES" },
      { type: "shell", key: "SHELL" },
      { type: "terminal", key: "TERMINAL" },
      header("HARDWARE"),
      { type: "cpu", key: "CPU", format: "{name} ({cores-logical})" },
      { type: "gpu", key: "GPU", format: "{name}" },
      { type: "memory", key: "MEMORY", format: "{percentage-bar} {used} / {total} {percentage}" },
      { type: "disk", key: "DISK {mountpoint}", format: "{size-percentage-bar} {size-used} / {size-total} {size-percentage}" },
      header("NETWORK"),
      {
        type: "localip",
        key: "LAN",
        defaultRouteOnly: true,
        showIpv4: true,
        showIpv6: false,
        showPrefixLen: false,
        format: `{ipv4} ${fmt("dim")}/ {ifname}{#}`,
      },
      "break",
      { type: "colors", symbol: "block", paddingLeft: 0, block: { width: 3 } },
    ],
  };
}
