# Regalia terminal setup

Choose the guide for the shell you open. Each uses Fastfetch 2.48 or later and the same theme files in this checkout.

- [Windows and Windows Terminal](windows/README.md)
- [Kali Linux](kali/README.md)
- [Arch Linux](arch/README.md)

Keep the checkout at a stable path. The guides point the shell to the generated configs in `terminal/fastfetch/` and the terminal app to artwork in `terminal/backgrounds/`. Future updates at those paths take effect when you open a new terminal. A palette change belongs in `tokens/regalia.tokens.json`. Run `npm run build` to refresh the generated theme files. The Kali, Titan, and Optic PNG backgrounds are static artwork and can be replaced independently.

## Bash and Zsh startup on Linux or WSL

After installing Fastfetch, try `sh terminal/start-fastfetch.sh` from the repo root in a terminal. To have it run once on shell startup, add the following to the rc file for the shell you use (usually `~/.zshrc` or `~/.bashrc`). Adjust the checkout path. If you already launch Fastfetch there or have enabled the old `REGALIA_FETCH=1` hook, replace that startup invocation so you get one banner.

```sh
case $- in
  *i*) sh "$HOME/regalia-theme/terminal/start-fastfetch.sh" ;;
esac
```

The launcher uses your own Fastfetch config if one exists. Otherwise it reads the shared Regalia config, which displays a snapshot when the terminal opens. For the Regalia layout, set `REGALIA_PLAIN=1` in your environment to use an ASCII skull. Remove the rc line to turn startup off. To change the background, select a different PNG in the terminal app that displays the window.

## Reviewing an earlier install

An older Regalia setup may have added marked blocks to shell profiles or tmux config, or installed Windows Terminal fragments. Review those with the previous installer's backup before changing them. An obsolete startup entry and an installed application are separate cleanup decisions. For an inventory, use `winget list` on Windows, `apt list --installed` on Kali, or `pacman -Qe` on Arch. Share only the entries for the tools being retired.
