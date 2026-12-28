/* X2 ui — shell, router, lock, approvals, overlays, palette, tours, charts */
(() => {
'use strict';
const N = window.N, ST = N.store, h = N.h, ic = N.icon;
const R = N.R;
N.views = N.views || {};

/* ---------- atoms ---------- */
N.bi = (en, ar) => h`<span class="bi"><b>${en}</b><small>${ar}</small></span>`;
N.pill = (tone, t, cls = '') => h`<span class="pill ${tone} ${cls}">${t}</span>`;
N.stp = st => N.pill(st.tone, st.ar);
N.flp = (fl, short) => { const f = R.floor(fl); return h`<span class="fl ${fl}"><i></i>${short ? (fl === 'f' ? 'سيدات' : 'رجالة') : f.ar}</span>`; };
N.av = (p, cls = '') => {
  if (!p) return h`<span class="av ${cls}">?</span>`;
  if (p.no && R.private && R.private(p)) return h`<span class="av ${cls}" style="background:#B5446E" title="محمية: صور السيدات للستات بس">${N.ini(p.name)}</span>`;
  if (p.photo) return h`<span class="av ${cls}"><img src="${p.photo.startsWith('data:') ? p.photo : 'assets/img/' + p.photo}" alt="" loading="lazy" decoding="async"></span>`;
  return h`<span class="av ${cls}" style="background:${N.avc(p.name)}">${N.ini(p.name)}</span>`;
};
N.phone = m => R.can('member_phone') || !N.store.S.settings.rules.maskPhones ? N.fph(m.ph) : N.mph(m.ph);
N.empty = (icon, t, s) => h`<div class="empty">${ic(icon)}<b>${t}</b>${s ? h`<span class="small">${s}</span>` : ''}</div>`;
N.kpi = (o) => h`<div class="card kpi ${o.go ? 'clickable' : ''} rise" style="--i:${o.i || 0}" ${o.go ? N.raw('data-go="' + N.esc(o.go) + '"') : ''}>
  <div class="k-l">${o.l}</div>
  <div class="k-v"><span data-count="${o.v}" data-money="${o.money ? 1 : 0}">${o.money ? N.fmt(o.v) : N.fmt(o.v)}</span>${o.u ? h`<small>${o.u}</small>` : ''}</div>
  ${o.s ? h`<div class="k-s">${o.s}</div>` : ''}
  ${o.icon ? h`<span class="k-ic">${ic(o.icon, 's')}</span>` : ''}</div>`;
N.ph = (en, ar, acts = '') => h`<div class="ph"><div><h1>${en}</h1><div class="ar">${ar}</div></div><div class="acts">${acts}</div></div>`;
N.money = N.m;

/* count-up for numbers that just appeared */
N.count = root => {
  N.$$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count; if (!isFinite(to) || el.dataset.done) return; el.dataset.done = 1;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(to) < 2) { el.textContent = N.fmt(to); return; }
    const t0 = performance.now(), dur = 700 + Math.min(600, Math.log10(Math.abs(to) + 1) * 150);
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = N.fmt(to * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
};
/* ripple on buttons */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn'); if (!b || b.disabled) return;
  let r = b.querySelector(':scope > .ripple'); if (!r) { r = document.createElement('span'); r.className = 'ripple'; b.appendChild(r); }
  const rect = b.getBoundingClientRect(), s = Math.max(rect.width, rect.height) * 2.2;
  const i = document.createElement('i'); i.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - rect.left - s / 2}px;top:${e.clientY - rect.top - s / 2}px`;
  r.appendChild(i); setTimeout(() => i.remove(), 650);
});

/* ---------- toasts ---------- */
N.toast = (t, tone = 'ok', act, ms = 3800) => {
  let box = N.$('.toasts'); if (!box) { box = N.el('<div class="toasts" role="status" aria-live="polite"></div>'); document.body.appendChild(box); }
  const iconN = { ok: 'check', bad: 'alert', warn: 'alert', info: 'info' }[tone] || 'info';
  const el = N.el(String(h`<div class="toast ${tone}">${ic(iconN)}<span>${t}</span>${act ? h`<button class="act">${act.l}</button>` : ''}</div>`));
  if (act) el.querySelector('.act').onclick = () => { act.fn(); kill(); };
  box.appendChild(el);
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  setTimeout(kill, ms);
  while (box.children.length > 3) box.firstChild.remove();
};

/* Arabic keyboards type ٠-٩: every number box reads them as 0-9 */
document.addEventListener('input', e => {
  const i = e.target;
  if (!i || !i.matches || !i.matches('input.num, input[type=tel], input[inputmode=numeric], input[inputmode=tel], input[inputmode=decimal], #scan') || !/[٠-٩۰-۹]/.test(i.value)) return;
  const at = i.selectionStart; i.value = N.latin(i.value); try { i.setSelectionRange(at, at); } catch (_) { }
}, true);

/* ---------- overlays ---------- */
const stack = [];
/* another person signed in on this computer: the half-finished window of the first one is not theirs */
N.closeOverlays = () => { [...stack].reverse().forEach(x => { try { x.close(); } catch (e) { } }); };
N.overlayOpen = () => stack.length > 0;
const scrim = (top) => { const s = N.el(`<div class="scrim ${top ? 'top' : ''}"></div>`); document.body.appendChild(s); requestAnimationFrame(() => s.classList.add('on')); return s; };
N.sheet = (o) => {
  const sc = scrim();
  const el = N.el(String(h`<section class="sheet ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <span class="grab"></span>
    <div class="sheet-h">${o.icon ? h`<span class="av sq" style="background:var(--ink)">${ic(o.icon)}</span>` : ''}<div class="grow"><h2>${o.title}</h2>${o.ar ? h`<div class="ar">${o.ar}</div>` : ''}</div><button class="btn ghost icon" data-x aria-label="اقفل">${ic('x')}</button></div>
    <div class="sheet-b"></div>${o.foot !== false ? N.raw('<div class="sheet-f"></div>') : ''}</section>`));
  document.body.appendChild(el);
  const api = { el, body: el.querySelector('.sheet-b'), foot: el.querySelector('.sheet-f'), closed: false };
  api.close = (v) => {
    if (api.closed) return; api.closed = true;
    el.classList.remove('on'); sc.classList.remove('on');
    const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
    setTimeout(() => { el.remove(); sc.remove(); }, 420);
    o.onClose && o.onClose(v);
    if (!stack.length) N.flushRefresh && N.flushRefresh();
  };
  api.set = (body, foot) => { if (body != null) N.set(api.body, body); if (foot != null && api.foot) N.set(api.foot, foot); };
  /* a stray click beside a half-filled form must not throw it away */
  let dirty = false; el.addEventListener('input', () => { dirty = true; });
  sc.onclick = () => { if (dirty) return N.toast('عشان تقفل من غير حفظ اضغط × أو إلغاء', 'info'); api.close(); };
  el.querySelector('[data-x]').onclick = () => api.close();
  // swipe down to close on phones
  let y0 = null; const hd = el.querySelector('.sheet-h');
  hd.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  hd.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0 && innerWidth <= 720) el.style.transform = `translateY(${dy}px)`; }, { passive: true });
  hd.addEventListener('touchend', e => { if (y0 == null) return; const dy = (e.changedTouches[0].clientY - y0); el.style.transform = ''; y0 = null; if (dy > 90 && innerWidth <= 720) api.close(); });
  stack.push(api);
  api.set(o.body || '', o.footHtml || '');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  o.onOpen && o.onOpen(api);
  setTimeout(() => { const f = api.body.querySelector('[autofocus], input:not([type=hidden]):not([readonly]), select, textarea'); if (f && innerWidth > 720 && f.type !== 'date' && f.getBoundingClientRect().bottom < innerHeight - 80) f.focus({ preventScroll: true }); }, 120);
  return api;
};
N.modal = (o) => {
  const sc = scrim(true);
  const el = N.el(String(h`<div class="modal ${o.wide ? 'w' : ''}" role="dialog" aria-modal="true"><div class="modal-b"></div></div>`));
  document.body.appendChild(el);
  const api = { el, body: el.querySelector('.modal-b'), closed: false };
  api.close = v => {
    if (api.closed) return; api.closed = true;
    el.classList.remove('on'); sc.classList.remove('on');
    const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
    setTimeout(() => { el.remove(); sc.remove(); }, 380);
    o.onClose && o.onClose(v);
    if (!stack.length) N.flushRefresh && N.flushRefresh();
  };
  if (o.dismiss !== false) sc.onclick = () => api.close();
  stack.push(api);
  N.set(api.body, o.body || '');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  o.onOpen && o.onOpen(api);
  return api;
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { const top = stack[stack.length - 1]; if (!top.noEsc) top.close(); e.preventDefault(); } });
N.confirm = o => new Promise(res => {
  const m = N.modal({ body: h`<div class="col" style="gap:14px">${o.icon ? h`<span class="av m" style="background:${o.tone === 'bad' ? 'var(--bad)' : 'var(--ink)'}">${ic(o.icon)}</span>` : ''}<div><h3>${o.title}</h3>${o.text ? h`<p class="mut2" style="margin:6px 0 0">${o.text}</p>` : ''}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-n>${o.no || 'لأ'}</button><button class="btn ${o.tone === 'bad' ? 'bad' : 'pri'}" data-y>${o.ok || 'تمام'}</button></div></div>`, onClose: v => res(!!v) });
  m.body.querySelector('[data-y]').onclick = () => m.close(true);
  m.body.querySelector('[data-n]').onclick = () => m.close(false);
  setTimeout(() => m.body.querySelector('[data-y]').focus(), 60);
});
N.ask = o => new Promise(res => {
  const opts = o.options ? h`<div class="chips" style="margin-top:4px">${o.options.map(x => h`<button type="button" class="chip" data-opt="${x}">${x}</button>`)}</div>` : '';
  const m = N.modal({ body: h`<form class="col" style="gap:14px"><div><h3>${o.title}</h3>${o.text ? h`<p class="mut2" style="margin:6px 0 0">${o.text}</p>` : ''}</div>
    <div class="field">${o.label ? h`<label>${o.label}</label>` : ''}${o.long ? h`<textarea class="inp" name="v" placeholder="${o.ph || ''}">${o.value || ''}</textarea>` : h`<input class="inp" name="v" type="${o.type === 'number' ? 'text' : o.type || 'text'}" ${o.type === 'number' ? N.raw('inputmode="numeric"') : ''} value="${o.value ?? ''}" placeholder="${o.ph || ''}" autocomplete="off">`}${opts}</div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-n>إلغاء</button><button class="btn pri">${o.ok || 'تمام'}</button></div></form>`, onClose: v => res(v ?? null) });
  const f = m.body.querySelector('form'), inp = f.v;
  /* a suggestion only fills the box: nothing happens until the confirm button */
  N.$$('[data-opt]', f).forEach(b => b.onclick = () => { inp.value = b.dataset.opt; inp.classList.remove('err'); N.$$('[data-opt]', f).forEach(x => x.classList.toggle('on', x === b)); inp.focus(); });
  f.onsubmit = e => {
    e.preventDefault(); let v = inp.value.trim(); const num = o.type === 'number';
    if (num) v = N.latin(v).replace(/[,\s]/g, '');
    if ((o.required !== false && !v) || (num && v && !/^\d+(\.\d+)?$/.test(v))) { inp.classList.add('err'); if (num && v) N.toast('اكتب رقم بس', 'bad'); inp.focus(); return; }
    m.close(num ? +v : v);
  };
  m.body.querySelector('[data-n]').onclick = () => m.close(null);
  setTimeout(() => inp.focus(), 80);
});
N.menu = (anchor, items) => {
  N.$$('.pop').forEach(p => p.remove());
  const el = N.el(String(h`<div class="pop" role="menu">${items.map((it, i) => it === '-' ? N.raw('<hr>') : h`<button class="mi ${it.tone || ''}" data-i="${i}" ${it.dis ? N.raw('disabled style="opacity:.4"') : ''}>${it.icon ? ic(it.icon, 's') : ''}<span>${it.l}</span></button>`)}</div>`));
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
  let x = document.dir === 'rtl' ? r.right - w : r.left; x = N.clamp(x, 8, innerWidth - w - 8);
  let y = r.bottom + 6; if (y + hh > innerHeight - 8) y = Math.max(8, r.top - hh - 6);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; el.remove(); items[+b.dataset.i].fn(); };
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!el.contains(e.target)) { el.remove(); document.removeEventListener('pointerdown', off); } }), 0);
};
N.seg = (el, onChange) => {
  const pill = el.querySelector('.pill') || el.insertBefore(N.el('<span class="pill" style="all:unset"></span>'), el.firstChild);
  pill.className = 'pill'; pill.removeAttribute('style');
  const place = () => { const on = el.querySelector('button.on'); if (!on) return; pill.style.left = on.offsetLeft + 'px'; pill.style.width = on.offsetWidth + 'px'; };
  el.onclick = e => { const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return; N.$$('button', el).forEach(x => x.classList.toggle('on', x === b)); place(); onChange && onChange(b.dataset.v, b); };
  requestAnimationFrame(place); setTimeout(place, 300);
  if (window.ResizeObserver) new ResizeObserver(place).observe(el);
  return place;
};
N.tabs = (el, onChange) => {
  let ind = el.querySelector('.ind'); if (!ind) { ind = N.el('<span class="ind"></span>'); el.appendChild(ind); }
  const place = () => { const on = el.querySelector('button.on'); if (!on) return; ind.style.left = on.offsetLeft + 'px'; ind.style.width = on.offsetWidth + 'px'; };
  el.onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; N.$$('button[data-v]', el).forEach(x => x.classList.toggle('on', x === b)); place(); onChange && onChange(b.dataset.v); requestAnimationFrame(place); };
  requestAnimationFrame(place); setTimeout(place, 300);
  if (window.ResizeObserver) new ResizeObserver(place).observe(el);
};

/* ---------- PIN pad ---------- */
N.pinPad = (root, o) => {
  let v = '';
  root.innerHTML = String(h`<div class="pin-dots">${[0, 1, 2, 3].map(() => N.raw('<i></i>'))}</div><div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h`<button type="button" data-d="${d}">${d}</button>`)}<button type="button" class="fn" data-c>مسح</button><button type="button" data-d="0">0</button><button type="button" class="fn" data-b>${ic('arrow', 's flip')}</button></div>`);
  const dots = root.querySelector('.pin-dots');
  const paint = () => N.$$('i', dots).forEach((d, i) => d.classList.toggle('f', i < v.length));
  const push = d => { if (api.busy || v.length >= 4) return; v += d; paint(); if (v.length === 4) { api.busy = true; setTimeout(() => o.done(v), 120); } };
  root.querySelector('.pinpad').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) push(b.dataset.d); else if ('c' in b.dataset) { v = ''; paint(); } else if ('b' in b.dataset) { v = v.slice(0, -1); paint(); } };
  const key = e => { if (!root.isConnected) return document.removeEventListener('keydown', key); if (/^\d$/.test(e.key)) { push(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { v = v.slice(0, -1); paint(); } };
  document.addEventListener('keydown', key);
  const api = {
    busy: false,
    fail() { dots.classList.remove('err'); void dots.offsetWidth; dots.classList.add('err'); setTimeout(() => { v = ''; paint(); dots.classList.remove('err'); api.busy = false; }, 480); if (navigator.vibrate) navigator.vibrate(120); },
    ok() { dots.classList.add('ok'); },
    reset() { v = ''; paint(); api.busy = false; dots.classList.remove('ok', 'err'); },
    off() { document.removeEventListener('keydown', key); },
  };
  return api;
};
const fails = {};
/* PINs everyone knows (the demo's, 0000, 1234...). On the real gym nobody keeps one: they must pick a new PIN right after signing in. */
N.weakPin = p => /^(\d)\1{3}$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p) || ['6001', '6006', '1212', '2580', '1122', '1004', '2000', '2026'].includes(p);
N.forcePin = async u => {
  for (;;) {
    const p1 = await N.ask({ title: 'Choose a new PIN', text: u.name + ' · الـ PIN ده سهل أو بتاع الديمو، وأي حد ممكن يعرفه. اختار PIN جديد من 4 أرقام دلوقتي.', label: '4 أرقام', type: 'password', ok: 'حفظ' });
    if (!p1 || !/^\d{4}$/.test(p1) || N.weakPin(p1)) { N.toast(p1 ? 'اختار 4 أرقام مش سهلة (مش 1234 ولا رقم متكرر)' : 'لازم تختار PIN جديد قبل ما تكمّل', 'bad'); continue; }
    const p2 = await N.ask({ title: 'Repeat the PIN', text: 'اكتب الـ PIN الجديد تاني للتأكيد', label: '4 أرقام', type: 'password', ok: 'تأكيد' });
    if (p2 !== p1) { N.toast('الرقمين مش زي بعض. جرّب تاني', 'bad'); continue; }
    const rec = await N.crypto.hashPin(p1);
    N.tx(s => { const x = s.users.find(y => y.id === u.id); if (x) x.pin = rec; N.audit.add(s, 'staff.pin', 'user', u.id, u.name + ' · غيّر PIN سهل بعد الدخول'); });
    N.toast('الـ PIN اتغيّر', 'ok'); return;
  }
};
N.verifyPin = async (u, pin, ctx) => {
  const rules = ST.S.settings.rules, f = fails[u.id] || (fails[u.id] = { n: 0, until: 0 });
  if (Date.now() < f.until) return { err: 'اتقفل ' + Math.ceil((f.until - Date.now()) / 1000) + ' ثانية بعد محاولات غلط' };
  const ok = await N.crypto.checkPin(pin, u.pin);
  if (ok) { f.n = 0; return { ok: true }; }
  f.n++;
  N.tx(s => { s.logins.push({ at: N.now(), u: u.id, ok: false, dev: N.device.name, why: ctx || 'PIN غلط' }); N.audit.add(s, 'login.fail', 'user', u.id, (ctx ? ctx + ' · ' : '') + 'PIN غلط (' + f.n + ')'); });
  if (f.n >= rules.pinTries) { f.until = Date.now() + rules.pinLock * 1000 * Math.pow(2, Math.floor(f.n / rules.pinTries) - 1); N.tx(s => N.audit.add(s, 'login.locked', 'user', u.id, u.name + ' اتقفل ' + Math.round((f.until - Date.now()) / 1000) + ' ثانية')); return { err: 'محاولات كتير غلط. اتقفل ' + Math.round((f.until - Date.now()) / 1000) + ' ثانية' }; }
  return { err: 'PIN غلط. فاضل ' + (rules.pinTries - f.n) + ' محاولات' };
};

/* ---------- confirm with a PIN: one person, or a choice of a few. Resolves to who it was, or null ---------- */
N.askPin = o => new Promise(res => {
  const who = o.who; let sel = who[0];
  const m = N.modal({
    body: h`<div class="col" style="gap:14px"><div class="row"><span class="av m" style="background:var(--ink)">${ic(o.icon || 'lock')}</span><div><h3>${o.title}</h3><div class="mut small">${o.sub || ''}</div></div></div>
    ${o.body || ''}
    <div class="chips" data-who>${who.map((u, i) => h`<button class="chip ${i === 0 ? 'on' : ''}" data-u="${u.id}">${N.av(u, 's')}${u.name}</button>`)}</div>
    <div class="mut small" style="text-align:center" data-msg>PIN ${sel.name}</div><div data-pad></div>
    <button class="btn ghost block" data-n>إلغاء</button></div>`, onClose: v => { pad && pad.off(); res(v || null); },
  });
  const msg = m.body.querySelector('[data-msg]');
  m.body.querySelector('[data-who]').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; sel = R.user(b.dataset.u); N.$$('[data-u]', m.body).forEach(x => x.classList.toggle('on', x === b)); msg.textContent = 'PIN ' + sel.name; msg.style.color = ''; pad.reset(); };
  m.body.querySelector('[data-n]').onclick = () => m.close(null);
  const pad = N.pinPad(m.body.querySelector('[data-pad]'), {
    done: async pin => {
      const u = sel, r = await N.verifyPin(u, pin, o.ctx);
      if (r.ok) { pad.ok(); if (o.onOk) o.onOk(u); setTimeout(() => m.close(u), 260); }
      else { msg.textContent = r.err; msg.style.color = 'var(--bad)'; pad.fail(); }
    }
  });
});

/* ---------- manager approval ---------- */
N.approve = async (perm, what, opt = {}) => {
  if (R.can(perm) && !opt.force) return { by: N.me.id, ok: null, self: true };
  const pl = R.PERMS.find(p => p[0] === perm) || [perm, perm, perm];
  /* the owner is the last word: asked to confirm, they confirm with their own PIN. Everyone else needs a second person. */
  const own = N.me.role === 'owner' && (!opt.filter || opt.filter(N.me));
  const who = own ? [N.me] : ST.S.users.filter(u => u.on && u.id !== N.me.id && R.can(perm, u) && (!u.b || u.b === N.branchId) && (!opt.filter || opt.filter(u))).sort((a, b) => (a.role === 'owner') - (b.role === 'owner'));
  if (!who.length) { N.toast('مفيش حد عنده صلاحية الموافقة دي في الفرع', 'bad'); return null; }
  const u = await N.askPin({
    icon: 'shield', title: own ? 'Confirm it\'s you' : 'Manager approval', sub: (own ? 'أكّد بالـ PIN بتاعك' : 'محتاج موافقة') + ': ' + pl[2], who, ctx: 'موافقة: ' + pl[2],
    body: h`<div class="banner ac" style="margin:0">${ic('info')}<span>${what}</span></div>`,
    onOk: x => N.tx(s => N.audit.add(s, 'approval', 'user', x.id, x.name + ' وافق: ' + what, { perm }, x.id)),
  });
  return u && { by: N.me.id, ok: u.id };
};

/* ---------- QR ---------- */
N.qrSvg = (text, ecl = 'M') => {
  const q = qrcode(0, ecl); q.addData(text, /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte'); q.make();   // capitals and digits pack tighter
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return N.raw(`<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#141413"/></svg>`);
};
N.loadScript = src => new Promise((res, rej) => { if (N.$(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });

/* ---------- entry sounds: one for "in", one for "no" ---------- */
let AC = null;
N.sound = {
  wake() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume().catch(() => { }); } catch (e) { } return this.ready; },
  get ready() { return !!AC && AC.state === 'running'; },
  play(tone) {
    this.wake(); if (!AC) return false;
    const seq = tone === 'deny' ? [[185, 0, .24, 'square', .16], [150, .3, .42, 'square', .16]] : [[880, 0, .13, 'sine', .45], [1318, .13, .3, 'sine', .45]];
    const t0 = AC.currentTime + .02;
    seq.forEach(([f, at, len, type, vol]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + .012); g.gain.setValueAtTime(vol, t0 + at + len * .6); g.gain.exponentialRampToValueAtTime(.001, t0 + at + len); o.connect(g).connect(AC.destination); o.start(t0 + at); o.stop(t0 + at + len + .02); });
    return this.ready;
  },
};

/* ---------- the entry camera in its own window (gate.html?desk=1) ----------
   It stays open and keeps checking people in whatever is happening on this page. It tells us it is alive every two seconds. */
const CAM_HB = 'x2.cam.hb' + N.NS, CAM_ON = 'x2.cam.on' + N.NS;
let camWin = null;
N.cam = {
  HB: CAM_HB, ON: CAM_ON,
  get live() { return Date.now() - (+localStorage.getItem(CAM_HB) || 0) < 8000; },
  get wanted() { return localStorage.getItem(CAM_ON) === '1'; },
  open() {
    if (this.live) { if (camWin && !camWin.closed) camWin.focus(); else N.toast('كاميرا الدخول شغّالة في نافذتها', 'info'); return true; }
    N.saveSess();   // the new window starts with this sign-in
    camWin = window.open('gate.html?desk=1', 'x2cam', `popup,width=400,height=640,left=${Math.max(0, screen.availWidth - 420)},top=30`);
    if (!camWin) { N.toast('المتصفح منع نافذة الكاميرا. اسمح بالنوافذ المنبثقة للموقع', 'warn', { l: 'افتحها', fn: () => N.cam.open() }, 9000); return false; }
    localStorage.setItem(CAM_ON, '1'); return true;
  },
  /* this computer had it open before: bring it back when someone signs in */
  auto() { if (this.wanted && !this.live && R.can('checkin')) this.open(); },
};
ST.on('msg', m => {
  if (m.t !== 'gate' || !N.staffMe()) return;
  if (m.beep) N.sound.play(m.tone);
  if (N.locked) return;
  N.toast(m.text, m.tone === 'deny' ? 'bad' : m.tone === 'warn' ? 'warn' : 'ok', m.m && m.tone === 'deny' && R.can('checkin') ? { l: 'افتحه', fn: () => { N.go('#/desk'); setTimeout(() => N.deskOpen && N.deskOpen(R.mem(m.m)), 300); } } : null, m.tone === 'deny' ? 7000 : 3800);
});

/* camera QR scanner (BarcodeDetector, falls back to jsQR) */
N.scanCam = (onCode) => {
  let stream, stop = false, det = null;
  const m = N.modal({ wide: true, body: h`<div class="col" style="gap:12px"><div class="row"><h3 class="grow">Scan QR</h3><button class="btn ghost icon" data-x>${ic('x')}</button></div><div style="position:relative;border-radius:16px;overflow:hidden;background:#111;aspect-ratio:4/3"><video playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;inset:18%;border:3px solid rgba(255,255,255,.85);border-radius:18px;box-shadow:0 0 0 999px rgba(0,0,0,.25)"></div></div><div class="mut small" data-m style="text-align:center">وجّه الكود ناحية الكاميرا</div></div>`, onClose: () => { stop = true; stream && stream.getTracks().forEach(t => t.stop()); } });
  m.body.querySelector('[data-x]').onclick = () => m.close();
  const v = m.body.querySelector('video'), msg = m.body.querySelector('[data-m]');
  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
      v.srcObject = stream; await v.play();
      if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; } }
      if (!det) await N.loadScript('assets/vendor/jsQR.js');
      const c = document.createElement('canvas'), cx = c.getContext('2d', { willReadFrequently: true });
      const tick = async () => {
        if (stop) return;
        try {
          let code = null;
          if (det) { const r = await det.detect(v); if (r[0]) code = r[0].rawValue; }
          else if (v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; cx.drawImage(v, 0, 0); const d = cx.getImageData(0, 0, c.width, c.height); const r = window.jsQR(d.data, c.width, c.height, { inversionAttempts: 'dontInvert' }); if (r) code = r.data; }
          if (code) { m.close(); onCode(code); return; }
        } catch (e) { }
        setTimeout(tick, 160);
      };
      tick();
    } catch (e) { msg.textContent = 'الكاميرا مش متاحة: ' + (e.name === 'NotAllowedError' ? 'محتاج تسمح بالكاميرا' : e.message); msg.style.color = 'var(--bad)'; }
  })();
};
/* webcam photo capture → small jpeg data url */
N.capture = () => new Promise(res => {
  let stream, done = false;
  const m = N.modal({ body: h`<div class="col" style="gap:12px"><h3>Take photo</h3><div class="mut small">صورة واضحة للوش، بتظهر عند كل دخول</div><div style="border-radius:18px;overflow:hidden;background:#111;aspect-ratio:1"><video playsinline muted style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1)"></video></div><div class="row"><label class="btn ghost">${ic('upload', 's')} ارفع صورة<input type="file" accept="image/*" hidden></label><span class="sp"></span><button class="btn ghost" data-n>إلغاء</button><button class="btn pri" data-y>${ic('camera', 's')} صوّر</button></div></div>`, onClose: v => { stream && stream.getTracks().forEach(t => t.stop()); if (!done) res(v || null); } });
  const v = m.body.querySelector('video');
  const shrink = src => new Promise(r => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 240; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 240, 240); r(c.toDataURL('image/jpeg', .78)); }; img.src = src; });
  navigator.mediaDevices && navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640 } }).then(s => { stream = s; v.srcObject = s; v.play(); }).catch(() => { m.body.querySelector('[data-y]').disabled = true; });
  m.body.querySelector('[data-n]').onclick = () => m.close(null);
  m.body.querySelector('[data-y]').onclick = () => { const c = document.createElement('canvas'); const s = Math.min(v.videoWidth, v.videoHeight); c.width = c.height = 240; const cx = c.getContext('2d'); cx.translate(240, 0); cx.scale(-1, 1); cx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 240, 240); done = true; res(c.toDataURL('image/jpeg', .78)); m.close(); };
  m.body.querySelector('input[type=file]').onchange = async e => { const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f); const d = await shrink(url); done = true; res(d); m.close(); };
});
/* ---------- printing ---------- */
N.print = async html => {
  let a = N.$('.print-area'); if (!a) { a = N.el('<div class="print-area print-only"></div>'); document.body.appendChild(a); }
  N.set(a, html);
  /* the logo and photo have to be ready, or they come out empty */
  await Promise.race([Promise.all([...a.querySelectorAll('img')].map(i => i.decode().catch(() => { }))), new Promise(r => setTimeout(r, 2500))]);
  if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  document.body.classList.add('printing');
  /* phones come back from print() at once and draw the page a little later, so the class stays until the page is used again */
  const off = () => { document.body.classList.remove('printing'); removeEventListener('pointerdown', off, true); };
  setTimeout(() => { window.print(); addEventListener('pointerdown', off, true); }, 60);
};
N.receipt = async (inv) => {
  const s = ST.S, m = inv.m ? R.mem(inv.m) : null, pays = R.paysOf(inv);
  const sig = (await N.crypto.hmac(s.meta.gk, 'R|' + inv.no + '|' + inv.tot)).slice(0, 8);
  const due = R.due(inv);
  return h`<div class="rcpt ${inv.st === 'void' ? 'void' : ''}"><h4>${s.gym.name}</h4><div class="c">${s.gym.ar} · ${(R.branch(inv.b) || {}).name}</div><div class="c">${N.fph(s.gym.phone)}</div><hr>
  <table><tr><td>فاتورة</td><td class="n">#${inv.no}</td></tr><tr><td>التاريخ</td><td class="n">${N.dk(inv.at)} ${N.ft(inv.at)}</td></tr>${m ? h`<tr><td>العضو</td><td class="n">${m.name} · ${m.no}</td></tr>` : ''}<tr><td>الموظف</td><td class="n">${R.uname(inv.by)}</td></tr></table><hr>
  <table>${inv.lines.map(l => h`<tr><td>${l.d}${l.q > 1 ? ' × ' + l.q : ''}</td><td class="n">${N.fmt(l.t)}</td></tr>`)}
  ${inv.prAmt ? h`<tr><td>كود ${inv.promo}</td><td class="n">-${N.fmt(inv.prAmt)}</td></tr>` : ''}${inv.disc ? h`<tr><td>${inv.dn || 'خصم'}</td><td class="n">-${N.fmt(inv.disc)}</td></tr>` : ''}
  <tr class="tot"><td>الإجمالي</td><td class="n">${N.fmt(inv.tot)} ج.م</td></tr>
  ${pays.map(p => h`<tr><td>${p.a < 0 ? 'استرجاع' : 'مدفوع'} ${R.METHODS[p.mt][1]}</td><td class="n">${N.fmt(p.a)}</td></tr>`)}
  ${due ? h`<tr><td><b>المتبقي</b> (لحد ${N.fd(inv.dd)})</td><td class="n"><b>${N.fmt(due)}</b></td></tr>` : ''}</table><hr>
  <div class="c">${s.settings.receipt.footer}</div><div class="qr">${N.qrSvg('HD1.R.' + inv.no + '.' + sig, 'L')}</div><div class="c" style="font-size:10px">تحقق ${sig}</div></div>`;
};
N.memberCardHtml = async m => {
  const code = await R.cardCode(m);
  return h`<div class="mcard"><div class="lgo"><img src="assets/img/x2-logo-white.webp" alt="X2 GYM"></div><div class="ph">${m.photo ? h`<img src="${m.photo.startsWith('data:') ? m.photo : 'assets/img/' + m.photo}" alt="">` : ''}</div><div class="inf"><b>${m.name}</b><small>MEMBER ${m.no}</small><small>CARD ${m.card || 1} · ${N.dk(m.joined).slice(0, 7)}</small></div><div class="qr">${N.qrSvg(code, 'M')}</div></div>`;
};

/* ---------- charts ---------- */
const CH = N.chart = {};
CH.line = (pts, o = {}) => {
  const W = o.w || 640, H = o.h || 200, pl = 8, pr = 8, pt = 14, pb = 24;
  const max = Math.max(1, ...pts.map(p => p.y)) * 1.12;
  const X = i => pl + (W - pl - pr) * (pts.length === 1 ? .5 : i / (pts.length - 1));
  const Y = v => pt + (H - pt - pb) * (1 - v / max);
  let d = ''; pts.forEach((p, i) => d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1));
  const area = d + `L${X(pts.length - 1)} ${H - pb}L${X(0)} ${H - pb}Z`;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(X(i) - X(i - 1), Y(pts[i].y) - Y(pts[i - 1].y));
  const grid = [.25, .5, .75, 1].map(f => h`<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(max / 1.12 * f)}" y2="${Y(max / 1.12 * f)}"/>`);
  const every = Math.ceil(pts.length / (o.labels || 7));
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  return h`<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${o.aria || ''}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${o.color || '#E10606'}" stop-opacity=".2"/><stop offset="1" stop-color="${o.color || '#E10606'}" stop-opacity="0"/></linearGradient></defs>${grid}
    <path d="${area}" fill="url(#${id})" class="fade"/><path d="${d}" class="ln draw-line" style="--len:${Math.ceil(len)};${o.color ? 'stroke:' + o.color : ''}"/>
    ${pts.map((p, i) => i % every === 0 || i === pts.length - 1 ? h`<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${p.l}</text>` : '')}
    ${pts.map((p, i) => h`<circle cx="${X(i)}" cy="${Y(p.y)}" r="${i === pts.length - 1 ? 4 : 0}" fill="${o.color || '#E10606'}"><title>${p.l}: ${o.fmt ? o.fmt(p.y) : N.fmt(p.y)}</title></circle>`)}</svg>`;
};
CH.bars = (pts, o = {}) => {
  const W = o.w || 640, H = o.h || 180, pb = 22, pt = 10;
  const max = Math.max(1, ...pts.map(p => p.y));
  const bw = (W / pts.length) * .66, gap = (W / pts.length) * .34;
  return h`<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${pts.map((p, i) => { const hh = (H - pb - pt) * p.y / max; const x = i * (bw + gap) + gap / 2; return h`<rect class="bx grow-y ${p.ac ? 'ac' : ''}" style="--i:${i}${p.c ? ';fill:' + p.c : ''}" x="${x}" y="${H - pb - hh}" width="${bw}" height="${Math.max(1, hh)}" rx="3"><title>${p.l}: ${o.fmt ? o.fmt(p.y) : N.fmt(p.y)}</title></rect>${(i % Math.ceil(pts.length / (o.labels || 12)) === 0) ? h`<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${p.l}</text>` : ''}`; })}</svg>`;
};
CH.hbars = (rows, o = {}) => {
  const max = Math.max(1, ...rows.map(r => r.v));
  return h`<div class="col" style="gap:12px">${rows.map((r, i) => h`<div><div class="row small" style="justify-content:space-between;margin-bottom:5px"><span class="b">${r.l}</span><span class="num mut2">${o.fmt ? o.fmt(r.v) : N.fmt(r.v)}${r.s ? h` <span class="mut">${r.s}</span>` : ''}</span></div><div class="bar ${r.tone || ''}"><i style="width:${(r.v / max * 100).toFixed(1)}%;animation-delay:${i * 60}ms${r.c ? ';background:' + r.c : ''}"></i></div></div>`)}</div>`;
};
CH.heat = (M, o = {}) => {
  const max = Math.max(1, ...M.flat());
  const hrs = o.hours || [...Array(24).keys()];
  return h`<div style="overflow-x:auto"><div class="hm" style="grid-template-columns:44px repeat(${hrs.length},minmax(14px,1fr));min-width:520px">
    <span></span>${hrs.map(x => h`<span class="tiny mut" style="text-align:center">${x % 3 === 0 ? (x % 12 || 12) : ''}</span>`)}
    ${M.map((row, d) => h`<span class="tiny mut" style="align-self:center;direction:rtl">${(o.days || N.WD)[d]}</span>${hrs.map(hh => { const v = row[hh] || 0; const a = v / max; return h`<i style="background:${a ? `rgba(225,6,6,${(.08 + a * .92).toFixed(2)})` : ''}" title="${(o.days || N.WD)[d]} ${N.fmin(hh * 60)}: ${v}"></i>`; })}`)}</div></div>`;
};
N.ring = (val, o = {}) => {
  const s = o.size || 120, sw = o.sw || 10, r = (s - sw) / 2, c = 2 * Math.PI * r, v = N.clamp(val, 0, 1);
  return h`<div class="ring vring" style="width:${s}px;height:${s}px"><svg width="${s}" height="${s}"><circle class="tr" cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${sw}"/><circle class="vl" cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${sw}" stroke="${o.color || 'var(--ink)'}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}" data-to="${(c * (1 - v)).toFixed(1)}"/></svg><div class="rc">${o.center || ''}</div></div>`;
};
N.animRings = root => requestAnimationFrame(() => requestAnimationFrame(() => N.$$('.ring .vl[data-to]', root).forEach(c => { c.style.strokeDashoffset = c.dataset.to; })));

/* ---------- session, lock, login ---------- */
N.me = null; N.branchId = 'b1';
const SK = 'x2.sess' + N.NS;
/* a locked screen stays locked through a refresh: only a PIN takes this mark off */
const LK = 'x2.locked' + N.NS;
N.markLock = on => { try { if (on) sessionStorage.setItem(LK, '1'); else sessionStorage.removeItem(LK); } catch (e) { } };
N.wasLocked = () => { try { return sessionStorage.getItem(LK) === '1'; } catch (e) { return false; } };
N.saveSess = () => { if (N.locked) return; try { sessionStorage.setItem(SK, JSON.stringify({ u: N.me && N.me.id, b: N.branchId, t: Date.now() })); } catch (e) { } };
let lastAct = Date.now();
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); if (N.me) N.saveSess(); }, { passive: true }));
N.staffMe = () => !!(N.me && R.ROLES[N.me.role]);
setInterval(() => {
  if (!N.staffMe() || N.locked) return;
  const m = ST.S.settings.rules.lockMin;
  if (m && Date.now() - lastAct > m * 60000) N.lock('idle');
}, 5000);
N.locked = false;
N.lock = (why) => {
  if (N.locked) return;
  N.locked = true; N.markLock(true);
  if (N.me && why) N.tx(s => N.audit.add(s, why === 'idle' ? 'lock.idle' : 'lock', 'user', N.me.id, N.me.name));
  N.lockScreen(N.me);
};
N.logout = () => { N.tx(s => N.audit.add(s, 'logout', 'user', N.me.id, N.me.name)); N.me = null; try { sessionStorage.removeItem(SK); } catch (e) { } N.locked = true; N.lockScreen(null); };
N.lockScreen = (pre) => {
  N.$$('.lock').forEach(x => x.remove());
  const s = ST.S;
  const users = s.users.filter(u => u.on);
  const el = N.el(String(h`<div class="lock" role="dialog" aria-label="Sign in">
    <div class="art"><img src="assets/img/ph/desk.webp" alt=""><div class="cap"><img class="cap-mk" src="assets/img/x2-logo-white.webp" alt="${s.gym.name}"><span>${s.gym.ar} · ${s.branches.map(b => b.name).join(' و ')}</span></div></div>
    <div class="pane"><div class="row"><img src="assets/img/x2-logo.webp" alt="X2 GYM" style="height:40px;width:auto;flex:none"><div><div style="font:800 26px/1 CG">Sign in</div><div class="mut" style="margin-top:4px">${pre ? 'الشاشة اتقفلت. اكتب الـ PIN تاني' : 'اختار اسمك واكتب الـ PIN'}</div></div><span class="sp"></span>${N.isDemo() ? N.raw('<span class="demo-tag">DEMO</span>') : ''}</div>
    ${[['STAFF', users.filter(u => u.role !== 'coach')], ['COACHES', users.filter(u => u.role === 'coach')]].map(([g, us]) => h`<div class="wg">${g}</div><div class="who">${us.map(u => h`<button class="u ${pre && pre.id === u.id ? 'on' : ''}" data-u="${u.id}">${N.av(u, 's')}<span class="bi"><b>${R.uname(u.id)}</b><small>${R.ROLES[u.role].en} · ${u.role === 'coach' ? R.floor(R.myFl(u)).ar : u.role === 'reception' ? R.ROLES.reception.ar : (u.b ? R.branch(u.b).name : 'الفرعين')}</small></span></button>`)}</div>`)}
    <div class="card pad-l" data-pinbox ${pre ? '' : N.raw('hidden')}><div class="row" style="justify-content:center;margin-bottom:6px" data-sel></div><div class="mut small" style="text-align:center;min-height:20px" data-msg></div><div data-pad></div>${N.cloud && N.cloud.on && N.cloud.ownerCheck ? h`<button type="button" class="btn ghost sm" data-forgot hidden style="display:block;margin:10px auto 0">نسيت الـ PIN؟</button>` : ''}</div>
    ${N.isDemo() ? h`<div class="mut small">PIN التجربة: المالك 1234 · المدير 1111 · استقبال 2222 أو 3333 · كابتن 6001</div>` : ''}</div></div>`));
  document.body.appendChild(el);
  let sel = pre, pad;
  const box = el.querySelector('[data-pinbox]'), msg = el.querySelector('[data-msg]'), fg = el.querySelector('[data-forgot]');
  /* the owner proves it with the gym account's email and password, then picks a new PIN. Everyone else asks the owner */
  if (fg) fg.onclick = async () => {
    const u = sel; if (!u || u.role !== 'owner') return; pad.off();
    const m = N.modal({ body: h`<form class="col" style="gap:14px"><div><h3>Forgot PIN</h3><p class="mut2" style="margin:6px 0 0">ادخل بإيميل وباسورد حساب المالك، واختار PIN جديد.</p></div>
      <div class="field"><label>Email</label><input class="inp" name="e" type="email" dir="ltr" autocomplete="username" required></div><div class="field"><label>Password</label><input class="inp" name="p" type="password" dir="ltr" autocomplete="current-password" required></div>
      <div class="field"><label>New PIN <small>4 أرقام</small></label><input class="inp num" name="n" type="password" inputmode="numeric" maxlength="4" autocomplete="off" required></div><div class="hint bad" data-er></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-n>إلغاء</button><button class="btn pri" data-ok>حفظ</button></div></form>`, onClose: () => { if (document.body.contains(el)) N.lockScreen(u); } });
    m.el.style.zIndex = 210; el.inert = true;   // above the lock, which stays closed behind it
    const f = m.body.querySelector('form'), er = m.body.querySelector('[data-er]'); m.body.querySelector('[data-n]').onclick = () => m.close();
    f.onsubmit = async e => {
      e.preventDefault(); const pin = N.latin(f.n.value); er.textContent = '';
      if (!/^\d{4}$/.test(pin) || N.weakPin(pin)) { er.textContent = 'اختار 4 أرقام مش سهلة'; return; }
      const b = f.querySelector('[data-ok]'); b.disabled = true;
      try {
        if (!(await N.cloud.ownerCheck(f.e.value.trim(), f.p.value))) er.textContent = 'ده مش حساب المالك';
        else { const rec = await N.crypto.hashPin(pin); N.tx(s => { s.users.find(y => y.id === u.id).pin = rec; N.audit.add(s, 'staff.pin', 'user', u.id, u.name + ' · PIN جديد بحساب المالك'); }); delete fails[u.id]; N.toast('الـ PIN اتغيّر. ادخل بيه', 'ok'); m.close(); }
      } catch (x) { er.textContent = N.cloud.errText(x); }
      b.disabled = false;
    };
  };
  const choose = u => {
    sel = u; box.hidden = false;
    N.$$('.u', el).forEach(b => b.classList.toggle('on', b.dataset.u === u.id));
    N.set(el.querySelector('[data-sel]'), h`${N.av(u, 's')}<b>${u.name}</b>`);
    msg.textContent = ''; pad && pad.reset(); if (fg) { fg.hidden = u.role !== 'owner'; fg.style.display = fg.hidden ? 'none' : 'block'; }
    if (innerWidth < 900) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  el.querySelector('.pane').onclick = e => { const b = e.target.closest('[data-u]'); if (b) choose(R.user(b.dataset.u)); };
  pad = N.pinPad(el.querySelector('[data-pad]'), {
    done: async pin => {
      if (!sel) { pad.fail(); msg.textContent = 'اختار اسمك الأول'; return; }
      const r = await N.verifyPin(sel, pin, 'دخول');
      if (!r.ok) { msg.textContent = r.err; msg.style.color = 'var(--bad)'; pad.fail(); return; }
      pad.ok();
      const prev = N.me;
      if (!prev || prev.id !== sel.id) N.closeOverlays();
      N.me = sel; N.branchId = sel.b || (prev && prev.id === sel.id ? N.branchId : 'b1');
      N.locked = false; N.markLock(false); lastAct = Date.now(); N.saveSess(); N.cam.auto();
      N.tx(s2 => {
        s2.logins.push({ at: N.now(), u: sel.id, ok: true, dev: N.device.name });
        N.audit.add(s2, pre && pre.id === sel.id ? 'unlock' : 'login', 'user', sel.id, sel.name + ' · ' + N.device.name);
        const dk = N.today();
        if (!s2.att.some(a => a.u === sel.id && !a.o && N.today(a.i) === dk)) s2.att.push({ id: N.uid('a'), u: sel.id, i: N.now(), o: null, b: N.branchId });
      });
      pad.off();
      el.style.transition = 'opacity .35s'; el.style.opacity = '0';
      setTimeout(() => el.remove(), 360);
      if (!N.isDemo() && N.weakPin(pin)) setTimeout(() => N.forcePin(sel), 420);
      if (!prev || prev.id !== sel.id) { N.shell(); N.go(N.home(), true); } else { N.shell(); N.render(); }
    }
  });
  if (pre) choose(pre);
};
N.home = (u = N.me) => u.role === 'reception' ? '#/desk' : u.role === 'coach' ? '#/coach' : '#/home';

/* ---------- nav + shell ---------- */
N.NAV = [
  ['Today', [['home', 'Overview', 'نظرة عامة', 'home', 'reports'], ['desk', 'Front desk', 'الاستقبال', 'desk', 'checkin'], ['coach', 'My day', 'يومي', 'calendar', '@coach']]],
  ['People', [['members', 'Members', 'الأعضاء', 'users', null], ['requests', 'App requests', 'الطلبات', 'phone', 'checkin']]],
  ['Training', [['classes', 'Classes', 'الكلاسات', 'zap', null], ['pt', 'Personal training', 'البرايفت', 'award', null]]],
  ['Money', [['money', 'Payments', 'الفلوس والدرج', 'wallet', 'sell'], ['spa', 'Sauna & Jacuzzi', 'الساونا والجاكوزي', 'steam', 'sell'], ['plans', 'Plans', 'الباقات والعروض', 'tag', null]]],
  ['Gym', [['messages', 'Messages', 'رسايل واتساب', 'wa', 'messages'], ['staff', 'Team', 'الفريق', 'idcard', null]]],
  ['Control', [['payroll', 'Payroll', 'المرتبات', 'wallet', 'staff'], ['activity', 'Activity', 'سجل الحركة', 'history', 'security'], ['reports', 'Reports', 'التقارير', 'bars', 'reports'], ['security', 'Security', 'الأمان', 'shield', 'security'], ['settings', 'Settings', 'الإعدادات', 'settings', 'settings']]],
];
N.navOk = perm => perm == null || (perm === '@coach' ? N.me.role === 'coach' : R.can(perm));
N.navCount = k => {
  const s = ST.S;
  if (k === 'requests') return R.reqOpen().length;
  if (k === 'messages') return R.queue().length;
  return 0;
};
N.shell = () => {
  const s = ST.S, u = N.me, br = R.branch(N.branchId);
  const root = N.$('#app');
  const nav = N.NAV.map(([g, items]) => { const ok = items.filter(it => N.navOk(it[4])); return ok.length ? h`<div class="nav-g">${g}</div>${ok.map(it => { const c = N.navCount(it[0]); return h`<a class="nav-i" href="#/${it[0]}" data-nav="${it[0]}">${ic(it[3])}${N.bi(it[1], it[2])}${c ? h`<span class="badge">${c}</span>` : ''}</a>`; })}` : ''; });
  N.set(root, h`<div class="app">
  <aside class="side"><div class="side-h"><img class="lg" src="assets/img/x2-logo.webp" alt="${s.gym.name}"><div><div class="nm">${s.gym.ar}</div><div class="sb">STRONGER EVERYDAY</div></div></div>
    <nav class="side-nav">${nav}</nav>
    <div class="side-f"><div class="grow"><div style="font:800 13px CG">${s.gym.name} System</div><div class="tiny mut">v${N.VER} · ${R.branch(N.branchId).name}</div></div>${N.isDemo() ? N.raw('<span class="demo-tag">DEMO</span>') : ''}</div></aside>
  <main class="main"><header class="top" id="top">
    <button class="btn ghost icon only-m" data-act="more" aria-label="القائمة">${ic('menu')}</button>
    <button class="srch" data-act="cmdk">${ic('search', 's')}<span class="ell">دوّر على عضو أو صفحة أو أمر</span><span class="k">Ctrl K</span></button>
    <span class="sp hide-m"></span>
    ${u.b ? h`<span class="branch hide-m">${ic('building', 's')}${br.name}</span>` : h`<button class="branch" data-act="branch">${ic('building', 's')}<span class="hide-m">${br.name}</span>${ic('chevd', 's')}</button>`}
    <span class="live hide-m" title="البيانات بتتحدّث لحظياً"><span class="live-dot"></span>Live</span>
    <button class="btn ghost icon" data-act="lock" title="اقفل الشاشة (Ctrl L)" aria-label="اقفل">${ic('lock')}</button>
    <button class="me" data-act="me">${N.av(u, 's')}<span class="bi hide-m"><b>${u.name}</b><small>${R.ROLES[u.role].en}</small></span></button>
  </header><div class="view" id="view"></div>
  <footer class="foot"><span>${N.isDemo() ? 'Demo · بيانات تجريبية · ' : ''}${s.gym.name}</span><span><a href="index.html">${s.gym.name}</a> · <a href="https://a7madshiref001-ctrl.github.io/athr/" target="_blank" rel="noopener">Built by ATHR</a></span></footer></main>
  <nav class="tabbar">${[['desk', 'الاستقبال', 'desk', 'checkin'], ['members', 'الأعضاء', 'users', null], ['classes', 'الكلاسات', 'zap', null], ['money', 'الفلوس', 'wallet', 'sell'], ['__more', 'المزيد', 'grid', null]].filter(t => t[0] === '__more' || N.navOk(t[3])).map(t => h`<a href="${t[0] === '__more' ? '#' : '#/' + t[0]}" data-nav="${t[0]}" ${t[0] === '__more' ? N.raw('data-act="more"') : ''}>${ic(t[2])}<span>${t[1]}</span></a>`)}</nav></div>`);
  root.onclick = e => {
    const a = e.target.closest('[data-act]'); if (!a) { const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); N.go(g.dataset.go); } return; }
    e.preventDefault();
    const k = a.dataset.act;
    if (k === 'cmdk') N.cmdk();
    if (k === 'lock') N.lock('manual');
    if (k === 'more') N.moreSheet();
    if (k === 'branch') N.menu(a, s.branches.map(b => ({ l: b.name + ' · ' + b.en, icon: 'building', fn: () => { N.branchId = b.id; N.saveSess(); N.shell(); N.render(); N.toast('بتشتغل دلوقتي على فرع ' + b.name, 'info'); } })));
    if (k === 'me') N.menu(a, [
      { l: 'اقفل الشاشة', icon: 'lock', fn: () => N.lock('manual') },
      { l: 'غيّر المستخدم', icon: 'users', fn: () => N.logout() },
      { l: 'سجّل انصرافي', icon: 'out', fn: () => { N.tx(s2 => { const a2 = s2.att.find(x => x.u === N.me.id && !x.o && N.today(x.i) === N.today()); if (a2) a2.o = N.now(); N.audit.add(s2, 'clock.out', 'user', N.me.id, N.me.name); }); N.toast('اتسجل انصرافك', 'ok'); } },
      '-', { l: 'الشرح والجولات', icon: 'guide', fn: () => N.guide() },
      { l: 'اقفل كل الشاشات المفتوحة', icon: 'shield', tone: 'bad', fn: () => { ST.say({ t: 'lockall' }); N.tx(s2 => N.audit.add(s2, 'lock.all', 'user', N.me.id, 'قفل طوارئ لكل الشاشات')); N.lock('manual'); } },
    ]);
  };
  const top = N.$('#top'); const onScroll = () => top.classList.toggle('scrolled', scrollY > 4); removeEventListener('scroll', N._sc || (() => { })); N._sc = onScroll; addEventListener('scroll', onScroll, { passive: true });
  N.markNav();
};
N.markNav = () => { const k = (location.hash.split('/')[1] || '').split('?')[0]; N.$$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === k || (k === 'member' && a.dataset.nav === 'members'))); };
N.moreSheet = () => {
  const sh = N.sheet({ title: 'Menu', ar: 'كل الصفحات', foot: false });
  sh.set(h`<div class="col" style="gap:4px">${N.NAV.map(([g, items]) => { const ok = items.filter(it => N.navOk(it[4])); return ok.length ? h`<div class="nav-g">${g}</div><div class="grid g2" style="gap:8px">${ok.map(it => h`<a class="qa" href="#/${it[0]}">${N.raw('<span class="qi">' + ic(it[3]) + '</span>')}${N.bi(it[1], it[2])}</a>`)}</div>` : ''; })}</div>`);
  sh.body.onclick = e => { if (e.target.closest('a')) sh.close(); };
};

/* ---------- router ---------- */
N.go = (hash, replace) => { if (replace) history.replaceState(null, '', hash); else if (location.hash !== hash) { location.hash = hash; return; } N.render(); };
let curView = null, cleanup = null;
N.render = () => {
  if (!N.me || N.locked) return;
  const raw = location.hash.slice(2) || N.home().slice(2);
  const [path, qs] = raw.split('?');
  const parts = path.split('/');
  const name = parts[0];
  const v = N.views[name];
  const host = N.$('#view'); if (!host) return;
  if (!v) { N.go(N.home(), true); return; }
  if (v.perm && !N.navOk(v.perm)) { N.toast('الصفحة دي مش ضمن صلاحياتك', 'warn'); N.go(N.home(), true); return; }
  if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
  const same = curView === raw;
  curView = raw;
  document.title = (v.title || name) + ' · ' + ST.S.gym.name;
  host.classList.remove('view-enter'); void host.offsetWidth; if (!same) host.classList.add('view-enter');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  try { cleanup = v.render(host, parts.slice(1), q) || null; } catch (e) { console.error(e); N.set(host, h`<div class="banner bad">${ic('alert')}حصلت مشكلة في الصفحة دي: ${e.message}</div>`); }
  N.count(host); N.animRings(host); N.markNav();
  if (!same) scrollTo({ top: 0 });
};
addEventListener('hashchange', () => N.render());
let dirty = false, rt = null;
N.refresh = (force) => {
  if (!N.staffMe() || N.locked) return;
  const busy = N.overlayOpen() || (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) && !document.activeElement.dataset.live);
  if (busy && !force) { dirty = true; return; }
  clearTimeout(rt); rt = setTimeout(() => {
    const v = N.views[(location.hash.slice(2) || '').split('/')[0].split('?')[0]];
    if (v && v.live) v.live(); else { const y = scrollY; N.render(); scrollTo({ top: y }); }
    N.updateBadges();
  }, 250);
};
N.flushRefresh = () => { if (dirty) { dirty = false; N.refresh(); } };
N.updateBadges = () => { N.$$('.side [data-nav]').forEach(a => { const c = N.navCount(a.dataset.nav); let b = a.querySelector('.badge'); if (c && !b) { b = N.el('<span class="badge"></span>'); a.appendChild(b); } if (b) { if (c) b.textContent = c; else b.remove(); } }); };
ST.on('change', e => {
  if (!e || !e.remote) return;
  /* stopped, or the role changed, on another device: this screen follows at once */
  if (N.me && !N.locked && R.ROLES[N.me.role]) {
    const u = R.user(N.me.id);
    if (!u || !u.on) { N.closeOverlays(); N.me = null; try { sessionStorage.removeItem(SK); } catch (x) { } N.locked = true; N.markLock(true); N.lockScreen(null); N.toast('الحساب ده اتوقف. كلّم المالك', 'bad'); return; }
    if (u !== N.me) { const r0 = N.me.role; N.me = u; if (r0 !== u.role && N.$('#app')) { N.closeOverlays(); N.shell(); N.go(N.home(), true); } }
  }
  N.refresh();
});
ST.on('msg', m => { if (m.t === 'lockall' && N.staffMe()) N.lock('remote'); });

/* ---------- command palette ---------- */
N.cmdk = () => {
  if (N.$('.cmdk')) return;
  const sc = scrim(true);
  const el = N.el(String(h`<div class="cmdk" role="dialog"><div style="position:relative">${ic('search', 'lead')}<input class="inp" placeholder="اسم، موبايل، رقم عضوية، أو صفحة" autocomplete="off"></div><div class="res"></div></div>`));
  document.body.appendChild(el);
  const inp = el.querySelector('input'), res = el.querySelector('.res');
  let items = [], sel = 0;
  const close = () => { el.remove(); sc.classList.remove('on'); setTimeout(() => sc.remove(), 300); document.removeEventListener('keydown', key, true); };
  sc.onclick = close;
  const pages = []; N.NAV.forEach(([, its]) => its.forEach(it => { if (N.navOk(it[4])) pages.push({ t: it[1] + ' · ' + it[2], icon: it[3], go: '#/' + it[0] }); }));
  const acts = [
    { t: 'عضو جديد', icon: 'userplus', k: 'F2', fn: () => N.join && N.join() },
    { t: 'تذكرة يوم واحد', icon: 'ticket', k: 'F3', fn: () => N.dayPass && N.dayPass() },
    { t: 'بيع ساونا أو جاكوزي', icon: 'steam', k: 'F4', fn: () => N.svcSale && N.svcSale() },
    { t: 'الدرج', icon: 'cash', fn: () => N.go('#/money/drawer') },
    { t: 'اقفل الشاشة', icon: 'lock', k: 'Ctrl L', fn: () => N.lock('manual') },
    { t: 'الشرح والجولات', icon: 'guide', fn: () => N.guide() },
  ];
  const draw = () => {
    const q = inp.value.trim();
    const mem = q ? R.search(q, 6) : [];
    const nq = q.toLowerCase();
    const pg = pages.filter(p => !q || p.t.toLowerCase().includes(nq)).slice(0, q ? 5 : 8);
    const ac = acts.filter(a => !q || a.t.includes(q));
    items = [...mem.map(m => ({ m, fn: () => N.go('#/member/' + m.id) })), ...ac, ...pg.map(p => ({ ...p, fn: () => N.go(p.go) }))];
    sel = N.clamp(sel, 0, Math.max(0, items.length - 1));
    let i = -1;
    const row = (it) => { i++; return h`<div class="it ${i === sel ? 'sel' : ''}" data-i="${i}">${it.m ? N.av(it.m, 's') : h`<span class="av s" style="background:var(--bg2);color:var(--ink2)">${ic(it.icon, 's')}</span>`}<div class="grow"><div class="b ell">${it.m ? it.m.name : it.t}</div>${it.m ? h`<div class="tiny mut">#${it.m.no} · ${N.phone(it.m)} · ${R.status(it.m).ar}</div>` : ''}</div>${it.k ? h`<span class="k">${it.k}</span>` : ''}</div>`; };
    N.set(res, h`${mem.length ? h`<div class="grp">MEMBERS</div>${mem.map(m => row(items[i + 1]))}` : ''}${ac.length ? h`<div class="grp">ACTIONS</div>${ac.map(() => row(items[i + 1]))}` : ''}${pg.length ? h`<div class="grp">PAGES</div>${pg.map(() => row(items[i + 1]))}` : ''}${!items.length ? N.empty('search', 'مفيش نتايج', 'جرّب جزء من الاسم أو آخر 4 أرقام في الموبايل') : ''}`);
  };
  const key = e => {
    if (e.key === 'Escape') { close(); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'ArrowDown') { sel++; draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel--; draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { const it = items[sel]; if (it) { close(); it.fn(); } e.preventDefault(); }
  };
  document.addEventListener('keydown', key, true);
  inp.oninput = () => { sel = 0; draw(); };
  res.onclick = e => { const r = e.target.closest('[data-i]'); if (!r) return; const it = items[+r.dataset.i]; close(); it.fn(); };
  requestAnimationFrame(() => sc.classList.add('on'));
  draw(); inp.focus();
};
document.addEventListener('keydown', e => {
  if (!N.staffMe() || N.locked) return;
  const tag = (document.activeElement || {}).tagName;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); N.cmdk(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); N.lock('manual'); }
  else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !N.overlayOpen()) { e.preventDefault(); N.cmdk(); }
  else if (e.key === 'F2' && !N.overlayOpen()) { e.preventDefault(); N.join && N.join(); }
  else if (e.key === 'F3' && !N.overlayOpen()) { e.preventDefault(); N.dayPass && N.dayPass(); }
  else if (e.key === 'F4' && !e.altKey && !N.overlayOpen()) { e.preventDefault(); N.svcSale && N.svcSale(); }
});

/* ---------- guided tours ---------- */
N.TOURS = [];
N.tour = async (t) => {
  let i = 0, ring, tip;
  const end = () => { ring && ring.remove(); tip && tip.remove(); removeEventListener('resize', place); };
  const place = () => {
    const st = t.steps[i]; const el = st.sel ? N.$(st.sel) : null;
    if (!ring) { ring = N.el('<div class="tour-ring"></div>'); document.body.appendChild(ring); }
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(() => {
        const r = el.getBoundingClientRect(), p = 6;
        Object.assign(ring.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px', opacity: 1 });
        if (tip) { const tw = tip.offsetWidth, th = tip.offsetHeight; let y = r.bottom + 14; if (y + th > innerHeight - 10) y = Math.max(10, r.top - th - 14); let x = N.clamp(r.left + r.width / 2 - tw / 2, 12, innerWidth - tw - 12); tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
      }, 280);
    } else { Object.assign(ring.style, { left: innerWidth / 2 + 'px', top: innerHeight / 2 + 'px', width: '0px', height: '0px' }); if (tip) { tip.style.left = (innerWidth - tip.offsetWidth) / 2 + 'px'; tip.style.top = innerHeight / 3 + 'px'; } }
  };
  const show = async () => {
    const st = t.steps[i];
    if (st.go) { N.go(st.go); await new Promise(r => setTimeout(r, 380)); }
    if (st.before) { await st.before(); await new Promise(r => setTimeout(r, 420)); }
    tip && tip.remove();
    tip = N.el(String(h`<div class="tour-tip"><div class="tn">${t.en} · ${i + 1}/${t.steps.length}</div><h4>${st.t}</h4><p>${st.d}</p><div class="row"><button class="btn ghost sm" data-x>اقفل</button><span class="sp"></span>${i ? h`<button class="btn sm" data-p>رجوع</button>` : ''}<button class="btn pri sm" data-n>${i === t.steps.length - 1 ? 'خلصت' : 'التالي'}</button></div></div>`));
    document.body.appendChild(tip);
    tip.querySelector('[data-x]').onclick = end;
    tip.querySelector('[data-n]').onclick = () => { if (i === t.steps.length - 1) { end(); N.toast('برافو. جرّبها بنفسك دلوقتي', 'ok'); } else { i++; show(); } };
    const pb = tip.querySelector('[data-p]'); if (pb) pb.onclick = () => { i--; show(); };
    place();
  };
  addEventListener('resize', place);
  show();
};
N.guide = () => {
  const sh = N.sheet({ title: 'Guide', ar: 'جولات قصيرة بتنوّر مكان كل ضغطة', foot: false, icon: 'guide' });
  sh.set(h`<div class="col" style="gap:10px">${N.TOURS.filter(t => !t.perm || R.can(t.perm)).map((t, i) => h`<button class="qa" data-t="${i}"><span class="qi">${ic(t.icon || 'guide')}</span>${N.bi(t.en, t.ar)}<span class="kbd">${t.steps.length} خطوات</span></button>`)}</div>`);
  sh.body.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; sh.close(); setTimeout(() => N.tour(N.TOURS.filter(t => !t.perm || R.can(t.perm))[+b.dataset.t]), 350); };
};
})();
