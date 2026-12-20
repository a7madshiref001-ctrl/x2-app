/* X2 members — list + profile */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;

const FILTERS = [
  ['all', 'الكل'], ['active', 'شغّال'], ['expiring', 'قرّب يخلص'], ['expired', 'منتهي'], ['frozen', 'متجمّد'], ['debt', 'عليه فلوس'], ['away', 'غايب أسبوعين'], ['waiver', 'من غير إقرار'], ['visitor', 'زوار يوم'], ['ban', 'موقوف'],
];
const match = (m, f, dk) => {
  const st = R.status(m, dk);
  if (f === 'all') return !m.arch && st.k !== 'visitor';
  if (f === 'active') return st.k === 'active';
  if (f === 'expiring') return st.k === 'expiring';
  if (f === 'expired') return st.k === 'expired' || st.k === 'used';
  if (f === 'frozen') return st.k === 'frozen';
  if (f === 'debt') return R.balance(m).due > 0;
  if (f === 'away') { if (!['active', 'expiring'].includes(st.k)) return false; const li = R.lastIn(m); return !li || N.diffD(N.today(li.t), dk) >= 14; }
  if (f === 'waiver') return ['active', 'expiring'].includes(st.k) && !m.waiver;
  if (f === 'visitor') return st.k === 'visitor';
  if (f === 'ban') return !!m.ban;
  return true;
};

N.views.members = {
  title: 'Members', perm: null,
  render(el, a, q) {
    let f = q.f || 'all', text = q.q || '', sort = 'recent', allB = false, lim = 60, mfl = (N.me && N.me.fl) || 'all';
    const dk = N.today();
    const draw = () => {
      const pool = S().members.filter(m => (allB || m.b === N.branchId) && (mfl === 'all' || R.floorOf(m) === mfl));
      const counts = Object.fromEntries(FILTERS.map(([k]) => [k, pool.filter(m => match(m, k, dk)).length]));
      let list = pool.filter(m => match(m, f, dk));
      if (text.trim()) { const ids = new Set(R.search(text, 400).map(m => m.id)); list = list.filter(m => ids.has(m.id)); }
      const sorters = { recent: m => -((R.lastIn(m) || { t: 0 }).t), name: m => m.name, end: m => (R.status(m).sub || { e: '9999' }).e, due: m => -R.balance(m).due, joined: m => -m.joined };
      list.sort((x, y) => { const a1 = sorters[sort](x), b1 = sorters[sort](y); return a1 < b1 ? -1 : a1 > b1 ? 1 : 0; });
      N.set(el.querySelector('#chips'), FILTERS.map(([k, l]) => h`<button class="chip ${f === k ? 'on' : ''}" data-f="${k}">${l} <span class="num" style="opacity:.6">${counts[k]}</span></button>`));
      N.set(el.querySelector('#tbl'), list.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Member · العضو</th><th>Mobile</th><th>Plan · الباقة</th><th>Left · فاضل</th><th>Last visit</th><th class="n">Balance</th><th>Status</th></tr></thead><tbody>
        ${list.slice(0, lim).map(m => { const st = R.status(m, dk); const p = st.sub && R.plan(st.sub.p); const li = R.lastIn(m); const bal = R.balance(m).due; return h`<tr class="click" data-m="${m.id}"><td class="main"><div class="row">${N.av(m, 's')}<div style="min-width:0"><div class="b ell">${m.name}</div><div class="tiny mut">#${m.no}${m.g === 'f' ? ' · ست' : ''}</div></div></div></td>
          <td data-l="الموبايل" class="num">${N.phone(m)}</td><td data-l="الباقة">${p ? p.ar : '—'}</td>
          <td data-l="فاضل">${st.left && ['active', 'expiring', 'frozen'].includes(st.k) ? (st.left.sess != null ? N.sess(st.left.sess) : N.days(st.left.days)) : st.sub ? h`<span class="mut">${N.fd(st.sub.e)}</span>` : '—'}</td>
          <td data-l="آخر زيارة">${li ? N.ago(li.t) : h`<span class="mut">ولا مرة</span>`}</td><td data-l="عليه" class="n">${bal ? h`<b style="color:var(--bad)">${N.fmt(bal)}</b>` : h`<span class="mut">0</span>`}</td><td data-l="الحالة">${N.stp(st)}</td></tr>`; })}
        </tbody></table></div>${list.length > lim ? h`<div class="card-f"><button class="btn block" data-more>اعرض ${Math.min(60, list.length - lim)} كمان من ${list.length - lim}</button></div>` : ''}` : N.empty('users', 'مفيش أعضاء هنا', text ? 'جرّب كلمة تانية' : 'الفلتر ده فاضي'));
      el.querySelector('#cnt').textContent = N.ppl(list.length);
      el._list = list;
    };
    N.set(el, h`${N.ph('Members', 'الأعضاء · فرع ' + R.branch(N.branchId).name, h`${R.can('export') || N.me.role !== 'coach' ? h`<button class="btn" data-exp>${ic('download', 's')} تصدير</button>` : ''}${R.can('member_create') ? h`<button class="btn pri" data-new>${ic('userplus', 's')} عضو جديد</button>` : ''}`)}
      <div class="card"><div class="card-b col" style="gap:12px"><div class="row w"><div class="inp-ic grow" style="min-width:220px">${ic('search', 's')}<input class="inp" id="mq" placeholder="اسم أو موبايل أو رقم عضوية أو رقم قومي" value="${text}" autocomplete="off" data-live="1"></div>
        <select class="inp" id="srt" style="width:auto"><option value="recent">آخر زيارة</option><option value="name">الاسم</option><option value="end">بيخلص الأول</option><option value="due">عليه فلوس أكتر</option><option value="joined">الأحدث اشتراكاً</option></select>
        <div class="seg" id="mfl"><span class="pill"></span>${[['all', 'الكل'], ['m', 'رجالة'], ['f', 'سيدات']].map(x => h`<button data-v="${x[0]}" class="${mfl === x[0] ? 'on' : ''}">${x[1]}</button>`)}</div><span class="mut small" id="cnt"></span></div>
        <div class="chips scroll" id="chips"></div></div><div id="tbl" style="border-top:1px solid var(--line)"></div></div>`);
    draw();
    const mq = el.querySelector('#mq'); let t;
    mq.oninput = () => { clearTimeout(t); t = setTimeout(() => { text = mq.value; lim = 60; draw(); }, 120); };
    el.querySelector('#srt').onchange = e => { sort = e.target.value; draw(); };
    N.seg(el.querySelector('#mfl'), v => { mfl = v; lim = 60; draw(); });
    el.onclick = async e => {
      const c = e.target.closest('[data-f]'); if (c) { f = c.dataset.f; lim = 60; history.replaceState(null, '', '#/members?f=' + f); draw(); return; }
      const r = e.target.closest('[data-m]'); if (r) return N.go('#/member/' + r.dataset.m);
      if (e.target.closest('[data-more]')) { lim += 60; draw(); return; }
      if (e.target.closest('[data-new]')) return N.join();
      if (e.target.closest('[data-exp]')) {
        const ap = await N.approve('export', 'تصدير ' + N.ppl(el._list.length) + ' (' + FILTERS.find(x => x[0] === f)[1] + ')'); if (!ap) return;
        const full = R.can('member_phone');
        N.csv([['No', 'Name', 'Mobile', 'Gender', 'Plan', 'Start', 'End', 'Status', 'Balance', 'Last visit', 'Exported by'], ...el._list.map(m => { const st = R.status(m); const li = R.lastIn(m); return [m.no, m.name, full ? m.ph : N.mph(m.ph), m.g, st.sub ? R.plan(st.sub.p).ar : '', st.sub ? st.sub.s : '', st.sub ? st.sub.e : '', st.en, R.balance(m).due, li ? N.dk(li.t) : '', N.me.name + ' ' + new Date().toISOString()]; })], 'x2-members-' + f + '-' + N.today() + '.csv');
        N.tx(s => N.audit.add(s, 'export', 'member', null, 'تصدير ' + el._list.length + ' عضو · ' + f, { phones: full ? 'full' : 'masked' }, ap.ok));
      }
    };
  },
};

/* ---------- profile ---------- */
const invMenu = (anchor, inv) => {
  const m = inv.m && R.mem(inv.m);
  N.menu(anchor, [
    { l: 'اطبع الإيصال', icon: 'print', fn: async () => N.print(await N.receipt(inv)) },
    m ? { l: 'ابعت على واتساب', icon: 'wa', fn: () => N.sendWa(m, R.fill(S().tpls.find(t => t.k === 'receipt').t, m, { inv: '#' + inv.no, total: N.mt(inv.tot) }), 'receipt') } : null,
    '-',
    { l: 'استرجاع جزء', icon: 'receipt', dis: inv.st === 'void', fn: () => N.refundFlow(inv) },
    { l: 'إلغاء الفاتورة', icon: 'trash', tone: 'bad', dis: inv.st === 'void', fn: () => N.voidFlow(inv) },
  ].filter(Boolean));
};
N.invMenu = invMenu;
N.refundFlow = async inv => {
  const net = R.paid(inv) - R.refunded(inv);
  if (net <= 0) return N.toast('مفيش فلوس مدفوعة ترجع', 'warn');
  const a = await N.ask({ title: 'Refund', text: 'فاتورة #' + inv.no + ' · اتدفع ' + N.mt(net) + ' · الفلوس هتطلع كاش من الدرج', label: 'هيرجع كام', type: 'number', value: net }); if (!a) return;
  if (!(a > 0)) return;
  if (a > net) return N.toast('أكبر من المدفوع', 'bad');
  const why = await N.ask({ title: 'Reason', label: 'السبب', options: ['المنتج فيه عيب', 'اتحاسب غلط', 'طلب العميل'] }); if (!why) return;
  const ap = await N.approve('refund', 'استرجاع ' + N.mt(a) + ' من فاتورة #' + inv.no, { force: true }); if (!ap) return;
  if (!(await N.needShift())) return;
  R.refund(inv, a, 'cash', why, ap.ok || ap.by, (R.myShift() || {}).id); N.toast('اترجع ' + N.mt(a), 'ok'); N.refresh(true);
};
N.voidFlow = async inv => {
  const why = await N.ask({ title: 'Void invoice', text: 'الإلغاء بيرجّع الفلوس بنفس طريقة دفعها، والمخزون ويقفل الاشتراك اللي في الفاتورة. الرقم بيفضل محفوظ ومكتوب عليه VOID.', label: 'السبب', options: ['اتسجلت مرتين', 'غلط في الباقة', 'العميل رجع في كلامه'] }); if (!why) return;
  const ap = await N.approve('void', 'إلغاء فاتورة #' + inv.no + ' · ' + N.mt(inv.tot), { force: true }); if (!ap) return;
  if (R.paysOf(inv).some(p => p.mt === 'cash') && !(await N.needShift())) return;
  R.voidInv(inv, why, ap.ok || ap.by); N.toast('الفاتورة #' + inv.no + ' اتلغت', 'warn'); N.refresh(true);
};

const subRow = s => {
  const p = R.plan(s.p) || {}; const dk = N.today();
  const state = s.st === 'cxl' ? ['ملغي', 'bad'] : s.st === 'xfer' ? ['اتنقل', ''] : s.st === 'up' ? ['اترقّى', 'ac'] : s.s > dk ? ['جاي', 'ac'] : s.e < dk ? ['خلص', ''] : R.frozenOn(s, dk) ? ['متجمّد', 'vio'] : (s.n != null && s.u >= s.n) ? ['الحصص خلصت', 'bad'] : ['شغّال', 'ok'];
  return h`<div class="li"><span class="av s sq" style="background:${p.color || '#888'}">${ic(p.k === 'pt' ? 'award' : p.k === 'cls' ? 'zap' : p.k === 'pass' ? 'ticket' : 'idcard', 's')}</span><div class="grow"><div class="t1">${p.ar}${s.coach ? ' · ' + R.uname(s.coach) : ''}${s.from ? h` <span class="tag">منقول</span>` : ''}</div><div class="t2">${N.fd(s.s)} ← ${N.fd(s.e)}${s.n != null ? ' · ' + s.u + ' من ' + s.n : ''}${s.fz && s.fz.length ? ' · اتجمّد ' + N.days(N.sum(s.fz, z => z.days)) : ''}${s.ext ? ' · اتمدد ' + N.days(s.ext) : ''}${s.cx ? ' · ' + s.cx.why : ''}</div></div><span class="num small">${N.fmt(s.price)}</span>${N.pill(state[1], state[0])}</div>`;
};

N.views.member = {
  title: 'Member', perm: null,
  render(el, a) {
    const m = R.mem(a[0]);
    if (!m) { N.set(el, N.empty('user', 'العضو ده مش موجود')); return; }
    let tab = N._mtab || 'over';
    const st = R.status(m), sub = st.sub, bal = R.balance(m), ins = R.insOf(m).filter(x => !x.v);
    const d30 = R.visitsSince(m, N.bdStart() - 30 * N.DAY);
    const p = sub && R.plan(sub.p);
    const coach = N.me.role === 'coach';
    N.set(el, h`<div class="row" style="margin-bottom:12px"><a class="btn ghost sm" href="#/members">${ic('arrow', 's')} الأعضاء</a></div>
    <div class="card rise"><div class="prof-h">${N.av(m, 'xl')}<div style="min-width:0"><h2>${m.name}</h2><div class="row w" style="gap:6px;margin-top:8px"><span class="tag">#${m.no}</span>${N.stp(st)}${p ? h`<span class="tag" style="background:${p.color}1a;color:${p.color}">${p.ar}</span>` : ''}${(m.tags || []).map(t => h`<span class="tag ac">${{ student: 'طالب', corporate: 'شركة', vip: 'VIP', staff: 'عيلة موظف', day: 'زائر' }[t] || t}</span>`)}${m.ban ? h`<span class="tag bad">موقوف: ${m.ban.why}</span>` : ''}</div>
      <div class="row w small mut2" style="margin-top:10px;gap:14px"><span class="row" style="gap:5px">${ic('phone', 's')}<span class="num">${N.phone(m)}</span></span>${m.dob ? h`<span>${N.age(m.dob)} سنة</span>` : ''}${m.job ? h`<span>${m.job}</span>` : ''}${m.addr ? h`<span>${m.addr}</span>` : ''}<span>${m.g === 'f' ? 'ست' : 'راجل'}</span><span>عضو من ${N.fd(m.joined, true)}</span><span>${R.branch(m.b).name}</span>${m.src ? h`<span>${N.SRC[m.src] || m.src}</span>` : ''}</div></div>
      <div class="acts row w" style="justify-content:flex-end">${coach ? '' : h`${R.can('checkin') ? h`<button class="btn ok" data-in>${ic('in', 's')} دخول</button>` : ''}<button class="btn pri" data-renew>${ic('renew', 's')} تجديد</button>${R.can('member_phone') ? h`<a class="btn icon" href="tel:${m.ph}" aria-label="اتصل">${ic('call', 's')}</a><button class="btn icon" data-wa aria-label="واتساب">${ic('wa', 's')}</button>` : ''}<button class="btn icon" data-more aria-label="المزيد">${ic('more')}</button>`}</div></div>
      <div class="stat-row"><div><b>${sub && st.left ? (st.left.sess != null ? Math.max(0, st.left.sess) : Math.max(0, st.left.days)) : 0}</b><small>${sub && sub.n != null ? 'حصص فاضلة' : 'أيام فاضلة'}</small></div><div><b>${d30}</b><small>زيارة في 30 يوم</small></div><div><b style="${bal.due ? 'color:var(--bad)' : ''}">${N.fmt(bal.due)}</b><small>عليه (ج.م)</small></div><div><b>${N.fmt(N.sum(R.invsOf(m).filter(i => i.st !== 'void'), i => R.paid(i) - R.refunded(i)))}</b><small>دفع إجمالي</small></div></div></div>
    ${m.med && R.can('member_medical') ? h`<div class="banner warn" style="margin-top:14px">${ic('heart')}<span><b>ملاحظة طبية:</b> ${m.med}</span></div>` : ''}
    ${!m.waiver && !coach ? h`<div class="banner ac" style="margin-top:14px">${ic('sign')}<span>لسه ما مضاش إقرار السلامة</span><button class="btn sm" data-waiver>مضّيه دلوقتي</button></div>` : ''}
    <div class="tabs" id="tabs" style="margin-top:18px">${[['over', 'Overview', 'نظرة'], ['subs', 'Plans', 'الاشتراكات'], ['visits', 'Visits', 'الزيارات'], ...(coach ? [] : [['pay', 'Payments', 'الفلوس']]), ['train', 'Training', 'التمرين'], ['body', 'Body', 'القياسات'], ['notes', 'Notes', 'ملاحظات'], ...(R.can('security') ? [['log', 'Activity', 'السجل']] : [])].map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div>
    <div id="tabc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tabc');
    const T = {
      over: () => {
        const nxt = sub && R.nextSub(m, sub);
        const fi = sub ? R.freezeInfo(sub) : null;
        const lk = R.ix().lk.get(m.id);
        const up = (R.ix().bksM.get(m.id) || []).filter(b => b.d >= N.today() && ['in', 'wait'].includes(b.st)).slice(0, 3);
        const packs = R.ptPacks(m).filter(x => x.e >= N.today());
        const total = sub ? (sub.n != null ? sub.n : N.diffD(sub.s, sub.e) + 1) : 1;
        const left = st.left ? (sub.n != null ? Math.max(0, st.left.sess) : Math.max(0, st.left.days)) : 0;
        return h`<div class="grid g2"><div class="card pad-l"><div class="row top" style="gap:20px">${sub ? N.ring(left / total, { size: 128, sw: 11, color: st.tone === 'ok' ? 'var(--ok)' : st.tone === 'warn' ? '#E19200' : st.tone === 'vio' ? 'var(--vio)' : 'var(--bad)', center: h`<div style="font:800 32px CG">${left}</div><div class="tiny mut">${sub.n != null ? 'حصة' : 'يوم'}</div>` }) : ''}
          <div class="grow col" style="gap:8px"><div class="lbl">Current plan <small>الاشتراك الحالي</small></div>${sub ? h`<b style="font-size:20px">${p.ar}</b><div class="small mut2">${N.fd(sub.s, true)} ← ${N.fd(sub.e, true)}</div><div class="small mut2">${R.branch(sub.b || m.b).name}${p.br === 'all' ? ' + كل الفروع' : ''}${p.cls ? ' · شامل الكلاسات' : ''}</div>${fi && fi.maxDays ? h`<div class="small mut2">تجميد: اتستخدم ${fi.used} من ${fi.maxDays} يوم</div>` : ''}${sub.g ? h`<div class="small mut2">زيارات ضيوف فاضلة: ${sub.g}</div>` : ''}${nxt ? h`<div class="pill ac">بعده: ${R.plan(nxt.p).ar} من ${N.fd(nxt.s)}</div>` : ''}` : h`<span class="mut">مفيش اشتراك</span>`}</div></div></div>
          <div class="col" style="gap:14px">
            <div class="card"><div class="card-h"><h3>Coming up <small>الجاي</small></h3></div>${up.length || packs.length || lk ? h`${up.map(b => { const sl = R.slot(b.sl); return h`<div class="li"><span class="av s sq" style="background:${R.cls(sl.c).color}">${ic('zap', 's')}</span><div class="grow"><div class="t1">${R.cls(sl.c).ar}</div><div class="t2">${N.fd(b.d)} · ${N.fmin(sl.tm)}</div></div>${b.st === 'wait' ? N.pill('warn', 'انتظار') : N.pill('ok', 'محجوز')}</div>`; })}${packs.map(pk => h`<div class="li"><span class="av s sq" style="background:var(--ink)">${ic('award', 's')}</span><div class="grow"><div class="t1">${R.plan(pk.p).ar} · ${R.uname(pk.coach)}</div><div class="t2">فاضل ${pk.n - pk.u} من ${pk.n} لحد ${N.fd(pk.e)}</div></div></div>`)}${lk ? h`<div class="li"><span class="av s sq" style="background:var(--ink2)">${ic('locker', 's')}</span><div class="grow"><div class="t1">لوكر ${lk.no}</div><div class="t2">لحد ${N.fd(lk.until)}</div></div></div>` : ''}` : h`<div class="card-b mut small">مفيش حجوزات</div>`}</div>
            <div class="card pad"><div class="lbl" style="margin-bottom:8px">Contact <small>الطوارئ والترشيح</small></div><div class="small col" style="gap:6px">${m.em && m.em.n ? h`<span>${ic('call', 's')} ${m.em.n} · <span class="num">${R.can('member_phone') ? N.fph(m.em.p) : N.mph(m.em.p)}</span></span>` : h`<span class="mut">مفيش رقم طوارئ (ضيفه من «تعديل البيانات»)</span>`}${m.ref ? h`<span>${ic('users', 's')} جه عن طريق <a href="#/member/${m.ref}" class="b">${(R.mem(m.ref) || {}).name}</a></span>` : ''}${S().members.filter(x => x.ref === m.id).length ? h`<span>${ic('star', 's')} رشّح ${N.ppl(S().members.filter(x => x.ref === m.id).length)}</span>` : ''}${m.goal ? h`<span>${ic('target', 's')} الهدف: ${m.goal}</span>` : ''}</div></div>
          </div></div>`;
      },
      subs: () => h`<div class="card"><div class="card-h"><h3>Plans <small>كل الاشتراكات</small></h3><span class="sp"></span>${coach ? '' : h`<button class="btn sm pri" data-renew>${ic('plus', 's')} اشتراك</button>`}</div><div class="list">${R.subsOf(m).slice().reverse().map(subRow)}</div></div>`,
      visits: () => {
        const weeks = 26; const end = N.parse(N.today()); const start = end - (weeks * 7 - 1) * N.DAY;
        const by = new Map(); ins.forEach(x => { const k = N.today(x.t); by.set(k, (by.get(k) || 0) + 1); });
        const pad = new Date(start).getDay();
        const cells = []; for (let i = 0; i < pad; i++) cells.push(h`<i style="visibility:hidden"></i>`);
        for (let t = start; t <= end; t += N.DAY) { const k = N.dk(t); const v = by.get(k) || 0; cells.push(h`<i class="${v ? 'l' + Math.min(3, v + 1) : ''}" title="${N.fd(k)}${v ? ' · ' + v : ''}"></i>`); }
        const hrs = new Array(24).fill(0); ins.forEach(x => hrs[new Date(x.t).getHours()]++); const top = hrs.indexOf(Math.max(...hrs));
        return h`<div class="grid g2"><div class="card pad"><div class="lbl" style="margin-bottom:12px">Last 6 months <small>كل مربع يوم</small></div><div class="heat">${cells}</div><div class="row small mut2" style="margin-top:12px;gap:16px"><span>${N.pl(ins.length, 'زيارة', 'زيارتين', 'زيارات', 'زيارة')} في السيستم</span><span>غالباً بيجي ${N.fmin(top * 60)}</span></div></div>
          <div class="card"><div class="card-h"><h3>Recent <small>آخر الزيارات</small></h3></div><div class="list" style="max-height:360px;overflow:auto">${ins.slice(-40).reverse().map(x => h`<div class="li"><div class="grow"><div class="t1">${N.fdt(x.t)}</div><div class="t2">${R.branch(x.b).name} · ${x.by === 'gate' ? 'البوابة' : R.uname(x.by)}${x.o ? ' · قعد ' + N.mins(Math.round((x.o - x.t) / N.MIN)) : ''}</div></div>${x.ov ? N.pill('warn', 'استثنائي') : ''}</div>`)}${!ins.length ? N.empty('in', 'مفيش زيارات') : ''}</div></div></div>`;
      },
      pay: () => {
        const invs = R.invsOf(m);
        return h`${bal.due ? h`<div class="banner bad">${ic('wallet')}<span>عليه <b class="num">${N.fmt(bal.due)}</b> ج.م${bal.over ? ' · منهم ' + N.mt(bal.over) + ' متأخرين' : ''}</span><button class="btn sm pri" data-pay>حصّل</button></div>` : ''}
          <div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>#</th><th>Date</th><th>Items · البنود</th><th class="n">Total</th><th class="n">Paid</th><th class="n">Due</th><th></th></tr></thead><tbody>${invs.map(i => { const due = R.due(i); return h`<tr><td class="main ${i.st === 'void' ? 'void' : ''}"><b>#${i.no}</b> ${i.st === 'void' ? N.pill('bad', 'ملغية') : ''}</td><td data-l="التاريخ">${N.fdt(i.at)}</td><td data-l="البنود">${i.lines.map(l => l.d).join(' + ')}</td><td class="n" data-l="الإجمالي">${N.fmt(i.tot)}</td><td class="n" data-l="مدفوع">${N.fmt(R.paid(i) - R.refunded(i))}</td><td class="n" data-l="الباقي">${due ? h`<b style="color:var(--bad)">${N.fmt(due)}</b>` : '0'}</td><td><button class="btn ghost sm icon" data-inv="${i.id}">${ic('more', 's')}</button></td></tr>`; })}</tbody></table></div>${!invs.length ? N.empty('receipt', 'مفيش فواتير') : ''}</div>`;
      },
      train: () => {
        const packs = R.ptPacks(m); const sess = (R.ix().pt.get(m.id) || []).slice().sort(N.by('at', -1));
        const bks = (R.ix().bksM.get(m.id) || []).slice().sort(N.by('d', -1)).slice(0, 12);
        const prog = S().progs.filter(x => x.m === m.id).pop();
        return h`<div class="grid g2"><div class="col" style="gap:14px"><div class="card"><div class="card-h"><h3>Personal training <small>البرايفت</small></h3></div>${packs.length ? packs.map(pk => h`<div class="li"><div class="grow"><div class="t1">${R.plan(pk.p).ar} · ${R.uname(pk.coach)}</div><div class="bar" style="margin-top:6px"><i style="width:${pk.u / pk.n * 100}%"></i></div><div class="t2" style="margin-top:4px">${pk.u} من ${pk.n} · لحد ${N.fd(pk.e)}</div></div></div>`) : h`<div class="card-b mut small">مفيش باقات برايفت</div>`}
          ${sess.slice(0, 8).map(x => h`<div class="li"><div class="grow"><div class="t1">${N.fdt(x.at)}</div><div class="t2">${R.uname(x.coach)}</div></div>${N.pill(x.st === 'done' ? 'ok' : x.st === 'plan' ? 'ac' : 'bad', x.st === 'done' ? 'اتعملت' : x.st === 'plan' ? 'جاية' : 'ماجاش')}</div>`)}</div>
          <div class="card"><div class="card-h"><h3>Classes <small>الكلاسات</small></h3>${m.strikes && m.strikes.until >= N.today() ? N.pill('bad', 'ممنوع من الحجز لحد ' + N.fd(m.strikes.until)) : ''}</div>${bks.map(b => { const sl = R.slot(b.sl); return h`<div class="li"><div class="grow"><div class="t1">${R.cls(sl.c).ar}</div><div class="t2">${N.fd(b.d)} · ${N.fmin(sl.tm)}</div></div>${N.pill({ in: 'ac', wait: 'warn', came: 'ok', no: 'bad', late: 'bad', cxl: '' }[b.st], { in: 'محجوز', wait: 'انتظار', came: 'حضر', no: 'ماجاش', late: 'لغى متأخر', cxl: 'لغى' }[b.st])}</div>`; })}${!bks.length ? h`<div class="card-b mut small">مفيش حجوزات</div>` : ''}</div></div>
          <div class="card"><div class="card-h"><h3>Program <small>البرنامج</small></h3>${prog ? h`<span class="sp"></span><span class="tag">${R.uname(prog.coach)}</span>` : ''}</div>${prog ? h`<div class="card-b col" style="gap:14px"><b>${prog.name}</b>${prog.days.map(d => h`<div><div class="lbl" style="margin-bottom:6px">${d.n}</div>${d.ex.map(x => h`<div class="row small" style="padding:5px 0;border-bottom:1px dashed var(--line)"><span class="grow">${x[0]}</span><span class="num mut2">${x[1]} × ${x[2]}</span></div>`)}</div>`)}</div>` : h`<div class="card-b mut small">الكابتن لسه ماعملش برنامج</div>`}</div></div>`;
      },
      body: () => {
        const ms = S().meas.filter(x => x.m === m.id).sort(N.by('at'));
        return h`<div class="grid g2"><div class="card pad"><div class="row"><div class="lbl grow">Weight <small>الوزن (كجم)</small></div><button class="btn sm" data-meas>${ic('plus', 's')} قياس جديد</button></div>${ms.length > 1 ? N.chart.line(ms.map(x => ({ l: N.fd(x.at).split(' ').slice(0, 2).join(' '), y: x.w })), { h: 180, color: '#E10606' }) : N.empty('scale', 'محتاج قياسين على الأقل')}</div>
          <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th class="n">Weight</th><th class="n">Fat %</th><th class="n">Muscle</th><th class="n">Waist</th></tr></thead><tbody>${ms.slice().reverse().map(x => h`<tr><td>${N.fd(x.at)}</td><td class="n">${x.w}</td><td class="n">${x.fat ?? '—'}</td><td class="n">${x.mus ?? '—'}</td><td class="n">${x.waist ?? '—'}</td></tr>`)}</tbody></table></div>${!ms.length ? N.empty('scale', 'مفيش قياسات') : ''}</div></div>`;
      },
      notes: () => h`<div class="grid g2"><div class="card"><div class="card-h"><h3>Notes <small>ملاحظات الفريق</small></h3><span class="sp"></span><button class="btn sm" data-note>${ic('plus', 's')} ملاحظة</button></div><div class="card-b">${(m.notes || []).length ? h`<div class="tl">${m.notes.slice().reverse().map(n => h`<div class="ti"><b>${n.t}</b><div class="small mut">${R.uname(n.u)} · ${N.fdt(n.at)}</div></div>`)}</div>` : h`<span class="mut small">مفيش ملاحظات</span>`}</div></div>
        <div class="card pad"><div class="lbl" style="margin-bottom:8px">Waiver <small>إقرار السلامة</small></div>${m.waiver ? h`<div class="small mut2">اتمضى ${N.fdt(m.waiver.at)}${m.waiver.by ? ' قدام ' + R.uname(m.waiver.by) : ''}</div>${m.waiver.sig ? h`<img src="${m.waiver.sig}" alt="الإمضاء" style="max-width:260px;margin-top:10px;border:1px solid var(--line);border-radius:10px;background:#fff">` : ''}` : h`<button class="btn" data-waiver>${ic('sign', 's')} مضّيه</button>`}
          <div class="lbl" style="margin:16px 0 8px">Card <small>الكارت</small></div><div class="small mut2">كارت رقم ${m.card || 1}${(m.card || 1) > 1 ? ' · الكروت القديمة ملغية' : ''}</div>
          ${N.isDemo() ? '' : h`<div class="lbl" style="margin:16px 0 8px">Member app <small>أبلكيشن العضو</small></div><div class="small mut2">${m.app ? 'مفعّل من ' + N.fd(m.app) : m.act && m.act.exp > N.now() ? 'اتطلع له كود، لسه ما فعّلش' : 'لسه ما اتفعّلش'}</div><button class="btn sm" data-appcode style="margin-top:8px">${ic('phone', 's')} ${m.app ? 'New app code' : 'App code'}</button>`}</div></div>`,
      log: () => { const L = S().audit.filter(e => e.id === m.id || (e.t === 'invoice' && R.ix().inv.get(e.id) && R.ix().inv.get(e.id).m === m.id)).slice(-60).reverse(); return h`<div class="card"><div class="list">${L.map(e => h`<div class="li"><div class="grow"><div class="t1">${N.auditLabel(e.a)}</div><div class="t2">${e.d}</div></div><div style="text-align:end"><div class="small">${R.uname(e.u)}${e.ok ? h` <span class="tag warn">موافقة ${R.uname(e.ok)}</span>` : ''}</div><div class="tiny mut">${N.fdt(e.at)}</div></div></div>`)}${!L.length ? N.empty('history', 'مفيش عمليات مسجلة') : ''}</div></div>`; },
    };
    const drawTab = () => { N.set(tc, (T[tab] || T.over)()); N.animRings(tc); };
    drawTab();
    N.tabs(el.querySelector('#tabs'), v => { tab = N._mtab = v; drawTab(); });
    el.onclick = e => {
      const t = e.target;
      if (t.closest('[data-in]')) { N.go('#/desk'); setTimeout(() => N.deskOpen(m), 250); return; }
      if (t.closest('[data-renew]')) return N.renew(m);
      if (t.closest('[data-pay]')) return N.payDebt(m);
      if (t.closest('[data-waiver]')) return N.waiverFlow(m);
      if (t.closest('[data-appcode]')) {
        N.cloud.makeAppCode(m).then(code => N.modal({ body: h`<div class="pad-l" style="text-align:center"><div class="lbl">App code <small>كود تفعيل الأبلكيشن</small></div>
          <div class="en" style="font:800 44px/1.1 CG;letter-spacing:.18em;margin:14px 0 6px;direction:ltr">${code.slice(0, 3)} ${code.slice(3)}</div>
          <p class="small mut2" style="max-width:340px;margin:0 auto">قول الكود لـ${m.name.split(' ')[0]} أو ابعتهوله. يفتح أبلكيشن X2 ويختار «أول مرة؟ ادخل بالكود»، ويكتب رقمه ${N.phone(m)} والكود ده، ويختار باسورد. الكود شغال 24 ساعة ومرة واحدة بس.${m.app ? ' الكود الجديد بيخلّيه يختار باسورد جديد.' : ''}</p>
          <button class="btn pri" data-close style="margin-top:16px">تمام</button></div>` })).then(md => { if (md && md.el) md.el.onclick = e => { if (e.target.closest('[data-close]')) md.close(); }; N.render(); });
        return;
      }
      if (t.closest('[data-wa]')) return N.sendWa(m, 'أهلاً يا ' + m.name.split(' ')[0] + '، ', null);
      const mo = t.closest('[data-more]'); if (mo) return N.memberMenu(mo, m);
      const iv = t.closest('[data-inv]'); if (iv) return invMenu(iv, R.ix().inv.get(iv.dataset.inv));
      if (t.closest('[data-note]')) { N.ask({ title: 'Add note', label: 'الملاحظة', long: true }).then(v => { if (v) { R.note(m, v); N.render(); } }); return; }
      if (t.closest('[data-meas]')) return N.measFlow(m);
    };
  },
};
N.measFlow = m => {
  const sh = N.sheet({ title: 'Measurement', ar: 'قياس جديد · ' + m.name, icon: 'scale' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Weight <small>الوزن كجم</small></label><input class="inp num" name="w" inputmode="decimal" required></div><div class="field"><label>Body fat <small>نسبة الدهون %</small></label><input class="inp num" name="fat" inputmode="decimal"></div><div class="field"><label>Muscle <small>العضلات كجم</small></label><input class="inp num" name="mus" inputmode="decimal"></div><div class="field"><label>Waist <small>الوسط سم</small></label><input class="inp num" name="waist" inputmode="decimal"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = () => { const f = sh.body.querySelector('form'); const w = +f.w.value; if (!w || w < 25 || w > 300) return N.toast('الوزن مش منطقي', 'bad'); N.tx(s => { s.meas.push({ id: N.uid('q'), m: m.id, at: N.now(), w, fat: +f.fat.value || null, mus: +f.mus.value || null, waist: +f.waist.value || null, by: N.me.id }); N.audit.add(s, 'meas.add', 'member', m.id, m.name + ' · ' + w + ' كجم'); }); sh.close(); N.toast('القياس اتسجل', 'ok'); N.render(); };
};
})();
