/* X2 offline pages: keeps the pages this device has opened, so they open again when the internet is down.
   Online, everything still comes from the network first, so a new version shows at once and there is no build number to bump here.
   A page is swapped for its newer copy only after every script and style it names is saved too, so an old page never runs with half of a new one.
   Never touched here: the gym's server (Supabase), app-version.json, and anything outside this folder.
   Registered by assets/offline.js, on the live copy only. */
'use strict';
const SCOPE = new URL(self.registration.scope);
const PRE = 'x2-pages:' + SCOPE.pathname + ':';
const NAME = PRE + '1';                    // raise only if the way things are stored changes
const NAV_WAIT = 4000, FILE_WAIT = 8000;   // a slow line counts as no line after this long
const NEVER = /(^|\/)(app-version\.json|sw\.js)$/;
/* files a page asks for later, so they are not in its HTML */
const LATER = {
  'app.html': ['assets/vendor/supabase.js?v=2116', 'assets/vendor/jsQR.js', 'assets/img/x2-logo.webp', 'assets/img/x2-logo-white.webp', 'assets/img/ph/desk.webp', 'assets/img/ph/scan.webp'],
  'gate.html': ['assets/vendor/supabase.js?v=2116', 'assets/vendor/jsQR.js', 'assets/tick.js?v=1', 'assets/img/x2-logo.webp', 'assets/img/ph/scan.webp'],
  'coach.html': ['assets/vendor/supabase.js?v=2116', 'assets/img/x2-logo.webp'],
  'member.html': ['assets/vendor/supabase.js?v=2116', 'assets/img/app/mark.webp', 'assets/img/app/mark-160.webp', 'assets/img/x2-logo-white.webp'],
  'index.html': [],
};
const fromCache = new Set();   // open pages that were served from the device: their files come from it too

const pageOf = url => { const p = url.pathname.slice(SCOPE.pathname.length) || 'index.html'; return p in LATER ? p : null; };
const pageKey = p => new URL(p, SCOPE).href;
const within = (p, ms) => new Promise((yes, no) => { const t = setTimeout(() => no(new Error('timed out')), ms); p.then(v => { clearTimeout(t); yes(v); }, e => { clearTimeout(t); no(e); }); });
const good = r => r && r.ok && r.type === 'basic' && !r.redirected;

function named(html) {
  const out = new Set(), re = /<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"[^>]*>/g; let m;
  while ((m = re.exec(html))) if (!/apple-touch-startup-image/.test(m[0])) { const u = new URL(m[1], SCOPE); if (u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname + 'assets/')) out.add(u.href); }
  return [...out];
}
async function save(c, href) {
  const had = await c.match(href); if (had) return had;
  const r = await fetch(href); if (!good(r)) throw new Error('could not save ' + href);
  await c.put(href, r.clone()); return r;
}
/* save one page with everything it needs; the page itself goes in last */
async function keep(page, res) {
  if (!res) res = await fetch(pageKey(page), { cache: 'no-cache' });
  if (!good(res)) throw new Error('page not available');
  const c = await caches.open(NAME), html = await res.clone().text();
  const need = named(html).concat(LATER[page].map(x => new URL(x, SCOPE).href));
  await Promise.all(need.map(async href => {
    const r = await save(c, href);
    if (/\.css$/.test(new URL(href).pathname)) {
      const css = await r.clone().text();
      await Promise.all([...css.matchAll(/url\(['"]?([^'")#]+\.woff2)['"]?\)/g)].map(m => save(c, new URL(m[1], href).href)));
    }
  }));
  await c.put(pageKey(page), res.clone());
  await prune(c);
}
/* drop old ?v= copies that no saved page names any more */
async function prune(c) {
  const used = new Set();
  for (const p of Object.keys(LATER)) { const r = await c.match(pageKey(p)); if (!r) continue; named(await r.text()).forEach(x => used.add(x)); LATER[p].forEach(x => used.add(new URL(x, SCOPE).href)); }
  for (const q of await c.keys()) { const u = new URL(q.url); if (u.searchParams.has('v') && !used.has(q.url) && [...used].some(x => new URL(x).pathname === u.pathname)) await c.delete(q); }
}
const saved = async (href, loose) => { const c = await caches.open(NAME); return (await c.match(href)) || (loose ? await c.match(href, { ignoreSearch: true }) : undefined); };

/* no-cache: always ask the server. The browser's own cache could answer with a page whose files it no longer has */
async function openPage(e, page) {
  const net = fetch(e.request, { cache: 'no-cache' }), force = new URL(e.request.url).searchParams.has('r');   // ?r= is the "Update now" button
  e.waitUntil(net.then(r => good(r) ? keep(page, r.clone()) : null).catch(() => { }));
  try { const r = await (force ? net : within(net, NAV_WAIT)); if (r.status < 500) return r; throw new Error('server ' + r.status); }
  catch (err) {
    const r = await saved(pageKey(page));
    if (!r) return net;
    if (e.resultingClientId) fromCache.add(e.resultingClientId);
    return r;
  }
}
async function openFile(e) {
  const href = e.request.url, local = fromCache.has(e.clientId);
  if (local) { const r = await saved(href, true); if (r) return r; }
  const net = fetch(e.request).then(async r => { if (good(r)) { const k = r.clone(); await (await caches.open(NAME)).put(href, k).catch(() => { }); } return r; });
  e.waitUntil(net.catch(() => { }));
  try { const r = await within(net, FILE_WAIT); if (r.status < 500) return r; throw new Error('server ' + r.status); }
  catch (err) { return (await saved(href, true)) || net; }
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname) || q.headers.has('range')) return;
  const path = u.pathname.slice(SCOPE.pathname.length);
  if (NEVER.test(path)) return;
  if (q.mode === 'navigate') { const p = pageOf(u); if (p) e.respondWith(openPage(e, p)); return; }
  if (path.startsWith('assets/')) e.respondWith(openFile(e));
});
self.addEventListener('message', e => {
  const d = e.data || {}, port = e.ports[0];
  if (d.t !== 'keep' || !(d.page in LATER)) return;
  e.waitUntil(keep(d.page).then(() => port && port.postMessage({ ok: true }), x => port && port.postMessage({ ok: false, err: String(x && x.message || x) })));
});
