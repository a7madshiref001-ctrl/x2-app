/* X2 coach app — today, clients, programs, me.
   Reception and managers use the same page for one thing: their attendance code (crew below). */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const root = document.getElementById('cp');
const SK = 'x2.coach' + N.NS;
/* two ways in: on a gym device that is connected to the server (pick your name + PIN), or in the X2 app on the
   coach's own phone (signed in with their mobile + password on member.html, which sends coaches here with ?app=1) */
const isCrew = u => ['reception', 'manager'].includes(u.role);
const APP = !!(N.cloud && N.cloud.on && /[?&]app=1(&|$)/.test(location.search));
let tab = 'today';

/* the staff lock screen becomes the coach sign-in; in the app the phone's own lock is enough */
N.lockScreen = APP ? () => { } : pre => login(pre);
if (APP) N.lock = () => { };
N.shell = () => { };
N.render = () => { if (N.me && !N.locked && N.$('#cv')) draw(); };
N.home = () => '#';

const myPacks = (all) => S().subs.filter(x => x.k === 'pt' && x.coach === N.me.id && (all || (x.st === 'ok' && x.e >= N.addD(N.today(), -14))));
/* a member whose program request reception gave to this coach: they may write the program, nothing else */
const myProgs = () => S().reqs.filter(r => r.k === 'program' && r.to === N.me.id && r.at2 > N.now() - 45 * N.DAY && R.mem(r.m));
const waitProg = () => myProgs().filter(r => !S().progs.some(g => g.m === r.m && g.at >= r.at2)).sort(N.by('at2'));
const leftOf = p => Math.max(0, p.n - (p.u || 0));
const myClients = () => { const seen = new Map(); myPacks().forEach(p => { const m = R.mem(p.m); if (m && !seen.has(m.id)) seen.set(m.id, { m, pack: p }); }); return [...seen.values()]; };
const saveSess = () => { try { sessionStorage.setItem(SK, JSON.stringify({ u: N.me.id, t: Date.now() })); } catch (e) { } };

/* ---------- sign in ---------- */
const login = pre => {
  N.locked = true;
  const coaches = S().users.filter(u => u.on && u.role === 'coach'), crewL = S().users.filter(u => u.on && isCrew(u));
  let sel = pre && pre.role !== 'owner' ? pre : null, pad;
  N.set(root, h`<div class="mp-login"><div class="mp-hero"><img src="assets/img/ph/coach.webp" alt=""><div class="mp-hero-t"><img class="mk" src="assets/img/x2-logo-white.webp" alt="X2 GYM"><div><b>Team</b><span>${S().gym.name} · تطبيق الموظفين</span></div></div></div>
    <div class="mp-card col" style="gap:14px"><div><div style="font:400 32px var(--fd)">Sign in</div><div class="mut">اختار اسمك واكتب الـ PIN</div></div>
      ${['m', 'f'].map(fl => h`<div class="lbl">${N.flp(fl)}</div><div class="chips">${coaches.filter(c => c.fl === fl).map(c => h`<button class="chip ${sel && sel.id === c.id ? 'on' : ''}" data-u="${c.id}">${N.av(c, 's')}${c.name}</button>`)}</div>`)}
      ${crewL.length ? h`<div class="lbl">الاستقبال والإدارة</div><div class="chips">${crewL.map(c => h`<button class="chip ${sel && sel.id === c.id ? 'on' : ''}" data-u="${c.id}">${N.av(c, 's')}${c.name}</button>`)}</div>` : ''}
      <div data-box ${sel ? '' : N.raw('hidden')}><div class="mut small" style="text-align:center;min-height:20px" data-msg>${sel ? 'PIN ' + R.uname(sel.id) : ''}</div><div data-pad></div></div>
      ${N.isDemo() ? h`<div class="tiny mut">PIN التجربة: كابتن عمر 6001 · كابتنة سلمى 6006 · يوسف استقبال 2222</div>` : ''}</div>
    <div class="mp-foot">${N.isDemo() ? h`<span class="demo-tag">DEMO</span> ` : ''}Built by ATHR</div></div>`);
  const box = root.querySelector('[data-box]'), msg = root.querySelector('[data-msg]');
  root.onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; sel = R.user(b.dataset.u); N.$$('[data-u]', root).forEach(x => x.classList.toggle('on', x === b)); box.hidden = false; msg.textContent = 'PIN ' + R.uname(sel.id); msg.style.color = ''; pad.reset(); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  pad = N.pinPad(root.querySelector('[data-pad]'), {
    done: async pin => {
      if (!sel) return pad.fail();
      const r = await N.verifyPin(sel, pin, 'تطبيق الكباتن');
      if (!r.ok) { msg.textContent = r.err; msg.style.color = 'var(--bad)'; return pad.fail(); }
      pad.ok(); pad.off();
      N.me = sel; N.branchId = sel.b || 'b1'; N.locked = false; N.markLock(false); saveSess();
      N.tx(s => { s.logins.push({ at: N.now(), u: sel.id, ok: true, dev: 'Coach app' }); N.audit.add(s, pre && pre.id === sel.id ? 'unlock' : 'login', 'user', sel.id, R.uname(sel.id) + ' · تطبيق الكباتن'); });
      setTimeout(app, 250);
    }
  });
};

/* ---------- attendance code: the same camera that checks members in reads it ---------- */
let codeT = null, wake = null;
const stayOn = async on => { try { if (on) wake = wake || await navigator.wakeLock.request('screen'); else if (wake) { const w = wake; wake = null; await w.release(); } } catch (e) { wake = null; } };
const codeHtml = () => h`<div class="code-card"><div class="code-qr" data-qr></div><div class="code-bar"><i data-bar></i></div><b class="code-st" data-st></b><div class="small mut">وري الكود لكاميرا الاستقبال. أول مرة حضور، وآخر اليوم انصراف</div></div>`;
const paintCode = el => {
  clearInterval(codeT);
  if (!N.me.qs && N.isDemo()) N.tx(s => { const u = s.users.find(x => x.id === N.me.id); if (u && !u.qs) u.qs = N.crypto.hex(N.crypto.rand(16)); });   // a demo opened before this version
  const step = async () => {
    const box = el.querySelector('[data-qr]'); if (!box || !el.isConnected || !N.me || N.locked) return clearInterval(codeT);
    const u = R.user(N.me.id) || N.me, a = R.onDuty(u.id), st = el.querySelector('[data-st]'), t = a ? 'موجود من ' + N.ft(a.i) : 'لسه ما سجّلتش حضور';
    if (st.textContent !== t) { st.textContent = t; st.classList.toggle('on', !!a); }
    if (!u.qs) { box.textContent = 'الكود لسه بيتجهز. اقفل الأبلكيشن وافتحه تاني'; return; }
    const code = await R.staffCode(u); if (box.dataset.c !== code) { box.dataset.c = code; N.set(box, N.qrSvg(code, 'M')); }
    el.querySelector('[data-bar]').style.width = (R.WIN - Math.floor(Date.now() / 1000) % R.WIN) / R.WIN * 100 + '%';
  };
  step(); codeT = setInterval(step, 1000);
};
const codeModal = () => {
  const m = N.modal({ body: h`<div class="row" style="margin-bottom:12px"><h3 class="grow">كود الحضور</h3><button class="btn ghost icon" data-x aria-label="اقفل">${ic('x')}</button></div>${codeHtml()}`, onClose: () => { clearInterval(codeT); stayOn(false); } });
  m.body.querySelector('[data-x]').onclick = () => m.close();
  stayOn(true); paintCode(m.body);
};
/* reception and managers: the code, and their last two weeks */
const crew = v => {
  const u = N.me, A = S().att.filter(a => a.u === u.id), days = [...Array(14).keys()].map(i => N.addD(N.today(), -i));
  const L = days.map(d => { const D = A.filter(a => N.today(a.i) === d).sort(N.by('i')); return D.length ? { d, i: D[0].i, o: D[D.length - 1].o, ms: N.sum(D, a => a.o ? a.o - a.i : 0) } : null; }).filter(Boolean);
  N.set(v, h`${codeHtml()}<div class="sec-t">آخر 14 يوم</div><div class="card">${L.length ? L.map(x => h`<div class="li"><b style="width:86px">${N.WD[N.wd(x.d)]} ${+x.d.slice(8)}</b><div class="grow small">${N.ft(x.i)} ← ${x.o ? N.ft(x.o) : x.d === N.today() ? 'لسه موجود' : 'ما سجّلش انصراف'}</div><span class="small mut">${x.ms ? R.span(x.ms) : ''}</span></div>`) : h`<div class="card-b mut small">مفيش حضور متسجل لسه</div>`}</div>
    <button class="btn ghost block" data-out style="margin:16px 0 30px">${ic('out', 's')} خروج</button>`);
  v.onclick = e => { if (e.target.closest('[data-out]')) signOut(); };
  paintCode(v);
};
const signOut = () => {
  if (APP) { if (!confirm('تسجيل الخروج؟ تقدر تدخل تاني برقمك والباسورد.')) return; N.cloud.memberSignOut().catch(() => { }).then(() => location.replace('member.html')); return; }
  const u = N.me; N.tx(s => N.audit.add(s, 'logout', 'user', u.id, R.uname(u.id))); sessionStorage.removeItem(SK); N.me = null; login(null);
};

/* ---------- shell ---------- */
const app = () => {
  const cr = isCrew(N.me);
  N.set(root, h`<div class="mp"><header class="mp-top"><img class="mk" src="assets/img/x2-logo.webp" alt="X2 GYM"><div class="grow"><b>${R.uname(N.me.id)}</b><div class="tiny mut">${cr ? R.ROLES[N.me.role].ar : h`${N.me.sp} · ${R.floor(R.myFl()).ar}`}</div></div>${cr ? '' : h`<button class="btn sm code-btn" data-code>${ic('qr', 's')} كودي</button>`}${APP ? '' : h`<button class="btn ghost icon" data-lock aria-label="اقفل">${ic('lock')}</button>`}${N.av(N.me, 's')}</header><main id="cv"></main>
    ${cr ? '' : h`<nav class="mp-tabs">${[['today', 'calendar', 'النهارده'], ['clients', 'users', 'عملائي'], ['programs', 'list', 'البرامج'], ['me', 'user', 'أنا']].map(t => h`<button data-t="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${ic(t[1])}<span>${t[2]}</span></button>`)}</nav>`}</div>`);
  root.onclick = e => {
    const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; N.$$('.mp-tabs button').forEach(x => x.classList.toggle('on', x === b)); draw(); scrollTo({ top: 0 }); return; }
    if (e.target.closest('[data-code]')) return codeModal();
    if (e.target.closest('[data-lock]')) { N.tx(s => N.audit.add(s, 'lock', 'user', N.me.id, R.uname(N.me.id))); login(N.me); }
  };
  if (cr) stayOn(true);
  draw();
};
const draw = () => {
  const v = N.$('#cv'); if (!v) return;
  v.classList.remove('view-enter'); void v.offsetWidth; v.classList.add('view-enter');
  (isCrew(N.me) ? crew : { today, clients, programs, me }[tab])(v);
  N.count(v); N.animRings(v);
};

/* ---------- today ---------- */
const today = v => {
  const dk = N.today(), now = N.now();
  const pts = S().pt.filter(x => x.coach === N.me.id && N.today(x.at) === dk).sort(N.by('at'));
  const cls = R.slotsOn(dk, N.me.b).filter(x => x.sl.coach === N.me.id && !x.cx);
  const items = [...pts.map(x => ({ t: x.at, k: 'pt', x })), ...cls.map(x => ({ t: x.start, k: 'cls', x }))].sort(N.by('t'));
  const late = S().pt.filter(x => x.coach === N.me.id && x.st === 'plan' && N.today(x.at) < dk && R.mem(x.m)).sort(N.by('at'));
  const wk = [...Array(6).keys()].map(i => N.addD(dk, i + 1)).map(d => ({ d, L: [...S().pt.filter(x => x.coach === N.me.id && x.st === 'plan' && N.today(x.at) === d && R.mem(x.m)).map(x => ({ t: x.at, k: 'pt', x })), ...R.slotsOn(d, N.me.b).filter(x => x.sl.coach === N.me.id && !x.cx).map(x => ({ t: x.start, k: 'cls', x }))].sort(N.by('t')) })).filter(x => x.L.length);
  const asks = waitProg();
  const next = items.find(i => (i.k === 'pt' ? i.x.st === 'plan' : true) && i.t + 50 * N.MIN > now);
  const hr = new Date().getHours();
  N.set(v, h`<div class="mp-hi"><div><div class="mut small">${hr < 12 ? 'صباح الخير' : 'مسا الخير'}</div><h1>${R.uname(N.me.id)}</h1></div>${N.flp(R.myFl(), true)}</div>
    <div class="grid g3" style="gap:8px">${[[pts.length, 'برايفت النهارده'], [cls.length, 'كلاسات'], [myClients().length, 'عميل']].map(x => h`<div class="card pad" style="text-align:center"><div class="num xb" style="font-size:26px" data-count="${x[0]}">${x[0]}</div><div class="tiny mut">${x[1]}</div></div>`)}</div>
    ${next ? h`<section class="mp-pass rise" style="margin-top:12px"><div class="tiny" style="opacity:.7;font-family:CG;font-weight:700">UP NEXT</div><div class="row" style="margin-top:6px"><div class="grow"><b style="font-size:22px">${next.k === 'pt' ? R.mem(next.x.m).name : next.x.cls.ar}</b><div class="small" style="opacity:.8">${N.ft(next.t)} · ${next.t > now ? 'بعد ' + N.mins(Math.round((next.t - now) / N.MIN)) : 'دلوقتي'}</div></div>${next.k === 'pt' ? N.av(R.mem(next.x.m), 'm') : h`<span class="small" style="opacity:.8">${next.x.sl.room}</span>`}</div></section>` : ''}
    ${asks.length ? h`<div class="sec-t">PROGRAMS TO WRITE · برامج مطلوبة منك</div><div class="card">${asks.map(r => h`<div class="li">${N.av(R.mem(r.m), 's')}<div class="grow"><div class="t1">${R.mem(r.m).name}</div><div class="t2">${N.ago(r.at2)}</div></div><button class="btn sm pri" data-prog="${r.m}">اعمله برنامج</button></div>`)}</div>` : ''}
    ${late.length ? h`<div class="sec-t">NOT CLOSED · حصص فاتت ولسه ما اتقفلتش</div><div class="card">${late.map(x => ptRow(x, true))}</div>` : ''}
    <div class="sec-t">TODAY · جدولك</div>
    <div class="card">${items.length ? items.map(i => i.k === 'pt' ? ptRow(i.x) : clsRow(i.x)) : N.empty('calendar', 'مفيش حاجة النهارده', 'استريح يا كابتن')}</div>
    ${wk.length ? h`<div class="sec-t">NEXT 6 DAYS · الأيام الجاية</div>${wk.map(w => h`<div class="lbl" style="margin:10px 0 6px">${N.WD[N.wd(w.d)]} <small>${N.fd(N.parse(w.d))}</small></div><div class="card">${w.L.map(i => i.k === 'pt' ? ptRow(i.x) : clsRow(i.x))}</div>`)}` : ''}`);
  v.onclick = async e => {
    const mark = async (id, ok) => {
      const x = S().pt.find(y => y.id === id); if (!x) return; const why = R.ptWhy(x); if (why) { N.toast(why, 'bad'); return draw(); }
      const nm = R.mem(x.m).name.split(' ')[0];
      if (!ok && !await N.confirm({ title: 'No-show', text: nm + ' ما جاش؟ الحصة هتتخصم من الباقة.', ok: 'أيوة، ما جاش' })) return;
      if (!R.ptDone(x, ok)) return draw();
      N.toast(ok ? 'الحصة اتسجلت لـ ' + nm : 'اتسجل إن ' + nm + ' ما جاش', ok ? 'ok' : 'warn'); draw(); if (ok) offerNext(x);
    };
    const d = e.target.closest('[data-done]'); if (d) return mark(d.dataset.done, true);
    const n = e.target.closest('[data-nos]'); if (n) return mark(n.dataset.nos, false);
    const un = e.target.closest('[data-undo]'); if (un) { N.toast(R.ptUndo(un.dataset.undo) ? 'رجعت زي ما كانت' : 'مش هينفع ترجع دلوقتي. كلّم المدير', 'warn'); draw(); return; }
    const mv = e.target.closest('[data-mv]'); if (mv) return moveSess(mv.dataset.mv);
    const pg = e.target.closest('[data-prog]'); if (pg) return pickProgram(R.mem(pg.dataset.prog), () => draw());
    const o = e.target.closest('[data-client]'); if (o) clientSheet(R.mem(o.dataset.client));
  };
};
const ptRow = (x, day) => {
  const m = R.mem(x.m), pk = R.ix().sub.get(x.sub); if (!m) return ''; const soon = x.at - 20 * N.MIN < N.now();
  return h`<div class="li">${N.av(m, 's')}<div class="grow" style="min-width:0"><div class="t1 ell click" data-client="${m.id}">${m.name}</div><div class="t2">${day ? N.fdt(x.at) : N.ft(x.at)} · برايفت${pk ? ' · فاضل ' + leftOf(pk) : ''}${m.med ? ' · ' + m.med : ''}</div></div>
    ${x.st === 'plan' ? (soon ? h`<button class="btn sm ok" data-done="${x.id}">اتعملت</button><button class="btn sm" data-nos="${x.id}">ماجاش</button>` : h`<button class="btn sm" data-mv="${x.id}">غيّر الميعاد</button>`) : h`${N.pill(x.st === 'done' ? 'ok' : 'bad', x.st === 'done' ? 'اتعملت' : x.st === 'no' ? 'ماجاش' : 'اتلغت')}${R.ptCanUndo(x) ? h`<button class="btn sm ghost" data-undo="${x.id}">رجّع</button>` : ''}`}</div>`;
};
const moveSess = async id => {
  const x = S().pt.find(y => y.id === id), pk = x && R.ix().sub.get(x.sub); if (!pk) return;
  const d = new Date(x.at), v = await N.ask({ title: 'Move session', text: 'اتفق مع العضو الأول، وبعدين اكتب الميعاد الجديد.', label: 'الميعاد', type: 'datetime-local', value: N.dk(x.at) + 'T' + N.p2(d.getHours()) + ':' + N.p2(d.getMinutes()), ok: 'غيّر' });
  if (!v) return; const t = new Date(v).getTime(), why = R.ptBookWhy(pk, t, x.id); if (why) return N.toast(why, 'bad');
  R.ptMove(x.id, t); N.toast('الميعاد بقى ' + N.fdt(t), 'ok'); draw();
};
const clsRow = x => h`<div class="li"><span class="av s sq" style="background:${x.cls.color}">${ic('zap', 's')}</span><div class="grow"><div class="t1">${x.cls.ar} · ${N.fmin(x.sl.tm)}</div><div class="t2">${x.sl.room} · ${x.sl.dur} دقيقة</div></div></div>`;
const offerNext = async x => {
  const pk = R.ix().sub.get(x.sub); if (!pk || leftOf(pk) - S().pt.filter(y => y.sub === pk.id && y.st === 'plan').length <= 0) return;
  const def = new Date(x.at + 2 * N.DAY); const v0 = N.dk(def.getTime()) + 'T' + N.p2(def.getHours()) + ':' + N.p2(def.getMinutes());
  const v = await N.ask({ title: 'Next session', text: 'فاضل ' + N.sess(pk.n - pk.u) + '. تحجز الجاية دلوقتي؟', label: 'الميعاد', type: 'datetime-local', value: v0, ok: 'احجز', required: false });
  if (!v) return; const t = new Date(v).getTime(), why = R.ptBookWhy(pk, t); if (why) return N.toast(why, 'bad');
  R.ptBook(pk, t); N.toast('اتحجزت ' + N.fdt(t), 'ok'); draw();
};

/* ---------- clients ---------- */
const clients = v => {
  let q = '';
  const paint = () => {
    const list = myClients().filter(x => !q || x.m.name.includes(q) || String(x.m.no).includes(q));
    N.set(v.querySelector('#cl'), list.length ? list.map(({ m, pack }) => { const left = leftOf(pack); const li = R.lastIn(m); return h`<button class="card li click" style="width:100%;text-align:start;margin-bottom:8px;border-radius:16px" data-client="${m.id}">${N.av(m, 'm')}<div class="grow" style="min-width:0"><div class="t1">${m.name}</div><div class="t2">${m.goal || ''} · ${li ? 'آخر مرة ' + N.ago(li.t) : 'مجاش لسه'}</div><div class="bar ${left <= 2 ? 'warn' : 'ac'}" style="margin-top:6px;height:6px"><i style="width:${Math.min(100, pack.u / pack.n * 100)}%"></i></div></div><div style="text-align:center"><b class="num" style="font-size:20px">${left}</b><div class="tiny mut">فاضل</div></div></button>`; }) : N.empty('users', 'مفيش عملاء', 'لما حد يشترك برايفت معاك هيظهر هنا'));
  };
  N.set(v, h`<h2 class="mp-h">Clients <small>عملائي</small></h2><div class="inp-ic" style="margin-bottom:12px">${ic('search', 's')}<input class="inp" placeholder="دوّر باسم أو رقم" data-live="1"></div><div id="cl"></div>`);
  v.querySelector('input').oninput = e => { q = e.target.value.trim(); paint(); };
  v.onclick = e => { const c = e.target.closest('[data-client]'); if (c) clientSheet(R.mem(c.dataset.client)); };
  paint();
};
const clientSheet = m => {
  if (!m) return;
  if (R.private(m)) return N.toast('ملف العضوة ده لكابتنات السيدات بس', 'warn');
  const pack = myPacks(true).filter(p => p.m === m.id).sort(N.by('s')).pop();
  if (!pack) return N.toast('العضو ده مش من عملائك', 'warn');
  let t = 'prog';
  const sh = N.sheet({ title: m.name, ar: (m.goal || '') + (m.dob ? ' · ' + N.age(m.dob) + ' سنة' : '') + ' · #' + m.no, wide: true });
  const paint = () => {
    const prog = S().progs.filter(x => x.m === m.id).pop();
    const ms = S().meas.filter(x => x.m === m.id).sort(N.by('at'));
    const logs = (S().wlogs || []).filter(x => x.m === m.id).sort(N.by('at', -1));
    const d30 = R.visitsSince(m, N.bdStart() - 30 * N.DAY);
    sh.set(h`<div class="row">${N.av(m, 'l')}<div class="grow"><div class="row w" style="gap:6px">${N.stp(R.status(m))}<span class="tag">${R.plan(pack.p).ar} · ${pack.u}/${pack.n}</span></div><div class="small mut2" style="margin-top:6px">${d30} زيارة في 30 يوم · ${N.mph(m.ph)}</div></div><a class="btn sm" href="${N.wa(m.ph, 'أهلاً يا ' + m.name.split(' ')[0] + '، معاك ' + R.uname(N.me.id) + ' من ' + S().gym.name + '. ')}" target="_blank" rel="noopener">${ic('wa', 's')}</a></div>
      ${m.med ? h`<div class="banner warn" style="margin:12px 0 0">${ic('heart')}<span><b>ملاحظة طبية:</b> ${m.med}</span></div>` : ''}
      <div class="seg" data-tab style="margin-top:14px"><span class="pill"></span>${[['prog', 'البرنامج'], ['body', 'القياسات'], ['log', 'التمارين اللي اتسجلت'], ['notes', 'ملاحظات']].map(x => h`<button data-v="${x[0]}" class="${t === x[0] ? 'on' : ''}">${x[1]}</button>`)}</div>
      <div style="margin-top:14px">${t === 'prog' ? (prog ? h`<div class="row"><b class="grow">${prog.name}</b><button class="btn sm" data-chg>${ic('edit', 's')} غيّر</button></div>${prog.days.map(d => h`<div class="card pad" style="margin-top:10px"><div class="lbl" style="margin-bottom:6px">${d.n}</div>${d.ex.map(x => h`<div class="row small" style="padding:5px 0;border-bottom:1px dashed var(--line)"><span class="grow">${x[0]}</span><span class="num mut2">${x[1]} × ${x[2]}</span></div>`)}</div>`)}` : h`<div class="empty">${ic('list')}<b>مفيش برنامج لسه</b><button class="btn pri" data-chg>اعمله برنامج</button></div>`)
        : t === 'body' ? h`<div class="row"><b class="grow">${ms.length ? 'آخر وزن ' + ms[ms.length - 1].w + ' كجم' : 'مفيش قياسات'}</b><button class="btn sm pri" data-meas>${ic('plus', 's')} قياس</button></div>${ms.length > 1 ? N.chart.line(ms.map(x => ({ l: N.fd(x.at).split(' ').slice(0, 2).join(' '), y: x.w })), { h: 160, labels: 4 }) : ''}${ms.slice().reverse().slice(0, 6).map(x => h`<div class="li" style="padding:8px 0"><span class="grow small">${N.fd(x.at)}</span><span class="num small">${x.w} كجم${x.fat ? ' · ' + x.fat + '%' : ''}${x.waist ? ' · وسط ' + x.waist : ''}</span></div>`)}`
        : t === 'log' ? (logs.length ? logs.slice(0, 8).map(l => h`<div class="card pad" style="margin-bottom:8px"><div class="row"><b class="grow">${(prog && prog.days[l.day] || { n: 'تمرين' }).n}</b><span class="tiny mut">${N.fdt(l.at)} · ${l.by === 'coach' ? 'مع الكابتن' : 'سجّله لوحده'}</span></div>${l.ex.map(e => h`<div class="row small" style="padding:4px 0"><span class="grow">${e.n}</span><span class="num mut2">${e.sets.filter(s => s.ok).map(s => (s.w ? s.w + '×' : '') + s.r).join('  ')}</span></div>`)}</div>`) : N.empty('list', 'لسه مسجلش تمارين', 'العضو بيسجل من أبلكيشن X2 وبيظهر هنا'))
        : h`<div class="tl">${(m.notes || []).filter(n => R.user(n.u) && R.user(n.u).role === 'coach').slice().reverse().map(n => h`<div class="ti"><b>${n.t}</b><div class="small mut">${R.uname(n.u)} · ${N.fdt(n.at)}</div></div>`)}</div><div class="row" style="margin-top:8px"><input class="inp" data-note placeholder="ملاحظة عن التمرين أو الأكل"><button class="btn" data-addn>ضيف</button></div>`}</div>`,
      h`<button class="btn" data-book>${ic('calendar', 's')} احجز حصة</button><span class="sp"></span><button class="btn pri" data-x2>تمام</button>`);
    N.seg(sh.body.querySelector('[data-tab]'), x => { t = x; paint(); });
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-book]').onclick = async () => { const v = await N.ask({ title: 'Book session', label: 'الميعاد', type: 'datetime-local', value: N.dk(N.now() + N.DAY) + 'T19:00' }); if (!v) return; const tt = new Date(v).getTime(); const cur = R.ix().sub.get(pack.id) || pack, why = R.ptBookWhy(cur, tt); if (why) return N.toast(why, 'bad'); R.ptBook(cur, tt); N.toast('اتحجزت ' + N.fdt(tt), 'ok'); };
  };
  sh.body.onclick = async e => {
    if (e.target.closest('[data-chg]')) return pickProgram(m, () => paint());
    if (e.target.closest('[data-meas]')) return meas(m, paint);
    if (e.target.closest('[data-addn]')) { const i = sh.body.querySelector('[data-note]'); const v = i.value.trim(); if (!v) return; R.note(m, v); paint(); }
  };
  paint();
};
const meas = (m, done) => {
  const md = N.modal({ body: h`<h3>Measurement</h3><div class="mut small">${m.name}</div><form class="fgrid" style="margin-top:12px"><div class="field"><label>الوزن كجم</label><input class="inp num" name="w" inputmode="decimal"></div><div class="field"><label>الدهون %</label><input class="inp num" name="fat" inputmode="decimal"></div><div class="field"><label>العضلات كجم</label><input class="inp num" name="mus" inputmode="decimal"></div><div class="field"><label>الوسط سم</label><input class="inp num" name="waist" inputmode="decimal"></div></form><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-n>إلغاء</button><button class="btn pri" data-y>حفظ</button></div>` });
  md.body.querySelector('[data-n]').onclick = () => md.close();
  md.body.querySelector('[data-y]').onclick = () => { const f = md.body.querySelector('form'); const w = +f.w.value; if (!w || w < 25 || w > 300) return N.toast('الوزن مش منطقي', 'bad'); N.tx(s => { s.meas.push({ id: N.uid('q'), m: m.id, at: N.now(), w, fat: +f.fat.value || null, mus: +f.mus.value || null, waist: +f.waist.value || null, by: N.me.id }); N.audit.add(s, 'meas.add', 'member', m.id, m.name + ' · ' + w + ' كجم'); }); md.close(); N.toast('القياس اتسجل', 'ok'); done(); };
};

/* ---------- programs ---------- */
const assign = (m, tpl) => N.tx(s => { s.progs.push({ id: N.uid('g'), m: m.id, coach: N.me.id, at: N.now(), name: tpl.name, days: JSON.parse(JSON.stringify(tpl.days)) }); N.audit.add(s, 'program.assign', 'member', m.id, m.name + ' · ' + tpl.name); });
const pickProgram = (m, done) => {
  const md = N.modal({ body: h`<h3>Program</h3><div class="mut small">اختار برنامج جاهز لـ ${m.name} أو اعمل واحد جديد</div><div class="list" style="margin-top:10px">${S().ptpl.map(t => h`<button class="li click" style="width:100%;text-align:start" data-tp="${t.id}"><div class="grow"><div class="t1">${t.name}</div><div class="t2">${t.days.map(d => d.n).join(' · ')}</div></div>${ic('chev', 's')}</button>`)}</div><div class="row" style="margin-top:12px"><button class="btn ghost" data-n>إلغاء</button><span class="sp"></span><button class="btn pri" data-new>${ic('plus', 's')} برنامج جديد</button></div>` });
  md.body.onclick = e => {
    const t = e.target.closest('[data-tp]'); if (t) { assign(m, S().ptpl.find(x => x.id === t.dataset.tp)); md.close(); N.toast('البرنامج اتبعت للعضو وهيظهر عنده في الأبلكيشن', 'ok'); done(); }
    if (e.target.closest('[data-n]')) md.close();
    if (e.target.closest('[data-new]')) { md.close(); builder(null, m, done); }
  };
};
const builder = (tpl, m, done) => {
  const p = tpl ? JSON.parse(JSON.stringify(tpl)) : { id: N.uid('tp'), name: '', by: N.me.id, days: [{ n: 'يوم 1', ex: [] }] };
  let di = 0, grp = S().exlib[0].g;
  const groups = [...new Set(S().exlib.map(x => x.g))];
  const sh = N.sheet({ title: tpl ? 'Edit program' : 'New program', ar: m ? 'لـ ' + m.name : 'برنامج جاهز تستخدمه مع أي عميل', wide: true, icon: 'list' });
  const paint = () => {
    const d = p.days[di];
    sh.set(h`<div class="field"><label>اسم البرنامج</label><input class="inp" data-name value="${p.name}" placeholder="مثلاً: تضخيم 4 أيام" data-live="1"></div>
      <div class="chips" style="margin-top:12px">${p.days.map((x, i) => h`<button class="chip ${i === di ? 'on' : ''}" data-day="${i}">${x.n} <span class="num" style="opacity:.6">${x.ex.length}</span></button>`)}<button class="chip" data-addday>${ic('plus', 's')} يوم</button></div>
      <div class="field" style="margin-top:12px"><label>اسم اليوم</label><input class="inp" data-dn value="${d.n}" data-live="1"></div>
      <div class="card" style="margin-top:12px">${d.ex.length ? d.ex.map((x, i) => h`<div class="li"><span class="grow t1">${x[0]}</span><input class="inp num" data-sets="${i}" value="${x[1]}" style="width:56px;min-height:34px" inputmode="numeric"><span class="mut">×</span><input class="inp num" data-reps="${i}" value="${x[2]}" style="width:72px;min-height:34px"><button class="btn ghost sm icon" data-del="${i}">${ic('x', 's')}</button></div>`) : h`<div class="card-b mut small">اختار تمارين من تحت</div>`}</div>
      <div class="lbl" style="margin:14px 0 8px">Exercises <small>اضغط تضيف</small></div><div class="chips scroll">${groups.map(g => h`<button class="chip ${g === grp ? 'on' : ''}" data-grp="${g}">${g}</button>`)}</div>
      <div class="chips" style="margin-top:10px">${S().exlib.filter(x => x.g === grp).map(x => h`<button class="chip" data-ex="${x.n}">${ic('plus', 's')}${x.n}</button>`)}</div>`,
      h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn" data-tpl>احفظه كبرنامج جاهز</button>${m ? h`<button class="btn pri" data-give>ابعته لـ ${m.name.split(' ')[0]}</button>` : ''}`);
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    const save = (asTpl) => {
      p.name = sh.body.querySelector('[data-name]').value.trim();
      if (!p.name) return N.toast('اكتب اسم البرنامج', 'bad');
      if (p.days.some(x => !x.ex.length)) return N.toast('فيه يوم مفيهوش تمارين', 'bad');
      if (asTpl) N.tx(s => { const i = s.ptpl.findIndex(x => x.id === p.id); if (i >= 0) s.ptpl[i] = p; else s.ptpl.push(p); N.audit.add(s, 'program.template', 'program', p.id, p.name); });
      if (m) assign(m, p);
      sh.close(); N.toast(m ? 'البرنامج وصل للعضو' : 'اتحفظ في البرامج الجاهزة', 'ok'); done && done();
    };
    sh.foot.querySelector('[data-tpl]').onclick = () => save(true);
    const g2 = sh.foot.querySelector('[data-give]'); if (g2) g2.onclick = () => save(false);
  };
  sh.body.onclick = e => {
    const t = e.target;
    const dd = t.closest('[data-day]'); if (dd) { di = +dd.dataset.day; paint(); return; }
    if (t.closest('[data-addday]')) { p.days.push({ n: 'يوم ' + (p.days.length + 1), ex: [] }); di = p.days.length - 1; paint(); return; }
    const g = t.closest('[data-grp]'); if (g) { grp = g.dataset.grp; paint(); return; }
    const x = t.closest('[data-ex]'); if (x) { const cardio = grp === 'كارديو'; p.days[di].ex.push([x.dataset.ex, cardio ? 1 : 3, cardio ? '15 د' : '12']); paint(); return; }
    const dl = t.closest('[data-del]'); if (dl) { p.days[di].ex.splice(+dl.dataset.del, 1); paint(); }
  };
  sh.body.oninput = e => {
    const t = e.target;
    if (t.dataset.name != null) p.name = t.value;
    if (t.dataset.dn != null) p.days[di].n = t.value;
    if (t.dataset.sets != null) p.days[di].ex[+t.dataset.sets][1] = +t.value || 1;
    if (t.dataset.reps != null) p.days[di].ex[+t.dataset.reps][2] = t.value;
  };
  paint();
};
const programs = v => {
  N.set(v, h`<h2 class="mp-h">Programs <small>البرامج</small></h2><button class="btn pri block" data-new style="margin-bottom:12px">${ic('plus', 's')} برنامج جديد</button>
    ${S().ptpl.map(t => h`<div class="card pad" style="margin-bottom:10px"><div class="row"><div class="grow"><b>${t.name}</b><div class="tiny mut">${R.uname(t.by)} · ${N.days(t.days.length).replace('يوم', 'يوم تمرين')}</div></div><button class="btn sm" data-edit="${t.id}">${ic('edit', 's')}</button><button class="btn sm" data-give="${t.id}">ابعته</button></div><div class="chips" style="margin-top:10px">${t.days.map(d => h`<span class="tag">${d.n} · ${d.ex.length}</span>`)}</div></div>`)}`);
  v.onclick = async e => {
    if (e.target.closest('[data-new]')) return builder(null, null, () => draw());
    const ed = e.target.closest('[data-edit]'); if (ed) return builder(S().ptpl.find(x => x.id === ed.dataset.edit), null, () => draw());
    const gv = e.target.closest('[data-give]'); if (gv) {
      const cl = myClients(); myProgs().forEach(r => { if (!cl.some(x => x.m.id === r.m)) cl.push({ m: R.mem(r.m) }); }); if (!cl.length) return N.toast('مفيش عملاء', 'warn');
      const md = N.modal({ body: h`<h3>Send to</h3><div class="list" style="margin-top:10px">${cl.map(({ m }) => h`<button class="li click" style="width:100%" data-m="${m.id}">${N.av(m, 's')}<span class="grow t1" style="text-align:start">${m.name}</span></button>`)}</div>` });
      md.body.onclick = ev => { const b = ev.target.closest('[data-m]'); if (!b) return; assign(R.mem(b.dataset.m), S().ptpl.find(x => x.id === gv.dataset.give)); md.close(); N.toast('البرنامج وصل', 'ok'); };
    }
  };
};

/* ---------- me ---------- */
const me = v => {
  const u = N.me, mo = N.parse(N.today().slice(0, 8) + '01');
  const done = S().pt.filter(x => x.coach === u.id && x.st === 'done' && x.at >= mo), nos = S().pt.filter(x => x.coach === u.id && x.st === 'no' && x.at >= mo);
  const mine = S().pays.filter(p => p.cu === u.id && p.at >= mo && p.at < N.parse(N.addD(N.dk(mo), 32).slice(0, 8) + '01')), earn = Math.round(N.sum(mine, p => p.cs || 0));
  const week = [...Array(7).keys()].map(i => N.addD(N.today(), i)).map(d => ({ d, cls: R.slotsOn(d, u.b).filter(x => x.sl.coach === u.id && !x.cx) }));
  const att = S().att.find(a => a.u === u.id && !a.o && N.today(a.i) === N.today());
  const pts = (S().pts || []).filter(x => x.u === u.id && !x.x && x.at >= mo).sort(N.by('at', -1)), ptN = N.sum(pts, x => x.q || 1);
  N.set(v, h`<h2 class="mp-h">Me <small>${N.MON[new Date().getMonth()]}</small></h2>
    <section class="mp-pass"><div class="tiny" style="opacity:.7;font-family:CG;font-weight:700">THIS MONTH</div><div class="row" style="margin-top:8px"><div class="grow"><div class="num" style="font:800 34px CG" data-count="${earn}">${N.fmt(earn)}</div><div class="small" style="opacity:.8">ج.م نصيبك من البرايفت (النص)</div><div class="tiny" style="opacity:.7;margin-top:4px">بتستلمه من الاستقبال</div></div><div style="text-align:center"><div class="num" style="font:800 26px CG">${done.length}</div><div class="tiny" style="opacity:.7">حصة</div></div></div></section>
    <div class="grid g3" style="gap:8px;margin-top:12px">${[[nos.length, 'غياب برايفت'], [N.sum(week, w => w.cls.length), 'كلاس في الأسبوع'], [myClients().length, 'عميل']].map(x => h`<div class="card pad" style="text-align:center"><div class="num xb" style="font-size:22px">${x[0]}</div><div class="tiny mut">${x[1]}</div></div>`)}</div>
    <div class="card pad" style="margin-top:12px"><div class="row"><div class="grow"><b>${att ? 'موجود من ' + N.ft(att.i) : 'مش مسجّل حضور'}</b><div class="tiny mut">حضور وانصراف الكباتن</div></div><button class="btn" data-code>${ic('qr', 's')} الكود</button><button class="btn ${att ? '' : 'pri'}" data-clock>${att ? 'انصراف' : 'حضور'}</button></div></div>
    ${pts.length ? h`<div class="sec-t">SAUNA & JACUZZI · نقطك الشهر ده</div><div class="card" data-pts><div class="li"><div class="grow small">نقطة على كل ساونا أو جاكوزي لعميل جه من عندك. حسابها مع المرتب.</div><b class="num" style="font-size:22px">${N.fmt(ptN)}</b></div>${pts.slice(0, 10).map(x => h`<div class="li"><div class="grow t1">${x.d}${x.q > 1 ? ' × ' + x.q : ''}</div><span class="small mut">${N.fdt(x.at)}</span></div>`)}</div>` : ''}
    <div class="sec-t">THIS WEEK · كلاساتك</div><div class="card">${week.filter(w => w.cls.length).map(w => h`<div class="li"><b style="width:70px">${N.WD[N.wd(w.d)]}</b><div class="grow small">${w.cls.map(x => x.cls.ar + ' ' + N.fmin(x.sl.tm)).join(' · ')}</div></div>`)}${!week.some(w => w.cls.length) ? h`<div class="card-b mut small">مفيش كلاسات الأسبوع ده</div>` : ''}</div>
    <button class="btn ghost block" data-out style="margin:16px 0 30px">${ic('out', 's')} خروج</button>`);
  v.onclick = e => {
    if (e.target.closest('[data-clock]')) { N.tx(s => { const a = s.att.find(x => x.u === u.id && !x.o && N.today(x.i) === N.today()); if (a) { a.o = N.now(); N.audit.add(s, 'clock.out', 'user', u.id, R.uname(u.id)); } else { s.att.push({ id: N.uid('a'), u: u.id, i: N.now(), o: null, b: u.b }); N.audit.add(s, 'clock.in', 'user', u.id, R.uname(u.id)); } }); draw(); }
    if (e.target.closest('[data-out]')) signOut();
  };
};

/* ---------- boot ---------- */
const bootApp = async () => {
  N.set(root, h`<div class="mp-login"><div class="mp-card" style="margin-top:34vh;text-align:center"><img class="mk" src="assets/img/x2-logo.webp" alt="X2 GYM" style="height:30px"><p class="mut" style="margin-top:14px">بيحمّل…</p></div></div>`);
  let who;
  try { who = await N.cloud.bootCoach(); }
  catch (e) { console.error(e); N.set(root, h`<div class="mp-login"><div class="mp-card" style="margin-top:30vh;text-align:center"><b>Can't reach the gym</b><p class="mut">مش قادرين نوصل للجيم. اتأكد من النت وجرّب تاني.</p><a class="btn pri" href="coach.html?app=1">جرّب تاني</a></div></div>`); return; }
  const u = who && ['coach', 'crew'].includes(who.kind) && R.user(who.cid);
  if (!u || !u.on) { location.replace('member.html'); return; }
  N.me = u; N.branchId = u.b || 'b1'; N.locked = false; app();
  ST.on('change', e => { if (!e || !e.remote || !N.me) return; const u2 = R.user(N.me.id); if (!u2 || !u2.on) { location.replace('member.html'); return; } N.me = u2; if (!N.overlayOpen()) draw(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (N.cloud.syncNow) N.cloud.syncNow(); if (N.me && isCrew(N.me)) { wake = null; stayOn(true); } });   // the phone drops the lock whenever the app is left
};
(async () => {
  if (APP) return bootApp();
  const ok = N.cloud && N.cloud.on ? await N.cloud.boot() : await ST.init();
  if (!ok) { N.set(root, h`<div class="mp-login"><div class="mp-card" style="margin-top:30vh;text-align:center"><b>افتح السيستم الأول</b><p class="mut">تطبيق الكباتن التجريبي بيقرا بيانات الجيم من نفس الجهاز.</p><a class="btn pri" href="app.html">افتح السيستم</a></div></div>`); return; }
  let s = null; try { s = JSON.parse(sessionStorage.getItem(SK) || 'null'); } catch (e) { }
  const u = s && R.user(s.u);
  if (u && u.on && u.role !== 'owner' && !N.wasLocked() && Date.now() - s.t < S().settings.rules.lockMin * 60000) { N.me = u; N.branchId = u.b || 'b1'; N.locked = false; app(); } else login(u);
  ST.on('change', e => { if (e && e.remote && N.me && !N.locked && !N.overlayOpen()) draw(); });
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (N.me && !N.locked) saveSess(); }, { passive: true }));
})();
})();
