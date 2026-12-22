# Regalia for browsers

![Regalia in Firefox and Chrome](../../source/screenshots/browser-themes.png)

<sub>Drawn from the theme files.</sub>

## Chrome, Brave, Edge

1. Open `chrome://extensions` (or `brave://extensions`, `edge://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and pick the folder `apps/browser/chrome/theme`.

To undo it: **Settings > Appearance > Reset to default**. The theme is only colors and images, with no scripts and no permissions. `regalia-chrome.zip` is the same folder, zipped for the Chrome Web Store.

## Firefox

Firefox only keeps signed add-ons, so there are two ways to load it:

- **To try it:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `apps/browser/firefox/theme/manifest.json`. It lasts until you close Firefox.
- **To keep it:** get `apps/browser/firefox/regalia-firefox.xpi` signed at [addons.mozilla.org](https://addons.mozilla.org/developers/) (unlisted is fine), or use Firefox Developer Edition, Nightly or ESR with `xpinstall.signatures.required` set to `false`.

### Square corners and the New Tab page

A Firefox theme can't change corners, fonts or the New Tab page. These extra stylesheets can:

```bash
bash apps/browser/firefox/install-chrome-css.sh
```

It backs up any files you already have, and `--uninstall` puts them back.

On Windows, copy the files by hand: open `about:support`, click **Open Folder** next to **Profile Folder**, make a folder named `chrome` there, and copy in `userChrome.css`, `userContent.css` and `ntp-background.png` from `apps/browser/firefox/chrome`.

Then set `toolkit.legacyUserProfileCustomizations.stylesheets` to `true` in `about:config` and restart Firefox.

## Changing it

The themes are made from `source/colors.json` by `npm run build`. `npm run browser:package` also draws the pictures again and packs the `.xpi` and `.zip` (needs Chrome or Chromium).
