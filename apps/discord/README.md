# Regalia for Discord

Send messages from your scripts to a Discord channel, from Bash, PowerShell or Python. Each message shows which computer and which script sent it, whether it worked, how long it took, and the end of the log if you want it.

![Four messages from four machines in one channel, and the avatar set](../../source/screenshots/discord-embeds.png)

<sub>Real messages from these scripts, drawn the way Discord shows them. The machines are made up.</sub>

## Set up

**1. Get a webhook.** In Discord, open the channel's settings, then **Integrations > Webhooks > New Webhook > Copy Webhook URL**.

That URL is a secret. Anyone who has it can post in your channel, so never put it in a script or a repo. If it leaks, delete the webhook in Discord and make a new one.

**2. Tell each computer about it.** On Linux, put this in `~/.config/regalia/discord.env`:

```bash
REGALIA_DISCORD_WEBHOOK=https://discord.com/api/webhooks/...
REGALIA_MACHINE=my-laptop
REGALIA_MACHINE_KIND=laptop
REGALIA_MACHINE_COLOR=violet
```

Then make it readable only by you:

```bash
chmod 600 ~/.config/regalia/discord.env
```

On Windows, use the same file at `$HOME\.config\regalia\discord.env`, or set them as environment variables:

```powershell
[Environment]::SetEnvironmentVariable('REGALIA_DISCORD_WEBHOOK', 'https://discord.com/api/webhooks/...', 'User')
```

| Setting | Values |
|---|---|
| `REGALIA_MACHINE` | any name. Without it, the computer's own name is shown |
| `REGALIA_MACHINE_KIND` | `desktop` `laptop` `server` `pi` `vm` `cloud` |
| `REGALIA_MACHINE_COLOR` | `violet` `cyan` `cerulean` `green` `yellow` `orange` `red` |

## Bash

Needs Bash 4 or newer and curl.

```bash
send=~/regalia-theme/apps/discord/regalia-discord.sh

$send -l ok -t "Backup finished" -d "412 files, 3.1 GB" -k backup

# time a job, and attach the end of its log if it fails
start=$SECONDS
if ! nightly_scan > /tmp/scan.log 2>&1; then
  $send -l fail -t "Nightly scan failed" -k scan --log /tmp/scan.log --took $((SECONDS - start))
fi

# send a command's output
df -h / | $send -l info -t "Disk" -k monitor -d -
```

## PowerShell

Works in Windows PowerShell 5.1 and PowerShell 7.

```powershell
Import-Module "$HOME\regalia-theme\apps\discord\RegaliaDiscord.psm1"
Send-RegaliaDiscord -Level ok -Title 'Backup finished' -Description '412 files, 3.1 GB' -Kind backup

$t = [Diagnostics.Stopwatch]::StartNew()
# ... the job ...
Send-RegaliaDiscord -Level fail -Title 'Nightly scan failed' -Kind scan -LogPath C:\logs\scan.log -Took $t.Elapsed
```

## Python

Needs Python 3.8 or newer, and nothing else. It also works as a command, with the same options as the Bash one.

```python
import sys; sys.path.insert(0, "/home/you/regalia-theme/apps/discord")
from regalia_discord import send

send("ok", "Backup finished", "412 files, 3.1 GB", kind="backup")
send("fail", "Nightly scan failed", kind="scan", log="/tmp/scan.log", took=754)
```

## Options

| Bash and Python command | PowerShell | What it does |
|---|---|---|
| `-l` | `-Level` | `start` `info` `ok` `warn` `fail` |
| `-t`, `-d` | `-Title`, `-Description` | the headline and the text |
| `-k` | `-Kind` | the picture: `backup` `scan` `monitor` `update` `deploy` `alert` `cron` `security` `network` |
| `-f NAME=VALUE`, `-F` | `-Fields`, `-WideFields` | small facts side by side, or full width |
| `-n` | `-Name` | the script's name. Without it, the file name is used |
| `--log`, `--lines` | `-LogPath`, `-Lines` | adds the last lines of a log, colored by error, warning and success |
| `--took` | `-Took` | how long it took |
| `--dry-run` | `-DryRun` | prints the message instead of sending it |

## Good to know

- Messages never ping anyone, even if a log line says `@everyone`.
- Long messages are shortened to fit Discord's limits.
- If Discord says to slow down, they wait up to 10 seconds and try once more.
- They only send to Discord webhook addresses, and never print yours in an error.
- The Bash and Python commands exit with 0 when sent, 1 when Discord couldn't be reached or said no, and 2 for a wrong option.

Discord loads the pictures from this repo on GitHub. To host them yourself, copy the `avatars` folder and set `REGALIA_DISCORD_AVATARS` to its address.

The pictures and colors are made from `source/colors.json` by `npm run build` and `npm run discord:render` (needs Playwright).
