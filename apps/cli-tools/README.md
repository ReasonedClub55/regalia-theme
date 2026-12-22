# Regalia for command-line tools

![bat, delta and btop in Regalia](../../source/screenshots/cli-tools.png)

<sub>Real output from bat, delta and btop.</sub>

The [Windows](../../windows/README.md) and [Linux](../../linux/README.md) installers set these up for the tools you already have. If you install one later, run the installer again.

| Tool | What changes |
|---|---|
| bat | adds the Regalia and Regalia Paper (light) themes and picks Regalia, unless your bat config already picks a theme |
| git | colors for branches, status, diffs and blame, through one `include` line in `~/.gitconfig` |
| delta | colors for diffs. It becomes git's pager if you haven't set one |
| btop | the theme, with square corners (Linux only) |
| Helix | the `regalia` and `regalia_paper` (light) themes, see below |
| lazygit, ripgrep, jq | colors set by the shell prompt. No files are changed, and your own settings win |

Code has the same colors in bat, delta and Helix as in the VS Code theme.

## Helix

![Helix in Regalia, dark and light](../../source/screenshots/helix.png)

The installer copies both themes and adds up to three settings to your `config.toml`: `theme`, `true-color` and `color-modes`. It skips any you have already set, and makes a backup first. Each line it adds ends in `# regalia-helix`, and uninstalling removes exactly those lines.

For the light theme, type `:theme regalia_paper` in Helix.

`true-color` is there because Helix refuses the theme when a terminal doesn't say it can show full color, which happens a lot over SSH and in tmux.

## By hand

Git, with your own path:

```bash
git config --global --add include.path /path/to/regalia-theme/apps/cli-tools/git/regalia.gitconfig
```

bat (it's called `batcat` on Debian and Kali):

```bash
mkdir -p "$(bat --config-dir)/themes" && cp apps/cli-tools/bat/*.tmTheme "$(bat --config-dir)/themes/" && bat cache --build
```

delta in light colors:

```bash
git config --global delta.features regalia-paper
```
