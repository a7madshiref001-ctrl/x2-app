/* X2 gate — self check-in kiosk by the door (paired with a manager PIN) */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const root = document.getElementById('gate');
const GK = 'x2.gate' + N.NS;
/* ?desk=1: the small window the front desk keeps open beside the system (N.cam in ui.js) */
const DESK = new URLSearchParams(location.search).has('desk');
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
  const L = S().ins.filter(x => x.b === pair.b && x.by === 'gate' && x.m && (!pair.fl || pair.fl === 'all' || R.floorOf(R.mem(x.m) || {}) === pair.fl)).slice(-8).map(x => ({ t: x.t, p: R.mem(x.m) }));
  S().att.filter(a => a.b === pair.b && (a.ci || a.co) && R.user(a.u)).slice(-8).forEach(a => { const p = R.user(a.u); if (a.ci) L.push({ t: a.i, p, w: 'حضور موظف' }); if (a.co && a.o) L.push({ t: a.o, p, w: 'انصراف موظف' }); });
  return L.filter(x => x.p).sort((a, b) => b.t - a.t).slice(0, 8).map(x => h`<div class="li">${N.av(x.p, 's')}<div><div class="t1">${x.p.name.split(' ')[0]}</div><div class="t2">${x.w ? x.w + ' · ' : ''}${N.ft(x.t)}</div></div></div>`);
};
const clock = () => { const el = N.$('#clk'); if (el) el.textContent = N.ft(N.now()); const p = N.$('#per'); if (p) p.textContent = (pair.fl && pair.fl !== 'all' ? R.floor(pair.fl).ar + ' · ' + R.floor(pair.fl).loc : 'الدورين') + ' · ' + (R.isOpen(pair.b) ? 'فاتح' : 'مقفول'); };

const main = () => {
  const br = R.branch(pair.b);
  N.set(root, h`<div class="gate"><div class="gate-top"><img class="mk" src="assets/img/x2-logo.webp" alt="${S().gym.name}"><div class="grow"><div style="font:800 24px CG">Gate</div><div class="mut">${br.name} · <span id="per"></span></div></div><div style="font:800 34px CG" id="clk"></div></div>
    <div class="gate-main"><div class="col" style="gap:18px"><div class="gate-big">Scan to enter</div><div style="font:700 clamp(20px,2.4vw,30px)/1.4 ES">امسح الكود من أبلكيشن الجيم أو الكارت</div><div class="mut">الكود بيتغيّر كل 30 ثانية. الصورة والسكرين شوت مش بيدخلوا.</div>
      <div class="row w"><button class="btn pri lg" data-cam>${ic('camera')} شغّل الكاميرا</button>${N.isDemo() ? h`<button class="btn lg" data-demo>${ic('play')} جرّب بأعضاء تجريبيين</button>` : ''}</div>
      <input id="gin" class="inp" autocomplete="off" placeholder="أو امسح الكارت بالسكانر" style="max-width:320px" aria-label="السكانر"></div>
      <div class="gate-cam" id="cam"><img src="assets/img/ph/scan.webp" alt=""><div class="gate-frame"></div></div></div>
    <div class="gate-tick" id="tick">${tickHtml()}</div>
    <div class="row small mut" style="padding:0 28px 18px">${N.isDemo() ? h`<span class="demo-tag">DEMO</span>` : ''}<span>X2 Gate · اتفعّلت بواسطة ${R.uname(pair.by)}</span><span class="sp"></span><button class="btn ghost sm" data-unpair>${ic('lock', 's')} إيقاف الشاشة</button></div></div>`);
  clock(); clearInterval(main.t); main.t = setInterval(clock, 15000);
  const gin = N.$('#gin');
  const keep = () => { if (!N.overlayOpen() && document.activeElement !== gin) gin.focus(); };
  gin.focus(); clearInterval(main.k); main.k = setInterval(keep, 2500);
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

const show = (tone, m, title, sub, said) => {
  N.$$('.gate-res').forEach(x => x.remove());
  /* a window opened by script may not be allowed sound until someone clicks in it: then the system's own page plays it */
  const heard = N.sound.play(tone);
  if (DESK) ST.say({ t: 'gate', tone, beep: !heard, m: m ? m.id : null, text: tone === 'deny' ? (m ? m.name + ': ' : '') + sub : said || m.name + ' دخل' + (sub ? ' · ' + sub : '') });
  const el = N.el(String(h`<div class="gate-res ${tone}" role="alert"><div class="inr">${m ? N.av(m, '') : h`<span class="av" style="background:rgba(255,255,255,.18)">${ic(tone === 'deny' ? 'x' : 'check', 'xl')}</span>`}<b>${title}</b>${sub ? h`<span>${sub}</span>` : ''}</div></div>`));
  document.body.appendChild(el);
  if (navigator.vibrate) try { navigator.vibrate(tone === 'deny' ? [90, 60, 90] : 40); } catch (e) { }
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); busy = false; N.set(N.$('#tick'), tickHtml()); }, DESK ? (tone === 'deny' ? 2400 : 1500) : tone === 'deny' ? 3600 : 2600);
};

/* someone still standing in front of the camera is one visit, not many. Each is ignored until they have been out of sight for a while. */
const seenAt = new Map(), again = (k, ms) => { const at = seenAt.get(k), now = Date.now(); if (at && now - at.t < at.ms) { at.t = now; return true; } if (ms) seenAt.set(k, { t: now, ms }); if (seenAt.size > 300) seenAt.delete(seenAt.keys().next().value); return false; };
const handle = async code => {
  if (busy) return; if (code === last.code && Date.now() - last.at < 1500) return;
  last = { code, at: Date.now() };
  if (again('c' + code)) return;
  busy = true;
  /* the camera takes only the gym's own signed codes: a plain number drawn as a QR is not a card */
  /* and nobody can type someone else's number at an unattended door */
  const r = !/^HD1\./.test(code) ? { err: 'امسح الكود من الأبلكيشن أو الكارت. لو مش معاك، كلّم الاستقبال' } : await R.readCode(code);
  if (r.err) { again('c' + code, 20000); N.tx(s => N.audit.add(s, 'scan.reject', 'member', r.m ? r.m.id : null, 'البوابة: ' + r.err + (r.m ? ' · ' + r.m.name : ''), { code: String(code).slice(0, 24) })); return show('deny', null, 'الكود مرفوض', r.err); }
  if (r.u) {   // someone on the team: this is their attendance, not an entry
    const u = r.u; if (again('u' + u.id)) { busy = false; return; }
    const x = R.staffScan(u, { b: pair.b, door: !DESK && !!pair.fl && pair.fl !== 'all' }), nm = u.name.split(' ')[0];
    again('u' + u.id, x.k === 'still' ? 8000 : 60000);
    return show('ok', u, x.k === 'out' ? 'مع السلامة يا ' + nm : 'أهلًا يا ' + nm, R.staffScanText(x), u.name + ': ' + (x.k === 'in' ? 'حضور ' : x.k === 'out' ? 'انصراف ' : 'متسجل من ') + N.ft(x.at));
  }
  if (again('m' + r.m.id)) { busy = false; return; }
  /* reception already let them in today and they are on their way up: the floor door opens once, without using another session */
  const li = R.lastIn(r.m);
  if (li && !li.v && !li.o && li.by !== 'gate' && !li.g && N.today(li.t) === N.today() && N.now() - li.t < 30 * N.MIN && (!pair.fl || pair.fl === 'all' || R.floorOf(r.m) === pair.fl)) {
    again('m' + r.m.id, 60000);
    N.tx(s => { const x = s.ins.find(y => y.id === li.id); if (x) x.g = N.now(); N.audit.add(s, 'gate.pass', 'member', r.m.id, r.m.name + ' · متسجل من الاستقبال'); });
    return show('ok', r.m, 'اتفضل يا ' + r.m.name.split(' ')[0], '');
  }
  const ev = R.evaluate(r.m, { b: pair.b, fl: pair.fl });
  const pb = ev.reasons.find(x => x.k === 'passback');
  const deny = ev.reasons.find(x => x.lv === 'deny') || pb;
  again('m' + r.m.id, deny ? 8000 : 60000);
  if (deny) { N.tx(s => N.audit.add(s, 'gate.deny', 'member', r.m.id, r.m.name + ' · ' + deny.t)); return show('deny', r.m, 'كلّم الاستقبال', DESK ? deny.t : ['expired', 'none', 'floor', 'used', 'future', 'frozen', 'window', 'closed'].includes(deny.k) ? deny.t : ''); }   // debts and bans are not for the people standing behind them
  R.checkin(r.m, { ev, b: pair.b, by: 'gate', src: r.kind });
  const sub = ev.sub && R.ix().sub.get(ev.sub.id); const L = sub && R.left(sub);
  const warn = ev.reasons.find(x => x.lv === 'warn');
  show(warn ? 'warn' : 'ok', r.m, 'اتفضل يا ' + r.m.name.split(' ')[0], [warn && DESK && !['exp', 'lowsess'].includes(warn.k) ? warn.t : '', L ? (L.sess != null ? 'فاضل ' + N.sess(Math.max(0, L.sess)) : 'فاضل ' + N.days(Math.max(0, L.days))) : ''].filter(Boolean).join(' · '));
};

const CAMID = 'x2.camid' + N.NS;
let beat = null, starting = false;
const stopCam = () => { if (cam) { cam.stop = true; cam.stream && cam.stream.getTracks().forEach(t => t.stop()); cam = null; } };
const camNote = t => { const n = N.$('#camst'); if (n) { n.textContent = t || 'الكاميرا شغّالة'; n.classList.toggle('bad', !!t); } };
const startCam = async () => {
  if (starting) return; starting = true;
  stopCam();
  const box = N.$('#cam');
  try {
    const want = localStorage.getItem(CAMID), size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: want ? { deviceId: { exact: want }, ...size } : { facingMode: 'user', ...size } }); }
    catch (e) { if (!want || e.name === 'NotAllowedError') throw e; stream = await navigator.mediaDevices.getUserMedia({ video: size }); }   // the chosen camera is unplugged: use any other
    const track = stream.getVideoTracks()[0];
    const me = cam = { stream, stop: false, grab: null, work: false, n: 0 };
    try { const cap = track.getCapabilities ? track.getCapabilities() : {}; if ((cap.focusMode || []).includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { }); } catch (e) { }
    try { if ('ImageCapture' in window) me.grab = new ImageCapture(track); } catch (e) { }
    N.set(box, h`<video playsinline muted></video><div class="gate-frame"></div>`);
    const v = box.querySelector('video'); v.srcObject = stream; await v.play().catch(() => { });
    let det = null; if ('BarcodeDetector' in window) { try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { } }
    if (!det) await N.loadScript('assets/vendor/jsQR.js');
    const c = document.createElement('canvas'), cx = c.getContext('2d', { willReadFrequently: true });
    const look = async () => {
      if (me.stop || me.work) return; me.work = true;
      let bmp = null;
      try {
        /* covered by another window, the video on the page stops moving, so the picture is taken from the camera itself */
        let src = v, w = v.videoWidth, hh = v.videoHeight;
        if (document.hidden && me.grab) { bmp = await Promise.race([me.grab.grabFrame(), new Promise((_, no) => setTimeout(() => no(new Error('slow frame')), 1500))]); src = bmp; w = bmp.width; hh = bmp.height; }
        let code = null;
        if (det) { const r = await det.detect(src); if (r[0]) code = r[0].rawValue; }
        else if (w) {
          /* one look at the whole picture, then one at the middle in full detail: a phone held further away is small in the picture */
          const whole = me.n++ % 2 === 0, side = Math.min(hh, 900), sw = whole ? w : Math.min(w, side), sh = whole ? hh : side, k = whole ? Math.min(1, 960 / w) : 1;
          c.width = Math.round(sw * k); c.height = Math.round(sh * k); cx.drawImage(src, (w - sw) / 2, (hh - sh) / 2, sw, sh, 0, 0, c.width, c.height); const d = cx.getImageData(0, 0, c.width, c.height); const r = window.jsQR(d.data, c.width, c.height, { inversionAttempts: 'dontInvert' }); if (r && r.data) code = r.data;
        }
        if (code) await handle(code);
      } catch (e) { }
      if (bmp && bmp.close) bmp.close();
      me.work = false;
    };
    if (beat) beat.terminate && beat.terminate();
    try { beat = new Worker('assets/tick.js?v=1'); beat.onmessage = look; beat.onerror = () => { beat = null; me.t = setInterval(() => me.stop ? clearInterval(me.t) : look(), 180); }; }
    catch (e) { me.t = setInterval(() => me.stop ? clearInterval(me.t) : look(), 180); }
    camNote('');
    track.onended = () => { if (me.stop) return; camNote('الكاميرا اتفصلت. بنحاول نرجّعها'); retry(); };
    if (DESK) camList(track);
  } catch (e) {
    const t = e.name === 'NotAllowedError' ? 'اسمح للموقع يستخدم الكاميرا من علامة القفل فوق' : 'الكاميرا مش متاحة. اتأكد إنها متوصلة';
    if (DESK) { camNote(t); retry(); } else N.toast('الكاميرا مش متاحة. استخدم السكانر أو رقم العضوية', 'warn');
  }
  starting = false;
};
const retry = () => { clearTimeout(retry.t); retry.t = setTimeout(startCam, 4000); };

/* ---------- the front desk's camera window ---------- */
const camList = async track => {
  const sel = N.$('#camsel'); if (!sel) return;
  const L = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), on = track.getSettings().deviceId;
  sel.hidden = L.length < 2;
  N.set(sel, L.map((d, i) => h`<option value="${d.deviceId}" ${d.deviceId === on ? N.raw('selected') : ''}>${d.label || 'كاميرا ' + (i + 1)}</option>`));
  sel.onchange = () => { localStorage.setItem(CAMID, sel.value); startCam(); };
};
const deskMain = () => {
  document.title = 'كاميرا الدخول · X2 GYM';
  N.set(root, h`<div class="camw"><div class="camw-h"><img src="assets/img/x2-logo.webp" alt="${S().gym.name}"><b>كاميرا الدخول</b><span class="sp"></span><span id="camst">بنشغّل الكاميرا</span></div>
    <div class="gate-cam mir" id="cam"></div>
    <button class="btn block" id="snd" hidden>${ic('bell', 's')} دوس هنا مرة عشان الصوت يشتغل</button>
    <div class="mut small" style="text-align:center">سيب النافذة دي مفتوحة. الأعضاء والموظفين يورّوا الكود للكاميرا والتسجيل بيتعمل لوحده</div>
    <div class="camw-l" id="tick">${tickHtml()}</div>
    <div class="row"><select class="inp" id="camsel" hidden aria-label="الكاميرا"></select><span class="sp"></span><button class="btn ghost sm" data-try>جرّب الصوت</button><button class="btn ghost sm" data-bye>اقفل الكاميرا</button></div></div>`);
  const hb = () => { if (cam && !cam.stop && !starting) localStorage.setItem(N.cam.HB, Date.now()); const b = N.$('#snd'); if (b) b.hidden = N.sound.ready; };
  N.sound.wake(); hb(); setInterval(hb, 2000);
  addEventListener('pointerdown', () => { N.sound.wake(); setTimeout(hb, 150); });
  addEventListener('pagehide', () => localStorage.removeItem(N.cam.HB));
  root.onclick = e => {
    if (e.target.closest('[data-try]')) { N.sound.play('ok'); setTimeout(() => N.sound.play('deny'), 900); }
    if (e.target.closest('[data-bye]')) { localStorage.removeItem(N.cam.ON); localStorage.removeItem(N.cam.HB); stopCam(); window.close(); }
  };
  N.tx(s => N.audit.add(s, 'gate.cam', 'device', N.device.id, 'كاميرا الدخول اتفتحت', null, pair.by));
  startCam();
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
    (() => { const u = S().users.find(x => x.on && x.role === 'reception' && x.qs); return u && ['staff', 'موظف بيسجّل حضور أو انصراف', u, async () => R.staffCode(u)]; })(),
    pair.fl && pair.fl !== 'all' && (() => { const o = S().members.find(m => R.floorOf(m) !== pair.fl && R.status(m).k === 'active'); return o ? ['wrong', pair.fl === 'f' ? 'راجل على مدخل السيدات' : 'عضوة على مدخل الرجالة', o, async () => R.phoneCode(o)] : null; })(),
  ].filter(Boolean);
  sh.set(h`<div class="col" style="gap:8px">${cases.map(c => h`<button class="qa" data-c="${c[0]}">${N.av(c[2], 's')}<span class="bi"><b style="direction:rtl">${c[1]}</b><small>${c[2].name}</small></span></button>`)}</div>`);
  sh.body.onclick = async e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = cases.find(x => x[0] === b.dataset.c); sh.close(); const code = await c[3](); last = { code: '', at: 0 }; seenAt.clear(); setTimeout(() => handle(code), 350); };
};

(async () => {
  const ok = N.cloud && N.cloud.on ? await N.cloud.boot() : await ST.init();
  if (!ok) { N.set(root, h`<div style="min-height:100dvh;display:grid;place-items:center;text-align:center"><div><b style="font:800 24px CG">Open the system first</b><p class="mut">البوابة التجريبية بتقرا بيانات الجيم من نفس الجهاز.</p><a class="btn pri" href="app.html">افتح السيستم</a></div></div>`); return; }
  if (DESK) {   // opened from a signed-in system page: it carries that sign-in, so no pairing
    /* kept under its own name: any click here rewrites the system's own sign-in note */
    let ss = null; try { ss = JSON.parse(sessionStorage.getItem('x2.camsess' + N.NS) || sessionStorage.getItem('x2.sess' + N.NS) || 'null'); } catch (e) { }
    const u = ss && R.user(ss.u);
    if (u && u.on && R.can('checkin', u)) { pair = { b: ss.b || u.b || 'b1', fl: 'all', by: u.id, dev: N.device.id }; sessionStorage.setItem('x2.camsess' + N.NS, JSON.stringify(ss));
      /* this window only reads codes: it must not be a way into the system while the screen is locked */
      N.saveSess = () => { }; sessionStorage.removeItem('x2.sess' + N.NS); deskMain(); }
    else N.set(root, h`<div style="min-height:100dvh;display:grid;place-items:center;text-align:center;padding:20px"><div><b style="font:800 22px CG">Sign in first</b><p class="mut">افتح السيستم وسجّل دخولك، وبعدها شغّل الكاميرا من لوحة الاستقبال.</p><a class="btn pri" href="app.html">افتح السيستم</a></div></div>`);
    ST.on('change', e => { if (e && e.remote && pair && N.$('#tick')) N.set(N.$('#tick'), tickHtml()); });
    return;
  }
  try { pair = JSON.parse(localStorage.getItem(GK) || 'null'); } catch (e) { }
  if (pair && pair.dev === N.device.id && R.branch(pair.b)) main(); else pairing();
  ST.on('change', e => { if (e && e.remote && pair && N.$('#tick')) N.set(N.$('#tick'), tickHtml()); });
})();
})();
