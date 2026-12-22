# Regalia for web pages and apps

```bash
npm i github:ReasonedClub55/regalia-theme
```

| File | What it holds |
|---|---|
| `regalia.css` | everything: fonts, variables, base styles, components |
| `tokens.css` | only the `--rg-*` variables, dark and paper |
| `fonts.css`, `base.css`, `components.css` | the same parts, one at a time |
| `tailwind.css`, `tailwind.preset.cjs` | Tailwind v4 and v3 |
| `shadcn.css` | shadcn/ui variables mapped to Regalia |
| `tokens.json`, `.mjs`, `.cjs`, `.d.ts` | the raw values |
| `charts.json` | chart colors, dark and paper |

`npm run preview` serves a page with all of it at http://localhost:4321/web/preview.html.

## Plain HTML

```html
<link rel="stylesheet" href="node_modules/regalia-theme/web/regalia.css">
```

or in a bundler: `import "regalia-theme/css";`

## Tailwind v4

```css
/* app.css */
@import "tailwindcss";
@import "regalia-theme/tailwind.css";
@import "regalia-theme/components.css";   /* optional: rg-* classes */
```

## Tailwind v3

```js
// tailwind.config.js
module.exports = {
  presets: [require("regalia-theme/tailwind")],
  content: ["./src/**/*.{html,js,jsx,ts,tsx}"],
};
```

Then import `regalia-theme/css` once so the variables and fonts exist.

## shadcn/ui

Import `regalia-theme/shadcn.css` after shadcn's own globals. Its components then use Regalia's colors and square corners.

## JS / TS (charts, canvas, inline styles)

```ts
import { tokens, vars } from "regalia-theme";

tokens.color.brand.violet      // "#c800ff"  (raw value: charts, canvas, emails)
vars["semantic.accent"]        // "var(--rg-accent)"  (inline styles that follow paper mode)
```

## Python, Go, PowerShell

Read `web/tokens.json`. It's plain nested JSON.

## Tailwind class names

| You want | Class |
|---|---|
| backgrounds | `bg-surface` `bg-surface-alt` `bg-surface-panel` `bg-surface-raised` `bg-surface-code` |
| text | `text-fg` `text-fg-strong` `text-fg-muted` `text-fg-dim` `text-fg-faint` `text-fg-on-accent` |
| accent | `bg-accent` `text-accent` `hover:bg-accent-hover` `bg-accent/20` |
| status | `text-info` `text-success` `text-warning` `text-failure` `text-danger` `text-link` |
| thin borders | `border-line` `border-line-strong` `border-line-faint` `border-line-focus` |
| raw brand | `text-rg-violet` `bg-rg-cyan` `bg-rg-surface-void` … |
| type | `font-ui` `font-text` `font-mono` `tracking-hud` `tracking-label` `leading-body` `max-w-measure` |
| corners | `notch-sm` `notch` `notch-lg` (cut corners). Every `rounded-*` becomes 0 to 2px. |
| effects | `shadow-glow-accent` `shadow-glow-cyan` `shadow-hard` `shadow-panel` |
| motion | `ease-dock` `ease-press` `ease-signal` `duration-press/hover/dock` `animate-dock-in` `animate-panel-in` |
| HUD label | `hud` (tiny uppercase mono, wide tracking) |

Use the names that say what a color is for (`surface`, `fg`, `accent`, `line`, status), and light mode works on its own. Use `rg-*` only when you want that exact color.

## Components (`components.css`)

| Class | What |
|---|---|
| `rg-title` | Big title, violet to cyan |
| `rg-hud`, `rg-hud--accent`, `rg-hud--signal`, `rg-slashes` | Small uppercase labels, with a `/// ` in front |
| `rg-btn` + `--primary` `--signal` `--danger` `--sm` `--lg` | Buttons: outline or solid |
| `rg-input` `rg-select` `rg-textarea` `rg-field-label` | Form fields |
| `rg-panel` + `--rail` `--signal` `--glass` `--interactive` | Cards with cut corners |
| `rg-callout[data-type]` | note info abstract todo tip success question warning failure danger bug example quote |
| `rg-code` (`data-label="ts"`) | Code block, with Prism and highlight.js colors |
| `rg-table` | Table |
| `rg-tasks > li[data-task]` | `" "` `x` `/` `-` `?` `#` |
| `rg-check` | Interactive checkbox |
| `rg-tag` + `--signal` `--success` `--warning` `--failure` `--danger` `--muted` | Small labels |
| `rg-kbd` `rg-code-inline` `rg-divider` | Inline bits |
| `rg-prose` | Put it around rendered Markdown and everything inside is styled |
| `rg-dock-in` `rg-panel-in` `rg-fade-in` | Animations for things that appear |

Callout markup:

```html
<div class="rg-callout" data-type="warning">
  <div class="rg-callout-title"><span class="rg-callout-icon"></span>Heads up</div>
  <div class="rg-callout-body">Leave the icon span empty for the built-in glyph, or put an &lt;svg&gt; in it.</div>
</div>
```

## Light mode, for printing and PDFs

Dark is the default. Light mode is called "paper":

```html
<html data-rg-theme="paper">   <!-- always light -->
<html data-rg-print="paper">   <!-- dark on screen, light when printed -->
<section class="rg-paper">     <!-- just one region -->
```

## Keeping the look

- Backgrounds are a very dark purple, `#120c14`, not grey.
- Violet `#c800ff` is the main color. Cyan `#00f0ff` is for links and focus. Red, orange, yellow and green only mean a status.
- Text on violet, cyan or a status color is black.
- Corners are square or cut, never round.
- The fonts, Rajdhani and JetBrains Mono, come with the package. Nothing loads from Google Fonts.

There is also a [report template](report/README.md) that prints to PDF.
