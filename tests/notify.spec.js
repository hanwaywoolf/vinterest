// The "something to look at" email (scripts/notify.mjs, .github/workflows/notify.yml).
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const run = (env, args = ['--dry']) => execFileSync('node', ['scripts/notify.mjs', ...args], { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });

test('a message sent by hand carries its words and its link', () => {
  const m = JSON.parse(run({ NOTIFY_TO: 'a@example.com, b@example.com, not-an-address', NOTIFY_SUBJECT: 'Seller is ready', NOTIFY_MESSAGE: 'The visit brief for Eloise is up.\n\n<b>Have a look</b>', NOTIFY_LINK: 'https://internal.vinterest.team/#seller' }));
  expect(m.to).toBe(2);
  expect(m.subject).toBe('Seller is ready');
  expect(m.text).toContain('The visit brief for Eloise is up.'); expect(m.text).toContain('https://internal.vinterest.team/#seller');
  expect(m.html).toContain('&lt;b&gt;Have a look&lt;/b&gt;'); // what was typed is text, never markup
});

test('a push to main is named by what was merged, and a link that is not https falls back to the internal page', () => {
  const m = JSON.parse(run({ NOTIFY_TO: 'a@example.com', NOTIFY_COMMIT: 'Merge pull request #96 from hanwaywoolf/claude/x\n\nVinterest Agency on the internal page [notify]', NOTIFY_LINK: 'javascript:alert(1)' }));
  expect(m.subject).toBe('Vinterest: Vinterest Agency on the internal page');
  expect(m.text).toContain('See it here: https://internal.vinterest.team/');
  expect(m.html).not.toContain('javascript:');
});

test('with no key or nobody to send to, nothing is sent and it says what is missing', () => {
  const out = run({}, []);
  expect(out).toContain('Nothing sent'); expect(out).toContain('RESEND_API_KEY'); expect(out).toContain('NOTIFY_TO');
});

// The email with every merge to main (scripts/release-email.mjs, the workflow's `release` job).
const fs = require('fs'), os = require('os');
const note = (date, groups) => `<div class="in-date" id="rn-${date}"><h3>${date}</h3><a href="#rn-${date}">Link to this post</a></div>\n` + groups.map(([id, t, li, ask]) => `<div class="in-n${ask ? ' in-ask' : ''}" id="rn-${date}-${id}"><h3>${t}</h3><ul>${li.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('\n');
const page = (...ps) => `<section class="in-v in-notes" id="agency-notes">\n${ps.join('\n')}\n</section>`;
const release = (env, before, after) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rel-')), b = path.join(dir, 'b.html'), a = path.join(dir, 'a.html');
  fs.writeFileSync(b, before); fs.writeFileSync(a, after);
  return JSON.parse(execFileSync('node', ['scripts/release-email.mjs', '--dry'], { cwd: ROOT, env: { PATH: process.env.PATH, RELEASE_BEFORE: b, RELEASE_AFTER: a, ...env }, encoding: 'utf8' }));
};
const old = note('2026-12-11', [['a', 'Earlier', ['<b>Old.</b> Already sent.']]]);

test('a merge carries the release notes it added, with links to them and to main', () => {
  const fresh = note('2026-12-15', [['notes', 'After the visit', ['<b>Wider notes.</b> The box takes the row&#39;s width.']], ['martin', 'For Martin to review', ['Write a long note on an iPad.'], true]]);
  const m = release({ RELEASE_TO: 'm@example.com', RELEASE_COMMIT: 'Merge pull request #156 from hanwaywoolf/claude/visit-notes\n\nAgency: wider visit notes, 20,000 characters', RELEASE_FILES: 'seller-extra.jsx\nsite/teams/_internal-notes.html' }, page(old), page(fresh, old));
  expect(m.to).toBe(1);
  expect(m.subject).toBe('Vinterest Agency: wider visit notes, 20,000 characters');
  expect(m.posts).toEqual(['rn-2026-12-15']);
  expect(m.text).toContain('https://internal.vinterest.team/#rn-2026-12-15'); expect(m.text).toContain('https://vinterest.pages.dev/agency/');
  expect(m.text).toContain("- Wider notes. The box takes the row's width."); expect(m.text).not.toContain('Already sent');
  expect(m.html).toContain('<b>Wider notes.</b>'); expect(m.html).toContain('<ol'); // the questions for Martin are numbered
});

test('a merge with no new notes says so and links the latest; every app it touched is linked', () => {
  const m = release({ RELEASE_COMMIT: 'Merge pull request #157 from hanwaywoolf/claude/x\n\nTeams: a fix', RELEASE_FILES: 'team-learn.js\npwa-components.jsx' }, page(old), page(old));
  expect(m.posts).toEqual([]); expect(m.subject).toBe('Vinterest: Teams: a fix');
  expect(m.text).toContain('No new release notes came with this merge. The latest are here: https://internal.vinterest.team/#rn-2026-12-11');
  expect(m.apps).toEqual(['https://vinterest.pages.dev/team/', 'https://vinterest.pages.dev/']);
});

test('a post whose wording alone changed is not sent again, and a merge can name an earlier post to send', () => {
  const reworded = old.replace('Already sent.', 'Already sent, reworded.'), env = { RELEASE_FILES: 'seller-fit.js' };
  expect(release({ ...env, RELEASE_COMMIT: 'Merge pull request #158 from a/b\n\nAgency: words' }, page(old), page(reworded)).posts).toEqual([]);
  const m = release({ ...env, RELEASE_COMMIT: 'Merge pull request #158 from a/b\n\nAgency: words [notes rn-2026-12-11]' }, page(old), page(reworded));
  expect(m.posts).toEqual(['rn-2026-12-11']); expect(m.subject).toBe('Vinterest Agency: words'); expect(m.text).toContain('Already sent, reworded.');
});

test('a merge of the consumer app alone sends nothing; with Agency or Teams in it, or release notes, it does', () => {
  const c = 'Merge pull request #218 from a/b\n\nThe 2.0 announcement';
  expect(release({ RELEASE_COMMIT: c, RELEASE_FILES: 'pwa-moments.jsx\ndata/whats-new.json\ntests/home.spec.js\nCLAUDE.md\nsite/index.html' }, page(old), page(old)).send).toBe(false);
  expect(release({ RELEASE_COMMIT: c, RELEASE_FILES: 'scripts/store-shots.mjs\nsocial/v2-live.mjs\ndocs/store-listing.md' }, page(old), page(old)).send).toBe(false);
  expect(release({ RELEASE_COMMIT: c, RELEASE_FILES: 'pwa-moments.jsx\nseller-match.js' }, page(old), page(old)).send).toBe(true);
  expect(release({ RELEASE_COMMIT: c, RELEASE_FILES: 'pwa-moments.jsx\nteam-learn.js' }, page(old), page(old)).send).toBe(true);
  const run = (env) => execFileSync('node', ['scripts/release-email.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
  expect(run({ RELEASE_COMMIT: c, RELEASE_FILES: 'pwa-moments.jsx', RELEASE_TO: 'm@example.com', RESEND_API_KEY: 'k', RELEASE_BEFORE: 'site/teams/_internal-notes.html' })).toContain('nothing sent');
});

test('a push to main that is not a merge sends nothing, and with no address nothing is sent', () => {
  const run = (env) => execFileSync('node', ['scripts/release-email.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
  expect(run({ RELEASE_COMMIT: 'Fix a typo' })).toContain('Not a merge');
  const out = run({ RELEASE_COMMIT: 'Merge pull request #1 from a/b\n\nX' }); expect(out).toContain('Nothing sent'); expect(out).toContain('RELEASE_TO');
});

// A note left in feedback is emailed to whoever reads it (feedbackEmail in _worker.js and site/teams/_worker.js).
test('a note Martin leaves in Agency or on the internal page is emailed to Carey; her own are not, and nothing is sent without a key', async () => {
  const load = async (file, tag) => { const c = path.join(os.tmpdir(), `worker-${tag}-${process.pid}.mjs`); fs.copyFileSync(path.join(ROOT, file), c); return (await import(require('url').pathToFileURL(c).href + `?t=${Date.now()}`)).default; };
  const agency = await load('_worker.js', 'fbmail'), site = await load('site/teams/_worker.js', 'fbmail-site'), mails = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { if (String(u).includes('api.resend.com')) { mails.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); }
    return new Response(JSON.stringify([{ id: '11111111-2222-4333-8444-555555555555', created_at: 't' }]), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const basic = (a) => ({ authorization: 'Basic ' + Buffer.from(a).toString('base64') }), db = { SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const env = { ...db, AGENCY_USERS: '{"carey":"pw-one-1","martin":"pw-two-2"}', INTERNAL_USERS: '{"carey":"pw-one-1","martin":"pw-two-2"}', RESEND_API_KEY: 're_x' };
  const add = (auth, e = env) => agency.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...basic(auth) }, body: JSON.stringify({ op: 'feedback_add', note: 'The glass price <b>looks</b> high.', tab: 'short', snippet: 'About $18 a glass', context: { tabName: 'Shortlist', prospect: 'Canoe Restaurant', agency: 'Charton Hobbs' } }) }), e, { waitUntil() {} });
  try {
    expect((await add('martin:pw-two-2')).status).toBe(200); expect(mails.length).toBe(1);
    expect(mails[0].to).toEqual(['carey@vinterest.app']); expect(mails[0].subject).toBe('Martin left a note on Shortlist');
    expect(mails[0].text).toContain('The glass price <b>looks</b> high.'); expect(mails[0].text).toContain('Prospect: Canoe Restaurant'); expect(mails[0].text).toContain('https://vinterest.pages.dev/agency/');
    expect(mails[0].html).toContain('&lt;b&gt;looks&lt;/b&gt;');                                    // what was typed is text, never markup
    expect((await add('carey:pw-one-1')).status).toBe(200); expect(mails.length).toBe(1);            // her own note isn't sent to her
    const { RESEND_API_KEY, ...quiet } = env; expect((await add('martin:pw-two-2', quiet)).status).toBe(200); expect(mails.length).toBe(1);
    const r = await site.fetch(new Request('https://internal.vinterest.team/api/internal-notes', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://internal.vinterest.team', ...basic('martin:pw-two-2') }, body: JSON.stringify({ op: 'add', note: 'Make it 20.', section: 'For Martin to review', snippet: 'Question 1' }) }), env, { waitUntil() {} });
    expect(r.status).toBe(200); expect(mails.length).toBe(2); expect(mails[1].to).toEqual(['carey@vinterest.app']); expect(mails[1].text).toContain('Section: For Martin to review'); expect(mails[1].text).toContain('https://internal.vinterest.team/');
  } finally { globalThis.fetch = real; }
});

test("the workflow's conditions survive YAML: none is cut short at a # or left unbalanced", () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/notify.yml'), 'utf8');
  const ifs = [...y.matchAll(/^\s+if:\s*(.+)$/gm)].map((m) => m[1].trim());
  expect(ifs.length).toBe(2);
  for (const v of ifs) { const plain = !/^["']/.test(v), body = (plain ? v.split(/\s#/)[0] : v.slice(1, -1)).replace(/'[^']*'/g, "''");
    if (plain) expect(v).not.toMatch(/\s#/);                                       // a plain value stops at " #"
    expect((body.match(/\(/g) || []).length).toBe((body.match(/\)/g) || []).length); }
});
