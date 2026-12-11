# Regalia for GitHub

Two things: a **profile README** that visitors see on your GitHub page, and a **userstyle** that recolors
github.com itself, for you only.

![The profile README in GitHub's dark and light themes](../screenshots/github-profile.png)

<sub>The kit as GitHub shows it, dark theme left and light theme right. The stats card shows its "waiting" state
here; the workflow fills in your real numbers on its first run.</sub>

## The profile README

GitHub shows a README on your profile page when you have a **public** repository named exactly like your
username: `ReasonedClub55/ReasonedClub55`. Everything in [`profile/`](profile/) is that repository, ready to copy.

| Part | What it is |
|---|---|
| **Banner** | your name in the violet-to-cyan gradient, the skull, a tagline with a blinking cyan cursor and a slow scan line (both stop for anyone whose system asks for less motion) |
| **Section headers** | `01 /// ABOUT`, `02 /// STACK`, ... in the HUD style |
| **Stack** | your tools as Regalia chips |
| **Project cards** | one card per repository, each linking to it |
| **Signal** | public repos, stars, followers, the year you joined, and your top languages, redrawn daily by a workflow |
| **Light and dark** | every image comes in both; GitHub picks the one that matches each visitor's theme (light uses Regalia's Paper colors) |

Nothing is loaded from other sites: no stats services, no badge hosts. The fonts and the skull are inside the SVGs,
and the stats come from GitHub's own API, run by a workflow in your repository.

### Put it live

1. On GitHub, create a **public** repository named `ReasonedClub55` (GitHub then says it is a special repository).
2. Copy the contents of `github/profile/` into it, including the hidden `.github` folder:

   ```bash
   git clone https://github.com/ReasonedClub55/ReasonedClub55.git
   cp -r regalia-theme/github/profile/. ReasonedClub55/
   cd ReasonedClub55 && git add -A && git commit -m "Regalia profile" && git push
   ```

3. The push starts the **Regalia profile** workflow: it draws your stats card and publishes it on a `stats` branch
   of the profile repository, where the README loads it from. After that it runs by itself every day and whenever you
   push a change to `profile.json` (or from **Actions > Regalia profile > Run workflow**).
   The workflow asks for write access itself; only if its publish step fails with a 403, open
   **Settings > Actions > General > Workflow permissions** and choose **Read and write permissions**.

The workflow never commits to `main`, so its history holds only your own commits. The `stats` branch holds a single
commit that the workflow replaces whenever your numbers change, and leaves alone when they don't. GitHub pauses
scheduled workflows in a repository with no activity for 60 days; if the daily redraw stops, turn it back on from
**Actions > Regalia profile > Enable workflow**.

### Make it yours

Edit `profile.json`, run `node regalia/render.mjs` (no install, Node 18+), and commit `profile.json`, `README.md` and
`assets/` together. The workflow only draws the stats card; if you push a `profile.json` change without redrawing,
its run shows a warning that `README.md` is out of date.

| Key | What it does |
|---|---|
| `tagline` | the line under your name on the banner (one line, about 58 characters) |
| `label` | the small cyan line above your name (`REGALIA // OPERATOR`) |
| `about` | Markdown lines under **About**. The sample has a placeholder comment for a line about yourself |
| `stack` | the chips under **Stack**, in order |
| `projects` | `{ "repo": "name", "description": "..." }` for each card; the card links to `github.com/<you>/<repo>` |
| `stats` | `false` hides the **Signal** section and its card |
| `hideLanguages` | languages to leave out of the language bar, e.g. `["HTML", "Jupyter Notebook"]` |
| `links` | `{ "label": "Blog", "url": "https://..." }` entries for a **Links** section (https only) |

`README.md` and `assets/` are generated: change `profile.json`, not them. To draw the stats card yourself, set
`GITHUB_TOKEN` and run `node regalia/render.mjs --stats some-folder`.

The stats are public numbers only: your own repositories that aren't forks, never private ones.

### Repository social preview

The card GitHub shows when a repository link is shared is set by hand: **Settings > General > Social preview**.
Upload [`../brand/social-preview.png`](../brand/social-preview.png), or make one per repository with
`npm run brand -- --title "..." --subtitle "..."` (see [brand/README.md](../brand/README.md)).

## The userstyle (GitHub in Regalia colors, for you)

GitHub doesn't let a profile change the site's colors for visitors. For your own browser,
[`userstyle/regalia-github.user.css`](userstyle/regalia-github.user.css) recolors github.com: plum-black pages,
violet primary buttons with black text, cyan links and focus rings, a violet contribution graph, and Regalia
syntax colors in code.

1. Install the **Stylus** extension (Firefox or Chrome).
2. Open the raw file on GitHub
   (`https://raw.githubusercontent.com/ReasonedClub55/regalia-theme/main/github/userstyle/regalia-github.user.css`):
   Stylus offers to install it. Or Stylus > **Manage > Write new style > Import** and paste it.

It sets GitHub's own color variables (the names come from GitHub's Primer design system), so it covers whichever
theme you picked on GitHub. When GitHub renames a variable, that one part goes back to GitHub's color until the
style is updated.

Everything here is **generated** from `tokens/regalia.tokens.json` by `npm run build`, except `profile.json`,
`regalia/render.mjs`, the workflow and this README. `npm run github:preview` redraws the screenshot (needs Playwright).
