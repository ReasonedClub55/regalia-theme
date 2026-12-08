# Regalia Browser Themes (Firefox + Chrome / Brave / Edge)

The Regalia design system for your browser: plum-black void (`#120c14`), active violet top rails (`#c800ff`), HUD cyan focus rings (`#00f0ff`), tactical 48px grids with crosshair ticks, notched 45° corners, and a New Tab Page cockpit uniting the pixel-art skull, the 45×23 braille dot-matrix skull, the Regalia crown, slanted `///` ribbon marks, and the 16-color ANSI palette.

![Regalia Firefox and Chrome themes](../screenshots/browser-themes.png)

<sub>Rendered directly from the generated Firefox SVGs, Chrome PNG assets, and design tokens (`browser/preview.html`).</sub>

---

## Chrome / Brave / Edge / Chromium

Built as a pure **Manifest V3** static theme (zero JavaScript, zero permissions). Every color key is validated against Chromium's `kOverwritableColorTable` and checked for WCAG 2.1 AA/AAA text contrast.

### Install (unpacked — instant, works in Chrome, Brave, Edge, Opera, Vivaldi)

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Toggle **Developer mode** on in the top right.
3. Click **Load unpacked** and select `browser/chrome/theme/`.

To revert at any time: **Settings → Appearance → Theme → Reset to default**.

### Chrome Web Store package

`browser/chrome/regalia-chrome.zip` is pre-packed from `browser/chrome/theme/` and ready to upload directly to the Chrome Web Store or Edge Add-ons.

### What's themed in Chrome

- **Active window frame**: `#0a0a0a` grid frame with a 2px `#c800ff` violet top rail, 48px tactical HUD grid, crosshair `+` ticks, and a crisp top-left cyan L-bracket overlay (`theme_frame_overlay.png`).
- **Inactive window frame**: drops the top rail to `#402848` steel (`theme_frame_inactive.png`), matching Regalia's Xfce/xfwm4 window borders.
- **Incognito mode**: switches the top rail and HUD crosshair ticks to `#00f0ff` stealth cyan (`theme_frame_incognito.png`).
- **Active tab & toolbar**: `#1b111f` plum-near surface with a 2px `#c800ff` violet active-tab top edge (`theme_toolbar.png`) and `#120c14` recessed omnibox.
- **New Tab Page**: `1920×1080` HUD cockpit (`theme_ntp_background.png`) with an inner `1200×680` safe command bay (100% uncropped even on `1280×800` laptops, seamlessly fading into `#120c14` on 4K/ultrawide displays), featuring:
  - Pixel-art Regalia skull (`art/regalia-skull.png`) with targeting reticles & spectrum bar
  - Vector-decoded 45×23 braille dot-matrix skull (`art/regalia-braille.json`)
  - Clean central dark lane reserved for Chrome's logo, search box, and shortcuts above the Regalia Crown & `/// REGALIA` wordmark
  - Fastfetch-style token readout and 16-color ANSI palette strip
  - Notched bottom-right `/// REGALIA` attribution badge (`theme_ntp_attribution.png`)

---

## Firefox

Two layers that work cleanly on their own or together:

### 1. Official WebExtension Static Theme (`browser/firefox/theme/` & `regalia-firefox.xpi`)

Uses crisp resolution-independent **SVG** header layers (`header-left.svg`, `header-right.svg`, `header-grid.svg`) anchored via `additional_backgrounds` with `backgrounds_area: "top_toolbars"`, plus all 38 Regalia dark color roles (`tab_line` violet, `tab_loading` cyan, `toolbar_field_border_focus` cyan, `#450956` deep-violet selection, `#c800ff` popup borders, and dark `color_scheme` / `content_color_scheme`).

**Try immediately (temporary load, no signing required):**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and choose `browser/firefox/theme/manifest.json` (or `browser/firefox/regalia-firefox.xpi`).

**Permanent install:**

- Submit `browser/firefox/regalia-firefox.xpi` to [addons.mozilla.org](https://addons.mozilla.org/developers/) (listed or unlisted self-distribution) for Mozilla signing, or install in Firefox Developer Edition / Nightly / ESR with `xpinstall.signatures.required = false`.

### 2. Optional Full-Geometry HUD Pack (`browser/firefox/chrome/`)

Firefox static themes cannot change corner radii, fonts, or the New Tab Page wallpaper. If you want **zero rounded corners, 45° notched active tabs, cyan URL bar glow, Rajdhani + JetBrains Mono typography, crimson close-button hover, and the Regalia HUD cockpit on `about:newtab`**, install the companion `userChrome.css` + `userContent.css`:

```bash
./browser/firefox/install-chrome-css.sh            # backs up any existing files
./browser/firefox/install-chrome-css.sh --uninstall
```

On Windows the script has no profile to find, so copy the files by hand: open `about:support`, click
**Open Folder** next to **Profile Folder**, create a `chrome` folder there, and copy `userChrome.css`,
`userContent.css` and `ntp-background.png` from `browser/firefox/chrome/` into it.

Then open `about:config`, set `toolkit.legacyUserProfileCustomizations.stylesheets` to `true`, and restart Firefox.

---

## What's in here

```
browser/
  README.md
  preview.html                      side-by-side showcase of both themes
  firefox/
    regalia-firefox.xpi             packed Firefox WebExtension theme
    install-chrome-css.sh           optional userChrome/userContent installer
    theme/
      manifest.json                 Firefox static theme manifest (MV2)
      icons/                        Regalia Crown (SVG + 48px, 96px PNG)
      images/                       header-grid.svg, header-left.svg, header-right.svg
    chrome/
      userChrome.css                optional sharp/notched Firefox UI geometry
      userContent.css               optional Regalia styling for about:newtab & about: pages
      ntp-background.png            1920x1080 HUD cockpit backdrop
  chrome/
    regalia-chrome.zip              packed Chrome Web Store theme
    theme/                          load directly via chrome://extensions -> Load unpacked
      manifest.json                 Chrome MV3 theme manifest
      icons/                        16px pixel-grid, 48px, 128px Crown icons
      images/                       13 lossless PNG theme slots (frames, overlays, toolbar, tabs, NTP)
```

Everything except `README.md` and `install-chrome-css.sh` is **generated** from `tokens/regalia.tokens.json` and `art/`:

```bash
npm run build            # regenerates manifests, SVGs, userChrome/userContent CSS, preview.html
npm run browser:package  # rebuilds + rasterizes all PNGs, screenshot, .xpi and .zip (needs Chrome/Chromium)
npm run test:browser     # validates manifests, keys, WCAG contrast, PNG dimensions, CSS, and archives
```
