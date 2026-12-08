# Kali Linux

From your repo checkout, run the installer as your usual user. If Fastfetch is missing, install it with `sudo apt install fastfetch` first.

```sh
bash terminal/install.sh
```

Open a fresh Bash or Zsh tab to see the snapshot. The installer configures interactive shell startup for your account. [Startup and troubleshooting](../README.md)

**Kali desktop with QTerminal.** Open QTerminal preferences, find **Background image** under **Appearance**, and select `terminal/backgrounds/kali.png` from the checkout. If your version offers sizing modes, choose one that keeps the corner label in view.

**Kali in Windows Terminal.** Set the image on your Kali profile using the [Windows Terminal guide](../windows/README.md). Choose a path accessible from Windows. Fastfetch itself runs inside Kali.

Keep Xfce panel customization in your own desktop settings. To undo this setup, run `bash terminal/install.sh --uninstall` and clear the background image in the terminal that displays it.
