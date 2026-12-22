# Regalia logo, banners and icons

<img src="skull.png" width="260" alt="The Regalia skull">

| File | For |
|---|---|
| [skull.png](skull.png) | the logo, with a clear background |
| [banner.svg](banner.svg) | the top of a README |
| [profile-banner.svg](profile-banner.svg) | the ReasonedClub55 GitHub profile |
| [social-preview.png](social-preview.png) | the picture shown when someone shares a link, 1200 × 630 |
| [badge-regalia.svg](badge-regalia.svg), [badge-dark.svg](badge-dark.svg), [badge-paper.svg](badge-paper.svg) | small README badges |
| [icons](icons/) | website and app icons, 16 to 512 px |
| `skull-braille.json`, `skull-blocks.ansi` | the skull as text, for fastfetch |

## A card for your own project

This makes a picture like `social-preview.png` with your own title (needs Playwright). Each line can be up to 60 characters.

```bash
npm run brand -- --title "My Project" --subtitle "A Regalia tool" --output ./my-project-card.png
```

On GitHub, upload it in the repo's settings under **Social preview**. Add `--kit` to make the banners, badges and icons again too.

## Icons on a website

Copy the whole `icons` folder to your site, and change the name in `site.webmanifest`.

```html
<link rel="icon" href="/icons/favicon.ico">
<link rel="icon" type="image/svg+xml" href="/icons/favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">
<link rel="manifest" href="/icons/site.webmanifest">
```
