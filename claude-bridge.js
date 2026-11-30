/* claude-bridge.js
 * Provides window.claude.complete when the app is hosted OUTSIDE the Anthropic
 * preview (on Cloudflare Pages, where _worker.js serves /claude).
 *
 * - In the Anthropic preview the host already injects window.claude — this
 *   script detects that and does nothing, so the built-in bridge keeps working.
 * - Everywhere else it installs a proxy that POSTs to a serverless endpoint
 *   (default: /claude, handled by _worker.js) which holds the Anthropic API key.
 *
 * Signed in (Account, pwa-account.js), each request carries the user's token so the Worker can
 * check Pro and the weekly fair-use limits. A 401 means the sign-in has expired: the app signs out
 * on this device and repeats the request signed out. 402 (needs Pro) and 429 (a limit reached)
 * reject with the Worker's own words and err.code set.
 *
 * Override the endpoint with either:
 *   <meta name="claude-proxy" content="/claude">
 *   or  window.CLAUDE_PROXY_URL = "..."  (set before this script runs)
 */
(function () {
  if (window.claude && typeof window.claude.complete === "function") return; // host bridge present

  var meta = document.querySelector('meta[name="claude-proxy"]');
  var ENDPOINT =
    window.CLAUDE_PROXY_URL ||
    (meta && meta.getAttribute("content")) ||
    "/claude";
  // In the Capacitor app there's no server behind the page: a relative endpoint means the live site.
  if (ENDPOINT.charAt(0) === "/" && typeof Platform !== "undefined") ENDPOINT = Platform.api(ENDPOINT);

  function toMessages(arg) {
    if (typeof arg === "string") return [{ role: "user", content: arg }];
    if (arg && Array.isArray(arg.messages)) return arg.messages;
    if (arg && arg.content) return [{ role: "user", content: arg.content }];
    return [{ role: "user", content: String(arg) }];
  }

  // Account is declared later in the same bundle; it exists by the time anything calls in.
  function account() { return typeof Account !== "undefined" && Account.signedIn() ? Account : null; }

  // POSTs with the sign-in token when there is one. On a 401 the sign-in is gone: sign out here
  // and send the same request once more, signed out.
  async function post(body, signal) {
    var acct = account();
    var token = acct ? await acct.token() : null;
    var headers = { "content-type": "application/json" };
    if (token) headers.authorization = "Bearer " + token;
    // Vinterest Teams on a real restaurant: the Worker checks the caller is on its team and meters the restaurant.
    try { if (token && typeof TeamSync !== "undefined" && TeamSync.live()) headers["x-team-site"] = TeamSync.site().id; } catch (e) {}
    var res = await fetch(ENDPOINT, { method: "POST", headers: headers, body: JSON.stringify(body), signal: signal });
    if (res.status === 401 && token) {
      acct.expired();
      res = await fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: signal });
    }
    return res;
  }

  window.claude = {
    complete: async function (arg) {
      var res;
      try {
        res = await post({ messages: toMessages(arg), max_tokens: (arg && arg.max_tokens) || undefined, purpose: (arg && arg.purpose) || undefined, skill_id: (arg && arg.skill_id) || undefined });
      } catch (e) {
        throw new Error("Couldn’t reach the wine-ID service. Check your connection and that the API proxy is deployed.");
      }
      if (!res.ok) {
        var msg = "The wine-ID service returned an error (" + res.status + ").", code = null, signIn = false;
        try { var j = await res.json(); if (j && j.error) { code = j.code || null; msg = j.error; signIn = !!j.signIn; } if (code && res.status !== 402 && res.status !== 429) msg += " [" + code + "]"; } catch (e) {}
        // err.signIn: the Worker says signing in is the way through (a Pro feature asked for signed out).
        var err = new Error(msg); err.code = code; err.status = res.status; err.signIn = signIn;
        throw err;
      }
      var data = await res.json();
      // What the answer used (model, tokens, time), for the staff app's own cost ledger (TeamCosts): an event, never shown.
      try { window.dispatchEvent(new CustomEvent("vinterest:claude-usage", { detail: { purpose: (arg && arg.purpose) || "", model: data && data.model, usage: data && data.usage, ms: data && data.ms } })); } catch (e) {}
      return (data && data.text) || "";
    },
    /* Current shop price for a premium wine: the Worker searches the web and shares the answer
       between users (purpose "price_search"). Resolves to {low, mid, high, …} or null. */
    // {pending:true} when the search is still running (its answer is saved for next time).
    priceSearch: async function (wine, market) {
      var abort = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = abort ? setTimeout(function () { abort.abort(); }, 25000) : null;
      try {
        var res = await post({ purpose: "price_search", wine: wine, market: market }, abort ? abort.signal : undefined);
        if (!res.ok) return null;
        var data = await res.json();
        if (data && data.pending) return { pending: true };
        return data && data.text ? JSON.parse(data.text) : null;
      } catch (e) { return null; } finally { if (timer) clearTimeout(timer); }
    }
  };
})();
