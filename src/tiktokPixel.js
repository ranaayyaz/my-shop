// ---------- TikTok Pixel (2026-12-13) ----------
// TikTok ad se website par ane wale customer ki harkat (product dekha,
// cart me dala, order kiya) TikTok ko batata hai, taake ad ka result
// measure ho sake aur dobara ad lagane par "pixel" wala masla na aye.
//
// PIXEL_ID: Ayyaz ke TikTok Ads Manager -> Events Manager se mili hui ID
// yahan dalni hai. Jab tak ID khali hai, pixel bilkul load nahi hota —
// website par koi asar nahi parta.
const PIXEL_ID = "DCF63IRC77UBREV2A6K0";

let loaded = false;

export function initTikTokPixel() {
  if (!PIXEL_ID || loaded || typeof window === "undefined") return;
  loaded = true;
  // TikTok ka official base code (events.js loader)
  !(function (w, d, t) {
    w.TiktokAnalyticsObject = t;
    var ttq = (w[t] = w[t] || []);
    ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
    ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
    for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
    ttq.instance = function (t) {
      for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]);
      return e;
    };
    ttq.load = function (e, n) {
      var r = "https://analytics.tiktok.com/i18n/pixel/events.js";
      ttq._i = ttq._i || {};
      ttq._i[e] = [];
      ttq._i[e]._u = r;
      ttq._t = ttq._t || {};
      ttq._t[e] = +new Date();
      ttq._o = ttq._o || {};
      ttq._o[e] = n || {};
      var o = d.createElement("script");
      o.type = "text/javascript";
      o.async = true;
      o.src = r + "?sdkid=" + e + "&lib=" + t;
      var a = d.getElementsByTagName("script")[0];
      a.parentNode.insertBefore(o, a);
    };
    ttq.load(PIXEL_ID);
    ttq.page();
  })(window, document, "ttq");
}

export function trackTikTokPageView() {
  if (!PIXEL_ID || typeof window === "undefined" || !window.ttq) return;
  window.ttq.page();
}

export function trackTikTokEvent(event, params = {}) {
  if (!PIXEL_ID || typeof window === "undefined" || !window.ttq) return;
  window.ttq.track(event, params);
}

// Product wale events ke liye aik hi format
export function productEventParams(p, qty = 1) {
  return {
    // content_id upar bhi — TikTok diagnostics isi field ko check karta hai
    content_id: String(p.id || p.name),
    content_type: "product",
    contents: [
      {
        content_id: String(p.id || p.name),
        content_type: "product",
        content_name: p.name,
      },
    ],
    value: Number(p.price) * qty,
    currency: "PKR",
  };
}
