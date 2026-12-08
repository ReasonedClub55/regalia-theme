# Regalia for VS Code

Violet, cyan and black, with sharp edges. Part of the [Regalia design system](https://github.com/ReasonedClub55/regalia-theme), which also covers the
web CSS, the terminal prompt and the shell, so your editor matches everything else.

- **Regalia**: dark. The status bar is a violet slab with black text, active tabs get a violet top edge, and focus outlines are cyan.
- **Regalia Paper**: light, print-safe colors, for daylight or presenting.

![Regalia and Regalia Paper](https://github.com/ReasonedClub55/regalia-theme/raw/HEAD/screenshots/vscode.png)

<sub>Preview: code highlighted by Shiki (VS Code's TextMate engine) with these theme files; the window around it is drawn from the theme's interface colors.</sub>

## Syntax

| Role | Color |
|---|---|
| keywords, `this`/`self` | red |
| functions, decorators | cyan |
| strings | cerulean |
| types, classes, tags | violet |
| properties, keys, attributes | violet-bright |
| numbers, booleans, `null`, enum members | orange |
| comments | dim italic |

Yellow, green, red and orange are also used for status: git decorations, diagnostics, diffs.

## Install

From the repository root:

```bash
code --install-extension vscode/regalia-theme.vsix
```

Then **Ctrl+K Ctrl+T** → *Regalia*. `terminal\install.ps1` does this for you when the `code` command is available, and so does `bash terminal/install.sh --vscode`.

For the matching font and cursor, merge
[`terminal/emulators/vscode-settings.json`](../terminal/emulators/vscode-settings.json) into your settings. It uses JetBrains Mono,
a block cursor, and switches to Regalia Paper automatically when your OS is in light mode.

## Editing

The theme files are generated from `tokens/regalia.tokens.json` by `npm run build`. Rebuild the `.vsix` with `npm run vscode:package`.
