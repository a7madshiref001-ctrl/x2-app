/* X2 ops — classes, PT, coach day, app requests, messages */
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

/* ---------- editing the weekly schedule ---------- */
const hhmm = t => String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
const WEEK = [6, 0, 1, 2, 3, 4, 5];
const slotEdit = (sl, done) => {
  if (!R.can('classes')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const types = R.classTypes(); if (!types.length) return N.toast('ضيف نوع كلاس الأول', 'warn');
  const n = !sl, b = N.branchId || 'b1';
  const d = sl ? { c: sl.c, dws: [sl.dw], tm: sl.tm, dur: sl.dur, coach: sl.coach, cap: sl.cap, fl: sl.fl || sl.g, spot: String(sl.room || '').split(' · ')[1] || '' } : { c: types[0].id, dws: [], tm: 1080, dur: types[0].dur, coach: '', cap: 15, fl: 'm', spot: '' };
  if (sl && !types.some(c => c.id === sl.c)) types.unshift(R.cls(sl.c));
  const sh = N.sheet({ title: n ? 'New class' : 'Edit class', ar: n ? 'كلاس جديد في الجدول' : R.cls(sl.c).ar + ' · ' + N.WD[sl.dw] + ' ' + N.fmin(sl.tm), icon: 'zap' });
  const spots = () => [...new Set(R.slotsNow().filter(x => x.fl === d.fl).map(x => String(x.room || '').split(' · ')[1]).filter(Boolean))];
  const read = () => { const f = sh.body.querySelector('form'); if (!f) return; const t = f.tm.value.split(':'); d.c = f.c.value; d.tm = t.length === 2 ? +t[0] * 60 + +t[1] : NaN; d.dur = Math.round(+N.latin(f.dur.value)); d.cap = Math.round(+N.latin(f.cap.value)); d.coach = f.coach.value; d.spot = f.spot.value.trim().slice(0, 40); };
  const row = dw => ({ c: d.c, dw, tm: d.tm, dur: d.dur, coach: d.coach, cap: d.cap, fl: d.fl, room: R.floor(d.fl).ar + (d.spot ? ' · ' + d.spot : ''), b: sl ? sl.b : b });
  const notes = () => { read(); const w = d.tm >= 0 && d.dur > 0 && d.coach ? [...new Set(d.dws.flatMap(dw => R.slotWarn(row(dw), sl && sl.id)))] : []; N.set(sh.body.querySelector('[data-notes]'), h`${w.map(x => h`<div class="banner warn">${ic('alert')}<span>${x}</span></div>`)}`); return w; };
  const draw = () => {
    const cs = S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === b) && (R.myFl(u) === d.fl || u.id === d.coach && sl && u.id === sl.coach && d.fl === sl.fl));
    if (!cs.some(u => u.id === d.coach)) d.coach = '';
    sh.set(h`<form class="fgrid"><div class="field full"><label>Class <small>الكلاس</small></label><select class="inp" name="c">${types.map(c => h`<option value="${c.id}" ${c.id === d.c ? N.raw('selected') : ''}>${c.ar} · ${c.en}</option>`)}</select></div>
      <div class="field full"><label>Floor <small>الدور</small></label><div class="chips">${R.floors(b).map(x => h`<button type="button" class="chip ${x.id === d.fl ? 'on' : ''}" data-fl="${x.id}">${x.ar}</button>`)}</div></div>
      <div class="field full"><label>${n ? 'Days' : 'Day'} <small>${n ? 'اختار يوم أو أكتر' : 'اليوم'}</small></label><div class="chips">${WEEK.map(w => h`<button type="button" class="chip ${d.dws.includes(w) ? 'on' : ''}" data-dw="${w}">${N.WD[w]}</button>`)}</div></div>
      <div class="field"><label>Time <small>الساعة</small></label><input class="inp num" type="time" name="tm" value="${d.tm >= 0 ? hhmm(d.tm) : ''}"></div><div class="field"><label>Minutes <small>المدة بالدقايق</small></label><input class="inp num" name="dur" inputmode="numeric" value="${d.dur || ''}"></div>
      <div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" name="coach"><option value="">اختار</option>${cs.map(u => h`<option value="${u.id}" ${u.id === d.coach ? N.raw('selected') : ''}>${R.uname(u.id)}</option>`)}</select></div><div class="field"><label>Places <small>بيكفي كام واحد</small></label><input class="inp num" name="cap" inputmode="numeric" value="${d.cap || ''}"></div>
      <div class="field full"><label>Place <small>المكان جوه الدور (اختياري)</small></label><input class="inp" name="spot" list="spots" value="${d.spot}" autocomplete="off"><datalist id="spots">${spots().map(x => h`<option value="${x}"></option>`)}</datalist></div></form><div data-notes style="margin-top:14px"></div>
      <p class="small mut" style="margin:12px 0 0">${n ? 'بينزل كل أسبوع في الجدول وفي أبلكيشن الأعضاء.' : 'التعديل بيمشي على كل الأسابيع الجاية. اللي فات بيفضل زي ما كان.'}</p>`,
      h`${n ? '' : h`<button class="btn line-bad" data-del>${ic('trash', 's')} شيله من الجدول</button>`}<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
    notes();
    sh.foot.querySelector('[data-go]').onclick = save;
    const del = sh.foot.querySelector('[data-del]'); if (del) del.onclick = remove;
  };
  sh.body.onclick = e => {
    const f = e.target.closest('[data-fl]'); if (f) { read(); if (d.fl !== f.dataset.fl) { d.fl = f.dataset.fl; d.spot = ''; } draw(); return; }
    const w = e.target.closest('[data-dw]'); if (w) { read(); const v = +w.dataset.dw; d.dws = n ? (d.dws.includes(v) ? d.dws.filter(x => x !== v) : [...d.dws, v]) : [v]; draw(); }
  };
  sh.body.onchange = e => { if (e.target.name === 'c') { const was = R.cls(d.c); read(); if (was && d.dur === was.dur) d.dur = R.cls(d.c).dur; draw(); } else notes(); };
  sh.body.onsubmit = e => { e.preventDefault(); save(); };
  let busy = false;
  const save = async () => {
    if (busy) return; const w = notes();
    if (!d.dws.length) return N.toast('اختار اليوم', 'bad');
    if (!(d.tm >= 0)) return N.toast('اكتب الساعة', 'bad');
    if (!(d.dur >= 10 && d.dur <= 240)) return N.toast('المدة من 10 لـ 240 دقيقة', 'bad');
    if (!d.coach) return N.toast('اختار الكابتن', 'bad');
    if (!(d.cap >= 1 && d.cap <= 200)) return N.toast('اكتب الكلاس بيكفي كام واحد', 'bad');
    busy = true; const go = !w.length || await N.confirm({ title: 'Save class', icon: 'alert', text: w.join('. ') + '. أحفظ؟', ok: 'احفظ', no: 'رجوع' }); busy = false; if (!go) return;
    let r = null;
    if (n) { const { dw, ...x } = row(0); R.addSlots(x, d.dws); N.toast(d.dws.length > 1 ? 'الكلاسات نزلت في الجدول' : 'الكلاس نزل في الجدول', 'ok'); }
    else { const x = row(d.dws[0]); r = R.editSlot(sl.id, x); if (!r) return N.toast('الكلاس ده اتغيّر من جهاز تاني. افتحه من الجدول تاني', 'bad'); N.toast(r.from ? 'اتعدّل من ' + N.fd(r.from) : 'مفيش حاجة اتغيّرت', 'ok'); }
    sh.close(); done && done(); N.render();
  };
  const remove = async () => {
    if (!(await N.confirm({ title: 'Remove class', icon: 'trash', tone: 'bad', text: R.cls(sl.c).ar + ' ' + N.WD[sl.dw] + ' ' + N.fmin(sl.tm) + ' هيتشال من كل الأسابيع الجاية.' + ' اللي فات بيفضل محفوظ.', ok: 'شيله' }))) return;
    const r = R.delSlot(sl.id); if (!r) return N.toast('الكلاس ده اتغيّر من جهاز تاني. افتحه من الجدول تاني', 'bad');
    sh.close(); done && done(); N.toast('اتشال من الجدول', 'ok'); N.render();
  };
  draw();
};
const IMGS = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(i => ['cls/' + i + '.webp', 'cls/b' + i + '.webp']);
const typeEdit = c => {
  if (!R.canTypes()) return;
  const d = Object.assign({ ar: '', en: '', color: '#E10606', dur: 60, img: IMGS[0] }, c || {});
  const sh = N.sheet({ title: c ? 'Edit class type' : 'New class type', ar: c ? c.ar : 'نوع كلاس جديد', icon: 'zap' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Arabic name <small>الاسم</small></label><input class="inp" name="ar" value="${d.ar}" maxlength="40"></div><div class="field"><label>English name</label><input class="inp" name="en" value="${d.en}" maxlength="40" dir="ltr"></div>
    <div class="field"><label>Minutes <small>المدة بالدقايق</small></label><input class="inp num" name="dur" inputmode="numeric" value="${d.dur}"></div><div class="field"><label>Color <small>اللون</small></label><input class="inp" type="color" name="color" value="${d.color}"></div>
    <div class="field full"><label>Photo <small>الصورة</small></label><div class="imgs">${IMGS.map(i => h`<button type="button" class="${i === d.img ? 'on' : ''}" data-img="${i}"><img src="assets/img/${i}" alt="" loading="lazy"></button>`)}</div></div></form>
    <p class="small mut" style="margin:12px 0 0">المدة هنا للكلاسات الجديدة بس. الكلاسات اللي في الجدول بتتعدّل من الجدول.</p>`,
    h`${c ? h`<button class="btn line-bad" data-del>${ic('trash', 's')} شيل النوع</button>` : ''}<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.body.onclick = e => { const i = e.target.closest('[data-img]'); if (i) { d.img = i.dataset.img; N.$$('[data-img]', sh.body).forEach(x => x.classList.toggle('on', x === i)); } };
  sh.body.onsubmit = e => e.preventDefault();
  sh.foot.querySelector('[data-go]').onclick = () => {
    const f = sh.body.querySelector('form'), x = { ar: f.ar.value.trim(), en: f.en.value.trim(), color: f.color.value, dur: Math.round(+N.latin(f.dur.value)), img: d.img };
    if (!x.ar) return N.toast('اكتب اسم الكلاس', 'bad'); if (!x.en) x.en = x.ar;
    if (!(x.dur >= 10 && x.dur <= 240)) return N.toast('المدة من 10 لـ 240 دقيقة', 'bad');
    if (R.classTypes().some(y => y.id !== d.id && y.ar === x.ar)) return N.toast('فيه كلاس بنفس الاسم', 'bad');
    R.saveType(c && c.id, x); sh.close(); N.toast('اتحفظ', 'ok'); N.render();
  };
  const del = sh.foot.querySelector('[data-del]'); if (del) del.onclick = async () => {
    const k = R.slotsNow().filter(x => x.c === c.id).length; if (k) return N.toast('الكلاس ده لسه في الجدول ' + k + ' مرة في الأسبوع. شيله من الجدول الأول', 'warn');
    if (!(await N.confirm({ title: 'Remove type', icon: 'trash', tone: 'bad', text: c.ar + ' مش هيظهر في الاختيارات تاني. الكلاسات القديمة بتفضل محفوظة.', ok: 'شيله' }))) return;
    R.delType(c.id); sh.close(); N.toast('اتشال', 'ok'); N.render();
  };
};

/* ---------- classes ---------- */
const slotSheet = (inst) => {
  const sh = N.sheet({ title: inst.cls.en, ar: inst.cls.ar + ' · ' + N.WD[N.wd(inst.d)] + ' ' + N.fd(inst.d) + ' · ' + N.fmin(inst.sl.tm), wide: true });
  const draw = () => {
    inst = R.slotsOn(inst.d, inst.sl.b).find(x => x.sl.id === inst.sl.id) || inst;
    const past = inst.start < N.now();
    sh.set(h`<div class="row top" style="gap:16px"><div style="width:120px;height:120px;border-radius:18px;overflow:hidden;flex:none"><img src="assets/img/${inst.cls.img}" alt="" style="width:100%;height:100%;object-fit:cover"></div>
      <div class="grow col" style="gap:6px"><div class="row w" style="gap:6px">${N.pill('', N.fmin(inst.sl.tm) + ' · ' + inst.sl.dur + ' دقيقة')}${N.pill('', inst.sl.room)}${inst.sl.g !== 'any' ? N.pill('vio', inst.sl.g === 'f' ? 'سيدات' : 'رجالة') : ''}${inst.cx ? N.pill('bad', 'اتلغى: ' + inst.cx.why) : ''}</div><div class="row">${N.av(R.user(inst.sl.coach), 's')}<b>${R.uname(inst.sl.coach)}</b></div><div class="small mut2">بيكفي ${N.ppl(inst.sl.cap)}</div></div></div>
      <p class="small mut" style="margin:16px 0 0">الكلاس من غير حجز: العضو بييجي في الميعاد.</p>`,
      h`${R.can('classes') && !inst.sl.off ? h`<button class="btn pri" data-edit>${ic('edit', 's')} عدّل الكلاس</button>` : ''}${R.can('classes') && !past && !inst.cx ? h`<button class="btn line-bad" data-cancel>${ic('ban', 's')} الغِ يوم ${N.fd(inst.d)} بس</button>` : ''}${R.can('classes') && !past && inst.cx ? h`<button class="btn" data-back>${ic('renew', 's')} رجّع الكلاس</button>` : ''}<span class="sp"></span><button class="btn" data-close2>تمام</button>`);
    sh.foot.querySelector('[data-close2]').onclick = () => sh.close();
    const eb = sh.foot.querySelector('[data-edit]'); if (eb) eb.onclick = () => { sh.close(); slotEdit(R.slot(inst.sl.id)); };
    const bk = sh.foot.querySelector('[data-back]'); if (bk) bk.onclick = () => { R.uncancelClass(inst); N.toast('الكلاس رجع في ميعاده', 'ok'); N.render(); draw(); };
    const cb = sh.foot.querySelector('[data-cancel]');
    if (cb) cb.onclick = async () => {
      const why = await N.ask({ title: 'Cancel class', text: 'الكلاس هيظهر ملغي في اليوم ده بس', label: 'السبب', options: ['الكابتن تعبان', 'مشكلة في الاستوديو', 'عدد قليل'] }); if (!why) return;
      const ap = await N.approve('classes', 'إلغاء ' + inst.cls.ar + ' ' + N.fd(inst.d)); if (!ap) return;
      R.cancelClass(inst, why);
      N.toast('الكلاس اتلغى يوم ' + N.fd(inst.d), 'warn'); N.render();
      draw();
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
        ${sl.map(x => h`<button class="slot ${x.end < now ? 'past' : ''} ${x.start <= now && now < x.end ? 'now' : ''} ${x.cx ? 'cancel' : ''}" style="--c:${x.cls.color}" data-d="${dk}" data-s="${x.sl.id}"><span class="tm">${N.fmin(x.sl.tm)}</span><b>${x.cls.ar}</b><span class="small mut ell">${R.uname(x.sl.coach)}</span>${x.cx ? h`<span class="tag bad">ملغي</span>` : x.sl.g === 'f' ? h`<span class="tag vio">سيدات</span>` : ''}</button>`)}${!sl.length ? h`<div class="mut small" style="padding:10px;text-align:center">مفيش</div>` : ''}</div>`; }));
      el.querySelector('#wl').textContent = N.fd(days[0]) + ' ← ' + N.fd(days[6]);
    };
    N.set(el, h`${N.ph('Classes', 'جدول الكلاسات · فرع ' + R.branch(N.branchId).name, h`${R.can('classes') ? h`<button class="btn pri" data-newslot>${ic('plus', 's')} كلاس جديد</button>` : ''}<span class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn icon" data-w="-1">${ic('chev', 's flip')}</button><button class="btn" data-w="0">الأسبوع ده</button><button class="btn icon" data-w="1">${ic('chev', 's')}</button></span>`)}
      <div class="row w" style="margin-bottom:12px"><span class="b" id="wl"></span><span class="sp"></span><div class="chips scroll" id="cf"><button class="chip on" data-c="">الكل</button>${R.classTypes().map(c => h`<button class="chip" data-c="${c.id}"><span class="dot" style="background:${c.color}"></span>${c.ar}</button>`)}</div></div>
      <div class="week" id="wk"></div>
      ${R.can('classes') ? h`<p class="small mut" style="margin:10px 0 0">دوس على أي كلاس عشان تعدّله.</p>` : ''}
      <div class="row"><div class="sec-t grow">CLASS TYPES · أنواع الكلاسات</div>${R.canTypes() ? h`<button class="btn sm" data-newtype>${ic('plus', 's')} نوع جديد</button>` : ''}</div><div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${R.classTypes().map(c => h`<div class="tile" ${R.canTypes() ? N.raw('data-type="' + N.esc(c.id) + '"') : N.raw('style="cursor:default"')}><div class="im"><img src="assets/img/${c.img}" alt="" loading="lazy"></div><div class="tb"><div class="row"><span class="dot" style="background:${c.color}"></span><b>${c.ar}</b><span class="sp"></span><span class="tiny mut en">${c.en}</span></div><span class="small mut">${c.dur} دقيقة · ${R.slotsNow().filter(x => x.c === c.id && x.b === N.branchId).length} مرة في الأسبوع</span></div></div>`)}</div>`);
    draw();
    el.onclick = e => {
      const w = e.target.closest('[data-w]'); if (w) { off = +w.dataset.w === 0 ? 0 : off + +w.dataset.w; draw(); return; }
      const c = e.target.closest('[data-c]'); if (c) { only = c.dataset.c; N.$$('[data-c]', el).forEach(x => x.classList.toggle('on', x === c)); draw(); return; }
      if (e.target.closest('[data-newslot]')) return slotEdit(null);
      if (e.target.closest('[data-newtype]')) return typeEdit(null);
      const ty = e.target.closest('[data-type]'); if (ty) return typeEdit(R.cls(ty.dataset.type));
      const s = e.target.closest('[data-s]'); if (s) { const inst = R.slotsOn(s.dataset.d).find(x => x.sl.id === s.dataset.s); if (inst) slotSheet(inst); }
    };
    if (q.s && q.d) { const inst = R.slotsOn(q.d).find(x => x.sl.id === q.s); if (inst) setTimeout(() => slotSheet(inst), 200); }
  },
  live() { const w = N.$('#wk'); if (w) N.render(); },
};

/* ---------- personal training ---------- */
/* pick a member by name, number or mobile */
N.findMember = (title, cb) => {
  const sh = N.sheet({ title: 'Member', ar: title, icon: 'users' });
  sh.set(h`<div class="field"><label>Search <small>الاسم أو الموبايل أو رقم العضوية</small></label><input class="inp" data-q autofocus autocomplete="off"></div><div class="card" data-res style="margin-top:12px"></div>`, '');
  const q = sh.body.querySelector('[data-q]'), res = sh.body.querySelector('[data-res]');
  q.oninput = () => N.set(res, R.search(q.value, 6).map(m => h`<div class="li click" data-id="${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">#${m.no} · ${N.phone(m)}</div></div>${N.stp(R.status(m))}</div>`));
  res.onclick = e => { const x = e.target.closest('[data-id]'); if (x) { sh.close(); cb(R.mem(x.dataset.id)); } };
};
const ptPlan = () => S().plans.find(p => p.k === 'pt' && p.on);
const ptClick = e => {
  const d = e.target.closest('[data-done], [data-nos]');
  if (d) {
    const id = d.dataset.done || d.dataset.nos, ok = !!d.dataset.done, why = R.ptWhy({ id });
    if (why) { N.toast(why, 'bad'); return true; }
    R.ptDone({ id }, ok); N.toast(ok ? 'الحصة اتسجلت' : 'اتسجل إنه ماجاش، والحصة اتحسبت', ok ? 'ok' : 'warn', { l: 'تراجع', fn: () => { R.ptUndo(id); N.render(); } }); N.render(); return true;
  }
  const u = e.target.closest('[data-ptundo]'); if (u) { N.toast(R.ptUndo(u.dataset.ptundo) ? 'رجعت زي ما كانت' : 'التصحيح بعد يومها للمدير بس', 'info'); N.render(); return true; }
  return false;
};
N.views.pt = {
  title: 'Personal training', perm: null,
  render(el) {
    const b = N.branchId, dk = N.today();
    const coaches = S().users.filter(u => u.role === 'coach' && u.on && u.b === b);
    const packs = S().subs.filter(x => x.k === 'pt' && x.st === 'ok' && x.e >= dk && (R.mem(x.m) || {}).b === b);
    const moStart = N.parse(dk.slice(0, 8) + '01'), all = S().pt.filter(x => R.mem(x.m));
    const today = all.filter(x => N.today(x.at) === dk && x.st !== 'cxl').sort(N.by('at'));
    /* sessions from earlier days nobody closed: they wait here, they are not lost */
    const late = all.filter(x => x.st === 'plan' && N.today(x.at) < dk).sort(N.by('at'));
    const share = c => N.sum(S().pays.filter(p => p.cu === c.id && p.at >= moStart), p => p.cs || 0);
    N.set(el, h`${N.ph('Personal training', 'البرايفت والكباتن', R.can('sell') ? h`<button class="btn pri" data-sellpt>${ic('plus', 's')} باقة برايفت</button>` : '')}
      <div class="grid g4">${coaches.map((c, i) => { const mine = packs.filter(p => p.coach === c.id); const done = all.filter(x => x.coach === c.id && x.st === 'done' && x.at >= moStart); return h`<div class="card pad rise" style="--i:${i}"><div class="row">${N.av(c, 'm')}<div class="grow" style="min-width:0"><b>${R.uname(c.id)}</b><div class="tiny mut ell">${c.sp}</div></div></div><div class="row" style="margin-top:14px;justify-content:space-between"><div><div class="num xb" style="font-size:22px">${mine.length}</div><div class="tiny mut">عميل</div></div><div><div class="num xb" style="font-size:22px">${done.length}</div><div class="tiny mut">حصة الشهر</div></div>${R.can('finance') ? h`<div><div class="num xb" style="font-size:22px">${N.fmt(share(c))}</div><div class="tiny mut">نصيبه الشهر ده</div></div>` : ''}</div></div>`; })}</div>
      ${late.length ? h`<div class="card" style="margin-top:14px" data-late><div class="card-h"><h3>Waiting to be closed <small>حصص فاتت ومحدش سجّلها</small></h3><span class="sp"></span><span class="tag warn">${late.length}</span></div><div class="list">${late.map(x => ptRow(x, true))}</div></div>` : ''}
      <div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h3>Today <small>حصص النهارده</small></h3></div>${today.length ? today.map(x => ptRow(x)) : h`<div class="card-b mut small">مفيش حصص النهارده</div>`}</div>
      <div class="card"><div class="card-h"><h3>Packages <small>الباقات الشغالة</small></h3><span class="sp"></span><span class="tag">${packs.length}</span></div><div class="list" style="max-height:480px;overflow:auto">${packs.sort((x, y) => (x.n - x.u) - (y.n - y.u)).map(p => { const m = R.mem(p.m); const left = p.n - p.u; return h`<div class="li click" data-pk="${p.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.uname(p.coach)} · لحد ${N.fd(p.e)}</div><div class="bar ${left <= 2 ? 'warn' : ''}" style="margin-top:6px;height:6px"><i style="width:${p.u / p.n * 100}%"></i></div></div><b class="num">${left}</b><span class="tiny mut">فاضل</span></div>`; })}</div></div></div>`);
    el.onclick = e => {
      if (e.target.closest('[data-sellpt]')) { const p = ptPlan(); return p ? N.findMember('البرايفت لمين؟', m => N.renew(m, p.id)) : N.toast('مفيش باقة برايفت متاحة', 'warn'); }
      if (ptClick(e)) return;
      const pk = e.target.closest('[data-pk]'); if (pk) return ptPack(R.ix().sub.get(pk.dataset.pk));
    };
  },
};
const ptState = x => x.st === 'plan' ? N.pill('ac', 'جاية') : x.st === 'done' ? N.pill('ok', 'اتعملت') : x.st === 'cxl' ? N.pill('', 'اتلغت') : N.pill('bad', 'ماجاش');
const ptRow = (x, day) => { const m = R.mem(x.m) || { name: '—' }; return h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.uname(x.coach)} · ${day ? N.fdt(x.at) : N.ft(x.at)}</div></div>${x.st === 'plan' ? (R.ptWhy(x) ? ptState(x) : h`<button class="btn sm ok" data-done="${x.id}">اتعملت</button><button class="btn sm" data-nos="${x.id}">ماجاش</button>`) : h`${ptState(x)}${R.ptCanUndo(x) ? h`<button class="btn ghost sm" data-ptundo="${x.id}">تصحيح</button>` : ''}`}</div>`; };
const ptPack = p => {
  const m = R.mem(p.m), mine = R.ptMine(p.coach), id = p.id;
  const sh = N.sheet({ title: (R.plan(p.p) || {}).en, ar: m.name + ' · ' + R.uname(p.coach), icon: 'award' });
  const askTime = async v0 => { const v = await N.ask({ title: 'Session time', label: 'اليوم والساعة', type: 'datetime-local', value: v0 || N.dk(N.now() + N.DAY) + 'T19:00' }); return v ? new Date(v).getTime() : 0; };
  const draw = () => {
    p = S().subs.find(x => x.id === id); if (!p) return sh.close();
    const ss = S().pt.filter(x => x.sub === id).sort(N.by('at')), inv = R.ix().inv.get(p.inv), cs = inv ? N.sum(R.paysOf(inv), y => y.cs || 0) : 0;
    sh.set(h`<div class="row">${N.ring(p.u / p.n, { size: 96, sw: 9, color: 'var(--ink)', center: h`<b style="font:800 24px CG">${p.n - p.u}</b><div class="tiny mut">فاضل</div>` })}<div class="col" style="gap:4px"><b>${p.u} من ${p.n} حصة</b><span class="small mut">${N.fd(p.s)} ← ${N.fd(p.e)}</span><span class="small mut">الكابتن: ${R.uname(p.coach)}${cs && R.can('sell') ? ' · نصيبه ' + N.mt(cs) : ''}</span></div></div>
    <div class="card" style="margin-top:14px"><div class="list">${ss.map(x => h`<div class="li"><div class="grow"><div class="t1">${N.fdt(x.at)}</div></div>${ptState(x)}${mine && x.st === 'plan' ? h`<button class="btn ghost sm" data-mv="${x.id}">غيّر الميعاد</button><button class="btn ghost sm" data-cx="${x.id}">الغي</button>` : ''}${R.ptCanUndo(x) ? h`<button class="btn ghost sm" data-ptundo="${x.id}">تصحيح</button>` : ''}</div>`)}${!ss.length ? h`<div class="card-b mut small">لسه مفيش مواعيد</div>` : ''}</div></div>`, h`${R.boss() || R.can('sell') ? h`<button class="btn" data-coach>${ic('swap', 's')} غيّر الكابتن</button>` : ''}<span class="sp"></span>${mine ? h`<button class="btn pri" data-book>${ic('calendar', 's')} حدّد ميعاد</button>` : ''}`);
    N.animRings(sh.body);
    const bk = sh.foot.querySelector('[data-book]'), ch = sh.foot.querySelector('[data-coach]');
    if (bk) bk.onclick = async () => { const t = await askTime(); if (!t) return; const why = R.ptBookWhy(p, t); if (why) return N.toast(why, 'bad'); R.ptBook(p, t); N.toast('اتحدد ' + N.fdt(t), 'ok'); draw(); N.refresh(true); };
    if (ch) ch.onclick = () => N.menu(ch, R.coachesFor(m).filter(c => c.id !== p.coach).map(c => ({ l: R.uname(c.id), icon: 'award', fn: async () => { if (!(await N.confirm({ title: 'Change coach', icon: 'award', text: 'الحصص الفاضلة والمواعيد الجاية هتبقى مع ' + R.uname(c.id) + '. نصيب الكابتن اللي اتركن قبل كده بيفضل للكابتن القديم.', ok: 'غيّر' }))) return; R.ptCoach(p, c.id); N.toast('بقى مع ' + R.uname(c.id), 'ok'); draw(); N.refresh(true); } })));
  };
  sh.body.onclick = async e => {
    const mv = e.target.closest('[data-mv]'), cx = e.target.closest('[data-cx]'), un = e.target.closest('[data-ptundo]');
    if (mv) { const x = S().pt.find(y => y.id === mv.dataset.mv), t = await askTime(N.dk(x.at) + 'T' + new Date(x.at).toTimeString().slice(0, 5)); if (!t) return; const why = R.ptBookWhy(p, t, x.id); if (why && !/كل حصص/.test(why)) return N.toast(why, 'bad'); R.ptMove(x.id, t); N.toast('الميعاد بقى ' + N.fdt(t), 'ok'); }
    else if (cx) { if (!(await N.confirm({ title: 'Cancel session', icon: 'calendar', text: 'نلغي الميعاد؟ الحصة بتفضل في الباقة.', ok: 'الغي الميعاد' }))) return; R.ptCancel(cx.dataset.cx); N.toast('الميعاد اتلغى', 'info'); }
    else if (un) R.ptUndo(un.dataset.ptundo);
    else return;
    draw(); N.refresh(true);
  };
  draw();
};

/* ---------- coach: my day ---------- */
N.views.coach = {
  title: 'My day', perm: '@coach',
  render(el) {
    const me = N.me, dk = N.today(), mem = x => R.mem(x.m);
    const own = S().pt.filter(x => x.coach === me.id && mem(x));
    const sess = own.filter(x => N.today(x.at) === dk && x.st !== 'cxl').sort(N.by('at')), late = own.filter(x => x.st === 'plan' && N.today(x.at) < dk).sort(N.by('at')), next = own.filter(x => x.st === 'plan' && N.today(x.at) > dk).sort(N.by('at')).slice(0, 12);
    const cls = R.slotsOn(dk, me.b).filter(x => x.sl.coach === me.id && !x.cx);
    const packs = S().subs.filter(x => x.k === 'pt' && x.coach === me.id && x.st === 'ok' && x.e >= dk && mem(x));
    const moStart = N.parse(dk.slice(0, 8) + '01');
    const done = own.filter(x => x.st === 'done' && x.at >= moStart);
    N.set(el, h`${N.ph('My day', 'يومك يا ' + R.uname(me.id))}
      <div class="grid g3">${N.kpi({ l: 'Sessions today · حصص النهارده', v: sess.length, i: 0 })}${N.kpi({ l: 'Clients · عملاءك', v: packs.length, i: 1 })}${N.kpi({ l: 'This month · حصص الشهر', v: done.length, i: 2 })}</div>
      ${late.length ? h`<div class="card" style="margin-top:14px"><div class="card-h"><h3>Waiting to be closed <small>حصص فاتت ولسه ما سجّلتهاش</small></h3></div>${late.map(x => ptRow(x, true))}</div>` : ''}
      <div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h3>Personal training <small>البرايفت</small></h3></div>${sess.length ? sess.map(x => ptRow(x)) : h`<div class="card-b mut small">مفيش حصص النهارده</div>`}${next.length ? h`<div class="card-b lbl">Coming <small>الأيام الجاية</small></div>${next.map(x => ptRow(x, true))}` : ''}</div>
        <div class="card"><div class="card-h"><h3>My classes <small>كلاساتك</small></h3></div>${cls.length ? cls.map(x => h`<button class="li click" style="width:100%" data-d="${x.d}" data-s="${x.sl.id}"><span class="av s sq" style="background:${x.cls.color}">${ic('zap', 's')}</span><div class="grow" style="text-align:start"><div class="t1">${x.cls.ar} · ${N.fmin(x.sl.tm)}</div><div class="t2">${x.sl.room}</div></div>${ic('chev', 's')}</button>`) : h`<div class="card-b mut small">مفيش كلاسات النهارده</div>`}</div></div>
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Clients <small>عملاءك</small></h3></div><div class="list">${packs.map(p => { const m = R.mem(p.m); return h`<a class="li click" href="#/member/${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${m.goal || ''} · فاضل ${p.n - p.u} من ${p.n}${m.med && !R.private(m) ? ' · ' + m.med : ''}</div></div>${ic('chev', 's')}</a>`; })}</div></div>`);
    el.onclick = e => {
      if (ptClick(e)) return;
      const s = e.target.closest('[data-s]'); if (s) { const inst = R.slotsOn(s.dataset.d, me.b).find(x => x.sl.id === s.dataset.s); if (inst) slotSheet(inst); }
    };
  },
};

/* ---------- requests ----------
   One screen for every request: what they sent, where the member stands now, and what will happen when it is accepted. */
const LATE = 2 * N.HOUR;
const reqWhat = r => r.k === 'pay' && r.o ? (r.o.kind === 'due' ? 'سداد متأخر' : 'تجديد: ' + (r.o.lines || []).map(l => (R.plan(l.ref) || {}).ar || l.d).join(' + ')) : r.d;
const PM = { insta: 'إنستاباي', vf: 'فودافون كاش', desk: 'هيدفع في الاستقبال' };
let reqTab = 'open';
N.views.requests = {
  title: 'Requests', perm: 'checkin',
  render(el) {
    const all = S().reqs.filter(r => R.reqSee(r) && R.mem(r.m)), open = all.filter(r => r.st === 'new').sort(N.by('at')), closed = all.filter(r => r.st !== 'new').sort((a, b) => (b.at2 || b.at) - (a.at2 || a.at)).slice(0, 150);
    const L = reqTab === 'open' ? open : closed;
    N.set(el, h`${N.ph('Requests', 'طلبات الأعضاء وطلبات الاستقبال')}
      <div class="tabs" id="rqtabs">${[['open', 'Open', 'مستنية رد', open.length], ['closed', 'Closed', 'خلصت', '']].map(t => h`<button data-v="${t[0]}" class="${reqTab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}${t[3] !== '' ? ' · ' + t[3] : ''}</span></button>`)}</div>
      <div class="card" style="margin-top:14px"><div class="list">${L.map(r => { const m = R.mem(r.m), old = r.st === 'new' && N.now() - r.at > LATE; return h`<div class="li click" data-req="${r.id}">${N.av(m, 'm')}<div class="grow" style="min-width:0"><div class="t1">${m.name} <span class="tag ac">${R.REQ[r.k] || r.k}</span></div><div class="small ell" style="margin:3px 0">${reqWhat(r)}</div><div class="t2">${r.st === 'new' ? h`<span style="${old ? 'color:var(--bad);font-weight:700' : ''}">${N.ago(r.at)}</span>${r.src === 'desk' ? ' · من ' + R.uname(r.from) : ''}` : h`${r.st === 'done' ? 'خلص' : r.by === 'app' ? 'العضو سحبه' : 'اترفض'}${r.by === 'app' ? '' : ' · ' + R.uname(r.by)} · ${N.fdt(r.at2 || r.at)}${r.why || r.ans ? ' · ' + (r.why || r.ans) : ''}`}</div></div>${r.k === 'pay' && r.o ? h`<b class="num">${N.mt(r.o.tot)}</b>` : ''}${ic('chev', 's')}</div>`; })}${!L.length ? N.empty('phone', reqTab === 'open' ? 'مفيش طلبات مستنية' : 'لسه مفيش حاجة') : ''}</div></div>`);
    N.tabs(el.querySelector('#rqtabs'), v => { reqTab = v; N.render(); });
    el.onclick = e => { const x = e.target.closest('[data-req]'); if (x) N.openReq(x.dataset.req); };
  },
};
const NO_PAY = ['التحويل ما وصلش', 'صورة الإيصال مش واضحة', 'الإيصال ده اتستخدم قبل كده', 'التحويل راح لرقم غلط'];
/* refuse, always with a reason: the member reads it in the app */
const refuse = async (r, sh, opts) => {
  const why = await N.ask({ title: 'Decline', text: 'السبب هيظهر للعضو في الأبلكيشن', label: 'السبب', options: opts, ok: 'ارفض الطلب' }); if (!why) return;
  if (!R.reqEnd(r.id, 'no', { why })) return N.toast('الطلب ده اتقفل من جهاز تاني', 'warn');
  sh.close(); N.toast('الطلب اترفض، والسبب وصل للعضو', 'info'); N.refresh(true);
};
const reqHead = m => { const st = R.status(m); return h`<div class="row">${N.av(m, 'm')}<div class="grow"><div class="b">${m.name} <span class="mut">#${m.no}</span></div><div class="small mut">${N.phone(m)}${m.ban ? ' · موقوف: ' + m.ban.why : ''}</div></div>${N.stp(st)}</div>`; };
const nowPlan = m => { const st = R.status(m), s = st.sub; return s ? (R.plan(s.p) || {}).ar + ' · ' + (s.n != null ? 'فاضل ' + N.sess(Math.max(0, s.n - s.u)) + ' · ' : '') + (s.e < N.today() ? 'خلص ' : 'لحد ') + N.fd(s.e) : 'مفيش اشتراك'; };
N.openReq = id => {
  const r = S().reqs.find(x => x.id === id), m = r && R.mem(r.m); if (!m || !R.reqSee(r)) return N.toast('الطلب ده مش موجود', 'warn');
  if (r.st !== 'new') return N.sheet({ title: R.REQ[r.k], ar: m.name, icon: 'phone', body: h`${reqHead(m)}<div class="card pad" style="margin-top:14px"><b>${reqWhat(r)}</b><div class="small mut2" style="margin-top:8px">${r.st === 'done' ? 'خلص' : 'اتقفل'} · ${r.by === 'app' ? 'العضو سحبه' : R.uname(r.by)} · ${N.fdt(r.at2 || r.at)}</div>${r.why || r.ans ? h`<div style="margin-top:8px">${r.why || r.ans}</div>` : ''}${r.inv && R.ix().inv.get(r.inv) ? h`<div class="small mut2" style="margin-top:8px">فاتورة #${R.ix().inv.get(r.inv).no}</div>` : ''}</div>${r.o && r.o.proof ? h`<img src="${r.o.proof}" alt="الإيصال" style="width:100%;border-radius:12px;margin-top:14px">` : ''}`, foot: false });
  if (r.k === 'pay' && r.o) return payReq(r, m);
  if (r.k === 'freeze' && R.can('freeze')) {
    const sh = N.sheet({ title: 'Freeze request', ar: 'طلب تجميد · ' + m.name, icon: 'snow' });
    sh.set(h`${reqHead(m)}<div class="card pad" style="margin-top:14px"><b>${r.d}</b><div class="small mut2" style="margin-top:6px">${r.src === 'desk' ? 'طلبه ' + R.uname(r.from) : 'من الأبلكيشن'} · ${N.ago(r.at)}</div><div class="small mut2" style="margin-top:6px">اشتراكه: ${nowPlan(m)}</div></div>`, h`<button class="btn ghost" data-no>ارفض</button><span class="sp"></span><button class="btn pri" data-go>${ic('snow', 's')} راجع وجمّد</button>`);
    sh.foot.querySelector('[data-no]').onclick = () => refuse(r, sh, ['المدة أكبر من المسموح', 'محتاج إثبات']);
    sh.foot.querySelector('[data-go]').onclick = () => { sh.close(); N.freezeFlow(m, null, r); };
    return;
  }
  const kind = r.k === 'pt' ? 'pt' : r.k === 'program' ? 'program' : r.k === 'renew' ? 'renew' : 'talk';
  const sh = N.sheet({ title: R.REQ[r.k] === 'برايفت' ? 'Private request' : 'Request', ar: (R.REQ[r.k] || '') + ' · ' + m.name, icon: 'phone' });
  const cs = R.coachesFor(m);
  sh.set(h`${reqHead(m)}<div class="card pad" style="margin-top:14px"><b>${r.d}</b>${r.coach && R.user(r.coach) ? h`<div class="small mut2" style="margin-top:6px">الكابتن اللي عايزه: ${R.uname(r.coach)}</div>` : ''}<div class="small mut2" style="margin-top:6px">${N.ago(r.at)} · اشتراكه: ${nowPlan(m)}</div></div>
    ${R.can('member_phone') ? h`<div class="row" style="gap:8px;margin-top:12px"><a class="btn" href="tel:${m.ph}">${ic('call', 's')} اتصل</a><button class="btn" data-wa>${ic('wa', 's')} واتساب</button></div>` : ''}
    ${kind === 'pt' ? h`<div class="banner ac" style="margin-top:14px">${ic('info')}<span>كلّمه واتفقوا على الباقة والكابتن. لما يدفع، سجّل البيع من هنا والطلب بيتقفل لوحده</span></div>` : ''}
    ${kind === 'program' ? h`<div class="field" style="margin-top:14px"><label>Coach <small>مين الكابتن اللي هيعمله البرنامج</small></label><select class="inp" data-coach><option value="">اختار الكابتن</option>${cs.map(c => h`<option value="${c.id}">${R.uname(c.id)}</option>`)}</select></div>` : ''}
    ${kind === 'talk' ? h`<div class="field" style="margin-top:14px"><label>Your answer <small>الرد هيظهر للعضو في الأبلكيشن</small></label><textarea class="inp" data-ans maxlength="300" placeholder="${r.k === 'issue' ? 'مثلاً: شكراً إنك بلّغتنا، واتصلحت النهارده' : ''}"></textarea></div>` : ''}`,
    h`<button class="btn ghost" data-no>${kind === 'pt' ? 'مش هيكمّل' : 'ارفض'}</button><span class="sp"></span><button class="btn pri" data-go>${kind === 'pt' ? 'سجّل باقة البرايفت' : kind === 'program' ? 'ابعته للكابتن' : kind === 'renew' ? 'افتح التجديد' : 'ابعت الرد واقفل'}</button>`);
  const wa = sh.body.querySelector('[data-wa]'); if (wa) wa.onclick = () => N.sendWa(m, 'أهلاً يا ' + m.name.split(' ')[0] + '، بخصوص طلبك (' + (R.REQ[r.k] || '') + '): ', null);
  sh.foot.querySelector('[data-no]').onclick = () => refuse(r, sh, kind === 'pt' ? ['اتكلمنا ومش هيكمّل دلوقتي', 'ما ردّش على التليفون'] : ['محتاج يجي الاستقبال']);
  sh.foot.querySelector('[data-go]').onclick = () => {
    if (kind === 'renew' || kind === 'pt') {
      const p = kind === 'pt' ? ptPlan() : null; if (kind === 'pt' && !p) return N.toast('مفيش باقة برايفت متاحة', 'warn');
      sh.close(); return N.renew(m, p && p.id, () => R.reqEnd(r.id, 'done'));
    }
    const c = kind === 'program' && sh.body.querySelector('[data-coach]').value, ans = kind === 'talk' && sh.body.querySelector('[data-ans]').value.trim();
    if (kind === 'program' && !c) return N.toast('اختار الكابتن', 'bad');
    if (kind === 'talk' && (!ans || ans.length < 2)) return N.toast('اكتب الرد', 'bad');
    const okd = R.reqEnd(r.id, 'done', c ? { to: c, ans: R.uname(c) + ' هيجهزلك البرنامج' } : { ans });
    sh.close(); N.toast(okd ? (c ? 'الطلب راح لـ' + R.uname(c) : 'الرد وصل للعضو') : 'الطلب ده اتقفل من جهاز تاني', okd ? 'ok' : 'warn'); N.refresh(true);
  };
};
/* money sent from the app: the receipt, what it buys, and how much really arrived */
const payReq = (r, m) => {
  const o = r.o, due = o.kind === 'due', chk = R.checkAppOrder(o, m, r.at);
  const l0 = (o.lines || []).find(l => ['sub', 'pt', 'cls'].includes(l.k)), pl = l0 && R.plan(l0.ref);
  if (!due && !pl) return N.toast('الباقة اللي في الطلب مش موجودة', 'bad');
  const build = () => {
    if (due) { const b = R.balance(R.mem(m.id)); return { tot: Math.min(b.due, o.tot) || b.due, lines: null, bal: b }; }
    const mm = R.mem(m.id), q = R.quote({ plan: pl.id, m: mm }), L = q.lines.map(l => Object.assign({}, l)), s = L.find(l => l.k === 'sub');
    if (R.priceOk(pl, l0.t, r.at)) { s.p = l0.t; s.t = l0.t; }
    s.start = ['time', 'sess'].includes(pl.k) ? R.startFor(mm) : N.dk(N.now()); if (pl.k === 'cls') s.k = 'cls';
    return { lines: L, tot: N.sum(L, l => l.t), start: s.start, end: N.addD(s.start, pl.days - 1) };
  };
  let b = build(), got = '', mt = ['insta', 'vf'].includes(o.mt) ? o.mt : 'cash', dd = N.addD(N.today(), 7), saving = false; const who = N.me.id;
  const warn = () => {
    const w = [], proof = o.proof && S().reqs.find(x => x.id !== r.id && x.o && x.o.proof === o.proof);
    if (m.ban) w.push(['bad', 'العضو موقوف: ' + m.ban.why]);
    if (!chk.ok) w.push(['bad', chk.why]);
    if (proof) w.push(['bad', 'نفس صورة الإيصال اتبعتت قبل كده في طلب ' + N.fd(proof.at)]);
    if (!o.proof && o.mt !== 'desk') w.push(['warn', 'مفيش صورة إيصال']);
    const since = R.invsOf(m).find(i => i.st !== 'void' && i.at > r.at); if (since && !due) w.push(['bad', 'اتعمله بيع بعد ما بعت الطلب: ' + since.lines.map(l => l.d).join(' + ') + ' (فاتورة #' + since.no + ')']);
    const other = S().reqs.filter(x => x.id !== r.id && x.m === m.id && x.k === 'pay' && x.st === 'new').length; if (other) w.push(['warn', 'عنده ' + (other === 1 ? 'طلب دفع تاني مفتوح' : other + ' طلبات دفع تانية مفتوحة')]);
    if (due && !R.balance(m).due) w.push(['bad', 'مفيش عليه فلوس دلوقتي. المتأخر اتحصّل خلاص']);
    return w;
  };
  const sh = N.sheet({ title: 'Review payment', ar: 'راجع الطلب · ' + m.name, icon: 'receipt', wide: true });
  const paint = () => {
    const a = Math.round(+got || 0), left = Math.max(0, b.tot - a), over = Math.max(0, a - b.tot);
    N.set(sh.body.querySelector('[data-diff]'), a && left ? h`<div class="banner warn" style="margin-top:12px">${ic('alert')}<span>ناقص ${N.mt(left)}. هيتسجل متأخر على العضو</span><input class="inp" type="date" data-dd value="${dd}" aria-label="ميعاد السداد" style="max-width:170px"></div>` : over ? h`<div class="banner warn" style="margin-top:12px">${ic('alert')}<span>زيادة ${N.mt(over)}. هيتسجل ${N.mt(b.tot)} بس، والزيادة ترجع للعضو</span></div>` : '');
    const x = sh.body.querySelector('[data-dd]'); if (x) x.onchange = () => { dd = x.value >= N.today() ? x.value : dd; };
    sh.foot.querySelector('[data-go] span').textContent = a ? 'سجّل ' + N.mt(Math.min(a, b.tot)) : 'اكتب المبلغ اللي وصل';
  };
  const draw = () => {
    const W = warn();
    sh.set(h`${reqHead(m)}
      ${W.map(x => h`<div class="banner ${x[0]}" style="margin:12px 0 0">${ic('alert')}<span>${x[1]}</span></div>`)}
      <div class="grid g2" style="margin-top:14px;gap:14px;align-items:start">
        <div class="col" style="gap:12px"><div class="card"><div class="li"><div class="grow"><div class="t2">دلوقتي</div><div class="t1">${nowPlan(m)}</div></div></div>
          ${due ? h`<div class="li"><div class="grow"><div class="t2">عليه</div><div class="t1">${b.bal.open.map(i => 'فاتورة #' + i.no + ' · ' + N.mt(R.due(i))).join('، ') || 'مفيش'}</div></div></div>` : h`<div class="li"><div class="grow"><div class="t2">بعد التسجيل</div><div class="t1">${pl.ar}</div><div class="small">من ${N.fd(b.start, true)} لحد ${N.fd(b.end, true)}</div></div></div>${b.lines.length > 1 ? b.lines.map(l => h`<div class="li"><div class="grow small">${l.d}</div><span class="num small">${N.fmt(l.t)}</span></div>`) : ''}`}
          <div class="li"><div class="grow b">المطلوب</div><b class="num" style="font-size:20px">${N.mt(b.tot)}</b></div></div>
          <div class="fgrid"><div class="field"><label>Received <small>المبلغ اللي وصل فعلًا</small></label><input class="inp num" data-got inputmode="numeric" value="${got}" placeholder="${b.tot}" data-live="1"><button type="button" class="btn sm" data-full style="margin-top:6px">وصل كامل ${N.mt(b.tot)}</button></div>
          <div class="field"><label>Method <small>وصل إزاي</small></label><select class="inp" data-mt>${Object.entries(R.METHODS).map(([k, v]) => h`<option value="${k}" ${k === mt ? N.raw('selected') : ''}>${v[1]}</option>`)}</select></div></div>
          <div data-diff></div></div>
        <div class="card pad" style="text-align:center"><div class="lbl" style="margin-bottom:8px">Receipt <small>إيصال التحويل · ${PM[o.mt] || ''}</small></div>${o.proof ? h`<a href="${o.proof}" data-big><img src="${o.proof}" alt="الإيصال" style="width:100%;max-height:60vh;object-fit:contain;border-radius:10px;cursor:zoom-in"></a>` : h`<div class="mut" style="padding:30px 0">مفيش صورة</div>`}<div class="small mut2" style="margin-top:8px">اتبعت ${N.fdt(r.at)}</div></div></div>`,
      h`<button class="btn ghost" data-no>ارفض</button><button class="btn" data-wa>${ic('wa', 's')} كلّمه</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('check')}<span></span></button>`);
    const $ = s => sh.body.querySelector(s), g = $('[data-got]');
    g.oninput = () => { got = N.latin(g.value).replace(/\D/g, ''); paint(); };
    $('[data-full]').onclick = () => { got = String(b.tot); g.value = got; paint(); };
    $('[data-mt]').onchange = e => { mt = e.target.value; };
    const big = $('[data-big]'); if (big) big.onclick = e => { e.preventDefault(); N.modal({ wide: true, body: h`<img src="${o.proof}" alt="الإيصال" style="width:100%;border-radius:12px">` }); };
    sh.foot.querySelector('[data-wa]').onclick = () => N.sendWa(m, 'أهلاً يا ' + m.name.split(' ')[0] + '، بخصوص التحويل اللي بعته على الأبلكيشن: ', null);
    sh.foot.querySelector('[data-no]').onclick = () => refuse(r, sh, NO_PAY);
    sh.foot.querySelector('[data-go]').onclick = go;
    paint();
  };
  const go = async () => {
    if (saving) return;
    if (N.me.id !== who || !R.can('sell')) return N.toast('تسجيل الفلوس محتاج صلاحية البيع', 'bad');
    const fresh = S().reqs.find(x => x.id === r.id); if (!fresh || fresh.st !== 'new') { sh.close(); N.refresh(true); return N.toast('الطلب ده اتقفل ' + (fresh && fresh.by !== 'app' ? 'بواسطة ' + R.uname(fresh.by) : 'أو العضو سحبه'), 'warn'); }
    const a = Math.round(+got || 0); if (!(a > 0)) { sh.body.querySelector('[data-got]').focus(); return N.toast('اكتب المبلغ اللي وصل فعلًا', 'bad'); }
    if (m.ban) return N.toast('العضو موقوف. شيل الإيقاف الأول أو ارفض الطلب', 'bad');
    if (!due && !pl.on) return N.toast('الباقة دي اتوقفت. ارفض الطلب أو بيعله باقة تانية', 'bad');
    if (!due && pl.tag === 'student' && !R.isStudent(m)) return N.toast('باقة طلبة والعضو مش متعلّم عليه طالب. علّم عليه الأول أو ارفض', 'bad');
    const nb = build(); if (nb.tot !== b.tot || nb.start !== b.start) { b = nb; draw(); return N.toast('حاجة اتغيّرت عند العضو. راجع الأرقام وسجّل تاني', 'info'); }
    if (warn().some(x => x[0] === 'bad') && !(await N.confirm({ title: 'Check first', icon: 'alert', tone: 'bad', text: warn().filter(x => x[0] === 'bad').map(x => x[1]).join('. ') + '. متأكد إنك تسجّل؟', ok: 'سجّل برضه' }))) return;
    saving = true;
    const take = Math.min(a, b.tot), over = a - take;
    if (due) {
      const res = R.collect(R.mem(m.id), take, mt, { key: r.id, req: r.id }); sh.close(); N.refresh(true);
      return N.toast(res.a ? 'اتحصّل ' + N.mt(res.a) + ' من ' + m.name + (over ? '. الزيادة ' + N.mt(over) + ' ترجعله' : '') : 'المتأخر ده اتحصّل خلاص. ما اتسجلش حاجة', res.a ? 'ok' : 'warn');
    }
    const res = R.sell({ m: R.mem(m.id), lines: b.lines, tot: b.tot, pays: [{ a: take, mt }], dd: take < b.tot ? dd : null, note: 'طلب من الأبلكيشن' + (over ? ' · وصل زيادة ' + N.mt(over) : ''), key: r.id, req: r.id });
    sh.close(); N.refresh(true); const s = res.subs[0];
    N.toast(res.dup ? 'الطلب ده اتسجل قبل كده' : pl.ar + ' اتسجل لـ' + m.name.split(' ')[0] + (s ? ' لحد ' + N.fd(s.e) : '') + (over ? '. الزيادة ' + N.mt(over) + ' ترجعله' : ''), res.dup ? 'warn' : 'ok', { l: 'واتساب', fn: () => N.sendWa(m, 'أهلاً يا ' + m.name.split(' ')[0] + '، اشتراكك (' + pl.ar + ') اتسجل' + (s ? ' من ' + N.fd(s.s) + ' لحد ' + N.fd(s.e) : '') + '. رقم الفاتورة ' + res.inv.no + '.', null) });
  };
  draw();
};
/* a new request makes a sound and says who sent it, whatever page is open */
let known = null;
N.store.on('change', () => {
  if (!N.me || !S() || !S().reqs || !R.can('checkin')) { known = null; return; }
  const now = R.reqOpen().filter(r => r.src !== 'desk' || R.can('freeze'));
  if (known) { const fresh = now.filter(r => !known.has(r.id) && N.now() - r.at < N.DAY && r.from !== N.me.id); if (fresh.length) { const r = fresh[0], m = R.mem(r.m); if (m) { N.sound.play('ok'); N.toast('طلب ' + (R.REQ[r.k] || '') + ' من ' + m.name + (r.o ? ' · ' + N.mt(r.o.tot) : ''), 'info', { l: 'افتحه', fn: () => N.openReq(r.id) }); } } }
  known = new Set(now.map(r => r.id));
});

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
      tpl: () => h`<div class="banner ac">${ic('info')}<span>المتغيرات: {name} {full} {no} {gym} {plan} {end} {days} {amount} {due} {phone}</span></div>${S().tpls.filter(t => !['class', 'classcxl'].includes(t.k)).map(t => h`<div class="card pad" style="margin-bottom:10px"><div class="row"><b class="grow">${t.n}</b><span class="tag en">${t.k}</span></div><textarea class="inp" data-tpl="${t.id}" style="margin-top:10px;min-height:70px">${t.t}</textarea></div>`)}`,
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
    el.onchange = e => { const t = e.target.closest('[data-tpl]'); if (!t) return; N.tx(s => { const x = s.tpls.find(y => y.id === t.dataset.tpl); const was = x.t; x.t = t.value; N.audit.add(s, 'template.edit', 'template', x.id, x.n, { before: { t: was }, after: { t: x.t } }); }); N.toast('القالب اتحفظ', 'ok'); };
  },
};
})();
