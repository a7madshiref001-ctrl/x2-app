/* X2 payroll — salaries, bonuses, deductions and advances, month by month */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const KIND = { bonus: ['Bonus', 'حافز', 'plus', 'var(--ok)'], ded: ['Deduction', 'خصم', 'minus', 'var(--bad)'], adv: ['Advance', 'سلفة', 'cash', 'var(--warn)'] };
const WHY = { bonus: ['حافز شهري', 'حقق التارجت', 'شغل إضافي'], ded: ['غياب', 'تأخير', 'عجز في الدرج'], adv: ['سلفة'] };
const moName = mo => N.MON[+mo.slice(5) - 1] + ' ' + mo.slice(0, 4);
const from = sel => Object.entries(R.PAY_FROM).map(([k, v]) => h`<option value="${k}" ${k === sel ? N.raw('selected') : ''}>${v}</option>`);
/* nobody changes their own pay: a manager needs the owner for that */
const guard = (ids, what) => N.me.role !== 'owner' && ids.includes(N.me.id) ? N.approve('staff', what + ' (مرتبه هو)', { force: true, filter: u => u.role === 'owner' }) : N.approve('staff', what);
const enough = (mt, a) => mt !== 'cash' || a <= R.inDrawer() || (N.toast('الدرج فيه أقل من ' + N.mt(a) + '. اختار طريقة تانية', 'bad'), false);
let mo = null;

N.views.payroll = {
  title: 'Payroll', perm: 'staff',
  render(el) {
    const cur = R.payMo(); if (!mo || mo > cur) mo = cur;
    const draw = () => {
      const rows = R.payroll(mo), sum = k => N.sum(rows, r => r[k]), open = rows.filter(r => !r.slip), paid = rows.filter(r => r.slip);
      N.set(el, h`${N.ph('Payroll', 'المرتبات والحوافز والخصومات والسلف', h`<button class="btn" data-new>${ic('plus', 's')} حافز أو خصم أو سلفة</button><button class="btn pri" data-all ${open.some(r => r.net >= 0) ? '' : N.raw('disabled')}>${ic('check', 's')} اصرف الكل</button>`)}
        <div class="row pay-mo"><button class="btn icon" data-mo="-1" aria-label="الشهر اللي قبله"><span style="display:grid;transform:scaleX(-1)">${ic('chev', 's')}</span></button><b>${moName(mo)}</b><button class="btn icon" data-mo="1" aria-label="الشهر اللي بعده" ${mo >= cur ? N.raw('disabled') : ''}>${ic('chev', 's')}</button>${mo === cur ? h`<span class="small mut">لحد النهارده</span>` : ''}</div>
        <div class="grid g4" style="margin-top:14px">${N.kpi({ l: 'To pay · لسه هيتصرف', v: N.sum(open, r => Math.max(0, r.net)), u: 'ج.م', s: N.fmt(open.length) + ' موظف', i: 0 })}${N.kpi({ l: 'Paid · اتصرف', v: N.sum(paid, r => r.net), u: 'ج.م', s: N.fmt(paid.length) + ' موظف', i: 1 })}${N.kpi({ l: 'Bonuses · حوافز', v: sum('bonus'), u: 'ج.م', i: 2 })}${N.kpi({ l: 'Deductions · خصومات', v: sum('ded'), u: 'ج.م', s: 'وسلف ' + N.mt(sum('adv')), i: 3 })}</div>
        <div class="card" style="margin-top:14px">${rows.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Staff</th><th class="n">أساسي</th><th class="n">برايفت</th><th class="n">عمولة</th><th class="n">نقط الساونا</th><th class="n">حوافز</th><th class="n">خصومات</th><th class="n">سلف</th><th class="n">الصافي</th><th></th></tr></thead><tbody>${rows.map(r => h`<tr class="click" data-u="${r.u.id}"><td class="main"><div class="row">${N.av(r.u, 's')}<div><b>${R.uname(r.u.id)}</b><div class="tiny mut">${R.ROLES[r.u.role].ar}${r.u.on ? '' : ' · متوقف'}</div></div></div></td><td class="n" data-l="أساسي">${N.fmt(r.base)}</td><td class="n" data-l="برايفت">${N.fmt(r.pt)}</td><td class="n" data-l="عمولة">${N.fmt(r.sales)}</td><td class="n" data-l="نقط الساونا">${N.fmt(r.pts)}${r.ptsN ? h`<div class="tiny mut" dir="rtl" style="text-align:end">${R.ptsText(r.ptsN)}</div>` : ''}</td><td class="n" data-l="حوافز">${N.fmt(r.bonus)}</td><td class="n" data-l="خصومات">${r.ded ? h`<span style="color:var(--bad)">${N.fmt(-r.ded)}</span>` : '0'}</td><td class="n" data-l="سلف">${r.adv ? N.fmt(-r.adv) : '0'}</td><td class="n b" data-l="الصافي">${N.fmt(r.net)}</td><td>${r.slip ? N.pill('ok', 'اتصرف') : N.pill('warn', 'لسه')}</td></tr>`)}</tbody></table></div>` : N.empty('wallet', 'مفيش موظفين في الشهر ده')}</div>`);
      N.count(el);
    };
    draw();
    el.onclick = e => {
      const m = e.target.closest('[data-mo]'); if (m) { const x = R.addMo(mo, +m.dataset.mo); if (x <= cur) { mo = x; draw(); } return; }
      if (e.target.closest('[data-new]')) return entry(null, 'bonus', draw);
      if (e.target.closest('[data-all]')) return payFlow(R.payroll(mo).filter(r => !r.slip && r.net >= 0), draw);
      const u = e.target.closest('[data-u]'); if (u) return person(u.dataset.u, draw);
    };
  },
};

/* one employee's month */
const person = (uid, done) => {
  const u = R.user(uid), sh = N.sheet({ title: R.uname(uid), ar: 'مرتب ' + moName(mo), icon: 'wallet' });
  const again = () => { done(); if (sh.body.isConnected) draw(); };
  const draw = () => {
    const x = R.payRow(R.user(uid), mo), r = (l, v, c) => h`<div class="r ${c || ''}"><span>${l}</span><span class="v">${v}</span></div>`;
    sh.set(h`${x.slip ? h`<div class="banner ok" style="margin-bottom:14px">${ic('check')}<span>اتصرف ${N.fdt(x.slip.at)} · ${R.PAY_FROM[x.slip.mt] || ''} · ${R.uname(x.slip.by)}</span></div>` : ''}
      <div class="sum" data-slip>${r('الأساسي', N.fmt(x.base))}${x.pt ? r('حصص برايفت من باقات قديمة', N.fmt(x.pt)) : ''}${x.sales || x.salePct ? r('عمولة بيع (' + (x.salePct || 0) + '%)', N.fmt(x.sales)) : ''}${x.ptsN || x.pts ? r('ساونا وجاكوزي (' + R.ptsText(x.ptsN) + ' · مبيعات ' + N.fmt(x.ptsSales) + ')', N.fmt(x.pts)) : ''}${x.bonus ? r('حوافز', N.fmt(x.bonus)) : ''}${x.ded ? r('خصومات', N.fmt(-x.ded)) : ''}${x.adv ? r('سلف', N.fmt(-x.adv)) : ''}${r('الصافي', N.mt(x.net), 'tot')}</div>
      ${x.ptCash ? h`<div class="hint" data-ptcash>استلم ${N.mt(x.ptCash)} من الاستقبال (نص البرايفت). مش محسوبين في المرتب.</div>` : ''}
      ${x.ptsUnset ? h`<div class="banner warn" style="margin-top:10px">${ic('alert')}<span>فيه نقط لسه من غير نصيب محدد. اكتب نصيب الكابتن من صفحة الساونا والجاكوزي قبل الصرف</span></div>` : ''}
      <div class="small mut" style="margin-top:8px">حضر ${N.days(R.workDays(uid, mo))} في الشهر ده</div>
      ${x.slip ? '' : h`<div class="row w" style="margin-top:14px;gap:8px">${Object.entries(KIND).map(([k, v]) => h`<button class="btn sm" data-k="${k}">${ic(v[2], 's')} ${v[1]}</button>`)}<button class="btn sm" data-set>${ic('edit', 's')} عدّل المرتب</button></div>`}
      <div class="card" style="margin-top:14px">${x.items.length ? x.items.map(i => { const k = KIND[i.k || 'adv']; return h`<div class="li"><span class="av s sq" style="background:${k[3]}">${ic(k[2], 's')}</span><div class="grow"><div class="t1">${k[1]} · ${i.why}</div><div class="t2">${N.fd(i.at)} · ${R.uname(i.by)}${i.ok ? ' · موافقة ' + R.uname(i.ok) : ''}</div></div><b class="num">${N.fmt(i.k === 'bonus' ? i.a : -i.a)}</b>${x.slip || i.slip ? '' : h`<button class="btn ghost sm icon" data-del="${i.id}" aria-label="إلغاء">${ic('x', 's')}</button>`}</div>`; }) : h`<div class="card-b mut small">مفيش حوافز ولا خصومات ولا سلف</div>`}</div>`,
      x.slip ? h`<button class="btn ghost" data-undo>الغي الصرف</button><span class="sp"></span><button class="btn pri" data-print>${ic('print', 's')} اطبع</button>` : h`<button class="btn" data-print>${ic('print', 's')} اطبع</button><span class="sp"></span><button class="btn pri lg" data-pay>${ic('check')} اصرف ${N.mt(Math.max(0, x.net))}</button>`);
  };
  draw();
  sh.body.onclick = async e => {
    const k = e.target.closest('[data-k]'); if (k) return entry(uid, k.dataset.k, again);
    if (e.target.closest('[data-set]')) return setPay(uid, again);
    const d = e.target.closest('[data-del]'); if (d) {
      const i = S().adv.find(y => y.id === d.dataset.del), nm = KIND[i.k || 'adv'][1] + ' ' + N.mt(i.a);
      if (!(await N.confirm({ title: 'Cancel', text: 'إلغاء ' + nm + ' · ' + i.why + (i.e ? '. الفلوس هترجع في المصروفات كمان.' : ''), ok: 'الغيه', tone: 'bad', icon: 'x' }))) return;
      const ap = await guard([uid], 'إلغاء ' + nm + ' لـ ' + R.uname(uid)); if (!ap) return;
      if (!R.payDel(i.id, ap.ok)) N.toast('الشهر ده اتصرف خلاص', 'warn'); else N.toast('اتلغى', 'ok'); again();
    }
  };
  sh.foot.onclick = async e => {
    if (e.target.closest('[data-pay]')) return payFlow([R.payRow(R.user(uid), mo)], again);
    if (e.target.closest('[data-print]')) return N.print(slipHtml(R.payRow(R.user(uid), mo)));
    if (e.target.closest('[data-undo]')) {
      const x = R.payRow(R.user(uid), mo); if (!x.slip) return again();
      if (!(await N.confirm({ title: 'Undo payment', text: 'صرف مرتب ' + R.uname(uid) + ' (' + N.mt(x.net) + ') هيتلغي ويرجع «لسه». اعملها بس لو الفلوس رجعت أو اتسجلت غلط.', ok: 'الغي الصرف', tone: 'bad', icon: 'renew' }))) return;
      const ap = await guard([uid], 'إلغاء صرف مرتب ' + R.uname(uid) + ' · ' + N.mt(x.net)); if (!ap) return;
      const err = R.payUndo(x.slip.id, ap.ok); N.toast(err || 'الصرف اتلغى', err ? 'bad' : 'ok'); again();
    }
  };
};

/* a bonus, a deduction or an advance */
const entry = (uid, k0, done) => {
  const month = mo, staff = R.payroll(month).filter(r => !r.slip).map(r => r.u); let k = k0;
  if (!staff.length) return N.toast('مرتبات الشهر ده كلها اتصرفت', 'warn');
  const sh = N.sheet({ title: 'Payroll entry', ar: moName(month) + (uid ? ' · ' + R.uname(uid) : ''), icon: 'wallet' }), v = { u: uid || '', a: '', days: false, why: '', mt: 'out' };
  const draw = () => {
    sh.set(h`<div class="seg" data-kind><span class="pill"></span>${Object.entries(KIND).map(([x, l]) => h`<button type="button" data-v="${x}" class="${k === x ? 'on' : ''}">${l[1]}</button>`)}</div>
      <form class="fgrid" style="margin-top:14px">${uid ? '' : h`<div class="field full"><label>Staff <small>الموظف</small></label><select class="inp" name="u"><option value="">اختار</option>${staff.map(u => h`<option value="${u.id}" ${v.u === u.id ? N.raw('selected') : ''}>${R.uname(u.id)} · ${R.ROLES[u.role].ar}</option>`)}</select></div>`}
      <div class="field ${k === 'bonus' ? 'full' : ''}"><label>Amount <small>${k === 'ded' && v.days ? 'كام يوم' : 'المبلغ ج.م'}</small></label><input class="inp num" name="a" inputmode="decimal" value="${v.a}" placeholder="0" autocomplete="off"></div>
      ${k === 'ded' ? h`<div class="field"><label>By <small>الخصم بإيه</small></label><select class="inp" name="days"><option value="">مبلغ</option><option value="1" ${v.days ? N.raw('selected') : ''}>أيام من المرتب</option></select></div>` : ''}
      ${k === 'adv' ? h`<div class="field"><label>From <small>اتدفعت منين</small></label><select class="inp" name="mt">${from(v.mt)}</select></div>` : ''}
      <div class="field full"><label>Reason <small>السبب</small></label><input class="inp" name="why" value="${v.why}" maxlength="120"><div class="chips" style="margin-top:8px">${WHY[k].map(x => h`<button type="button" class="chip" data-why="${x}">${x}</button>`)}</div></div></form><div class="hint" data-calc></div>`,
      h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go>${ic('check')} سجّل</button>`);
    N.seg(sh.body.querySelector('[data-kind]'), x => { k = x; draw(); });
    const f = sh.body.querySelector('form'), calc = () => { const c = sh.body.querySelector('[data-calc]'), a = amount(); c.textContent = k === 'ded' && v.days && a ? 'يعني ' + N.mt(a) + ' (اليوم = المرتب ÷ 30)' : ''; };
    f.oninput = f.onchange = e => { const t = e.target; if (t.name === 'days') { v.days = !!t.value; return draw(); } if (t.name) v[t.name] = t.name === 'a' ? N.latin(t.value).replace(/[^\d.]/g, '') : t.value; calc(); };
    f.onsubmit = e => { e.preventDefault(); go(); };
    f.onclick = e => { const c = e.target.closest('[data-why]'); if (c) { v.why = f.why.value = c.dataset.why; } };
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close(); sh.foot.querySelector('[data-go]').onclick = go; calc();
  };
  const amount = () => { const n = +v.a || 0, u = R.user(v.u); return Math.round(k === 'ded' && v.days ? (u ? (u.sal || 0) / 30 * n : 0) : n); };
  let busy = false;
  const go = async () => {
    if (busy) return; const u = R.user(v.u), a = amount();
    if (!u) return N.toast('اختار الموظف', 'bad');
    if (!(a > 0)) return N.toast(k === 'ded' && v.days && !u.sal ? 'المرتب الأساسي مش مكتوب. اكتبه الأول' : 'اكتب المبلغ', 'bad');
    const why = v.why.trim(); if (!why) return N.toast('اكتب السبب', 'bad');
    if (k === 'adv' && !enough(v.mt, a)) return;
    busy = true;
    try {
      const ap = await guard([u.id], KIND[k][1] + ' ' + N.mt(a) + ' لـ ' + R.uname(u.id) + ' · ' + why); if (!ap) return;
      const ok = R.payAdd(k, u, a, why + (k === 'ded' && v.days ? ' (' + N.days(+v.a) + ')' : ''), month, k === 'adv' ? v.mt : null, ap.ok);
      if (!ok) return N.toast('مرتب الشهر ده اتصرف خلاص', 'warn');
      sh.close(); N.toast('اتسجل', 'ok'); done();
    } finally { busy = false; }
  };
  draw();
};

/* the fixed part of someone's pay */
const setPay = (uid, done) => {
  const u = R.user(uid), sh = N.sheet({ title: 'Salary', ar: 'مرتب ' + R.uname(uid), icon: 'edit' });
  sh.set(h`<form class="fgrid"><div class="field full"><label>Base <small>المرتب الأساسي في الشهر</small></label><input class="inp num" name="sal" inputmode="numeric" value="${u.sal || 0}"></div><div class="field full"><label>Sales % <small>عمولة من مبيعاته</small></label><input class="inp num" name="salePct" inputmode="decimal" value="${u.salePct || 0}"></div></form><div class="hint">المرتب بيتطبق على أي شهر لسه ما اتصرفش. نسبة المبيعات الجديدة بتبدأ من النهارده.${u.role === 'coach' ? ' البرايفت نصه للكابتن دايمًا.' : ''}</div>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  const f = sh.body.querySelector('form'), go = async () => {
    const n = k => f[k] ? +N.latin(f[k].value).replace(/[,%\s]/g, '') : +u[k] || 0, x = { sal: Math.round(n('sal')), ptPct: n('ptPct'), salePct: n('salePct') };
    if (!(x.sal >= 0) || !(x.ptPct >= 0 && x.ptPct <= 100) || !(x.salePct >= 0 && x.salePct <= 100)) return N.toast('راجع الأرقام. النسبة من 0 لـ 100', 'bad');
    const ap = await guard([uid], 'تعديل مرتب ' + R.uname(uid) + ': ' + N.mt(u.sal || 0) + ' ← ' + N.mt(x.sal)); if (!ap) return;
    R.paySet(uid, x, ap.ok); sh.close(); N.toast('المرتب اتحفظ', 'ok'); done();
  };
  f.onsubmit = e => { e.preventDefault(); go(); }; sh.foot.querySelector('[data-go]').onclick = go;
};

const payFlow = (rows, done) => {
  if (!rows.length) return N.toast('مفيش مرتبات تتصرف', 'warn');
  const month = mo, tot = N.sum(rows, r => Math.max(0, r.net)), one = rows.length === 1 && rows[0], early = month === R.payMo();
  const sh = N.sheet({ title: 'Pay', ar: 'صرف ' + (one ? 'مرتب ' + R.uname(one.u.id) : N.fmt(rows.length) + ' مرتبات') + ' · ' + moName(month), icon: 'wallet' });
  sh.set(h`<div class="sum">${one ? '' : rows.map(r => h`<div class="r"><span>${R.uname(r.u.id)}</span><span class="v">${N.fmt(r.net)}</span></div>`)}<div class="r tot"><span>الإجمالي</span><span class="v">${N.mt(tot)}</span></div></div>
    ${one && one.net < 0 ? h`<div class="banner warn" style="margin-top:14px">${ic('alert')}<span>عليه ${N.mt(-one.net)} زيادة عن مرتبه. مش هياخد حاجة، والمبلغ ده هيترحّل سلفة على الشهر الجاي.</span></div>` : ''}
    ${rows.some(r => r.ptsUnset) ? h`<div class="banner warn" style="margin-top:14px">${ic('alert')}<span>نقط الساونا والجاكوزي لسه من غير نصيب محدد (${rows.filter(r => r.ptsUnset).map(r => R.uname(r.u.id)).join(' و')}). لو صرفت دلوقتي مش هتتحسب</span></div>` : ''}
    ${early ? h`<div class="banner ac" style="margin-top:14px">${ic('info')}<span>الشهر لسه ما خلصش. أي برايفت أو عمولة بعد الصرف هتتحسب في مرتب الشهر الجاي.</span></div>` : ''}
    <div class="field" style="margin-top:14px"><label>From <small>هيتصرف منين</small></label><select class="inp" data-mt>${from('out')}</select></div><div class="hint">بيتسجل في المصروفات لوحده.</div>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('check')} اصرف ${N.mt(tot)}</button>`);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  let busy = false;
  sh.foot.querySelector('[data-go]').onclick = async () => {
    if (busy) return; const mt = sh.body.querySelector('[data-mt]').value; if (!enough(mt, tot)) return;
    busy = true;
    try {
      const ap = await guard(rows.map(r => r.u.id), 'صرف ' + (one ? 'مرتب ' + R.uname(one.u.id) : N.fmt(rows.length) + ' مرتبات') + ' · ' + N.mt(tot)); if (!ap) return;
      const now = rows.map(r => R.payRow(R.user(r.u.id), month));
      if (now.some((r, i) => r.slip || r.net !== rows[i].net)) { sh.close(); done(); return N.toast('الأرقام اتغيّرت من جهاز تاني. راجعها واصرف تاني', 'warn'); }
      for (const r of now) { const err = R.payOut(r.u, month, mt, ap.ok); if (err) { N.toast(err, 'bad'); done(); return; } }
      sh.close(); N.toast(one ? 'المرتب اتصرف' : 'المرتبات اتصرفت', 'ok'); done();
    } finally { busy = false; }
  };
};

const slipHtml = x => h`<div class="rcpt"><h4>${S().gym.name}</h4><div class="c">مرتب ${moName(x.mo)}<br><b>${R.uname(x.u.id)}</b> · ${R.ROLES[x.u.role].ar}</div><hr><table><tr><td>الأساسي</td><td class="n">${N.fmt(x.base)}</td></tr>${x.pt ? h`<tr><td>برايفت (تحويل وفيزا)</td><td class="n">${N.fmt(x.pt)}</td></tr>` : ''}${x.sales ? h`<tr><td>عمولة بيع</td><td class="n">${N.fmt(x.sales)}</td></tr>` : ''}${x.ptsN || x.pts ? h`<tr><td>ساونا وجاكوزي · ${R.ptsText(x.ptsN)}</td><td class="n">${N.fmt(x.pts)}</td></tr>` : ''}${x.items.map(i => h`<tr><td>${KIND[i.k || 'adv'][1]} · ${i.why}</td><td class="n">${N.fmt(i.k === 'bonus' ? i.a : -i.a)}</td></tr>`)}<tr class="tot"><td>الصافي</td><td class="n">${N.mt(x.net)}</td></tr></table><hr><div class="c">${x.slip ? 'اتصرف ' + N.fdt(x.slip.at) : 'لسه ما اتصرفش'}</div><div class="c" style="margin-top:22px">توقيع المستلم: ....................</div></div>`;
})();
