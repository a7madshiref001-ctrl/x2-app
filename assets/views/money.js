/* X2 money — payments, invoices, debts, expenses, shifts · shop inventory · plans */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const mtName = k => (R.METHODS[k] || [k, k])[1];

N.views.money = {
  title: 'Payments', perm: 'sell',
  render(el, a) {
    let tab = a[0] || 'today';
    const fin = R.can('finance');
    const tabs = [['today', 'Today', 'النهارده'], ['shift', 'Shift', 'الوردية'], ['invoices', 'Invoices', 'الفواتير'], ['debts', 'Debts', 'المتأخرات'], ...(R.can('expense') ? [['expenses', 'Expenses', 'المصروفات']] : [])];
    N.set(el, h`${N.ph('Payments', 'الفلوس والورديات · فرع ' + R.branch(N.branchId).name, h`<button class="btn" data-sell>${ic('bag', 's')} بيع</button><button class="btn pri" data-day>${ic('ticket', 's')} تذكرة يوم</button>`)}
      <div class="tabs" id="tabs">${tabs.map(t => h`<button data-v="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]} <span class="mut" style="font-weight:500">${t[2]}</span></button>`)}</div><div id="tc" style="margin-top:16px"></div>`);
    const tc = el.querySelector('#tc');
    const b = N.branchId, st = N.bdStart();
    const T = {
      today() {
        const pays = S().pays.filter(p => p.b === b && p.at >= st);
        const inv = S().invs.filter(i => i.b === b && i.at >= st).sort(N.by('at', -1));
        const by = {}; Object.keys(R.METHODS).forEach(k => by[k] = 0); pays.forEach(p => by[p.mt] += p.a);
        const tot = N.sum(pays, p => p.a), exp = N.sum(S().exps.filter(e => e.b === b && e.at >= st), e => e.a);
        const kinds = {}; inv.filter(i => i.st !== 'void').forEach(i => i.lines.forEach(l => { const k = { sub: 'اشتراكات', fee: 'رسوم', prod: 'منتجات', day: 'تذاكر يوم', pt: 'برايفت', cls: 'كلاسات', locker: 'لوكرات', xfer: 'نقل', credit: 'رصيد' }[l.k] || 'أخرى'; kinds[k] = (kinds[k] || 0) + l.t; }));
        return h`${fin ? h`<div class="grid g4">${N.kpi({ l: 'Collected · اتحصّل النهارده', v: tot, u: 'ج.م', i: 0 })}${N.kpi({ l: 'Cash · كاش', v: by.cash, u: 'ج.م', i: 1 })}${N.kpi({ l: 'Digital · فيزا وإنستاباي وفودافون', v: by.card + by.insta + by.vf + by.bank, u: 'ج.م', i: 2 })}${N.kpi({ l: 'Expenses · مصروفات', v: exp, u: 'ج.م', i: 3 })}</div>
          <div class="grid g2" style="margin-top:14px"><div class="card pad"><div class="lbl" style="margin-bottom:14px">By method <small>حسب طريقة الدفع</small></div>${N.chart.hbars(Object.entries(by).filter(([, v]) => v).map(([k, v]) => ({ l: mtName(k), v })), { fmt: N.mt })}</div><div class="card pad"><div class="lbl" style="margin-bottom:14px">By type <small>حسب النوع</small></div>${N.chart.hbars(Object.entries(kinds).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ l: k, v, tone: 'ac' })), { fmt: N.mt })}</div></div>` : ''}
          <div class="card" style="margin-top:14px"><div class="card-h"><h3>Today's invoices <small>فواتير النهارده</small></h3><span class="sp"></span><span class="tag">${inv.length}</span></div>${invTable(inv)}</div>`;
      },
      shift() {
        const sh = R.myShift(); const rules = S().settings.rules;
        const open = R.openShifts(b);
        const hist = S().shifts.filter(x => x.b === b && x.c).sort(N.by('c', -1)).slice(0, 20);
        if (!sh) return h`<div class="card pad-l" style="text-align:center"><span class="av l" style="background:var(--bg2);color:var(--ink2);margin:0 auto">${ic('cash', 'l')}</span><h3 style="margin:14px 0 4px">مفيش وردية مفتوحة باسمك</h3><p class="mut">افتح ورديتك وسجّل العهدة اللي في الدرج قبل أي فلوس.</p><button class="btn pri lg" data-open>افتح الوردية</button></div>${shiftHist(hist, open)}`;
        const d = R.drawer(sh); const blind = rules.blind && !R.can('finance');
        const mv = S().moves.filter(x => x.sh === sh.id);
        return h`<div class="grid g2"><div class="card pad-l"><div class="row"><span class="live-dot"></span><b>ورديتك مفتوحة</b><span class="mut small">من ${N.ft(sh.o)} · ${N.mins(Math.round((N.now() - sh.o) / N.MIN))}</span></div>
          <div class="sum" style="margin-top:16px"><div class="r"><span>العهدة</span><span class="v">${N.fmt(sh.fl)}</span></div>${blind ? h`<div class="r"><span>عمليات الوردية</span><span class="v">${d.n}</span></div><div class="r mut"><span>المتوقع في الدرج</span><span>بيظهر بعد ما تعدّ (تقفيل أعمى)</span></div>` : h`<div class="r"><span>كاش اتحصّل</span><span class="v">${N.fmt(d.cashSales)}</span></div><div class="r"><span>استرجاع كاش</span><span class="v">-${N.fmt(d.refunds)}</span></div><div class="r"><span>إدخال / صرف</span><span class="v">${N.fmt(d.cin - d.cout)}</span></div><div class="r"><span>مصروفات كاش</span><span class="v">-${N.fmt(d.exp)}</span></div><div class="r tot"><span>المفروض في الدرج</span><span class="v">${N.fmt(d.expected)}</span></div>`}</div>
          ${blind ? '' : h`<div class="row w small mut2" style="margin-top:12px;gap:14px">${Object.entries(d.by).filter(([, v]) => v).map(([k, v]) => h`<span>${mtName(k)}: <b class="num">${N.fmt(v)}</b></span>`)}</div>`}
          <div class="row w" style="margin-top:16px"><button class="btn" data-mv="in">${ic('plus', 's')} إدخال فلوس</button><button class="btn" data-mv="out">${ic('minus', 's')} صرف من الدرج</button><span class="sp"></span><button class="btn pri" data-close>${ic('lock', 's')} اقفل الوردية</button></div></div>
          <div class="card"><div class="card-h"><h3>Drawer moves <small>حركات الدرج</small></h3></div>${mv.length ? mv.map(x => h`<div class="li"><span class="av s sq" style="background:${x.k === 'in' ? 'var(--ok)' : 'var(--bad)'}">${ic(x.k === 'in' ? 'plus' : 'minus', 's')}</span><div class="grow"><div class="t1">${x.why}</div><div class="t2">${N.ft(x.at)} · ${R.uname(x.by)}${x.ok ? ' · موافقة ' + R.uname(x.ok) : ''}</div></div><b class="num">${N.fmt(x.a)}</b></div>`) : h`<div class="card-b mut small">مفيش حركات</div>`}</div></div>${shiftHist(hist, open)}`;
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
      N.set(tc, T[tab] ? T[tab]() : T.today()); N.count(tc);
      const iq = tc.querySelector('#iq'), ik = tc.querySelector('#ik');
      if (iq) { const f = () => { const q = iq.value.trim(); const k = ik.value; let list = S().invs.filter(i => i.b === b); if (k === 'due') list = list.filter(i => R.due(i) > 0); if (k === 'void') list = list.filter(i => i.st === 'void'); if (k === 'ref') list = list.filter(i => R.refunded(i) > 0); if (q) { const ids = new Set(R.search(q, 50).map(m => m.id)); list = list.filter(i => String(i.no) === q.replace('#', '') || ids.has(i.m)); } N.set(tc.querySelector('#il'), invTable(list.sort(N.by('at', -1)).slice(0, 120))); }; iq.oninput = f; ik.onchange = f; }
    };
    draw();
    N.tabs(el.querySelector('#tabs'), v => { tab = v; history.replaceState(null, '', '#/money/' + v); draw(); });
    el.onclick = async e => {
      const t = e.target;
      if (t.closest('[data-sell]')) return N.sellSheet();
      if (t.closest('[data-day]')) return N.dayPass();
      if (t.closest('[data-open]')) { if (await N.needShift()) draw(); return; }
      const mv = t.closest('[data-mv]'); if (mv) return moveFlow(mv.dataset.mv, draw);
      if (t.closest('[data-close]')) return closeFlow(draw);
      if (t.closest('[data-exp]')) return expFlow(draw);
      const iv = t.closest('[data-inv]'); if (iv) return N.invMenu(iv, R.ix().inv.get(iv.dataset.inv));
      const c = t.closest('[data-collect]'); if (c) return N.payDebt(R.mem(c.dataset.collect));
      const rm = t.closest('[data-remind]'); if (rm) { const m = R.mem(rm.dataset.remind); const bal = R.balance(m); N.sendWa(m, R.fill(S().tpls.find(x => x.k === 'debt').t, m, { amount: N.mt(bal.due), due: N.fd(bal.next) }), 'debt'); return; }
      const shv = t.closest('[data-shv]'); if (shv) return shiftView(S().shifts.find(x => x.id === shv.dataset.shv));
    };
  },
};
const invTable = list => list.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>#</th><th>Time</th><th>Member · العضو</th><th>Items</th><th>Method</th><th class="n">Total</th><th class="n">Due</th><th></th></tr></thead><tbody>${list.map(i => { const m = i.m && R.mem(i.m); const due = R.due(i); const pays = R.paysOf(i); return h`<tr><td class="main ${i.st === 'void' ? 'void' : ''}"><b>#${i.no}</b> ${i.st === 'void' ? N.pill('bad', 'ملغية') : R.refunded(i) ? N.pill('warn', 'استرجاع') : ''}</td><td data-l="الوقت">${N.fdt(i.at)}</td><td data-l="العضو">${m ? h`<a href="#/member/${m.id}" class="b">${m.name}</a>` : h`<span class="mut">${i.name || 'عميل'}</span>`}</td><td data-l="البنود" class="small">${i.lines.map(l => l.d + (l.q > 1 ? ' ×' + l.q : '')).join(' + ')}</td><td data-l="الدفع" class="small">${[...new Set(pays.filter(p => p.a > 0).map(p => mtName(p.mt)))].join(' + ') || '—'}</td><td class="n" data-l="الإجمالي">${N.fmt(i.tot)}</td><td class="n" data-l="الباقي">${due ? h`<b style="color:var(--bad)">${N.fmt(due)}</b>` : '0'}</td><td><button class="btn ghost sm icon" data-inv="${i.id}" aria-label="خيارات">${ic('more', 's')}</button></td></tr>`; })}</tbody></table></div>` : N.empty('receipt', 'مفيش فواتير');
const shiftHist = (hist, open) => h`<div class="card" style="margin-top:14px"><div class="card-h"><h3>Shifts <small>الورديات</small></h3><span class="sp"></span>${open.length ? h`<span class="tag ok">${open.length} مفتوحة</span>` : ''}</div><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Who</th><th>Opened</th><th>Closed</th><th class="n">Expected</th><th class="n">Counted</th><th class="n">Diff</th><th></th></tr></thead><tbody>
  ${open.map(x => h`<tr class="click" data-shv="${x.id}"><td class="main"><div class="row">${N.av(R.user(x.u), 's')}<b>${R.uname(x.u)}</b></div></td><td data-l="فتح">${N.fdt(x.o)}</td><td data-l="قفل">${N.pill('ok', 'مفتوحة')}</td><td class="n" data-l="المتوقع">—</td><td class="n" data-l="المعدود">—</td><td class="n" data-l="الفرق">—</td><td>${ic('chev', 's')}</td></tr>`)}
  ${hist.map(x => h`<tr class="click" data-shv="${x.id}"><td class="main"><div class="row">${N.av(R.user(x.u), 's')}<b>${R.uname(x.u)}</b></div></td><td data-l="فتح">${N.fdt(x.o)}</td><td data-l="قفل">${N.ft(x.c)}</td><td class="n" data-l="المتوقع">${N.fmt(x.exp)}</td><td class="n" data-l="المعدود">${N.fmt(x.cnt)}</td><td class="n" data-l="الفرق"><b style="color:${x.var < 0 ? 'var(--bad)' : x.var > 0 ? 'var(--warn)' : 'var(--ok)'}">${x.var > 0 ? '+' : ''}${N.fmt(x.var)}</b>${x.ok ? h` <span class="tag warn">موافقة</span>` : ''}</td><td>${ic('chev', 's')}</td></tr>`)}</tbody></table></div></div>`;
const shiftView = sh => {
  const d = R.drawer(sh); const pays = S().pays.filter(p => p.sh === sh.id).sort(N.by('at', -1));
  const s = N.sheet({ title: 'Shift', ar: R.uname(sh.u) + ' · ' + N.fdt(sh.o), wide: true, foot: false, icon: 'cash' });
  s.set(h`<div class="grid g4">${[['العهدة', sh.fl], ['كاش', d.cashSales], ['كل الطرق', d.total], ['المتوقع', sh.c ? sh.exp : d.expected]].map(x => h`<div class="card pad sunk"><div class="tiny mut">${x[0]}</div><b class="num" style="font-size:20px">${N.fmt(x[1])}</b></div>`)}</div>
    ${sh.c ? h`<div class="banner ${sh.var ? (Math.abs(sh.var) > S().settings.rules.varMax ? 'bad' : 'warn') : 'ok'}" style="margin-top:14px">${ic(sh.var ? 'alert' : 'check')}<span>اتقفلت ${N.ft(sh.c)} · المعدود ${N.mt(sh.cnt)} · الفرق ${N.mt(sh.var)}${sh.cn ? ' · ' + sh.cn : ''}${sh.ok ? ' · موافقة ' + R.uname(sh.ok) : ''}</span></div>` : ''}
    <div class="card" style="margin-top:14px"><div class="list">${pays.map(p => { const i = R.ix().inv.get(p.inv); const m = i && i.m && R.mem(i.m); return h`<div class="li"><div class="grow"><div class="t1">#${i ? i.no : ''} · ${m ? m.name : (i && i.name) || 'عميل'}</div><div class="t2">${N.ft(p.at)} · ${mtName(p.mt)}${p.kind === 'refund' ? ' · استرجاع' : p.kind === 'debt' ? ' · تحصيل متأخرات' : ''}</div></div><b class="num" style="${p.a < 0 ? 'color:var(--bad)' : ''}">${N.fmt(p.a)}</b></div>`; })}${!pays.length ? N.empty('receipt', 'مفيش عمليات') : ''}</div></div>`);
};
const moveFlow = async (k, done) => {
  const a = await N.ask({ title: k === 'in' ? 'Cash in' : 'Cash out', text: k === 'in' ? 'فلوس داخلة الدرج من غير بيع (فكة مثلاً)' : 'فلوس خارجة من الدرج (مش مصروف)', label: 'المبلغ', type: 'number' }); if (!a) return;
  const why = await N.ask({ title: 'Reason', label: 'السبب', options: k === 'in' ? ['فكة من البنك', 'رجوع سلفة'] : ['فكة للمحل اللي جنبنا', 'توريد للإدارة', 'بنزين للمندوب'] }); if (!why) return;
  let ok = null; if (!R.can('cash_move') || a > 500) { const ap = await N.approve('cash_move', (k === 'in' ? 'إدخال ' : 'صرف ') + N.mt(a) + ': ' + why, { force: a > 500 && N.me.role === 'reception' }); if (!ap) return; ok = ap.ok; }
  R.cashMove(k, a, why, ok); N.toast('اتسجل', 'ok'); done();
};
const expFlow = done => {
  const sh = N.sheet({ title: 'Expense', ar: 'مصروف جديد', icon: 'receipt' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Category <small>النوع</small></label><select class="inp" name="cat">${Object.entries(R.EXP).map(([k, v]) => h`<option value="${k}">${v}</option>`)}</select></div><div class="field"><label>Amount <small>المبلغ</small></label><input class="inp num" name="a" inputmode="numeric"></div><div class="field"><label>Paid by <small>اتدفع إزاي</small></label><select class="inp" name="mt">${Object.entries(R.METHODS).map(([k, v]) => h`<option value="${k}">${v[1]}</option>`)}</select></div><div class="field"><label>Note <small>تفاصيل</small></label><input class="inp" name="why"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} سجّل</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const f = sh.body.querySelector('form'); const a = +f.a.value; if (!(a > 0)) return N.toast('اكتب المبلغ', 'bad'); if (!f.why.value.trim()) return N.toast('اكتب التفاصيل', 'bad');
    let ok = null; if (a > 2000) { const ap = await N.approve('finance', 'مصروف ' + N.mt(a) + ' · ' + R.EXP[f.cat.value], { force: !R.can('finance') }); if (!ap) return; ok = ap.ok; }
    if (f.mt.value === 'cash' && !(await N.needShift())) return;
    R.expense(f.cat.value, a, f.mt.value, f.why.value.trim(), ok); sh.close(); N.toast('المصروف اتسجل', 'ok'); done();
  };
};
const closeFlow = done => {
  const sh0 = R.myShift(); const rules = S().settings.rules; const blind = rules.blind && !R.can('finance');
  const den = [200, 100, 50, 20, 10, 5, 1]; const cnt = {};
  const s = N.sheet({ title: 'Close shift', ar: 'تقفيل الوردية · عدّ الدرج', icon: 'lock' });
  const total = () => N.sum(den, d => d * (+cnt[d] || 0));
  s.set(h`<div class="banner ac">${ic('info')}<span>${blind ? 'عدّ الفلوس اللي في الدرج من غير ما تشوف المتوقع. الفرق بيظهر بعد ما تأكد.' : 'عدّ الفلوس اللي في الدرج.'}</span></div>
    <div class="grid g2" style="gap:10px">${den.map(d => h`<div class="row card pad sunk" style="padding:10px 14px"><b class="num" style="width:60px">${d}</b><span class="mut">×</span><input class="inp num" data-den="${d}" inputmode="numeric" placeholder="0" style="min-height:38px" data-live="1"><span class="num mut" data-sub="${d}" style="width:70px;text-align:end">0</span></div>`)}</div>
    <div class="sum" style="margin-top:14px"><div class="r tot"><span>المعدود</span><span class="v" data-tot>0 ج.م</span></div></div>
    <div class="field" style="margin-top:14px"><label>Note <small>ملاحظة</small></label><input class="inp" data-note placeholder="اختياري"></div>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('lock')} اقفل الوردية</button>`);
  s.body.oninput = e => { const i = e.target.closest('[data-den]'); if (!i) return; const d = +i.dataset.den; cnt[d] = +i.value.replace(/\D/g, '') || 0; s.body.querySelector(`[data-sub="${d}"]`).textContent = N.fmt(d * cnt[d]); s.body.querySelector('[data-tot]').textContent = N.mt(total()); };
  s.foot.querySelector('[data-x2]').onclick = () => s.close();
  s.foot.querySelector('[data-go]').onclick = async () => {
    const c = total(); const exp = R.drawer(sh0).expected; const v = c - exp;
    let ok = null;
    if (Math.abs(v) > rules.varMax) {
      N.toast('في فرق ' + N.mt(v) + '. محتاج موافقة مدير', 'warn');
      const ap = await N.approve('shift_all', 'تقفيل وردية ' + N.me.name + ' بفرق ' + N.mt(v) + ' (المتوقع ' + N.mt(exp) + ')', { force: true }); if (!ap) return; ok = ap.ok;
    }
    const x = R.closeShift(sh0, c, s.body.querySelector('[data-note]').value.trim(), ok);
    s.set(h`<div class="col" style="align-items:center;text-align:center;gap:12px;padding:20px 0"><span class="av xl" style="background:${x.var ? 'var(--warn)' : 'var(--ok)'}">${ic(x.var ? 'alert' : 'check', 'xl')}</span><div style="font:800 24px CG">Shift closed</div><div class="sum" style="width:100%;max-width:360px;text-align:start"><div class="r"><span>المتوقع</span><span class="v">${N.fmt(x.exp)}</span></div><div class="r"><span>المعدود</span><span class="v">${N.fmt(x.cnt)}</span></div><div class="r tot"><span>الفرق</span><span class="v">${x.var > 0 ? '+' : ''}${N.fmt(x.var)}</span></div></div></div>`, h`<span class="sp"></span><button class="btn" data-pz>${ic('print', 's')} اطبع التقرير</button><button class="btn pri" data-ok>تمام</button>`);
    s.foot.querySelector('[data-ok]').onclick = () => { s.close(); done(); };
    s.foot.querySelector('[data-pz]').onclick = () => { const d = R.drawer(x); N.print(h`<div class="rcpt"><h4>Z · ${S().gym.name}</h4><div class="c">${R.uname(x.u)} · ${R.branch(x.b).name}</div><hr><table><tr><td>فتح</td><td class="n">${N.fdt(x.o)}</td></tr><tr><td>قفل</td><td class="n">${N.fdt(x.c)}</td></tr><tr><td>العهدة</td><td class="n">${N.fmt(x.fl)}</td></tr>${Object.entries(d.by).map(([k, v]) => h`<tr><td>${mtName(k)}</td><td class="n">${N.fmt(v)}</td></tr>`)}<tr><td>مصروفات</td><td class="n">${N.fmt(d.exp)}</td></tr><tr class="tot"><td>المتوقع</td><td class="n">${N.fmt(x.exp)}</td></tr><tr><td>المعدود</td><td class="n">${N.fmt(x.cnt)}</td></tr><tr><td>الفرق</td><td class="n">${N.fmt(x.var)}</td></tr></table></div>`); };
  };
};

/* ---------- shop inventory ---------- */
N.views.shop = {
  title: 'Shop', perm: 'sell',
  render(el) {
    const ps = S().prods;
    const since = N.now() - 30 * N.DAY;
    const sold = {}; S().stock.filter(x => x.k === 'sale' && x.at >= since).forEach(x => sold[x.p] = (sold[x.p] || 0) - x.q);
    const value = N.sum(ps, p => p.qty * p.cost);
    N.set(el, h`${N.ph('Shop', 'المنتجات والمخزن', h`${R.can('stock') ? h`<button class="btn" data-buy>${ic('box', 's')} وصل بضاعة</button>` : ''}<button class="btn pri" data-sell>${ic('bag', 's')} بيع</button>`)}
      <div class="grid g3">${N.kpi({ l: 'Sold · اتباع في 30 يوم', v: N.sum(Object.values(sold)), u: 'قطعة', i: 0 })}${R.can('finance') ? N.kpi({ l: 'Stock value · قيمة المخزن', v: value, u: 'ج.م', i: 1 }) : ''}${N.kpi({ l: 'Low stock · قرب يخلص', v: ps.filter(p => p.qty <= p.min).length, i: 2 })}</div>
      <div class="tiles" style="margin-top:14px">${ps.map(p => h`<div class="tile" style="cursor:default"><div class="im"><img src="assets/img/${p.img}" alt="" loading="lazy"></div><div class="tb"><div class="row"><b class="grow">${p.n}</b><span class="num b">${N.fmt(p.price)}</span></div><div class="row small"><span class="${p.qty <= p.min ? 'pill bad nodot' : 'mut'}">${p.qty} في المخزن</span><span class="sp"></span><span class="mut">${sold[p.id] || 0} اتباع</span></div>${R.can('stock') ? h`<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-adj="${p.id}">جرد</button><button class="btn sm" data-price="${p.id}">السعر</button></div>` : ''}</div></div>`)}</div>
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Stock moves <small>حركة المخزن</small></h3></div><div class="list" style="max-height:360px;overflow:auto">${S().stock.slice(-40).reverse().map(x => { const p = R.prod(x.p); return h`<div class="li"><div class="grow"><div class="t1">${p ? p.n : ''}</div><div class="t2">${{ sale: 'بيع', buy: 'وارد', adj: 'جرد', waste: 'هالك', void: 'مرتجع فاتورة' }[x.k]} · ${N.fdt(x.at)} · ${R.uname(x.by)}${x.why ? ' · ' + x.why : ''}</div></div><b class="num" style="color:${x.q < 0 ? 'var(--bad)' : 'var(--ok)'}">${x.q > 0 ? '+' : ''}${x.q}</b></div>`; })}</div></div>`);
    N.count(el);
    el.onclick = async e => {
      if (e.target.closest('[data-sell]')) return N.sellSheet();
      if (e.target.closest('[data-buy]')) { const id = await pickProd(); if (!id) return; const q = await N.ask({ title: 'Received', text: R.prod(id).n, label: 'الكمية', type: 'number' }); if (!q) return; N.tx(s => { const p = s.prods.find(x => x.id === id); p.qty += q; s.stock.push({ id: N.uid('k'), p: id, at: N.now(), q, k: 'buy', by: N.me.id, cost: p.cost }); N.audit.add(s, 'stock.in', 'product', id, p.n + ' +' + q); }); N.toast('اتضاف للمخزن', 'ok'); N.render(); }
      const a = e.target.closest('[data-adj]'); if (a) { const p = R.prod(a.dataset.adj); const q = await N.ask({ title: 'Stock count', text: p.n + ' · السيستم بيقول ' + p.qty, label: 'العدد الفعلي على الرف', type: 'number', value: p.qty }); if (q == null) return; const diff = q - p.qty; if (!diff) return; const why = await N.ask({ title: 'Reason', label: 'سبب الفرق', options: ['هالك', 'غلطة في العد', 'ناقص'] }); if (!why) return; const ap = await N.approve('stock', 'تعديل مخزون ' + p.n + ' ' + (diff > 0 ? '+' : '') + diff); if (!ap) return; N.tx(s => { const x = s.prods.find(y => y.id === p.id); x.qty = q; s.stock.push({ id: N.uid('k'), p: p.id, at: N.now(), q: diff, k: why === 'هالك' ? 'waste' : 'adj', why, by: N.me.id, ok: ap.ok }); N.audit.add(s, 'stock.adjust', 'product', p.id, p.n + ' ' + diff + ' · ' + why, null, ap.ok); }); N.render(); }
      const pr = e.target.closest('[data-price]'); if (pr) { const p = R.prod(pr.dataset.price); const v = await N.ask({ title: 'Price', text: p.n, label: 'السعر الجديد', type: 'number', value: p.price }); if (!v || v === p.price) return; const ap = await N.approve('plans', 'تغيير سعر ' + p.n + ' من ' + p.price + ' لـ ' + v); if (!ap) return; N.tx(s => { const x = s.prods.find(y => y.id === p.id); N.audit.add(s, 'price.change', 'product', p.id, p.n + ' من ' + x.price + ' لـ ' + v, null, ap.ok); x.price = v; }); N.render(); }
    };
  },
};
const pickProd = () => new Promise(res => { const m = N.modal({ body: h`<h3>Product</h3><div class="list" style="margin-top:10px">${S().prods.map(p => h`<div class="li click" data-p="${p.id}"><span class="av s sq"><img src="assets/img/${p.img}" alt=""></span><div class="grow t1">${p.n}</div><span class="mut">${p.qty}</span></div>`)}</div>`, onClose: v => res(v || null) }); m.body.onclick = e => { const r = e.target.closest('[data-p]'); if (r) m.close(r.dataset.p); }; });

/* ---------- plans & promos ---------- */
N.views.plans = {
  title: 'Plans', perm: null,
  render(el) {
    const dk = N.today();
    const act = {}; S().subs.forEach(s => { if (s.st === 'ok' && s.s <= dk && dk <= s.e) act[s.p] = (act[s.p] || 0) + 1; });
    const rev = {}; const since = N.now() - 30 * N.DAY; S().invs.filter(i => i.st !== 'void' && i.at >= since).forEach(i => i.lines.forEach(l => { if (l.ref && R.plan(l.ref)) rev[l.ref] = (rev[l.ref] || 0) + l.t; }));
    const can = R.can('plans');
    N.set(el, h`${N.ph('Plans', 'الباقات والعروض · أي تغيير في السعر بيتسجل ومش بيأثر على الاشتراكات القديمة', can ? h`<button class="btn" data-promo>${ic('percent', 's')} كود خصم</button><button class="btn pri" data-new>${ic('plus', 's')} باقة جديدة</button>` : '')}
      <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${S().plans.map((p, i) => h`<div class="card rise" style="--i:${i};padding:18px;border-top:4px solid ${p.color};${p.on ? '' : 'opacity:.55'}"><div class="row"><div class="grow"><div class="tiny mut" style="font-family:CG;font-weight:700">${p.en}</div><b style="font-size:18px">${p.ar}</b></div>${p.pop ? h`<span class="tag ac">الأكثر طلباً</span>` : ''}</div>
        <div style="font:800 30px CG;margin:10px 0 2px">${N.fmt(p.price)} <small class="mut" style="font-size:13px">ج.م</small></div><div class="small mut2">${p.desc || ''}</div>
        <div class="row w small mut2" style="margin-top:12px;gap:10px">${p.n ? h`<span>${N.sess(p.n)}</span>` : h`<span>مفتوح</span>`}<span>${N.days(p.days)}</span>${p.fz ? h`<span>تجميد ${p.fz}</span>` : ''}${p.cls ? h`<span>كلاسات</span>` : ''}${p.br === 'all' ? h`<span>الفرعين</span>` : ''}${p.guests ? h`<span>${p.guests} ضيوف</span>` : ''}</div>
        <div class="row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><span class="small"><b class="num">${act[p.id] || 0}</b> شغّال</span>${R.can('finance') ? h`<span class="small mut">· ${N.mt(rev[p.id] || 0)} في 30 يوم</span>` : ''}<span class="sp"></span>${can ? h`<button class="btn sm" data-edit="${p.id}">${ic('edit', 's')}</button>` : ''}</div></div>`)}</div>
      <div class="sec-t">PROMO CODES · أكواد الخصم</div>
      <div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Code</th><th>Discount</th><th>Valid</th><th>Plans</th><th class="n">Used</th><th>Status</th></tr></thead><tbody>${S().promos.map(p => h`<tr><td class="main"><b class="en">${p.code}</b> <span class="mut small">${p.ar}</span></td><td data-l="الخصم">${p.kind === 'pct' ? p.v + '%' : N.mt(p.v)}</td><td data-l="الصلاحية">${p.f ? N.fd(p.f) + ' ← ' + N.fd(p.t) : 'مفتوح'}</td><td data-l="الباقات">${p.plans ? p.plans.map(x => R.plan(x).ar).join('، ') : 'كل الباقات'}</td><td class="n" data-l="استخدام">${p.used}${p.max ? ' / ' + p.max : ''}</td><td data-l="الحالة">${can ? h`<label class="sw"><input type="checkbox" data-pon="${p.id}" ${p.on ? N.raw('checked') : ''}><span></span></label>` : N.pill(p.on ? 'ok' : '', p.on ? 'شغال' : 'متوقف')}</td></tr>`)}</tbody></table></div></div>`);
    el.onclick = async e => {
      const ed = e.target.closest('[data-edit]'); if (ed) return planEdit(R.plan(ed.dataset.edit));
      if (e.target.closest('[data-new]')) return planEdit(null);
      if (e.target.closest('[data-promo]')) return promoNew();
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
    <div class="field full"><label>Description <small>وصف قصير</small></label><input class="inp" name="desc" value="${p.desc || ''}"></div>
    <label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="cls" ${p.cls ? N.raw('checked') : ''}><span></span></span>شامل الكلاسات</label><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="all" ${p.br === 'all' ? N.raw('checked') : ''}><span></span></span>كل الفروع</label><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" name="on" ${p.on ? N.raw('checked') : ''}><span></span></span>متاحة للبيع</label></form>
    ${p.hist && p.hist.length > 1 ? h`<div class="sec-t">PRICE HISTORY · تاريخ السعر</div><div class="tl">${p.hist.slice().reverse().map(x => h`<div class="ti"><b class="num">${N.fmt(x.price)}</b><div class="small mut">${N.fd(x.at, true)}${x.by ? ' · ' + R.uname(x.by) : ''}</div></div>`)}</div>` : ''}`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const f = sh.body.querySelector('form');
    const d = { ar: f.ar.value.trim(), en: f.en.value.trim(), k: f.k.value, price: +f.price.value || 0, days: +f.days.value || 1, n: f.n.value ? +f.n.value : null, fz: +f.fz.value || 0, fzn: +f.fzn.value || 0, guests: +f.guests.value || 0, color: f.color.value, desc: f.desc.value.trim(), cls: f.cls.checked, br: f.all.checked ? 'all' : undefined, on: f.on.checked };
    if (!d.ar || !(d.price > 0) || !(d.days >= 1) || d.n < 0) return N.toast('الاسم والسعر والمدة لازم يكونوا مظبوطين', 'bad');
    const ap = await N.approve('plans', (n ? 'باقة جديدة: ' : 'تعديل ' + p.ar + ': ') + d.ar + ' · ' + N.mt(d.price)); if (!ap) return;
    N.tx(s => { let x = s.plans.find(y => y.id === p.id); if (!x) { x = Object.assign({ id: p.id, hist: [] }, d); s.plans.push(x); } else { if (x.price !== d.price) x.hist.push({ at: N.now(), price: d.price, from: x.price, by: N.me.id }); Object.assign(x, d); } if (!x.hist.length) x.hist.push({ at: N.now(), price: d.price, by: N.me.id }); N.audit.add(s, n ? 'plan.add' : 'plan.edit', 'plan', x.id, x.ar + ' · ' + N.mt(x.price), null, ap.ok); });
    sh.close(); N.toast('اتحفظ', 'ok'); N.render();
  };
};
const promoNew = () => {
  const sh = N.sheet({ title: 'Promo code', ar: 'كود خصم جديد', icon: 'percent' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Code</label><input class="inp" name="code" style="text-transform:uppercase" placeholder="SUMMER25"></div><div class="field"><label>Name <small>الاسم</small></label><input class="inp" name="ar" placeholder="عرض الصيف"></div><div class="field"><label>Type</label><select class="inp" name="kind"><option value="pct">نسبة %</option><option value="fixed">مبلغ ثابت</option></select></div><div class="field"><label>Value <small>القيمة</small></label><input class="inp num" name="v"></div><div class="field"><label>From</label><input class="inp" type="date" name="f" value="${N.today()}"></div><div class="field"><label>To</label><input class="inp" type="date" name="t" value="${N.addD(N.today(), 30)}"></div><div class="field"><label>Max uses <small>أقصى عدد (فاضي = مفتوح)</small></label><input class="inp num" name="max"></div></form>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-go]').onclick = async () => { const f = sh.body.querySelector('form'); const code = f.code.value.trim().toUpperCase(); if (!/^[A-Z0-9]{3,16}$/.test(code)) return N.toast('الكود حروف إنجليزي وأرقام من 3 لـ 16', 'bad'); if (S().promos.some(p => p.code === code)) return N.toast('الكود موجود', 'bad'); const v = +f.v.value; if (!v || (f.kind.value === 'pct' && v > 60)) return N.toast('القيمة مش منطقية (أقصى نسبة 60%)', 'bad'); const ap = await N.approve('plans', 'كود ' + code + ' · ' + v + (f.kind.value === 'pct' ? '%' : ' ج.م')); if (!ap) return; N.tx(s => { s.promos.push({ id: N.uid('pr'), code, ar: f.ar.value.trim() || code, kind: f.kind.value, v, f: f.f.value, t: f.t.value, max: +f.max.value || null, used: 0, on: true }); N.audit.add(s, 'promo.add', 'promo', code, code + ' · ' + v, null, ap.ok); }); sh.close(); N.render(); };
};
})();
