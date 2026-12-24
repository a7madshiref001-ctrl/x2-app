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
/* who has to be told after a change: one ready WhatsApp message each */
const tellSheet = (r, cls) => {
  const L = [...r.gone.map(y => ({ y, gone: true })), ...r.moved.map(y => ({ y }))]; if (!L.length) return;
  const now = r.now, sh = N.sheet({ title: 'Tell members', ar: r.gone.length ? N.ppl(L.length) + ' حجزهم اتلغى ورجعلهم' : N.ppl(L.length) + ' حجزهم زي ما هو والساعة اتغيّرت', icon: 'wa' });
  const text = o => { const m = R.mem(o.y.m), d = N.WD[N.wd(o.y.d)] + ' ' + N.fd(o.y.d); return 'أهلاً يا ' + m.name.split(' ')[0] + '، كلاس ' + cls.ar + ' يوم ' + d + (o.gone ? ' الساعة ' + N.fmin(r.was.tm) + ' اتلغى والحجز رجعلك. تقدر تحجز ميعاد تاني من الأبلكيشن أو الاستقبال.' : ' بقى الساعة ' + N.fmin(now.tm) + ' بدل ' + N.fmin(r.was.tm) + '. حجزك زي ما هو.'); };
  sh.set(h`<div class="card"><div class="list">${L.map((o, i) => { const m = R.mem(o.y.m); return m ? h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${N.WD[N.wd(o.y.d)]} ${N.fd(o.y.d)}${o.y.st === 'wait' ? ' · كان في الانتظار' : ''}</div></div><button class="btn sm pri" data-w="${i}">${ic('wa', 's')} ابعت</button></div>` : ''; })}</div></div>`, h`<span class="sp"></span><button class="btn" data-x2>تمام</button>`);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.body.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const o = L[+b.dataset.w]; N.sendWa(R.mem(o.y.m), text(o), 'class'); b.outerHTML = String(N.pill('ok', 'اتفتحت')); };
};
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
  const effect = () => {
    if (n || !(d.tm >= 0)) return [];
    const x = row(d.dws[0]), from = R.slotFrom(sl, x), L = R.slotAhead(sl.id, from), out = [];
    if (L.length && (x.c !== sl.c || x.dw !== sl.dw || x.fl !== sl.fl)) out.push(N.ppl(L.length) + ' حاجزين جاي: حجزهم هيتلغى ويرجعلهم، وهتلاقي رسالة جاهزة لكل واحد');
    else if (L.length && x.tm !== sl.tm) out.push(N.ppl(L.length) + ' حاجزين جاي: حجزهم هيفضل على الساعة الجديدة، وهتلاقي رسالة جاهزة لكل واحد');
    if (x.cap < sl.cap && L.length) { const c = {}; L.filter(y => y.st === 'in').forEach(y => c[y.d] = (c[y.d] || 0) + 1); if (Object.values(c).some(v => v > x.cap)) out.push('فيه يوم حاجز فيه أكتر من ' + x.cap + '. الحاجزين هيفضلوا، ومحدش جديد هيحجز'); }
    return out;
  };
  const notes = () => { read(); const w = d.tm >= 0 && d.dur > 0 && d.coach ? [...new Set(d.dws.flatMap(dw => R.slotWarn(row(dw), sl && sl.id)))] : [], ef = effect(); N.set(sh.body.querySelector('[data-notes]'), h`${w.map(x => h`<div class="banner warn">${ic('alert')}<span>${x}</span></div>`)}${ef.map(x => h`<div class="banner ac">${ic('info')}<span>${x}</span></div>`)}`); return w; };
  const draw = () => {
    const cs = S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === b) && (R.myFl(u) === d.fl || u.id === d.coach && sl && u.id === sl.coach && d.fl === sl.fl));
    if (!cs.some(u => u.id === d.coach)) d.coach = '';
    sh.set(h`<form class="fgrid"><div class="field full"><label>Class <small>الكلاس</small></label><select class="inp" name="c">${types.map(c => h`<option value="${c.id}" ${c.id === d.c ? N.raw('selected') : ''}>${c.ar} · ${c.en}</option>`)}</select></div>
      <div class="field full"><label>Floor <small>الدور</small></label><div class="chips">${R.floors(b).map(x => h`<button type="button" class="chip ${x.id === d.fl ? 'on' : ''}" data-fl="${x.id}">${x.ar}</button>`)}</div></div>
      <div class="field full"><label>${n ? 'Days' : 'Day'} <small>${n ? 'اختار يوم أو أكتر' : 'اليوم'}</small></label><div class="chips">${WEEK.map(w => h`<button type="button" class="chip ${d.dws.includes(w) ? 'on' : ''}" data-dw="${w}">${N.WD[w]}</button>`)}</div></div>
      <div class="field"><label>Time <small>الساعة</small></label><input class="inp num" type="time" name="tm" value="${d.tm >= 0 ? hhmm(d.tm) : ''}"></div><div class="field"><label>Minutes <small>المدة بالدقايق</small></label><input class="inp num" name="dur" inputmode="numeric" value="${d.dur || ''}"></div>
      <div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" name="coach"><option value="">اختار</option>${cs.map(u => h`<option value="${u.id}" ${u.id === d.coach ? N.raw('selected') : ''}>${R.uname(u.id)}</option>`)}</select></div><div class="field"><label>Places <small>كام واحد يحجز</small></label><input class="inp num" name="cap" inputmode="numeric" value="${d.cap || ''}"></div>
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
    if (!(d.cap >= 1 && d.cap <= 200)) return N.toast('اكتب كام واحد يحجز', 'bad');
    const ef = effect();
    busy = true; const go = !(w.length || ef.length) || await N.confirm({ title: 'Save class', icon: 'alert', text: [...w, ...ef].join('. ') + '. أحفظ؟', ok: 'احفظ', no: 'رجوع' }); busy = false; if (!go) return;
    let r = null;
    if (n) { const { dw, ...x } = row(0); R.addSlots(x, d.dws); N.toast(d.dws.length > 1 ? 'الكلاسات نزلت في الجدول' : 'الكلاس نزل في الجدول', 'ok'); }
    else { const x = row(d.dws[0]); r = R.editSlot(sl.id, x); if (!r) return N.toast('الكلاس ده اتغيّر من جهاز تاني. افتحه من الجدول تاني', 'bad'); r.now = x; N.toast(r.from ? 'اتعدّل من ' + N.fd(r.from) : 'مفيش حاجة اتغيّرت', 'ok'); }
    sh.close(); done && done(); N.render(); if (r) setTimeout(() => tellSheet(r, R.cls(r.was ? r.was.c : sl.c)), 450);
  };
  const remove = async () => {
    const L = R.slotAhead(sl.id, R.slotFrom(sl));
    if (!(await N.confirm({ title: 'Remove class', icon: 'trash', tone: 'bad', text: R.cls(sl.c).ar + ' ' + N.WD[sl.dw] + ' ' + N.fmin(sl.tm) + ' هيتشال من كل الأسابيع الجاية.' + (L.length ? ' ' + N.ppl(L.length) + ' حاجزين، حجزهم هيتلغى ويرجعلهم.' : '') + ' اللي فات بيفضل محفوظ.', ok: 'شيله' }))) return;
    const r = R.delSlot(sl.id); if (!r) return N.toast('الكلاس ده اتغيّر من جهاز تاني. افتحه من الجدول تاني', 'bad');
    sh.close(); done && done(); N.toast('اتشال من الجدول', 'ok'); N.render(); setTimeout(() => tellSheet(r, R.cls(r.was.c)), 450);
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
      h`${R.can('classes') && !inst.sl.off ? h`<button class="btn pri" data-edit>${ic('edit', 's')} عدّل الكلاس</button>` : ''}${R.can('classes') && !past && !inst.cx ? h`<button class="btn line-bad" data-cancel>${ic('ban', 's')} الغِ يوم ${N.fd(inst.d)} بس</button>` : ''}<span class="sp"></span><button class="btn" data-close2>تمام</button>`);
    const pk = sh.body.querySelector('[data-pick]');
    if (pk) memberPicker(pk, m => { const err = R.canBook(m, inst); if (err) return N.toast(err, 'warn'); const b = R.book(m, inst); N.toast(b.st === 'wait' ? m.name + ' في الانتظار' : m.name + ' اتحجز', b.st === 'wait' ? 'warn' : 'ok'); draw(); });
    sh.foot.querySelector('[data-close2]').onclick = () => sh.close();
    const eb = sh.foot.querySelector('[data-edit]'); if (eb) eb.onclick = () => { sh.close(); slotEdit(R.slot(inst.sl.id)); };
    const cb = sh.foot.querySelector('[data-cancel]');
    if (cb) cb.onclick = async () => {
      const why = await N.ask({ title: 'Cancel class', text: inst.in.length + ' حاجزين هيتلغى حجزهم وهيترجعلهم', label: 'السبب', options: ['الكابتن تعبان', 'مشكلة في الاستوديو', 'عدد قليل'] }); if (!why) return;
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
    el.onchange = e => { const t = e.target.closest('[data-tpl]'); if (!t) return; N.tx(s => { const x = s.tpls.find(y => y.id === t.dataset.tpl); const was = x.t; x.t = t.value; N.audit.add(s, 'template.edit', 'template', x.id, x.n, { before: { t: was }, after: { t: x.t } }); }); N.toast('القالب اتحفظ', 'ok'); };
  },
};
})();
