# Regalia brand assets

The banners and social card use the same skull artwork as the Linux wallpaper. The favicon and app icons use a simplified pixel-scale skull with Regalia’s opposing corner cuts.

## GitHub banners and badges

Use [banner.svg](banner.svg) in a project README and [profile-banner.svg](profile-banner.svg) in the `ReasonedClub55` profile README. Copy the files you need into the destination repo, then adapt the relative paths below to where you placed them.

```md
![Regalia Theme](brand/banner.svg)

![Regalia](brand/badge-regalia.svg)
![Dark](brand/badge-dark.svg)
![Paper](brand/badge-paper.svg)
```

For the profile use `![ReasonedClub55 · Regalia Theme](brand/profile-banner.svg)`. For a whole themed profile page (banner, headers, cards, stats), use the kit in [../github/](../github/README.md) instead.

## Social preview

The included [social-preview.png](social-preview.png) is 1200 × 630. From a repo checkout:

```sh
npm install --no-save --package-lock=false playwright@1.61.1
npx playwright install chromium
npm run build
npm run brand -- --title "My Project" --subtitle "A Regalia tool" --output ./my-project-card.png
```

Titles and subtitles support up to 60 characters each. The title can occupy multiple lines. Pass `--kit` to rebuild the checked-in banners, badges, and icons along with the card. With no arguments the card is written to `brand/social-preview.png`. An existing Chromium executable can be selected using `REGALIA_CHROMIUM_PATH`.

Upload the generated PNG in the target repository’s settings under **Social preview**. [GitHub’s upload instructions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview) For a website, serve the PNG publicly and use its absolute HTTPS URL:

```html
<meta property="og:image" content="https://example.com/brand/social-preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="My Project — A Regalia tool">
```

## Icons

Copy the whole [icons directory](icons/) so the manifest’s relative paths resolve. Change the manifest name for your app.

```html
<link rel="icon" href="/brand/icons/favicon.ico">
<link rel="icon" type="image/svg+xml" href="/brand/icons/favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/brand/icons/icon-180.png">
<link rel="manifest" href="/brand/icons/site.webmanifest">
```

The ICO bundles 16, 32, and 48 px images. The app icons come in 192 and 512 px sizes, including a 512 px maskable version.
