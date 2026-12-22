// TryNotToCum — optional Reddit CORS proxy (Cloudflare Worker)
//
// Why: www.reddit.com JSON sends no CORS headers, so browsers refuse to read
// it from a GitHub Pages (or any other) origin. This tiny worker fetches the
// Reddit URL server-side and re-serves it with CORS headers.
//
// Deploy (free, ~1 minute):
//   1. dash.cloudflare.com -> Workers & Pages -> Create Worker
//   2. Replace the starter code with this file, click Deploy
//   3. Copy your worker URL, e.g. https://try-not-to-cum-proxy.YOU.workers.dev/?url=
//   4. Paste that into the app: Reddit panel -> Advanced: your own CORS proxy
//
// Or with Wrangler: `npx wrangler deploy` (uses wrangler.toml in this repo).

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Access-Control-Max-Age": "86400",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const u = new URL(request.url);
    const target = u.searchParams.get("url");
    if (!target) return new Response("Missing ?url=", { status: 400, headers: cors });

    let t;
    try { t = new URL(target); } catch { return new Response("Bad url", { status: 400, headers: cors }); }
    if (!/(^|\.)reddit\.com$/.test(t.hostname)) {
      return new Response("Only reddit.com targets allowed", { status: 403, headers: cors });
    }

    const resp = await fetch(t.toString(), {
      headers: {
        "User-Agent": "web:TryNotToCum:1.0 (github-pages app)",
        "Accept": "application/json",
      },
      redirect: "follow",
    });
    const body = await resp.arrayBuffer();
    return new Response(body, {
      status: resp.status,
      headers: {
        ...cors,
        "Content-Type": resp.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  },
};
