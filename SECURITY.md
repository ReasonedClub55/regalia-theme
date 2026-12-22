# Security

Found a security problem? Please report it privately, not in a public issue: open this repo's **Security** tab and click **Report a vulnerability**. Say which file it is in, what you ran it on, and how to make it happen.

The parts that matter most are the ones that run on your computer:

- the installers in `windows/`, `linux/` and `apps/browser/firefox/`
- the shell files in `apps/terminal/shell/`
- the Discord senders in `apps/discord/`, which handle your webhook URL

Fixes go into `main`, the only supported version. Run `git pull` in your copy to get them.
