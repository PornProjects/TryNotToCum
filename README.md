# TryNotToCum

An endurance-session player for the browser. Pick a media source, set a
duration and difficulty, and press start: clips shuffle randomly, switching
both when they end and after a random interval, while a metronome BPM ramps
up over the session. Survive the full timer to bank XP, streaks and
achievements.

Single file (`index.html`), no build step, no tracking — settings, streaks
and presets live in your browser's `localStorage`.

## Media sources

| Source | How it works |
| --- | --- |
| **Reddit** | Enter any subreddit (with or without the `r/` prefix), pick a listing (hot / new / rising / top + timeframe), and it loads native Reddit-hosted videos plus direct GIF/MP4 posts from Reddit's public JSON API, deduplicates and shuffles them. External YouTube, Streamable, Vimeo and Redgifs posts play as embeds. Optional toggle to include images and galleries. |
| **Demo reel** | Built-in sample clips so a session works instantly, anywhere. |
| **My files** | Drag & drop (or browse for) your own videos, GIFs and images. Files never leave your device. |
| **My URLs** | Paste one media URL per line (mp4/webm/gif/jpg…). |
| **GIF search** | Searches the free Openverse media index — no account or API key needed. |
| **Redgifs search** | Search Redgifs by niche/tag and stream native MP4s from their public API — no account needed. Redgifs links inside Reddit posts play as embeds. |

Subreddits with no native Reddit video posts or private/restricted
communities may yield no clips. The demo reel, your files and your URLs
always work regardless of network.

### Why does Reddit load indirectly? ("Failed to fetch")

Reddit's JSON endpoints send **no CORS headers**, so a browser on any other
origin (including GitHub Pages) is forbidden from reading a normal
`fetch()` response — it just rejects with `Failed to fetch`. The app
therefore tries, in order:

1. **Your own proxy**, if you set one under *Advanced* (see below).
2. **Reddit JSONP** — loading the same listing as a `<script>` with a
   `callback` parameter. Script loads aren't governed by CORS, so this goes
   straight to reddit.com with no third party. It is remembered for the
   session once it works.
3. **Public CORS proxies** (corsproxy.io → allorigins → corsfix → codetabs →
   jina reader), then a direct fetch as a last resort.

4. **Reddit archives** (Arctic Shift, then Pullpush) — if Reddit blocks
   every live route (403s), recent posts are mirrored from public archives
   on their own domains. Archive data lags live Reddit and only link-style
   posts (GIFs, MP4s, external embeds) can be played from it, but it works
   when reddit.com itself refuses you.

If every route fails, the status line lists what happened on each route
(`reddit jsonp: script load failed; corsproxy.io: Failed to fetch; …`) so
the bottleneck is diagnosable instead of a bare "Failed to fetch".

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/button?url=https://github.com/PornProjects/TryNotToCum)

**For a reliable route, deploy the bundled proxy** (`worker.js`, a ~40-line
Cloudflare Worker — free tier is plenty):

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages →
   Create Worker**, replace the starter code with `worker.js`, deploy.
   (Or run `npx wrangler deploy` — `wrangler.toml` is included.)
2. Copy your URL, e.g. `https://trynottocum-proxy.you.workers.dev/?url=`
3. In the app: **Reddit panel → Advanced: your own CORS proxy**, paste it
   there. It is tried first on every load.

The worker only proxies `reddit.com` URLs and passes Reddit's status codes
(403/404/429) through, so errors stay meaningful.

### GitHub Actions snapshots (no proxies, no Reddit from your network)

If Reddit blocks your connection/proxies entirely, this repo can fetch
itself: a scheduled GitHub Action (`.github/workflows/fetch-subs.yml`) runs
hourly, fetches each subreddit listed in **`subs.txt`** from Reddit
server-side, and commits playable clips to `data/<sub>.json`. GitHub Pages
serves those files same-origin, so the page loads them directly — no CORS,
no proxies, and none of the IP blocks aimed at browsers/proxy services.

- Add a subreddit: edit `subs.txt` (one per line) in the GitHub web UI.
- Refresh now: **Actions → Fetch subreddit snapshots → Run workflow**.
- Page order: fresh snapshot (<3h) → live routes → any-age snapshot →
  archives. Snapshot clips are marked `· snapshot` in their source line.
- If the runner still gets 403s, add an optional Reddit **script** app:
  create one at reddit.com/prefs/apps (type: script, with your
  username/password), then add `REDDIT_CLIENT_ID`,
  `REDDIT_CLIENT_SECRET`, `REDDIT_USERNAME`, `REDDIT_PASSWORD` under repo
  **Settings → Secrets and variables → Actions**. The workflow then uses a
  password-grant OAuth token, which Reddit generally allows from
  datacenter IPs. Without secrets it tries an anonymous installed-client
  token (the page itself also tries that token against `oauth.reddit.com`).
  (Note: as of testing, Reddit returns 401 for anonymous
  installed-client tokens, so the secret-based token is the reliable
  path; direct/proxied fetches from datacenter IPs get 403.)

  **Setup (~5 minutes, one time):**
  1. Logged in at reddit.com, open [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps) → **create an app**.
  2. Name: anything (e.g. `trynottocum-snapshot`). Type: **script**.
     Description: anything. Redirect URI: `http://localhost:8080/`
     (unused by script apps, but the form requires one).
  3. Copy the **client id** (shown under the app name) and **secret**.
  4. In this repo: **Settings → Secrets and variables → Actions → New
     repository secret**, adding `REDDIT_CLIENT_ID`,
     `REDDIT_CLIENT_SECRET`, `REDDIT_USERNAME` (your Reddit username) and
     `REDDIT_PASSWORD` (your Reddit password). Secrets are stored by
     GitHub encrypted — the workflow uses them only to mint an OAuth
     token per run; they never appear in code or logs.
  5. **Actions → Fetch subreddit snapshots → Run workflow** to test now.
     Per-subreddit results appear as annotations on the run, and
     `data/<sub>.json` files appear in the repo when it works.

## Session engine

- **Difficulty 1–5** — from gentle (60–84 BPM, 20–45s clips) to extreme
  (145–185 BPM, 5–14s clips) — or override clip length (short / medium / long /
  full clips).
- **Escalating BPM metronome** with optional WebAudio beat sound (no audio
  files), ± tempo adjust during a session, and a visual pulse.
- **Shuffle-bag playback** — every clip plays once before repeats, the next
  clip preloads, broken clips are skipped automatically.
- **Transport** — play/pause, previous/next, media mute, picture-in-picture,
  fullscreen and a theatre (focus) mode that hides the panels.
- **Countdown** 3·2·1 before the clock starts; auto-pause when the tab hides.

## Staying hooked

- XP and levels, a day **streak**, best-session stats, and 9 achievements
  (First Finish, Ten-Minute Wall, Marathon, Level 5 Veteran, Explorer…).
- A deterministic **daily challenge** (duration + difficulty) refreshed each day.
- **Saved presets** — name and reload a whole setup in one tap.
- Recent subreddits, popular-subreddit shortcuts, and a dice button for a
  random subreddit.
- **Shareable session links** — the Copy-link button encodes source,
  subreddit, difficulty and duration in the URL (`?sub=aww&diff=3&mins=10`),
  so a link opens with that exact setup.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause (starts a session when idle) |
| `←` / `→` | Previous / next clip |
| `M` | Mute media |
| `F` | Fullscreen player |
| `T` | Theatre mode |
| `+` / `−` | BPM up / down |

## Run it

Static file — any of:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

or just open `index.html` in a browser, or enable GitHub Pages on this repo.
Reddit requests load via JSONP or public CORS proxies (see above);
everything else is direct from your browser.

## Privacy

Nothing is uploaded by this page: media loads from Reddit (via a proxy),
Openverse, or your own files straight into your browser, and progress is
stored only in `localStorage` on your device. Note the public CORS proxies
see the Reddit URLs you fetch; deploy `worker.js` yourself if you prefer
that traffic to go through your own endpoint.
