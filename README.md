# TryNotToCum

An endurance-session player for the browser. Pick a media source, set a
duration and difficulty, and press start: clips shuffle randomly, switching
both when they end and after a random interval, while a metronome BPM ramps
up over the session. Survive the full timer to bank XP, streaks and
achievements.

Single file (`index.html`), no build step, no backend, no tracking — settings,
streaks and presets live in your browser's `localStorage`.

## Media sources

| Source | How it works |
| --- | --- |
| **Reddit** | Enter any subreddit (with or without the `r/` prefix), pick a listing (hot / new / rising / top + timeframe), and it loads native Reddit-hosted videos plus direct GIF/MP4 posts from Reddit's public JSON API, deduplicates and shuffles them. Optional toggle to include images and galleries. |
| **Demo reel** | Built-in sample clips so a session works instantly, anywhere. |
| **My files** | Drag & drop (or browse for) your own videos, GIFs and images. Files never leave your device. |
| **My URLs** | Paste one media URL per line (mp4/webm/gif/jpg…). |
| **GIF search** | Searches the free Openverse media index — no account or API key needed. |

Subreddits with no native Reddit video posts, private/restricted communities,
or Reddit rate limits can prevent clips from loading. If Reddit blocks the
request from your browser (403/429), the app tells you what happened; you can
also paste your own CORS proxy prefix under
**Advanced: CORS proxy** in the Reddit panel. The demo reel, your files and
your URLs always work offline of any API.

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
Reddit/Openverse requests are made directly from the browser, so keep the
page online for those sources.

## Privacy

Nothing is uploaded: media loads straight from Reddit/Openverse/your files
into your browser, and progress is stored only in `localStorage` on your
device.
