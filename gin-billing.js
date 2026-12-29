/* Ginterest's one-time unlock, bought through RevenueCat (docs/ginterest-store.md).

   RevenueCat's Capacitor plugin (window.VinterestNative.Purchases, in the shared vendor bundle) shows the App Store or
   Google Play purchase sheet. Only the phone apps sell it; the web app sells nothing and, once the stores are set up,
   points at them. The purchase is a non-consumable ("Lifetime" package of the current offering) that grants the
   entitlement ENTITLEMENT. It belongs to the store account, so Restore brings it back on a new phone; when the drinker
   is signed in, RevenueCat's user is their account id, and the unlock also travels with their account's sync
   (GinShelf's plan item). The public SDK keys come from /gin-api's `config`, so changing them needs no app update.
   Screens use this module, never the plugin. */
const GinBilling = (() => {
  const KEY = 'gin_billing_v1', ENTITLEMENT = 'unlock';
  let cfg = GinDevice.json(KEY, null), ready = null, user = null, rc = null;
  const subs = new Set(), tell = () => subs.forEach((f) => f());
  const sdk = () => (GinPlatform.native() ? ((window.VinterestNative || {}).Purchases || null) : null);
  const key = () => (cfg && cfg.billing && cfg.billing[GinPlatform.name()]) || null;
  const has = (info) => !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[ENTITLEMENT]);
  const grant = (info) => { if (has(info) && !GinShelf.unlocked()) GinShelf.unlock(); return has(info); };
  const init = () => {
    if (ready) return ready;
    ready = (async () => { const P = sdk(); if (!P || !key()) throw new Error('billing_off'); user = GinAccount.userId() || null; await P.configure({ apiKey: key(), appUserID: user || undefined }); try { rc = (await P.getAppUserID()).appUserID || null; } catch (e) {} })().catch((e) => { ready = null; throw e; });
    return ready;
  };
  const B = {
    ENTITLEMENT,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /* True when this phone can sell the unlock: the app, the plugin and this store's key. */
    available: () => !!(sdk() && key()),
    /* True once the unlock is on sale anywhere: the web app then sends people to the stores instead of unlocking free. */
    selling: () => !!(cfg && cfg.selling),
    stores: () => (cfg && cfg.stores) || {},
    /* RevenueCat's id for this install, which the server checks the unlock against (GinCloud's readings send it). */
    rcId: () => rc,
    /* A month's readings by plan ({free, unlocked}, each {light, heavy}), as the server caps them; the shipped numbers until it has said. */
    caps: () => (cfg && cfg.caps) || GinShelf.PLAN.caps,
    /* Once, when the app opens: the keys, then RevenueCat, then a quiet check that brings back an unlock bought
       before (a reinstall, another phone on the same store account). */
    async start() {
      try { const j = await GinCloud.config(); cfg = { billing: j.billing || null, selling: !!j.selling, stores: j.stores || {}, caps: j.caps || null }; GinDevice.set(KEY, JSON.stringify(cfg)); tell(); } catch (e) {}
      if (!B.available()) return;
      GinAccount.subscribe(() => { B.identify(); });
      try { await init(); await B.identify(); grant((await sdk().getCustomerInfo()).customerInfo); tell(); } catch (e) {}
    },
    /* Keeps RevenueCat's user the signed-in one, so a purchase follows the account. */
    async identify() {
      if (!B.available()) return;
      try { await init(); const id = GinAccount.userId() || null;
        if (id && user !== id) { const r = await sdk().logIn({ appUserID: id }); user = id; rc = id; grant(r && r.customerInfo); }
        else if (!id && user) { await sdk().logOut(); user = null; } } catch (e) {}
    },
    /* What's for sale, with the price in the person's own currency from the store: {pkg, price} or null. */
    async offer() {
      try { await init(); const o = await sdk().getOfferings(), cur = o && o.current, pk = cur && (cur.lifetime || (cur.availablePackages || [])[0]);
        return pk ? { pkg: pk, price: (pk.product && pk.product.priceString) || '' } : null; } catch (e) { return null; }
    },
    /* Buys it: {ok} or {ok:false, cancelled} or {ok:false, error}. */
    async buy(offer) {
      try { await init(); const r = await sdk().purchasePackage({ aPackage: offer.pkg });
        if (grant(r && r.customerInfo)) return { ok: true };
        return { ok: false, error: "The store took the purchase but it hasn't reached Ginterest yet. Tap Restore purchase in a moment." }; }
      catch (e) { if (e && (e.userCancelled || e.code === '1' || e.code === 1)) return { ok: false, cancelled: true };
        return { ok: false, error: (e && e.message) || "The purchase didn't go through. You haven't been charged." }; }
    },
    async restore() {
      try { await init(); const r = await sdk().restorePurchases(); return grant(r && r.customerInfo) ? { ok: true } : { ok: false, error: 'No earlier purchase was found on this store account.' }; }
      catch (e) { return { ok: false, error: (e && e.message) || "The store couldn't be reached. Try again." }; }
    },
  };
  return B;
})();
