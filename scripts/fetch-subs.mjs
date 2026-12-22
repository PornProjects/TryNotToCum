// Fetches recent playable posts for each subreddit in subs.txt and writes
// data/<sub>.json snapshots that the static page loads same-origin.
// Runs in GitHub Actions (see .github/workflows/fetch-subs.yml). Reddit
// often 403s datacenter IPs (including GitHub runners), so after direct
// attempts it falls back to public CORS proxies — server-side fetches are
// not subject to CORS, so any proxy that can itself reach Reddit works.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const subs = readFileSync("subs.txt", "utf8")
  .split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith("#"));

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept": "application/json",
};

async function fetchText(url, timeout = 15000, extraHeaders = {}) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { ...HEADERS, ...extraHeaders }, signal: ctl.signal });
    return { ok: res.ok, status: res.status, text: await res.text() };
  } finally { clearTimeout(to); }
}

function parseListing(text, via) {
  const tryParse = s => { const j = JSON.parse(s); if (j?.data?.children) return j; throw new Error("unexpected shape"); };
  try { return tryParse(text); } catch {
    const a = text.indexOf("{"), b = text.lastIndexOf("}");
    if (a >= 0 && b > a) return tryParse(text.slice(a, b + 1));
    throw new Error(`${via}: non-JSON response`);
  }
}

let cachedToken = null;
async function getOAuthToken() {
  if (cachedToken) return cachedToken;
  const id = process.env.REDDIT_CLIENT_ID, secret = process.env.REDDIT_CLIENT_SECRET;
  const body = (id && secret)
    ? new URLSearchParams({ grant_type: "password", username: process.env.REDDIT_USERNAME || "", password: process.env.REDDIT_PASSWORD || "" })
    : new URLSearchParams({ grant_type: "https://oauth.reddit.com/grants/installed_client", device_id: "DO_NOT_TRACK_THIS_DEVICE" });
  const headers = { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" };
  if (id && secret) headers.Authorization = "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");
  const res = await fetch("https://www.reddit.com/api/v1/access_token", { method: "POST", headers, body });
  if (!res.ok) throw new Error(`oauth token HTTP ${res.status}`);
  const j = await res.json();
  if (!j.access_token) throw new Error("oauth token missing in response");
  cachedToken = j.access_token;
  return cachedToken;
}

async function fetchListing(sub) {
  const target = `https://www.reddit.com/r/${sub}/hot.json?limit=100&raw_json=1`;
  const attempts = [];
  try {
    const tok = await getOAuthToken();
    attempts.push(["oauth", `https://oauth.reddit.com/r/${sub}/hot.json?limit=100&raw_json=1`, 15000, { Authorization: `Bearer ${tok}` }]);
  } catch (e) { console.log(`::warning title=oauth::${e.message || e}`); }
  attempts.push(
    ["old.reddit.com", `https://old.reddit.com/r/${sub}/hot.json?limit=100&raw_json=1`, 15000],
    ["www.reddit.com", target, 15000],
    ["allorigins", "https://api.allorigins.win/raw?url=" + encodeURIComponent(target), 25000],
    ["codetabs", "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(target), 15000],
    ["corsfix", "https://proxy.corsfix.com/?" + target, 15000],
    ["jina", "https://r.jina.ai/" + target, 25000],
  );
  const errs = [];
  for (const [name, url, timeout, extraHeaders] of attempts) {
    try {
      const { ok, status, text } = await fetchText(url, timeout, extraHeaders);
      if (!ok) { errs.push(`${name} HTTP ${status}`); continue; }
      return { json: parseListing(text, name), via: name };
    } catch (e) { errs.push(`${name}: ${e.message || e}`); }
  }
  throw new Error(errs.join(" | ").slice(0, 400));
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
    const { json, via } = await fetchListing(sub);
    const items = itemsFrom(json);
    writeFileSync(`data/${sub}.json`, JSON.stringify({ sub, fetchedAt: Date.now(), items }, null, 1));
    console.log(`::notice title=${sub}::${items.length} clips via ${via}`);
    if (!items.length) failures++;
  } catch (e) {
    console.log(`::error title=${sub}::${e.message || e}`);
    failures++;
  }
}
console.log(`::notice title=fetch-subs::done ${subs.length - failures}/${subs.length} ok`);
process.exit(failures === subs.length ? 1 : 0);
