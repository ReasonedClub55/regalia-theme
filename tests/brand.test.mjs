// Checks for brand/*, reports/* and dist/charts.json.
// Run: node tests/brand.test.mjs (after npm run build)
import { readFileSync, existsSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`); } };
const read = (p) => readFileSync(p, "utf8");
const tokens = JSON.parse(read("dist/tokens.json"));

// ── chart colors follow the tokens in both modes ─────────────────────────────
const charts = JSON.parse(read("dist/charts.json"));
for (const [mode, pal] of [["dark", tokens.semantic], ["paper", tokens.paper]]) {
  const c = charts[mode];
  ok(`charts ${mode}: background/text/grid from tokens`, c.background === pal.bg && c.text === pal.fg && c.grid === pal.border);
  ok(`charts ${mode}: three series, each with its own marker and dash`, c.series.length === 3 && new Set(c.series.map((s) => s.marker)).size === 3 && new Set(c.series.map((s) => JSON.stringify(s.dash))).size === 3);
  ok(`charts ${mode}: first series is the accent`, c.series[0].color === pal.accent);
  ok(`charts ${mode}: status map covers low..critical + resolved`, ["low", "medium", "high", "critical", "resolved"].every((k) => typeof c.status[k] === "string"));
}
ok("package.json: exports ./charts.json", JSON.parse(read("package.json")).exports["./charts.json"] === "./dist/charts.json");

// ── brand kit ────────────────────────────────────────────────────────────────
for (const f of ["banner.svg", "profile-banner.svg", "badge-regalia.svg", "badge-dark.svg", "badge-paper.svg", "social-preview.png", "icons/favicon.ico", "icons/favicon.svg", "icons/icon-180.png"]) {
  ok(`brand: ${f} exists`, existsSync(`brand/${f}`));
}
const manifest = JSON.parse(read("brand/icons/site.webmanifest"));
ok("brand: every webmanifest icon exists", manifest.icons.every((i) => existsSync(`brand/icons/${i.src}`)));
ok("brand: webmanifest uses the void color", manifest.background_color === tokens.color.surface.void && manifest.theme_color === tokens.color.surface.void);
const png = readFileSync("brand/social-preview.png");
ok("brand: social preview is 1200x630", png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630);
ok("README: shows the banner and badges", /!\[Regalia Theme\]\(brand\/banner\.svg\)/.test(read("README.md")) && read("README.md").includes("brand/badge-paper.svg"));

// ── report kit ───────────────────────────────────────────────────────────────
const html = read("reports/assessment.html");
ok("report: uses the Regalia CSS and starts in Paper mode", html.includes('href="../dist/regalia.css"') && html.includes('data-rg-theme="paper"'));
ok("report: sample data is fictional", html.includes("example.test") && html.includes("Example Organization"));
for (const f of ["assessment-letter.pdf", "assessment-a4.pdf"]) {
  const pdf = readFileSync(`reports/${f}`).toString("latin1");
  ok(`report: ${f} is a PDF with no author recorded`, pdf.startsWith("%PDF-") && !/\/Author\b/.test(pdf));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
