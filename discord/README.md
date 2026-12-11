# Regalia for Discord webhooks

Your scripts' messages as Regalia embeds: a sidebar in the level's color, a `[ OK ]` / `[FAIL]` tag on the
headline, log lines colored by severity, and a footer with how long the job took. Every machine and every
kind of script gets its own name and avatar, so one shared channel still says at a glance **which machine**
ran **which script**.

![Four messages from four machines in one channel, and the avatar set](../screenshots/discord-embeds.png)

<sub>Real payloads from the senders below, laid out the way Discord shows them. The machines are made up.</sub>

## How a message says who sent it

| Where | What it shows | Set by |
|---|---|---|
| **Name** | `KALI-BOX · nightly-scan` | the machine name + the script name |
| **Avatar** (the round picture) | the kind of script: backup, scan, monitor, update, deploy, alert, cron, security, network, or the Regalia skull for anything else | `-k` / `-Kind` |
| **Author line** + its small icon | `/// KALI-BOX // NIGHTLY-SCAN`, with an icon for the kind of machine (desktop, laptop, server, pi, vm, cloud) in that machine's color | `REGALIA_MACHINE_KIND`, `REGALIA_MACHINE_COLOR` |
| **Sidebar + tag** | violet `[ >> ]` start, cyan `[INFO]`, green `[ OK ]`, yellow `[WARN]`, red `[FAIL]` | `-l` / `-Level` |
| **Footer** | `REGALIA // FAIL // TOOK 12m 34s` | `--took` / `-Took` |

Messages never ping anyone (`@everyone` in a log line stays plain text).

## Set up

**1. The webhook.** In Discord: channel settings, **Integrations > Webhooks > New Webhook**, then **Copy Webhook URL**.
That URL is a secret: anyone who has it can post in your channel. Keep it in an environment variable or the settings
file below, never in a script or a repo. If it ever leaks, delete the webhook in Discord and make a new one.

**2. Each machine.** Give it a name, a kind and a color. Linux (also what cron jobs read):

```bash
mkdir -p ~/.config/regalia
cat > ~/.config/regalia/discord.env <<'EOF'
REGALIA_DISCORD_WEBHOOK=https://discord.com/api/webhooks/...
REGALIA_MACHINE=kali-box
REGALIA_MACHINE_KIND=laptop
REGALIA_MACHINE_COLOR=violet
EOF
chmod 600 ~/.config/regalia/discord.env
```

Windows (user environment variables, which scheduled tasks running as you also see):

```powershell
[Environment]::SetEnvironmentVariable('REGALIA_DISCORD_WEBHOOK', 'https://discord.com/api/webhooks/...', 'User')
[Environment]::SetEnvironmentVariable('REGALIA_MACHINE', 'win-desktop', 'User')
[Environment]::SetEnvironmentVariable('REGALIA_MACHINE_KIND', 'desktop', 'User')
[Environment]::SetEnvironmentVariable('REGALIA_MACHINE_COLOR', 'cyan', 'User')
```

(The settings file works on Windows too: `$HOME\.config\regalia\discord.env`.) Without `REGALIA_MACHINE` the computer's
own hostname is used. Kinds: `desktop laptop server pi vm cloud`. Colors: `violet cyan cerulean green yellow orange red`.
The file is read as plain `NAME=value` lines and never run, and a variable already set in the environment wins over it.

## Send from bash (Kali, Linux, a Pi)

Needs bash 4+ and curl, nothing else.

```bash
D=~/regalia-theme/discord
$D/regalia-discord.sh -l ok -t "Backup finished" -d "412 files, 3.1 GB" -f Files=412 -f Size="3.1 GB" -k backup

# in a script: time it, and attach the end of its log when it fails
start=$SECONDS
if ! nightly_scan > /tmp/scan.log 2>&1; then
  $D/regalia-discord.sh -l fail -t "Nightly scan failed" -k scan --log /tmp/scan.log --took $((SECONDS - start))
fi

# any command's output as the body
df -h / | $D/regalia-discord.sh -l info -t "Disk" -k monitor -d -
```

`-f NAME=VALUE` adds a small side-by-side field, `-F` a full-width one. `-n` sets the script name (it defaults to
the calling script's file name). `--lines N` picks how many log lines (default 15). `--dry-run` prints the JSON
instead of sending. `--help` lists everything.

## Send from PowerShell (Windows)

Windows PowerShell 5.1 or PowerShell 7.

```powershell
Import-Module "$HOME\regalia-theme\discord\RegaliaDiscord.psm1"
Send-RegaliaDiscord -Level ok -Title 'Backup finished' -Description '412 files, 3.1 GB' -Kind backup `
  -Fields ([ordered]@{ Files = '412'; Size = '3.1 GB' })

$t = [Diagnostics.Stopwatch]::StartNew()
# ... the job ...
Send-RegaliaDiscord -Level fail -Title 'Nightly scan failed' -Kind scan -LogPath C:\logs\scan.log -Took $t.Elapsed
```

`-WideFields` takes full-width fields, `-Name` sets the script name (default: the calling script's file name),
`-DryRun` returns the JSON. `New-RegaliaDiscordPayload` gives you the message as an object if you want to change it.

## Send from Python

Python 3.8+, standard library only. Use it as a command (same options as the bash one) or import it:

```python
import sys; sys.path.insert(0, "/home/you/regalia-theme/discord")
from regalia_discord import send

send("ok", "Backup finished", "412 files, 3.1 GB", kind="backup", fields=[("Files", "412"), ("Size", "3.1 GB")])
send("fail", "Nightly scan failed", kind="scan", log="/tmp/scan.log", took=754)
```

`build(...)` returns the payload without sending; `send` raises `RegaliaDiscordError` when Discord says no.

## What they all do the same way

- **One payload.** The three senders build exactly the same message for the same input (the tests check it).
- **Inside Discord's limits.** Titles, bodies, fields and names are cut to Discord's lengths with a `…`; at most 25
  fields; if a whole message would pass 6000 characters, the body shortens first, then the last fields go.
  Webhook names may not contain "discord" or "clyde", so those get a hyphen.
- **Log lines.** The newest lines that fit, in a code block: red for error / fail / fatal / denied, yellow for warn,
  green for ok / success / done / passed / complete.
- **Rate limits.** When Discord says "slow down", they wait as long as it asks (at most 10 s) and try once more.
- **Only Discord.** They refuse any URL that isn't a Discord webhook, and never print the URL in an error.
- **Exit codes** (bash, Python command): 0 sent, 1 Discord refused or couldn't be reached, 2 a mistake in the options.

## Avatars

Discord needs avatars as public image links, so the senders point at the PNGs in this repository on GitHub
(`discord/avatars/`). Serving them from somewhere else: copy the folder and set `REGALIA_DISCORD_AVATARS` to its URL.

```
avatars/script-<kind>.png             10 script avatars (256 px)
avatars/machine-<kind>-<color>.png    6 machine kinds x 7 colors
avatars/src/*.svg                     their sources
```

The avatar SVGs and the color block at the top of each sender are **generated** from `tokens/regalia.tokens.json`
by `npm run build`; `npm run discord:render` redraws the PNGs and the screenshot (needs Playwright and python3).
