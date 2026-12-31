// The email that goes out with every merge to main (.github/workflows/notify.yml, job `release`; docs/notify.md
// "With every merge"): what merged, the release notes the merge added or changed, a link to those notes and a link to
// the main deploy (Carey, 15 Dec 2026). Sent through Resend to the RELEASE_TO variable (Martin; never in the repo).
//
//   RESEND_API_KEY   the Resend key (a GitHub secret). Without it nothing is sent and the script says so.
//   RELEASE_TO       who gets it: one address or several, comma-separated (a GitHub variable)
//   RESEND_FROM      the sender, default "Vinterest <hello@vinterest.app>"; NOTIFY_REPLY_TO where a reply goes
//   RELEASE_COMMIT   the merge commit's message
//   RELEASE_FILES    the files the merge changed, one a line (git diff --name-only HEAD^1 HEAD)
//   RELEASE_BEFORE   path to the release notes as they were before the merge (may not exist)
//   RELEASE_AFTER    path to the release notes after it, default site/teams/_internal-notes.html
//
// `--dry` prints the email instead of sending it (tests/notify.spec.js).
import fs from 'node:fs';
import { titleOf } from './notify.mjs';

const env = process.env, dry = process.argv.includes('--dry');
export const NOTES_URL = 'https://internal.vinterest.team/';
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unent = (s) => String(s || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// Text of a piece of the notes, with only its bold kept as **…** so the email can set it in bold again.
const plain = (h) => unent(String(h || '').replace(/<\/?(b|strong)>/g, '**').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').replace(/\*\*\s*\*\*/g, '').trim();

// A merge to main: GitHub's merge commit ("Merge pull request #155 from …") or a squash ("Title (#155)").
export function prOf(commit) {
  const first = String(commit || '').split('\n')[0];
  const m = first.match(/^Merge pull request #(\d+)/i) || first.match(/\(#(\d+)\)\s*$/);
  return m ? Number(m[1]) : null;
}

// Each dated post: its id, its date, its groups (heading, lead, points) and its raw markup for comparing.
export function posts(html) {
  const s = String(html || ''), marks = [...s.matchAll(/<div class="in-date" id="(rn-\d{4}-\d{2}-\d{2})"><h3>([^<]*)<\/h3>/g)];
  return marks.map((m, i) => {
    const raw = s.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : s.lastIndexOf('</section>') > m.index ? s.lastIndexOf('</section>') : s.length);
    const groups = [...raw.matchAll(/<div class="in-n[^"]*" id="([^"]+)">([\s\S]*?)(?=<div class="in-n|$)/g)].map((g) => {
      const body = g[2], h = body.match(/<h3>([\s\S]*?)<\/h3>/), lead = body.match(/<p class="in-lead">([\s\S]*?)<\/p>/);
      const points = [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((x) => plain(x[1])).filter(Boolean);
      const paras = points.length ? [] : [...body.matchAll(/<p(?! class="in-lead")[^>]*>([\s\S]*?)<\/p>/g)].map((x) => plain(x[1])).filter(Boolean);
      return { id: g[1], title: plain(h && h[1]), lead: plain(lead && lead[1]), points: points.length ? points : paras, ask: /in-ask/.test(g[0]) };
    }).filter((g) => g.title);
    return { id: m[1], date: plain(m[2]), raw: raw.replace(/\s+/g, ' ').trim(), groups };
  });
}

// The posts this merge brought, newest first: a new post, one that gained or lost a group or a point, and any the
// merge names in its message as "[notes rn-2026-12-14]" (work that reached main earlier and wasn't emailed). A post
// whose wording alone was touched isn't sent again.
const shape = (p) => p.groups.map((g) => `${g.id}:${g.points.length}`).join('|');
export const named = (commit) => [...String(commit || '').matchAll(/\[notes\s+(rn-\d{4}-\d{2}-\d{2})\]/gi)].map((m) => m[1]);
export function changed(before, after, also = []) {
  const old = new Map(posts(before).map((p) => [p.id, shape(p)]));
  return posts(after).filter((p) => also.includes(p.id) || old.get(p.id) !== shape(p));
}

// Where what changed can be seen on main, Agency first since the notes are Agency's.
export const APPS = [
  { name: 'Vinterest Agency', url: 'https://vinterest.pages.dev/agency/', re: /^(seller-|data\/seller-|prompts\/seller-|seller\/)/ },
  { name: 'Vinterest Teams', url: 'https://vinterest.pages.dev/team/', re: /^(team-|data\/team-|prompts\/team-|team\/)/ },
  { name: 'The consumer app', url: 'https://vinterest.pages.dev/', re: /^(pwa-|flow-|index\.html|prompts\/(?!team-|seller-)|data\/(?!team-|seller-))/ },
  { name: 'The Teams website', url: 'https://vinterest.team/', re: /^site\/teams\/(?!_internal)/ },
  { name: 'The Agency website', url: 'https://vinterest.agency/', re: /^site\/agency\// },
  { name: 'The website', url: 'https://vinterest.app/', re: /^site\/(?!teams\/|agency\/)/ },
];
export function appsOf(files) {
  const fs_ = String(files || '').split('\n').map((f) => f.trim()).filter(Boolean);
  const hit = APPS.filter((a) => fs_.some((f) => a.re.test(f)));
  return hit.length ? hit : [APPS[0]];
}

// A merge that is the consumer app's alone (the app or vinterest.app, with nothing of Agency's or Teams' and no release
// notes) is not emailed: the notes and the reader are Agency's (Carey, 30 Dec 2026).
const CONSUMER = ['The consumer app', 'The website'];
export function consumerOnly(files) {
  const fs_ = String(files || '').split('\n').map((f) => f.trim()).filter(Boolean);
  const hit = APPS.filter((a) => fs_.some((f) => a.re.test(f)));
  // Nothing of Agency's or Teams' in it: the consumer app, its website, or only scripts, docs and social films.
  return hit.every((a) => CONSUMER.includes(a.name));
}

export function compose(e, notesBefore, notesAfter) {
  const what = titleOf(e.RELEASE_COMMIT).replace(/^Agency\s*[:\-–]\s*/i, ''), pr = prOf(e.RELEASE_COMMIT);
  const apps = appsOf(e.RELEASE_FILES), main = apps[0], agency = apps.some((a) => a === APPS[0]);
  const fresh = changed(notesBefore, notesAfter, named(e.RELEASE_COMMIT)), latest = posts(notesAfter)[0];
  const subject = `${agency ? 'Vinterest Agency' : 'Vinterest'}: ${what || 'a new update is live'}`.slice(0, 160);
  const link = (p) => `${NOTES_URL}#${p.id}`;
  const intro = `${what ? `"${what}" is now on main` : 'A new update is on main'} and will be live within a couple of minutes.`;
  const bold = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  // Plain text
  const t = [intro, '', `${main.name}: ${main.url}`, ...apps.slice(1).map((a) => `Also changed, ${a.name}: ${a.url}`), ''];
  if (fresh.length) fresh.forEach((p) => {
    t.push(`Release notes, ${p.date}: ${link(p)}`, '');
    p.groups.forEach((g) => { t.push(g.title.toUpperCase()); if (g.lead) t.push(g.lead); g.points.forEach((x) => t.push(`- ${x.replace(/\*\*/g, '')}`)); t.push(''); });
  });
  else t.push(`No new release notes came with this merge.${latest ? ` The latest are here: ${link(latest)}` : ''}`, '');
  t.push(`Release notes: ${fresh.length ? link(fresh[0]) : latest ? link(latest) : NOTES_URL}`, '', `Sent from Vinterest's build${pr ? ` (pull request ${pr})` : ''}. Reply to this email to answer.`);
  // HTML
  const btn = (href, label, solid) => `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;${solid ? 'background:#8B1A2F;color:#fff' : 'border:1px solid #8B1A2F;color:#8B1A2F'};text-decoration:none;font-weight:bold">${esc(label)}</a>`;
  const notesHref = fresh.length ? link(fresh[0]) : latest ? link(latest) : NOTES_URL;
  let h = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#15110A;max-width:620px">`;
  h += `<p style="margin:0 0 16px">${esc(intro)}</p><p style="margin:0 0 18px">${btn(main.url, `Open ${main.name}`, true)}${btn(notesHref, 'Read the release notes', false)}</p>`;
  if (apps.length > 1) h += `<p style="margin:0 0 18px;font-size:14px;color:#55505a">Also changed: ${apps.slice(1).map((a) => `<a href="${esc(a.url)}" style="color:#8B1A2F">${esc(a.name)}</a>`).join(', ')}</p>`;
  if (fresh.length) fresh.forEach((p) => {
    h += `<h2 style="font-size:20px;margin:26px 0 4px">Release notes, ${esc(p.date)}</h2><p style="margin:0 0 12px;font-size:13px"><a href="${esc(link(p))}" style="color:#8B1A2F">${esc(link(p))}</a></p>`;
    p.groups.forEach((g) => {
      h += `<h3 style="font-size:16px;margin:18px 0 4px;${g.ask ? 'color:#8B1A2F' : ''}">${esc(g.title)}</h3>`;
      if (g.lead) h += `<p style="margin:0 0 6px;color:#55505a">${bold(g.lead)}</p>`;
      if (g.points.length) h += `<${g.ask ? 'ol' : 'ul'} style="margin:0 0 6px;padding-left:20px">${g.points.map((x) => `<li style="margin:0 0 6px">${bold(x)}</li>`).join('')}</${g.ask ? 'ol' : 'ul'}>`;
    });
  });
  else h += `<p style="margin:0 0 14px;color:#55505a">No new release notes came with this merge.${latest ? ` The latest are from ${esc(latest.date)}.` : ''}</p>`;
  h += `<p style="margin:24px 0 0;color:#6b6b72;font-size:13px">Sent from Vinterest's build${pr ? ` (pull request ${pr})` : ''}. Reply to this email to answer.</p></div>`;
  return { subject, text: t.join('\n'), html: h, posts: fresh.map((p) => p.id), apps: apps.map((a) => a.url), send: fresh.length > 0 || !consumerOnly(e.RELEASE_FILES) };
}

async function main() {
  if (!prOf(env.RELEASE_COMMIT)) { console.log('Not a merge of a pull request: nothing sent.'); return; }
  const read = (p) => { try { return p ? fs.readFileSync(p, 'utf8') : ''; } catch { return ''; } };
  const msg = compose(env, read(env.RELEASE_BEFORE), read(env.RELEASE_AFTER || 'site/teams/_internal-notes.html'));
  const to = (env.RELEASE_TO || '').split(',').map((s) => s.trim()).filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
  if (dry) { console.log(JSON.stringify({ to: to.length, ...msg }, null, 1)); return; }
  if (!msg.send) { console.log('The consumer app alone, with no release notes: nothing sent.'); return; }
  const missing = [!env.RESEND_API_KEY && 'the RESEND_API_KEY secret', !to.length && 'the RELEASE_TO variable'].filter(Boolean);
  if (missing.length) { console.log(`Nothing sent: ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set (repository Settings, Secrets and variables, Actions).`); return; }
  const { posts: _p, apps: _a, send: _s, ...mail } = msg;
  const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.RESEND_FROM || 'Vinterest <hello@vinterest.app>', to, ...(env.NOTIFY_REPLY_TO ? { reply_to: env.NOTIFY_REPLY_TO } : {}), ...mail }) });
  if (!res.ok) { console.error(`Resend refused it: ${res.status} ${(await res.text()).slice(0, 300)}`); process.exit(1); }
  console.log(`Sent "${msg.subject}" to ${to.length} ${to.length === 1 ? 'person' : 'people'}${msg.posts.length ? `, with the release notes of ${msg.posts.join(', ')}` : ''}.`);
}
if (process.argv[1] && process.argv[1].endsWith('release-email.mjs')) main().catch((e) => { console.error(e.message || e); process.exit(1); });
