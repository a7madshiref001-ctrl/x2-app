/* X2 shared flows: join, renew, pay, freeze, transfer, refund, day pass, sell, locker, guest */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;

/* ---------- shift guard ---------- */
N.needShift = async () => {
  if (!S().settings.rules.shiftNeeded || R.myShift()) return true;
  const v = await N.ask({ title: 'Open your shift', text: 'عشان تستلم كاش لازم وردية مفتوحة باسمك. اكتب العهدة اللي في الدرج دلوقتي.', label: 'العهدة (ج.م)', type: 'number', value: N.branchId === 'b1' ? 500 : 300, ok: 'افتح الوردية' });
  if (v == null) return false;
  R.openShift(+v || 0); N.toast('الوردية اتفتحت بعهدة ' + N.mt(v), 'ok');
  return true;
};

/* ---------- payment panel: one method, or as many as it takes ---------- */
N.payPanel = (host, total) => {
  const M = R.METHODS;
  const st = { rows: [{ mt: 'cash', a: 0, t: false }], recv: '', dd: N.addD(N.today(), 7) };
  /* what each row really pays: typed amounts first (never past the total), the first untouched row takes what is left */
  const amounts = () => {
    let left = total();
    const out = st.rows.map(r => { if (!r.t) return 0; const a = Math.min(+r.a || 0, left); left -= a; return a; });
    const auto = st.rows.findIndex(r => !r.t); if (auto >= 0) out[auto] = left;
    return out;
  };
  const opts = sel => Object.entries(M).map(([k, v]) => h`<option value="${k}" ${sel === k ? N.raw('selected') : ''}>${v[1]}</option>`);
  const paint = () => {
    const am = amounts(), tot = total();
    host.querySelectorAll('[data-a]').forEach(i => { const n = +i.dataset.a; if (document.activeElement !== i || String(am[n]) !== String(+i.value || 0)) i.value = am[n] || ''; });
    const due = Math.max(0, tot - N.sum(am)), box = host.querySelector('[data-due]');
    box.hidden = !due; box.querySelector('b').textContent = N.fmt(due);
    const chg = host.querySelector('[data-chg]');
    if (chg) { const c = +st.recv - am[st.rows.findIndex(r => r.mt === 'cash')]; chg.textContent = st.recv ? (c >= 0 ? 'رجّع للعميل ' + N.mt(c) : 'ناقص ' + N.mt(-c)) : ''; }
  };
  const draw = () => {
    const one = st.rows.length === 1, cash = st.rows.filter(r => r.mt === 'cash').length === 1;
    N.set(host, h`<div class="lbl" style="margin-bottom:8px">Payment <small>طريقة الدفع</small></div>
      ${one ? h`<div class="paym">${Object.entries(M).map(([k, v]) => h`<button type="button" class="pm ${st.rows[0].mt === k ? 'on' : ''}" data-mt="${k}">${ic(v[2])}<span>${v[1]}</span></button>`)}</div>
        <div class="field" style="margin-top:12px"><label>المدفوع دلوقتي <small>ج.م</small></label><input class="inp num" data-a="0" inputmode="numeric" placeholder="0" data-live="1"></div>`
      : st.rows.map((r, i) => h`<div class="payrow"><select class="inp" data-sel="${i}">${opts(r.mt)}</select><input class="inp num" data-a="${i}" inputmode="numeric" placeholder="0" data-live="1"><button type="button" class="btn ghost icon" data-del="${i}" aria-label="شيل طريقة الدفع دي">${ic('x', 's')}</button></div>`)}
      <button type="button" class="btn payadd" data-add ${st.rows.length >= Object.keys(M).length ? N.raw('disabled') : ''}>+ إضافة طريقة دفع</button>
      ${cash ? h`<div class="field" style="margin-top:12px"><label>استلمت كاش كام؟ <small>عشان الباقي</small></label><input class="inp num" data-recv inputmode="numeric" value="${st.recv}" placeholder="اختياري" data-live="1"><div class="hint" data-chg></div></div>` : ''}
      <div class="banner warn" data-due style="margin:12px 0 0">${ic('alert')}<span>الباقي <b class="num"></b> هيتسجّل متأخرات على العضو</span><input class="inp" type="date" data-dd value="${st.dd}" style="max-width:170px;min-height:36px;margin-inline-start:auto"></div>`);
    paint();
  };
  host.onclick = e => {
    const mt = e.target.closest('[data-mt]'); if (mt) { st.rows[0].mt = mt.dataset.mt; return draw(); }
    const del = e.target.closest('[data-del]'); if (del) { st.rows.splice(+del.dataset.del, 1); if (st.rows.length === 1) st.rows[0].t = false; return draw(); }
    if (e.target.closest('[data-add]')) {
      const used = st.rows.map(r => r.mt); st.rows.push({ mt: ['cash', 'insta', 'vf', 'card', 'bank'].find(k => !used.includes(k)) || 'cash', a: 0, t: false }); draw();
      const i = host.querySelector('[data-a="' + (st.rows.length - 1) + '"]'); i.focus(); i.select();
    }
  };
  host.oninput = e => {
    const i = e.target;
    if (i.dataset.a != null) {
      const n = +i.dataset.a, typed = +i.value.replace(/\D/g, '') || 0;
      const others = st.rows.reduce((x, r, k) => x + (k !== n && r.t ? +r.a || 0 : 0), 0);
      st.rows[n].a = Math.min(typed, Math.max(0, total() - others)); st.rows[n].t = true;
      i.value = i.value === '' ? '' : st.rows[n].a; paint();
    } else if (i.hasAttribute('data-recv')) { st.recv = i.value.replace(/\D/g, ''); paint(); }
  };
  host.onchange = e => {
    const x = e.target;
    if (x.dataset.sel != null) { st.rows[+x.dataset.sel].mt = x.value; draw(); } else if (x.hasAttribute('data-dd')) st.dd = x.value;
  };
  draw();
  return {
    redraw: draw,
    get() {
      const am = amounts(), pays = st.rows.map((r, i) => ({ mt: r.mt, a: am[i] })).filter(p => p.a > 0), paid = N.sum(pays, p => p.a);
      return { pays, paid, due: Math.max(0, total() - paid), dd: st.dd, cash: pays.some(p => p.mt === 'cash') };
    },
  };
};

/* ---------- discount / promo panel ---------- */
const DISC_QUICK = [5, 10, 15, 20, 30, 50];
N.discPanel = (host, onChange) => {
  const st = { promo: '', disc: '', pct: false, waive: false, prErr: '', custom: false, code: false };
  const draw = (q) => {
    const max = R.discMax(), was = host.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement.dataset.f : null;
    const on = v => !st.custom && st.pct && +st.disc === v;
    N.set(host, h`<div class="lbl" style="margin-bottom:8px">Discount <small>خصم${max < 50 ? ' · من غير موافقة لحد ' + max + '%' : ''}</small></div>
      <div class="chips disc-chips">
        <button type="button" class="chip ${!st.custom && !+st.disc ? 'on' : ''}" data-d="0">بدون</button>
        ${DISC_QUICK.map(v => h`<button type="button" class="chip ${on(v) ? 'on' : ''}" data-d="${v}">${v}%${v > max ? ic('shield', 's') : ''}</button>`)}
        <button type="button" class="chip ${st.custom ? 'on' : ''}" data-custom>رقم تاني</button>
      </div>
      ${st.custom ? h`<div class="row" style="gap:6px;margin-top:10px"><input class="inp num" data-f="disc" inputmode="numeric" value="${st.disc}" placeholder="0" data-live="1"><div class="seg" data-pct><span class="pill"></span><button type="button" data-v="egp" class="${st.pct ? '' : 'on'}">ج.م</button><button type="button" data-v="pct" class="${st.pct ? 'on' : ''}">%</button></div></div>` : ''}
      ${q && q.disc ? h`<div class="hint">خصم ${N.mt(q.disc)} (${q.discPct}%)${q.discPct > max ? ' · محتاج موافقة' : ''}</div>` : ''}
      ${st.code || st.promo || st.prErr ? h`<div class="row" style="gap:6px;margin-top:10px"><input class="inp" data-f="promo" value="${st.promo}" placeholder="كود الخصم" style="text-transform:uppercase" data-live="1"><button type="button" class="btn" data-apply>طبّق</button></div><div class="hint ${st.prErr ? 'bad' : ''}">${st.prErr || (q && q.promo && !q.promo.err ? 'اتطبق: ' + q.promo.ar + ' · -' + N.mt(q.prAmt) : '')}</div>` : h`<button type="button" class="btn ghost sm" data-code style="margin-top:8px">عندك كود خصم؟</button>`}`);
    const di = host.querySelector('[data-f="disc"]'); if (di) di.oninput = () => { st.disc = di.value.replace(/[^\d.]/g, ''); clearTimeout(st.t); st.t = setTimeout(onChange, 400); };
    const pi = host.querySelector('[data-f="promo"]'); if (pi) pi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } };
    const sg = host.querySelector('[data-pct]'); if (sg) N.seg(sg, v => { st.pct = v === 'pct'; onChange(); });
    if (was) { const i = host.querySelector('[data-f="' + was + '"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  };
  const apply = () => { st.promo = host.querySelector('[data-f="promo"]').value.trim().toUpperCase(); onChange(); };
  host.onclick = e => {
    const d = e.target.closest('[data-d]');
    if (d) { clearTimeout(st.t); st.custom = false; st.pct = true; st.disc = +d.dataset.d ? d.dataset.d : ''; return onChange(); }
    if (e.target.closest('[data-custom]')) { if (!st.custom) { st.custom = true; st.pct = false; st.disc = ''; onChange(); } return host.querySelector('[data-f="disc"]').focus(); }
    if (e.target.closest('[data-code]')) { st.code = true; onChange(); return host.querySelector('[data-f="promo"]').focus(); }
    if (e.target.closest('[data-apply]')) apply();
  };
  return { st, draw };
};

/* ---------- checkout (shared by every sale) ---------- */
N.checkout = (o) => {
  /* o: { m, name, title, ar, plan, lines(), regFee, top (html fn), validate(), after(res, sh) } */
  const sh = o.sheet || N.sheet({ title: o.title || 'Checkout', ar: o.ar || 'الدفع', wide: o.wide, icon: o.icon || 'wallet' });
  const box = N.el('<div class="col" style="gap:18px"></div>');
  const topH = N.el('<div></div>'), sumH = N.el('<div></div>'), discH = N.el('<div></div>'), payH = N.el('<div></div>');
  box.append(topH, sumH, discH, payH);
  sh.body.innerHTML = ''; sh.body.appendChild(box);
  let q = null;
  const disc = N.discPanel(discH, () => recalc());
  const quote = () => {
    const lines = o.lines ? o.lines() : [];
    const qq = R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), promo: disc.st.promo, disc: disc.st.disc, discPct: disc.st.pct, regFee: !disc.st.waive, extra: lines });
    return qq;
  };
  const drawSum = () => {
    N.set(sumH, h`<div class="sum">${q.lines.map((l, i) => h`<div class="r"><span>${l.d}${l.q > 1 ? ' × ' + l.q : ''}${l.k === 'fee' ? h` <button type="button" class="btn ghost sm" data-waive style="min-height:24px;padding:0 8px">${disc.st.waive ? 'رجّعها' : 'إعفاء'}</button>` : ''}</span><span class="v">${N.fmt(l.t)}</span></div>`)}
      ${disc.st.waive && R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), extra: o.lines ? o.lines() : [] }).lines.some(l => l.k === 'fee') ? h`<div class="r mut"><span>رسوم التسجيل (معفي)</span><span class="v">0</span></div>` : ''}
      ${q.prAmt ? h`<div class="r" style="color:var(--ok)"><span>كود ${q.promo.code}</span><span class="v">-${N.fmt(q.prAmt)}</span></div>` : ''}
      ${q.disc ? h`<div class="r" style="color:var(--ok)"><span>خصم</span><span class="v">-${N.fmt(q.disc)}</span></div>` : ''}
      <div class="r tot"><span>الإجمالي</span><span class="v">${N.fmt(q.tot)} ج.م</span></div></div>`);
    const w = sumH.querySelector('[data-waive]'); if (w) w.onclick = () => { disc.st.waive = !disc.st.waive; recalc(); };
  };
  const pay = N.payPanel(payH, () => q ? q.tot : 0);
  const recalc = () => {
    q = quote();
    disc.st.prErr = q.promo && q.promo.err ? q.promo.err : '';
    if (o.top) N.set(topH, o.top());
    drawSum(); disc.draw(q); pay.redraw();
    N.set(sh.foot, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-pay ${q.lines.length ? '' : N.raw('disabled')}>${ic('check')}<span>${q.tot ? 'ادفع ' + N.mt(q.tot) : 'أكّد'}</span></button>`);
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-pay]').onclick = go;
    o.onRecalc && o.onRecalc(q);
  };
  const go = async () => {
    if (o.validate) { const err = o.validate(); if (err) { N.toast(err, 'bad'); return; } }
    const p = pay.get();
    if (p.cash && !(await N.needShift())) return;
    let ok = null;
    const full = R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), extra: o.lines ? o.lines() : [] });
    const waived = full.sub - q.sub; const pct = full.sub ? Math.round((q.disc + waived) / full.sub * 100) : 0;
    if ((q.disc || waived) && pct > R.discMax()) {
      const ap = await N.approve('discount', 'خصم ' + pct + '% (' + N.mt(q.disc + waived) + ') على ' + (o.m && o.m() ? o.m().name : o.who ? o.who() : 'العميل'), { force: true, filter: u => R.discMax(u) >= pct });
      if (!ap) return; ok = ap.ok;
    }
    if (p.due > 0) {
      if (!o.m || !o.m()) { N.toast('البيع بالآجل لازم يبقى على عضو', 'bad'); return; }
      const ap = await N.approve('debt_allow', 'يدفع ' + N.mt(p.paid) + ' والباقي ' + N.mt(p.due) + ' لحد ' + N.fd(p.dd));
      if (!ap) return; ok = ok || ap.ok;
    }
    const btn = sh.foot.querySelector('[data-pay]'); btn.disabled = true;
    let m = o.m && o.m();
    if (o.beforeSell) { m = await o.beforeSell(m); if (!m && o.needMember) { btn.disabled = false; return; } }
    const lines = q.lines.map(l => Object.assign({}, l));
    if (o.decorate) o.decorate(lines);
    const res = R.sell({ m, name: o.name ? o.name() : null, lines, disc: q.disc + (disc.st.waive ? 0 : 0), prAmt: q.prAmt, promo: q.promo && !q.promo.err ? q.promo.code : null, tot: q.tot, pays: p.pays, dd: p.due ? p.dd : null, ok, sh: (R.myShift() || {}).id });
    if (o.after) await o.after(res, sh);
    N.saleDone(sh, res, Object.assign({ m }, o.done || {}));
  };
  recalc();
  return { sh, recalc };
};

/* success state after a sale */
N.saleDone = (sh, res, o = {}) => {
  const inv = res.inv, m = o.m || (inv.m && R.mem(inv.m));
  const due = R.due(inv);
  sh.set(h`<div class="col" style="align-items:center;text-align:center;gap:14px;padding:18px 0">
    <span class="av xl" style="background:var(--ok)"><svg class="ic xl check-draw" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>
    <div><div style="font:800 26px CG">Paid</div><div class="mut">فاتورة #${inv.no} · ${N.mt(inv.tot - due)}${due ? ' · متبقي ' + N.mt(due) : ''}</div></div>
    ${m ? h`<div class="row" style="justify-content:center">${N.av(m)}<b>${m.name}</b><span class="mut">#${m.no}</span></div>` : ''}
    ${res.subs.length ? h`<div class="mut2 small">${res.subs.map(s => (R.plan(s.p) || {}).ar + ' من ' + N.fd(s.s) + ' لـ ' + N.fd(s.e)).join(' · ')}</div>` : ''}
  </div>`, h`<button class="btn" data-print>${ic('print', 's')} الإيصال</button>${m ? h`<button class="btn" data-wa>${ic('wa', 's')} واتساب</button>` : ''}${o.card ? h`<button class="btn" data-card>${ic('idcard', 's')} الكارت</button>` : ''}<span class="sp"></span>${o.checkin && m ? h`<button class="btn ok lg" data-in>${ic('in')} سجّل دخوله</button>` : h`<button class="btn pri lg" data-done>تمام</button>`}`);
  N.toast('اتدفع ' + N.mt(inv.tot - due) + ' · فاتورة #' + inv.no, 'ok');
  sh.foot.querySelector('[data-print]').onclick = async () => N.print(await N.receipt(R.ix().inv.get(inv.id) || inv));
  const wa = sh.foot.querySelector('[data-wa]'); if (wa) wa.onclick = () => { const t = S().tpls.find(x => x.k === 'receipt'); window.open(N.wa(m.ph, R.fill(t.t, m, { inv: '#' + inv.no, total: N.mt(inv.tot) })), '_blank', 'noopener'); R.markSent(m, 'receipt'); };
  const cd = sh.foot.querySelector('[data-card]'); if (cd) cd.onclick = async () => N.print(await N.memberCardHtml(R.mem(m.id)));
  const ib = sh.foot.querySelector('[data-in]'); if (ib) ib.onclick = () => { sh.close(); N.go('#/desk'); setTimeout(() => N.deskOpen && N.deskOpen(R.mem(m.id), { auto: 'force' }), 300); };
  const d = sh.foot.querySelector('[data-done]'); if (d) d.onclick = () => sh.close();
  o.onDone && o.onDone();
  N.refresh(true);
};

/* ---------- plan picker ---------- */
N.planCards = (sel, filter = () => true, m) => {
  const ps = S().plans.filter(p => p.on && filter(p));
  return h`<div class="planpick">${ps.map(p => h`<button type="button" class="pp ${sel === p.id ? 'on' : ''}" data-plan="${p.id}">${p.pop ? h`<span class="pop-t">POPULAR</span>` : ''}<span class="stripe" style="background:${p.color}"></span><span class="pp-en">${p.en}</span><span class="pn">${p.ar}</span><span class="tiny mut">${p.desc || ''}</span><span class="pr">${N.fmt(p.price)} <small>ج.م</small></span></button>`)}</div>`;
};

/* ---------- JOIN: new member in 4 steps ---------- */
N.join = (pre = {}) => {
  if (!R.can('member_create')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const d = Object.assign({ name: '', ph: '', g: 'm', dob: '', nid: '', src: 'walkin', em: { n: '', p: '' }, med: '', goal: 'لياقة', photo: null, plan: 'm1', start: N.today(), coach: '', ref: null, sig: null, later: false, tags: [] }, pre);
  let step = 1, dupes = [];
  const sh = N.sheet({ title: 'New member', ar: 'عضو جديد في 4 خطوات', wide: true, icon: 'userplus' });
  const steps = () => h`<div class="steps">${[1, 2, 3, 4].map(i => h`<span class="st ${i < step ? 'done' : i === step ? 'on' : ''}"></span>`)}</div><div class="row small mut" style="margin:-10px 0 16px;justify-content:space-between"><span>${['البيانات', 'الباقة', 'الإقرار', 'الدفع'][step - 1]}</span><span>${step}/4</span></div>`;
  const s1 = () => {
    sh.set(h`${steps()}<form data-f autocomplete="off"><div class="row top w" style="gap:18px"><button type="button" class="photo-cap" data-photo>${d.photo ? h`<img src="${d.photo}" alt="">` : h`<span class="col" style="align-items:center;gap:4px;color:var(--ink3)">${ic('camera', 'l')}<span class="small b">صوّره</span></span>`}</button>
      <div class="grow fgrid" style="min-width:260px">
        <div class="field full"><label>Full name <small>الاسم</small></label><input class="inp" name="name" value="${d.name}" placeholder="مثلاً: محمد أحمد" autocomplete="off"></div>
        <div class="field"><label>Mobile <small>الموبايل</small></label><input class="inp num" name="ph" value="${d.ph}" inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="off"></div>
        <div class="field"><label>Gender <small>النوع</small></label><div class="seg" data-g><span class="pill"></span><button type="button" data-v="m" class="${d.g === 'm' ? 'on' : ''}">راجل</button><button type="button" data-v="f" class="${d.g === 'f' ? 'on' : ''}">ست</button></div></div>
      </div></div>
      <div data-dupe></div>
      <div class="fgrid" style="margin-top:14px">
        <div class="field"><label>National ID <small>الرقم القومي (اختياري)</small></label><input class="inp num" name="nid" value="${d.nid}" inputmode="numeric" maxlength="14" placeholder="14 رقم"><div class="hint" data-nidh>لو اتكتب، تاريخ الميلاد والنوع بيتملوا لوحدهم</div></div>
        <div class="field"><label>Birth date <small>تاريخ الميلاد</small></label><input class="inp" type="date" name="dob" value="${d.dob}" max="${N.today()}"></div>
        <div class="field"><label>Heard about us <small>عرفنا منين</small></label><select class="inp" name="src">${Object.entries(N.SRC).map(([k, v]) => h`<option value="${k}" ${d.src === k ? N.raw('selected') : ''}>${v}</option>`)}</select></div>
        <div class="field"><label>Goal <small>الهدف</small></label><select class="inp" name="goal">${['تخسيس', 'تضخيم', 'لياقة', 'قوة', 'علاج طبيعي'].map(g => h`<option ${d.goal === g ? N.raw('selected') : ''}>${g}</option>`)}</select></div>
        <div class="field"><label>Emergency contact <small>رقم طوارئ</small></label><input class="inp" name="emn" value="${d.em.n}" placeholder="الاسم وصلة القرابة"></div>
        <div class="field"><label>&nbsp;</label><input class="inp num" name="emp" value="${d.em.p}" inputmode="tel" placeholder="01xxxxxxxxx"></div>
        <div class="field full"><label>Medical note <small>إصابات أو أمراض (بتظهر للكابتن والمدير بس)</small></label><input class="inp" name="med" value="${d.med}" placeholder="مثلاً: ديسك، ضغط، ربو"></div>
        <label class="row small b full" style="gap:8px;cursor:pointer"><span class="sw"><input type="checkbox" name="stu" ${d.tags.includes('student') ? N.raw('checked') : ''}><span></span></span>طالب (معاه كارنيه)</label>
      </div></form>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-next>الباقة ${ic('arrow', 's')}</button>`);
    const f = sh.body.querySelector('form');
    f.onsubmit = e => e.preventDefault();
    N.seg(f.querySelector('[data-g]'), v => d.g = v);
    f.querySelector('[data-photo]').onclick = async () => { const p = await N.capture(); if (p) { d.photo = p; s1(); } };
    const dupeH = f.querySelector('[data-dupe]');
    const checkDupe = () => {
      dupes = R.dupes(f.ph.value, f.nid.value.replace(/\D/g, ''));
      N.set(dupeH, dupes.length ? h`<div class="banner warn" style="margin:14px 0 0">${ic('alert')}<span>فيه عضو مسجّل بنفس ${N.normPhone(f.ph.value) === dupes[0].ph ? 'الموبايل' : 'الرقم القومي'}: <b>${dupes[0].name}</b> #${dupes[0].no}</span><button class="btn sm" data-open="${dupes[0].id}">افتحه بدل كده</button></div>` : '');
      const ob = dupeH.querySelector('[data-open]'); if (ob) ob.onclick = () => { sh.close(); N.go('#/member/' + ob.dataset.open); };
    };
    f.ph.oninput = checkDupe;
    f.nid.oninput = () => { const v = f.nid.value.replace(/\D/g, ''); const r = N.nid(v); const hh = f.querySelector('[data-nidh]'); if (v.length === 14) { if (r.ok) { f.dob.value = r.dob; d.g = r.g; N.$$('[data-g] button', f).forEach(b => b.classList.toggle('on', b.dataset.v === r.g)); N.seg(f.querySelector('[data-g]'), v2 => d.g = v2); hh.textContent = 'اتملى: ' + N.fd(r.dob, true) + ' · ' + (r.g === 'm' ? 'راجل' : 'ست'); hh.className = 'hint'; } else { hh.textContent = r.why; hh.className = 'hint bad'; } } checkDupe(); };
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-next]').onclick = () => {
      const name = f.name.value.trim(), ph = N.normPhone(f.ph.value);
      let bad = false;
      if (name.split(/\s+/).length < 2) { f.name.classList.add('err'); bad = true; }
      if (!N.okPhone(ph)) { f.ph.classList.add('err'); bad = true; }
      const nid = f.nid.value.replace(/\D/g, '');
      if (nid && !N.nid(nid).ok) { f.nid.classList.add('err'); bad = true; }
      if (bad) { N.toast('راجع الخانات اللي باللون الأحمر', 'bad'); return; }
      if (dupes.length) { N.toast('فيه عضو بنفس البيانات. افتحه أو غيّر الرقم', 'bad'); return; }
      Object.assign(d, { name, ph, nid, dob: f.dob.value, src: f.src.value, goal: f.goal.value, med: f.med.value.trim(), em: { n: f.emn.value.trim(), p: N.normPhone(f.emp.value) } });
      d.tags = f.stu.checked ? ['student'] : [];
      step = 2; s2();
    };
  };
  const s2 = () => {
    const p = R.plan(d.plan);
    const coaches = S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === N.branchId));
    sh.set(h`${steps()}<div class="lbl" style="margin-bottom:10px">Plan <small>اختار الباقة</small></div>
      ${N.planCards(d.plan, p2 => p2.k !== 'pass' && (!p2.tag || d.tags.includes(p2.tag)))}
      <div class="fgrid" style="margin-top:16px">
        <div class="field"><label>Starts <small>يبدأ من</small></label><input class="inp" type="date" name="start" value="${d.start}" min="${N.today()}"><div class="hint">بيخلص ${N.fd(N.addD(d.start, p.days - 1), true)}</div></div>
        ${p.k === 'pt' ? h`<div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" name="coach">${coaches.map(c => h`<option value="${c.id}" ${d.coach === c.id ? N.raw('selected') : ''}>${R.uname(c.id)} · ${c.sp}</option>`)}</select></div>` : h`<div class="field"><label>Referred by <small>جه عن طريق عضو؟</small></label><input class="inp" name="refq" placeholder="اسم أو رقم العضو" value="${d.ref ? R.mem(d.ref).name : ''}" autocomplete="off"><div class="hint" data-refh>${d.ref ? 'هيتسجّل لـ ' + R.mem(d.ref).name : 'اختياري'}</div></div>`}
      </div>
      <div class="banner ac" style="margin-top:14px">${ic('info')}<span>${p.ar}: ${p.n ? N.sess(p.n) + ' في ' : ''}${N.days(p.days)}${p.fz ? ' · تجميد لحد ' + N.days(p.fz) : ''}${p.cls ? ' · شامل الكلاسات' : ''}${p.win ? ' · من ' + N.fmin(p.win[0]) + ' لـ ' + N.fmin(p.win[1]) : ''}${p.br === 'all' ? ' · الفرعين' : ''}</span></div>`,
      h`<button class="btn ghost" data-back>${ic('arrow', 's flip')} رجوع</button><span class="sp"></span><button class="btn pri lg" data-next>الإقرار ${ic('arrow', 's')}</button>`);
    sh.body.onclick = e => { const b = e.target.closest('[data-plan]'); if (b) { d.plan = b.dataset.plan; if (R.plan(d.plan).k === 'pt' && !d.coach) d.coach = coaches[0] && coaches[0].id; s2(); } };
    sh.body.querySelector('[name=start]').onchange = e => { d.start = e.target.value || N.today(); s2(); };
    const c = sh.body.querySelector('[name=coach]'); if (c) c.onchange = () => d.coach = c.value;
    const rq = sh.body.querySelector('[name=refq]');
    if (rq) rq.onchange = () => { const r = R.search(rq.value, 1)[0]; d.ref = r ? r.id : null; sh.body.querySelector('[data-refh]').textContent = r ? 'هيتسجّل لـ ' + r.name + ' #' + r.no : 'مش لاقي العضو ده'; };
    sh.foot.querySelector('[data-back]').onclick = () => { step = 1; s1(); };
    sh.foot.querySelector('[data-next]').onclick = () => { if (R.plan(d.plan).k === 'pt') d.coach = sh.body.querySelector('[name=coach]').value; step = 3; s3(); };
  };
  let pad;
  const s3 = () => {
    sh.set(h`${steps()}<div class="card pad" style="max-height:220px;overflow:auto;font-size:13.5px;line-height:1.8"><b>إقرار السلامة واللوائح</b><br>
      أقر إني لائق صحياً لممارسة الرياضة، وإن البيانات الطبية اللي كتبتها صحيحة.<br>هلتزم بتعليمات الكابتن وأمان الأجهزة، والجيم مش مسؤول عن أي إصابة بسبب مخالفة التعليمات.<br>
      الاشتراك شخصي ومينفعش يتنقل غير بطلب ورسوم. التجميد بيتطلب من الاستقبال أو الأبلكيشن.<br>الكاميرات شغالة في الصالة للأمان. الأغراض الشخصية مسؤوليتي في اللوكر.</div>
      <div class="lbl" style="margin:14px 0 8px">Signature <small>الإمضاء</small></div><canvas class="sig"></canvas>
      <div class="row" style="margin-top:8px"><button type="button" class="btn ghost sm" data-clr>امسح</button><span class="sp"></span><label class="row small b" style="gap:8px;cursor:pointer"><span class="sw"><input type="checkbox" data-later ${d.later ? N.raw('checked') : ''}><span></span></span>هيمضي بعدين</label></div>`,
      h`<button class="btn ghost" data-back>${ic('arrow', 's flip')} رجوع</button><span class="sp"></span><button class="btn pri lg" data-next>الدفع ${ic('arrow', 's')}</button>`);
    pad = N.sigPad(sh.body.querySelector('.sig'));
    sh.body.querySelector('[data-clr]').onclick = () => pad.clear();
    sh.foot.querySelector('[data-back]').onclick = () => { step = 2; s2(); };
    sh.foot.querySelector('[data-next]').onclick = () => {
      d.later = sh.body.querySelector('[data-later]').checked;
      if (pad.empty && !d.later) { N.toast('محتاج إمضاء أو علّم «هيمضي بعدين»', 'bad'); return; }
      d.sig = pad.get(); step = 4; s4();
    };
  };
  const s4 = () => {
    const pl = R.plan(d.plan);
    let created = null;
    N.checkout({
      sheet: sh, title: 'New member', wide: true,
      top: () => h`${steps()}<div class="row">${d.photo ? h`<span class="av l"><img src="${d.photo}" alt=""></span>` : N.av({ name: d.name }, 'l')}<div><div class="b" style="font-size:18px">${d.name}</div><div class="mut small">${N.fph(d.ph)} · ${pl.ar} من ${N.fd(d.start)}</div></div><span class="sp"></span><button class="btn ghost sm" data-back>${ic('edit', 's')} تعديل</button></div>`,
      plan: () => d.plan, m: () => null, who: () => d.name + ' (عضو جديد)',
      decorate: lines => lines.forEach(l => { if (l.k === 'sub') { l.start = d.start; if (pl.k === 'pt') { l.coach = d.coach; l.k = 'pt'; } if (pl.k === 'cls') l.k = 'cls'; } }),
      beforeSell: () => {
        created = R.addMember({ name: d.name, ph: d.ph, g: d.g, dob: d.dob || null, nid: d.nid || null, src: d.src, goal: d.goal, med: d.med || null, em: d.em.n || d.em.p ? d.em : null, photo: d.photo, ref: d.ref, tags: d.tags, waiver: d.later ? null : { at: N.now(), sig: d.sig, by: N.me.id } });
        return created;
      },
      needMember: true,
      done: { card: true, checkin: d.start === N.today() && pl.k !== 'pt' && pl.k !== 'cls' },
      onRecalc: () => { const b = sh.body.querySelector('[data-back]'); if (b) b.onclick = () => { step = 1; s1(); }; },
    });
  };
  s1();
};

/* ---------- RENEW / upgrade ---------- */
N.renew = (m, planId) => {
  if (!R.can('sell')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const st = R.status(m); const cur = st.sub;
  const last = R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.k !== 'pass').pop();
  let plan = planId || (last ? last.p : 'm1');
  const active = cur && cur.st === 'ok' && cur.e >= N.today() && cur.s <= N.today() && !['used'].includes(st.k);
  let mode = active ? 'after' : 'today';
  const startOf = () => mode === 'after' && active ? N.addD(cur.e, 1) : N.today();
  const credit = () => mode === 'now' && active ? R.upgradeCredit(cur) : 0;
  let co = null;
  co = N.checkout({
    title: 'Renew', ar: 'تجديد أو ترقية · ' + m.name, wide: true, icon: 'renew',
    top: () => { const p = R.plan(plan); return h`<div class="row">${N.av(m, 'm')}<div class="grow"><div class="b">${m.name} <span class="mut">#${m.no}</span></div><div class="small mut">${cur ? (R.plan(cur.p) || {}).ar + ' · ' + st.ar + (cur.e ? ' · لحد ' + N.fd(cur.e) : '') : 'مفيش اشتراك قبل كده'}</div></div>${N.stp(st)}</div>
      <div class="lbl" style="margin:16px 0 10px">Plan <small>الباقة</small></div>${N.planCards(plan, p2 => !p2.tag || (m.tags || []).includes(p2.tag) || p2.id === plan)}
      ${active ? h`<div class="lbl" style="margin:16px 0 8px">Start <small>يبدأ إمتى</small></div><div class="seg" data-mode><span class="pill"></span><button type="button" data-v="after" class="${mode === 'after' ? 'on' : ''}">بعد ما الحالي يخلص (${N.fd(N.addD(cur.e, 1))})</button><button type="button" data-v="now" class="${mode === 'now' ? 'on' : ''}">النهارده (ترقية)</button></div>
        ${mode === 'now' ? h`<div class="banner ac" style="margin:10px 0 0">${ic('info')}<span>الباقي من اشتراكه الحالي بيتحسب رصيد ${N.mt(credit())} ويتقفل النهارده</span></div>` : ''}` : ''}
      ${p.k === 'pt' ? h`<div class="field" style="margin-top:14px"><label>Coach <small>الكابتن</small></label><select class="inp" data-coach>${S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === N.branchId)).map(c => h`<option value="${c.id}">${R.uname(c.id)} · ${c.sp}</option>`)}</select></div>` : ''}`; },
    plan: () => plan, m: () => m,
    lines: () => credit() ? [{ k: 'credit', d: 'رصيد الاشتراك الحالي', q: 1, p: -credit(), t: -credit() }] : [],
    decorate: lines => { const p = R.plan(plan); const coach = co.sh.body.querySelector('[data-coach]'); lines.forEach(l => { if (l.k === 'sub') { l.start = R.ACCESS.includes(p.k) ? startOf() : N.today(); if (p.k === 'pt') { l.k = 'pt'; l.coach = coach ? coach.value : null; } if (p.k === 'cls') l.k = 'cls'; if (credit()) l.credit = credit(); } }); },
    after: res => { if (mode === 'now' && active && R.ACCESS.includes(R.plan(plan).k)) R.closeForUpgrade(cur, 'ترقية لـ ' + R.plan(plan).ar + ' برصيد ' + N.mt(credit())); },
    done: { checkin: !active || mode === 'now' },
    onRecalc: () => {
      const b = co && co.sh.body;
      if (!b) return;
      b.onclick = e => { const x = e.target.closest('[data-plan]'); if (x) { plan = x.dataset.plan; co.recalc(); } };
      const sg = b.querySelector('[data-mode]'); if (sg) N.seg(sg, v => { mode = v; co.recalc(); });
    },
  });
  co.recalc();
};

/* ---------- pay what's owed ---------- */
N.payDebt = m => {
  const bal = R.balance(m);
  if (!bal.due) return N.toast('مفيش عليه فلوس', 'info');
  const sh = N.sheet({ title: 'Collect payment', ar: 'تحصيل متأخرات · ' + m.name, icon: 'cash' });
  sh.set(h`<div class="row">${N.av(m, 'm')}<div class="grow"><b>${m.name}</b><div class="small mut">#${m.no}</div></div><div style="text-align:end"><div class="tiny mut">عليه</div><div style="font:800 24px CG;color:var(--bad)">${N.fmt(bal.due)}</div></div></div>
    <div class="card" style="margin:16px 0">${bal.open.map(i => h`<div class="li"><div class="grow"><div class="t1">فاتورة #${i.no} · ${i.lines.map(l => l.d).join(' + ')}</div><div class="t2">${N.fd(i.at)} · ميعادها ${N.fd(i.dd)}${i.dd < N.today() ? ' · متأخرة ' + N.days(N.diffD(i.dd, N.today())) : ''}</div></div><b class="num">${N.fmt(R.due(i))}</b></div>`)}</div><div data-pay></div>`,
    h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('check')} حصّل</button>`);
  const pay = N.payPanel(sh.body.querySelector('[data-pay]'), () => bal.due);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const p = pay.get(); if (!p.paid) return N.toast('اكتب المبلغ', 'bad');
    if (p.cash && !(await N.needShift())) return;
    for (const x of p.pays) R.collect(m, x.a, x.mt, (R.myShift() || {}).id);
    sh.close(); N.toast('اتحصّل ' + N.mt(p.paid) + ' من ' + m.name, 'ok'); N.refresh(true);
  };
};

/* ---------- freeze ---------- */
N.freezeFlow = m => {
  const st = R.status(m), sub = st.sub;
  if (!sub || !['active', 'expiring', 'future'].includes(st.k)) return N.toast('مفيش اشتراك شغّال يتجمّد', 'warn');
  const fi = R.freezeInfo(sub), rules = S().settings.rules;
  let days = Math.min(14, Math.max(rules.freezeMin, fi.leftDays || 7)), from = N.today(), why = '';
  const sh = N.sheet({ title: 'Freeze', ar: 'تجميد الاشتراك · ' + m.name, icon: 'snow' });
  const draw = () => {
    const over = days > fi.leftDays || fi.leftTimes <= 0;
    sh.set(h`<div class="grid g3" style="gap:10px">
      <div class="card pad sunk"><div class="tiny mut">مسموح في الباقة</div><b class="num" style="font-size:20px">${fi.maxDays}</b> <span class="small mut">يوم على ${fi.maxTimes} مرات</span></div>
      <div class="card pad sunk"><div class="tiny mut">اتستخدم</div><b class="num" style="font-size:20px">${fi.used}</b> <span class="small mut">يوم · ${fi.times} مرات</span></div>
      <div class="card pad sunk"><div class="tiny mut">فاضل</div><b class="num" style="font-size:20px;color:${fi.leftDays ? 'var(--ok)' : 'var(--bad)'}">${fi.leftDays}</b> <span class="small mut">يوم</span></div></div>
      <div class="fgrid" style="margin-top:16px"><div class="field"><label>From <small>من يوم</small></label><input class="inp" type="date" data-from value="${from}" min="${N.today()}" max="${sub.e}"></div>
      <div class="field"><label>Days <small>كام يوم (أقل حاجة ${rules.freezeMin})</small></label><input class="inp num" data-days inputmode="numeric" value="${days}"><div class="chips" style="margin-top:6px">${[7, 14, 21, 30].map(x => h`<button type="button" class="chip ${days === x ? 'on' : ''}" data-d="${x}">${x}</button>`)}</div></div>
      <div class="field full"><label>Reason <small>السبب</small></label><input class="inp" data-why value="${why}" placeholder="سفر، إصابة، امتحانات"><div class="chips" style="margin-top:6px">${['سفر', 'إصابة', 'امتحانات', 'شغل', 'ظرف عائلي'].map(x => h`<button type="button" class="chip" data-w="${x}">${x}</button>`)}</div></div></div>
      <div class="tl" style="margin-top:18px"><div class="ti vio"><b>التجميد</b><div class="small mut">${N.fd(from)} ← ${N.fd(N.addD(from, days - 1))}</div></div><div class="ti ok"><b>يرجع يكمل</b><div class="small mut">${N.fd(N.addD(from, days))}</div></div><div class="ti"><b>الاشتراك يخلص</b><div class="small mut">${N.fd(sub.e)} ← <b>${N.fd(N.addD(sub.e, days))}</b></div></div></div>
      ${over ? h`<div class="banner warn">${ic('shield')}<span>ده أكتر من المسموح في الباقة. محتاج موافقة مدير</span></div>` : ''}`,
      h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('snow')} جمّد ${N.days(days)}</button>`);
    const b = sh.body;
    b.querySelector('[data-from]').onchange = e => { from = e.target.value || N.today(); draw(); };
    b.querySelector('[data-days]').onchange = e => { days = Math.max(1, +e.target.value || 1); draw(); };
    b.querySelector('[data-why]').oninput = e => { why = e.target.value; };
    b.onclick = e => { const dd = e.target.closest('[data-d]'); if (dd) { days = +dd.dataset.d; draw(); } const w = e.target.closest('[data-w]'); if (w) { why = w.dataset.w; b.querySelector('[data-why]').value = why; } };
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-go]').onclick = async () => {
      if (!why.trim()) return N.toast('اكتب السبب', 'bad');
      if (days < rules.freezeMin) return N.toast('أقل تجميد ' + N.days(rules.freezeMin), 'bad');
      let ok = null;
      if (!R.can('freeze')) { const ap = await N.approve('freeze', 'تجميد ' + m.name + ' ' + N.days(days)); if (!ap) return; ok = ap.ok; }
      if (over) { const ap = await N.approve('freeze_over', 'تجميد ' + N.days(days) + ' لـ ' + m.name + ' والمسموح ' + fi.leftDays, { force: !R.can('freeze_over') }); if (!ap) return; ok = ap.ok || ok; }
      R.freeze(sub, from, days, why.trim(), ok);
      sh.close(); N.toast('اتجمّد ' + N.days(days) + '. الاشتراك بقى لحد ' + N.fd(N.addD(sub.e, 0)), 'ok', { l: 'ابعت واتساب', fn: () => N.sendWa(R.mem(m.id), 'يا ' + m.name.split(' ')[0] + '، اشتراكك اتجمّد من ' + N.fd(from) + ' لحد ' + N.fd(N.addD(from, days - 1)) + ' وبقى بيخلص ' + N.fd(R.status(R.mem(m.id)).sub.e) + '.', 'freeze') });
      N.refresh(true);
    };
  };
  draw();
};
N.unfreezeFlow = async m => {
  const sub = R.status(m).sub; if (!sub) return;
  if (!(await N.confirm({ title: 'Unfreeze', text: 'فك التجميد النهارده والأيام اللي متستخدمتش هتتشال من آخر الاشتراك.', ok: 'فك التجميد', icon: 'snow' }))) return;
  const back = R.unfreeze(sub); N.toast('التجميد اتفك ورجع ' + N.days(back), 'ok'); N.refresh(true);
};

/* ---------- override entry ---------- */
N.override = async (m, ev) => {
  const why = await N.ask({ title: 'Override entry', text: 'دخول استثنائي بيتسجل في السجل باسم اللي وافق', label: 'السبب', options: ['نسي الكارت', 'الاشتراك بيتجدد بكرة', 'مشكلة في الدفع هتتحل', 'ضيف الإدارة', 'غلطة في الفترة'], ok: 'كمّل' });
  if (!why) return null;
  const ap = await N.approve('checkin_override', 'دخول ' + m.name + ': ' + ev.reasons.filter(r => r.lv === 'deny').map(r => r.t).join(' · '), { force: !R.can('checkin_override') });
  if (!ap) return null;
  return R.checkin(m, { ev, ov: { by: ap.ok || N.me.id, why } });
};

/* ---------- waiver, photo, card ---------- */
N.waiverFlow = m => {
  const sh = N.sheet({ title: 'Sign waiver', ar: 'إقرار السلامة · ' + m.name, icon: 'sign' });
  sh.set(h`<div class="card pad" style="font-size:13.5px;line-height:1.8">أقر إني لائق صحياً لممارسة الرياضة، وهلتزم بتعليمات الكابتن واللوائح. الاشتراك شخصي.</div><div class="lbl" style="margin:14px 0 8px">Signature <small>الإمضاء</small></div><canvas class="sig"></canvas>`, h`<button class="btn ghost" data-c>امسح</button><span class="sp"></span><button class="btn pri" data-y>${ic('check')} حفظ</button>`);
  const pad = N.sigPad(sh.body.querySelector('.sig'));
  sh.foot.querySelector('[data-c]').onclick = () => pad.clear();
  sh.foot.querySelector('[data-y]').onclick = () => { if (pad.empty) return N.toast('محتاج إمضاء', 'bad'); R.editMember(m, { waiver: { at: N.now(), sig: pad.get(), by: N.me.id } }, 'member.waiver'); sh.close(); N.toast('الإقرار اتمضى', 'ok'); N.refresh(true); };
};
N.photoFlow = async m => { const p = await N.capture(); if (!p) return; R.editMember(m, { photo: p }, 'member.photo'); N.toast('الصورة اتحفظت', 'ok'); N.refresh(true); if (N.deskOpen && location.hash.startsWith('#/desk')) N.deskOpen(R.mem(m.id)); };
N.cardFlow = async (m, reissue) => {
  if (reissue) {
    if (!(await N.confirm({ title: 'Replace card', text: 'هيتطبع كارت جديد برقم ' + ((m.card || 1) + 1) + ' والكارت القديم هيتلغي فوراً، أي حد يستخدمه هيترفض.', ok: 'اعمل كارت جديد', icon: 'idcard' }))) return;
    const ap = await N.approve('member_edit', 'بدل فاقد لكارت ' + m.name); if (!ap) return;
    R.editMember(m, { card: (m.card || 1) + 1 }, 'card.reissue');
    m = R.mem(m.id); N.toast('الكارت القديم اتلغى. اطبع الجديد', 'ok');
  }
  const sh = N.sheet({ title: 'Member card', ar: 'كارت العضوية', icon: 'idcard' });
  sh.set(h`<div class="col" style="align-items:center;gap:16px"><div style="transform:scale(1.25);transform-origin:top;margin-bottom:40px">${await N.memberCardHtml(m)}</div><div class="small mut" style="text-align:center">الكود عليه توقيع رقمي. أي كارت متزوّر أو قديم بيترفض على البوابة</div></div>`, h`<span class="sp"></span><button class="btn pri" data-p>${ic('print', 's')} اطبع</button>`);
  sh.foot.querySelector('[data-p]').onclick = async () => N.print(await N.memberCardHtml(m));
};

/* ---------- transfer / cancel / extend / ban ---------- */
N.transferFlow = m => {
  const sub = R.status(m).sub; if (!sub || sub.e < N.today()) return N.toast('مفيش اشتراك شغّال يتنقل', 'warn');
  const fee = S().settings.rules.transferFee; let to = null;
  const sh = N.sheet({ title: 'Transfer', ar: 'نقل الاشتراك لعضو تاني', icon: 'swap' });
  const L = R.left(sub);
  sh.set(h`<div class="banner ac">${ic('info')}<span>هيتنقل ${L.sess != null ? N.sess(L.sess) : N.days(L.days)} من ${(R.plan(sub.p) || {}).ar} · رسوم النقل ${N.mt(fee)}</span></div>
    <div class="field"><label>To member <small>لمين</small></label><input class="inp" data-q placeholder="اسم أو موبايل أو رقم عضوية" autocomplete="off"></div><div class="card" data-res style="margin-top:10px"></div>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go disabled>انقل وادفع ${N.mt(fee)}</button>`);
  const q = sh.body.querySelector('[data-q]'), res = sh.body.querySelector('[data-res]');
  q.oninput = () => { const list = R.search(q.value, 5).filter(x => x.id !== m.id); N.set(res, list.map(x => h`<div class="li click" data-id="${x.id}">${N.av(x, 's')}<div class="grow"><div class="t1">${x.name}</div><div class="t2">#${x.no} · ${N.phone(x)}</div></div>${to && to.id === x.id ? ic('check') : ''}</div>`)); };
  res.onclick = e => { const r = e.target.closest('[data-id]'); if (!r) return; to = R.mem(r.dataset.id); q.oninput(); sh.foot.querySelector('[data-go]').disabled = false; };
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const ap = await N.approve('transfer', 'نقل اشتراك ' + m.name + ' لـ ' + to.name); if (!ap) return;
    sh.close();
    N.checkout({ title: 'Transfer fee', ar: 'رسوم النقل', m: () => m, lines: () => [{ k: 'xfer', d: 'رسوم نقل اشتراك', q: 1, p: fee, t: fee }], after: () => { R.transfer(sub, to, ap.ok); } });
  };
};
N.cancelFlow = m => {
  const sub = R.status(m).sub; if (!sub || sub.st !== 'ok') return;
  const q = R.refundQuote(sub);
  const inv = sub.inv && R.ix().inv.get(sub.inv); const paid = inv ? R.paid(inv) - R.refunded(inv) : 0;
  const daysIn = N.diffD(sub.s, N.today());
  const sh = N.sheet({ title: 'Cancel & refund', ar: 'إلغاء الاشتراك واسترجاع · ' + m.name, icon: 'receipt' });
  sh.set(h`<div class="sum"><div class="r"><span>${(R.plan(sub.p) || {}).ar} · اتدفع</span><span class="v">${N.fmt(paid)}</span></div><div class="r"><span>قيمة الباقي من الاشتراك</span><span class="v">${N.fmt(q.credit)}</span></div><div class="r"><span>رسوم إلغاء ${S().settings.rules.cancelFeePct}%</span><span class="v">-${N.fmt(q.fee)}</span></div><div class="r tot"><span>المقترح</span><span class="v">${N.fmt(Math.min(paid, q.suggest))}</span></div></div>
    ${daysIn > S().settings.rules.refundDays ? h`<div class="banner warn" style="margin-top:12px">${ic('alert')}<span>عدّى ${N.days(daysIn)} من بداية الاشتراك، وسياسة الجيم ${S().settings.rules.refundDays} أيام. الاسترجاع محتاج موافقة</span></div>` : ''}
    <div class="fgrid" style="margin-top:14px"><div class="field"><label>Refund <small>هيرجع كام</small></label><input class="inp num" data-a value="${Math.min(paid, q.suggest)}" inputmode="numeric"></div><div class="field"><label>Method <small>إزاي</small></label><select class="inp" data-mt>${Object.entries(R.METHODS).map(([k, v]) => h`<option value="${k}">${v[1]}</option>`)}</select></div>
    <div class="field full"><label>Reason <small>السبب</small></label><input class="inp" data-why placeholder="مثلاً: نقل سكن، ظرف صحي"></div></div>`,
    h`<button class="btn ghost" data-x2>رجوع</button><span class="sp"></span><button class="btn bad" data-go>${ic('receipt', 's')} الغِ واسترجع</button>`);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const a = +sh.body.querySelector('[data-a]').value || 0, mt = sh.body.querySelector('[data-mt]').value, why = sh.body.querySelector('[data-why]').value.trim();
    if (!why) return N.toast('اكتب السبب', 'bad');
    if (a > paid) return N.toast('الاسترجاع أكبر من المدفوع', 'bad');
    const ap = await N.approve('refund', 'إلغاء ' + (R.plan(sub.p) || {}).ar + ' لـ ' + m.name + ' واسترجاع ' + N.mt(a), { force: true }); if (!ap) return;
    if (mt === 'cash' && a && !(await N.needShift())) return;
    R.cancelSub(sub, a, mt, why, ap.ok || ap.by, (R.myShift() || {}).id); sh.close(); N.toast('الاشتراك اتلغى' + (a ? ' واترجع ' + N.mt(a) : ''), 'ok'); N.refresh(true);
  };
};
N.extendFlow = async m => {
  const sub = R.status(m).sub; if (!sub) return;
  const days = await N.ask({ title: 'Extend', text: 'تعويض أيام (عطل في الجيم، إجازة رسمية، مجاملة)', label: 'كام يوم', type: 'number', value: 3 }); if (!days) return;
  const why = await N.ask({ title: 'Reason', label: 'السبب', options: ['تعويض عطل التكييف', 'إجازة العيد', 'مجاملة الإدارة'], ok: 'كمّل' }); if (!why) return;
  const ap = await N.approve('extend', 'تمديد ' + m.name + ' ' + N.days(days)); if (!ap) return;
  R.extend(sub, +days, why, ap.ok); N.toast('اتمدد ' + N.days(days), 'ok'); N.refresh(true);
};
N.banFlow = async m => {
  if (m.ban) { const ap = await N.approve('member_ban', 'رفع الإيقاف عن ' + m.name); if (!ap) return; R.editMember(m, { ban: null }, 'member.unban'); N.toast('الإيقاف اتشال', 'ok'); return N.refresh(true); }
  const why = await N.ask({ title: 'Block member', text: 'الموقوف مش هيعرف يدخل من البوابة ولا الاستقبال', label: 'السبب', options: ['سلوك غير لائق', 'أذى الأجهزة', 'فلوس متأخرة', 'استخدم كارت حد تاني'], ok: 'أوقفه' }); if (!why) return;
  const ap = await N.approve('member_ban', 'إيقاف ' + m.name + ': ' + why); if (!ap) return;
  R.editMember(m, { ban: { at: N.now(), by: N.me.id, why, ok: ap.ok } }, 'member.ban'); N.toast(m.name + ' اتوقف', 'warn'); N.refresh(true);
};

/* ---------- day pass ---------- */
N.dayPass = () => {
  if (!R.can('sell')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const d = { name: '', ph: '', g: 'm' }; let existing = null;
  const p = R.plan('day');
  let co = null;
  co = N.checkout({
    title: 'Day pass', ar: 'تذكرة يوم واحد', icon: 'ticket',
    top: () => h`<div class="fgrid"><div class="field"><label>Name <small>الاسم</small></label><input class="inp" data-n value="${d.name}" placeholder="الاسم" data-live="1"></div><div class="field"><label>Mobile <small>الموبايل</small></label><input class="inp num" data-p value="${d.ph}" inputmode="tel" placeholder="01xxxxxxxxx" data-live="1"></div>
      <div class="field"><label>Gender <small>النوع</small></label><div class="seg" data-g><span class="pill"></span><button type="button" data-v="m" class="${d.g === 'm' ? 'on' : ''}">راجل</button><button type="button" data-v="f" class="${d.g === 'f' ? 'on' : ''}">ست</button></div></div><div class="field" data-ex></div></div>`,
    lines: () => [{ k: 'day', ref: 'day', d: p.ar, q: 1, p: p.price, t: p.price }], m: () => existing,
    validate: () => { if (!d.name.trim()) return 'اكتب الاسم'; if (!N.okPhone(d.ph)) return 'رقم الموبايل مش مظبوط'; },
    beforeSell: () => existing || R.addMember({ name: d.name.trim(), ph: N.normPhone(d.ph), g: d.g, src: 'walkin', tags: ['day'], waiver: { at: N.now(), by: N.me.id } }),
    decorate: lines => lines.forEach(l => { if (l.k === 'day') l.start = N.today(); }),
    done: { checkin: true },
    onRecalc: () => {
      const b = co && co.sh.body; if (!b) return;
      const n = b.querySelector('[data-n]'), ph = b.querySelector('[data-p]'), ex = b.querySelector('[data-ex]');
      n.oninput = () => d.name = n.value;
      ph.oninput = () => { d.ph = ph.value; const dup = R.dupes(ph.value)[0]; existing = dup || null; N.set(ex, dup ? h`<label>&nbsp;</label><div class="banner ac" style="margin:0">${ic('user')}<span>عضو قديم: <b>${dup.name}</b> #${dup.no}</span></div>` : ''); if (dup) { d.name = dup.name; n.value = dup.name; d.g = dup.g; } };
      N.seg(b.querySelector('[data-g]'), v => d.g = v);
    },
  });
  co.recalc();
};

/* ---------- sell products ---------- */
N.sellSheet = (m0) => {
  if (!R.can('sell')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const cart = new Map(); let m = m0 || null;
  const sh = N.sheet({ title: 'Sell', ar: 'بيع منتجات', wide: true, icon: 'bag' });
  const lines = () => [...cart.entries()].map(([id, q]) => { const p = R.prod(id); return { k: 'prod', ref: id, d: p.n, q, p: p.price, t: p.price * q }; });
  const pick = () => {
    const ps = S().prods.filter(p => p.on);
    sh.set(h`<div class="row" style="margin-bottom:12px"><div class="inp-ic grow">${ic('user', 's')}<input class="inp" data-q placeholder="على عضو؟ (اختياري)" value="${m ? m.name : ''}" autocomplete="off"></div></div><div data-mres></div>
      <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${ps.map(p => h`<button class="tile" data-p="${p.id}" ${p.qty <= 0 ? N.raw('disabled style="opacity:.45"') : ''}><div class="im" style="aspect-ratio:1"><img src="assets/img/${p.img}" alt="" loading="lazy"></div><div class="tb"><b>${p.n}</b><div class="row small"><span class="num b">${N.fmt(p.price)}</span><span class="sp"></span><span class="${p.qty <= p.min ? 'pill warn nodot' : 'mut'}">${p.qty} في المخزن</span></div>${cart.get(p.id) ? h`<span class="pill ink nodot">في السلة ${cart.get(p.id)}</span>` : ''}</div></button>`)}</div>`,
      h`<span class="mut small">${cart.size ? N.sum([...cart.values()]) + ' قطعة' : 'اضغط على المنتج'}</span><span class="sp"></span><button class="btn ghost" data-clr ${cart.size ? '' : N.raw('disabled')}>فضّي</button><button class="btn pri lg" data-next ${cart.size ? '' : N.raw('disabled')}>الدفع ${N.mt(N.sum(lines(), l => l.t))}</button>`);
    const b = sh.body;
    b.onclick = e => { const t = e.target.closest('[data-p]'); if (t) { const p = R.prod(t.dataset.p); const q = (cart.get(p.id) || 0) + 1; if (q > p.qty) return N.toast('المخزن فيه ' + p.qty + ' بس', 'warn'); cart.set(p.id, q); pick(); } const r = e.target.closest('[data-mid]'); if (r) { m = R.mem(r.dataset.mid); pick(); } };
    const q = b.querySelector('[data-q]'), mres = b.querySelector('[data-mres]');
    q.oninput = () => { const list = R.search(q.value, 4); N.set(mres, list.length ? h`<div class="card" style="margin-bottom:12px">${list.map(x => h`<div class="li click" data-mid="${x.id}">${N.av(x, 's')}<div class="grow t1">${x.name} <span class="mut">#${x.no}</span></div></div>`)}</div>` : ''); };
    sh.foot.querySelector('[data-clr]').onclick = () => { cart.clear(); pick(); };
    sh.foot.querySelector('[data-next]').onclick = () => { N.checkout({ sheet: sh, title: 'Sell', wide: true, m: () => m, name: () => m ? null : 'عميل', lines, top: () => h`<div class="row"><button class="btn ghost sm" data-bk>${ic('arrow', 's flip')} المنتجات</button><span class="sp"></span>${m ? h`${N.av(m, 's')}<b>${m.name}</b>` : h`<span class="mut">عميل بدون عضوية</span>`}</div>` }); sh.body.querySelector('[data-bk]').onclick = pick; };
  };
  pick();
};

/* ---------- lockers ---------- */
N.lockerFlow = (m, lk0) => {
  const cur = R.ix().lk.get(m.id);
  const sh = N.sheet({ title: 'Locker', ar: 'لوكر · ' + m.name, icon: 'locker' });
  const PER = [[30, 150, 'شهر'], [90, 400, '3 شهور'], [180, 750, '6 شهور']];
  let sel = lk0 || cur || null, per = PER[0];
  const draw = () => {
    const free = S().lockers.filter(l => l.b === N.branchId && l.z === m.g && (l.st === 'free' || (cur && l.id === cur.id)));
    sh.set(h`${cur ? h`<div class="banner ${cur.until < N.today() ? 'warn' : 'ac'}">${ic('locker')}<span>معاه لوكر ${cur.no} لحد ${N.fd(cur.until)}</span><button class="btn sm" data-rel>فضّيه</button></div>` : ''}
      <div class="lbl" style="margin-bottom:8px">${m.g === 'f' ? 'لوكرات السيدات' : 'لوكرات الرجالة'} <small>${free.length} فاضي</small></div>
      <div class="lockers">${free.map(l => h`<button class="lk ${sel && sel.id === l.id ? 'used' : ''}" data-l="${l.id}">${l.no}</button>`)}</div>
      <div class="lbl" style="margin:16px 0 8px">Period <small>المدة</small></div><div class="chips">${PER.map((p, i) => h`<button class="chip ${per === p ? 'on' : ''}" data-per="${i}">${p[2]} · ${N.fmt(p[1])}</button>`)}</div>`,
      h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go ${sel ? '' : N.raw('disabled')}>${cur && sel && sel.id === cur.id ? 'جدّد' : 'أجّر'} ${sel ? 'لوكر ' + sel.no : ''} · ${N.mt(per[1])}</button>`);
    sh.body.onclick = e => { const l = e.target.closest('[data-l]'); if (l) { sel = S().lockers.find(x => x.id === l.dataset.l); draw(); } const p = e.target.closest('[data-per]'); if (p) { per = PER[+p.dataset.per]; draw(); } };
    const rel = sh.body.querySelector('[data-rel]'); if (rel) rel.onclick = () => { N.tx(s => { const x = s.lockers.find(y => y.id === cur.id); x.st = 'free'; x.m = null; x.until = null; N.audit.add(s, 'locker.free', 'member', m.id, m.name + ' · لوكر ' + x.no); }); sh.close(); N.toast('اللوكر اتفضى', 'ok'); N.refresh(true); };
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-go]').onclick = () => {
      const start = cur && sel.id === cur.id && cur.until >= N.today() ? N.addD(cur.until, 1) : N.today();
      const until = N.addD(start, per[0] - 1);
      if (cur && cur.id !== sel.id) N.tx(s => { const x = s.lockers.find(y => y.id === cur.id); x.st = 'free'; x.m = null; x.until = null; });
      N.checkout({ sheet: sh, title: 'Locker', m: () => m, lines: () => [{ k: 'locker', ref: sel.id, d: 'لوكر ' + sel.no + ' · ' + per[2], q: 1, p: per[1], t: per[1], until }] });
    };
  };
  draw();
};

/* ---------- guest visit ---------- */
N.guestFlow = async m => {
  const sub = R.status(m).sub;
  if (!sub || !(sub.g > 0)) return N.toast('مفيش زيارات ضيوف في باقته. ممكن تبيع تذكرة يوم', 'warn', { l: 'تذكرة يوم', fn: () => N.dayPass() });
  const name = await N.ask({ title: 'Guest visit', text: 'فاضل له ' + sub.g + ' زيارات ضيوف. الضيف بيتسجل كعميل محتمل كمان', label: 'اسم الضيف' }); if (!name) return;
  const ph = await N.ask({ title: 'Guest mobile', label: 'موبايل الضيف', type: 'tel', ph: '01xxxxxxxxx' }); if (!ph || !N.okPhone(ph)) return N.toast('رقم مش مظبوط', 'bad');
  N.tx(s => {
    const x = s.subs.find(y => y.id === sub.id); x.g--;
    s.ins.push({ id: N.uid('i'), m: null, gn: name, gph: N.normPhone(ph), host: m.id, t: N.now(), b: N.branchId, by: N.me.id });
    s.leads.push({ id: N.uid('ld'), n: name, ph: N.normPhone(ph), g: m.g, src: 'friend', int: 'm1', st: 'tried', at: N.now(), by: N.me.id, b: N.branchId, nx: N.addD(N.today(), 2), notes: [{ at: N.now(), u: N.me.id, t: 'ضيف ' + m.name + ' #' + m.no }] });
    N.audit.add(s, 'guest', 'member', m.id, m.name + ' دخّل ضيف: ' + name);
  });
  N.toast(name + ' دخل ضيف على ' + m.name + '. اتضاف للعملاء المحتملين', 'ok'); N.refresh(true);
};

/* ---------- whatsapp ---------- */
N.sendWa = (m, text, k) => { window.open(N.wa(m.ph, text), '_blank', 'noopener'); if (k) R.markSent(m, k); };

/* ---------- edit member ---------- */
N.editFlow = m => {
  if (!R.can('member_edit')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const sh = N.sheet({ title: 'Edit member', ar: m.name, icon: 'edit' });
  sh.set(h`<form class="fgrid"><div class="field full"><label>Name <small>الاسم</small></label><input class="inp" name="name" value="${m.name}"></div>
    <div class="field"><label>Mobile <small>الموبايل</small></label><input class="inp num" name="ph" value="${m.ph}"></div><div class="field"><label>Second mobile <small>رقم تاني</small></label><input class="inp num" name="ph2" value="${m.ph2 || ''}"></div>
    <div class="field"><label>Birth date <small>تاريخ الميلاد</small></label><input class="inp" type="date" name="dob" value="${m.dob || ''}"></div><div class="field"><label>National ID <small>الرقم القومي</small></label><input class="inp num" name="nid" value="${m.nid || ''}" maxlength="14"></div>
    <div class="field full"><label>Medical note <small>ملاحظة طبية</small></label><input class="inp" name="med" value="${m.med || ''}"></div>
    <div class="field"><label>Emergency contact <small>طوارئ</small></label><input class="inp" name="emn" value="${m.em ? m.em.n : ''}"></div><div class="field"><label>&nbsp;</label><input class="inp num" name="emp" value="${m.em ? m.em.p : ''}"></div>
    <div class="field full"><label>Tags <small>تصنيفات</small></label><div class="chips">${[['student', 'طالب'], ['corporate', 'شركة'], ['vip', 'VIP'], ['staff', 'عيلة موظف']].map(([k, v]) => h`<label class="chip"><input type="checkbox" name="tag" value="${k}" ${(m.tags || []).includes(k) ? N.raw('checked') : ''}> ${v}</label>`)}</div></div></form>`,
    h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri" data-go>${ic('check')} حفظ</button>`);
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = () => {
    const f = sh.body.querySelector('form');
    const ph = N.normPhone(f.ph.value); if (!N.okPhone(ph)) return N.toast('رقم الموبايل مش مظبوط', 'bad');
    const nid = f.nid.value.replace(/\D/g, ''); if (nid && !N.nid(nid).ok) return N.toast(N.nid(nid).why, 'bad');
    if (R.dupes(ph, nid, m.id).length) return N.toast('فيه عضو تاني بنفس الرقم', 'bad');
    const patch = { name: f.name.value.trim(), ph, ph2: N.normPhone(f.ph2.value) || null, dob: f.dob.value || null, nid: nid || null, med: f.med.value.trim() || null, em: { n: f.emn.value.trim(), p: N.normPhone(f.emp.value) }, tags: N.$$('[name=tag]:checked', f).map(x => x.value) };
    const ch = {}; Object.keys(patch).forEach(k => { if (JSON.stringify(patch[k]) !== JSON.stringify(m[k] ?? null)) ch[k] = patch[k]; });
    if (!Object.keys(ch).length) return sh.close();
    R.editMember(m, ch); sh.close(); N.toast('اتحفظ', 'ok'); N.refresh(true);
  };
};

/* member action menu (used on desk + profile) */
N.memberMenu = (anchor, m) => {
  const st = R.status(m), sub = st.sub;
  const frozen = sub && R.frozenOn(sub, N.today());
  N.menu(anchor, [
    { l: 'تجديد أو ترقية', icon: 'renew', fn: () => N.renew(m) },
    frozen ? { l: 'فك التجميد', icon: 'snow', fn: () => N.unfreezeFlow(m) } : { l: 'تجميد', icon: 'snow', fn: () => N.freezeFlow(m) },
    { l: 'بيع منتج', icon: 'bag', fn: () => N.sellSheet(m) },
    { l: 'ضيف معاه', icon: 'userplus', fn: () => N.guestFlow(m) },
    { l: 'لوكر', icon: 'locker', fn: () => N.lockerFlow(m) },
    '-',
    { l: 'تعديل البيانات', icon: 'edit', fn: () => N.editFlow(m) },
    { l: 'صورة جديدة', icon: 'camera', fn: () => N.photoFlow(m) },
    { l: 'كارت العضوية', icon: 'idcard', fn: () => N.cardFlow(m) },
    { l: 'بدل فاقد للكارت', icon: 'idcard', fn: () => N.cardFlow(m, true) },
    '-',
    { l: 'نقل الاشتراك', icon: 'swap', fn: () => N.transferFlow(m) },
    { l: 'تمديد (تعويض)', icon: 'calendar', fn: () => N.extendFlow(m) },
    { l: 'إلغاء واسترجاع', icon: 'receipt', tone: 'bad', fn: () => N.cancelFlow(m) },
    { l: m.ban ? 'شيل الإيقاف' : 'إيقاف العضو', icon: 'ban', tone: 'bad', fn: () => N.banFlow(m) },
  ]);
};
N.fix = async (fx, m, ev) => {
  if (!fx) return;
  const a = fx.a;
  if (a === 'renew') return N.renew(m);
  if (a === 'pay') return N.payDebt(m);
  if (a === 'unfreeze') return N.unfreezeFlow(m);
  if (a === 'waiver') return N.waiverFlow(m);
  if (a === 'photo') return N.photoFlow(m);
  if (a === 'locker') return N.lockerFlow(m);
  if (a === 'reqs') return N.go('#/requests');
  if (a === 'checkout') { R.checkout(fx.id); N.toast('اتسجّل خروجه', 'ok'); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'startnow') { const ap = await N.approve('extend', 'بدء اشتراك ' + m.name + ' النهارده'); if (!ap) return; R.startNow(ev.sub); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'restore') { const ap = await N.approve('member_edit', 'رجوع ' + m.name + ' من الأرشيف'); if (!ap) return; R.editMember(m, { arch: false }, 'member.restore'); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'override') { const r = await N.override(m, ev); if (r) N.deskDone && N.deskDone(R.mem(m.id), r); }
};
})();
