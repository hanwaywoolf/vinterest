// site/_worker.js — the website's Cloudflare Pages Worker (advanced mode), for vinterest.app.
// Serves the static site, and handles the two small routes the page needs:
//   POST /api/beta     the beta sign-up: first name, last name, country, phone platform, email, and where they came
//                      from (referring site, UTM tags) -> Supabase `beta_signups`
//   POST /api/app-link the ads' download-link form (site/app-link.html, /app-link/): first name and email ->
//                      Supabase `app_link_requests`, and one email with the store links through Resend
//   GET  /api/country  the visitor's country as Cloudflare sees it, to pre-select the country box
//
// Set in Cloudflare Pages -> the site project -> Settings -> Variables and secrets:
//   SUPABASE_URL          https://<project-ref>.supabase.co   (the same project as the app)
//   SUPABASE_SECRET_KEY   (secret) the server key. It never reaches the browser.
// Optional, for the confirmation email (sent through Resend after a new sign-up is saved):
//   RESEND_API_KEY        (secret) a Resend API key. Without it, no email is sent and nothing else changes.
//   RESEND_FROM           the sender, default "Vinterest <hello@vinterest.app>" (its domain must be verified in Resend)
//   BETA_NOTIFY_TO        an address to tell about every new sign-up (name, country, phone, email), through Resend too.
//                         Without it, no one is told and nothing else changes.
// Without the Supabase pair, /api/beta answers 503 "not open yet" and the page says so; nothing else breaks.
// The table comes from supabase/migrations/0004_beta_signups.sql. Setup steps: docs/site-setup.md.
//
// Like the app's Worker, this file being present means Cloudflare's _headers file isn't applied to
// responses made here, so the few headers that matter are set below.

const ALLOWED_HOSTS = /^(vinterest\.app|www\.vinterest\.app|localhost(:\d+)?|([a-z0-9-]+\.)?vinterest-site\.pages\.dev)$/;
const MAX_BODY_BYTES = 4 * 1024;

// Best-effort, per isolate (not shared across Cloudflare's servers): a guard against a script
// hammering the form, not a hard limit.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 6;
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_MAX;
}

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });

const clean = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The confirmation email. Plain and short; it says only what the sign-up page said. A failure here
// never fails the sign-up (the person is already on the list), so it's logged and dropped.
async function sendConfirmation(env, { first, email }) {
  const from = env.RESEND_FROM || "Vinterest <hello@vinterest.app>";
  const text = `Hi ${first},\n\nThank you for registering for the Vinterest beta.\n\nWe'll be in touch with your download links, and with updates on the beta's release and on your acceptance into the programme. We'll only email you about the beta.\n\nIf you didn't sign up, just ignore this email and you won't hear from us again.\n\nQuestions? Reply to this email.\n\nThe Vinterest team\nhttps://vinterest.app`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px"><p>Hi ${escapeHtml(first)},</p><p><strong>Thank you for registering for the Vinterest beta.</strong></p><p>We'll be in touch with your download links, and with updates on the beta's release and on your acceptance into the programme. We'll only email you about the beta.</p><p>If you didn't sign up, just ignore this email and you won't hear from us again.</p><p>Questions? Reply to this email.</p><p>The Vinterest team<br><a href="https://vinterest.app" style="color:#8B1A2F">vinterest.app</a></p></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [email], reply_to: "hello@vinterest.app", subject: "Thank you for registering for the Vinterest beta", text, html }),
    });
    if (!res.ok) console.warn("Resend refused the confirmation email:", res.status);
  } catch (e) {
    console.warn("Resend couldn't be reached:", e && e.message);
  }
}

// Tells the team about a new sign-up: everything the form collected, so the invite can be sent
// without opening the database. Same rules as the confirmation: a failure is logged and dropped.
async function notifyTeam(env, { first, last, country, platform, email, source }) {
  const from = env.RESEND_FROM || "Vinterest <hello@vinterest.app>";
  const phone = platform === "ios" ? "iPhone (iOS)" : "Android";
  const lines = [["Name", `${first} ${last}`], ["Email", email], ["Country", country], ["Phone", phone], ["Came from", sourceLine(source || {})], ["Signed up", new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC"]];
  const text = `New beta sign-up\n\n${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px"><p><strong>New beta sign-up</strong></p><table style="border-collapse:collapse">${lines.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#666">${k}</td><td style="padding:2px 0">${escapeHtml(v)}</td></tr>`).join("")}</table></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [env.BETA_NOTIFY_TO], reply_to: email, subject: `Beta sign-up: ${first} ${last} (${phone}, ${country})`, text, html }),
    });
    if (!res.ok) console.warn("Resend refused the sign-up notice:", res.status, await res.text().catch(() => ""));
  } catch (e) {
    console.warn("Resend couldn't be reached for the sign-up notice:", e && e.message);
  }
}

// Where the visitor came from: the referring site's host only (never its path, which can hold a
// search or a person's page), dropped when it's this site itself, and the three UTM tags as written
// on the link. Anything else in `source` is ignored.
const OWN_HOSTS = /(^|\.)vinterest\.app$|\.pages\.dev$|^localhost$/;
function cleanSource(src) {
  const s = src && typeof src === "object" ? src : {};
  let referrer = "";
  try {
    const u = new URL(String(s.referrer || ""));
    if (/^https?:$/.test(u.protocol) && !OWN_HOSTS.test(u.hostname)) referrer = u.hostname.toLowerCase().replace(/^www\./, "").slice(0, 100);
  } catch (e) { /* not an address: none */ }
  const tag = (v) => clean(v, 100).toLowerCase();
  return { referrer, utm_source: tag(s.utm_source), utm_medium: tag(s.utm_medium), utm_campaign: tag(s.utm_campaign) };
}
// "instagram / social / beta", else the referring site, else "direct": one line for the email.
const sourceLine = (src) => [src.utm_source, src.utm_medium, src.utm_campaign].filter(Boolean).join(" / ") + (src.referrer ? `${src.utm_source ? " via " : ""}${src.referrer}` : "") || "direct (no link or referring site)";

// Exported so tests can run it without Cloudflare.
export async function handleBeta(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  const host = new URL(request.url).host;
  const origin = request.headers.get("origin");
  if (origin) {
    let oh = "";
    try { oh = new URL(origin).host; } catch (e) { /* falls through to the refusal below */ }
    if (oh !== host && !ALLOWED_HOSTS.test(oh)) return json({ error: "That request didn't come from the Vinterest website." }, 403);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (limited(ip)) return json({ error: "Too many tries. Please wait a few minutes and try again." }, 429);

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "That was too much to send." }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: "That didn't look like a sign-up." }, 400); }

  // A hidden field people can't see and bots fill in: pretend it worked.
  if (body && body.website) return json({ ok: true });

  const first = clean(body.first_name, 80), last = clean(body.last_name, 80);
  const country = clean(body.country, 8).toUpperCase(); // not cut to 2: "Britain" must be refused, not become BR
  const platform = clean(body.platform, 8).toLowerCase();
  const email = clean(body.email, 254).toLowerCase();
  if (!first) return json({ error: "Add your first name." }, 400);
  if (!last) return json({ error: "Add your last name." }, 400);
  if (!/^[A-Z]{2}$/.test(country)) return json({ error: "Pick your country." }, 400);
  if (platform !== "ios" && platform !== "android") return json({ error: "Pick your phone." }, 400);
  const source = cleanSource(body.source);
  // Only the columns that have a value, so a sign-up with no source writes nulls, not empty strings.
  const sourceCols = Object.fromEntries(Object.entries(source).filter(([, v]) => v));
  if (!EMAIL.test(email)) return json({ error: "That email address doesn't look right." }, 400);

  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json({ error: "Beta sign-ups aren't open just yet. Please check back soon." }, 503);
  // A failure to save answers 503, never 502: Cloudflare keeps 502 and 504 for its own origin errors
  // and replaces a Worker's 502 with its "Bad gateway" page, so the page would lose these words.
  let res;
  try {
    // ignore-duplicates: signing up twice is still "you're on the list", and reveals nothing about who is.
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/beta_signups?on_conflict=email`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SECRET_KEY, "content-type": "application/json", prefer: `resolution=ignore-duplicates,return=${env.RESEND_API_KEY ? "representation" : "minimal"}` },
      body: JSON.stringify({ first_name: first, last_name: last, country, platform, email, ...sourceCols }),
    });
  } catch (e) {
    return json({ error: "We couldn't save that just now. Please try again in a moment." }, 503);
  }
  if (!res.ok) return json({ error: "We couldn't save that just now. Please try again in a moment." }, 503);
  // Only a new sign-up gets the email: a repeat is ignored by the database and returns no row, so
  // submitting the form again can't be used to send someone email.
  if (env.RESEND_API_KEY) {
    let inserted = [];
    try { inserted = await res.json(); } catch (e) { /* no row: no email */ }
    if (Array.isArray(inserted) && inserted.length) {
      // One after the other: Resend allows two requests a second, and two fired together can get a 429.
      const sending = sendConfirmation(env, { first, email }).then(() => (env.BETA_NOTIFY_TO ? notifyTeam(env, { first, last, country, platform, email, source }) : undefined));
      if (ctx && ctx.waitUntil) ctx.waitUntil(sending); else await sending;
    }
  }
  return json({ ok: true });
}

/* vinterest.app/get: one link for both apps (a QR code, a bio link, a post). An iPhone or iPad goes to the App Store, an Android
   phone to Google Play, anything else to the page's download section, which shows both. The store addresses can be changed
   with APP_STORE_URL and PLAY_STORE_URL, as the page's are at build time. */
export const APP_STORE = "https://apps.apple.com/app/id6819741453";
export const PLAY_STORE = "https://play.google.com/store/apps/details?id=app.vinterest";
export function storeFor(ua) {
  ua = ua || "";
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "";
}
export function handleGet(request, env = {}) {
  const which = storeFor(request.headers.get("user-agent"));
  const ok = (v, d) => (/^https:\/\/[^\s"'<>]+$/.test(v || "") ? v : d);
  const to = which === "ios" ? ok(env.APP_STORE_URL, APP_STORE) : which === "android" ? ok(env.PLAY_STORE_URL, PLAY_STORE) : new URL("/#beta", request.url).toString();
  // Never cached: the same address answers differently for each kind of phone.
  return new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store", vary: "user-agent" } });
}

/* The ads' download-link form (/app-link/, site/app-link.html, not linked from the site): a first name and an email
   address, saved to Supabase `app_link_requests` (0022) and sent one email with both store links. Like the beta form,
   only a new address gets the email, so the form can't be used to send someone mail twice, and each use deletes
   requests older than LINK_KEEP_DAYS, which is what the privacy notice promises. */
const LINK_KEEP_DAYS = 90;
async function sendAppLink(env, { first, email }) {
  const from = env.RESEND_FROM || "Vinterest <hello@vinterest.app>";
  const ios = APP_STORE, android = PLAY_STORE, get = "https://vinterest.app/get";
  const text = `Hi ${first},\n\nHere's Vinterest, the wine app built just for you. Open this on your phone:\n\n${get}\n\niPhone: ${ios}\nAndroid: ${android}\n\nScan a label and see if you'll like it, worked out from your own ratings.\n\nYou asked for this link on vinterest.app, and this is the only email we'll send you. If it wasn't you, just ignore it.\n\nThe Vinterest team\nhttps://vinterest.app`;
  const btn = (href, label) => `<a href="${href}" style="display:inline-block;background:#8B1A2F;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px;margin:0 8px 8px 0">${label}</a>`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px"><p>Hi ${escapeHtml(first)},</p><p><strong>Here's Vinterest, the wine app built just for you.</strong> Open this email on your phone and tap your store:</p><p>${btn(ios, "Download on the App Store")}${btn(android, "Get it on Google Play")}</p><p>Scan a label and see if you'll like it, worked out from your own ratings.</p><p style="color:#666;font-size:14px">You asked for this link on vinterest.app, and this is the only email we'll send you. If it wasn't you, just ignore it.</p><p>The Vinterest team<br><a href="https://vinterest.app" style="color:#8B1A2F">vinterest.app</a></p></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [email], reply_to: "hello@vinterest.app", subject: "Your Vinterest download link", text, html }),
    });
    if (!res.ok) console.warn("Resend refused the download link email:", res.status);
  } catch (e) {
    console.warn("Resend couldn't be reached for the download link:", e && e.message);
  }
}
async function forgetOldLinks(env) {
  const before = new Date(Date.now() - LINK_KEEP_DAYS * 86400000).toISOString();
  try {
    await fetch(`${env.SUPABASE_URL}/rest/v1/app_link_requests?created_at=lt.${encodeURIComponent(before)}`, { method: "DELETE", headers: { apikey: env.SUPABASE_SECRET_KEY, prefer: "return=minimal" } });
  } catch (e) { /* next time */ }
}
export async function handleAppLink(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  const host = new URL(request.url).host;
  const origin = request.headers.get("origin");
  if (origin) {
    let oh = "";
    try { oh = new URL(origin).host; } catch (e) { /* refused below */ }
    if (oh !== host && !ALLOWED_HOSTS.test(oh)) return json({ error: "That request didn't come from the Vinterest website." }, 403);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (limited(ip)) return json({ error: "Too many tries. Please wait a few minutes and try again." }, 429);
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "That was too much to send." }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: "That didn't look right." }, 400); }
  if (body && body.website) return json({ ok: true }); // the hidden field only bots fill in
  const first = clean(body.first_name, 80);
  const email = clean(body.email, 254).toLowerCase();
  if (!first) return json({ error: "Add your first name." }, 400);
  if (!EMAIL.test(email)) return json({ error: "That email address doesn't look right." }, 400);
  const sourceCols = Object.fromEntries(Object.entries(cleanSource(body.source)).filter(([, v]) => v));
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json({ error: "We can't send links just now. Please try again soon." }, 503);
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/app_link_requests?on_conflict=email`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SECRET_KEY, "content-type": "application/json", prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ first_name: first, email, ...sourceCols }),
    });
  } catch (e) {
    return json({ error: "We couldn't send that just now. Please try again in a moment." }, 503);
  }
  if (!res.ok) return json({ error: "We couldn't send that just now. Please try again in a moment." }, 503);
  let inserted = [];
  try { inserted = await res.json(); } catch (e) { /* no row: no email */ }
  const work = [forgetOldLinks(env)];
  if (env.RESEND_API_KEY && Array.isArray(inserted) && inserted.length) work.push(sendAppLink(env, { first, email }));
  const all = Promise.all(work);
  if (ctx && ctx.waitUntil) ctx.waitUntil(all); else await all;
  return json({ ok: true });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/beta") return handleBeta(request, env, ctx);
    if (url.pathname === "/api/app-link") return handleAppLink(request, env, ctx);
    if (url.pathname === "/api/country") {
      const c = request.headers.get("cf-ipcountry") || (request.cf && request.cf.country) || "";
      return json({ country: /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? c : "" });
    }
    // One address for search engines: www goes to the bare domain, and every other host (the
    // pages.dev previews) is served but kept out of search, so it never competes with vinterest.app.
    if (url.hostname === "www.vinterest.app") return Response.redirect(`https://vinterest.app${url.pathname}${url.search}`, 301);
    if (url.pathname === "/get" || url.pathname === "/get/") return handleGet(request, env);
    // The redesign was previewed at /v2/ before it became the front page; its pictures still live under /v2/.
    if (url.pathname === "/v2" || url.pathname === "/v2/") return Response.redirect(`${url.origin}/${url.search}`, 301);
    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get("content-type") || "";
    const out = new Response(res.body, res);
    // Pages, scripts and styles are re-checked each visit (they carry a version in the address);
    // fonts and images can be kept.
    if (/text\/html|javascript|text\/css/.test(type)) out.headers.set("cache-control", "no-cache, must-revalidate");
    else if (/^\/(fonts|icons)\//.test(url.pathname) || url.pathname === "/logo.png") out.headers.set("cache-control", "public, max-age=2592000");
    out.headers.set("x-content-type-options", "nosniff");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    if (url.hostname !== "vinterest.app") out.headers.set("x-robots-tag", "noindex");
    return out;
  },
};
