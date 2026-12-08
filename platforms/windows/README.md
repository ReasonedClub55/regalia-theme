# Windows Terminal

Keep the checkout in a stable Windows folder. In Windows Terminal, open **Settings**, choose the profile you use, select **Appearance**, and browse to a PNG in `terminal\backgrounds` under **Background image**. Choose **Uniform** for the stretch mode to keep the corner label visible. Use the same setting on a WSL profile to set its background separately. The image name is your choice per profile.

## Automatic Fastfetch in PowerShell

1. Check `fastfetch --version`. If it is missing, install it with `winget install --id Fastfetch-cli.Fastfetch --exact` and reopen Windows Terminal.
2. In the PowerShell profile's **Command line**, keep your existing PowerShell executable and add `-NoExit -File` followed by the quoted absolute path to the startup script. For example, with PowerShell 7 and a checkout under C:\Themes, use the line below. For Windows PowerShell 5.1 use `powershell.exe`. Save your original command line first if you have customized it.
3. Open a new tab for that profile. The script prints one snapshot and leaves the shell open. If your PowerShell profile already starts Fastfetch, use only one startup invocation.

```text
pwsh.exe -NoExit -File "C:\Themes\regalia-theme\terminal\start-fastfetch.ps1"
```

## Prompt, colors and tab status

Run the terminal installer once from PowerShell. It asks before installing Starship and JetBrainsMono Nerd Font, adds the Regalia hook to your PowerShell 7 and Windows PowerShell 5.1 profiles, installs the Regalia color scheme for Windows Terminal, installs the Regalia VS Code extension if VS Code is set up, and themes bat and git if you have them. `-PatchWindowsTerminal` also makes Regalia the default scheme and font, and `-WindowsTerminalHud` adds Regalia HUD profiles with a notched frame, grid and glow drawn by a shader.

```powershell
& "C:\Themes\regalia-theme\terminal\install.ps1" -PatchWindowsTerminal
```

The hook gives PowerShell the Regalia prompt, command-line syntax colors and file colors, and shows `folder // host LAN-IP // VPN` in the tab title. Use `-Uninstall` to remove it. The [terminal guide](../../terminal/README.md) has the details.

For a WSL tab, leave its launch command in place and use the [Linux shell startup instructions](../README.md) inside the distro. To undo the PowerShell setup, restore the original command line. You can clear the background image in **Appearance**. These steps apply to the terminal profile and use the standard Windows taskbar.

## Desktop colors

To match the rest of Windows, run the desktop installer from PowerShell. It turns on dark mode, gives the focused window a violet border, sets a Regalia accent palette and selection color, and installs Rajdhani for your account. It never changes your wallpaper and needs no admin rights. Use `-DryRun` to see every change first and `-Uninstall` to put everything back.

```powershell
& "C:\Themes\regalia-theme\desktop\install.ps1"
```

The [Windows desktop guide](../../desktop/windows/README.md) has the details.
