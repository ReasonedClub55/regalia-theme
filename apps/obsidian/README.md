# Regalia for Obsidian

Black, violet and cyan, with square corners. It covers the whole app: notes, properties, callouts, tasks, tables, code, the sidebar, Canvas, Bases and PDF export.

![A note in Obsidian with the Regalia theme](../../source/screenshots/obsidian.png)

<sub>Drawn from the theme file, with a sample note.</sub>

## Install

1. In Obsidian, open **Settings > Appearance** and click the folder icon next to **Themes**. Your themes folder opens.
2. Copy the [Regalia](Regalia) folder from here into it.
3. Back in **Appearance**, pick **Regalia** under **Themes**.

To update, copy the folder again. To remove it, pick another theme and delete the folder.

The theme is always dark, even when Obsidian is set to light. The Rajdhani font is inside it. Code and tables use JetBrains Mono if you have it installed, and your system's monospace font if not.

## Task states

Type these in a list. Obsidian saves them as plain text.

| Type | Meaning |
|---|---|
| `- [x]` | done |
| `- [/]` | in progress |
| `- [?]` | question |
| `- [#]` | access granted |
| `- [-]` | cancelled |

## Properties

`status` is shown as a filled label. `ip`, `hostname`, `port`, `cvss`, `cve`, `cwe` and `mitre` are shown in the code font.

## PDF and printing

Notes export the way they look on screen. For black text on white paper, add this to the top of the note:

```yaml
---
cssclasses: print-light
---
```

## Options

With the Style Settings community plugin you can also make notes wider, use terminal-style labels, or turn the animations off.

## My settings

Both files are optional. They go in the `.obsidian` folder of your vault and **replace** what you have there, so only copy them into a new vault. Close Obsidian first.

| File | What it does |
|---|---|
| [appearance.json](settings/appearance.json) | picks Regalia, dark mode and the violet accent |
| [hotkeys.json](settings/hotkeys.json) | the shortcuts below |

| Keys | What they do |
|---|---|
| Alt+D | open today's note |
| Alt+T | insert a template |
| Alt+E | switch between Live Preview and source |
| Alt+F, Alt+Shift+F | fold and unfold everything |
| Alt+Up, Alt+Down | move a line up or down |

Alt+D and Alt+T need the **Daily notes** and **Templates** core plugins turned on.

## Changing it

Edit `source/css/obsidian.css`, or `source/colors.json` for the colors, then run `npm run build`.

It is a modified version of the MIT-licensed [Cyber](https://github.com/alex-yelisieiev/cyber-obsidian) theme by alex-yelisieiev. See [LICENSE](Regalia/LICENSE).
