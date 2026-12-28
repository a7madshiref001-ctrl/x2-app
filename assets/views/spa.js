/* X2 sauna and jacuzzi — sold apart from the plans. Each one sold is a point for the coach who sent the client */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;
const coaches = keep => S().users.filter(u => u.role === 'coach' && (u.on || u.id === keep));
const opts = (sel, first) => h`${first ? h`<option value="" ${sel ? '' : N.raw('selected')}>${first}</option>` : ''}<option value="-" ${sel === '-' ? N.raw('selected') : ''}>من غير كابتن</option>${coaches(sel).map(c => h`<option value="${c.id}" ${sel === c.id ? N.raw('selected') : ''}>${R.uname(c.id)}</option>`)}`;
const canSet = () => R.can('plans') && R.boss();
const cutText = x => x.cv == null ? 'نصيب الكابتن لسه ما اتكتبش' : 'الكابتن ' + (x.cp ? x.cv + '%' : N.mt(x.cv));

/* ---------- a sale ---------- */
N.svcSale = first => {
  if (!R.can('sell')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const L = R.svcs().filter(R.svcOk);
  if (!L.length) { if (canSet()) { N.go('#/spa'); return N.toast('اكتب سعر الساونا والجاكوزي الأول', 'warn'); } return N.toast('السعر لسه ما اتكتبش. قول للمدير يكتبه من صفحة الساونا والجاكوزي', 'warn'); }
  const d = { q: {}, name: '', m: null, coach: '' }; const one = first && L.find(x => x.id === first); if (one) d.q[one.id] = 1; else if (L.length === 1) d.q[L[0].id] = 1;
  let co = null;
  co = N.checkout({
    title: 'Sauna & Jacuzzi', ar: 'بيع ساونا أو جاكوزي', icon: 'steam', zero: 'سجّل البيعة',
    top: () => h`<div class="card">${L.map(x => { const q = d.q[x.id] || 0; return h`<div class="li" data-svc="${x.id}"><div class="grow"><div class="t1">${x.ar}</div><div class="t2">${N.mt(x.price)}</div></div>${q ? h`<button type="button" class="btn sm icon" data-less aria-label="قلل ${x.ar}">${ic('minus', 's')}</button><b class="num" style="min-width:22px;text-align:center">${q}</b>` : ''}<button type="button" class="btn sm ${q ? 'icon' : ''}" data-more aria-label="زود ${x.ar}">${ic('plus', 's')}${q ? '' : ' ضيف'}</button></div>`; })}</div>
      <div class="fgrid" style="margin-top:14px"><div class="field"><label>Client <small>العميل</small></label>${d.m ? h`<div class="row" data-who>${N.av(d.m, 's')}<b class="grow">${d.m.name} <span class="mut small">#${d.m.no}</span></b><button type="button" class="btn ghost sm icon" data-nom aria-label="غيّر العميل">${ic('x', 's')}</button></div>` : h`<input class="inp" data-n value="${d.name}" placeholder="دوّر على عضو، أو اكتب اسم الزائر" maxlength="60" autocomplete="off" data-live="1"><div class="card" data-r style="margin-top:8px" hidden></div>`}</div>
      <div class="field"><label>Coach <small>مين الكابتن اللي رشّحه؟</small></label><select class="inp" data-coach>${opts(d.coach, 'اختار')}</select></div></div>`,
    lines: () => L.filter(x => d.q[x.id]).map(x => ({ k: 'svc', ref: x.id, d: x.ar, en: x.en, q: d.q[x.id], p: x.price, t: x.price * d.q[x.id] })),
    m: () => d.m, name: () => d.m ? null : d.name.trim() || null,
    validate: () => {
      if (!d.coach) return 'اختار الكابتن اللي رشّحه، أو «من غير كابتن»';
      if (d.coach !== '-' && !(R.user(d.coach) || {}).on) return 'الكابتن ده اتوقف. اختار غيره';
      if (L.some(x => { const now = R.svc(x.id); return d.q[x.id] && (!R.svcOk(now) || now.price !== x.price); })) return 'السعر اتغيّر دلوقتي. اقفل وافتح البيع من الأول';
      return '';
    },
    decorate: lines => { if (d.coach !== '-') lines.forEach(l => { if (l.k === 'svc') l.coach = d.coach; }); },
    onRecalc: () => {
      const b = co && co.sh.body; if (!b) return;
      const n = b.querySelector('[data-n]'), r = b.querySelector('[data-r]'), top = b.querySelector('[data-svc]').parentNode;
      top.onclick = e => { const x = e.target.closest('[data-svc]'), k = x && x.dataset.svc; if (!x) return; if (e.target.closest('[data-more]')) d.q[k] = Math.min(20, (d.q[k] || 0) + 1); else if (e.target.closest('[data-less]')) d.q[k] = Math.max(0, d.q[k] - 1); else return; co.recalc(); };
      b.querySelector('[data-coach]').onchange = e => { d.coach = e.target.value; };
      const no = b.querySelector('[data-nom]'); if (no) no.onclick = () => { d.m = null; co.recalc(); };
      if (n) {
        n.oninput = () => { d.name = n.value; const f = R.search(n.value, 5); r.hidden = !f.length; N.set(r, f.map(m => h`<div class="li click" data-id="${m.id}">${N.av(m, 's')}<div class="grow"><div class="t1">${m.name}</div><div class="t2">#${m.no} · ${R.status(m).ar}</div></div></div>`)); };
        r.onclick = e => { const x = e.target.closest('[data-id]'); if (x) { d.m = R.mem(x.dataset.id); d.name = ''; co.recalc(); } };
      }
    },
  });
  co.recalc();
};

/* ---------- the coach of a sale ---------- */
N.svcCoach = inv => {
  const cur = R.svcCoach(inv), why = R.coachWhy(inv, cur); if (why) return N.toast(why, 'warn');
  const sh = N.sheet({ title: 'Coach', ar: 'الكابتن اللي رشّح العميل · فاتورة #' + inv.no, icon: 'award' });
  sh.set(h`<div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" data-coach>${opts(cur || '-')}</select></div><div class="hint">النقطة بتتنقل للكابتن الجديد، والتغيير بيتسجل باسمك.</div>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = () => { const v = sh.body.querySelector('[data-coach]').value, err = R.setSvcCoach(inv, v === '-' ? null : v); if (err) return N.toast(err, 'bad'); sh.close(); N.toast('اتحفظ', 'ok'); N.refresh(true); };
};

/* ---------- a service: price, and the coach's cut ---------- */
const edit = id => {
  if (!canSet()) return; const x = id ? R.svc(id) : { ar: '', en: '', price: null, on: true };
  const sh = N.sheet({ title: id ? x.en || x.ar : 'New service', ar: id ? 'السعر ونصيب الكابتن' : 'خدمة جديدة', icon: 'steam' });
  sh.set(h`<form class="fgrid"><div class="field"><label>Name <small>الاسم</small></label><input class="inp" name="ar" value="${x.ar}" maxlength="30"></div><div class="field"><label>English <small>الاسم بالإنجليزي</small></label><input class="inp" name="en" dir="ltr" value="${x.en || ''}" maxlength="30"></div>
    <div class="field full"><label>Price <small>السعر ج.م</small></label><input class="inp num" name="price" inputmode="numeric" value="${x.price || ''}"></div>
    <div class="field"><label>Coach cut <small>نصيب الكابتن عن كل نقطة</small></label><input class="inp num" name="cv" inputmode="decimal" value="${x.cv ?? ''}"></div><div class="field"><label>Type <small>النوع</small></label><select class="inp" name="cp"><option value="1" ${x.cp === false ? '' : N.raw('selected')}>نسبة % من اللي اتدفع</option><option value="" ${x.cp === false ? N.raw('selected') : ''}>مبلغ ثابت ج.م</option></select></div>
    <label class="row full" style="gap:10px"><span class="grow">متاحة للبيع</span><span class="sw"><input type="checkbox" name="on" ${x.on ? N.raw('checked') : ''}><span></span></span></label></form>
    <div class="hint" style="margin-top:14px">كل واحدة تتباع بنقطة للكابتن اللي رشّح العميل، ونصيبه بيتضاف على مرتبه لوحده. السعر والنصيب الجداد بيبدأوا من البيعة الجاية.</div>`, h`<span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  const f = sh.body.querySelector('form'); let busy = false;
  const go = async () => {
    const num = k => { const t = N.latin(f[k].value).replace(/[,%\s]/g, ''); return t === '' ? null : +t; }, price = num('price'), cv = num('cv'), cp = !!f.cp.value, ar = f.ar.value.trim();
    if (!ar) return N.toast('اكتب الاسم', 'bad');
    if (price != null && !(price > 0)) return N.toast('راجع السعر', 'bad');
    if (cv != null && !(cv >= 0 && cv <= (cp ? 100 : price || 0))) return N.toast(cp ? 'النسبة من 0 لـ 100' : 'نصيب الكابتن أكبر من السعر', 'bad');
    if (busy) return; busy = true;
    try {
      const ap = await N.approve('plans', 'سعر ' + ar + ': ' + (price ? N.mt(price) : 'فاضي') + ' · ' + cutText({ cv, cp })); if (!ap) return;
      R.svcSet({ id, ar, en: f.en.value.trim(), price: price == null ? null : Math.round(price), cv, cp, on: f.on.checked }, ap.ok); sh.close(); N.toast('اتحفظ', 'ok'); N.render();
    } finally { busy = false; }
  };
  f.onsubmit = e => { e.preventDefault(); go(); }; sh.foot.querySelector('[data-go]').onclick = go;
};

/* ---------- the page ---------- */
let per = 'day';
N.views.spa = {
  title: 'Sauna & Jacuzzi', perm: 'sell',
  render(el) {
    const fin = R.can('finance'), pay = R.can('staff'), set = canSet(), b = N.branchId || 'b1'; if (!fin) per = 'day';
    const from = per === 'day' ? N.sod(N.now()) : N.parse(R.payMo() + '-01'), rows = R.svcRows(from, Infinity, b).sort((x, y) => y.i.at - x.i.at), sold = rows.filter(x => x.i.at >= from), svcs = R.svcs(set);
    const by = [...new Set(rows.map(x => x.u).filter(Boolean))].map(u => Object.assign({ u }, R.points(rows, u))).sort((x, y) => y.n - x.n || y.sales - x.sales);
    N.set(el, h`${N.ph('Sauna & Jacuzzi', 'الساونا والجاكوزي · كل بيعة بنقطة للكابتن اللي رشّح العميل', h`${set ? h`<button class="btn" data-new>${ic('plus', 's')} خدمة جديدة</button>` : ''}<button class="btn pri" data-sell="">${ic('steam', 's')} بيع جديد</button>`)}
      <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${svcs.map(x => h`<div class="card pad" style="${x.on ? '' : 'opacity:.55'}"><div class="row"><div class="grow"><div class="tiny mut" style="font-family:CG;font-weight:700">${x.en}</div><b style="font-size:18px">${x.ar}</b></div>${set ? h`<button class="btn ghost sm icon" data-ed="${x.id}" aria-label="عدّل ${x.ar}">${ic('edit', 's')}</button>` : ''}</div>
        ${x.price > 0 ? h`<div style="font:800 28px CG;margin:8px 0 2px">${N.fmt(x.price)} <small class="mut" style="font-size:13px">ج.م</small></div>` : h`<div class="mut" style="margin:12px 0 6px">السعر لسه ما اتكتبش</div>`}${pay ? h`<div class="small mut2">${cutText(x)}</div>` : ''}
        ${R.svcOk(x) ? h`<button class="btn block" data-sell="${x.id}" style="margin-top:12px">بيع</button>` : set ? h`<button class="btn block" data-ed="${x.id}" style="margin-top:12px">${x.price > 0 ? 'شغّلها' : 'اكتب السعر'}</button>` : ''}</div>`)}</div>
      ${fin ? h`<div class="seg" data-per style="margin-top:18px;max-width:300px"><span class="pill"></span><button type="button" data-v="day" class="${per === 'day' ? 'on' : ''}">النهارده</button><button type="button" data-v="mo" class="${per === 'mo' ? 'on' : ''}">الشهر ده</button></div>
      <div class="grid g3" style="margin-top:14px">${N.kpi({ l: 'Sold · اتباع', v: N.sum(rows, x => x.q), i: 0 })}${N.kpi({ l: 'Collected · اتحصّل', v: Math.round(N.sum(rows, x => x.paid)), u: 'ج.م', i: 1 })}${N.kpi({ l: 'Points · نقط الكباتن', v: N.sum(by, x => x.n), i: 2 })}</div>` : ''}
      <div class="card" style="margin-top:14px"><div class="card-h"><h3>Coach points <small>نقط الكباتن ${per === 'day' ? 'النهارده' : 'الشهر ده'}</small></h3></div>${by.length ? h`<div class="tbl-wrap"><table class="tbl cards" data-by><thead><tr><th>Coach</th><th class="n">نقط</th>${pay ? h`<th class="n">مبيعاته</th><th class="n">نصيبه</th>` : ''}</tr></thead><tbody>${by.map(x => h`<tr><td class="main"><div class="row">${N.av(R.user(x.u), 's')}<b>${R.uname(x.u)}</b></div></td><td class="n b" data-l="نقط">${N.fmt(x.n)}</td>${pay ? h`<td class="n" data-l="مبيعاته">${N.fmt(x.sales)}</td><td class="n b" data-l="نصيبه">${x.unset ? h`<span class="mut small">النصيب مش مكتوب</span>` : N.fmt(x.cut)}</td>` : ''}</tr>`)}</tbody></table></div>` : h`<div class="card-b mut small">مفيش نقط لسه</div>`}</div>
      <div class="card" id="spa-l" style="margin-top:14px"><div class="card-h"><h3>Sales <small>مبيعات ${per === 'day' ? 'النهارده' : 'الشهر ده'}</small></h3><span class="sp"></span><span class="tag">${sold.length}</span></div>${sold.length ? h`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>#</th><th>Time</th><th>Client · العميل</th><th>Service · الخدمة</th><th>Coach · الكابتن</th><th class="n">Total</th><th></th></tr></thead><tbody>${sold.map(x => { const m = x.i.m && R.mem(x.i.m), t = x.u ? R.uname(x.u) : 'من غير كابتن'; return h`<tr><td class="main ${x.i.st === 'void' ? 'void' : ''}"><b>#${x.i.no}</b> ${x.i.st === 'void' ? N.pill('bad', 'ملغية') : x.back ? N.pill('warn', 'استرجاع') : ''}</td><td data-l="الوقت">${N.fdt(x.i.at)}</td><td data-l="العميل">${m ? h`<a href="#/member/${m.id}" class="b">${m.name}</a>` : h`<span class="mut">${x.i.name || 'زائر'}</span>`}</td><td data-l="الخدمة">${x.l.d}${x.l.q > 1 ? ' × ' + x.l.q : ''}</td><td data-l="الكابتن">${R.canCoach(x.i) ? h`<button class="btn sm" data-co="${x.i.id}" aria-label="غيّر الكابتن: ${t}">${t} ${ic('edit', 's')}</button>` : t}</td><td class="n" data-l="الإجمالي">${N.fmt(x.i.sub ? x.i.tot * x.l.t / x.i.sub : 0)}</td><td><button class="btn ghost sm icon" data-inv="${x.i.id}" aria-label="خيارات">${ic('more', 's')}</button></td></tr>`; })}</tbody></table></div>` : N.empty('steam', per === 'day' ? 'مفيش مبيعات النهارده' : 'مفيش مبيعات الشهر ده')}</div>`);
    N.count(el); const sg = el.querySelector('[data-per]'); if (sg) N.seg(sg, v => { per = v; N.render(); });
    el.onclick = e => {
      const t = e.target, s = t.closest('[data-sell]'); if (s) return N.svcSale(s.dataset.sell || null);
      const ed = t.closest('[data-ed]'); if (ed) return edit(ed.dataset.ed); if (t.closest('[data-new]')) return edit(null);
      const c = t.closest('[data-co]'); if (c) return N.svcCoach(R.ix().inv.get(c.dataset.co));
      const iv = t.closest('[data-inv]'); if (iv) return N.invMenu(iv, R.ix().inv.get(iv.dataset.inv));
    };
  },
};
})();
