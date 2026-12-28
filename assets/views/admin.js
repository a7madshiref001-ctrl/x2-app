/* X2 admin — overview, reports, team, security, settings */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;


/* revenue helpers */
const revBetween = (a, b, br) => N.sum(S().pays.filter(p => p.at >= a && p.at < b && (!br || p.b === br)), R.gymA);
const dayRev = (dk, br) => revBetween(N.parse(dk), N.parse(N.addD(dk, 1)), br);   // money days run midnight to midnight, like the drawer

/* ---------- overview ---------- */
N.views.home = {
  title: 'Overview', perm: 'reports',
  live() { if (N.$('#hfeed')) { N.set(N.$('#hk'), kpis()); N.count(N.$('#hk')); N.set(N.$('#hfeed'), miniFeed()); } },
  render(el) {
    const hr = new Date().getHours();
    const hi = hr < 12 && hr >= 5 ? 'Good morning' : hr < 17 && hr >= 12 ? 'Good afternoon' : 'Good evening';
    const fin = R.can('finance'), b = N.me.role === 'owner' ? null : N.branchId;
    const days = [...Array(30).keys()].map(i => N.addD(R.moneyDay(), i - 29));
    const al = R.alerts();
    const dk = N.today();
    const mem = S().members.filter(m => !m.arch && (!b || m.b === b));
    const cnt = { active: 0, expiring: 0, frozen: 0, expired: 0 }; mem.forEach(m => { const k = R.status(m).k; if (k in cnt) cnt[k]++; });
    const hrsT = new Array(24).fill(0), hrsA = new Array(24).fill(0);
    const st = N.bdStart(); S().ins.forEach(x => { if (x.v || (b && x.b !== b)) return; const hh = new Date(x.t).getHours(); if (x.t >= st) hrsT[hh]++; else if (x.t >= st - 28 * N.DAY) hrsA[hh] += 1 / 28; });
    const order = [...Array(24).keys()].map(i => (i + N.dayStart) % 24);
    const ppl = R.byPerson(N.branchId || 'b1', N.sod(N.now()));
    N.set(el, h`${N.ph(hi + ', ' + N.me.name.split(' ')[0], N.WD[new Date().getDay()] + ' ' + N.fd(N.now(), true) + (b ? ' · فرع ' + R.branch(b).name : ' · الفرعين'), h`<a class="btn" href="#/reports">${ic('bars', 's')} التقارير</a><a class="btn pri" href="#/desk">${ic('desk', 's')} الاستقبال</a>`)}
      <div id="hk">${kpis()}</div>
      ${al.length ? h`<div class="alerts" style="margin-top:14px">${al.map(a => h`<a class="al ${a.tone}" href="${a.go}"><span class="n">${a.n}</span><span>${a.t}</span></a>`)}</div>` : ''}
      <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);margin-top:14px" id="hgrid">
        <div class="col" style="gap:14px">
          ${fin ? h`<div class="card pad"><div class="row"><div class="lbl grow">Revenue · last 30 days <small>الإيراد اليومي</small></div><span class="num b">${N.mt(N.sum(days, d => dayRev(d, b)))}</span></div><div style="margin-top:10px">${N.chart.line(days.map(d => ({ l: N.fd(d).split(' ').slice(0, 2).join(' '), y: dayRev(d, b) })), { h: 210, fmt: N.mt, labels: 6 })}</div></div>` : ''}
          <div class="card pad"><div class="row"><div class="lbl grow">Traffic today vs usual <small>الدخول بالساعة · الأزرق النهارده</small></div></div><div style="margin-top:10px;position:relative">${N.chart.bars(order.map(hh => ({ l: (hh % 12 || 12) + (hh < 12 ? 'a' : 'p'), y: Math.round(hrsA[hh] * 10) / 10, c: 'var(--bg3)' })), { h: 150, labels: 8 })}<div style="position:absolute;inset:0">${N.chart.bars(order.map(hh => ({ l: '', y: hrsT[hh], ac: true })), { h: 150 })}</div></div></div>
          <div class="grid g2"><div class="card pad"><div class="lbl" style="margin-bottom:14px">Members <small>حالة الأعضاء</small></div>${N.chart.hbars([{ l: 'شغّال', v: cnt.active, tone: 'ok' }, { l: 'قرّب يخلص', v: cnt.expiring, tone: 'warn' }, { l: 'متجمّد', v: cnt.frozen, c: 'var(--vio)' }, { l: 'منتهي', v: cnt.expired, tone: 'bad' }])}</div>
            <div class="card pad"><div class="lbl" style="margin-bottom:14px">Plans sold · 30 days <small>اتباع إيه</small></div>${N.chart.hbars(planMix(b).slice(0, 5).map(x => ({ l: x[0], v: x[1], tone: 'ac' })))}</div></div>
          <div class="card"><div class="card-h"><h3>Floors <small>الدورين النهارده</small></h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Floor</th><th class="n">Inside</th><th class="n">Check-ins</th>${fin ? h`<th class="n">Revenue 30d</th>` : ''}<th class="n">Active</th></tr></thead><tbody>${R.floors().map(f => { const ids = new Set(S().members.filter(m => R.floorOf(m) === f.id).map(m => m.id)); const rev = N.sum(S().pays.filter(p => p.at > N.now() - 30 * N.DAY).filter(p => { const i = R.ix().inv.get(p.inv); return i && i.m && ids.has(i.m); }), R.gymA); return h`<tr><td>${N.flp(f.id)} <span class="mut small">${f.loc}</span></td><td class="n">${R.inside(N.branchId, N.now(), f.id).length}<span class="mut"> / ${f.cap}</span></td><td class="n">${R.todayIns(N.branchId, f.id).length}</td>${fin ? h`<td class="n">${N.fmt(rev)}</td>` : ''}<td class="n">${S().members.filter(m => ids.has(m.id) && ['active', 'expiring'].includes(R.status(m).k)).length}</td></tr>`; })}</tbody></table></div></div>
        </div>
        <div class="col" style="gap:14px">
          <div class="card"><div class="card-h"><h3>Live <small>اللي بيحصل دلوقتي</small></h3><span class="sp"></span><span class="live"><span class="live-dot"></span>Live</span></div><div id="hfeed">${miniFeed()}</div></div>
          <div class="card"><div class="card-h"><h3>Today by person <small>كل واحد عمل كام حركة النهارده</small></h3></div>${ppl.length ? ppl.map(x => h`<a class="li click" href="#/money/drawer">${N.av(R.user(x.u), 's')}<div class="grow"><div class="t1">${R.uname(x.u)}</div><div class="t2">${N.fmt(x.n)} حركة</div></div>${fin ? h`<span class="num small">${N.fmt(x.total)}</span>` : ''}</a>`) : h`<div class="card-b mut small">مفيش حركات لسه</div>`}</div>
          ${R.can('security') ? h`<a class="card pad" href="#/activity" style="display:block"><div class="row"><span class="av" style="background:var(--ink)">${ic('history')}</span><div class="grow"><b>Activity</b><div class="small mut">سجل الحركة: مين عمل إيه وإمتى · ${N.fmt(S().audit.filter(e => e.at >= N.bdStart()).length)} حركة النهارده</div></div>${ic('chev', 's')}</div></a><a class="card pad" href="#/security" style="display:block"><div class="row"><span class="av" style="background:var(--ok)">${ic('shield')}</span><div class="grow"><b>Security</b><div class="small mut">${S().logins.filter(l => !l.ok && l.at > N.now() - N.DAY).length} محاولة PIN غلط في 24 ساعة · ${S().audit.filter(e => e.ok && e.at > N.now() - 7 * N.DAY).length} موافقة مدير الأسبوع ده</div></div>${ic('chev', 's')}</div></a>` : ''}
          <div class="card"><div class="card-h"><h3>Tasks <small>مهام</small></h3><span class="sp"></span><button class="btn ghost sm" data-task>${ic('plus', 's')}</button></div>${S().tasks.filter(t => !t.done).map(t => h`<label class="li" style="cursor:pointer"><input type="checkbox" data-tk="${t.id}"><div class="grow"><div class="t1">${t.t}</div><div class="t2">${R.uname(t.u)} · ${N.inDays(N.diffD(N.today(), t.due))}</div></div></label>`)}</div>
        </div></div>`);
    if (innerWidth < 1100) el.querySelector('#hgrid').style.gridTemplateColumns = 'minmax(0,1fr)';
    el.onchange = e => { const t = e.target.closest('[data-tk]'); if (t) { N.tx(s => { const x = s.tasks.find(y => y.id === t.dataset.tk); x.done = true; N.audit.add(s, 'task.done', 'task', x.id, x.t); }); N.toast('خلصت', 'ok'); setTimeout(N.render, 400); } };
    el.onclick = async e => { if (e.target.closest('[data-task]')) { const t = await N.ask({ title: 'New task', label: 'المهمة' }); if (t) { N.tx(s => { const x = { id: N.uid('tk'), t, due: N.addD(N.today(), 1), u: N.me.id, done: false }; s.tasks.push(x); N.audit.add(s, 'task.add', 'task', x.id, t); }); N.render(); } } };
  },
};
const kpis = () => {
  const b = N.me.role === 'owner' ? null : N.branchId, fin = R.can('finance'), dk = N.today();
  const md = R.moneyDay(), today = dayRev(md, b); const avg = N.sum([...Array(14).keys()].map(i => dayRev(N.addD(md, -i - 1), b))) / 14;
  const ins = S().branches.filter(x => !b || x.id === b).reduce((s, br) => s + R.todayIns(br.id).length, 0);
  const inside = S().branches.filter(x => !b || x.id === b).reduce((s, br) => s + R.inside(br.id).length, 0);
  const newM = S().members.filter(m => (!b || m.b === b) && N.today(m.joined) === dk && !(m.tags || []).includes('day')).length;
  const moStart = N.parse(dk.slice(0, 8) + '01'); const newMo = S().members.filter(m => (!b || m.b === b) && m.joined >= moStart && !(m.tags || []).includes('day')).length;
  const active = S().members.filter(m => (!b || m.b === b) && ['active', 'expiring'].includes(R.status(m).k)).length;
  const tr = avg ? Math.round((today / avg - 1) * 100) : 0;
  return h`<div class="grid g4">${fin ? N.kpi({ l: 'Revenue today · إيراد النهارده', v: today, u: 'ج.م', s: h`<span class="trend ${tr >= 0 ? 'up' : 'down'}">${tr >= 0 ? '+' : ''}${tr}%</span> عن متوسط أسبوعين`, go: '#/money', i: 0 }) : ''}
    ${N.kpi({ l: 'Check-ins · دخلوا النهارده', v: ins, s: inside + ' جوّه دلوقتي', go: '#/desk', i: 1 })}
    ${N.kpi({ l: 'Active members · أعضاء شغّالين', v: active, s: newMo + ' جديد الشهر ده', go: '#/members?f=active', i: 2 })}
    ${N.kpi({ l: 'New today · مشتركين جداد', v: newM, go: '#/members', i: 3 })}</div>`;
};
const miniFeed = () => {
  const L = S().audit.filter(e => ['checkin', 'sale', 'member.add', 'class.book', 'freeze', 'checkin.override', 'refund', 'debt.collect', 'scan.reject'].includes(e.a)).slice(-9).reverse();
  return h`<div class="list feed">${L.map(e => h`<div class="li" style="animation:none"><span class="av s sq" style="background:${/override|refund|reject/.test(e.a) ? 'var(--warn)' : e.a === 'sale' ? 'var(--ok)' : 'var(--bg2)'};color:${/override|refund|reject|sale/.test(e.a) ? '#fff' : 'var(--ink2)'}">${ic({ checkin: 'in', sale: 'cash', 'member.add': 'userplus', 'class.book': 'zap', freeze: 'snow', 'checkin.override': 'shield', refund: 'receipt', 'debt.collect': 'wallet', 'scan.reject': 'ban' }[e.a] || 'info', 's')}</span><div class="grow" style="min-width:0"><div class="t1 ell">${N.auditLabel(e.a)}</div><div class="t2 ell">${e.d}</div></div><span class="tiny mut">${N.ago(e.at)}</span></div>`)}</div>`;
};
const planMix = (b, days = 30) => { const since = N.now() - days * N.DAY; const c = {}; S().subs.filter(x => x.at >= since && x.st !== 'cxl' && (!b || x.b === b || !x.b)).forEach(x => { const p = R.plan(x.p); if (p) c[p.ar] = (c[p.ar] || 0) + 1; }); return Object.entries(c).sort((x, y) => y[1] - x[1]); };

/* ---------- reports ---------- */
N.views.reports = {
  title: 'Reports', perm: 'reports',
  render(el, a) {
    let tab = a[0] || 'finance', range = 30;
    const fin = R.can('finance');
    const tabs = [...(fin ? [['finance', 'Finance', 'الفلوس']] : []), ['members', 'Members', 'الأعضاء'], ['attendance', 'Attendance', 'الحضور'], ['staff', 'Staff', 'الفريق']];
    if (!fin && tab === 'finance') tab = 'members';
    N.set(el, h`${N.ph('Reports', 'التقارير · ' + (N.me.role === 'owner' ? 'الفرعين' : 'فرع ' + R.branch(N.branchId).name), h`<div class="seg" id="rg"><span class="pill"></span>${[[7, '7 أيام'], [30, '30 يوم'], [90, '3 شهور'], [365, 'سنة']].map(x => h`<button data-v="${x[0]}" class="${x[0] === range ? 'on' : ''}">${x[1]}</button>`)}</div><button class="btn" data-print>${ic('print', 's')}</button><button class="btn" data-csv>${ic('download', 's')} CSV</button>`)}
      <div class="tabs" id="tabs">${tabs.map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div><div id="tc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tc');
    let rows = [];
    const T = {
      finance() {
        const b = N.me.role === 'owner' ? null : N.branchId; const end = N.now(), st = end - range * N.DAY;
        const pays = S().pays.filter(p => p.at >= st && (!b || p.b === b)); const exps = S().exps.filter(e => e.at >= st && (!b || e.b === b));
        const income = N.sum(pays, R.gymA), aside = N.sum(pays, R.aside), out = N.sum(exps, e => e.a);
        const byType = R.byType(pays);
        const byCat = {}; exps.forEach(e => byCat[R.EXP[e.cat]] = (byCat[R.EXP[e.cat]] || 0) + e.a);
        const byM = {}; pays.forEach(p => byM[R.METHODS[p.mt][1]] = (byM[R.METHODS[p.mt][1]] || 0) + R.gymA(p));
        const months = [...Array(12).keys()].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); d.setHours(0, 0, 0, 0); const a1 = d.getTime(); const d2 = new Date(d); d2.setMonth(d2.getMonth() + 1); return { l: N.MON_EN[d.getMonth()], y: revBetween(a1, d2.getTime(), b), e: N.sum(S().exps.filter(e => e.at >= a1 && e.at < d2.getTime() && (!b || e.b === b)), e => e.a) }; });
        const refunds = -N.sum(pays.filter(p => p.a < 0), R.gymA), disc = N.sum(S().invs.filter(i => i.at >= st && i.st !== 'void' && (!b || i.b === b)), i => (i.disc || 0) + (i.prAmt || 0));
        const owed = N.sum(S().members.filter(m => !b || m.b === b), m => R.balance(m).due);
        rows = [['Type', 'Amount'], ...Object.entries(byType), ['---', ''], ...Object.entries(byCat).map(([k, v]) => ['مصروف: ' + k, -v]), ['صافي', income - out]];
        return h`<div class="grid g4">${N.kpi({ l: 'Income · دخل', v: income, u: 'ج.م', i: 0 })}${N.kpi({ l: 'Expenses · مصروفات', v: out, u: 'ج.م', i: 1 })}${N.kpi({ l: 'Net · الصافي', v: income - out, u: 'ج.م', i: 2 })}${N.kpi({ l: 'Owed to gym · متأخرات', v: owed, u: 'ج.م', go: '#/money/debts', i: 3 })}</div>
          <div class="card pad" style="margin-top:14px"><div class="row"><div class="lbl grow">12 months <small>الدخل (أسود) والمصروفات (أحمر) بالشهر</small></div></div><div style="position:relative;margin-top:10px">${N.chart.bars(months.map(m => ({ l: m.l, y: m.y })), { h: 200, fmt: N.mt })}<div style="position:absolute;inset:0;opacity:.85">${N.chart.bars(months.map(m => ({ l: '', y: m.e * (Math.max(...months.map(x => x.y)) ? 1 : 0), c: 'var(--bad)' })).map((x, i, arr) => ({ ...x, y: x.y })), { h: 200 })}</div></div><div class="hint">الأعمدة الحمرا مقاسة بنفس السكيل تقريباً للمقارنة</div></div>
          <div class="grid g3" style="margin-top:14px"><div class="card pad"><div class="lbl" style="margin-bottom:14px">Income by type <small>الدخل حسب النوع</small></div>${N.chart.hbars(Object.entries(byType).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v, tone: 'ok' })), { fmt: N.mt })}</div>
          <div class="card pad"><div class="lbl" style="margin-bottom:14px">Expenses <small>المصروفات</small></div>${N.chart.hbars(Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v, tone: 'bad' })), { fmt: N.mt })}</div>
          <div class="card pad"><div class="lbl" style="margin-bottom:14px">Payment methods <small>طرق الدفع</small></div>${N.chart.hbars(Object.entries(byM).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v, tone: 'ac' })), { fmt: N.mt })}<div class="sum" style="margin-top:16px"><div class="r"><span>خصومات وأكواد</span><span class="v">${N.fmt(disc)}</span></div><div class="r"><span>استرجاعات</span><span class="v">${N.fmt(refunds)}</span></div>${aside ? h`<div class="r"><span>نص البرايفت اللي الكباتن استلموه كاش (مش في الدخل)</span><span class="v">${N.fmt(aside)}</span></div>` : ''}</div></div></div>`;
      },
      members() {
        const b = N.me.role === 'owner' ? null : N.branchId; const dk = N.today();
        const M = S().members.filter(m => (!b || m.b === b) && !(m.tags || []).includes('day'));
        const months = [...Array(12).keys()].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); d.setHours(0, 0, 0, 0); const a1 = d.getTime(); const d2 = new Date(d); d2.setMonth(d2.getMonth() + 1); return { l: N.MON_EN[d.getMonth()], y: M.filter(m => m.joined >= a1 && m.joined < d2.getTime()).length }; });
        const ended = S().subs.filter(x => R.ACCESS.includes(x.k) && x.k !== 'pass' && x.e < dk && x.e >= N.addD(dk, -range) && ['ok', 'up'].includes(x.st) && (!b || x.b === b || !x.b));
        const renewed = ended.filter(x => x.st === 'up' || R.subsOf(x.m).some(y => y !== x && R.ACCESS.includes(y.k) && y.s > x.s && y.s <= N.addD(x.e, 14)));
        const rate = ended.length ? Math.round(renewed.length / ended.length * 100) : 0;
        const src = {}; M.filter(m => m.joined >= N.now() - range * N.DAY).forEach(m => { const k = N.SRC[m.src] || m.src || 'مش متسجل'; src[k] = (src[k] || 0) + 1; });
        const ages = { 'أقل من 20': 0, '20–29': 0, '30–39': 0, '40–49': 0, '50+': 0 }; M.filter(m => ['active', 'expiring'].includes(R.status(m).k) && m.dob).forEach(m => { const a1 = N.age(m.dob); ages[a1 < 20 ? 'أقل من 20' : a1 < 30 ? '20–29' : a1 < 40 ? '30–39' : a1 < 50 ? '40–49' : '50+']++; });
        const act = M.filter(m => ['active', 'expiring'].includes(R.status(m).k)); const fem = act.filter(m => m.g === 'f').length;
        const exp30 = M.filter(m => { const s2 = R.status(m); return s2.sub && ['active', 'expiring'].includes(s2.k) && s2.sub.e <= N.addD(dk, 30) && !R.nextSub(m, s2.sub); });
        rows = [['No', 'Name', 'Phone', 'Plan', 'Ends'], ...exp30.map(m => [m.no, m.name, R.can('member_phone') ? m.ph : N.mph(m.ph), R.plan(R.status(m).sub.p).ar, R.status(m).sub.e])];
        return h`<div class="grid g4">${N.kpi({ l: 'Active · شغّالين', v: act.length, i: 0 })}${N.kpi({ l: 'Renewal rate · نسبة التجديد', v: rate, u: '%', s: renewed.length + ' من ' + ended.length + ' اشتراك خلص', i: 1 })}${N.kpi({ l: 'New · جداد', v: M.filter(m => m.joined >= N.now() - range * N.DAY).length, i: 2 })}${N.kpi({ l: 'Women · سيدات', v: act.length ? Math.round(fem / act.length * 100) : 0, u: '%', i: 3 })}</div>
          <div class="grid g2" style="margin-top:14px"><div class="card pad"><div class="lbl" style="margin-bottom:10px">New members by month <small>أعضاء جداد كل شهر</small></div>${N.chart.bars(months, { h: 180 })}</div><div class="card pad"><div class="lbl" style="margin-bottom:14px">Plan mix <small>الباقات المباعة</small></div>${N.chart.hbars(planMix(b, range).slice(0, 7).map(x => ({ l: x[0], v: x[1], tone: 'ac' })))}</div>
          <div class="card pad"><div class="lbl" style="margin-bottom:14px">Where they came from <small>المصادر</small></div>${N.chart.hbars(Object.entries(src).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v })))}</div><div class="card pad"><div class="lbl" style="margin-bottom:14px">Ages <small>الأعمار (الشغّالين)</small></div>${N.chart.hbars(Object.entries(ages).map(([k, v]) => ({ l: k, v, tone: 'ac' })))}</div></div>
          <div class="card" style="margin-top:14px"><div class="card-h"><h3>Ending in 30 days, not renewed <small>${exp30.length} عضو محتاجين مكالمة</small></h3></div><div class="list" style="max-height:360px;overflow:auto">${exp30.sort((x, y) => R.status(x).sub.e < R.status(y).sub.e ? -1 : 1).map(m => h`<a class="li click" href="#/member/${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${R.plan(R.status(m).sub.p).ar} · بيخلص ${N.fd(R.status(m).sub.e)}</div></div>${N.stp(R.status(m))}</a>`)}</div></div>`;
      },
      attendance() {
        const b = N.me.role === 'owner' ? null : N.branchId; const st = N.now() - range * N.DAY;
        const ins = S().ins.filter(x => !x.v && x.m && x.t >= st && (!b || x.b === b));
        const M = Array.from({ length: 7 }, () => new Array(24).fill(0)); ins.forEach(x => { const d = new Date(x.t); M[d.getDay()][d.getHours()]++; });
        const per = {}; ins.forEach(x => per[x.m] = (per[x.m] || 0) + 1);
        const top = Object.entries(per).sort((x, y) => y[1] - x[1]).slice(0, 10);
        const act = S().members.filter(m => (!b || m.b === b) && ['active', 'expiring'].includes(R.status(m).k));
        const risk = act.filter(m => { const li = R.lastIn(m); return !li || N.diffD(N.today(li.t), N.today()) >= 10; }).sort((x, y) => ((R.lastIn(x) || { t: 0 }).t - (R.lastIn(y) || { t: 0 }).t));
        const dayOrder = [6, 0, 1, 2, 3, 4, 5];
        rows = [['No', 'Name', 'Visits'], ...top.map(([id, n]) => [R.mem(id).no, R.mem(id).name, n])];
        return h`<div class="grid g4">${N.kpi({ l: 'Visits · زيارات', v: ins.length, i: 0 })}${N.kpi({ l: 'Per day · في اليوم', v: Math.round(ins.length / range), i: 1 })}${N.kpi({ l: 'Per member / week · للعضو في الأسبوع', v: act.length ? Math.round(ins.length / act.length / (range / 7) * 10) / 10 : 0, i: 2 })}${N.kpi({ l: 'At risk · مبطّلين ييجوا', v: risk.length, s: 'شغّالين وغايبين 10 أيام', i: 3 })}</div>
          <div class="card pad" style="margin-top:14px"><div class="lbl" style="margin-bottom:12px">Busy hours <small>الزحمة حسب اليوم والساعة · الأغمق أزحم</small></div>${N.chart.heat(dayOrder.map(d => M[d]), { days: dayOrder.map(d => N.WD[d]) })}</div>
          <div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h3>Most loyal <small>الأكتر حضوراً</small></h3></div>${top.map(([id, n], i) => { const m = R.mem(id); return h`<a class="li click" href="#/member/${id}"><span class="num b mut" style="width:20px">${i + 1}</span>${N.av(m, 's')}<div class="grow t1">${m.name}</div><b class="num">${n}</b></a>`; })}</div>
          <div class="card"><div class="card-h"><h3>At risk <small>محتاجين رسالة</small></h3></div><div class="list" style="max-height:440px;overflow:auto">${risk.slice(0, 25).map(m => { const li = R.lastIn(m); return h`<a class="li click" href="#/member/${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">${li ? 'آخر مرة ' + N.ago(li.t) : 'مجاش خالص'}</div></div>${N.stp(R.status(m))}</a>`; })}</div></div></div>`;
      },
      staff() {
        const st = N.now() - range * N.DAY;
        const U = S().users.filter(u => u.role !== 'coach' || true);
        const sales = {}, cnt = {}, ins = {}, ov = {}, disc = {};
        S().invs.filter(i => i.at >= st && i.st !== 'void').forEach(i => { sales[i.by] = (sales[i.by] || 0) + i.tot; cnt[i.by] = (cnt[i.by] || 0) + 1; if (i.disc) disc[i.by] = (disc[i.by] || 0) + i.disc; });
        S().ins.filter(x => x.t >= st && !x.v).forEach(x => { ins[x.by] = (ins[x.by] || 0) + 1; if (x.ov) ov[x.ov.by] = (ov[x.ov.by] || 0) + 1; });
        rows = [['Staff', 'Sales', 'Invoices', 'Check-ins', 'Discounts', 'Overrides approved'], ...U.map(u => [u.name, sales[u.id] || 0, cnt[u.id] || 0, ins[u.id] || 0, disc[u.id] || 0, ov[u.id] || 0])];
        return h`<div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Staff</th><th class="n">Sales · مبيعات</th><th class="n">Invoices</th><th class="n">Check-ins</th><th class="n">Discounts · خصومات</th><th class="n">Overrides · استثناءات</th></tr></thead><tbody>${U.filter(u => sales[u.id] || ins[u.id] || ov[u.id]).map(u => h`<tr><td class="main"><div class="row">${N.av(u, 's')}<div><b>${R.uname(u.id)}</b><div class="tiny mut">${R.ROLES[u.role].ar}</div></div></div></td><td class="n" data-l="مبيعات">${fin ? N.fmt(sales[u.id] || 0) : '•••'}</td><td class="n" data-l="فواتير">${cnt[u.id] || 0}</td><td class="n" data-l="دخول">${ins[u.id] || 0}</td><td class="n" data-l="خصومات">${fin ? N.fmt(disc[u.id] || 0) : '•••'}</td><td class="n" data-l="استثناءات">${ov[u.id] || 0}</td></tr>`)}<tr><td class="main"><div class="row"><span class="av s" style="background:var(--ac)">${ic('qr', 's')}</span><b>البوابة</b></div></td><td class="n">—</td><td class="n">—</td><td class="n">${ins.gate || 0}</td><td class="n">—</td><td class="n">—</td></tr></tbody></table></div></div>`;
      },
    };
    const draw = () => { N.set(tc, T[tab]()); N.count(tc); };
    draw();
    N.tabs(el.querySelector('#tabs'), v => { tab = v; history.replaceState(null, '', '#/reports/' + v); draw(); });
    N.seg(el.querySelector('#rg'), v => { range = +v; draw(); });
    el.onclick = async e => {
      if (e.target.closest('[data-print]')) { N.print(h`<div style="width:190mm;font:13px ES;direction:rtl"><h2 style="font:800 22px CG">${S().gym.name} · ${tab} · ${range} يوم</h2><div>${N.fdt(N.now())} · ${N.me.name}</div>${N.raw(tc.innerHTML)}</div>`); }
      if (e.target.closest('[data-csv]')) { const ap = await N.approve('export', 'تصدير تقرير ' + tab); if (!ap) return; N.csv(rows, 'x2-' + tab + '-' + range + 'd-' + N.today() + '.csv'); N.tx(s => N.audit.add(s, 'export', 'report', tab, 'تقرير ' + tab + ' · ' + range + ' يوم', null, ap.ok)); }
    };
  },
};

/* ---------- team ---------- */
N.views.staff = {
  title: 'Team', perm: null,
  render(el, a) {
    let tab = a[0] || 'team';
    const can = R.can('staff');
    const tabs = [['team', 'Team', 'الفريق'], ['att', 'Attendance', 'الحضور'], ...(R.can('roles') ? [['perm', 'Permissions', 'الصلاحيات']] : [])];
    N.set(el, h`${N.ph('Team', 'الفريق والصلاحيات', can ? h`<a class="btn" href="#/payroll">${ic('wallet', 's')} المرتبات</a><button class="btn pri" data-add>${ic('userplus', 's')} موظف جديد</button>` : '')}<div class="tabs" id="tabs">${tabs.map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div><div id="tc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tc'); const dk = N.today();
    const onDuty = u => S().att.find(x => x.u === u.id && !x.o && N.today(x.i) === dk);
    const T = {
      team: () => h`<div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${S().users.map((u, i) => { const d = onDuty(u); return h`<div class="card pad rise" style="--i:${i};${u.on ? '' : 'opacity:.5'}"><div class="row">${N.av(u, 'l')}<div class="grow" style="min-width:0"><b>${R.uname(u.id)}</b><div class="small mut">${R.ROLES[u.role].ar} · ${u.b ? R.branch(u.b).name : 'الفرعين'}</div>${R.post(u) ? h`<div class="tiny mut ell">${R.post(u)}</div>` : ''}</div></div><div class="row" style="margin-top:12px">${d ? N.pill('ok', 'موجود من ' + N.ft(d.i)) : N.pill('', 'مش موجود')}<span class="sp"></span>${can ? h`<button class="btn sm icon" data-u="${u.id}">${ic('more', 's')}</button>` : ''}</div></div>`; })}</div>`,
      att: () => { const days = [...Array(14).keys()].map(i => N.addD(dk, -i)); return h`<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Staff</th>${days.slice(0, 7).map(d => h`<th class="n">${N.WD[N.wd(d)]}<br><span class="tiny mut">${d.slice(8)}</span></th>`)}<th class="n">Hours · 14 يوم</th></tr></thead><tbody>${S().users.filter(u => u.role !== 'owner').map(u => { const A = S().att.filter(x => x.u === u.id); const hrs = N.sum(A.filter(x => x.i >= N.parse(days[13])), x => (x.o ? x.o - x.i : N.today(x.i) === dk ? N.now() - x.i : 0) / N.HOUR); return h`<tr><td><div class="row">${N.av(u, 's')}<b>${R.uname(u.id)}</b></div></td>${days.slice(0, 7).map(d => { const D = A.filter(y => N.today(y.i) === d).sort(N.by('i')), l = D[D.length - 1], x = l && { i: D[0].i, o: l.o }; return h`<td class="n small">${x ? h`<span>${N.ft(x.i)}</span><br><span class="mut">${x.o ? N.ft(x.o) : N.today(x.i) === dk ? 'لسه' : 'ما سجّلش خروج'}</span>` : h`<span class="mut">—</span>`}</td>`; })}<td class="n b">${Math.round(hrs)}</td></tr>`; })}</tbody></table></div></div>`; },
      perm: () => { const roles = ['manager', 'reception', 'coach']; return h`<div class="banner ac">${ic('shield')}<span>صاحب الجيم عنده كل الصلاحيات دايماً. أي تغيير هنا بيتسجل في السجل. الاسترجاع للمالك بس. مد الاشتراك والتجميد للمالك والمدير بس، والاستقبال بيبعتلهم طلب. تعديل الكلاسات ممكن يتفتح لموظف لوحده من <a class="b" href="#/settings">الإعدادات</a>.</span></div><div class="card"><div class="tbl-wrap"><table class="tbl perm"><thead><tr><th>Permission · الصلاحية</th>${roles.map(r => h`<th>${R.ROLES[r].en}<br><span class="tiny mut">${R.ROLES[r].ar}</span></th>`)}</tr></thead><tbody>${R.PERMS.map(p => h`<tr><td><b class="en">${p[1]}</b> <span class="mut small">${p[2]}</span></td>${roles.map(r => { const on = R.can(p[0], { role: r }), fixed = R.ONLY[p[0]]; if (fixed && !fixed.includes(r)) return h`<td><span class="mut" title="${fixed.map(x => R.ROLES[x].ar).join(' و ')} بس">${ic('lock', 's')}</span></td>`; return h`<td><button class="chk ${on ? 'on' : ''}" data-perm="${r}|${p[0]}" aria-label="${p[2]}">${on ? ic('check', 's') : ''}</button></td>`; })}</tr>`)}</tbody></table></div></div>`; },
    };
    const draw = () => N.set(tc, (T[tab] || T.team)());
    draw();
    N.tabs(el.querySelector('#tabs'), v => { tab = v; draw(); });
    el.onclick = async e => {
      const pb = e.target.closest('[data-perm]'); if (pb) { const [role, perm] = pb.dataset.perm.split('|'); const now = R.can(perm, { role }); const ap = await N.approve('roles', (now ? 'شيل' : 'إدّي') + ' «' + R.PERMS.find(p => p[0] === perm)[2] + '» ' + (now ? 'من' : 'لـ') + ' ' + R.ROLES[role].ar, { force: true }); if (!ap) return; N.tx(s => { s.perms = s.perms || {}; s.perms[role] = s.perms[role] || {}; s.perms[role][perm] = !now; N.audit.add(s, 'perm.change', 'role', role, (now ? 'اتشالت «' : 'اتدّت «') + R.PERMS.find(p => p[0] === perm)[2] + '» ' + (now ? 'من ' : 'لـ ') + R.ROLES[role].ar, null, ap.ok); }); draw(); return; }
      if (e.target.closest('[data-add]')) return staffAdd();
      const ub = e.target.closest('[data-u]'); if (ub) { const u = R.user(ub.dataset.u); N.menu(ub, [...(R.can('security') ? [{ l: 'سجل حركاته', icon: 'history', fn: () => N.go('#/activity?r=mo&u=' + u.id) }] : []), { l: 'غيّر الـ PIN', icon: 'key', dis: !mayTouch(u), fn: async () => { const p1 = await N.ask({ title: 'New PIN', text: u.name, label: '4 أرقام', type: 'password' }); if (!p1 || !/^\d{4}$/.test(p1)) return p1 && N.toast('الـ PIN لازم 4 أرقام', 'bad'); if (N.weakPin(p1)) { if (!N.isDemo()) return N.toast('ده PIN سهل ومعروف (زي 1234 أو رقم متكرر). اختار غيره', 'bad'); N.toast('ده PIN سهل. يفضل تغيّره', 'warn'); } const ap = await N.approve('staff', 'تغيير PIN ' + u.name, { force: N.me.role !== 'owner' || N.me.id === u.id, filter: bigOnly(u) }); if (!ap) return; const rec = await N.crypto.hashPin(p1); N.tx(s => { s.users.find(x => x.id === u.id).pin = rec; N.audit.add(s, 'staff.pin', 'user', u.id, u.name, null, ap.ok); }); N.toast('الـ PIN اتغيّر', 'ok'); } }, ...(u.role !== 'owner' && u.on && !N.isDemo() ? [{ l: u.app ? 'كود أبلكيشن جديد' : u.role === 'coach' ? 'كود أبلكيشن الكابتن' : 'كود أبلكيشن الموظف', icon: 'phone', dis: !mayTouch(u), fn: () => coachAppCode(u) }] : []), { l: u.on ? 'وقّف الحساب' : 'رجّع الحساب', icon: 'ban', tone: u.on ? 'bad' : '', dis: u.id === N.me.id || u.role === 'owner' || !mayTouch(u), fn: async () => { const ap = await N.approve('staff', (u.on ? 'إيقاف ' : 'تشغيل ') + u.name); if (!ap) return; N.tx(s => { const x = s.users.find(y => y.id === u.id); x.on = !x.on; x.offAt = x.on ? null : N.dk(); N.audit.add(s, 'staff.toggle', 'user', u.id, u.name + ' · ' + (x.on ? 'شغال' : 'متوقف'), null, ap.ok); }); draw(); } }]); }
    };
  },
};
/* the owner's account is the owner's alone, and a manager's account is touched by the owner or by that manager */
const mayTouch = u => N.me.role === 'owner' || u.id === N.me.id || !['owner', 'manager'].includes(u.role);
const bigOnly = u => ['owner', 'manager'].includes(u.role) ? x => x.role === 'owner' || x.id === N.me.id : undefined;
/* everyone on the team signs in to the X2 app on their own phone with their mobile number, after a one-time code from here */
const coachAppCode = async u => {
  const v = await N.ask({ title: 'Staff app', text: (u.app ? 'مفعّل من ' + N.fd(u.app) + '. الكود الجديد بيخلّيه يختار باسورد جديد. ' : '') + 'رقم الموبايل اللي ' + R.uname(u.id) + ' هيدخل بيه الأبلكيشن', label: 'رقم الموبايل', type: 'tel', value: u.ph || '' });
  if (!v) return;
  const ph = N.normPhone(v);
  if (!N.okPhone(ph)) return N.toast('اكتب رقم موبايل مصري، 11 رقم', 'bad');
  if (S().users.some(x => x.id !== u.id && x.role !== 'owner' && x.on && N.normPhone(x.ph) === ph)) return N.toast('الرقم ده متسجل لموظف تاني', 'bad');
  const ap = await N.approve('staff', 'كود أبلكيشن لـ ' + R.uname(u.id), { filter: bigOnly(u) }); if (!ap) return;
  const code = await N.cloud.makeCoachCode(u, ph);
  const md = N.modal({ body: h`<div class="pad-l" style="text-align:center"><div class="lbl">Staff app code <small>كود أبلكيشن الموظف</small></div>
    <div class="en" style="font:800 44px/1.1 CG;letter-spacing:.18em;margin:14px 0 6px;direction:ltr">${code.slice(0, 3)} ${code.slice(3)}</div>
    <p class="small mut2" style="max-width:340px;margin:0 auto">قول الكود لـ${R.uname(u.id)}. يفتح أبلكيشن X2 ويختار «أول مرة؟ ادخل بالكود»، ويكتب رقمه ${N.fph(ph)} والكود ده، ويختار باسورد. بعد كده بيدخل برقمه والباسورد، ${u.role === 'coach' ? 'والأبلكيشن بيفتحله صفحة الكباتن وفيها كود الحضور' : 'والأبلكيشن بيفتحله كود الحضور بتاعه'}. الكود شغال 24 ساعة ومرة واحدة بس.</p>
    <button class="btn pri" data-close style="margin-top:16px">تمام</button></div>` });
  if (md && md.el) md.el.onclick = e => { if (e.target.closest('[data-close]')) md.close(); };
};
const staffAdd = () => {
  const sh = N.sheet({ title: 'New staff', ar: 'موظف جديد', icon: 'userplus' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Name</label><input class="inp" name="name"></div><div class="field"><label>Role</label><select class="inp" name="role">${['reception', 'coach', ...(N.me.role === 'owner' ? ['manager'] : [])].map(r => h`<option value="${r}">${R.ROLES[r].ar}</option>`)}</select></div><div class="field"><label>Branch</label><select class="inp" name="b">${S().branches.map(b => h`<option value="${b.id}">${b.name}</option>`)}</select></div><div class="field"><label>PIN <small>4 أرقام</small></label><input class="inp num" name="pin" inputmode="numeric" maxlength="4"></div><div class="field"><label>Salary <small>المرتب</small></label><input class="inp num" name="sal"></div><div class="field"><label>Gender</label><select class="inp" name="g"><option value="m">راجل</option><option value="f">ست</option></select></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => { const f = sh.body.querySelector('form'); if (!f.name.value.trim() || !/^\d{4}$/.test(f.pin.value)) return N.toast('الاسم والـ PIN (4 أرقام) مطلوبين', 'bad'); if (!N.isDemo() && N.weakPin(f.pin.value)) return N.toast('ده PIN سهل ومعروف (زي 1234 أو رقم متكرر). اختار غيره', 'bad'); const ap = await N.approve('staff', 'موظف جديد: ' + f.name.value); if (!ap) return; const pin = await N.crypto.hashPin(f.pin.value); N.tx(s => { const u = { id: N.uid('u'), name: f.name.value.trim(), role: f.role.value, b: f.b.value, pin, g: f.g.value, fl: f.role.value === 'coach' ? f.g.value : null, sal: +f.sal.value || 0, ptPct: 0, salePct: f.role.value === 'reception' ? 2 : 0, on: true, since: N.today(), photo: null, qs: N.crypto.hex(N.crypto.rand(16)) }; s.users.push(u); N.audit.add(s, 'staff.add', 'user', u.id, u.name + ' · ' + R.ROLES[u.role].ar, null, ap.ok); }); sh.close(); N.render(); };
};

/* ---------- security ---------- */
N.views.security = {
  title: 'Security', perm: 'security',
  render(el) {
    const s = S(), rules = s.settings.rules, now = N.now();
    const fail24 = s.logins.filter(l => !l.ok && l.at > now - N.DAY);
    const appr = s.audit.filter(e => e.ok && e.at > now - 7 * N.DAY);
    const ovr = s.ins.filter(x => x.ov && x.t > N.bdStart());
    const rej = s.audit.filter(e => e.a === 'scan.reject' && e.at > now - 7 * N.DAY);
    const clockOk = now >= (s.meta.maxTs || 0) - 5 * N.MIN;
    const csp = !!document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    const card = (ok, icon, t, d, extra = '') => h`<div class="card pad rise"><div class="row top"><span class="av" style="background:${ok === true ? 'var(--ok)' : ok === false ? 'var(--bad)' : 'var(--warn)'}">${ic(icon)}</span><div class="grow"><b>${t}</b><div class="small mut2" style="margin-top:3px">${d}</div>${extra}</div></div></div>`;
    N.set(el, h`${N.ph('Security', 'الأمان وسجل العمليات', h`<button class="btn line-bad" data-panic>${ic('lock', 's')} اقفل كل الشاشات</button>`)}
      <div class="grid g3">
        ${card(!ST.mem, 'lock', 'Encrypted on this device', ST.mem ? 'التشفير مش شغال على المتصفح ده' : 'البيانات متشفرة AES-256 بمفتاح محبوس في الجهاز ومينفعش يتنسخ. لو حد نقل ملفات المتصفح لجهاز تاني مش هيقدر يقرأها.')}
        ${card(true, 'key', 'PINs are never stored', 'كل PIN محفوظ كبصمة PBKDF2 بـ 120,000 لفة وملح مختلف لكل موظف. مفيش PIN مكتوب في أي مكان.')}
        ${card(null, 'history', 'Tamper-proof log', N.fmt(s.audit.length) + ' عملية متسلسلة. كل عملية فيها بصمة اللي قبلها، فأي تعديل أو مسح بيبان.', h`<div class="row" style="margin-top:10px"><button class="btn sm pri" data-verify>${ic('shield', 's')} افحص السجل</button><span class="small" data-vres></span></div><div class="bar ac" style="margin-top:8px;height:5px" hidden data-vbar><i style="width:0;animation:none"></i></div>`)}
        ${card(fail24.length < 5, 'fingerprint', N.fmt(fail24.length) + ' wrong PINs in 24h', 'بعد ' + rules.pinTries + ' محاولات غلط الحساب بيتقفل ' + rules.pinLock + ' ثانية والمدة بتتضاعف. كل محاولة متسجلة.')}
        ${card(true, 'clock', 'Auto-lock after ' + rules.lockMin + ' min', 'الشاشة بتتقفل لوحدها لو محدش لمسها. Ctrl+L تقفلها فوراً.')}
        ${card(appr.length < 40, 'shield', appr.length + ' manager approvals this week', 'الاسترجاع، الإلغاء، الدخول الاستثنائي والتصدير كلهم بـ PIN المدير، والموافقة بتتسجل باسمه.')}
        ${card(ovr.length < 5, 'door', ovr.length + ' overrides today', 'دخول استثنائي النهارده. كل واحد بسببه واسم اللي وافق.')}
        ${card(rej.length === 0 ? true : null, 'qr', rej.length + ' rejected codes this week', 'كود الموبايل بيتغيّر كل 30 ثانية، والكارت عليه توقيع ورقم إصدار. السكرين شوت والكارت القديم بيترفضوا.')}
        ${card(clockOk, 'alert', clockOk ? 'Device clock OK' : 'Device clock moved back', clockOk ? 'ساعة الجهاز ماشية صح، محدش رجّعها عشان يسجّل بتاريخ قديم.' : 'ساعة الجهاز أقدم من آخر عملية متسجلة. اتأكد من الساعة.')}
        ${card(csp, 'shield', 'Locked page', 'الصفحة مقفولة على ملفاتها بس (CSP)، وكل اسم أو نص بيتكتب بيتنضف قبل ما يظهر عشان محدش يحقن كود.')}
        ${card(null, 'download', 'Backups', 'نسخة يومية تلقائية على الجهاز (آخر 7 أيام)، ونسخة متشفرة بباسورد تنزلها وتحفظها برّه.', h`<div class="row w" style="margin-top:10px;gap:6px">${R.can('backup') ? h`<button class="btn sm" data-bk>${ic('download', 's')} نزّل نسخة</button>${N.isDemo() ? h`<label class="btn sm">${ic('upload', 's')} رجّع نسخة<input type="file" accept=".x2" hidden data-rs></label>` : ''}` : h`<span class="small mut">لصاحب الجيم بس</span>`}<span class="small mut" data-snaps></span></div>`)}
        ${card(rules.maskPhones, 'eyeoff', 'Privacy', 'الأرقام بتظهر مخفية للي مالوش صلاحية، والملاحظات الطبية للمدير والكابتن بس، والتصدير بموافقة وعليه اسم اللي صدّر.')}
      </div>
      <a class="card pad" href="#/activity" style="display:block;margin-top:16px" data-actlink><div class="row"><span class="av" style="background:var(--ink)">${ic('history')}</span><div class="grow"><b>Activity</b><div class="small mut2">سجل الحركة: كل حاجة اتعملت، مين عملها وإمتى ومن أنهي جهاز</div></div>${ic('chev', 's')}</div></a>
      ${N.isDemo() ? '' : h`<div class="card" style="margin-top:16px"><div class="card-h"><h3>Server watch <small>اللي السيرفر رفضه أو سجّله: محاولات دخول غلط، تعديلات اترفضت، وتغيير في الفلوس والأسعار والموظفين</small></h3><span class="sp"></span><button class="btn sm" data-watch>${ic('shield', 's')} اعرض آخر 7 أيام</button></div><div data-wlist></div></div>`}
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Sign-ins <small>الدخول على السيستم</small></h3></div><div class="list" style="max-height:320px;overflow:auto">${s.logins.slice(-40).reverse().map(l => h`<div class="li">${N.av(R.user(l.u), 's')}<div class="grow"><div class="t1">${R.uname(l.u)}</div><div class="t2">${l.dev || ''}${l.why ? ' · ' + l.why : ''}</div></div>${N.pill(l.ok ? 'ok' : 'bad', l.ok ? 'دخل' : 'PIN غلط')}<span class="tiny mut">${N.fdt(l.at)}</span></div>`)}</div></div>`);
    N.db.keys().then(ks => { const sn = ks.filter(k => String(k).startsWith('snap:')).sort(); const x = el.querySelector('[data-snaps]'); if (x) x.textContent = sn.length ? sn.length + ' نسخة على الجهاز · آخر واحدة ' + N.fd(sn[sn.length - 1].slice(5)) : ''; }).catch(() => { });
    const WK = { 'login.fail': ['bad', 'باسورد غلط في الأبلكيشن'], 'code.fail': ['bad', 'كود تفعيل غلط'], limit: ['bad', 'اتقفل بعد محاولات كتير'], 'push.refused': ['warn', 'السيرفر رفض تعديل'], change: ['', 'تعديل حساس'], delete: ['warn', 'مسح'] };
    const WC = { invs: 'فاتورة', pays: 'دفعة', plans: 'باقة', promos: 'كود خصم', prods: 'منتج', users: 'موظف', subs: 'اشتراك', _: 'إعدادات' };
    const wDetail = x => {
      const i = x.info || {};
      if (x.k === 'change' || x.k === 'delete') return (WC[i.c] || i.c) + (i.name ? ' · ' + i.name : '') + ' · ' + Object.entries(i.diff || {}).slice(0, 4).map(([k, v]) => Array.isArray(v) ? k + ': ' + JSON.stringify(v[0]) + ' ← ' + JSON.stringify(v[1]) : k).join(' · ');
      if (x.k === 'push.refused') return (i.kind || '') + ' · ' + (i.n || 0) + ' سطر · ' + (i.rows || []).map(r => (r.c || '') + ':' + (r.why || '')).join(' ');
      return i.what ? ({ login: 'دخول', code: 'كود', join: 'اشتراك جديد', lead: 'فورم الموقع' })[i.what] || i.what : '';
    };
    el.onclick = async e => {
      if (e.target.closest('[data-watch]')) {
        const box = el.querySelector('[data-wlist]'); N.set(box, h`<div class="card-b small mut2">بيجيب من السيرفر...</div>`);
        try {
          const L = await N.cloud.rpc('x2_watch', { p_days: 7, p_lim: 300 });
          N.set(box, L.length ? h`<div class="list" style="max-height:420px;overflow:auto">${L.map(x => h`<div class="li"><div class="grow"><div class="t1">${N.pill((WK[x.k] || [''])[0], (WK[x.k] || ['', x.k])[1])} <span class="num">${x.who || ''}</span></div><div class="t2" style="direction:ltr;text-align:right;word-break:break-word">${wDetail(x)}</div></div><span class="small mut">${N.fdt(x.at)}</span></div>`)}</div>` : h`<div class="card-b small mut2">مفيش حاجة متسجلة في آخر 7 أيام.</div>`);
        } catch (err) { N.set(box, h`<div class="card-b small" style="color:var(--bad)">${/owner only/.test(err.message) ? 'السجل ده بيتفتح من جهاز المالك بس.' : N.cloud.errText(err)}</div>`); }
        return;
      }
      if (e.target.closest('[data-verify]')) {
        const res = el.querySelector('[data-vres]'), bar = el.querySelector('[data-vbar]'); bar.hidden = false; res.textContent = 'بيفحص...';
        const r = await N.audit.verify(S(), p => { bar.firstElementChild.style.width = (p * 100).toFixed(0) + '%'; });
        bar.firstElementChild.style.width = '100%';
        res.innerHTML = r.ok ? String(h`<b style="color:var(--ok)">سليم · ${N.fmt(r.n)} عملية · ${r.head}</b>`) : String(h`<b style="color:var(--bad)">اتلعب فيه عند عملية رقم ${r.e.i}</b>`);
        N.toast(r.ok ? 'السجل سليم ومحدش عدّل فيه' : 'فيه تعديل في السجل عند رقم ' + r.e.i, r.ok ? 'ok' : 'bad');
      }
      if (e.target.closest('[data-panic]')) { if (await N.confirm({ title: 'Lock every screen', text: 'كل الشاشات المفتوحة على السيستم هتتقفل وتطلب PIN.', ok: 'اقفل الكل', tone: 'bad', icon: 'lock' })) { ST.say({ t: 'lockall' }); N.tx(s2 => N.audit.add(s2, 'lock.all', 'user', N.me.id, 'قفل طوارئ لكل الشاشات')); N.lock('manual'); } }
      if (e.target.closest('[data-bk]')) {
        const p1 = await N.ask({ title: 'Backup password', text: 'النسخة هتتشفر بالباسورد ده. من غيره مش هتتفتح، فاحفظه كويس.', label: 'باسورد (8 حروف على الأقل)', type: 'password' }); if (!p1) return; if (p1.length < 8) return N.toast('الباسورد قصير', 'bad');
        const p2 = await N.ask({ title: 'Confirm', label: 'اكتبه تاني', type: 'password' }); if (p1 !== p2) return N.toast('الباسورد مش متطابق', 'bad');
        const ap = await N.approve('backup', 'تنزيل نسخة كاملة متشفرة'); if (!ap) return;
        N.tx(s2 => N.audit.add(s2, 'backup', 'system', null, 'نسخة احتياطية متشفرة', null, ap.ok));
        const blob = await N.backup.make(S(), p1); N.download(blob, 'x2-backup-' + N.today() + '.x2'); N.toast('النسخة نزلت متشفرة', 'ok');
      }
    };
    el.onchange = async e => {
      const f = e.target.closest('[data-rs]'); if (!f || !f.files[0] || !N.isDemo()) return;
      const pass = await N.ask({ title: 'Restore', text: 'كل البيانات الحالية هتتبدل بالنسخة دي', label: 'باسورد النسخة', type: 'password' }); if (!pass) return;
      try {
        const data = await N.backup.read(f.files[0], pass);
        if (!data.members || !data.audit || !data.users) throw new Error('الملف ناقص');
        const v = await N.audit.verify(data); if (!v.ok) throw new Error('سجل النسخة متعدّل');
        const ap = await N.approve('backup', 'استرجاع نسخة فيها ' + data.members.length + ' عضو', { force: true }); if (!ap) return;
        N.audit.add(data, 'restore', 'system', null, 'اترجعت نسخة ' + f.files[0].name, null, ap.ok);
        await ST.replace(data, 'restore'); N.toast('النسخة اترجعت', 'ok'); N.shell(); N.render();
      } catch (err) { N.toast(err.message, 'bad'); }
      f.value = '';
    };
  },
};

/* ---------- settings ---------- */
const RULES_UI = [
  ['Check-in', 'الدخول', [
    ['passback', 'num', 'الدخول المتكرر بعد كام دقيقة يتعتبر مشكلة'], ['passbackMode', 'mode', 'الدخول المتكرر'], ['genderMode', 'mode3', 'لو مش فترته (رجالة/سيدات)'], ['hoursMode', 'mode', 'لو الفرع مقفول'],
    ['debtDays', 'num', 'الفلوس المتأخرة تبقى مشكلة بعد كام يوم (0 = لأ)'], ['debtMode', 'mode', 'الفلوس المتأخرة'], ['grace', 'num', 'أيام سماح بعد ما الاشتراك يخلص'],
    ['autoScan', 'bool', 'لو الكود سليم سجّل الدخول لوحده'], ['clearAfter', 'num', 'الكارت يختفي بعد كام ثانية'], ['autoOut', 'num', 'يتحسب خرج بعد كام دقيقة'], ['expDays', 'num', 'قرّب يخلص لما يفضل كام يوم'],
  ]],
  ['Money', 'الفلوس', [
  ]],
  ['Freeze', 'التجميد', [
    ['freezeMin', 'num', 'أقل تجميد بالأيام'],
  ]],
  ['Privacy & security', 'الخصوصية والأمان', [
    ['ladiesPrivacy', 'bool', 'صور السيدات وملاحظاتهم الطبية للستات والمالك بس'], ['floorGate', 'mode', 'عضو دخل من مدخل الدور الغلط'],
    ['lockMin', 'num', 'قفل الشاشة بعد كام دقيقة من غير استخدام'], ['pinTries', 'num', 'كام محاولة PIN غلط قبل القفل'], ['pinLock', 'num', 'مدة القفل بالثواني'], ['maskPhones', 'bool', 'خبّي الأرقام عن اللي مالوش صلاحية'],
  ]],
];
N.views.settings = {
  title: 'Settings', perm: 'settings',
  render(el) {
    const s = S(), r = s.settings.rules;
    const ctl = (k, t) => t === 'bool' ? h`<label class="sw"><input type="checkbox" data-k="${k}" ${r[k] ? N.raw('checked') : ''}><span></span></label>` : t === 'num' ? h`<input class="inp num" data-k="${k}" value="${r[k]}" style="width:100px;min-height:38px" inputmode="numeric">` : h`<select class="inp" data-k="${k}" style="width:auto;min-height:38px">${(t === 'mode3' ? [['warn', 'تحذير'], ['deny', 'منع'], ['off', 'مش مهم']] : [['warn', 'تحذير'], ['deny', 'منع']]).map(([v, l]) => h`<option value="${v}" ${r[k] === v ? N.raw('selected') : ''}>${l}</option>`)}</select>`;
    N.set(el, h`${N.ph('Settings', 'الإعدادات · كل تغيير بيتسجل في السجل')}
      <div class="grid g2">
        <div class="card"><div class="card-h"><h3>Gym <small>بيانات الجيم</small></h3></div><div class="card-b fgrid"><div class="field"><label>Name</label><input class="inp" data-g="name" value="${s.gym.name}"></div><div class="field"><label>الاسم بالعربي</label><input class="inp" data-g="ar" value="${s.gym.ar}"></div><div class="field"><label>Phone</label><input class="inp num" data-g="phone" value="${s.gym.phone}"></div><div class="field"><label>Instagram</label><input class="inp" data-g="ig" value="${s.gym.ig || ''}"></div><div class="field full"><label>Receipt footer <small>آخر سطر في الإيصال</small></label><input class="inp" data-rc value="${s.settings.receipt.footer}"></div></div></div>
        <div class="card"><div class="card-h"><h3>Branch & floors <small>الفرع والدورين</small></h3></div>${s.branches.map(b => h`<div class="li" style="align-items:flex-start"><span class="av s sq" style="background:var(--ac)">${ic('building', 's')}</span><div class="grow"><div class="t1">${b.name} · ${b.en}</div><div class="t2">${b.addr}</div><div class="t2">${b.desk || 'استقبال واحد في الدور الأرضي للدورين، وبعده باب للرجالة يطلع الدور الأول وباب للسيدات في الأرضي'}</div><div class="t2">${[6, 0, 1, 2, 3, 4, 5].map(d => N.WD[d] + ' ' + R.hoursText(b.id, d)).join(' · ')}</div></div></div>${(b.floors || []).map(f => h`<div class="li"><span style="width:30px"></span>${N.flp(f.id)}<div class="grow small mut2">${f.loc} · سعة ${f.cap} · ${s.users.filter(u => u.role === 'coach' && u.on && R.myFl(u) === f.id).length} كباتن</div></div>`)}`)}</div>
      </div>
      ${RULES_UI.map(([en, ar, items]) => h`<div class="card" style="margin-top:14px"><div class="card-h"><h3>${en} <small>${ar}</small></h3></div>${items.map(([k, t, l]) => h`<div class="li"><div class="grow small b">${l}</div>${ctl(k, t)}</div>`)}</div>`)}
      <div class="card" style="margin-top:14px" id="dc"><div class="card-h"><h3>Ready discounts <small>الخصومات الجاهزة</small></h3><span class="sp"></span>${N.me.role === 'owner' ? h`<button class="btn sm pri" data-dnew>${ic('plus', 's')} خصم جديد</button>` : h`<span class="tag">${ic('lock', 's')} المالك بس</span>`}</div>
        <div class="li"><div class="grow small mut2">بتظهر زراير جاهزة في أي اشتراك جديد أو تجديد، والموظف يضغط عليها على طول. أي خصم غيرها بيتكتب يدوي ولازم معاه السبب.</div></div>
        ${R.discs(true).map(d => h`<div class="li"><div class="grow"><div class="t1">${d.ar}</div><div class="t2">${R.discText(d)}</div></div>${N.me.role === 'owner' ? h`<button class="btn ghost sm icon" data-dedit="${d.id}" aria-label="عدّل ${d.ar}">${ic('edit', 's')}</button><label class="sw"><input type="checkbox" data-don="${d.id}" aria-label="تشغيل ${d.ar}" ${d.on ? N.raw('checked') : ''}><span></span></label>` : N.pill(d.on ? 'ok' : '', d.on ? 'شغّال' : 'مقفول')}</div>`)}${!R.discs(true).length ? h`<div class="card-b mut small">مفيش خصومات جاهزة</div>` : ''}</div>
      <div class="card" style="margin-top:14px" id="ap"><div class="card-h"><h3>App payments <small>التحويل من الأبلكيشن</small></h3></div>
        <div class="li"><div class="grow small mut2">الأرقام دي بتظهر للعضو وهو بيجدّد. الطريقة اللي رقمها فاضي مش بتظهر.</div></div>
        <div class="card-b fgrid"><div class="field"><label>InstaPay <small>رقم أو عنوان إنستاباي</small></label><input class="inp" dir="ltr" data-ap="insta" value="${(s.gym.pay || {}).insta || ''}"></div><div class="field"><label>Name <small>الاسم اللي هيظهر للعضو</small></label><input class="inp" data-ap="instaN" value="${(s.gym.pay || {}).instaN || ''}"></div><div class="field"><label>Vodafone Cash <small>رقم المحفظة</small></label><input class="inp num" data-ap="vf" value="${(s.gym.pay || {}).vf || ''}"></div></div></div>
      ${N.me.role === 'owner' ? h`<div class="card" style="margin-top:14px" id="st"><div class="card-h"><h3>Students <small>الطلبة</small></h3></div><div class="li"><div class="grow"><div class="t1">${R.students().length ? N.fmt(R.students().length) + ' عضو متعلّم عليهم طلبة' : 'مفيش حد متعلّم عليه طالب'}</div><div class="t2">أول كل سيزون: شيل العلامة من الكل، واللي لسه طالب يجيب الإثبات للاستقبال من جديد. الاشتراكات الشغالة بتكمّل عادي.</div></div><button class="btn sm line-bad" data-stu ${R.students().length ? '' : N.raw('disabled')}>شيل علامة كل الطلبة</button></div></div>` : ''}
      <div class="card" style="margin-top:14px" id="cp"><div class="card-h"><h3>Who can edit classes <small>الخصوصية والأمان · مين يقدر يعدّل الكلاسات</small></h3></div>
        <div class="li"><span class="av s" style="background:var(--ink)">${ic('shield', 's')}</span><div class="grow small mut2">${R.can('classes', { role: 'manager' }) ? 'المالك والمدير يقدروا دايمًا. ' : 'المالك يقدر دايمًا. '}افتحها لأي موظف تاني: يغيّر المواعيد والكباتن والأماكن من الكلاسات الموجودة، وكل تعديل بيتسجل باسمه. الكابتن بيعدّل من جهاز الجيم مش من موبايله.</div></div>
        ${s.users.filter(u => u.on && u.role !== 'owner' && !(u.role === 'manager' && R.can('classes', { role: 'manager' }) && !(u.px && 'classes' in u.px))).map(u => h`<div class="li">${N.av(u, 's')}<div class="grow"><div class="t1">${R.uname(u.id)}</div><div class="t2">${R.ROLES[u.role].ar}</div></div><label class="sw"><input type="checkbox" data-px="${u.id}" aria-label="تعديل الكلاسات لـ ${u.name}" ${R.can('classes', u) ? N.raw('checked') : ''}><span></span></label></div>`)}</div>
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Devices <small>الأجهزة والشاشات</small></h3></div><div class="li"><div class="grow"><div class="t1">بوابة الدخول (كشك)</div><div class="t2">شاشة جنب الباب الأعضاء بيمسحوا عليها الكود</div></div><a class="btn sm" href="gate.html" target="_blank">افتح البوابة</a></div><div class="li"><div class="grow"><div class="t1">أبلكيشن الأعضاء</div><div class="t2">العضو بيشوف اشتراكه ويجدّد ويطلع الكود</div></div><a class="btn sm" href="member.html" target="_blank">افتح الأبلكيشن</a></div><div class="li"><div class="grow"><div class="t1">الجهاز ده</div><div class="t2">${N.device.name} · ${N.device.id}</div></div></div></div>
      ${R.can('backup') && N.isDemo() ? h`<div class="card" style="margin-top:14px;border-color:#EBC0BA"><div class="card-h"><h3>Demo data <small>البيانات التجريبية</small></h3></div><div class="li"><div class="grow"><div class="t1">ابدأ نضيف</div><div class="t2">يمسح الأعضاء والفلوس والحضور ويسيب الفروع والباقات والموظفين والإعدادات</div></div><button class="btn sm line-bad" data-clean>ابدأ نضيف</button></div><div class="li"><div class="grow"><div class="t1">رجّع الديمو من الأول</div><div class="t2">بيانات تجريبية جديدة حوالين النهارده</div></div><button class="btn sm" data-reseed>جهّز ديمو جديد</button></div></div>` : ''}`);
    const save = async (label, fn) => { const ap = await N.approve('settings', label); if (!ap) { N.render(); return; } N.tx(s2 => { fn(s2); N.audit.add(s2, 'settings', 'settings', null, label, null, ap.ok); }); N.toast('اتحفظ', 'ok'); };
    const discs = () => R.discs(true).map(d => Object.assign({}, d));
    el.onchange = async e => {
      if (e.target.dataset.don) { const L = discs(), d = L.find(x => x.id === e.target.dataset.don); d.on = e.target.checked; R.setDiscs(L, d.ar + ' ' + R.discText(d) + ' · ' + (d.on ? 'اتشغّل' : 'اتقفل')); N.toast('اتحفظ', 'ok'); return; }
      if (e.target.dataset.px) {
        const t = e.target, u = R.user(t.dataset.px), on = t.checked;
        const ap = await N.approve('roles', (on ? 'فتح' : 'قفل') + ' تعديل الكلاسات لـ ' + R.uname(u.id), { force: true }); if (!ap) { t.checked = !on; return; }
        R.grant(u, 'classes', on === R.can('classes', { role: u.role }) ? null : on, ap.ok); N.toast(on ? R.uname(u.id) + ' يقدر يعدّل الكلاسات' : 'اتقفلت عن ' + R.uname(u.id), 'ok'); return;
      }
      const k = e.target.dataset.k; if (k) { const t = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : +e.target.value; const old = r[k]; if (typeof t === 'number' && !(t >= 0)) { N.toast('اكتب رقم مظبوط', 'bad'); N.render(); return; } const nice = v => v === true ? 'شغّال' : v === false ? 'مقفول' : ({ warn: 'تحذير', deny: 'منع', off: 'مش مهم' })[v] || v, lb = (RULES_UI.flatMap(x => x[2]).find(x => x[0] === k) || [k, '', k])[2]; save(lb + ': من ' + nice(old) + ' لـ ' + nice(t), s2 => { s2.settings.rules[k] = t; }); return; }
      const g = e.target.dataset.g; if (g) { const v = e.target.value.trim(); save('بيانات الجيم · ' + ({ name: 'الاسم بالإنجليزي', ar: 'الاسم', phone: 'التليفون', ig: 'إنستجرام' })[g] + ': من ' + (s.gym[g] || 'فاضي') + ' لـ ' + (v || 'فاضي'), s2 => { s2.gym[g] = v; }); return; }
      const pk = e.target.dataset.ap; if (pk) { const v = pk === 'instaN' ? e.target.value.trim() : N.latin(e.target.value).replace(/\s/g, ''); if (pk === 'vf' && v && !N.okPhone(N.normPhone(v))) { N.toast('اكتب رقم موبايل مصري، 11 رقم', 'bad'); N.render(); return; }
        const ap = await N.approve('settings', 'رقم التحويل في الأبلكيشن: ' + (v || 'فاضي'), { force: true, filter: x => x.role === 'owner' }); if (!ap) { N.render(); return; }
        N.tx(s2 => { const was = (s2.gym.pay || {})[pk]; s2.gym.pay = Object.assign({}, s2.gym.pay, { [pk]: v }); N.audit.add(s2, 'settings', 'settings', null, 'رقم التحويل في الأبلكيشن (' + pk + '): من ' + (was || 'فاضي') + ' لـ ' + (v || 'فاضي'), null, ap.ok); }); N.toast('اتحفظ', 'ok'); return; }
      if ('rc' in e.target.dataset) { const v = e.target.value.trim(); save('آخر سطر في الإيصال: من ' + (s.settings.receipt.footer || 'فاضي') + ' لـ ' + (v || 'فاضي'), s2 => { s2.settings.receipt.footer = v; }); return; }
    };
    const discEdit = id => {
      const old = id && R.discs(true).find(x => x.id === id), d = old || { ar: '', v: '', pct: true };
      const sh = N.sheet({ title: old ? 'Edit discount' : 'New discount', ar: old ? 'تعديل خصم جاهز' : 'خصم جاهز جديد', icon: 'percent' });
      sh.set(h`<form class="fgrid"><div class="field full"><label>Name <small>الاسم اللي الموظف هيشوفه</small></label><input class="inp" name="ar" value="${d.ar}" maxlength="30" placeholder="مثلاً: عرض الدراسة"></div><div class="field"><label>Amount <small>قيمة الخصم</small></label><input class="inp num" name="v" inputmode="decimal" value="${d.v}"></div><div class="field"><label>Type <small>النوع</small></label><select class="inp" name="t"><option value="pct" ${d.pct ? N.raw('selected') : ''}>نسبة %</option><option value="egp" ${d.pct ? '' : N.raw('selected')}>مبلغ ثابت ج.م</option></select></div></form>`,
        h`${old ? h`<button class="btn line-bad" data-del>امسحه</button>` : ''}<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
      const f = sh.body.querySelector('form'); f.onsubmit = e => { e.preventDefault(); go(); };
      const go = () => {
        const ar = f.ar.value.trim(), v = +N.latin(f.v.value).replace(/[,%\s]/g, ''), pct = f.t.value === 'pct';
        if (!ar) return N.toast('اكتب اسم الخصم', 'bad');
        if (!(v > 0) || (pct && v > 100)) return N.toast(pct ? 'النسبة لازم تبقى من 1 لـ 100' : 'اكتب مبلغ مظبوط', 'bad');
        const L = discs(), n = { id: old ? old.id : N.uid('dc'), ar, v, pct, on: old ? old.on : true }, i = L.findIndex(x => x.id === n.id);
        if (i < 0) L.push(n); else L[i] = n;
        R.setDiscs(L, (old ? old.ar + ' ' + R.discText(old) + ' ← ' : 'جديد: ') + n.ar + ' ' + R.discText(n)); sh.close(); N.toast('الخصم اتحفظ', 'ok'); N.render();
      };
      sh.foot.querySelector('[data-go]').onclick = go;
      const del = sh.foot.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!(await N.confirm({ title: 'Delete discount', text: 'خصم «' + old.ar + '» هيختفي من شاشة الاشتراك. الاشتراكات القديمة مش هتتأثر.', ok: 'امسح', tone: 'bad', icon: 'trash' }))) return; R.setDiscs(discs().filter(x => x.id !== old.id), 'اتمسح: ' + old.ar + ' ' + R.discText(old)); sh.close(); N.toast('اتمسح', 'ok'); N.render(); };
    };
    el.onclick = async e => {
      if (N.me.role === 'owner' && e.target.closest('[data-stu]')) { const n = R.students().length; if (!n || !(await N.confirm({ title: 'Clear students', text: 'علامة «طالب» هتتشال من ' + N.fmt(n) + ' عضو. مش هيقدروا يجدّدوا بباقات الطلبة غير لما الاستقبال يعلّم عليهم تاني.', ok: 'شيل العلامة من الكل', tone: 'bad', icon: 'users' }))) return; const ap = await N.approve('settings', 'شيل علامة كل الطلبة (' + n + ')', { force: true }); if (!ap) return; R.clearStudents(ap.ok); N.toast('العلامة اتشالت من ' + N.fmt(n) + ' عضو', 'ok'); N.render(); return; }
      if (N.me.role === 'owner' && e.target.closest('[data-dnew]')) return discEdit();
      const de = e.target.closest('[data-dedit]'); if (de && N.me.role === 'owner') return discEdit(de.dataset.dedit);
      if (N.isDemo() && e.target.closest('[data-clean]')) { if (!(await N.confirm({ title: 'Start clean', text: 'كل الأعضاء والفلوس والحضور هيتمسحوا من الجهاز ده. خد نسخة الأول لو محتاجها.', ok: 'امسح وابدأ', tone: 'bad', icon: 'trash' }))) return; const ap = await N.approve('backup', 'مسح البيانات والبدء من الصفر', { force: true }); if (!ap) return; const ns = N.cleanState(S()); N.audit.add(ns, 'restore', 'system', null, 'بداية نضيفة', null, ap.ok); await ST.replace(ns, 'clean'); N.toast('السيستم بقى نضيف', 'ok'); N.shell(); N.go(N.home()); }
      if (N.isDemo() && e.target.closest('[data-reseed]')) { if (!(await N.confirm({ title: 'New demo', text: 'هيتعمل جيم تجريبي جديد ويتمسح الحالي.', ok: 'جهّز', icon: 'renew' }))) return; const ap = await N.approve('backup', 'ديمو جديد', { force: true }); if (!ap) return; N.toast('بيتجهّز...', 'info'); const ns = await N.seed(); await ST.replace(ns, 'seed'); location.reload(); }
    };
  },
};
})();
