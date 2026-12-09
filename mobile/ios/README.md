# Regalia on iPhone and iPad

iOS doesn't let anything theme the system itself, so this is the part of Regalia you can put on a phone:
the skull wallpapers, a HUD widget, violet-tinted app icons, a violet lock-screen clock, a Safari start page
and Termius colors. It takes about ten minutes, all on the phone, and nothing here needs a Mac.

![Regalia on an iPhone lock screen and home screen](../../screenshots/ios.png)

<sub>Mockup. The wallpapers are the real files, and the widgets are drawn from the layout the real widget
script builds. The phone around them, the clock and the app icons are stand-ins.</sub>

## What's here

| File | What it is |
|---|---|
| `wallpaper/regalia-iphone-lock.jpg` | Lock screen, 1320×2868. The top is kept clear for the clock and lock-screen widgets. |
| `wallpaper/regalia-iphone-home.jpg` | Home screen: the same frame with a dimmed skull, so app icons stay readable. |
| `wallpaper/regalia-ipad.jpg` | iPad, 2732×2732. Square, so it fills the screen in both orientations. |
| `scriptable/regalia-hud.js` | The HUD widget, for the free [Scriptable](https://scriptable.app) app. |

All of them are generated from `tokens/regalia.tokens.json` by `npm run build`
(the JPEGs by `node scripts/render-wallpaper.cjs ios`).

The iPhone images are sized for the largest iPhones, and iOS scales them down for smaller ones.

## Get the files onto your phone

Open this folder on GitHub in Safari, tap a file, then tap **Raw**.

- **Images:** long-press the picture and tap **Save to Photos**.
- **The widget script:** select all the text and copy it. In Scriptable, tap **+**, paste, then tap the title
  at the top and name the script `Regalia HUD`.

## 1. Wallpapers

1. Turn on dark mode: **Settings → Display & Brightness → Dark**.
2. Go to **Settings → Wallpaper → Add New Wallpaper → Photos**, pick `regalia-iphone-lock.jpg`, and tap **Add**.
3. Choose **Customize Home Screen**, then **Photos**, and pick `regalia-iphone-home.jpg`.
   If iOS blurs it, tap **Blur** to turn the blur off.

On an iPad, use `regalia-ipad.jpg` for both screens.

## 2. Violet lock-screen clock

1. Long-press the lock screen and tap **Customize → Lock Screen**.
2. Tap the clock and choose the bold, squared-off font.
   iOS has no Rajdhani, so pick whichever of its styles looks closest to you.
3. Tap the color wheel, open **Sliders**, and enter `C800FF` as the hex color.

## 3. Tinted icons

1. Long-press an empty spot on the home screen and tap **Edit → Customize**.
2. Choose **Dark** and **Tinted**.
3. Use the eyedropper on the violet side of the skull in the wallpaper, or drag the hue slider to violet.

Every app icon then becomes violet on near-black, which is what the mockup's icons imitate.

## 4. The HUD widget

1. Install [Scriptable](https://scriptable.app) from the App Store. It's free.
2. Paste `regalia-hud.js` into Scriptable (see [Get the files onto your phone](#get-the-files-onto-your-phone)).
   Run it once in the app. The first run downloads the skull, and you'll see a preview of the medium widget.
3. **Home screen:** long-press the home screen, tap **Edit → Add Widget → Scriptable**, and choose a size.
   Then long-press the new widget, tap **Edit Widget**, and set **Script** to `Regalia HUD`.
4. **Lock screen:** long-press the lock screen and tap **Customize → Lock Screen**.
   Tap the widget row under the clock, add Scriptable's rectangular or circular widget, tap it,
   and set **Script** to `Regalia HUD`.

The widget looks different at each size:

| Size | Shows |
|---|---|
| Small | Live clock, date, battery bar |
| Medium, large | Skull, live clock, date, battery bar and your public IP with an ONLINE / OFFLINE tag. Large adds the terminal color strip. |
| Lock screen, rectangular | `/// REGALIA`, live clock, battery bar |
| Lock screen, circular and inline | Battery percentage |

The battery bar is green above 50%, yellow above 20%, red below that, and cyan while charging.
On the lock screen, iOS draws widgets in one tint, so the colors only show on the home screen.

**What it sends where.** Two settings at the top of the script control this:

- `SHOW_PUBLIC_IP` (on): medium and large widgets ask `api.ipify.org` for your phone's public IP each time
  they refresh, which iOS does every 15 minutes or so. Set it to `false` and the widget never asks;
  the NET line and the ONLINE tag disappear.
- `SHOW_SKULL` (on): the skull is downloaded once from this repo on GitHub and kept on the phone.
  Set it to `false` to leave it out.

Nothing else leaves the phone.

## 5. Safari start page

1. Open a new tab in Safari, scroll to the bottom of the start page, and tap **Edit**.
2. Turn on **Background Image**, tap **+**, and pick `regalia-iphone-home.jpg`.

The home-screen image works best here because its dimmed skull keeps your favorites readable.

## 6. Termius

Termius chooses a color theme in its settings and per host. If your version lets you make your own theme,
use these colors. If it doesn't, pick its darkest theme.

| Slot | Color | | Slot | Color |
|---|---|---|---|---|
| Background | `#120c14` | | Foreground | `#f5f5f5` |
| Cursor | `#00f0ff` | | Selection | `#450956` |
| Black | `#231628` | | Bright black | `#888888` |
| Red | `#fe1038` | | Bright red | `#ff5470` |
| Green | `#39ff14` | | Bright green | `#7dff63` |
| Yellow | `#fcee0a` | | Bright yellow | `#fff35c` |
| Blue | `#2a9df4` | | Bright blue | `#6bbcff` |
| Magenta | `#c800ff` | | Bright magenta | `#d94dff` |
| Cyan | `#00f0ff` | | Bright cyan | `#7af8ff` |
| White | `#d9d9d9` | | Bright white | `#ffffff` |

The theme matters less than it sounds. When you SSH into your Kali box, the Starship prompt, the fastfetch
snapshot and the tmux status bar use exact 24-bit colors set on the server side
([terminal guide](../../terminal/README.md)), so they look the same whatever Termius's theme is,
as long as Termius shows 24-bit color. To check, run this over SSH:

```bash
printf '\033[38;2;200;0;255mREGALIA violet\033[0m\n'
```

If the text comes out bright violet, Termius shows 24-bit color. In that case, also add this line to
`~/.zshrc` on the Kali box, above the Regalia line, so `bat` and `delta` use full color over SSH too:

```bash
export COLORTERM=truecolor
```

If the text comes out pink, red or plain, Termius is rounding colors to its own palette, and the table
above is what makes it look right.

## Changing it

Edit `tokens/regalia.tokens.json` and run `npm run build`. That rewrites the wallpaper SVGs and the widget's
colors. Then run `node scripts/render-wallpaper.cjs ios` for the JPEGs and `node scripts/render-ios.mjs`
for the screenshot (both need Playwright). `npm run test:ios` runs the widget against a stand-in for
Scriptable and checks every size.
