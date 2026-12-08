# Regalia terminal setup

Choose the guide for the shell you open. Each uses Fastfetch 2.48 or later and the same theme files in this checkout.

- [Windows and Windows Terminal](windows/README.md)
- [Kali Linux](kali/README.md)
- [Arch Linux](arch/README.md)

The prompt, shell colors, terminal color schemes and the host / IP / VPN status bar are covered in the [terminal guide](../terminal/README.md).

Keep the checkout at a stable path. The guides point the shell to the generated configs in `terminal/fastfetch/` and the terminal app to artwork in `terminal/backgrounds/`. Future updates at those paths take effect when you open a new terminal. A palette change belongs in `tokens/regalia.tokens.json`. Run `npm run build` to refresh the generated theme files. The Kali, Titan, and Optic PNG backgrounds are static artwork and can be replaced independently.

## Bash and Zsh startup on Linux or WSL

From the repo root, run `bash terminal/install.sh` as your normal user, then open a new terminal tab. The installer enables Fastfetch for interactive Bash and Zsh sessions, including Zsh configurations that use `ZDOTDIR`. Rerunning the installer updates its own entry if you move the checkout. Add `--starship`, `--shell` or `--tmux` for the prompt, the shell colors and the tmux status bar ([terminal guide](../terminal/README.md)). Use `bash terminal/install.sh --uninstall` to remove entries it added.

If you previously configured Fastfetch startup yourself, keep one invocation. Remove a custom startup command or disable the old Regalia hook's `REGALIA_FETCH=1` setting when switching to this installer. To check the launcher on its own, run `sh terminal/start-fastfetch.sh` in a terminal.

The launcher uses your own Fastfetch config if one exists. Otherwise it reads the shared Regalia config, which displays a snapshot when the terminal opens. For the Regalia layout, set `REGALIA_PLAIN=1` in your environment to use an ASCII skull. To change the background, select a different PNG in the terminal app that displays the window.

## Reviewing an earlier install

An older Regalia setup may have added marked blocks to shell profiles or tmux config, or installed Windows Terminal fragments. Review those with the previous installer's backup before changing them. An obsolete startup entry and an installed application are separate cleanup decisions. For an inventory, use `winget list` on Windows, `apt list --installed` on Kali, or `pacman -Qe` on Arch. Share only the entries for the tools being retired.
