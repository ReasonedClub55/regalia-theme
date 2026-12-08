# Regalia engagement report

Start with [assessment.html](assessment.html) and [assessment.css](assessment.css). The sample uses fictional data. Replace the title, scope, finding register, finding details, and chart together. Keep their references to the Regalia CSS and local fonts accessible. Open the HTML directly or use the repo preview server.

The template starts in Paper mode. To preview in dark and print in Paper, replace `data-rg-theme="paper"` on the HTML element with `data-rg-print="paper"`. Set `data-page="letter"` or `data-page="a4"` for browser printing. Enable background graphics and turn off browser headers and footers.

[US Letter sample](assessment-letter.pdf) · [A4 sample](assessment-a4.pdf)

Regenerate both PDFs from a repo checkout:

```sh
npm install --no-save --package-lock=false playwright@1.61.1
npx playwright install chromium
npm run build
npm run report:pdf
```

## Chart colors

Read `dist/charts.json` directly or import `regalia-theme/charts.json`. Select `dark` or `paper` for the chart surface. Each mode contains background, text, grid, three categorical series, and a status map. Series entries specify a color, dash array, and marker shape. Use direct labels or a legend alongside the marks. Reserve the status map for findings and remediation state.
