# Regalia on iPhone and iPad

![Regalia on an iPhone lock screen and home screen](../source/screenshots/ios.png)

<sub>Mockup. The wallpapers and the widget are the real ones; the phone, the clock and the app icons are drawn.</sub>

Apple doesn't let anything change how iOS itself looks, so this is what you can set yourself: wallpapers, a widget, the clock and icon colors, and Safari's start page. It takes about ten minutes on the phone.

## Files

| File | For |
|---|---|
| [regalia-iphone-lock.jpg](../wallpapers/phone/regalia-iphone-lock.jpg) | lock screen, with room at the top for the clock |
| [regalia-iphone-home.jpg](../wallpapers/phone/regalia-iphone-home.jpg) | home screen, with a darker skull so your icons stay readable |
| [regalia-ipad.jpg](../wallpapers/phone/regalia-ipad.jpg) | iPad, both screens, either way up |
| [regalia-hud.js](regalia-hud.js) | the widget, for the free app [Scriptable](https://scriptable.app) |

To save a picture, open it on GitHub in Safari, tap **Raw**, hold your finger on the picture and tap **Save to Photos**.

## 1. Wallpapers

1. Turn on dark mode: **Settings > Display & Brightness > Dark**.
2. Go to **Settings > Wallpaper > Add New Wallpaper > Photos**, pick the lock screen picture and tap **Add**.
3. Tap **Customize Home Screen > Photos** and pick the home screen picture. If it looks blurry, tap **Blur** to turn that off.

## 2. Violet clock

1. Hold your finger on the lock screen, then tap **Customize > Lock Screen**.
2. Tap the clock and pick a bold, square font.
3. Tap the color wheel, then **Sliders**, and enter `C800FF`.

## 3. Violet icons

1. Hold your finger on an empty spot on the home screen, then tap **Edit > Customize**.
2. Pick **Dark** and **Tinted**, and move the color slider to violet.

## 4. The widget

1. Install [Scriptable](https://scriptable.app) from the App Store.
2. Open [regalia-hud.js](regalia-hud.js) on GitHub, tap **Raw**, select all of it and copy.
3. In Scriptable, tap **+**, paste, and name the script `Regalia HUD`. Run it once to see a preview.
4. On the home screen, hold your finger on an empty spot, tap **Edit > Add Widget > Scriptable** and pick a size.
5. Hold your finger on the new widget, tap **Edit Widget** and set **Script** to `Regalia HUD`.

For the lock screen, hold your finger on it, tap **Customize > Lock Screen**, then tap the row under the clock, add a Scriptable widget and set its script the same way.

It shows the time, date and battery. The medium and large sizes add the skull. The battery bar is green above 50%, yellow above 20%, red below that, and cyan while charging. On the lock screen, iOS shows widgets in a single color.

The only thing it downloads is the skull picture, once, from this repo. Set `SHOW_SKULL` at the top of the script to `false` and it downloads nothing.

## 5. Safari start page

Open a new tab, scroll down and tap **Edit**. Turn on **Background Image**, tap **+** and pick the home screen picture.

## 6. Termius (SSH)

If your version lets you make a theme, use these colors. If not, pick its darkest one.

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

If the computer you connect to has the [Regalia terminal](../linux/README.md), its prompt, fastfetch and tmux bar bring their own colors, as long as Termius shows full color. To check, run this over SSH:

```bash
printf '\033[38;2;200;0;255mREGALIA violet\033[0m\n'
```

If the text is bright violet, it does. Then add this line to `~/.zshrc` on that computer, above the Regalia line, so bat and delta use full color too:

```bash
export COLORTERM=truecolor
```

## Changing it

The colors come from `source/colors.json`. After `npm run build`, `npm run wallpaper:ios` makes the pictures and the screenshot again (needs Playwright).
