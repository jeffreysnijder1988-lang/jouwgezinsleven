// Toestemming voor statistieken + laden van Google Analytics 4.
// Extern bestand i.v.m. Content-Security-Policy (script-src 'self').
//
// Werking (Consent Mode v2, "basic"):
// - Standaard staat alles op 'denied' en wordt er niets van Google geladen.
// - Pas na "Ja, dat mag" wordt analytics_storage 'granted' en gtag.js geladen.
// - Advertentiesignalen (ad_storage, ad_user_data, ad_personalization) blijven altijd 'denied'.
// - De keuze staat in localStorage en wordt na een half jaar opnieuw gevraagd.
// - "Cookie-instellingen" in de footer opent de melding opnieuw; intrekken wist de _ga-cookies.
(function () {
  var script = document.currentScript;
  var id = script && script.getAttribute('data-ga4');
  var banner = document.getElementById('consent');
  if (!id || !banner) return;

  var KEY = 'jgl-consent';
  var MAX_AGE = 1000 * 60 * 60 * 24 * 182;
  var loaded = false;
  var opener = null;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied'
  });

  function read() {
    try {
      var v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
      if (!v || typeof v.analytics !== 'boolean' || typeof v.ts !== 'number') return null;
      if (Date.now() - v.ts > MAX_AGE) return null;
      return v;
    } catch (e) { return null; }
  }
  function write(analytics) {
    try { window.localStorage.setItem(KEY, JSON.stringify({ analytics: analytics, ts: Date.now() })); } catch (e) { /* keuze geldt dan alleen voor deze pagina */ }
  }

  function load() {
    if (loaded) return;
    loaded = true;
    gtag('js', new Date());
    gtag('config', id);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  function clearCookies() {
    var host = window.location.hostname;
    var domains = ['', host, '.' + host];
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name.indexOf('_ga') !== 0) return;
      domains.forEach(function (d) {
        document.cookie = name + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  function apply(analytics) {
    if (analytics) {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      load();
    } else {
      gtag('consent', 'update', { analytics_storage: 'denied' });
      clearCookies();
    }
  }

  function show(from) {
    opener = from || null;
    banner.hidden = false;
    if (opener) banner.focus();
  }
  function hide() {
    banner.hidden = true;
    if (opener && typeof opener.focus === 'function') opener.focus();
    opener = null;
  }

  banner.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-consent]') : null;
    if (!btn) return;
    var analytics = btn.getAttribute('data-consent') === 'accept';
    write(analytics);
    apply(analytics);
    hide();
  });

  var openers = document.querySelectorAll('[data-consent-open]');
  for (var i = 0; i < openers.length; i++) {
    openers[i].hidden = false;
    openers[i].addEventListener('click', function () { show(this); });
  }

  var saved = read();
  if (saved) apply(saved.analytics);
  else show(null);
})();
