/* X2 gate — self check-in kiosk by the door (paired with a manager PIN) */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const root = document.getElementById('gate');
const GK = 'x2.gate' + N.NS;
let pair = null, last = { code: '', at: 0 }, busy = false, cam = null;
N.me = { id: 'gate', name: 'البوابة', role: 'gate' };

const pairing = () => {
  const mgrs = S().users.filter(u => u.on && ['owner', 'manager'].includes(u.role));
  let sel = mgrs[0], b = (sel && sel.b) || 'b1', fl = 'm';
  N.set(root, h`<div class="lock" style="position:static;min-height:100dvh"><div class="art"><img src="assets/img/ph/scan.webp" alt=""><div class="cap"><b>Gate</b><span>شاشة الدخول جنب الباب</span></div></div>
    <div class="pane"><div><div style="font:800 28px CG">Pair this screen</div><div class="mut">الشاشة دي بتسجّل دخول الأعضاء لوحدها، فلازم مدير يفعّلها بالـ PIN بتاعه.</div></div>
      <div class="lbl">Entrance <small>الشاشة دي على أنهي باب بعد الاستقبال</small></div><div class="chips" data-b>${[['m', 'باب الرجالة · سلم الدور الأول'], ['f', 'باب السيدات · الدور الأرضي'], ['all', 'عند الاستقبال للدورين']].map(x => h`<button class="chip ${x[0] === fl ? 'on' : ''}" data-fl="${x[0]}">${x[1]}</button>`)}</div>
      <div class="lbl">Manager <small>المدير</small></div><div class="chips" data-m>${mgrs.map((u, i) => h`<button class="chip ${i === 0 ? 'on' : ''}" data-u="${u.id}">${N.av(u, 's')}${u.name}</button>`)}</div>
      <div class="card pad-l"><div class="mut small" style="text-align:center" data-msg>PIN ${sel ? sel.name : ''}</div><div data-pad></div></div>
      <a class="small mut" href="app.html">الرجوع للسيستم</a></div></div>`);
  const msg = root.querySelector('[data-msg]');
  root.onclick = e => { const x = e.target.closest('[data-fl]'); if (x) { fl = x.dataset.fl; N.$$('[data-fl]').forEach(y => y.classList.toggle('on', y === x)); } const u = e.target.closest('[data-u]'); if (u) { sel = R.user(u.dataset.u); N.$$('[data-u]').forEach(y => y.classList.toggle('on', y === u)); msg.textContent = 'PIN ' + sel.name; } };
  const pad = N.pinPad(root.querySelector('[data-pad]'), {
    done: async pin => {
      const r = await N.verifyPin(sel, pin, 'تفعيل البوابة');
      if (!r.ok) { msg.textContent = r.err; msg.style.color = 'var(--bad)'; return pad.fail(); }
      pad.ok(); pad.off();
      pair = { b, fl, by: sel.id, at: Date.now(), dev: N.device.id };
      localStorage.setItem(GK, JSON.stringify(pair));
      N.tx(s => N.audit.add(s, 'gate.pair', 'device', N.device.id, 'البوابة اتفعّلت على ' + (fl === 'all' ? 'المدخل الرئيسي' : 'مدخل ' + R.floor(fl).ar) + ' بواسطة ' + sel.name, null, sel.id));
      setTimeout(main, 300);
    }
  });
};

const tickHtml = () => {
  const L = S().ins.filter(x => x.b === pair.b && x.by === 'gate' && x.m).slice(-8).reverse();
  return L.map(x => { const m = R.mem(x.m); return h`<div class="li">${N.av(m, 's')}<div><div class="t1">${m.name.split(' ')[0]}</div><div class="t2">${N.ft(x.t)}</div></div></div>`; });
};
const clock = () => { const el = N.$('#clk'); if (el) el.textContent = N.ft(N.now()); const p = N.$('#per'); if (p) p.textContent = (pair.fl && pair.fl !== 'all' ? R.floor(pair.fl).ar + ' · ' + R.floor(pair.fl).loc : 'الدورين') + ' · ' + (R.isOpen(pair.b) ? 'فاتح' : 'مقفول'); };

const main = () => {
  const br = R.branch(pair.b);
  N.set(root, h`<div class="gate"><div class="gate-top"><img class="mk" src="assets/img/x2-logo.webp" alt="${S().gym.name}"><div class="grow"><div style="font:800 24px CG">Gate</div><div class="mut">${br.name} · <span id="per"></span></div></div><div style="font:800 34px CG" id="clk"></div></div>
    <div class="gate-main"><div class="col" style="gap:18px"><div class="gate-big">Scan to enter</div><div style="font:700 clamp(20px,2.4vw,30px)/1.4 ES">امسح الكود من أبلكيشن الجيم أو الكارت</div><div class="mut">الكود بيتغيّر كل 30 ثانية. الصورة والسكرين شوت مش بيدخلوا.</div>
      <div class="row w"><button class="btn pri lg" data-cam>${ic('camera')} شغّل الكاميرا</button><button class="btn lg" data-demo>${ic('play')} جرّب بأعضاء تجريبيين</button></div>
      <input id="gin" class="inp" autocomplete="off" placeholder="أو اكتب رقم العضوية" style="max-width:320px" aria-label="رقم العضوية"></div>
      <div class="gate-cam" id="cam"><img src="assets/img/ph/scan.webp" alt=""><div class="gate-frame"></div></div></div>
    <div class="gate-tick" id="tick">${tickHtml()}</div>
    <div class="row small mut" style="padding:0 28px 18px"><span class="demo-tag">DEMO</span><span>X2 Gate · اتفعّلت بواسطة ${R.uname(pair.by)}</span><span class="sp"></span><button class="btn ghost sm" data-unpair>${ic('lock', 's')} إيقاف الشاشة</button></div></div>`);
  clock(); clearInterval(main.t); main.t = setInterval(clock, 15000);
  const gin = N.$('#gin');
  const keep = () => { if (!N.overlayOpen() && document.activeElement !== gin) gin.focus(); };
  gin.focus(); setInterval(keep, 2500);
  gin.onkeydown = e => { if (e.key === 'Enter') { const v = gin.value.trim(); gin.value = ''; if (v) handle(v); } };
  root.onclick = async e => {
    if (e.target.closest('[data-cam]')) return startCam();
    if (e.target.closest('[data-demo]')) return demo();
    if (e.target.closest('[data-unpair]')) {
      const mgrs = S().users.filter(u => u.on && ['owner', 'manager'].includes(u.role));
      const m = N.modal({ body: h`<h3>Stop gate</h3><div class="mut small">PIN مدير لإيقاف الشاشة</div><div class="chips" style="margin:10px 0" data-m>${mgrs.map((u, i) => h`<button class="chip ${i === 0 ? 'on' : ''}" data-u="${u.id}">${u.name}</button>`)}</div><div data-pad></div>` });
      let sel = mgrs[0]; m.body.onclick = ev => { const u = ev.target.closest('[data-u]'); if (u) { sel = R.user(u.dataset.u); N.$$('[data-u]', m.body).forEach(y => y.classList.toggle('on', y === u)); } };
      const pad = N.pinPad(m.body.querySelector('[data-pad]'), { done: async pin => { const r = await N.verifyPin(sel, pin, 'إيقاف البوابة'); if (!r.ok) return pad.fail(); pad.off(); localStorage.removeItem(GK); N.tx(s => N.audit.add(s, 'gate.unpair', 'device', N.device.id, 'البوابة اتوقفت', null, sel.id)); m.close(); stopCam(); pairing(); } });
    }
  };
};

const show = (tone, m, title, sub) => {
  N.$$('.gate-res').forEach(x => x.remove());
  const el = N.el(String(h`<div class="gate-res ${tone}" role="alert"><div class="inr">${m ? N.av(m, '') : h`<span class="av" style="background:rgba(255,255,255,.18)">${ic(tone === 'deny' ? 'x' : 'check', 'xl')}</span>`}<b>${title}</b>${sub ? h`<span>${sub}</span>` : ''}</div></div>`));
  document.body.appendChild(el);
  if (navigator.vibrate) try { navigator.vibrate(tone === 'deny' ? [90, 60, 90] : 40); } catch (e) { }
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); busy = false; N.set(N.$('#tick'), tickHtml()); }, tone === 'deny' ? 3600 : 2600);
};

const handle = async code => {
  if (busy) return; if (code === last.code && Date.now() - last.at < 4000) return;
  last = { code, at: Date.now() }; busy = true;
  const r = await R.readCode(code);
  if (r.err) { N.tx(s => N.audit.add(s, 'scan.reject', 'member', r.m ? r.m.id : null, 'البوابة: ' + r.err + (r.m ? ' · ' + r.m.name : ''), { code: String(code).slice(0, 24) })); return show('deny', null, 'الكود مرفوض', r.err); }
  if (r.kind === 'no' && !pair.typed) { /* typed member number is allowed but logged */ }
  const ev = R.evaluate(r.m, { b: pair.b, fl: pair.fl });
  const pb = ev.reasons.find(x => x.k === 'passback');
  const deny = ev.reasons.find(x => x.lv === 'deny') || pb;
  if (deny) { N.tx(s => N.audit.add(s, 'gate.deny', 'member', r.m.id, r.m.name + ' · ' + deny.t)); return show('deny', r.m, 'مش هينفع تدخل', deny.t + '. كلّم الاستقبال'); }
  R.checkin(r.m, { ev, b: pair.b, by: 'gate', src: r.kind });
  const sub = ev.sub && R.ix().sub.get(ev.sub.id); const L = sub && R.left(sub);
  const warn = ev.reasons.find(x => x.lv === 'warn');
  show(warn ? 'warn' : 'ok', r.m, 'اتفضل يا ' + r.m.name.split(' ')[0], warn ? warn.t : L ? (L.sess != null ? 'فاضل ' + N.sess(Math.max(0, L.sess)) : 'فاضل ' + N.days(Math.max(0, L.days))) : '');
};

const stopCam = () => { if (cam) { cam.stop = true; cam.stream && cam.stream.getTracks().forEach(t => t.stop()); cam = null; } };
const startCam = async () => {
  stopCam();
  const box = N.$('#cam');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    cam = { stream, stop: false };
    N.set(box, h`<video playsinline muted></video><div class="gate-frame"></div>`);
    const v = box.querySelector('video'); v.srcObject = stream; await v.play();
    let det = null; if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { } }
    if (!det) await N.loadScript('assets/vendor/jsQR.js');
    const c = document.createElement('canvas'), cx = c.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (!cam || cam.stop) return;
      try {
        let code = null;
        if (det) { const r = await det.detect(v); if (r[0]) code = r[0].rawValue; }
        else if (v.videoWidth) { c.width = v.videoWidth / 2; c.height = v.videoHeight / 2; cx.drawImage(v, 0, 0, c.width, c.height); const d = cx.getImageData(0, 0, c.width, c.height); const r = window.jsQR(d.data, c.width, c.height, { inversionAttempts: 'dontInvert' }); if (r) code = r.data; }
        if (code) await handle(code);
      } catch (e) { }
      setTimeout(tick, 180);
    };
    tick();
  } catch (e) { N.toast('الكاميرا مش متاحة. استخدم السكانر أو رقم العضوية', 'warn'); }
};

const demo = async () => {
  const pickBy = f => S().members.find(m => m.b === pair.b && (!pair.fl || pair.fl === 'all' || R.floorOf(m) === pair.fl) && f(m));
  const pref = f => pickBy(m => m.photo && f(m)) || pickBy(f);
  const ok = pref(m => R.status(m).k === 'active' && R.evaluate(m, { b: pair.b, fl: pair.fl }).v !== 'deny');
  const exp = pref(m => R.status(m).k === 'expired');
  const frz = pickBy(m => R.status(m).k === 'frozen');
  const sh = N.sheet({ title: 'Try the gate', ar: 'اختار حالة وشوف البوابة بتعمل إيه', foot: false, icon: 'play' });
  const cases = [
    ok && ['ok', 'عضو اشتراكه شغّال', ok, async () => R.phoneCode(ok)],
    exp && ['exp', 'عضو اشتراكه خلص', exp, async () => R.phoneCode(exp)],
    frz && ['frz', 'عضو متجمّد', frz, async () => R.phoneCode(frz)],
    ok && ['shot', 'سكرين شوت قديم من دقيقتين', ok, async () => R.phoneCode(ok, Date.now() - 120000)],
    ok && ['fake', 'كارت متزوّر', ok, async () => (await R.cardCode(ok)).slice(0, -4) + 'beef'],
    pair.fl && pair.fl !== 'all' && (() => { const o = S().members.find(m => R.floorOf(m) !== pair.fl && R.status(m).k === 'active'); return o ? ['wrong', pair.fl === 'f' ? 'راجل على مدخل السيدات' : 'عضوة على مدخل الرجالة', o, async () => R.phoneCode(o)] : null; })(),
  ].filter(Boolean);
  sh.set(h`<div class="col" style="gap:8px">${cases.map(c => h`<button class="qa" data-c="${c[0]}">${N.av(c[2], 's')}<span class="bi"><b style="direction:rtl">${c[1]}</b><small>${c[2].name}</small></span></button>`)}</div>`);
  sh.body.onclick = async e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = cases.find(x => x[0] === b.dataset.c); sh.close(); const code = await c[3](); last = { code: '', at: 0 }; setTimeout(() => handle(code), 350); };
};

(async () => {
  const ok = N.cloud && N.cloud.on ? await N.cloud.boot() : await ST.init();
  if (!ok) { N.set(root, h`<div style="min-height:100dvh;display:grid;place-items:center;text-align:center"><div><b style="font:800 24px CG">Open the system first</b><p class="mut">البوابة التجريبية بتقرا بيانات الجيم من نفس الجهاز.</p><a class="btn pri" href="app.html">افتح السيستم</a></div></div>`); return; }
  try { pair = JSON.parse(localStorage.getItem(GK) || 'null'); } catch (e) { }
  if (pair && pair.dev === N.device.id && R.branch(pair.b)) main(); else pairing();
  ST.on('change', e => { if (e && e.remote && pair && N.$('#tick')) N.set(N.$('#tick'), tickHtml()); });
})();
})();
