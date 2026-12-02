// site/agency/_worker.js — the vinterest.agency website's Cloudflare Pages Worker (advanced mode).
// Serves the static site, and handles the one route the page needs:
//   POST /api/talk    someone asking to talk -> Supabase `agency_requests`, then two emails through Resend:
//                     a confirmation to the person, and the request itself to us
//
// Set in Cloudflare Pages -> vinterest-agency -> Settings -> Variables and secrets (Production and Preview):
//   SUPABASE_URL          https://<project-ref>.supabase.co   (the same project as the app)
//   SUPABASE_SECRET_KEY   (secret) the server key. It never reaches the browser.
// Optional, for the emails (sent after a request is saved; a failure never fails the request):
//   RESEND_API_KEY        (secret) a Resend API key. Without it, no email is sent and nothing else changes.
//   RESEND_FROM           the sender, default "Vinterest Agency <hello@vinterest.app>" (its domain must be verified in Resend)
//   TALK_NOTIFY           where new requests are sent, default hello@vinterest.app (a comma list is fine)
// Without the Supabase pair, /api/talk answers 503 and the page says so; nothing else breaks.
// The table comes from supabase/migrations/0012_agency_requests.sql. Setup steps: docs/agency-site-setup.md.
//
// With this file present Cloudflare applies neither _redirects nor _headers, so the www redirect and the few
// headers that matter are done here.

const HOME = "vinterest.agency";
const ALLOWED_HOSTS = /^(vinterest\.agency|www\.vinterest\.agency|localhost(:\d+)?|127\.0\.0\.1(:\d+)?|([a-z0-9-]+\.)?vinterest-agency\.pages\.dev)$/;
const MAX_BODY_BYTES = 8 * 1024;

// Best-effort, per isolate: a guard against a script hammering the form, not a hard limit.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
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
const clean = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const cleanText = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The choices the form offers. Anything else is refused, so the table holds only these.
export const TALK = {
  roles: { owner: "Owner or principal", manager: "Sales manager", rep: "Sales rep", other: "Something else" },
  seats: ["1–3", "4–10", "11–25", "More than 25"],
};

// Reads and checks a request. Returns {row} or {error}, the error in words the page can show.
export function readTalk(body) {
  const b = body || {};
  const row = {
    first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80), email: clean(b.email, 254).toLowerCase(),
    company: clean(b.company, 120), role: clean(b.role, 20), seats: clean(b.seats, 20), market: clean(b.market, 120), message: cleanText(b.message, 2000) || null,
  };
  if (!row.first_name || !row.last_name) return { error: "Please give your first and last name." };
  if (!EMAIL.test(row.email)) return { error: "That email address doesn't look right." };
  if (!row.company) return { error: "Please tell us the name of your agency." };
  if (!(row.role in TALK.roles)) return { error: "Please choose your role." };
  if (!TALK.seats.includes(row.seats)) return { error: "Please say how many reps you have on the road." };
  if (!row.market) return { error: "Please tell us where you sell." };
  return { row };
}

async function resend(env, msg) {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.RESEND_FROM || "Vinterest Agency <hello@vinterest.app>", ...msg }),
    });
    if (!res.ok) console.warn("Resend refused an email:", res.status);
  } catch (e) {
    console.warn("Resend couldn't be reached:", e && e.message);
  }
}

// The two emails a saved request sends: a confirmation to the person, and the request to us.
export function talkEmails(env, r) {
  const confirm = {
    to: [r.email], reply_to: "hello@vinterest.app", subject: "Thanks for asking about Vinterest Agency",
    text: `Hi ${r.first_name},\n\nThanks for asking about Vinterest Agency for ${r.company}. We'll reply within two working days.\n\nIf you didn't ask, just ignore this email and you won't hear from us again.\n\nVinterest Agency\nhttps://${HOME}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px"><p>Hi ${escapeHtml(r.first_name)},</p><p>Thanks for asking about Vinterest Agency for <strong>${escapeHtml(r.company)}</strong>. We'll reply within two working days.</p><p>If you didn't ask, just ignore this email and you won't hear from us again.</p><p>Vinterest Agency<br><a href="https://${HOME}" style="color:#8a6a1c">${HOME}</a></p></div>`,
  };
  const lines = [["Name", `${r.first_name} ${r.last_name}`], ["Email", r.email], ["Agency", r.company], ["Role", TALK.roles[r.role]], ["Reps on the road", r.seats], ["Where they sell", r.market], ["Message", r.message || "(none)"]];
  const notify = {
    to: String(env.TALK_NOTIFY || "hello@vinterest.app").split(",").map((s) => s.trim()).filter(Boolean), reply_to: r.email,
    subject: `Vinterest Agency: ${r.company}, ${r.market}`,
    text: lines.map(([k, v]) => `${k}: ${v}`).join("\n"),
    html: `<table style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;border-collapse:collapse">${lines.map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;color:#666;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`).join("")}</table>`,
  };
  return [confirm, notify];
}

// Exported so tests can run it without Cloudflare.
export async function handleTalk(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  const host = new URL(request.url).host;
  const origin = request.headers.get("origin");
  if (origin) {
    let oh = "";
    try { oh = new URL(origin).host; } catch (e) { /* refused below */ }
    if (oh !== host && !ALLOWED_HOSTS.test(oh)) return json({ error: "That request didn't come from the Vinterest Agency website." }, 403);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (limited(ip)) return json({ error: "Too many tries. Please wait a few minutes and try again." }, 429);

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "That was too much to send." }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: "That didn't look like a request from the form." }, 400); }
  if (body && body.website) return json({ ok: true }); // the hidden field only bots fill in

  const { row, error } = readTalk(body);
  if (error) return json({ error }, 400);
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json({ error: "The form isn't open just yet. Please email hello@vinterest.app." }, 503);
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/agency_requests`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SECRET_KEY, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify(row),
    });
  } catch (e) {
    return json({ error: "We couldn't save that just now. Please try again in a moment." }, 502);
  }
  if (!res.ok) return json({ error: "We couldn't save that just now. Please try again in a moment." }, 502);
  if (env.RESEND_API_KEY) {
    const sending = Promise.all(talkEmails(env, row).map((m) => resend(env, m)));
    if (ctx && ctx.waitUntil) ctx.waitUntil(sending); else await sending;
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOME}`) return Response.redirect(`https://${HOME}${url.pathname}${url.search}`, 301);
    if (url.pathname === "/api/talk") return handleTalk(request, env, ctx);
    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get("content-type") || "";
    const out = new Response(res.body, res);
    // Pages, scripts and styles are re-checked each visit (they carry a version in the address); fonts are kept.
    if (/text\/html|javascript|text\/css/.test(type)) out.headers.set("cache-control", "no-cache, must-revalidate");
    else if (/^\/fonts\//.test(url.pathname)) out.headers.set("cache-control", "public, max-age=2592000");
    // Only the real address is for search engines: never a preview, and never the app the pictures are taken from.
    if (url.hostname !== HOME || url.pathname.startsWith("/app/")) out.headers.set("x-robots-tag", "noindex, nofollow");
    out.headers.set("x-content-type-options", "nosniff");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    return out;
  },
};
