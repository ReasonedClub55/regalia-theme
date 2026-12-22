# Regalia for VS Code

Black, violet and cyan, with square corners. Two themes: **Regalia** (dark) and **Regalia Paper** (light). Part of [Regalia Theme](https://github.com/ReasonedClub55/regalia-theme), so your editor matches your terminal and desktop.

![Regalia and Regalia Paper](https://github.com/ReasonedClub55/regalia-theme/raw/HEAD/source/screenshots/vscode.png)

<sub>Drawn from the theme files.</sub>

## Install

The [Windows installer](https://github.com/ReasonedClub55/regalia-theme/blob/HEAD/windows/README.md) adds it for you. On Linux, or on its own, run this in the `regalia-theme` folder:

```bash
code --install-extension apps/vscode/regalia-theme.vsix
```

Then press **Ctrl+K Ctrl+T** and pick **Regalia**. It works in VSCodium and Cursor too.

For the matching font, a block cursor, and a switch to the light theme when your system is in light mode, copy [settings.json](https://github.com/ReasonedClub55/regalia-theme/blob/HEAD/apps/vscode/settings.json) into your VS Code settings.

## Code colors

| What | Color |
|---|---|
| keywords, `this`, `self` | red |
| functions | cyan |
| text | blue |
| types, classes, tags | violet |
| properties, keys | light violet |
| numbers, `true`, `false`, `null` | orange |
| comments | grey italic |

## Changing it

The themes are made from `source/colors.json` by `npm run build`. `npm run vscode:package` packs the `.vsix` again.
