/* X2 ops — classes, PT, coach day, leads, app requests, messages, lockers, equipment */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const memberPicker = (host, onPick, filter = () => true) => {
  N.set(host, h`<div class="inp-ic">${ic('search', 's')}<input class="inp" placeholder="اسم أو موبايل أو رقم العضوية" autocomplete="off" data-live="1"></div><div class="card" data-r style="margin-top:8px" hidden></div>`);
  const i = host.querySelector('input'), r = host.querySelector('[data-r]');
  i.oninput = () => { const l = R.search(i.value, 6).filter(filter); r.hidden = !l.length; N.set(r, l.map(m => h`<div class="li click" data-id="${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">#${m.no} · ${R.status(m).ar}</div></div>${ic('plus', 's')}</div>`)); };
  r.onclick = e => { const x = e.target.closest('[data-id]'); if (x) { onPick(R.mem(x.dataset.id)); i.value = ''; r.hidden = true; } };
};

/* ---------- classes ---------- */
const slotSheet = (inst) => {
  const sh = N.sheet({ title: inst.cls.en, ar: inst.cls.ar + ' · ' + N.WD[N.wd(inst.d)] + ' ' + N.fd(inst.d) + ' · ' + N.fmin(inst.sl.tm), wide: true });
  const draw = () => {
    inst = R.slotsOn(inst.d, inst.sl.b).find(x => x.sl.id === inst.sl.id) || inst;
    const past = inst.start < N.now(), started = inst.start - 15 * N.MIN < N.now();
    const list = inst.all.filter(b => b.st !== 'cxl').sort((a, b) => ({ in: 0, came: 0, no: 1, wait: 2, late: 3 }[a.st] - { in: 0, came: 0, no: 1, wait: 2, late: 3 }[b.st]) || a.at - b.at);
    sh.set(h`<div class="row top" style="gap:16px"><div style="width:120px;height:120px;border-radius:18px;overflow:hidden;flex:none"><img src="assets/img/${inst.cls.img}" alt="" style="width:100%;height:100%;object-fit:cover"></div>
      <div class="grow col" style="gap:6px"><div class="row w" style="gap:6px">${N.pill('', N.fmin(inst.sl.tm) + ' · ' + inst.sl.dur + ' دقيقة')}${N.pill('', inst.sl.room)}${inst.sl.g !== 'any' ? N.pill('vio', inst.sl.g === 'f' ? 'سيدات' : 'رجالة') : ''}${inst.cx ? N.pill('bad', 'اتلغى: ' + inst.cx.why) : ''}</div><div class="row">${N.av(R.user(inst.sl.coach), 's')}<b>${R.uname(inst.sl.coach)}</b></div>
        <div><div class="row small" style="justify-content:space-between"><span>${inst.in.length} من ${inst.sl.cap}</span><span class="mut">${inst.wait.length ? inst.wait.length + ' في الانتظار' : ''}</span></div><div class="bar ${inst.in.length >= inst.sl.cap ? 'bad' : 'ac'}" style="margin-top:4px"><i style="width:${Math.min(100, inst.in.length / inst.sl.cap * 100)}%"></i></div></div></div></div>
      ${!past && !inst.cx && R.can('bookings') ? h`<div class="lbl" style="margin:18px 0 8px">Add booking <small>احجز لعضو</small></div><div data-pick></div>` : ''}
      <div class="card" style="margin-top:16px"><div class="list">${list.map(b => { const m = R.mem(b.m); return h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${b.by === 'app' ? 'من الأبلكيشن' : R.uname(b.by)} · ${N.ago(b.at)}${b.prom ? ' · طلع من الانتظار' : ''}</div></div>
        ${b.st === 'wait' ? N.pill('warn', 'انتظار ' + (inst.wait.indexOf(b) + 1)) : b.st === 'came' ? N.pill('ok', 'حضر') : b.st === 'no' ? N.pill('bad', 'ماجاش') : b.st === 'late' ? N.pill('bad', 'لغى متأخر') : ''}
        ${b.st === 'in' && started && !inst.cx ? h`<button class="btn sm ok" data-came="${b.id}">حضر</button><button class="btn sm" data-no="${b.id}">ماجاش</button>` : ''}
        ${['in', 'wait'].includes(b.st) && !past ? h`<button class="btn ghost sm icon" data-cx="${b.id}" title="الغِ الحجز">${ic('x', 's')}</button>` : ''}</div>`; })}${!list.length ? N.empty('users', 'محدش حاجز لسه') : ''}</div></div>`,
      h`${R.can('classes') && !past && !inst.cx ? h`<button class="btn line-bad" data-cancel>${ic('ban', 's')} الغِ الكلاس</button>` : ''}<span class="sp"></span><button class="btn" data-close2>تمام</button>`);
    const pk = sh.body.querySelector('[data-pick]');
    if (pk) memberPicker(pk, m => { const err = R.canBook(m, inst); if (err) return N.toast(err, 'warn'); const b = R.book(m, inst); N.toast(b.st === 'wait' ? m.name + ' في الانتظار' : m.name + ' اتحجز', b.st === 'wait' ? 'warn' : 'ok'); draw(); });
    sh.foot.querySelector('[data-close2]').onclick = () => sh.close();
    const cb = sh.foot.querySelector('[data-cancel]');
    if (cb) cb.onclick = async () => {
      const why = await N.ask({ title: 'Cancel class', text: inst.in.length + ' حاجزين هيتلغى حجزهم وهيترجعلهم', label: 'السبب', options: ['الكابتن تعبان', 'صيانة في الاستوديو', 'عدد قليل'] }); if (!why) return;
      const ap = await N.approve('classes', 'إلغاء ' + inst.cls.ar + ' ' + N.fd(inst.d)); if (!ap) return;
      const who = inst.all.filter(b => ['in', 'wait'].includes(b.st)).map(b => R.mem(b.m));
      R.cancelClass(inst, why);
      N.toast('الكلاس اتلغى. فيه ' + who.length + ' رسالة جاهزة', 'warn', { l: 'أول رسالة', fn: () => who[0] && N.sendWa(who[0], R.fill(S().tpls.find(t => t.k === 'classcxl').t, who[0], { class: inst.cls.ar }), 'classcxl') });
      draw();
    };
    sh.body.onclick = e => {
      const c = e.target.closest('[data-came]'); if (c) { R.mark({ id: c.dataset.came }, true); draw(); }
      const n = e.target.closest('[data-no]'); if (n) { R.mark({ id: n.dataset.no }, false); draw(); }
      const x = e.target.closest('[data-cx]'); if (x) { const r = R.cancelBooking({ id: x.dataset.cx }); N.toast(r.late ? 'اتلغى متأخر واتحسب عليه غياب' : 'الحجز اتلغى', r.late ? 'warn' : 'ok'); if (r.promoted) N.toast(R.mem(r.promoted.m).name + ' طلع من الانتظار', 'info'); draw(); }
    };
  };
  draw();
};
N.views.classes = {
  title: 'Classes', perm: null,
  render(el, a, q) {
    let off = 0, only = '';
    const satOf = dk => N.addD(dk, -((N.wd(dk) + 1) % 7));
    const draw = () => {
      const start = N.addD(satOf(N.today()), off * 7);
      const days = [...Array(7).keys()].map(i => N.addD(start, i));
      const now = N.now();
      N.set(el.querySelector('#wk'), days.map(dk => { const sl = R.slotsOn(dk).filter(x => !only || x.cls.id === only); return h`<div class="day-c"><div class="day-h ${dk === N.today() ? 'today' : ''}"><b>${N.WD[N.wd(dk)]}</b><span class="small num" style="opacity:.75">${N.fd(dk).split(' ').slice(0, 2).join(' ')}</span></div>
        ${sl.map(x => h`<button class="slot ${x.end < now ? 'past' : ''} ${x.start <= now && now < x.end ? 'now' : ''} ${x.cx ? 'cancel' : ''}" style="--c:${x.cls.color}" data-d="${dk}" data-s="${x.sl.id}"><span class="tm">${N.fmin(x.sl.tm)}</span><b>${x.cls.ar}</b><span class="small mut ell">${R.uname(x.sl.coach)}</span><span class="cap">${ic('users', 's')}<span class="num">${x.in.length}/${x.sl.cap}</span>${x.wait.length ? h`<span class="tag warn">+${x.wait.length}</span>` : ''}${x.sl.g === 'f' ? h`<span class="tag vio">سيدات</span>` : ''}</span></button>`)}${!sl.length ? h`<div class="mut small" style="padding:10px;text-align:center">مفيش</div>` : ''}</div>`; }));
      el.querySelector('#wl').textContent = N.fd(days[0]) + ' ← ' + N.fd(days[6]);
    };
    N.set(el, h`${N.ph('Classes', 'جدول الكلاسات · فرع ' + R.branch(N.branchId).name, h`<button class="btn icon" data-w="-1">${ic('chev', 's flip')}</button><button class="btn" data-w="0">الأسبوع ده</button><button class="btn icon" data-w="1">${ic('chev', 's')}</button>`)}
      <div class="row w" style="margin-bottom:12px"><span class="b" id="wl"></span><span class="sp"></span><div class="chips scroll" id="cf"><button class="chip on" data-c="">الكل</button>${S().classes.map(c => h`<button class="chip" data-c="${c.id}"><span class="dot" style="background:${c.color}"></span>${c.ar}</button>`)}</div></div>
      <div class="week" id="wk"></div>
      <div class="sec-t">CLASS TYPES · أنواع الكلاسات</div><div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${S().classes.map(c => h`<div class="tile" style="cursor:default"><div class="im"><img src="assets/img/${c.img}" alt="" loading="lazy"></div><div class="tb"><div class="row"><span class="dot" style="background:${c.color}"></span><b>${c.ar}</b><span class="sp"></span><span class="tiny mut en">${c.en}</span></div><span class="small mut">${c.dur} دقيقة · ${S().sched.filter(x => x.c === c.id && x.b === N.branchId).length} مرة في الأسبوع</span></div></div>`)}</div>`);
    draw();
    el.onclick = e => {
      const w = e.target.closest('[data-w]'); if (w) { off = +w.dataset.w === 0 ? 0 : off + +w.dataset.w; draw(); return; }
      const c = e.target.closest('[data-c]'); if (c) { only = c.dataset.c; N.$$('[data-c]', el).forEach(x => x.classList.toggle('on', x === c)); draw(); return; }
      const s = e.target.closest('[data-s]'); if (s) { const inst = R.slotsOn(s.dataset.d).find(x => x.sl.id === s.dataset.s); if (inst) slotSheet(inst); }
    };
    if (q.s && q.d) { const inst = R.slotsOn(q.d).find(x => x.sl.id === q.s); if (inst) setTimeout(() => slotSheet(inst), 200); }
  },
  live() { const w = N.$('#wk'); if (w) N.render(); },
};

/* ---------- personal training ---------- */
N.views.pt = {
  title: 'Personal training', perm: null,
  render(el) {
    const b = N.branchId, dk = N.today();
    const coaches = S().users.filter(u => u.role === 'coach' && u.on && u.b === b);
    const packs = S().subs.filter(x => x.k === 'pt' && x.st === 'ok' && x.e >= dk && (R.mem(x.m) || {}).b === b);
    const moStart = N.parse(dk.slice(0, 8) + '01');
    const today = S().pt.filter(x => N.today(x.at) === dk && packs.some(p => p.id === x.sub)).sort(N.by('at'));
    N.set(el, h`${N.ph('Personal training', 'البرايفت والكباتن', R.can('sell') ? h`<button class="btn pri" data-sellpt>${ic('plus', 's')} باقة برايفت</button>` : '')}
      <div class="grid g4">${coaches.map((c, i) => { const mine = packs.filter(p => p.coach === c.id); const done = S().pt.filter(x => x.coach === c.id && x.st === 'done' && x.at >= moStart); const val = N.sum(done, x => { const pk = R.ix().sub.get(x.sub); return pk ? pk.price / pk.n : 0; }) * c.ptPct / 100; return h`<div class="card pad rise" style="--i:${i}"><div class="row">${N.av(c, 'm')}<div class="grow" style="min-width:0"><b>${R.uname(c.id)}</b><div class="tiny mut ell">${c.sp}</div></div></div><div class="row" style="margin-top:14px;justify-content:space-between"><div><div class="num xb" style="font-size:22px">${mine.length}</div><div class="tiny mut">عميل</div></div><div><div class="num xb" style="font-size:22px">${done.length}</div><div class="tiny mut">حصة الشهر</div></div>${R.can('finance') ? h`<div><div class="num xb" style="font-size:22px">${N.fmt(val)}</div><div class="tiny mut">عمولة ${c.ptPct}%</div></div>` : ''}</div></div>`; })}</div>
      <div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h3>Today <small>حصص النهارده</small></h3></div>${today.length ? today.map(x => ptRow(x)) : h`<div class="card-b mut small">مفيش حصص النهارده</div>`}</div>
      <div class="card"><div class="card-h"><h3>Packages <small>الباقات الشغالة</small></h3><span class="sp"></span><span class="tag">${packs.length}</span></div><div class="list" style="max-height:480px;overflow:auto">${packs.sort((x, y) => (x.n - x.u) - (y.n - y.u)).map(p => { const m = R.mem(p.m); const left = p.n - p.u; return h`<div class="li click" data-pk="${p.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.uname(p.coach)} · لحد ${N.fd(p.e)}</div><div class="bar ${left <= 2 ? 'warn' : ''}" style="margin-top:6px;height:6px"><i style="width:${p.u / p.n * 100}%"></i></div></div><b class="num">${left}</b><span class="tiny mut">فاضل</span></div>`; })}</div></div></div>`);
    el.onclick = e => {
      if (e.target.closest('[data-sellpt]')) { N.ask({ title: 'Member', label: 'اسم العضو أو رقمه' }).then(v => { const m = v && R.search(v, 1)[0]; if (m) N.renew(m, 'pt8'); else if (v) N.toast('مش لاقيه', 'bad'); }); return; }
      const d = e.target.closest('[data-done]'); if (d) { R.ptDone({ id: d.dataset.done }, true); N.toast('الحصة اتسجلت', 'ok'); N.render(); return; }
      const n = e.target.closest('[data-nos]'); if (n) { R.ptDone({ id: n.dataset.nos }, false); N.render(); return; }
      const pk = e.target.closest('[data-pk]'); if (pk) return ptPack(R.ix().sub.get(pk.dataset.pk));
    };
  },
};
const ptRow = x => { const m = R.mem(x.m); return h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.uname(x.coach)} · ${N.ft(x.at)}</div></div>${x.st === 'plan' ? h`<button class="btn sm ok" data-done="${x.id}">اتعملت</button><button class="btn sm" data-nos="${x.id}">ماجاش</button>` : N.pill(x.st === 'done' ? 'ok' : 'bad', x.st === 'done' ? 'اتعملت' : 'ماجاش')}</div>`; };
const ptPack = p => {
  const m = R.mem(p.m); const ss = S().pt.filter(x => x.sub === p.id).sort(N.by('at'));
  const sh = N.sheet({ title: R.plan(p.p).en, ar: m.name + ' · ' + R.uname(p.coach), icon: 'award' });
  sh.set(h`<div class="row">${N.ring(p.u / p.n, { size: 96, sw: 9, color: 'var(--ink)', center: h`<b style="font:800 24px CG">${p.n - p.u}</b><div class="tiny mut">فاضل</div>` })}<div class="col" style="gap:4px"><b>${p.u} من ${p.n} حصة</b><span class="small mut">${N.fd(p.s)} ← ${N.fd(p.e)}</span></div></div>
    <div class="card" style="margin-top:14px"><div class="list">${ss.map(x => h`<div class="li"><div class="grow"><div class="t1">${N.fdt(x.at)}</div></div>${x.st === 'plan' ? N.pill('ac', 'جاية') : N.pill(x.st === 'done' ? 'ok' : 'bad', x.st === 'done' ? 'اتعملت' : 'ماجاش')}</div>`)}</div></div>`, h`<span class="sp"></span><button class="btn pri" data-book>${ic('calendar', 's')} احجز حصة</button>`);
  N.animRings(sh.body);
  sh.foot.querySelector('[data-book]').onclick = async () => {
    const v = await N.ask({ title: 'Book session', label: 'اليوم والساعة', type: 'datetime-local', value: N.dk(N.now() + N.DAY) + 'T19:00' }); if (!v) return;
    const t = new Date(v).getTime(); if (!t || t < N.now()) return N.toast('الميعاد لازم يكون جاي', 'bad');
    if (S().pt.some(x => x.coach === p.coach && x.st === 'plan' && Math.abs(x.at - t) < 55 * N.MIN)) return N.toast('الكابتن عنده حصة تانية في الوقت ده', 'bad');
    R.ptBook(p, t); sh.close(); N.toast('اتحجزت ' + N.fdt(t), 'ok'); N.render();
  };
};

/* ---------- coach: my day ---------- */
N.views.coach = {
  title: 'My day', perm: '@coach',
  render(el) {
    const me = N.me, dk = N.today();
    const sess = S().pt.filter(x => x.coach === me.id && N.today(x.at) === dk).sort(N.by('at'));
    const cls = R.slotsOn(dk, me.b).filter(x => x.sl.coach === me.id);
    const packs = S().subs.filter(x => x.k === 'pt' && x.coach === me.id && x.st === 'ok' && x.e >= dk);
    const moStart = N.parse(dk.slice(0, 8) + '01');
    const done = S().pt.filter(x => x.coach === me.id && x.st === 'done' && x.at >= moStart);
    N.set(el, h`${N.ph('My day', 'يومك يا ' + R.uname(me.id))}
      <div class="grid g3">${N.kpi({ l: 'Sessions today · حصص النهارده', v: sess.length, i: 0 })}${N.kpi({ l: 'Clients · عملاءك', v: packs.length, i: 1 })}${N.kpi({ l: 'This month · حصص الشهر', v: done.length, i: 2 })}</div>
      <div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h3>Personal training <small>البرايفت</small></h3></div>${sess.length ? sess.map(ptRow) : h`<div class="card-b mut small">مفيش حصص النهارده</div>`}</div>
        <div class="card"><div class="card-h"><h3>My classes <small>كلاساتك</small></h3></div>${cls.length ? cls.map(x => h`<button class="li click" style="width:100%" data-d="${x.d}" data-s="${x.sl.id}"><span class="av s sq" style="background:${x.cls.color}">${ic('zap', 's')}</span><div class="grow" style="text-align:start"><div class="t1">${x.cls.ar} · ${N.fmin(x.sl.tm)}</div><div class="t2">${x.in.length}/${x.sl.cap} حاجزين</div></div>${ic('chev', 's')}</button>`) : h`<div class="card-b mut small">مفيش كلاسات النهارده</div>`}</div></div>
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Clients <small>عملاءك</small></h3></div><div class="list">${packs.map(p => { const m = R.mem(p.m); return h`<a class="li click" href="#/member/${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${m.goal || ''} · فاضل ${p.n - p.u} من ${p.n}${m.med ? ' · ' + m.med : ''}</div></div>${ic('chev', 's')}</a>`; })}</div></div>`);
    el.onclick = e => {
      const d = e.target.closest('[data-done]'); if (d) { R.ptDone({ id: d.dataset.done }, true); N.render(); return; }
      const n = e.target.closest('[data-nos]'); if (n) { R.ptDone({ id: n.dataset.nos }, false); N.render(); return; }
      const s = e.target.closest('[data-s]'); if (s) { const inst = R.slotsOn(s.dataset.d, me.b).find(x => x.sl.id === s.dataset.s); if (inst) slotSheet(inst); }
    };
  },
};

/* ---------- leads ---------- */
const LST = [['new', 'New', 'جديد'], ['contact', 'Contacted', 'اتكلمنا'], ['trial', 'Trial booked', 'حاجز تجربة'], ['tried', 'Tried', 'جرّب'], ['won', 'Joined', 'اشترك'], ['lost', 'Lost', 'مكملش']];
N.leadNew = (pre = {}) => {
  const sh = N.sheet({ title: 'New inquiry', ar: 'استفسار أو عميل محتمل', icon: 'target' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Name <small>الاسم</small></label><input class="inp" name="n" value="${pre.n || ''}"></div><div class="field"><label>Mobile <small>الموبايل</small></label><input class="inp num" name="ph" inputmode="tel" value="${pre.ph || ''}"></div>
    <div class="field"><label>Source <small>منين</small></label><select class="inp" name="src">${Object.entries(N.SRC).map(([k, v]) => h`<option value="${k}">${v}</option>`)}</select></div><div class="field"><label>Interested in <small>مهتم بـ</small></label><select class="inp" name="int">${S().plans.filter(p => p.on).map(p => h`<option value="${p.id}">${p.ar}</option>`)}</select></div>
    <div class="field"><label>Gender</label><select class="inp" name="g"><option value="m">راجل</option><option value="f">ست</option></select></div><div class="field"><label>Follow up <small>نكلمه إمتى</small></label><input class="inp" type="date" name="nx" value="${N.addD(N.today(), 1)}"></div>
    <div class="field full"><label>Note <small>قال إيه</small></label><input class="inp" name="note" placeholder="مثلاً: سأل على مواعيد السيدات"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = () => {
    const f = sh.body.querySelector('form'); const ph = N.normPhone(f.ph.value);
    if (!f.n.value.trim() || !N.okPhone(ph)) return N.toast('الاسم والموبايل مطلوبين', 'bad');
    const ex = R.dupes(ph)[0]; if (ex) { sh.close(); return N.toast('ده عضو مسجّل: ' + ex.name, 'info', { l: 'افتحه', fn: () => N.go('#/member/' + ex.id) }); }
    if (S().leads.some(l => l.ph === ph && !['won', 'lost'].includes(l.st))) return N.toast('الرقم ده موجود في العملاء المحتملين', 'warn');
    N.tx(s => { const l = { id: N.uid('ld'), n: f.n.value.trim(), ph, g: f.g.value, src: f.src.value, int: f.int.value, st: 'new', at: N.now(), nx: f.nx.value, by: N.me.id, b: N.branchId, notes: f.note.value.trim() ? [{ at: N.now(), u: N.me.id, t: f.note.value.trim() }] : [] }; s.leads.push(l); N.audit.add(s, 'lead.add', 'lead', l.id, l.n); });
    sh.close(); N.toast('اتسجل، وهيظهر في المتابعات يوم ' + N.fd(f.nx.value), 'ok'); N.refresh(true);
  };
};
const leadSheet = l => {
  const sh = N.sheet({ title: l.n, ar: 'عميل محتمل · ' + (N.SRC[l.src] || ''), icon: 'target' });
  const draw = () => {
    l = S().leads.find(x => x.id === l.id);
    sh.set(h`<div class="row w"><span class="num b">${N.fph(l.ph)}</span><span class="sp"></span><a class="btn sm" href="tel:${l.ph}">${ic('call', 's')} اتصل</a><button class="btn sm" data-wa>${ic('wa', 's')} واتساب</button></div>
      <div class="lbl" style="margin:16px 0 8px">Stage <small>المرحلة</small></div><div class="chips">${LST.map(s2 => h`<button class="chip ${l.st === s2[0] ? 'on' : ''}" data-st="${s2[0]}">${s2[2]}</button>`)}</div>
      <div class="fgrid" style="margin-top:14px"><div class="field"><label>Follow up <small>المتابعة الجاية</small></label><input class="inp" type="date" data-nx value="${l.nx || ''}"></div><div class="field"><label>Interested in <small>مهتم بـ</small></label><input class="inp" readonly value="${(R.plan(l.int) || {}).ar || ''}"></div></div>
      <div class="lbl" style="margin:16px 0 8px">Notes <small>الملاحظات</small></div><div class="tl">${(l.notes || []).slice().reverse().map(n => h`<div class="ti"><b>${n.t}</b><div class="small mut">${R.uname(n.u)} · ${N.fdt(n.at)}</div></div>`)}<div class="ti"><span class="small mut">اتسجل ${N.fdt(l.at)} · ${R.uname(l.by)}</span></div></div>
      <div class="row" style="margin-top:8px"><input class="inp" data-note placeholder="ملاحظة جديدة"><button class="btn" data-addn>ضيف</button></div>`,
      h`<button class="btn" data-trial>${ic('ticket', 's')} يوم تجربة</button><span class="sp"></span>${l.mem ? h`<a class="btn" href="#/member/${l.mem}">ملف العضو</a>` : h`<button class="btn pri" data-conv>${ic('userplus', 's')} حوّله لعضو</button>`}`);
    sh.body.onclick = e => { const s2 = e.target.closest('[data-st]'); if (s2) { let why = null; const go = () => { N.tx(s => { const x = s.leads.find(y => y.id === l.id); x.st = s2.dataset.st; if (why) x.why = why; N.audit.add(s, 'lead.stage', 'lead', x.id, x.n + ' → ' + s2.dataset.st + (why ? ' · ' + why : '')); }); draw(); N.refresh(true); }; if (s2.dataset.st === 'lost') N.ask({ title: 'Why', label: 'ليه مكملش', options: ['السعر', 'المكان بعيد', 'المواعيد', 'راح جيم تاني'] }).then(v => { if (v) { why = v; go(); } }); else go(); } if (e.target.closest('[data-addn]')) { const t = sh.body.querySelector('[data-note]').value.trim(); if (!t) return; N.tx(s => { const x = s.leads.find(y => y.id === l.id); x.notes.push({ at: N.now(), u: N.me.id, t }); if (x.st === 'new') x.st = 'contact'; }); draw(); } if (e.target.closest('[data-wa]')) window.open(N.wa(l.ph, 'أهلاً يا ' + l.n.split(' ')[0] + '، معاك ' + N.me.name.split(' ')[0] + ' من ' + S().gym.ar + '. '), '_blank', 'noopener'); };
    sh.body.querySelector('[data-nx]').onchange = e => { N.tx(s => { s.leads.find(y => y.id === l.id).nx = e.target.value; }); N.refresh(true); };
    sh.foot.querySelector('[data-trial]').onclick = async () => { const d = await N.ask({ title: 'Trial day', text: 'يوم تجربة مجاني، بيظهر في الاستقبال', label: 'يوم', type: 'date', value: N.addD(N.today(), 1) }); if (!d) return; N.tx(s => { const x = s.leads.find(y => y.id === l.id); x.st = 'trial'; x.trial = d; x.nx = d; N.audit.add(s, 'lead.trial', 'lead', x.id, x.n + ' · ' + d); }); N.toast('يوم التجربة ' + N.fd(d), 'ok'); draw(); N.refresh(true); };
    const cv = sh.foot.querySelector('[data-conv]'); if (cv) cv.onclick = () => { sh.close(); N.join({ name: l.n, ph: l.ph, g: l.g, src: l.src, plan: R.plan(l.int) && R.plan(l.int).k !== 'pass' ? l.int : 'm1', _lead: l.id }); N._pendingLead = l.id; };
  };
  draw();
};
N.store.on('change', () => { if (!N._pendingLead) return; const l = S().leads.find(x => x.id === N._pendingLead); if (!l) return; const m = S().members.find(x => x.ph === l.ph); if (m) { const id = N._pendingLead; N._pendingLead = null; N.tx(s => { const x = s.leads.find(y => y.id === id); x.st = 'won'; x.mem = m.id; N.audit.add(s, 'lead.won', 'lead', id, x.n + ' اشترك #' + m.no); }); } });
N.views.leads = {
  title: 'Leads', perm: 'leads',
  render(el) {
    const b = N.branchId; const L = S().leads.filter(l => l.b === b);
    const since = N.now() - 30 * N.DAY; const L30 = L.filter(l => l.at >= since); const won = L30.filter(l => l.st === 'won').length;
    const src = {}; L30.forEach(l => src[l.src] = (src[l.src] || 0) + 1);
    N.set(el, h`${N.ph('Leads', 'العملاء المحتملين · اسحب الكارت بين الأعمدة', h`<button class="btn pri" data-new>${ic('plus', 's')} استفسار جديد</button>`)}
      <div class="grid g4">${N.kpi({ l: 'Leads · آخر 30 يوم', v: L30.length, i: 0 })}${N.kpi({ l: 'Joined · اشتركوا', v: won, i: 1 })}${N.kpi({ l: 'Conversion · نسبة التحويل', v: L30.length ? Math.round(won / L30.length * 100) : 0, u: '%', i: 2 })}${N.kpi({ l: 'Follow up today · متابعات النهارده', v: L.filter(l => !['won', 'lost'].includes(l.st) && l.nx && l.nx <= N.today()).length, i: 3 })}</div>
      <div class="kan" style="margin-top:14px">${LST.filter(s2 => s2[0] !== 'lost').map(s2 => { const col = L.filter(l => l.st === s2[0]).sort(N.by('at', -1)); return h`<div class="kcol" data-col="${s2[0]}"><div class="kh"><span class="grow">${s2[1]} <span class="mut" style="font-weight:600">${s2[2]}</span></span><span class="tag">${col.length}</span></div>${col.slice(0, 30).map(l => h`<div class="kcard" draggable="true" data-l="${l.id}"><b>${l.n}</b><span class="small mut">${N.SRC[l.src] || ''} · ${(R.plan(l.int) || {}).ar || ''}</span><div class="row small">${l.nx && !['won'].includes(l.st) ? (l.nx <= N.today() ? N.pill('bad', 'كلّمه النهارده') : N.pill('', N.fd(l.nx))) : ''}${l.trial ? N.pill('ac', 'تجربة ' + N.fd(l.trial)) : ''}<span class="sp"></span><span class="tiny mut">${N.ago(l.at)}</span></div></div>`)}</div>`; })}</div>
      <div class="grid g2" style="margin-top:14px"><div class="card pad"><div class="lbl" style="margin-bottom:12px">Sources <small>جايين منين (30 يوم)</small></div>${N.chart.hbars(Object.entries(src).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: N.SRC[k] || k, v, tone: 'ac' })))}</div>
        <div class="card"><div class="card-h"><h3>Lost <small>مكملوش</small></h3></div>${L.filter(l => l.st === 'lost').slice(0, 8).map(l => h`<div class="li click" data-l="${l.id}"><div class="grow"><div class="t1">${l.n}</div><div class="t2">${l.why || ''}</div></div><span class="tiny mut">${N.ago(l.at)}</span></div>`)}</div></div>`);
    N.count(el);
    el.onclick = e => { if (e.target.closest('[data-new]')) return N.leadNew(); const c = e.target.closest('[data-l]'); if (c) leadSheet(S().leads.find(l => l.id === c.dataset.l)); };
    let drag = null;
    el.ondragstart = e => { const c = e.target.closest('[data-l]'); if (c) { drag = c.dataset.l; c.classList.add('drag'); } };
    el.ondragend = e => { N.$$('.drag,.over', el).forEach(x => x.classList.remove('drag', 'over')); };
    el.ondragover = e => { const col = e.target.closest('[data-col]'); if (col) { e.preventDefault(); N.$$('.over', el).forEach(x => x !== col && x.classList.remove('over')); col.classList.add('over'); } };
    el.ondrop = e => { const col = e.target.closest('[data-col]'); if (!col || !drag) return; e.preventDefault(); const st = col.dataset.col; N.tx(s => { const x = s.leads.find(y => y.id === drag); if (x.st !== st) { x.st = st; N.audit.add(s, 'lead.stage', 'lead', x.id, x.n + ' → ' + st); } }); drag = null; N.render(); };
  },
};

/* ---------- requests from the member app ---------- */
N.views.requests = {
  title: 'App requests', perm: 'checkin',
  render(el) {
    const rq = S().reqs.slice().sort(N.by('at', -1));
    N.set(el, h`${N.ph('App requests', 'طلبات جاية من أبلكيشن الأعضاء')}
      <div class="card"><div class="list">${rq.map(r => { const m = R.mem(r.m); return h`<div class="li" style="align-items:flex-start">${N.av(m, 'm')}<div class="grow"><div class="t1">${m.name} <span class="tag ac">${R.REQ[r.k]}</span></div><div class="small" style="margin:4px 0">${r.d}</div><div class="t2">${N.ago(r.at)}${r.st !== 'new' ? ' · ' + (r.st === 'done' ? 'اتعمل' : 'اترفض') + ' بواسطة ' + R.uname(r.by) : ''}</div></div>
        ${r.k === 'pay' && r.o ? h`<div class="row w" style="gap:8px;margin:2px 0 6px">${r.o.proof ? h`<button class="btn sm" data-act="proof" data-r="${r.id}" style="padding:0;overflow:hidden;width:44px;height:44px"><img src="${r.o.proof}" alt="الإيصال" style="width:100%;height:100%;object-fit:cover;object-position:top"></button>` : ''}<span class="tag">${({ insta: 'إنستاباي', vf: 'فودافون كاش', desk: 'هيدفع في الاستقبال' })[r.o.mt] || r.o.mt}</span><b class="num">${N.mt(r.o.tot)}</b>${r.st === 'new' && !R.checkAppOrder(r.o, m).ok ? N.pill('bad', 'مش مطابق للأسعار') : ''}</div>` : ''}
        ${r.st === 'new' ? h`<div class="row w" style="gap:6px;justify-content:flex-end">${r.k === 'pay' && r.o ? h`<button class="btn sm pri" data-act="pay" data-r="${r.id}">${r.o.mt === 'desk' ? 'استلم ' + N.mt(r.o.tot) : 'أكّد التحويل'}</button>` : r.k === 'freeze' ? h`<button class="btn sm pri" data-act="freeze" data-r="${r.id}">جمّد</button>` : r.k === 'renew' ? h`<button class="btn sm pri" data-act="renew" data-r="${r.id}">جدّد</button>` : ''}<button class="btn sm" data-act="wa" data-r="${r.id}">${ic('wa', 's')}</button><button class="btn sm ok" data-act="done" data-r="${r.id}">${ic('check', 's')}</button><button class="btn sm ghost" data-act="no" data-r="${r.id}">${ic('x', 's')}</button></div>` : N.pill(r.st === 'done' ? 'ok' : '', r.st === 'done' ? 'اتعمل' : 'اترفض')}</div>`; })}${!rq.length ? N.empty('phone', 'مفيش طلبات') : ''}</div></div>`);
    el.onclick = async e => {
      const b = e.target.closest('[data-act]'); if (!b) return; const r = S().reqs.find(x => x.id === b.dataset.r); const m = R.mem(r.m);
      const close = (st, why) => { N.tx(s => { const x = s.reqs.find(y => y.id === r.id); x.st = st; x.by = N.me.id; x.at2 = N.now(); if (why) x.why = why; N.audit.add(s, 'request.' + st, 'member', m.id, m.name + ' · ' + R.REQ[r.k] + (why ? ' · ' + why : '')); }); N.render(); };
      if (b.dataset.act === 'proof') { const sh = N.sheet({ title: 'Transfer receipt', ar: 'إيصال التحويل · ' + m.name, icon: 'receipt' }); sh.set(h`<img src="${r.o.proof}" alt="الإيصال" style="width:100%;border-radius:12px">`); return; }
      if (b.dataset.act === 'pay') {
        const o = r.o; let mt = o.mt;
        const chk = R.checkAppOrder(o, m);
        if (!chk.ok) {   // never confirm an order whose prices came out wrong: sell from the desk or reject it
          N.tx(s => N.audit.add(s, 'request.mismatch', 'member', m.id, m.name + ' · ' + chk.why));
          await N.confirm({ title: 'Order does not match', icon: 'alert', tone: 'bad', no: 'رجوع', text: 'الطلب ده مش مطابق للأسعار الحالية: ' + chk.why + '. متأكدهوش من هنا. لو الفلوس وصلت فعلًا اعمل البيع من الديسك بالسعر الصح، أو ارفض الطلب.', ok: 'تمام' });
          return;
        }
        if (mt === 'desk') { const pick = await N.ask({ title: 'Collect', text: m.name + ' · ' + N.mt(o.tot), label: 'دفع إزاي', options: ['كاش', 'فيزا', 'إنستاباي', 'فودافون كاش'], ok: 'استلمت' }); if (!pick) return; mt = { 'كاش': 'cash', 'فيزا': 'card', 'إنستاباي': 'insta', 'فودافون كاش': 'vf' }[pick]; if (!mt) return N.toast('اختار طريقة الدفع من الزراير', 'bad'); if (mt === 'cash' && !(await N.needShift())) return; }
        else if (!(await N.confirm({ title: 'Confirm transfer', text: 'اتأكدت إن ' + N.mt(o.tot) + ' وصلوا على ' + R.METHODS[mt][1] + '؟ بعد التأكيد الباقة بتشتغل على طول.', ok: 'أيوه وصلوا' }))) return;
        const shId = (R.myShift() || {}).id;
        if (o.kind === 'due') R.collect(m, o.tot, mt, shId);
        else {
          if (o.upgrade) { const sub = S().subs.find(x => x.id === o.upgrade); if (sub && sub.st === 'ok') R.closeForUpgrade(sub, 'ترقية من الأبلكيشن'); }
          const lines = o.lines.map(l => Object.assign({}, l));
          lines.forEach(l => {
            if (l.start && l.start < N.today()) l.start = N.today();
            if (l.k === 'locker') { const lk = S().lockers.find(x => x.id === l.ref); if (!lk || (lk.st !== 'free' && lk.m !== m.id)) { const alt = S().lockers.find(x => x.b === (lk || {}).b && x.z === m.g && x.st === 'free'); if (alt) { l.ref = alt.id; l.d = l.d.replace(/^لوكر \d+/, 'لوكر ' + alt.no); } } }
          });
          R.sell({ m, lines, prAmt: o.prAmt || 0, promo: o.promo || null, tot: o.tot, pays: [{ a: o.tot, mt }], sh: shId, note: 'طلب من الأبلكيشن' });
        }
        close('done'); N.toast('اتأكد. ' + m.name + ' هيشوفه في الأبلكيشن على طول', 'ok'); return;
      }
      if (b.dataset.act === 'freeze') N.freezeFlow(m, () => close('done'));
      if (b.dataset.act === 'renew') N.renew(m, null, () => close('done'));
      if (b.dataset.act === 'wa') N.sendWa(m, 'أهلاً يا ' + m.name.split(' ')[0] + '، بخصوص طلبك (' + R.REQ[r.k] + '): ', null);
      if (b.dataset.act === 'done') close('done');
      if (b.dataset.act === 'no') { const why = await N.ask({ title: 'Reject', label: 'السبب', options: ['مش مسموح في باقته', 'محتاج يجي الاستقبال'] }); if (why) close('no', why); }
    };
  },
};

/* ---------- messages ---------- */
N.views.messages = {
  title: 'Messages', perm: 'messages',
  render(el, a) {
    let tab = a[0] || 'queue';
    N.set(el, h`${N.ph('Messages', 'رسايل واتساب جاهزة. الضغطة بتفتح واتساب بالرسالة مكتوبة، وانت اللي بتبعت')}
      <div class="tabs" id="tabs">${[['queue', 'To send', 'المطلوب النهارده'], ['tpl', 'Templates', 'القوالب'], ['log', 'Sent', 'اللي اتبعت']].map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div><div id="tc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tc');
    const T = {
      queue: () => { const q = R.queue(); const g = N.groupBy(q, x => x.k); return q.length ? h`${[...g.entries()].map(([k, items]) => h`<div class="card" style="margin-bottom:14px"><div class="card-h"><h3>${items[0].tpl.n} <small>${items.length}</small></h3><span class="sp"></span><button class="btn sm" data-copy="${k}">${ic('copy', 's')} انسخ الأرقام</button></div><div class="list">${items.map(x => h`<div class="li" data-row="${x.m.id}|${k}">${N.av(x.m, 's')}<div class="grow" style="min-width:0"><div class="t1">${x.m.name}</div><div class="t2 ell">${x.text}</div></div><button class="btn sm pri" data-send="${x.m.id}|${k}">${ic('wa', 's')} ابعت</button><button class="btn sm ghost" data-skip="${x.m.id}|${k}">تخطّي</button></div>`)}</div></div>`)}` : N.empty('check', 'مفيش رسايل مطلوبة النهارده', 'السيستم بيجهّز الرسايل لوحده كل يوم'); },
      tpl: () => h`<div class="banner ac">${ic('info')}<span>المتغيرات: {name} {full} {no} {gym} {plan} {end} {days} {amount} {due} {phone}</span></div>${S().tpls.map(t => h`<div class="card pad" style="margin-bottom:10px"><div class="row"><b class="grow">${t.n}</b><span class="tag en">${t.k}</span></div><textarea class="inp" data-tpl="${t.id}" style="margin-top:10px;min-height:70px">${t.t}</textarea></div>`)}`,
      log: () => h`<div class="card"><div class="list">${S().sent.slice(-80).reverse().map(x => { const m = R.mem(x.m); return m ? h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${(S().tpls.find(t => t.k === x.k) || { n: x.k }).n} · ${R.uname(x.by)}</div></div><span class="tiny mut">${N.ago(x.at)}</span></div>` : ''; })}</div></div>`,
    };
    const draw = () => N.set(tc, T[tab]());
    draw();
    N.tabs(el.querySelector('#tabs'), v => { tab = v; draw(); });
    const qMap = () => new Map(R.queue().map(x => [x.m.id + '|' + x.k, x]));
    el.onclick = e => {
      const s = e.target.closest('[data-send]'); if (s) { const x = qMap().get(s.dataset.send); if (x) { N.sendWa(x.m, x.text, x.k); const row = s.closest('.li'); row.style.transition = 'opacity .3s'; row.style.opacity = '.35'; s.outerHTML = String(N.pill('ok', 'اتبعت')); } return; }
      const k = e.target.closest('[data-skip]'); if (k) { const [mid, kk] = k.dataset.skip.split('|'); R.markSent(R.mem(mid), kk); k.closest('.li').remove(); return; }
      const c = e.target.closest('[data-copy]'); if (c) { const nums = R.queue().filter(x => x.k === c.dataset.copy).map(x => x.m.ph).join('\n'); navigator.clipboard && navigator.clipboard.writeText(nums).then(() => N.toast('اتنسخ ' + nums.split('\n').length + ' رقم', 'ok')); }
    };
    el.onchange = e => { const t = e.target.closest('[data-tpl]'); if (!t) return; N.tx(s => { const x = s.tpls.find(y => y.id === t.dataset.tpl); x.t = t.value; N.audit.add(s, 'template.edit', 'template', x.id, x.n); }); N.toast('القالب اتحفظ', 'ok'); };
  },
};

/* ---------- lockers ---------- */
N.views.lockers = {
  title: 'Lockers', perm: 'lockers',
  render(el) {
    const b = N.branchId, dk = N.today(); const L = S().lockers.filter(l => l.b === b);
    const used = L.filter(l => l.st === 'used'), late = used.filter(l => l.until && l.until < dk);
    const zone = z => h`<div class="card pad"><div class="row" style="margin-bottom:12px"><b class="grow">${z === 'm' ? "Men's floor · دور الرجالة" : "Ladies' floor · دور السيدات"}</b><span class="small mut">${L.filter(l => l.z === z && l.st === 'free').length} فاضي</span></div><div class="lockers">${L.filter(l => l.z === z).map(l => { const m = l.m && R.mem(l.m); const isLate = l.st === 'used' && l.until < dk; return h`<button class="lk ${l.st === 'broken' ? 'broken' : isLate ? 'late' : l.st === 'used' ? 'used' : ''}" data-lk="${l.id}" title="${m ? m.name + ' · لحد ' + N.fd(l.until) : l.st === 'broken' ? 'عطلان' : 'فاضي'}">${l.no}<small>${m ? m.name.split(' ')[0] : l.st === 'broken' ? 'عطلان' : ''}</small></button>`; })}</div></div>`;
    N.set(el, h`${N.ph('Lockers', 'اللوكرات · فرع ' + R.branch(b).name)}
      <div class="grid g4">${N.kpi({ l: 'In use · مؤجرة', v: used.length, i: 0 })}${N.kpi({ l: 'Free · فاضية', v: L.filter(l => l.st === 'free').length, i: 1 })}${N.kpi({ l: 'Overdue · إيجارها خلص', v: late.length, i: 2 })}${N.kpi({ l: 'Broken · عطلانة', v: L.filter(l => l.st === 'broken').length, i: 3 })}</div>
      <div class="row small mut2" style="gap:14px;margin:14px 0"><span class="row" style="gap:6px"><i class="lk" style="width:16px;height:20px;display:inline-block"></i>فاضي</span><span class="row" style="gap:6px"><i class="lk used" style="width:16px;height:20px;display:inline-block"></i>مؤجر</span><span class="row" style="gap:6px"><i class="lk late" style="width:16px;height:20px;display:inline-block"></i>متأخر</span><span class="row" style="gap:6px"><i class="lk broken" style="width:16px;height:20px;display:inline-block"></i>عطلان</span></div>
      <div class="grid g2">${zone('m')}${zone('f')}</div>`);
    N.count(el);
    el.onclick = async e => {
      const x = e.target.closest('[data-lk]'); if (!x) return; const l = S().lockers.find(y => y.id === x.dataset.lk);
      if (l.st === 'broken') { if (await N.confirm({ title: 'Locker ' + l.no, text: 'اتصلح ورجع يشتغل؟', ok: 'اتصلح' })) { N.tx(s => { s.lockers.find(y => y.id === l.id).st = 'free'; N.audit.add(s, 'locker.fixed', 'locker', l.id, 'لوكر ' + l.no); }); N.render(); } return; }
      if (l.st === 'used') { const m = R.mem(l.m); N.menu(x, [{ l: m.name + ' · لحد ' + N.fd(l.until), icon: 'user', fn: () => N.go('#/member/' + m.id) }, { l: 'جدّد الإيجار', icon: 'renew', fn: () => N.lockerFlow(m, l) }, { l: 'فضّيه', icon: 'out', fn: () => { N.tx(s => { const y = s.lockers.find(z => z.id === l.id); y.st = 'free'; y.m = null; y.until = null; N.audit.add(s, 'locker.free', 'member', m.id, m.name + ' · لوكر ' + l.no); }); N.render(); } }, { l: 'ابعت تذكير', icon: 'wa', fn: () => N.sendWa(m, 'يا ' + m.name.split(' ')[0] + '، إيجار لوكر ' + l.no + ' خلص ' + N.fd(l.until) + '. تحب نجدده؟', 'locker') }]); return; }
      N.menu(x, [{ l: 'أجّر لعضو', icon: 'userplus', fn: async () => { const v = await N.ask({ title: 'Locker ' + l.no, label: 'اسم العضو أو رقمه' }); const m = v && R.search(v, 1)[0]; if (!m) return v && N.toast('مش لاقيه', 'bad'); if (m.g !== l.z) return N.toast('اللوكر ده في ' + (l.z === 'm' ? 'الرجالة' : 'السيدات'), 'warn'); N.lockerFlow(m, l); } }, { l: 'علّمه عطلان', icon: 'wrench', fn: () => { N.tx(s => { s.lockers.find(y => y.id === l.id).st = 'broken'; N.audit.add(s, 'locker.broken', 'locker', l.id, 'لوكر ' + l.no); }); N.render(); } }]);
    };
  },
};

/* ---------- equipment ---------- */
N.views.equipment = {
  title: 'Equipment', perm: 'equipment',
  render(el) {
    const b = N.branchId, dk = N.today(); let f = 'all';
    let efl = (N.me && N.me.fl) || 'all';
    const E = () => S().eq.filter(e => e.b === b && (efl === 'all' || e.fl === efl));
    const draw = () => {
      const list = E().filter(e => f === 'all' || (f === 'due' ? e.next <= N.addD(dk, 7) : e.st === f));
      N.set(el.querySelector('#eq'), list.map(e => h`<button class="tile" data-e="${e.id}"><div class="im" style="aspect-ratio:1.2;position:relative"><img src="assets/img/${e.img}" alt="" loading="lazy">${e.st !== 'ok' ? h`<span class="pill ${e.st === 'down' ? 'bad' : 'warn'}" style="position:absolute;top:10px;inset-inline-start:10px">${e.st === 'down' ? 'عطلان' : 'في الصيانة'}</span>` : ''}</div><div class="tb"><b>${e.n}</b><span class="small mut">${e.cat} · صيانة جاية ${N.inDays(N.diffD(dk, e.next))}</span></div></button>`));
    };
    const all = E();
    N.set(el, h`${N.ph('Equipment', 'الأجهزة والصيانة', h`<button class="btn pri" data-rep>${ic('alert', 's')} بلّغ عن عطل</button>`)}
      <div class="grid g4">${N.kpi({ l: 'Machines · الأجهزة', v: all.length, i: 0 })}${N.kpi({ l: 'Working · شغالة', v: all.filter(e => e.st === 'ok').length, i: 1 })}${N.kpi({ l: 'Down · عطلانة/صيانة', v: all.filter(e => e.st !== 'ok').length, i: 2 })}${N.kpi({ l: 'Service this week · صيانة الأسبوع ده', v: all.filter(e => e.next <= N.addD(dk, 7)).length, i: 3 })}</div>
      <div class="row w" style="margin:14px 0 0"><div class="seg" id="efl"><span class="pill"></span>${[['all', 'الدورين'], ['m', 'دور الرجالة'], ['f', 'دور السيدات']].map(x => h`<button data-v="${x[0]}" class="${efl === x[0] ? 'on' : ''}">${x[1]}</button>`)}</div></div>
      <div class="chips" style="margin:14px 0" id="ef">${[['all', 'الكل'], ['down', 'عطلان'], ['svc', 'في الصيانة'], ['due', 'صيانة قريبة']].map(x => h`<button class="chip ${x[0] === f ? 'on' : ''}" data-f="${x[0]}">${x[1]}</button>`)}</div>
      <div class="tiles" id="eq"></div>
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Maintenance log <small>سجل الصيانة</small></h3></div><div class="list">${S().maint.filter(x => (S().eq.find(e => e.id === x.eq) || {}).b === b).slice(-12).reverse().map(x => { const e = S().eq.find(y => y.id === x.eq); return h`<div class="li"><span class="av s sq" style="background:${x.k === 'issue' ? 'var(--bad)' : x.k === 'fix' ? 'var(--ok)' : 'var(--warn)'}">${ic(x.k === 'issue' ? 'alert' : 'wrench', 's')}</span><div class="grow"><div class="t1">${e.n} · ${x.d}</div><div class="t2">${R.uname(x.by)} · ${N.fdt(x.at)}${x.cost ? ' · ' + N.mt(x.cost) : ''}</div></div></div>`; })}</div></div>`);
    draw(); N.count(el);
    N.seg(el.querySelector('#efl'), v => { efl = v; draw(); });
    el.onclick = async e => {
      const c = e.target.closest('[data-f]'); if (c) { f = c.dataset.f; N.$$('#ef .chip', el).forEach(x => x.classList.toggle('on', x === c)); draw(); return; }
      if (e.target.closest('[data-rep]')) { const pick = await N.ask({ title: 'Report issue', label: 'اسم الجهاز', options: [...new Set(E().map(x => x.base))].slice(0, 6) }); if (!pick) return; const eq = E().find(x => x.n === pick || x.base === pick); if (!eq) return N.toast('مش لاقي الجهاز', 'bad'); return eqSheet(eq, true); }
      const t = e.target.closest('[data-e]'); if (t) eqSheet(S().eq.find(x => x.id === t.dataset.e));
    };
  },
};
const eqSheet = (e, report) => {
  const sh = N.sheet({ title: e.en, ar: e.n, icon: 'wrench' });
  const log = S().maint.filter(x => x.eq === e.id).slice().reverse();
  sh.set(h`<div class="row top" style="gap:14px"><img src="assets/img/${e.img}" alt="" style="width:120px;height:120px;object-fit:cover;border-radius:16px"><div class="col" style="gap:6px">${N.pill(e.st === 'ok' ? 'ok' : e.st === 'down' ? 'bad' : 'warn', e.st === 'ok' ? 'شغال' : e.st === 'down' ? 'عطلان' : 'في الصيانة')}<span class="small mut">اتشترى ${N.fd(e.bought, true)}</span><span class="small mut">آخر صيانة ${N.fd(e.last)} · الجاية ${N.fd(e.next)}</span></div></div>
    <div class="field" style="margin-top:16px"><label>${report ? 'What happened · إيه اللي حصل' : 'Add note · ملاحظة'}</label><input class="inp" data-d placeholder="مثلاً: السير بيقف لوحده"></div>
    <div class="tl" style="margin-top:16px">${log.map(x => h`<div class="ti ${x.k === 'issue' ? 'bad' : x.k === 'fix' ? 'ok' : 'warn'}"><b>${x.d}</b><div class="small mut">${R.uname(x.by)} · ${N.fdt(x.at)}${x.cost ? ' · ' + N.mt(x.cost) : ''}</div></div>`)}</div>`,
    h`<button class="btn line-bad" data-k="issue">${ic('alert', 's')} عطلان</button><button class="btn" data-k="svc">${ic('wrench', 's')} صيانة</button><span class="sp"></span><button class="btn ok" data-k="fix">${ic('check', 's')} اتصلح</button>`);
  sh.foot.onclick = async ev => {
    const b = ev.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; const d = sh.body.querySelector('[data-d]').value.trim() || { issue: 'بلاغ عطل', svc: 'صيانة دورية', fix: 'اتصلح' }[k];
    let cost = null; if (k !== 'issue') { const c = await N.ask({ title: 'Cost', label: 'التكلفة (لو فيه)', type: 'number', value: 0, required: false }); cost = +c || null; }
    N.tx(s => { const x = s.eq.find(y => y.id === e.id); x.st = k === 'issue' ? 'down' : k === 'svc' ? 'svc' : 'ok'; if (k !== 'issue') { x.last = N.today(); x.next = N.addD(N.today(), 60); } s.maint.push({ id: N.uid('mt'), eq: e.id, at: N.now(), k, d, by: N.me.id, cost }); N.audit.add(s, 'equipment.' + k, 'equipment', e.id, e.n + ' · ' + d); });
    sh.close(); N.toast('اتسجل', 'ok'); N.render();
  };
};
})();
