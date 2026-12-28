/* X2 front desk — one box, one verdict, one button */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
let cur = null; // { m, ev, done, rec }
let clearT = null, seen = new Set();

const VH = {
  ok: ['Welcome', 'اتفضل، كله تمام', 'check'],
  warn: ['Allowed, with a note', 'يدخل، بس فيه ملاحظة', 'alert'],
  deny: ['Not allowed', 'مش هينفع يدخل دلوقتي', 'x'],
};

const clsPack = m => R.subsOf(m).find(x => x.k === 'cls' && x.st === 'ok' && R.begun(x, N.today()) && x.e >= N.today() && x.u < x.n);
const verdictHtml = () => {
  if (!cur) return '';
  if (cur.bad) return h`<div class="verdict deny enter"><div class="vh"><span class="vi">${ic('x', 'l')}</span><div><b>Rejected code</b><small>${cur.bad}</small></div></div>${cur.m ? h`<div class="reasons" style="padding-top:16px"><div class="reason deny">${ic('shield', 's')}<span>الكود ده متسجل على ${cur.m.name} #${cur.m.no}. اتسجلت محاولة في السجل</span></div></div>` : ''}<div class="vf"><button class="btn" data-clear>اقفل</button></div></div>`;
  const { m, ev, done } = cur, st = ev.st, sub = ev.sub;
  const v = done ? 'ok' : ev.v;
  const L = sub ? R.left(sub) : null, p = sub ? R.plan(sub.p) : null;
  const total = sub ? (sub.n != null ? sub.n : N.diffD(sub.s, sub.e) + 1) : 1;
  const left = L ? (sub.n != null ? Math.max(0, L.sess) : Math.max(0, L.days)) : 0;
  const ringColor = st.tone === 'ok' ? 'var(--ok)' : st.tone === 'warn' ? '#E19200' : st.tone === 'vio' ? 'var(--vio)' : 'var(--bad)';
  const visitsMo = R.visitsSince(m, N.bdStart() - 30 * N.DAY);
  const li = R.lastIn(m);
  const bal = R.balance(m);
  const pk = clsPack(m);
  const primaryFix = ev.reasons.find(r => r.lv === 'deny' && r.fix);
  const head = done ? ['Checked in', 'اتسجّل ' + N.ft(done.t) + (done.ov ? ' · استثنائي' : '') + ' · ودّيه ' + R.door(m), 'check'] : VH[ev.v];
  return h`<div class="verdict ${v} enter" data-v>
    <div class="vh"><span class="wash"></span><span class="vi">${done ? h`<svg class="ic l check-draw" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>` : ic(head[2], 'l')}</span><div class="grow"><b>${head[0]}</b><small>${head[1]}</small></div>${done ? h`<button class="btn sm" style="background:rgba(255,255,255,.16);color:#fff;border-color:transparent" data-undo>تراجع</button>` : ''}</div>
    <div class="vb">${N.av(m, innerWidth < 720 ? 'l' : 'xl')}
      <div style="min-width:0"><h2 class="nm">${m.name}</h2><div class="row w" style="gap:6px;margin-top:6px"><span class="tag">#${m.no}</span>${N.stp(st)}${N.flp(R.floorOf(m), true)}${p ? h`<span class="tag" style="background:${p.color}1a;color:${p.color}">${p.ar}</span>` : ''}${(m.tags || []).includes('student') ? h`<span class="tag ac">طالب</span>` : ''}</div>
        <div class="facts"><span>${ic('phone', 's')}${N.phone(m)}</span>${m.dob ? h`<span>${N.age(m.dob)} سنة</span>` : ''}<span>${ic('calendar', 's')}${sub ? 'لحد ' + N.fd(sub.e) : 'مفيش اشتراك'}</span><span>${ic('pulse', 's')}${N.pl(visitsMo, 'زيارة', 'زيارتين', 'زيارات', 'زيارة')} في 30 يوم</span>${li ? h`<span>${ic('history', 's')}آخر مرة ${N.ago(li.t)}</span>` : ''}${bal.due ? h`<span style="color:var(--bad);font-weight:700">${ic('wallet', 's')}عليه ${N.mt(bal.due)}</span>` : ''}</div></div>
      ${sub ? N.ring(total ? left / total : 0, { size: innerWidth < 720 ? 78 : 112, sw: innerWidth < 720 ? 7 : 10, color: ringColor, center: h`<div style="font:800 ${innerWidth < 720 ? 20 : 28}px CG">${left}</div><div class="tiny mut">${sub.n != null ? 'حصة' : 'يوم'}${innerWidth < 720 ? '' : ' من ' + total}</div>` }) : ''}</div>
    ${ev.reasons.length && !done ? h`<div class="reasons">${ev.reasons.map((r, i) => h`<div class="reason ${r.lv}">${ic(r.lv === 'deny' ? 'ban' : r.lv === 'warn' ? 'alert' : r.lv === 'ok' ? 'gift' : 'info', 's')}<span>${r.t}</span>${r.fix && !(primaryFix === r) ? h`<button class="btn sm" data-fix="${i}">${r.fix.l}</button>` : ''}</div>`)}</div>` : ''}
    <div class="vf">
      ${done ? h`<button class="btn" data-clear>${ic('check', 's')} التالي <span class="kbd">Esc</span></button>` :
        ev.v === 'deny' ? h`${primaryFix ? h`<button class="btn pri lg" data-fix="${ev.reasons.indexOf(primaryFix)}">${primaryFix.fix.l}</button>` : ''}<button class="btn line-bad" data-ov>${ic('shield', 's')} دخول استثنائي</button>` :
        h`<button class="btn ok lg go" data-in>${ic('in')} سجّل الدخول <span class="kbd">Enter</span></button>`}
      <button class="btn" data-a="renew">${ic('renew', 's')} تجديد</button>
      ${pk ? h`<button class="btn" data-cls>${ic('zap', 's')} حضر كلاس</button>` : ''}
      ${bal.due ? h`<button class="btn" data-a="pay">${ic('cash', 's')} ادفع ${N.fmt(bal.due)}</button>` : ''}
      <button class="btn" data-a="profile">${ic('user', 's')} الملف</button>
      <button class="btn icon" data-more aria-label="المزيد">${ic('more')}</button>
      <span class="sp"></span><button class="btn ghost icon" data-clear aria-label="اقفل">${ic('x')}</button>
    </div></div>`;
};

N.deskOpen = (m, o = {}) => {
  if (!m) return;
  clearTimeout(clearT);
  const ev = R.evaluate(m, { b: N.branchId });
  cur = { m, ev, done: null };
  paintVerdict();
  if (o.auto && (ev.v === 'ok' || (ev.v === 'warn' && (o.auto === 'force' || !ev.reasons.some(r => r.lv === 'warn' && ['passback', 'floor', 'gender', 'closed'].includes(r.k)))))) setTimeout(() => doCheckin(), 380);
};
N.deskDone = (m, rec) => {
  cur = { m: R.mem(m.id), ev: R.evaluate(m, { b: N.branchId }), done: rec };
  paintVerdict(true);
};
const paintVerdict = (celebrate) => {
  const box = N.$('#vbox'); if (!box) return;
  N.set(box, verdictHtml());
  N.animRings(box);
  N.$('#today').hidden = !!cur;
  if (celebrate) {
    const w = box.querySelector('.wash'), btn = box.querySelector('.vh .vi');
    if (w && btn) { const r = btn.getBoundingClientRect(), pr = box.querySelector('.vh').getBoundingClientRect(); w.style.left = (r.left - pr.left) + 'px'; w.style.top = (r.top - pr.top) + 'px'; w.classList.add('go'); }
    clearTimeout(clearT); clearT = setTimeout(() => { if (cur && cur.done) clear(); }, (S().settings.rules.clearAfter || 9) * 1000);
  }
};
const clear = () => { cur = null; clearTimeout(clearT); const box = N.$('#vbox'); if (box) N.set(box, ''); const t = N.$('#today'); if (t) t.hidden = false; const i = N.$('#scan'); if (i) { i.value = ''; i.focus(); } live(); };
const doCheckin = () => {
  if (!cur || cur.done || cur.ev.v === 'deny') return;
  const rec = R.checkin(cur.m, { ev: cur.ev, b: N.branchId });
  const sub = cur.ev.sub; const left = sub && sub.n != null ? (R.ix().sub.get(sub.id).n - R.ix().sub.get(sub.id).u) : null;
  N.toast(cur.m.name.split(' ')[0] + ' دخل' + (left != null ? ' · فاضل ' + N.sess(left) : '') + ' · ' + R.door(cur.m).split(' · ')[0], 'ok', { l: 'تراجع', fn: () => undo(rec.id) });
  N.deskDone(cur.m, rec);
  if (navigator.vibrate) navigator.vibrate(30);
  live();
};
const undo = id => { R.undoCheckin(id); N.toast('اتلغى تسجيل الدخول والحصة رجعت', 'info'); if (cur && cur.done && cur.done.id === id) N.deskOpen(R.mem(cur.m.id)); live(); };

const handleCode = async raw => {
  const r = await R.readCode(raw);
  if (r.err) {
    cur = { bad: r.err, m: r.m }; paintVerdict(); N.sound.play('deny');
    N.tx(s => N.audit.add(s, 'scan.reject', 'member', r.m ? r.m.id : null, r.err + (r.m ? ' · ' + r.m.name : ''), { code: String(raw).slice(0, 24) }));
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    return;
  }
  if (r.u) { const x = R.staffScan(r.u, { b: N.branchId }); N.sound.play('ok'); N.toast(r.u.name + ' · ' + R.staffScanText(x), 'ok'); return; }   // the team's attendance
  N.deskOpen(r.m, { auto: S().settings.rules.autoScan });
  if (cur.ev.v === 'deny') N.sound.play('deny'); else if (S().settings.rules.autoScan) N.sound.play('ok');
};

/* ---------- panels that refresh live ---------- */
N.deskFl = null;
const dfl = () => N.deskFl || R.myFl();
const floorCard = (fl, i) => { const f = R.floor(fl), ins = R.inside(N.branchId, N.now(), fl).length, cap = f.cap, r = ins / cap; return h`<div class="card kpi rise floor-card ${fl}" style="--i:${i}"><div class="k-l">${N.flp(fl)} <span class="mut">${f.loc}</span></div><div class="row" style="align-items:baseline;gap:6px"><span class="big num" data-count="${ins}">${ins}</span><span class="mut small">جوّه من ${cap}</span></div><div class="bar ${r > .85 ? 'bad' : r > .6 ? 'warn' : 'ok'}" style="margin-top:8px"><i style="width:${Math.min(100, r * 100).toFixed(0)}%"></i></div><div class="k-s" style="margin-top:6px">${R.todayIns(N.branchId, fl).length} دخلوا النهارده</div></div>`; };
const kpis = () => {
  const fl = dfl();
  const b = N.branchId, ins = R.inside(b, N.now(), fl), today = R.todayIns(b, fl), mine = R.byPerson(b, N.sod(N.now())).find(x => x.u === N.me.id);
  const exp = S().members.filter(m => m.b === b && !m.arch && (fl === 'all' || R.floorOf(m) === fl)).filter(m => { const st = R.status(m); return st.k === 'expiring' && st.left.days <= 3; }).length;
  const cap = R.branch(b).cap;
  return h`<div class="grid g4">
    ${fl === 'all' ? h`${floorCard('m', 0)}${floorCard('f', 1)}` : h`${floorCard(fl, 0)}${N.kpi({ l: h`${ic('in', 's')} Check-ins · دخلوا النهارده`, v: today.length, s: N.pl(today.filter(x => x.by === 'gate').length, 'واحد من البوابة', 'اتنين من البوابة', 'من البوابة', 'من البوابة'), i: 1 })}`}
    ${N.kpi({ l: h`${ic('cash', 's')} Your moves · حركاتك النهارده`, v: mine ? mine.n : 0, u: 'حركة', s: 'مسجّلة باسمك', go: '#/money/drawer', i: 2 })}
    ${N.kpi({ l: h`${ic('alert', 's')} Expiring · بيخلصوا خلال 3 أيام`, v: exp, go: '#/members?f=expiring', i: 3 })}
  </div>`;
};
const feed = () => {
  const b = N.branchId; const st = N.bdStart(); const fl = dfl();
  const list = S().ins.filter(x => x.b === b && x.t >= st && (fl === 'all' || R.recFl(x) === fl)).slice(-14).reverse();
  return h`<div class="card"><div class="card-h"><h3>Recent check-ins <small>آخر اللي دخلوا</small></h3><span class="sp"></span><span class="live"><span class="live-dot"></span>Live</span></div>
  <div class="list feed">${list.length ? list.map(x => {
    const m = x.m ? R.mem(x.m) : null; const isNew = !seen.has(x.id); seen.add(x.id);
    if (!m) return h`<div class="li ${isNew ? '' : 'nofx'}" style="${isNew ? '' : 'animation:none'}"><span class="av s" style="background:var(--vio)">${N.ini(x.gn)}</span><div class="grow"><div class="t1">${x.gn} <span class="tag vio">ضيف</span></div><div class="t2">ضيف ${(R.mem(x.host) || {}).name || ''}</div></div><span class="small mut num">${N.ft(x.t)}</span>${x.v ? h`<span class="tag">اتلغى</span>` : h`<button class="btn ghost sm icon" data-unin="${x.id}" aria-label="الغي الدخول">${ic('x', 's')}</button>`}</div>`;
    const sub = x.s && R.ix().sub.get(x.s); const p = sub && R.plan(sub.p);
    return h`<div class="li click" data-open="${m.id}" style="${isNew ? '' : 'animation:none'}">${N.av(m, 's')}<div class="grow" style="min-width:0"><div class="t1 ell">${m.name}${x.v ? h` <span class="tag">اتلغى</span>` : ''}${x.ov ? h` <span class="tag warn">استثنائي</span>` : ''}</div><div class="t2 ell">${p ? p.ar : ''} · ${x.by === 'gate' ? 'البوابة' + (x.src === 'phone' ? ' بالموبايل' : ' بالكارت') : R.uname(x.by)}</div></div>${fl === 'all' ? N.flp(R.recFl(x), true) : ''}<span class="small mut num">${N.ft(x.t)}</span>${x.o ? h`<span class="pill nodot">خرج</span>` : ''}${x.v ? '' : h`<button class="btn ghost sm icon" data-unin="${x.id}" title="دخول غلط؟ الغيه" aria-label="الغي الدخول">${ic('x', 's')}</button>`}</div>`;
  }) : N.empty('in', 'لسه محدش دخل النهارده', 'أول ما حد يدخل هيظهر هنا')}</div></div>`;
};
const side = () => {
  const b = N.branchId, br = R.branch(b), now = N.now(), fl = dfl();
  const open = R.isOpen(b);
  const hrs = [...Array(24).keys()].map(x => 0); R.todayIns(b, fl).forEach(x => hrs[new Date(x.t).getHours()]++);
  const curH = new Date().getHours(); const mx = Math.max(1, ...hrs);
  const order = [...Array(24).keys()].map(i => (i + N.dayStart) % 24);
  const slots = R.slotsOn(N.today(), b).filter(x => x.end > now && !x.cx && (fl === 'all' || x.sl.fl === fl)).slice(0, 3);
  const pts = S().pt.filter(x => x.st === 'plan' && R.mem(x.m) && N.today(x.at) === N.today() && (fl === 'all' || R.floorOf(R.mem(x.m)) === fl)).sort(N.by('at'));
  const ins = R.inside(b, now, fl).sort(N.by('t', -1));
  const reqs = R.reqOpen().length;
  return h`<div class="col" style="gap:14px">${N.dayBox()}
    <div class="card pad"><div class="row"><span class="dot ${open ? 'ok' : 'bad'}"></span><b>${open ? 'الفرع فاتح' : 'الفرع مقفول'}</b><span class="mut small">${R.hoursText(b)}</span><span class="sp"></span>${fl === 'all' ? h`<span class="pill nodot">الدورين</span>` : N.flp(fl)}</div>
      <div class="occ" style="margin-top:14px" title="الدخول حسب الساعة">${order.map(hh => h`<i class="${hh === curH ? 'now' : ''}" style="height:${(hrs[hh] / mx * 100).toFixed(0)}%" title="${N.fmin(hh * 60)}: ${hrs[hh]}"></i>`)}</div>
      <div class="row tiny mut" style="justify-content:space-between;margin-top:4px;direction:ltr"><span>4am</span><span>noon</span><span>8pm</span><span>4am</span></div></div>
    ${reqs ? h`<a class="al ac" href="#/requests" style="width:100%"><span class="n">${reqs}</span><span>طلبات مستنية رد</span></a>` : ''}
    <div class="card"><div class="card-h"><h3>Next classes <small>الكلاسات الجاية</small></h3><span class="sp"></span><a class="btn ghost sm" href="#/classes">الجدول</a></div>
      ${slots.length ? slots.map(x => h`<a class="li click" href="#/classes?d=${x.d}&s=${x.sl.id}"><span class="av s sq" style="background:${x.cls.color}">${ic('zap', 's')}</span><div class="grow"><div class="t1">${x.cls.ar} <span class="mut num">${N.fmin(x.sl.tm)}</span></div><div class="t2">${R.uname(x.sl.coach)}${fl === 'all' ? ' · ' + (x.sl.fl === 'f' ? 'سيدات' : 'رجالة') : ''}</div></div></a>`) : h`<div class="card-b mut small">مفيش كلاسات تاني النهارده</div>`}</div>
    ${pts.length ? h`<div class="card"><div class="card-h"><h3>Personal training <small>برايفت النهارده</small></h3></div>${pts.slice(0, 4).map(x => { const m = R.mem(x.m); return h`<div class="li click" data-open="${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.uname(x.coach)}</div></div><span class="small num b">${N.ft(x.at)}</span></div>`; })}</div>` : ''}
    <div class="card"><div class="card-h"><h3>Inside <small>جوّه الجيم</small></h3><span class="sp"></span><span class="tag">${ins.length}</span></div><div class="list" style="max-height:340px;overflow:auto">${ins.slice(0, 30).map(x => { const m = x.m ? R.mem(x.m) : { name: x.gn }; return h`<div class="li">${N.av(m, 's')}<div class="grow"><div class="t1 ell">${m.name}</div><div class="t2">من ${N.ago(x.t).replace('من ', '')}</div></div>${fl === 'all' ? N.flp(R.recFl(x), true) : ''}<button class="btn ghost sm" data-out="${x.id}" title="سجّل خروج">${ic('out', 's')}</button></div>`; })}${!ins.length ? h`<div class="card-b mut small">مفيش حد جوّه</div>` : ''}</div></div>
  </div>`;
};
/* green: the camera window is open and reading. Red: this computer uses it and it is closed. */
const camBtn = () => {
  const b = N.$('#camb'); if (!b) return;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { b.hidden = true; return; }
  const k = N.cam.live ? 'on' : N.cam.wanted ? 'off' : 'new'; if (b.dataset.k === k) return; b.dataset.k = k;
  N.set(b, h`<span class="dot ${k === 'on' ? 'ok' : k === 'off' ? 'bad' : ''}"></span>${k === 'on' ? 'كاميرا الدخول شغّالة' : k === 'off' ? 'كاميرا الدخول مقفولة. شغّلها' : 'شغّل كاميرا الدخول'}`);
};
const live = () => {
  if (!N.$('#kpis')) return;
  N.set(N.$('#kpis'), kpis()); N.count(N.$('#kpis'));
  N.set(N.$('#feed'), feed());
  N.set(N.$('#side'), side());
  const al = R.alerts();
  N.set(N.$('#alerts'), al.map(a => h`<a class="al ${a.tone}" href="${a.go}"><span class="n">${a.n}</span><span>${a.t}</span></a>`));
  if (cur && !cur.done && !cur.bad) { const m = R.mem(cur.m.id); if (m) { const ev = R.evaluate(m, { b: N.branchId }); if (ev.v !== cur.ev.v || JSON.stringify(ev.reasons.map(r => r.t)) !== JSON.stringify(cur.ev.reasons.map(r => r.t))) { cur.ev = ev; cur.m = m; paintVerdict(); } } }
};

N.views.desk = {
  title: 'Front desk', perm: 'checkin',
  live,
  render(el) {
    const br = R.branch(N.branchId);
    N.set(el, h`${N.ph('Front desk', 'الاستقبال · الدور الأرضي للدورين', h`<div class="seg" id="dfl"><span class="pill"></span>${[['all', 'الدورين'], ['m', 'رجالة'], ['f', 'سيدات']].map(x => h`<button data-v="${x[0]}" class="${dfl() === x[0] ? 'on' : ''}">${x[1]}</button>`)}</div><button class="btn hide-s" data-camwin id="camb"></button><button class="btn" data-guide>${ic('guide', 's')} الشرح</button>`)}
    <div class="desk"><div class="col" style="gap:0;min-width:0">
      <div class="scanbox">${ic('scan')}<input id="scan" class="inp" placeholder="الاسم أو الموبايل أو رقم العضوية، أو امسح الكارت" autocomplete="off" spellcheck="false" data-live="1" aria-label="دوّر على عضو"><span class="beam"></span>
        <div class="scan-acts"><button class="btn icon" data-cam title="امسح بالكاميرا" aria-label="كاميرا">${ic('qr')}</button><button class="btn pri hide-s" data-join>${ic('userplus', 's')}<span class="hide-m">عضو جديد</span></button></div>
        <div class="sugg" id="sugg" hidden></div></div>
      <div id="vbox"></div>
      <div id="today">
        <div class="quick" id="quick">
          ${[['join', 'New member', 'عضو جديد', 'userplus', 'F2'], ['day', 'Day pass', 'تذكرة يوم', 'ticket', 'F3'], ['spa', 'Sauna & Jacuzzi', 'ساونا وجاكوزي', 'steam', 'F4'], ['members', 'Members', 'المشتركين', 'users', '']].map(q => h`<button class="qa" data-q="${q[0]}"><span class="qi">${ic(q[3])}</span>${N.bi(q[1], q[2])}${q[4] ? h`<span class="kbd">${q[4]}</span>` : ''}</button>`)}
        </div>
        <div class="alerts" id="alerts" style="margin-top:14px"></div>
        <div id="kpis" style="margin-top:14px"></div>
        <div id="feed" style="margin-top:14px"></div>
      </div></div>
      <aside id="side"></aside></div>`);
    if (cur && !cur.bad) { const m = R.mem(cur.m.id); if (m) { cur.m = m; if (!cur.done) cur.ev = R.evaluate(m, { b: N.branchId }); paintVerdict(); } }
    live();
    N.seg(el.querySelector('#dfl'), v => { N.deskFl = v; live(); });
    const inp = el.querySelector('#scan'), sugg = el.querySelector('#sugg');
    let list = [], sel = 0, t = null;
    const drawSugg = () => {
      const q = inp.value.trim();
      if (q.length < 2 || q.startsWith('HD1')) { sugg.hidden = true; return; }
      list = R.search(q, 7); sel = N.clamp(sel, 0, list.length - 1);
      sugg.hidden = false;
      N.set(sugg, list.length ? list.map((m, i) => { const st = R.status(m); return h`<div class="li click ${i === sel ? 'sel' : ''}" data-i="${i}">${N.av(m, 's')}<div class="grow" style="min-width:0"><div class="t1 ell">${m.name}</div><div class="t2">#${m.no} · ${N.phone(m)}</div></div>${N.stp(st)}</div>`; }) : h`<div class="li"><span class="mut grow">مفيش عضو بالاسم ده</span><button class="btn sm pri" data-newq>${ic('userplus', 's')} سجّله</button></div>`);
    };
    inp.oninput = () => { sel = 0; clearTimeout(t); t = setTimeout(drawSugg, 70); };
    inp.onkeydown = e => {
      if (e.key === 'ArrowDown') { sel++; drawSugg(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); drawSugg(); e.preventDefault(); }
      else if (e.key === 'Escape') { if (inp.value) { inp.value = ''; sugg.hidden = true; } else clear(); e.stopPropagation(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const q = inp.value.trim();
        if (!q) { if (cur && !cur.done && cur.ev && cur.ev.v !== 'deny') doCheckin(); else if (cur && cur.done) clear(); return; }
        sugg.hidden = true;
        if (q.startsWith('HD1') || /^\d{4,5}$/.test(q) && R.byNo(q)) { inp.value = ''; handleCode(q); return; }
        if (list[sel]) { inp.value = ''; N.deskOpen(list[sel]); }
      }
    };
    sugg.onclick = e => { const r = e.target.closest('[data-i]'); if (r) { inp.value = ''; sugg.hidden = true; N.deskOpen(list[+r.dataset.i]); inp.focus(); } if (e.target.closest('[data-newq]')) { const q = inp.value.trim(); inp.value = ''; sugg.hidden = true; N.join(/^\d+$/.test(q.replace(/\s/g, '')) ? { ph: q } : { name: q }); } };
    inp.onblur = () => setTimeout(() => { sugg.hidden = true; }, 180);
    el.onclick = async e => {
      const t2 = e.target;
      if (t2.closest('[data-cam]')) return N.scanCam(handleCode);
      if (t2.closest('[data-join]')) return N.join();
      if (t2.closest('[data-guide]')) return N.guide();
      if (t2.closest('[data-camwin]')) return N.cam.open();
      if (t2.closest('[data-dayclose]')) return N.dayPeek();
      const q = t2.closest('[data-q]');
      if (q) { const k = q.dataset.q; if (k === 'join') N.join(); if (k === 'day') N.dayPass(); if (k === 'spa') N.svcSale(); if (k === 'members') N.go('#/members?find=1'); return; }
      const un = t2.closest('[data-unin]');
      if (un) { const x = R.ix() && S().ins.find(i => i.id === un.dataset.unin), m = x && x.m && R.mem(x.m); if (x && await N.confirm({ title: 'Undo entry', icon: 'in', text: 'نلغي دخول ' + (m ? m.name : x.gn) + ' الساعة ' + N.ft(x.t) + '؟' + (x.s ? ' لو اتخصمت حصة هترجع.' : ''), ok: 'الغي الدخول' })) undo(x.id); return; }
      const op = t2.closest('[data-open]'); if (op) { N.deskOpen(R.mem(op.dataset.open)); scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const ob = t2.closest('[data-out]'); if (ob) { R.checkout(ob.dataset.out); N.toast('اتسجّل خروجه', 'ok'); live(); return; }
      if (!cur) return;
      if (t2.closest('[data-in]')) return doCheckin();
      if (t2.closest('[data-clear]')) return clear();
      const cb2 = t2.closest('[data-cls]'); if (cb2) { const m = R.mem(cur.m.id); return N.classIn(cb2, m, clsPack(m)); }
      if (t2.closest('[data-undo]')) return undo(cur.done.id);
      if (t2.closest('[data-ov]')) { const r = await N.override(cur.m, cur.ev); if (r) { N.toast(cur.m.name + ' دخل استثنائي', 'warn'); N.deskDone(cur.m, r); live(); } return; }
      const fx = t2.closest('[data-fix]'); if (fx) { await N.fix(cur.ev.reasons[+fx.dataset.fix].fix, cur.m, cur.ev); return; }
      const a = t2.closest('[data-a]'); if (a) { const k = a.dataset.a; if (k === 'renew') N.renew(cur.m); if (k === 'pay') N.payDebt(cur.m); if (k === 'profile') N.go('#/member/' + cur.m.id); return; }
      const mo = t2.closest('[data-more]'); if (mo) return N.memberMenu(mo, cur.m);
    };
    setTimeout(() => innerWidth > 900 && inp.focus(), 60);
    const keep = e => { if (e.key && e.key.length === 1 && !N.overlayOpen() && document.activeElement === document.body && /[\dA-Za-z؀-ۿ]/.test(e.key) && !e.ctrlKey && !e.metaKey) { inp.focus(); } };
    document.addEventListener('keydown', keep);
    const tick = setInterval(() => { if (!N.overlayOpen()) live(); }, 30000);
    camBtn(); const cb = setInterval(camBtn, 2000);
    return () => { document.removeEventListener('keydown', keep); clearInterval(tick); clearInterval(cb); };
  },
};

/* tours for reception */
N.TOURS.push(
  { en: 'Check someone in', ar: 'تسجيل دخول عضو', icon: 'in', perm: 'checkin', steps: [
    { go: '#/desk', sel: '#scan', t: 'كل حاجة من هنا', d: 'اكتب أول حروف من الاسم، أو آخر أرقام الموبايل، أو رقم العضوية. ولو معاك سكانر امسح الكارت على طول.' },
    { sel: '#scan', before: () => { const m = N.store.S.members.find(x => R.status(x).k === 'active' && x.photo && !R.inside().some(i => i.m === x.id)); if (m) N.deskOpen(m); }, t: 'النتيجة بلون واحد', d: 'أخضر يدخل، أصفر يدخل بس فيه ملاحظة، أحمر ميدخلش. السبب مكتوب، وجنبه زرار بيحل المشكلة.' },
    { sel: '[data-v] .vring', t: 'الحصص والأيام', d: 'الدايرة بتقولك فاضله كام حصة أو كام يوم على طول من غير ما تفتح حاجة.' },
    { sel: '[data-in]', t: 'Enter وخلاص', d: 'اضغط الزرار أو Enter. بيتسجل الدخول وتتخصم الحصة. دخول غلط؟ علامة × جنب اسمه في «آخر اللي دخلوا» بتلغيه وترجّع الحصة، في أي وقت من اليوم.' },
  ] },
  { en: 'Entry camera', ar: 'كاميرا الدخول', icon: 'camera', perm: 'checkin', steps: [
    { go: '#/desk', sel: '#camb', t: 'نافذة لوحدها', d: 'بتفتح جنب السيستم وتفضل شغّالة. كمّل شغلك عادي، وأي عضو يوري الكود للكاميرا دخوله بيتسجل لوحده. رنّة خفيفة يعني دخل واتحسبت، وصوت تقيل يعني ميدخلش.' },
  ] },
  { en: 'Wrong period or expired', ar: 'لما الإجابة تبقى لأ', icon: 'ban', perm: 'checkin', steps: [
    { go: '#/desk', sel: '#vbox', before: () => { const m = N.store.S.members.find(x => R.status(x).k === 'expired' && x.photo); if (m) N.deskOpen(m); }, t: 'أحمر = ميدخلش', d: 'السبب الأول بيبقى هو الزرار الكبير. هنا «جدّد» بتفتح التجديد على نفس العضو.' },
    { sel: '[data-ov]', t: 'الاستثناء بموافقة', d: 'لو لازم يدخل، «دخول استثنائي» بيطلب السبب وPIN المدير، وبيتسجل في السجل باسم اللي وافق.' },
  ] },
);
})();
