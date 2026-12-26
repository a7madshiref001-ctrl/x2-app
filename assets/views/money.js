/* X2 money — payments, invoices, debts, expenses, the drawer · plans */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const mtName = k => (R.METHODS[k] || [k, R.PAY_FROM[k] || k])[1];

N.views.money = {
  title: 'Payments', perm: 'sell',
  render(el, a) {
    const fin = R.can('finance');
    let tab = (a[0] === 'today' && !fin) || a[0] === 'shift' ? 'drawer' : a[0] || 'drawer';
    const tabs = [['drawer', 'Drawer', 'الدرج'], ...(fin ? [['today', 'Today', 'النهارده']] : []), ['invoices', 'Invoices', 'الفواتير'], ['debts', 'Debts', 'المتأخرات'], ...(R.can('expense') ? [['expenses', 'Expenses', 'المصروفات']] : [])];
    N.set(el, h`${N.ph('Payments', 'الفلوس والدرج · فرع ' + R.branch(N.branchId).name, h`<button class="btn pri" data-day>${ic('ticket', 's')} تذكرة يوم</button>`)}
      <div class="tabs" id="tabs">${tabs.map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div><div id="tc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tc');
    const b = N.branchId, st = N.sod(N.now());
    const T = {
      today() {
        const pays = S().pays.filter(p => p.b === b && p.at >= st);
        const inv = S().invs.filter(i => i.b === b && i.at >= st).sort(N.by('at', -1));
        const by = {}; Object.keys(R.METHODS).forEach(k => by[k] = 0); pays.forEach(p => by[p.mt] += R.gymA(p));
        const tot = N.sum(pays, R.gymA), aside = R.asideBy(b, st), exp = N.sum(S().exps.filter(e => e.b === b && e.at >= st), e => e.a);
        const kinds = R.byType(pays);
        return h`${fin ? h`<div class="grid g4">${N.kpi({ l: 'Collected · اتحصّل النهارده', v: tot, u: 'ج.م', i: 0 })}${N.kpi({ l: 'Cash · كاش', v: by.cash, u: 'ج.م', i: 1 })}${N.kpi({ l: 'Digital · فيزا وإنستاباي وفودافون', v: by.card + by.insta + by.vf + by.bank, u: 'ج.م', i: 2 })}${N.kpi({ l: 'Expenses · مصروفات', v: exp, u: 'ج.م', i: 3 })}</div>
          <div class="grid g2" style="margin-top:14px"><div class="card pad"><div class="lbl" style="margin-bottom:14px">By method <small>حسب طريقة الدفع</small></div>${N.chart.hbars(Object.entries(by).filter(([, v]) => v).map(([k, v]) => ({ l: mtName(k), v })), { fmt: N.mt })}</div><div class="card pad"><div class="lbl" style="margin-bottom:14px">By type <small>حسب النوع</small></div>${N.chart.hbars(Object.entries(kinds).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v, tone: 'ac' })), { fmt: N.mt })}</div></div>` : ''}
          ${bankCard(b)}${asideCard(aside)}<div class="card" style="margin-top:14px"><div class="card-h"><h3>Today's invoices <small>فواتير النهارده</small></h3><span class="sp"></span><span class="tag">${inv.length}</span></div>${invTable(inv)}</div>`;
      },
      drawer() {
        const now = N.now(), see = N.drawerSeen(), f = R.cashFlow(b, st, now), left = R.inDrawer(b, now), base = Math.round(left - f.net);
        const mv = S().moves.filter(x => (x.b || 'b1') === b && x.at >= st).sort(N.by('at', -1));
        const r = (l, v, c) => h`<div class="r ${c || ''}"><span>${l}</span><span class="v">${v}</span></div>`;
        return h`${N.dayBox()}<div class="grid g2"><div class="card pad-l"><div class="row"><span class="live-dot"></span><b>درج النهارده</b><span class="mut small">بيتصفّى لوحده الساعة 12 بالليل</span></div>
          ${see ? h`<div class="sum" data-drawer style="margin-top:16px">${base ? r('كان في الدرج', N.fmt(base)) : ''}${r('كاش اتحصّل', N.fmt(f.sales))}${f.refunds ? r('استرجاع كاش', '-' + N.fmt(f.refunds)) : ''}${f.cin ? r('إدخال فلوس', N.fmt(f.cin)) : ''}${f.cout ? r('صرف من الدرج', '-' + N.fmt(f.cout)) : ''}${f.exp ? r('مصروفات كاش', N.fmt(-f.exp)) : ''}${r('في الدرج دلوقتي', N.mt(left), 'tot')}</div>`
            : h`<div class="sum" style="margin-top:16px">${r('في الدرج دلوقتي', '••••', 'tot')}</div>`}
          <div class="row w" style="margin-top:16px">${see ? h`<button class="btn" data-hide>${ic('eyeoff', 's')} خبّي</button>` : h`<button class="btn" data-see>${ic('eye', 's')} كشف الدرج</button>`}<button class="btn" data-mv="in">${ic('plus', 's')} إدخال فلوس</button><button class="btn" data-mv="out">${ic('minus', 's')} صرف من الدرج</button></div></div>
          <div class="card"><div class="card-h"><h3>Drawer moves <small>حركات الدرج النهارده</small></h3></div>${mv.length ? mv.map(x => h`<div class="li"><span class="av s sq" style="background:${x.k === 'in' ? 'var(--ok)' : 'var(--bad)'}">${ic(x.k === 'in' ? 'plus' : 'minus', 's')}</span><div class="grow"><div class="t1">${x.why}</div><div class="t2">${N.ft(x.at)} · ${R.uname(x.by)}${x.ok ? ' · موافقة ' + R.uname(x.ok) : ''}</div></div><b class="num">${N.fmt(x.a)}</b></div>`) : h`<div class="card-b mut small">مفيش حركات</div>`}</div></div>${see || fin ? asideCard(R.asideBy(b, st)) : ''}${owedCard(b)}
          <div class="card" style="margin-top:14px"><div class="card-h"><h3>By person <small>${fin ? 'كل واحد عمل إيه النهارده' : 'حركاتك النهارده'}</small></h3></div>${peopleTable(R.byPerson(b, st, now).filter(x => fin || x.u === N.me.id), fin || see)}</div>${fin ? daysCard(b) : ''}`;
      },
      invoices() {
        const all = S().invs.filter(i => i.b === b).sort(N.by('at', -1));
        return h`<div class="card"><div class="card-b row w"><div class="inp-ic grow" style="min-width:220px">${ic('search', 's')}<input class="inp" id="iq" placeholder="رقم فاتورة أو اسم عضو" data-live="1"></div><select class="inp" id="ik" style="width:auto"><option value="">كل الفواتير</option><option value="due">عليها فلوس</option><option value="void">ملغية</option><option value="ref">فيها استرجاع</option></select></div><div id="il" style="border-top:1px solid var(--line)">${invTable(all.slice(0, 80))}</div></div>`;
      },
      debts() {
        const rows = S().members.filter(m => m.b === b).map(m => ({ m, bal: R.balance(m) })).filter(x => x.bal.due > 0).sort((x, y) => y.bal.lateDays - x.bal.lateDays || y.bal.due - x.bal.due);
        const tot = N.sum(rows, x => x.bal.due), over = N.sum(rows, x => x.bal.over);
        return h`<div class="grid g3">${N.kpi({ l: 'Owed · إجمالي المتأخرات', v: tot, u: 'ج.م', i: 0 })}${N.kpi({ l: 'Overdue · فات ميعادها', v: over, u: 'ج.م', i: 1 })}${N.kpi({ l: 'Members · أعضاء', v: rows.length, i: 2 })}</div>
          <div class="card" style="margin-top:14px"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Member</th><th class="n">Owes</th><th>Due · الميعاد</th><th>Late</th><th></th></tr></thead><tbody>${rows.map(x => h`<tr><td class="main"><a class="row" href="#/member/${x.m.id}">${N.av(x.m, 's')}<span class="b">${x.m.name}</span><span class="mut tiny">#${x.m.no}</span></a></td><td class="n" data-l="عليه"><b style="color:var(--bad)">${N.fmt(x.bal.due)}</b></td><td data-l="الميعاد">${N.fd(x.bal.next)}</td><td data-l="متأخر">${x.bal.lateDays ? N.pill('bad', N.days(x.bal.lateDays)) : N.pill('', 'لسه')}</td><td><div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm" data-remind="${x.m.id}">${ic('wa', 's')} فكّره</button><button class="btn sm pri" data-collect="${x.m.id}">حصّل</button></div></td></tr>`)}</tbody></table></div>${!rows.length ? N.empty('check', 'مفيش متأخرات', 'كله دافع') : ''}</div>`;
      },
      expenses() {
        const list = S().exps.filter(e => e.b === b).sort(N.by('at', -1));
        const mo = N.today().slice(0, 7); const thisMo = list.filter(e => N.dk(e.at).startsWith(mo));
        const byCat = {}; thisMo.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + e.a);
        return h`<div class="grid g2"><div class="card pad"><div class="row" style="margin-bottom:14px"><div class="lbl grow">This month <small>مصروفات الشهر ده · ${N.mt(N.sum(thisMo, e => e.a))}</small></div><button class="btn sm pri" data-exp>${ic('plus', 's')} مصروف</button></div>${N.chart.hbars(Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: R.EXP[k], v, tone: 'bad' })), { fmt: N.mt })}</div>
          <div class="card"><div class="list" style="max-height:440px;overflow:auto">${list.slice(0, 60).map(e => h`<div class="li"><div class="grow"><div class="t1">${R.EXP[e.cat]} · ${e.why}</div><div class="t2">${N.fd(e.at)} · ${mtName(e.mt)} · ${R.uname(e.by)}${e.ok ? ' · موافقة ' + R.uname(e.ok) : ''}</div></div><b class="num">${N.fmt(e.a)}</b></div>`)}</div></div></div>`;
      },
    };
    const draw = () => {
      N.set(tc, T[tab] ? T[tab]() : T.drawer()); N.count(tc);
      const iq = tc.querySelector('#iq'), ik = tc.querySelector('#ik');
      if (iq) { const f = () => { const q = iq.value.trim(); const k = ik.value; let list = S().invs.filter(i => i.b === b); if (k === 'due') list = list.filter(i => R.due(i) > 0); if (k === 'void') list = list.filter(i => i.st === 'void'); if (k === 'ref') list = list.filter(i => R.refunded(i) > 0); if (q) { const ids = new Set(R.search(q, 50).map(m => m.id)); list = list.filter(i => String(i.no) === q.replace('#', '') || ids.has(i.m)); } N.set(tc.querySelector('#il'), invTable(list.sort(N.by('at', -1)).slice(0, 120))); }; iq.oninput = f; ik.onchange = f; }
    };
    draw();
    N.tabs(el.querySelector('#tabs'), v => { tab = v; history.replaceState(null, '', '#/money/' + v); draw(); });
    el.onclick = async e => {
      const t = e.target;
      if (t.closest('[data-day]')) return N.dayPass();
      if (t.closest('[data-see]')) { if (await reveal(again)) draw(); return; }
      if (t.closest('[data-hide]')) { seen = null; draw(); return; }
      if (t.closest('[data-dayclose]')) return N.dayPeek();
      const mv = t.closest('[data-mv]'); if (mv) return moveFlow(mv.dataset.mv, draw);
      const bk = t.closest('[data-bk]'); if (bk) { R.bankOk([bk.dataset.bk]); return draw(); }
      const cp = t.closest('[data-cpay]'); if (cp) return N.coachPayFlow(cp.dataset.cpay, draw);
      if (t.closest('[data-exp]')) return expFlow(draw);
      const iv = t.closest('[data-inv]'); if (iv) return N.invMenu(iv, R.ix().inv.get(iv.dataset.inv));
      const c = t.closest('[data-collect]'); if (c) return N.payDebt(R.mem(c.dataset.collect));
      const rm = t.closest('[data-remind]'); if (rm) { const m = R.mem(rm.dataset.remind); const bal = R.balance(m); N.sendWa(m, R.fill(S().tpls.find(x => x.k === 'debt').t, m, { amount: N.mt(bal.due), due: N.fd(bal.next) }), 'debt'); return; }
      const pp = t.closest('[data-person]'); if (pp) return personView(b, pp.dataset.person, st, N.now(), again);
      const dd = t.closest('[data-dayof]'); if (dd) return dayView(b, dd.dataset.dayof);
    };
    const again = () => { if (tab === 'drawer' && tc.isConnected) draw(); };
    const tick = setInterval(() => { if (!N.overlayOpen()) again(); }, 30000);
    return () => clearInterval(tick);
  },
};
/* the coaches' halves of today: cash beside the drawer, not in it */
const asideCard = L => L.length ? h`<div class="card" data-asides style="margin-top:14px"><div class="card-h"><h3>Set aside <small>على جنب للكباتن النهارده · مش محسوبة في الدرج</small></h3><span class="sp"></span><b class="num">${N.mt(N.sum(L, x => x.a))}</b></div>${L.map(x => h`<div class="li">${N.av(R.user(x.u) || { name: '؟' }, 's')}<div class="grow t1">${R.uname(x.u)}</div><b class="num">${N.fmt(x.a)}</b></div>`)}</div>` : '';
const invTable = list => list.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>#</th><th>Time</th><th>Member · العضو</th><th>Items</th><th>Method</th><th class="n">Total</th><th class="n">Due</th><th></th></tr></thead><tbody>${list.map(i => { const m = i.m && R.mem(i.m); const due = R.due(i); const pays = R.paysOf(i); return h`<tr><td class="main ${i.st === 'void' ? 'void' : ''}"><b>#${i.no}</b> ${i.st === 'void' ? N.pill('bad', 'ملغية') : R.refunded(i) ? N.pill('warn', 'استرجاع') : ''}</td><td data-l="الوقت">${N.fdt(i.at)}</td><td data-l="العضو">${m ? h`<a href="#/member/${m.id}" class="b">${m.name}</a>` : h`<span class="mut">${i.name || 'عميل'}</span>`}</td><td data-l="البنود" class="small">${i.lines.map(l => l.d + (l.q > 1 ? ' ×' + l.q : '')).join(' + ')}</td><td data-l="الدفع" class="small">${[...new Set(pays.filter(p => p.a > 0).map(p => mtName(p.mt)))].join(' + ') || '—'}</td><td class="n" data-l="الإجمالي">${N.fmt(i.tot)}</td><td class="n" data-l="الباقي">${due ? h`<b style="color:var(--bad)">${N.fmt(due)}</b>` : '0'}</td><td><button class="btn ghost sm icon" data-inv="${i.id}" aria-label="خيارات">${ic('more', 's')}</button></td></tr>`; })}</tbody></table></div>` : N.empty('receipt', 'مفيش فواتير');
/* every movement is on the account that made it: one line per person, and a press opens what they did */
const peopleTable = (L, see) => { const m = v => see ? N.fmt(v) : '••••'; return L.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Who</th><th class="n">حركات</th><th class="n">كاش</th><th class="n">فيزا وتحويلات</th><th class="n">استرجاع</th><th class="n">مصروف وصرف</th><th class="n">صافي اللي حصّله</th><th></th></tr></thead><tbody>${L.map(x => h`<tr class="click" data-person="${x.u}"><td class="main"><div class="row">${N.av(R.user(x.u), 's')}<b>${R.uname(x.u)}</b></div></td><td class="n" data-l="حركات">${N.fmt(x.n)}</td><td class="n" data-l="كاش">${m(x.cash)}</td><td class="n" data-l="فيزا وتحويلات">${m(x.other)}</td><td class="n" data-l="استرجاع">${m(x.back)}</td><td class="n" data-l="مصروف وصرف">${m(x.out)}</td><td class="n b" data-l="صافي اللي حصّله">${m(x.total)}</td><td>${ic('chev', 's')}</td></tr>`)}</tbody></table></div>` : h`<div class="card-b mut small">مفيش حركات لسه</div>`; };
const personView = async (b, u, from, to, done) => {
  if (!R.can('finance') && (u !== N.me.id || !(await reveal(done)))) return;
  done && done();
  const x = R.byPerson(b, from, to).find(y => y.u === u); if (!x) return;
  const s = N.sheet({ title: R.uname(u), ar: 'حركاته يوم ' + N.fd(N.dk(from)), wide: true, foot: false, icon: 'cash' });
  s.set(h`<div class="grid g4">${[['كاش', x.cash], ['فيزا وتحويلات', x.other], ['استرجاع', x.back], ['صافي اللي حصّله', x.total]].map(y => h`<div class="card pad sunk"><div class="tiny mut">${y[0]}</div><b class="num" style="font-size:20px">${N.fmt(y[1])}</b></div>`)}</div>
    <div class="card" style="margin-top:14px"><div class="list">${x.L.map(l => {
      const i = l.k === 'pay' && R.ix().inv.get(l.x.inv), m = i && i.m && R.mem(i.m);
      const t1 = l.k === 'pay' ? '#' + (i ? i.no : '') + ' · ' + (m ? m.name : (i && i.name) || 'عميل') : l.k === 'move' ? l.x.why : (R.EXP[l.x.cat] || '') + ' · ' + l.x.why;
      const t2 = l.k === 'pay' ? mtName(l.x.mt) + (l.x.kind === 'refund' ? ' · استرجاع' : l.x.kind === 'debt' ? ' · تحصيل متأخرات' : '') + (l.cs > 0 ? ' · غير ' + N.mt(l.cs) + ' على جنب لـ' + R.uname(l.x.cu) : l.cs < 0 ? ' · غير ' + N.mt(-l.cs) + ' من ' + R.uname(l.x.cu) : '') : l.k === 'move' ? (l.x.k === 'in' ? 'إدخال للدرج' : 'صرف من الدرج') : 'مصروف · ' + mtName(l.x.mt);
      return h`<div class="li"><div class="grow"><div class="t1">${t1}</div><div class="t2">${N.ft(l.at)} · ${t2}</div></div><b class="num" style="${l.a < 0 ? 'color:var(--bad)' : ''}">${N.fmt(l.a)}</b></div>`; })}</div></div>`);
};
/* a closed day, person by person */
const dayView = (b, dk) => {
  const from = N.parse(dk), to = N.parse(N.addD(dk, 1)) - 1;
  const s = N.sheet({ title: 'Closed day', ar: N.WD[N.wd(dk)] + ' ' + N.fd(dk), wide: true, foot: false, icon: 'cash' });
  s.set(h`<div class="card">${peopleTable(R.byPerson(b, from, to), true)}</div>`);
  s.body.onclick = e => { const p = e.target.closest('[data-person]'); if (p) personView(b, p.dataset.person, from, to); };
};
/* owner and manager: what each closed day made, and the cash that left the drawer at midnight */
const daysCard = b => { const days = [1, 2, 3, 4, 5, 6, 7].map(i => R.dayClose(b, N.addD(R.moneyDay(), -i))).filter(x => x.n || x.drawer || x.exp); return days.length ? h`<div class="card" style="margin-top:14px"><div class="card-h"><h3>Closed days <small>الأيام اللي اتقفلت الساعة 12</small></h3></div><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Day · اليوم</th><th class="n">الإيراد</th><th class="n">منه كاش</th><th class="n">مصروفات</th><th class="n">اتسحب من الدرج</th></tr></thead><tbody>${days.map(x => h`<tr class="click" data-dayof="${x.dk}"><td class="main b">${N.WD[N.wd(x.dk)]} ${N.fd(x.dk)}</td><td class="n" data-l="الإيراد"><b>${N.fmt(x.total)}</b></td><td class="n" data-l="منه كاش">${N.fmt(x.by.cash)}</td><td class="n" data-l="مصروفات">${N.fmt(x.exp)}</td><td class="n" data-l="اتسحب من الدرج">${N.fmt(x.drawer)}</td></tr>`)}</tbody></table></div></div>` : ''; };

/* ---------- the drawer's amount is behind the PIN of whoever is signed in, and hides itself after a minute ---------- */
let seen = null;
N.drawerSeen = () => !!(seen && N.me && seen.u === N.me.id && Date.now() < seen.until);
const reveal = async done => {
  if (N.drawerSeen()) return true;
  const u = await N.askPin({ title: 'Drawer', sub: 'كشف الدرج · اكتب الـ PIN بتاعك', icon: 'eye', who: [N.me], ctx: 'كشف الدرج' }); if (!u) return false;
  seen = { u: u.id, until: Date.now() + 60000 };
  N.tx(s => N.audit.add(s, 'drawer.view', 'drawer', null, 'شاف الدرج'));
  setTimeout(() => done && done(), 60200);
  return true;
};
/* the day that has just closed: a small box for two hours, opened with a PIN */
N.dayBox = () => { const dk = R.can('sell') && R.lastDay(); return dk ? h`<button class="card pad day-box" data-dayclose style="display:block;width:100%;text-align:start;margin-bottom:14px"><div class="row"><span class="av s" style="background:var(--ink)">${ic('lock', 's')}</span><div class="grow"><b>يوم ${N.WD[N.wd(dk)]} ${N.fd(dk)} اتقفل</b><div class="small mut">شوف إيراده بالـ PIN · متاح لحد الساعة ${N.fmin(R.DAY_PEEK * 60)}</div></div>${ic('chev', 's')}</div></button>` : ''; };
N.dayPeek = async () => {
  const dk = R.lastDay(); if (!dk) { N.toast('الوقت خلص. الإيراد عند المدير في التقارير', 'warn'); return; }
  const u = await N.askPin({ title: 'Closed day', sub: 'إيراد يوم ' + N.fd(dk) + ' · اكتب الـ PIN بتاعك', who: [N.me], ctx: 'إيراد يوم مقفول' }); if (!u) return;
  const x = R.dayClose(N.branchId || 'b1', dk), r = (l, v, c) => h`<div class="r ${c || ''}"><span>${l}</span><span class="v">${v}</span></div>`;
  N.tx(s => N.audit.add(s, 'day.view', 'drawer', null, 'شاف إيراد يوم ' + N.fd(dk)));
  const sh = N.sheet({ title: 'Closed day', ar: 'يوم ' + N.WD[N.wd(dk)] + ' ' + N.fd(dk) + ' · اتقفل الساعة 12', icon: 'lock' });
  sh.set(h`<div class="sum" data-dayrev>${Object.entries(x.by).filter(([k, v]) => v || k === 'cash').map(([k, v]) => r(mtName(k), N.fmt(v)))}${r('إيراد اليوم', N.mt(x.total), 'tot')}</div>${x.aside ? h`<div class="hint">غير ${N.mt(x.aside)} اتركنوا للكباتن (نص البرايفت الكاش)</div>` : ''}
    <div class="sum" style="margin-top:14px">${x.exp ? r('مصروفات اليوم', N.fmt(x.exp)) : ''}${r('الكاش اللي اتسحب من الدرج الساعة 12', N.mt(x.drawer), 'tot')}</div>`, h`<span class="sp"></span><button class="btn pri" data-ok>تمام</button>`);
  sh.foot.querySelector('[data-ok]').onclick = () => sh.close();
};

const moveFlow = async (k, done) => {
  const a = await N.ask({ title: k === 'in' ? 'Cash in' : 'Cash out', text: k === 'in' ? 'فلوس داخلة الدرج من غير بيع (فكة مثلاً)' : 'فلوس خارجة من الدرج (مش مصروف)', label: 'المبلغ', type: 'number' }); if (!a) return;
  const why = await N.ask({ title: 'Reason', label: 'السبب', options: k === 'in' ? ['فكة أول اليوم', 'فكة من البنك', 'رجوع سلفة'] : ['فكة للمحل اللي جنبنا', 'توريد للإدارة', 'بنزين للمندوب'] }); if (!why) return;
  if (k === 'out' && !R.drawerHas(a)) return N.toast('الدرج مفيهوش المبلغ ده', 'bad');
  let ok = null; if (!R.can('cash_move') || a > 500) { const ap = await N.approve('cash_move', (k === 'in' ? 'إدخال ' : 'صرف ') + N.mt(a) + ': ' + why, { force: a > 500 && N.me.role === 'reception' }); if (!ap) return; ok = ap.ok; }
  R.cashMove(k, a, why, ok); N.toast('اتسجل', 'ok'); done();
};
const bankCard = b => { if (N.me.role !== 'owner') return ''; const L = R.toCheck(b); return L.length ? h`<div class="card" data-bank style="margin-top:14px"><div class="card-h"><h3>Check with the bank <small>تحويلات وفيزا · علّم على اللي وصل حسابك</small></h3><span class="sp"></span><b class="num">${N.mt(N.sum(L, p => p.a))}</b></div>${L.slice(0, 30).map(p => { const i = R.ix().inv.get(p.inv) || {}, m = i.m && R.mem(i.m); return h`<div class="li"><div class="grow"><div class="t1">${N.mt(p.a)} · ${mtName(p.mt)}</div><div class="t2">${m ? m.name : i.name || 'زائر'} · فاتورة #${i.no || ''} · ${N.fdt(p.at)} · ${R.uname(p.by)}</div></div><button type="button" class="btn sm" data-bk="${p.id}">${ic('check', 's')} وصل</button></div>`; })}</div>` : ''; };
const owedCard = b => { const L = R.coachOwed(b); return L.length ? h`<div class="card" data-owed style="margin-top:14px"><div class="card-h"><h3>Coach share <small>نصيب الكباتن من التحويل والفيزا · لسه ما اتسجلش</small></h3></div>${N.owedRows(L)}</div>` : ''; };
const expFlow = done => {
  const sh = N.sheet({ title: 'Expense', ar: 'مصروف جديد', icon: 'receipt' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Category <small>النوع</small></label><select class="inp" name="cat">${Object.entries(R.EXP).filter(([k]) => !R.EXP_OFF.includes(k) && k !== 'salary').map(([k, v]) => h`<option value="${k}">${v}</option>`)}</select><div class="hint">المرتبات بتتصرف من صفحة المرتبات</div></div><div class="field"><label>Amount <small>المبلغ</small></label><input class="inp num" name="a" inputmode="numeric"></div><div class="field"><label>Paid by <small>اتدفع إزاي</small></label><select class="inp" name="mt"><option value="cash">كاش من الدرج</option><option value="out">كاش من بره الدرج</option>${Object.entries(R.METHODS).filter(([k]) => k !== 'cash').map(([k, v]) => h`<option value="${k}">${v[1]}</option>`)}</select></div><div class="field"><label>Note <small>تفاصيل</small></label><input class="inp" name="why"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} سجّل</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const f = sh.body.querySelector('form'); const a = +f.a.value; if (!(a > 0)) return N.toast('اكتب المبلغ', 'bad'); if (!f.why.value.trim()) return N.toast('اكتب التفاصيل', 'bad'); if (f.mt.value === 'cash' && !R.drawerHas(a)) return N.toast('الدرج مفيهوش المبلغ ده. اختار «كاش من بره الدرج» لو الفلوس من حتة تانية', 'bad');
    let ok = null; if (a > 2000) { const ap = await N.approve('finance', 'مصروف ' + N.mt(a) + ' · ' + R.EXP[f.cat.value], { force: !R.can('finance') }); if (!ap) return; ok = ap.ok; }
    R.expense(f.cat.value, a, f.mt.value, f.why.value.trim(), ok); sh.close(); N.toast('المصروف اتسجل', 'ok'); done();
  };
};
/* ---------- plans & promos ---------- */
N.views.plans = {
  title: 'Plans', perm: null,
  render(el) {
    const dk = N.today();
    const act = {}; S().subs.forEach(s => { if (s.st === 'ok' && s.s <= dk && dk <= s.e) act[s.p] = (act[s.p] || 0) + 1; });
    const rev = {}; const since = N.now() - 30 * N.DAY; S().invs.filter(i => i.st !== 'void' && i.at >= since).forEach(i => i.lines.forEach(l => { if (l.ref && R.plan(l.ref)) rev[l.ref] = (rev[l.ref] || 0) + l.t; }));
    const can = R.can('plans');
    N.set(el, h`${N.ph('Plans', 'الباقات والعروض · أي تغيير في السعر بيتسجل ومش بيأثر على الاشتراكات القديمة', can ? h`<button class="btn" data-secs>${ic('grid', 's')} الأقسام</button><button class="btn" data-promo>${ic('percent', 's')} كود خصم</button><button class="btn pri" data-new>${ic('plus', 's')} باقة جديدة</button>` : '')}
      ${R.plansBySec().filter(g => g.plans.length || can).map(g => h`<div class="sec-t">${(g.sec.en || '').toUpperCase()}${g.sec.en ? ' · ' : ''}${g.sec.ar}</div>${g.plans.length ? '' : h`<div class="mut small">مفيش باقات في القسم ده. افتح أي باقة واختار لها القسم</div>`}<div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${g.plans.map((p, i) => h`<div class="card rise" style="--i:${i};padding:18px;border-top:4px solid ${p.color};${p.on ? '' : 'opacity:.55'}"><div class="row"><div class="grow"><div class="tiny mut" style="font-family:CG;font-weight:700">${p.en}</div><b style="font-size:18px">${p.ar}</b></div>${p.pop ? h`<span class="tag ac">الأكثر طلباً</span>` : ''}</div>
        <div style="font:800 30px CG;margin:10px 0 2px">${N.fmt(p.price)} <small class="mut" style="font-size:13px">ج.م</small></div><div class="small mut2">${p.desc || ''}</div>
        <div class="row w small mut2" style="margin-top:12px;gap:10px">${p.n ? h`<span>${N.sess(p.n)}</span>` : h`<span>مفتوح</span>`}<span>${N.days(p.days)}</span>${p.fz ? h`<span>تجميد ${p.fz}</span>` : ''}${p.cls ? h`<span>كلاسات</span>` : ''}${p.br === 'all' ? h`<span>الفرعين</span>` : ''}${p.guests ? h`<span>${p.guests} ضيوف</span>` : ''}</div>
        <div class="row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><span class="small"><b class="num">${act[p.id] || 0}</b> شغّال</span>${R.can('finance') ? h`<span class="small mut">· ${N.mt(rev[p.id] || 0)} في 30 يوم</span>` : ''}</div>${can ? h`<div class="row" style="margin-top:8px;justify-content:flex-end;gap:6px">${i ? h`<button class="btn sm ghost" data-mv="${p.id}|-1" aria-label="قدّم ${p.ar}">${ic('arrow', 's flip')}</button>` : ''}${i < g.plans.length - 1 ? h`<button class="btn sm ghost" data-mv="${p.id}|1" aria-label="أخّر ${p.ar}">${ic('arrow', 's')}</button>` : ''}<button class="btn sm" data-edit="${p.id}" aria-label="عدّل ${p.ar}">${ic('edit', 's')}</button></div>` : ''}</div>`)}</div>`)}
      <div class="sec-t">PROMO CODES · أكواد الخصم</div>
      <div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Code</th><th>Discount</th><th>Valid</th><th>Plans</th><th class="n">Used</th><th>Status</th></tr></thead><tbody>${S().promos.map(p => h`<tr><td class="main"><b class="en">${p.code}</b> <span class="mut small">${p.ar}</span></td><td data-l="الخصم">${p.kind === 'pct' ? p.v + '%' : N.mt(p.v)}</td><td data-l="الصلاحية">${p.f ? N.fd(p.f) + ' ← ' + N.fd(p.t) : 'مفتوح'}</td><td data-l="الباقات">${p.plans ? p.plans.map(x => R.plan(x).ar).join('، ') : 'كل الباقات'}</td><td class="n" data-l="استخدام">${p.used}${p.max ? ' / ' + p.max : ''}</td><td data-l="الحالة">${can ? h`<button class="btn ghost sm" data-ped="${p.id}">${ic('edit', 's')}</button> <label class="sw"><input type="checkbox" data-pon="${p.id}" ${p.on ? N.raw('checked') : ''}><span></span></label>` : N.pill(p.on ? 'ok' : '', p.on ? 'شغال' : 'متوقف')}</td></tr>`)}</tbody></table></div></div>`);
    el.onclick = async e => {
      const ed = e.target.closest('[data-edit]'); if (ed) return planEdit(R.plan(ed.dataset.edit));
      if (e.target.closest('[data-new]')) return planEdit(null);
      if (e.target.closest('[data-secs]')) return secEdit();
      const mv = e.target.closest('[data-mv]'); if (mv) { const [id, by] = mv.dataset.mv.split('|'); const ap = await N.approve('plans', 'ترتيب الباقات'); if (!ap) return; R.movePlan(id, +by); N.render(); return; }
      if (e.target.closest('[data-promo]')) return promoNew();
      const pe = e.target.closest('[data-ped]'); if (pe) return promoNew(S().promos.find(p => p.id === pe.dataset.ped));
    };
    el.onchange = async e => { const t = e.target.closest('[data-pon]'); if (!t) return; const ap = await N.approve('plans', (t.checked ? 'تشغيل' : 'إيقاف') + ' كود ' + S().promos.find(p => p.id === t.dataset.pon).code); if (!ap) { t.checked = !t.checked; return; } N.tx(s => { const p = s.promos.find(x => x.id === t.dataset.pon); p.on = t.checked; N.audit.add(s, 'promo.toggle', 'promo', p.id, p.code + ' · ' + (p.on ? 'شغال' : 'متوقف'), null, ap.ok); }); };
  },
};
const planEdit = p => {
  const n = !p; p = p || { id: N.uid('p'), ar: '', en: '', k: 'time', days: 30, n: null, price: 0, fz: 0, fzn: 0, guests: 0, cls: true, color: '#E10606', on: true, desc: '', hist: [] };
  const sh = N.sheet({ title: n ? 'New plan' : 'Edit plan', ar: n ? 'باقة جديدة' : p.ar, icon: 'tag' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Arabic name <small>الاسم</small></label><input class="inp" name="ar" value="${p.ar}"></div><div class="field"><label>English name</label><input class="inp" name="en" value="${p.en}"></div>
    <div class="field"><label>Type <small>النوع</small></label><select class="inp" name="k">${[['time', 'بالأيام'], ['sess', 'بالحصص'], ['pass', 'يوم واحد'], ['cls', 'كلاسات'], ['pt', 'برايفت']].map(([k, v]) => h`<option value="${k}" ${p.k === k ? N.raw('selected') : ''}>${v}</option>`)}</select></div><div class="field"><label>Price <small>السعر</small></label><input class="inp num" name="price" value="${p.price}"></div>
    <div class="field"><label>Days valid <small>المدة بالأيام</small></label><input class="inp num" name="days" value="${p.days}"></div><div class="field"><label>Sessions <small>عدد الحصص (فاضي = مفتوح)</small></label><input class="inp num" name="n" value="${p.n ?? ''}"></div>
    <div class="field"><label>Freeze days <small>أيام التجميد</small></label><input class="inp num" name="fz" value="${p.fz || 0}"></div><div class="field"><label>Freeze times <small>مرات</small></label><input class="inp num" name="fzn" value="${p.fzn || 0}"></div>
    <div class="field"><label>Guest passes <small>زيارات ضيوف</small></label><input class="inp num" name="guests" value="${p.guests || 0}"></div><div class="field"><label>Color</label><input class="inp" type="color" name="color" value="${p.color}"></div>
    <div class="field full"><label>Section <small>القسم اللي بتظهر فيه وقت الاشتراك</small></label><select class="inp" name="sec">${R.planSecs().map(x => h`<option value="${x.id}" ${R.secOf(p) === x.id ? N.raw('selected') : ''}>${x.ar}</option>`)}</select></div>
    <div class="field full"><label>Description <small>وصف قصير</small></label><input class="inp" name="desc" value="${p.desc || ''}"></div>
    <label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="cls" ${p.cls ? N.raw('checked') : ''}><span></span></span>شامل الكلاسات</label><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="stu" ${p.tag === 'student' ? N.raw('checked') : ''}><span></span></span>للطلبة بس</label><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="all" ${p.br === 'all' ? N.raw('checked') : ''}><span></span></span>كل الفروع</label><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="on" ${p.on ? N.raw('checked') : ''}><span></span></span>متاحة للبيع</label></form>
    ${p.hist && p.hist.length > 1 ? h`<div class="sec-t">PRICE HISTORY · تاريخ السعر</div><div class="tl">${p.hist.slice().reverse().map(x => h`<div class="ti"><b class="num">${N.fmt(x.price)}</b><div class="small mut">${N.fd(x.at, true)}${x.by ? ' · ' + R.uname(x.by) : ''}</div></div>`)}</div>` : ''}`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  { const f = sh.body.querySelector('form'); f.k.onchange = () => { if (n) f.sec.value = R.secOf({ k: f.k.value }); }; }
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const f = sh.body.querySelector('form');
    const d = { sec: f.sec.value, ar: f.ar.value.trim(), en: f.en.value.trim(), k: f.k.value, price: +f.price.value || 0, days: +f.days.value || 1, n: f.n.value ? +f.n.value : null, fz: +f.fz.value || 0, fzn: +f.fzn.value || 0, guests: +f.guests.value || 0, color: f.color.value, desc: f.desc.value.trim(), ord: n || f.sec.value !== R.secOf(p) ? 1000 + S().plans.length : p.ord, cls: f.cls.checked, br: f.all.checked ? 'all' : undefined, on: f.on.checked, tag: f.stu.checked ? 'student' : p.tag === 'student' ? undefined : p.tag };
    if (!d.ar || !(d.price > 0) || !(d.days >= 1) || d.n < 0) return N.toast('الاسم والسعر والمدة لازم يكونوا مظبوطين', 'bad');
    const ap = await N.approve('plans', (n ? 'باقة جديدة: ' : 'تعديل ' + p.ar + ': ') + d.ar + ' · ' + N.mt(d.price)); if (!ap) return;
    N.tx(s => { let x = s.plans.find(y => y.id === p.id); const ks = x ? Object.keys(d).filter(k => (d[k] ?? null) !== (x[k] ?? null)) : [], pk = o => Object.fromEntries(ks.map(k => [k, o[k] ?? null])), was = x && pk(x); if (!x) { x = Object.assign({ id: p.id, hist: [] }, d); s.plans.push(x); } else { if (x.price !== d.price) (x.was = (x.was || []).slice(-4)).push({ price: x.price, till: N.now() });   // whoever already paid the old price keeps it for two days
 if (x.price !== d.price) (x.hist = x.hist || []).push({ at: N.now(), price: d.price, from: x.price, by: N.me.id }); Object.assign(x, d); } if (!(x.hist = x.hist || []).length) x.hist.push({ at: N.now(), price: d.price, by: N.me.id }); N.audit.add(s, n ? 'plan.add' : 'plan.edit', 'plan', x.id, x.ar + ' · ' + N.mt(x.price), ks.length ? { before: was, after: pk(x) } : null, ap.ok); });
    sh.close(); N.toast('اتحفظ', 'ok'); N.render();
  };
};
/* the sections plans are grouped in when selling: names, order, new ones */
const secEdit = () => {
  let L = R.planSecs().map(x => Object.assign({}, x));
  const sh = N.sheet({ title: 'Plan sections', ar: 'أقسام الباقات وترتيبها', icon: 'grid' });
  const used = id => S().plans.filter(p => R.secOf(p) === id).length;
  const draw = () => {
    sh.set(h`<div class="mut small" style="margin-bottom:12px">الأقسام بتظهر تحت بعض بالترتيب ده وقت الاشتراك والتجديد.</div>
      ${L.map((x, i) => h`<div class="card pad" style="margin-bottom:10px"><div class="fgrid"><div class="field"><label>Arabic name <small>الاسم</small></label><input class="inp" data-ar="${i}" value="${x.ar}"></div><div class="field"><label>English name</label><input class="inp" data-en="${i}" value="${x.en || ''}" dir="ltr"></div></div>
        <div class="row" style="margin-top:10px"><span class="small mut">${used(x.id)} باقات</span><span class="sp"></span><button class="btn sm" data-up="${i}" ${i ? '' : N.raw('disabled')}>فوق</button><button class="btn sm" data-dn="${i}" ${i < L.length - 1 ? '' : N.raw('disabled')}>تحت</button><button class="btn sm ghost" data-rm="${i}" ${used(x.id) || L.length < 2 ? N.raw('disabled') : ''} aria-label="شيل القسم">${ic('trash', 's')}</button></div></div>`)}
      <button class="btn payadd" data-add>${ic('plus', 's')} قسم جديد</button>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-go]').onclick = async () => {
      L.forEach(x => { x.ar = x.ar.trim(); x.en = (x.en || '').trim(); });
      if (L.some(x => !x.ar)) return N.toast('اكتب اسم كل قسم', 'bad');
      const ap = await N.approve('plans', 'أقسام الباقات'); if (!ap) return;
      R.setPlanSecs(L, ap.ok); sh.close(); N.toast('اتحفظ', 'ok'); N.render();
    };
  };
  sh.body.oninput = e => { const a = e.target.dataset; if (a.ar != null) L[a.ar].ar = e.target.value; if (a.en != null) L[a.en].en = e.target.value; };
  sh.body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset, sw = (i, j) => { [L[i], L[j]] = [L[j], L[i]]; draw(); };
    if (a.up != null) sw(+a.up, +a.up - 1); else if (a.dn != null) sw(+a.dn, +a.dn + 1); else if (a.rm != null) { L.splice(+a.rm, 1); draw(); } else if ('add' in a) { L.push({ id: N.uid('sec'), ar: '', en: '' }); draw(); const x = sh.body.querySelector('[data-ar="' + (L.length - 1) + '"]'); if (x) x.focus(); }
  };
  draw();
};
const promoNew = old => {
  const o = old || { code: '', ar: '', kind: 'pct', v: '', f: N.today(), t: N.addD(N.today(), 30), max: '' };
  const sh = N.sheet({ title: 'Promo code', ar: old ? 'تعديل ' + old.code : 'كود خصم جديد', icon: 'percent' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Code</label><input class="inp" name="code" style="text-transform:uppercase" placeholder="SUMMER25" value="${o.code}" ${old ? N.raw('readonly') : ''}></div><div class="field"><label>Name <small>الاسم</small></label><input class="inp" name="ar" placeholder="عرض الصيف" value="${o.ar}"></div><div class="field"><label>Type</label><select class="inp" name="kind"><option value="pct">نسبة %</option><option value="fixed" ${o.kind === 'fixed' ? N.raw('selected') : ''}>مبلغ ثابت</option></select></div><div class="field"><label>Value <small>القيمة</small></label><input class="inp num" name="v" value="${o.v}"></div><div class="field"><label>From</label><input class="inp" type="date" name="f" value="${o.f || ''}"></div><div class="field"><label>To</label><input class="inp" type="date" name="t" value="${o.t || ''}"></div><div class="field"><label>Max uses <small>أقصى عدد (فاضي = مفتوح)</small></label><input class="inp num" name="max" value="${o.max || ''}"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => { const f = sh.body.querySelector('form'); const code = f.code.value.trim().toUpperCase(); if (!/^[A-Z0-9]{3,16}$/.test(code)) return N.toast('الكود حروف إنجليزي وأرقام من 3 لـ 16', 'bad'); if (S().promos.some(p => p.code === code && p !== old && (!old || p.id !== old.id))) return N.toast('الكود موجود', 'bad'); const v = +f.v.value; if (!v || (f.kind.value === 'pct' && v > 60)) return N.toast('القيمة مش منطقية (أقصى نسبة 60%)', 'bad'); const ap = await N.approve('plans', 'كود ' + code + ' · ' + v + (f.kind.value === 'pct' ? '%' : ' ج.م')); if (!ap) return; if (old) { N.tx(s => { const x = s.promos.find(y => y.id === old.id); Object.assign(x, { ar: f.ar.value.trim() || code, kind: f.kind.value, v, f: f.f.value, t: f.t.value, max: +f.max.value || null }); N.audit.add(s, 'promo.add', 'promo', code, 'تعديل ' + code + ' · ' + v, null, ap.ok); }); sh.close(); return N.render(); }
    N.tx(s => { s.promos.push({ id: N.uid('pr'), code, ar: f.ar.value.trim() || code, kind: f.kind.value, v, f: f.f.value, t: f.t.value, max: +f.max.value || null, used: 0, on: true }); N.audit.add(s, 'promo.add', 'promo', code, code + ' · ' + v, null, ap.ok); }); sh.close(); N.render(); };
};
})();
