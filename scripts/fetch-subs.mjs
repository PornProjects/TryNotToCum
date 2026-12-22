// Fetches recent playable posts for each subreddit in subs.txt and writes
// data/<sub>.json snapshots that the static page loads same-origin.
// Runs in GitHub Actions (see .github/workflows/fetch-subs.yml) — the
// runner's connection to Reddit is independent of any visitor's network.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const subs = readFileSync("subs.txt", "utf8")
  .split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith("#"));

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept": "application/json",
};

async function fetchListing(sub) {
  let lastErr = null;
  for (const host of ["old.reddit.com", "www.reddit.com"]) {
    const url = `https://${host}/r/${sub}/hot.json?limit=100&raw_json=1`;
    try {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch(url, { headers: HEADERS, signal: ctl.signal });
      clearTimeout(to);
      if (!res.ok) { lastErr = new Error(`${host} HTTP ${res.status}`); continue; }
      return await res.json();
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("fetch failed");
}

function itemsFrom(json) {
  const out = [];
  const fix = u => (u || "").replace(/&amp;/g, "&");
  for (const c of json?.data?.children || []) {
    const d = c.data; if (!d || d.stickied) continue;
    const title = d.title || "Untitled";
    const meta = "r/" + d.subreddit + (d.author && d.author !== "deleted" ? " · u/" + d.author : "");
    const poster = fix(d.preview?.images?.[0]?.source?.url || "") || (/^https?:\/\//.test(d.thumbnail || "") ? d.thumbnail : "");
    const rv = d.media?.reddit_video || d.secure_media?.reddit_video;
    if (rv?.fallback_url) { out.push({ type: "video", src: fix(rv.fallback_url), poster, title, meta }); continue; }
    const rvp = d.preview?.reddit_video_preview;
    if (rvp?.fallback_url) { out.push({ type: "video", src: fix(rvp.fallback_url), poster, title, meta }); continue; }
    const url = fix(d.url_overridden_by_dest || d.url || "");
    if (/\.gifv(\?.*)?$/i.test(url)) { out.push({ type: "video", src: url.replace(/\.gifv(\?.*)?$/i, ".mp4"), poster, title, meta }); continue; }
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(url)) { out.push({ type: "video", src: url, poster, title, meta }); continue; }
    if (/\.gif(\?.*)?$/i.test(url)) { out.push({ type: "image", src: url, poster, title, meta }); continue; }
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
    if (yt) { out.push({ type: "embed", src: "https://www.youtube-nocookie.com/embed/" + yt[1] + "?autoplay=1&rel=0&playsinline=1", poster: "https://i.ytimg.com/vi/" + yt[1] + "/hqdefault.jpg", title, meta }); continue; }
    const rg = url.match(/redgifs\.com\/(?:watch|ifr)\/([\w-]+)/i);
    if (rg) { out.push({ type: "embed", src: "https://www.redgifs.com/ifr/" + rg[1], poster, title, meta }); continue; }
    const st = url.match(/streamable\.com\/(?!e\/)([\w]+)/i);
    if (st) { out.push({ type: "embed", src: "https://streamable.com/e/" + st[1], poster, title, meta }); continue; }
  }
  return out;
}

mkdirSync("data", { recursive: true });
let failures = 0;
for (const sub of subs) {
  try {
    const items = itemsFrom(await fetchListing(sub));
    writeFileSync(`data/${sub}.json`, JSON.stringify({ sub, fetchedAt: Date.now(), items }, null, 1));
    console.log(`${sub}: ${items.length} clips`);
    if (!items.length) failures++;
  } catch (e) {
    console.error(`${sub}: FAILED ${e.message || e}`);
    failures++;
  }
}
console.log(`done: ${subs.length - failures}/${subs.length} ok`);
process.exit(failures === subs.length ? 1 : 0);
