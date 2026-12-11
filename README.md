# regalia-theme

![Regalia Theme](brand/banner.svg)

![Regalia](brand/badge-regalia.svg) ![Dark](brand/badge-dark.svg) ![Paper](brand/badge-paper.svg)

Set up [automatic Fastfetch and static terminal backgrounds on Windows, Kali, or Arch](platforms/README.md).
The [terminal guide](terminal/README.md) adds the Starship prompt, shell colors, terminal color schemes and a host / IP / VPN status bar.
The [VS Code extension](vscode/README.md) brings the same colors to the editor.
The [Kali / Xfce desktop](desktop/README.md) gets the GTK, window border, notification, Qt and terminal themes plus the skull wallpaper (`./desktop/install.sh`, `--uninstall` to undo).
The [Windows 11 desktop](desktop/windows/README.md) gets violet window borders, a Regalia accent palette, deep violet selection and the Rajdhani font, and leaves your wallpaper alone:

```powershell
& .\desktop\install.ps1            # -Wallpaper for the skull wallpaper, -Uninstall puts every setting back
```

The [browser themes](browser/README.md) cover Firefox (`browser/firefox/regalia-firefox.xpi`, plus an optional `userChrome.css` pack for square corners and notched tabs) and Chrome, Brave and Edge (load `browser/chrome/theme/` unpacked).

For the notched frame, grid and glow in Windows Terminal, add the [HUD profiles](terminal/README.md#windows-terminal-hud):

```powershell
& .\terminal\install.ps1 -PatchWindowsTerminal -WindowsTerminalHud   # Windows
```

One design system for every Regalia app, tool, web page and deliverable.
Plum-black void, violet signal, cyan HUD, notched geometry: lifted from the
Regalia vault's Obsidian theme and packaged so everything you ship looks like
it came from the same place.

```
tokens/regalia.tokens.json  ← the ONLY file you edit (W3C design-token format)
        │  npm run build
        ▼
dist/
  regalia.css            everything: fonts + tokens + base + components (one link, done)
  tokens.css             just the --rg-* CSS variables (+ paper mode)
  fonts.css              self-hosted Rajdhani + JetBrains Mono
  base.css               global defaults (bg, text, links, focus, scrollbars, selection)
  components.css         opt-in rg-* classes (buttons, callouts, code, tables, tasks…)
  tailwind.css           Tailwind v4 (@theme)
  tailwind.preset.cjs    Tailwind v3 preset
  shadcn.css             maps shadcn/ui variables onto Regalia
  tokens.json / .mjs / .cjs / .d.ts   raw values for JS, Python, anything
preview/index.html       kitchen-sink showcase of all of it
```

## Install

Straight from GitHub (no npm publish needed):

```bash
npm i github:ReasonedClub55/regalia-theme
```

Pin a version with `#v0.1.0` once you tag releases.

## Use it

### Plain HTML / any framework

```html
<link rel="stylesheet" href="node_modules/regalia-theme/dist/regalia.css">
```

or in a bundler: `import "regalia-theme/css";`

### Tailwind v4

```css
/* app.css */
@import "tailwindcss";
@import "regalia-theme/tailwind.css";
@import "regalia-theme/components.css";   /* optional: rg-* classes */
```

### Tailwind v3

```js
// tailwind.config.js
module.exports = {
  presets: [require("regalia-theme/tailwind")],
  content: ["./src/**/*.{html,js,jsx,ts,tsx}"],
};
```

…and import `regalia-theme/css` once so the variables and fonts exist.

### shadcn/ui

Import `regalia-theme/shadcn.css` after shadcn's globals. Stock shadcn
components then render in Regalia colors and with sharp corners.

### JS / TS (charts, canvas, inline styles)

```ts
import { tokens, vars } from "regalia-theme";

tokens.color.brand.violet      // "#c800ff"  (raw value: charts, canvas, emails)
vars["semantic.accent"]        // "var(--rg-accent)"  (inline styles that follow paper mode)
```

### Python, Go, PowerShell, anything else

Read `dist/tokens.json`. It's plain nested JSON with every value resolved.

## Tailwind class names

| You want | Class |
|---|---|
| backgrounds | `bg-surface` `bg-surface-alt` `bg-surface-panel` `bg-surface-raised` `bg-surface-code` |
| text | `text-fg` `text-fg-strong` `text-fg-muted` `text-fg-dim` `text-fg-faint` `text-fg-on-accent` |
| accent | `bg-accent` `text-accent` `hover:bg-accent-hover` `bg-accent/20` |
| status | `text-info` `text-success` `text-warning` `text-failure` `text-danger` `text-link` |
| hairlines | `border-line` `border-line-strong` `border-line-faint` `border-line-focus` |
| raw brand | `text-rg-violet` `bg-rg-cyan` `bg-rg-surface-void` … |
| type | `font-ui` `font-text` `font-mono` `tracking-hud` `tracking-label` `leading-body` `max-w-measure` |
| geometry | `notch-sm` `notch` `notch-lg` (corner cuts). `rounded-*` all collapse to 0–2px by design. |
| effects | `shadow-glow-accent` `shadow-glow-cyan` `shadow-hard` `shadow-panel` |
| motion | `ease-dock` `ease-press` `ease-signal` `duration-press/hover/dock` `animate-dock-in` `animate-panel-in` |
| HUD label | `hud` (tiny uppercase mono, wide tracking) |

Reach for the **semantic** names (`surface`, `fg`, `accent`, `line`, status). Then paper
mode and any future variant just work. Use `rg-*` primitives only when you mean
that exact color.

## Components (`components.css`)

| Class | What |
|---|---|
| `rg-title` | Gradient display title (violet → cyan). Once per page. |
| `rg-hud`, `rg-hud--accent`, `rg-hud--signal`, `rg-slashes` | HUD micro-labels, `/// ` prefix |
| `rg-btn` + `--primary` `--signal` `--danger` `--sm` `--lg` | Ghost outline / solid violet CTA, notched |
| `rg-input` `rg-select` `rg-textarea` `rg-field-label` | Form fields |
| `rg-panel` + `--rail` `--signal` `--glass` `--interactive` | Notched cards |
| `rg-callout[data-type]` | note info abstract todo tip success question warning failure danger bug example quote |
| `rg-code` (`data-label="ts"`) | "Edgerunner" code frame + Prism / highlight.js colors |
| `rg-table` | Terminal grid |
| `rg-tasks > li[data-task]` | `" "` `x` `/` `-` `?` `#`, same states as the vault |
| `rg-check` | Interactive checkbox |
| `rg-tag` + `--signal` `--success` `--warning` `--failure` `--danger` `--muted` | Chips |
| `rg-kbd` `rg-code-inline` `rg-divider` | Inline bits |
| `rg-prose` | Wrap rendered markdown: every element styled, no classes needed inside |
| `rg-dock-in` `rg-panel-in` `rg-fade-in` | Overlay entrance motion |

Callout markup:

```html
<div class="rg-callout" data-type="warning">
  <div class="rg-callout-title"><span class="rg-callout-icon"></span>Heads up</div>
  <div class="rg-callout-body">Leave the icon span empty for the built-in glyph, or put an &lt;svg&gt; in it.</div>
</div>
```

## Paper mode (reports, PDFs, printouts)

Dark is the default. For deliverables that get printed or sent as PDF:

```html
<html data-rg-theme="paper">   <!-- always light -->
<html data-rg-print="paper">   <!-- dark on screen, light when printed -->
<section class="rg-paper">     <!-- just one region -->
```

These are the same ink-light colors the vault uses for `cssclasses: print-light` exports.

## Brand assets and reports

- [Brand kit](brand/README.md) includes GitHub banners and badges, a social preview generator, and favicons and app icons.
- [Discord kit](discord/README.md): webhook messages as Regalia embeds from bash, PowerShell or Python, with an avatar for every kind of script and machine, so one channel shows which machine ran which script.
- [Engagement report](reports/README.md) includes an editable assessment template, US Letter and A4 PDFs, and dark and Paper chart colors.

## The rules (what makes it Regalia)

1. **Void, not grey.** Backgrounds are plum-black `#120c14`, never neutral `#111`.
2. **One accent.** Violet `#c800ff` is the brand. Cyan `#00f0ff` is the HUD signal: links, focus, info.
   Red, orange, yellow and green appear only when something has a status.
3. **Black ink on signal fills.** Text on violet, cyan or any status fill is black, never white.
4. **Sharp.** Radius 0–2px. No pills. Cards, buttons and chips get opposite-corner notches.
5. **HUD labels.** Small labels are uppercase, mono or Rajdhani bold, tracked 0.08–0.12em.
6. **Hard motion.** Things dock in (scale + fade, fast ease-out) and press in place. Nothing floats or bounces.
   Reading content never animates.
7. **Local fonts.** Rajdhani + JetBrains Mono ship in the package. No Google Fonts calls.

## Changing the theme

1. Edit `tokens/regalia.tokens.json` (or `src/*.css` for component styling).
2. `npm run build`
3. Open `preview/index.html` (`npm run preview` serves it at http://localhost:4321/preview/).
4. Commit `dist/` too: apps install straight from git, so the built files must be in the repo.
5. Bump `version` in package.json and tag it (`git tag v0.2.0`).

## Credits

See [NOTICE.md](NOTICE.md). Derived from the MIT-licensed "Cyber" Obsidian theme;
fonts are SIL OFL 1.1.
