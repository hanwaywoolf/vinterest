// Provisions a Vinterest Teams customer (docs/business.md "Teams as its own app"): the restaurant,
// and a one-use invite for its manager's email, good for 30 days. Nobody can set up a restaurant in
// the app itself; this is how a customer gets one. Needs TEAM_SUPER_KEY in the environment (the same
// secret the Worker holds); prints the code to send the manager.
//   TEAM_SUPER_KEY=… npm run team:provision -- --name "The Fox" --email ada@thefox.co.uk --country GB [--city Bristol] [--org "Fox Group"]
// The API is VINTEREST_API_ORIGIN (default https://vinterest.pages.dev).
const args = process.argv.slice(2), arg = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const CURRENCY = { GB: 'GBP', IE: 'EUR', CA: 'CAD', US: 'USD', AU: 'AUD', NZ: 'NZD', FR: 'EUR', ES: 'EUR', IT: 'EUR', DE: 'EUR', PT: 'EUR', NL: 'EUR' };
const key = process.env.TEAM_SUPER_KEY, name = arg('name'), email = arg('email'), country = (arg('country') || '').toUpperCase();
if (!key || !name || !email || !country) { console.error('Usage: TEAM_SUPER_KEY=… npm run team:provision -- --name "The Fox" --email ada@thefox.co.uk --country GB [--city Bristol] [--org "Fox Group"] [--currency GBP]'); process.exit(1); }
const origin = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const r = await fetch(origin + '/team-admin/site', { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ key, name, email, country, city: arg('city'), org: arg('org'), currency: arg('currency') || CURRENCY[country] || null }) });
const v = await r.json().catch(() => ({}));
if (!r.ok || !v.ok) { console.error(`Not provisioned: ${v.error || r.status}`); process.exit(1); }
console.log(`${name} is set up.\nSend ${v.email} this code: ${v.code}\nThey download Vinterest Teams, sign in with that email and enter it, within ${v.expires}. Then they invite their team from the Team page.`);
