// site/teams/_worker.js — the vinterest.team website's Cloudflare Pages Worker (advanced mode).
// Serves the static site, and handles the one route the page needs:
//   POST /api/pilot    a pilot request -> Supabase `pilot_requests`, then two emails through Resend:
//                      a confirmation to the person, and the request itself to us
//   GET  /api/country  the visitor's country as Cloudflare sees it, to pre-select the country box
//
// Set in Cloudflare Pages -> vinterest-teams -> Settings -> Variables and secrets (Production and Preview):
//   INTERNAL_USERS        (secret) who may open the internal page: {"username": "password", ...}. Unset, the page is a 404.
//   SUPABASE_URL          https://<project-ref>.supabase.co   (the same project as the app)
//   SUPABASE_SECRET_KEY   (secret) the server key. It never reaches the browser.
// Optional, for the emails (sent after a request is saved; a failure never fails the request):
//   RESEND_API_KEY        (secret) a Resend API key. Without it, no email is sent and nothing else changes.
//   RESEND_FROM           the sender, default "Vinterest Teams <hello@vinterest.app>" (its domain must be verified in Resend)
//   PILOT_NOTIFY          where new requests are sent, default hello@vinterest.app (a comma list is fine)
// Without the Supabase pair, /api/pilot answers 503 and the page says so; nothing else breaks.
// The table comes from supabase/migrations/0008_pilot_requests.sql. Setup steps: docs/site-setup.md.
//
// With this file present Cloudflare applies neither _redirects nor _headers, so the www redirect and
// the few headers that matter are done here.

const ALLOWED_HOSTS = /^(vinterest\.team|www\.vinterest\.team|localhost(:\d+)?|127\.0\.0\.1(:\d+)?|([a-z0-9-]+\.)?vinterest-teams\.pages\.dev)$/;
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
export const PILOT = {
  types: { restaurant: "Restaurant", fine_dining: "Fine dining restaurant", wine_bar: "Wine bar", group: "Restaurant group", winery: "Winery or tasting room", other: "Other" },
  pos: { square: "Square", toast: "Toast", clover: "Clover", lightspeed: "Lightspeed", zonal: "Zonal (Aztec)", tevalis: "Tevalis", eposnow: "Epos Now", micros: "Oracle Micros Simphony", aloha: "NCR Aloha", other: "Other", none: "None or not sure" },
  sites: ["1", "2–5", "6–20", "More than 20"],
  team: ["Under 10", "10–25", "26–50", "More than 50"],
  list: ["Under 50", "50–150", "150–400", "More than 400"],
};

// Reads and checks a request. Returns {row} or {error}, the error in words the page can show.
export function readPilot(body) {
  const b = body || {};
  const row = {
    first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80), email: clean(b.email, 254).toLowerCase(),
    company: clean(b.company, 120), role: clean(b.role, 80) || null, city: clean(b.city, 80),
    country: clean(b.country, 8).toUpperCase(), venue_type: clean(b.venue_type, 20), venue_type_other: clean(b.venue_type_other, 120) || null,
    sites: clean(b.sites, 20), team_size: clean(b.team_size, 20), pos: clean(b.pos, 20), pos_other: clean(b.pos_other, 80) || null,
    list_size: clean(b.list_size, 20), notes: cleanText(b.notes, 1000) || null,
  };
  if (!row.first_name) return { error: "Add your first name." };
  if (!row.last_name) return { error: "Add your last name." };
  if (!EMAIL.test(row.email)) return { error: "That email address doesn't look right." };
  if (!row.company) return { error: "Add your business name." };
  if (!row.city) return { error: "Add your city." };
  if (!/^[A-Z]{2}$/.test(row.country)) return { error: "Pick your country." };
  if (!PILOT.types[row.venue_type]) return { error: "Pick the type of business." };
  if (row.venue_type === "other" && !row.venue_type_other) return { error: "Tell us what kind of business it is." };
  if (row.venue_type !== "other") row.venue_type_other = null;
  if (!PILOT.sites.includes(row.sites)) return { error: "Pick how many locations you have." };
  if (!PILOT.team.includes(row.team_size)) return { error: "Pick the size of your front-of-house team." };
  if (!PILOT.pos[row.pos]) return { error: "Pick your POS system, or None or not sure." };
  if (row.pos === "other" && !row.pos_other) return { error: "Tell us which POS you use." };
  if (row.pos !== "other") row.pos_other = null;
  if (!PILOT.list.includes(row.list_size)) return { error: "Pick roughly how many wines are on your list." };
  return { row };
}

async function resend(env, msg) {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.RESEND_FROM || "Vinterest Teams <hello@vinterest.app>", ...msg }),
    });
    if (!res.ok) console.warn("Resend refused an email:", res.status);
  } catch (e) {
    console.warn("Resend couldn't be reached:", e && e.message);
  }
}

// The confirmation to the person, and the request itself to us (reply goes straight to them).
export function pilotEmails(env, r) {
  const type = r.venue_type === "other" ? r.venue_type_other : PILOT.types[r.venue_type];
  const pos = r.pos === "other" ? r.pos_other : PILOT.pos[r.pos];
  const confirm = {
    to: [r.email], reply_to: "hello@vinterest.app", subject: "Your Vinterest Teams pilot request",
    text: `Hi ${r.first_name},\n\nThanks for asking about a Vinterest Teams pilot for ${r.company}. We'll be in touch within two working days to talk about your list, your team and when you'd like to start.\n\nIf you didn't ask, just ignore this email and you won't hear from us again.\n\nQuestions? Reply to this email.\n\nVinterest Teams\nhttps://vinterest.team`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px"><p>Hi ${escapeHtml(r.first_name)},</p><p>Thanks for asking about a Vinterest Teams pilot for <strong>${escapeHtml(r.company)}</strong>. We'll be in touch within two working days to talk about your list, your team and when you'd like to start.</p><p>If you didn't ask, just ignore this email and you won't hear from us again.</p><p>Questions? Reply to this email.</p><p>Vinterest Teams<br><a href="https://vinterest.team" style="color:#8B1A2F">vinterest.team</a></p></div>`,
  };
  const lines = [
    ["Name", `${r.first_name} ${r.last_name}`], ["Email", r.email], ["Role", r.role || "—"], ["Business", r.company],
    ["Where", `${r.city}, ${r.country}`], ["Type", type], ["Locations", r.sites], ["Front-of-house team", r.team_size],
    ["POS", pos], ["Wines on the list", r.list_size], ["Notes", r.notes || "—"],
  ];
  const notify = {
    to: String(env.PILOT_NOTIFY || "hello@vinterest.app").split(",").map((s) => s.trim()).filter(Boolean), reply_to: r.email,
    subject: `Pilot request: ${r.company}, ${r.city}`,
    text: lines.map(([k, v]) => `${k}: ${v}`).join("\n"),
    html: `<table style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;border-collapse:collapse">${lines.map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;color:#666;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`).join("")}</table>`,
  };
  return [confirm, notify];
}

// Exported so tests can run it without Cloudflare.
export async function handlePilot(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  const host = new URL(request.url).host;
  const origin = request.headers.get("origin");
  if (origin) {
    let oh = "";
    try { oh = new URL(origin).host; } catch (e) { /* refused below */ }
    if (oh !== host && !ALLOWED_HOSTS.test(oh)) return json({ error: "That request didn't come from the Vinterest Teams website." }, 403);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (limited(ip)) return json({ error: "Too many tries. Please wait a few minutes and try again." }, 429);

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "That was too much to send." }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: "That didn't look like a pilot request." }, 400); }
  if (body && body.website) return json({ ok: true }); // the hidden field only bots fill in

  const { row, error } = readPilot(body);
  if (error) return json({ error }, 400);
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json({ error: "Pilot requests aren't open just yet. Please email hello@vinterest.app." }, 503);
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/pilot_requests`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SECRET_KEY, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify(row),
    });
  } catch (e) {
    return json({ error: "We couldn't save that just now. Please try again in a moment." }, 502);
  }
  if (!res.ok) return json({ error: "We couldn't save that just now. Please try again in a moment." }, 502);
  if (env.RESEND_API_KEY) {
    const sending = Promise.all(pilotEmails(env, row).map((m) => resend(env, m)));
    if (ctx && ctx.waitUntil) ctx.waitUntil(sending); else await sending;
  }
  return json({ ok: true });
}

/* The internal page (site/teams/_internal.html: every restaurant, its pages and what its demo holds) is for Vinterest's
   own team, behind a username and password: HTTP Basic sign-in against the INTERNAL_USERS secret, a JSON object of
   {"username": "password"} set in Cloudflare (Production and Preview), never in this repository. With no secret set the
   page is a 404, so it is never open by accident. It lives at internal.vinterest.team (a custom domain on this
   project, whose root is the page); vinterest.team/internal sends people there, and a preview serves it at /internal.
   The page is told who signed in (data-user on its body) so it can greet them by name. */
const INTERNAL_HOST = "internal.vinterest.team";
const INTERNAL_FILES = /^\/(site\.css$|site\.js$|logo\.png$|favicon|fonts\/|img\/|api\/)/;
function internalUsers(env) { try { const j = JSON.parse(env.INTERNAL_USERS || ""); return j && typeof j === "object" && !Array.isArray(j) && Object.keys(j).length ? j : null; } catch (e) { return null; } }
function sameText(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ b.charCodeAt(i); return d === 0; }
export function internalUser(request, users) {
  const m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(request.headers.get("authorization") || ""); if (!m) return null;
  let text = ""; try { text = new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))); } catch (e) { return null; }
  const at = text.indexOf(":"); if (at < 1) return null;
  const name = text.slice(0, at).trim().toLowerCase(), pass = text.slice(at + 1);
  // Every stored password is compared, so a wrong name takes as long as a wrong password.
  let who = null; for (const [u, p] of Object.entries(users)) if (sameText(pass, p) && u.toLowerCase() === name) who = u.toLowerCase();
  return who;
}
async function serveInternal(request, env, url, file = "/internal") {
  const users = internalUsers(env);
  if (!users) return new Response("Not found", { status: 404 });
  const who = internalUser(request, users);
  if (!who) return new Response("Sign in to see this page.", { status: 401, headers: { "www-authenticate": 'Basic realm="Vinterest Teams internal", charset="UTF-8"', "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  const res = await env.ASSETS.fetch(new Request(new URL(file, url.origin), { headers: { accept: "text/html" } }));
  const html = (await res.text()).replace('<body class="in dark">', `<body class="in dark" data-user="${who.replace(/[^a-z0-9_-]/g, "")}">`);
  return new Response(html, { status: res.status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" } });
}


/* A note left in feedback is emailed to whoever reads it (Carey, 15 Dec 2026: an email to me when Martin leaves
   feedback): the note, who left it and where, and a link. To FEEDBACK_TO (default carey@vinterest.app), never for a
   note that person left themselves, and only where RESEND_API_KEY is set; a failure never fails the save. */
export function feedbackEmail(env, n) {
  const to = String(env.FEEDBACK_TO || "carey@vinterest.app").split(",").map((x) => x.trim()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x) && x.split("@")[0].toLowerCase() !== String(n.who || "").toLowerCase());
  if (!to.length) return null;
  const e = (x) => String(x || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const name = String(n.who || "Someone").replace(/^./, (c) => c.toUpperCase()), where = (n.where || []).filter(([, v]) => v);
  const place = (where.find(([k]) => k === "Tab") || where[0] || [])[1], link = /^https:\/\//.test(n.link || "") ? n.link : "https://vinterest.pages.dev/agency/";
  const subject = `${name} left a note${place ? ` on ${place}` : ""}`.slice(0, 160);
  const text = `${name} left a note${n.product ? ` in ${n.product}` : ""}:\n\n${n.note}\n\n${where.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nSee it here: ${link}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#15110A;max-width:620px"><p style="margin:0 0 12px">${e(name)} left a note${n.product ? ` in ${e(n.product)}` : ""}:</p><blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #8B1A2F;background:#f6f2ee;white-space:pre-wrap">${e(n.note)}</blockquote>${where.length ? `<table style="font-size:14px;margin:0 0 16px;border-collapse:collapse">${where.map(([k, v]) => `<tr><td style="padding:2px 14px 2px 0;color:#6b6b72;vertical-align:top">${e(k)}</td><td style="padding:2px 0">${e(v)}</td></tr>`).join("")}</table>` : ""}<p style="margin:0"><a href="${e(link)}" style="display:inline-block;padding:11px 18px;background:#8B1A2F;color:#fff;text-decoration:none;font-weight:bold">See it</a></p></div>`;
  return { to, subject, text, html };
}
async function sendFeedbackEmail(env, n) {
  const msg = env.RESEND_API_KEY ? feedbackEmail(env, n) : null; if (!msg) return;
  try { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ from: env.RESEND_FROM || "Vinterest <hello@vinterest.app>", ...msg }) });
    if (!r.ok) console.warn("Resend refused a feedback email:", r.status); } catch (err) { console.warn("Resend couldn't be reached:", err && err.message); }
}

/* Notes on the internal page's release notes (site/teams/_internal.html): whoever is signed in right-clicks a line, a
   picture or a question (a hold on a phone) and says what they think, as in Agency itself. They are kept in the same
   table as Agency's feedback (agency_feedback, tab "release-notes"), so one list holds both. Behind the page's own
   sign-in: no secret, a 404; no sign-in, a 401. POST {op: "add" | "list" | "set"}. */
const NOTES_TAB = "release-notes";
export async function handleInternalNotes(request, env) {
  const users = internalUsers(env);
  if (!users) return new Response("Not found", { status: 404 });
  const who = internalUser(request, users);
  if (!who) return json({ error: "Sign in to leave a note." }, 401, { "www-authenticate": 'Basic realm="Vinterest Teams internal", charset="UTF-8"' });
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  const origin = request.headers.get("origin");
  if (origin) { let oh = ""; try { oh = new URL(origin).host; } catch (e) { /* refused below */ } if (oh !== new URL(request.url).host) return json({ error: "That request didn't come from this page." }, 403); }
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json({ error: "Notes aren't set up here yet." }, 503);
  let b = null; try { const t = await request.text(); if (t.length <= 64 * 1024) b = JSON.parse(t); } catch (e) { /* refused below */ }
  if (!b || typeof b !== "object") return json({ error: "Bad request." }, 400);
  const db = (q, init = {}) => fetch(`${env.SUPABASE_URL}/rest/v1/${q}`, { ...init, headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, "content-type": "application/json", ...(init.headers || {}) } });
  const s = (x, n) => String(x || "").replace(/\s+/g, " ").trim().slice(0, n);
  try {
    if (b.op === "add") {
      const note = String(b.note || "").trim().slice(0, 40000);
      if (!note) return json({ error: "Write a note first." }, 400);
      const r = await db("agency_feedback", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify({ note, tab: NOTES_TAB, target: s(b.target, 400), snippet: s(b.snippet, 400), context: { page: "internal", section: s(b.section, 80), screen: s(b.screen, 20) }, added_by: who }) });
      if (!r.ok) return json({ error: "The note couldn't be saved just now." }, 502);
      const out = (await r.json())[0] || {};
      await sendFeedbackEmail(env, { who, note, product: "the internal page", link: "https://internal.vinterest.team/", where: [["Section", s(b.section, 80)], ["The words there", s(b.snippet, 400)]] });
      return json({ ok: true, id: out.id, created_at: out.created_at, added_by: who });
    }
    if (b.op === "list") {
      const r = await db(`agency_feedback?tab=eq.${NOTES_TAB}&select=id,note,status,target,snippet,context,added_by,created_at&order=created_at.asc&limit=500`);
      return r.ok ? json({ notes: await r.json(), user: who }) : json({ error: "The notes couldn't be read just now." }, 502);
    }
    // The prospects in Agency's shared space, as a line each for the internal page: counts only, never the lists.
    if (b.op === "prospects") {
      const r = await db("agency_prospects?select=id,agency,name,city,prospect,brief,added_by,updated_by,created_at,updated_at&order=updated_at.desc&limit=60");
      if (!r.ok) return json({ error: "The prospects couldn't be read just now." }, 502);
      const len = (x) => Array.isArray(x) ? x.length : 0, keys = (x) => x && typeof x === "object" ? Object.keys(x).length : 0;
      return json({ prospects: (await r.json()).map((p) => { const d = p.prospect || {}, bf = p.brief || {};
        return { id: p.id, name: p.name, city: p.city || (d.venue && d.venue.city) || "", wines: len(d.wines), glass: (d.wines || []).filter((w) => w && w.glass).length, dishes: len(d.dishes), cocktails: len(d.cocktails),
          spirits: len(d.bar && d.bar.spirits), bottles: keys(bf.bottles), written: s(bf.written, 30), visit: !!d.visit, added_by: p.added_by, updated_by: p.updated_by, created_at: p.created_at, updated_at: p.updated_at }; }) });
    }
    if (b.op === "set") {
      const done = b.status === "done";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(b.id || "")) || (!done && b.status !== "open")) return json({ error: "Bad request." }, 400);
      const r = await db(`agency_feedback?id=eq.${b.id}&tab=eq.${NOTES_TAB}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ status: done ? "done" : "open", done_by: done ? who : "", done_at: done ? new Date().toISOString() : null }) });
      return r.ok ? json({ ok: true }) : json({ error: "That couldn't be changed just now." }, 502);
    }
  } catch (e) { return json({ error: "The notes can't be reached just now." }, 502); }
  return json({ error: "Bad request." }, 400);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    {
      // Three pages behind the one sign-in: Agency (where the address lands), Teams and Store. On the internal address
      // they are /, /teams and /store; anywhere else /internal, /internal-teams and /internal-store, which is what the
      // pages' own navigation links to.
      const p = url.pathname.replace(/(\.html|\/)$/, ""), page = p === "/internal" ? "agency" : p === "/internal-teams" ? "teams" : p === "/internal-store" ? "store" : null, home = url.pathname === "/" || url.pathname === "/index.html";
      const file = (which) => which === "agency" ? "/internal" : "/internal-" + which, short = (which) => which === "agency" ? "" : which;
      if (url.hostname === INTERNAL_HOST) {
        if (home) return serveInternal(request, env, url);
        if (p === "/teams" || p === "/store") return serveInternal(request, env, url, file(p.slice(1)));
        if (page) return Response.redirect(`https://${INTERNAL_HOST}/${short(page)}`, 302);
        // Only the page's own files are served here; any other page of the site is on vinterest.team.
        if (!INTERNAL_FILES.test(url.pathname)) return Response.redirect(`https://vinterest.team${url.pathname}${url.search}`, 302);
      } else if (page) {
        return url.hostname === "vinterest.team" ? Response.redirect(`https://${INTERNAL_HOST}/${short(page)}`, 302) : serveInternal(request, env, url, file(page));
      }
    }
    if (url.hostname === "www.vinterest.team") return Response.redirect(`https://vinterest.team${url.pathname}${url.search}`, 301);
    if (url.pathname === "/api/internal-notes") return handleInternalNotes(request, env);
    if (url.pathname === "/api/pilot") return handlePilot(request, env, ctx);
    if (url.pathname === "/api/country") {
      const c = request.headers.get("cf-ipcountry") || (request.cf && request.cf.country) || "";
      return json({ country: /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? c : "" });
    }
    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get("content-type") || "";
    const out = new Response(res.body, res);
    // Pages, scripts and styles are re-checked each visit (they carry a version in the address);
    // fonts are kept, and images carry a version too.
    if (/text\/html|javascript|text\/css/.test(type)) out.headers.set("cache-control", "no-cache, must-revalidate");
    else if (/^\/fonts\//.test(url.pathname)) out.headers.set("cache-control", "public, max-age=2592000");
    if (url.pathname.startsWith("/for/") || /^\/internal(-teams|-store)?(\.html)?$/.test(url.pathname)) out.headers.set("x-robots-tag", "noindex, nofollow"); // private pages for one prospect, and our own
    out.headers.set("x-content-type-options", "nosniff");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    return out;
  },
};
