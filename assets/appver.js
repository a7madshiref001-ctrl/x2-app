/* X2 app version check (member app + coach pages, in the browser and inside the Android app).
   app-version.json, next to the pages, names the oldest version that may still run:
     web.min     the oldest page build. A page older than that (left open for days, or saved to an iPhone home screen)
                 locks and asks to reload. Raise WEB below and web.min together when every open page must update.
     apk.min     the oldest Android app. An older app locks with "Update required" and a button to download the new one.
     apk.latest  the newest Android app. A phone with an older one (still allowed) gets a small note, once per version.
   Checked when the page opens, when the phone comes back to it, and every 10 minutes. */
(() => {
'use strict';
const WEB = 1;
const SRC = 'app-version.json';
const nat = () => window.X2Native || null;
const apkVersion = () => {
  try { const n = nat(); if (n && n.version) return +n.version() || 0; } catch (e) { }
  const m = /X2App\/(\d+)/.exec(navigator.userAgent); return m ? +m[1] : 0;
};
const css = `
#x2v{position:fixed;inset:0;z-index:2147483000;background:#050505;color:#fff;display:grid;place-items:center;padding:28px;font-family:MS,CG,Montserrat,system-ui,sans-serif;text-align:center}
#x2v .in{max-width:380px;width:100%}
#x2v img{height:34px;width:auto;margin:0 auto 34px;display:block}
#x2v h1{font:900 30px/1.08 MS,CG,Montserrat,sans-serif;letter-spacing:-.01em;margin:0 0 12px;text-transform:uppercase}
#x2v p{font:500 15px/1.8 ES,system-ui,sans-serif;direction:rtl;color:rgba(255,255,255,.72);margin:0 0 26px}
#x2v button,.x2vn button{border:0;border-radius:14px;background:#E10606;color:#fff;font:800 16px MS,CG,Montserrat,sans-serif;padding:16px 20px;width:100%;cursor:pointer}
#x2v small{display:block;font:500 12px/1.7 ES,system-ui,sans-serif;direction:rtl;color:rgba(255,255,255,.5);margin-top:14px}
.x2vn{position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:2147482000;background:#111;color:#fff;border:1px solid #262626;border-radius:16px;padding:12px 12px 12px 16px;display:flex;align-items:center;gap:10px;box-shadow:0 18px 40px -18px rgba(0,0,0,.7);font-family:MS,CG,Montserrat,system-ui,sans-serif}
.x2vn div{flex:1;min-width:0}.x2vn b{display:block;font:800 14px MS,CG,sans-serif}.x2vn span{display:block;font:500 12px ES,system-ui,sans-serif;direction:rtl;text-align:right;color:rgba(255,255,255,.65)}
.x2vn button{width:auto;padding:10px 14px;font-size:13px;border-radius:11px}.x2vn .x{background:transparent;color:rgba(255,255,255,.6);padding:8px}`;
const style = () => { if (document.getElementById('x2v-css')) return; const s = document.createElement('style'); s.id = 'x2v-css'; s.textContent = css; document.head.appendChild(s); };
const download = url => { const n = nat(); try { if (n && n.download) return n.download(url); } catch (e) { } location.href = url; };

let locked = false, last = 0;
function lock(kind, v) {
  if (locked) return; locked = true; style();
  const apk = kind === 'apk', url = v.apk && v.apk.url;
  const el = document.createElement('div'); el.id = 'x2v'; el.setAttribute('role', 'alertdialog');
  el.innerHTML = `<div class="in"><img src="assets/img/x2-logo-white.webp" alt="X2 GYM"><h1>Update required</h1>
    <p>${apk ? 'فيه نسخة جديدة من تطبيق X2، ولازم تنزّلها عشان تكمل. بياناتك محفوظة على السيرفر ومش هتضيع.' : 'فيه نسخة جديدة من التطبيق. اضغط تحديث عشان تكمل.'}</p>
    <button type="button">${apk ? 'Download update' : 'Update now'}</button>
    ${apk ? '<small>بعد ما يخلص التحميل افتح الملف واضغط «تحديث». لو الموبايل سألك، اسمح بالتثبيت من المصدر ده.</small>' : ''}</div>`;
  el.querySelector('button').onclick = () => {
    if (apk && url) return download(url);
    const u = new URL(location.href); u.searchParams.set('r', Date.now()); location.replace(u.toString());
  };
  ['keydown', 'pointerdown', 'touchstart', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
  document.body.appendChild(el);
  document.documentElement.style.overflow = 'hidden';
  window.X2_LOCKED = kind;
}
function note(v) {
  const k = 'x2.apknote.' + v.apk.latest;
  try { if (localStorage.getItem(k)) return; } catch (e) { }
  if (document.querySelector('.x2vn')) return; style();
  const el = document.createElement('div'); el.className = 'x2vn';
  el.innerHTML = `<div><b>New version</b><span>فيه نسخة أحدث من تطبيق X2</span></div><button type="button" data-d>Download</button><button type="button" class="x" aria-label="Later">✕</button>`;
  const done = () => { try { localStorage.setItem(k, '1'); } catch (e) { } el.remove(); };
  el.querySelector('[data-d]').onclick = () => { done(); download(v.apk.url); };
  el.querySelector('.x').onclick = done;
  document.body.appendChild(el);
}
async function check(force) {
  if (locked || (!force && Date.now() - last < 60000)) return; last = Date.now();
  let v;
  try { const r = await fetch(SRC + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; v = await r.json(); } catch (e) { return; }
  const a = apkVersion();
  if (v.web && +v.web.min > WEB) return lock('web', v);
  if (a && v.apk && +v.apk.min > a) return lock('apk', v);
  if (a && v.apk && +v.apk.latest > a && v.apk.url) note(v);
}
window.X2_APP = { web: WEB, apk: apkVersion, check: () => check(true) };
const start = () => { check(true); setInterval(() => check(), 10 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
