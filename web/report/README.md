# Report template

A security assessment report in Regalia's light colors, made to print. The sample uses made-up data.

[US Letter sample](assessment-letter.pdf) · [A4 sample](assessment-a4.pdf)

Copy this folder, then change the text in [assessment.html](assessment.html). It needs `regalia.css` and the `fonts` folder from [web](../), so fix that link if you move it.

To print it, open it in a browser, turn on background graphics and turn off headers and footers. Set `data-page="letter"` or `data-page="a4"` on the `<html>` tag for the paper size. For dark on screen and light on paper, replace `data-rg-theme="paper"` with `data-rg-print="paper"`.

To make both sample PDFs again (needs Playwright):

```bash
npm run build && npm run report:pdf
```

## Chart colors

`web/charts.json` (or `regalia-theme/charts.json`) has colors for charts in dark and light mode: background, text, grid, three series and a set of status colors. Each series also has its own dash pattern and marker shape, so a chart still reads in black and white.
