/* X2 shared flows: join, renew, pay, freeze, transfer, refund, day pass, sell, locker, guest */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;

/* ---------- payment panel: one method, or as many as it takes ---------- */
N.payPanel = (host, total, opt = {}) => {
  const M = R.METHODS;
  const st = { rows: [{ mt: 'cash', a: 0, t: false }], dd: N.addD(N.today(), 7) };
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
    box.hidden = !due; box.querySelector('b').textContent = N.mt(due);
    /* another method is offered only once the amounts typed leave something unpaid */
    host.querySelector('[data-add]').hidden = !due || am.some(a => !a) || st.rows.length >= Object.keys(M).length;
    opt.onChange && opt.onChange(tot - due, due);
  };
  const draw = () => {
    const one = st.rows.length === 1;
    N.set(host, h`<div class="lbl" style="margin-bottom:8px">Payment <small>طريقة الدفع</small></div>
      ${one ? h`<div class="paym">${Object.entries(M).map(([k, v]) => h`<button type="button" class="pm ${st.rows[0].mt === k ? 'on' : ''}" data-mt="${k}">${ic(v[2])}<span>${v[1]}</span></button>`)}</div>
        <div class="field" style="margin-top:12px"><label>المدفوع دلوقتي <small>ج.م</small></label><input class="inp num" data-a="0" inputmode="numeric" placeholder="0" data-live="1"></div>`
      : st.rows.map((r, i) => h`<div class="payrow"><select class="inp" data-sel="${i}">${opts(r.mt)}</select><input class="inp num" data-a="${i}" inputmode="numeric" placeholder="0" data-live="1"><button type="button" class="btn ghost icon" data-del="${i}" aria-label="شيل طريقة الدفع دي">${ic('x', 's')}</button></div>`)}
      <div data-due><div class="banner warn" style="margin:10px 0 0">${ic('alert')}<span>فاضل <b class="num"></b>${opt.collect ? '' : ' · لو اتساب هيتسجّل متأخرات'}</span>${opt.collect ? '' : h`<input class="inp" type="date" data-dd value="${st.dd}" aria-label="ميعاد السداد" style="max-width:170px;min-height:36px;margin-inline-start:auto">`}</div></div>
      <button type="button" class="btn payadd" data-add>+ إضافة طريقة دفع</button>`);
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
    }
  };
  host.onfocusin = e => { if (e.target.dataset.a != null) e.target.select(); };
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
/* the owner's ready discounts are one press each. The other button opens a box to type any discount, and then the reason must be written. Nobody has to approve either. */
N.discPanel = (host, onChange) => {
  const st = { ready: null, open: false, disc: '', pct: false, why: '', bad: false, promo: '', prErr: '', code: false, waive: false };
  const pick = () => st.ready && R.discs().find(d => d.id === st.ready);
  /* what goes into the price */
  const val = () => { const d = pick(); return d ? { disc: d.v, pct: d.pct, name: d.ar + ' ' + R.discText(d) } : st.open ? { disc: st.disc, pct: st.pct, why: st.why.trim() } : { disc: 0, pct: false }; };
  const draw = (q) => {
    const was = host.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement : null, wf = was && was.dataset.f, wp = was && was.selectionStart;
    N.set(host, h`<div class="lbl" style="margin-bottom:8px">Discount <small>خصم</small></div>
      <div class="disc-box">${R.discs().map(d => h`<button type="button" class="btn ${st.ready === d.id ? 'on' : ''}" data-ready="${d.id}" aria-pressed="${st.ready === d.id}"><span>${d.ar}</span><b class="num">${R.discText(d)}</b></button>`)}<button type="button" class="btn ${st.open ? 'on' : ''}" data-open aria-expanded="${st.open}">${ic('edit', 's')} خصم يدوي</button></div>
      ${st.open ? h`<div class="disc-own"><input class="inp num" data-f="disc" inputmode="decimal" value="${st.disc}" placeholder="اكتب الخصم" aria-label="اكتب الخصم" data-live="1"><div class="seg" data-pct><span class="pill"></span><button type="button" data-v="egp" class="${st.pct ? '' : 'on'}">ج.م</button><button type="button" data-v="pct" class="${st.pct ? 'on' : ''}">%</button></div></div>
        <input class="inp ${st.bad && !st.why.trim() ? 'err' : ''}" data-f="why" value="${st.why}" placeholder="سبب الخصم (لازم يتكتب)" aria-label="سبب الخصم" maxlength="120" data-live="1" style="margin-top:8px">` : ''}
      ${q && q.disc ? h`<div class="hint">خصم ${N.mt(q.disc)}${q.discPct ? ' (' + q.discPct + '%)' : ''}</div>` : ''}
      ${!S().promos.some(p => p.on) ? '' : st.code || st.promo || st.prErr ? h`<div class="row" style="gap:6px;margin-top:10px"><input class="inp" data-f="promo" value="${st.typed ?? st.promo}" placeholder="كود الخصم" style="text-transform:uppercase" data-live="1"><button type="button" class="btn" data-apply>طبّق</button></div><div class="hint ${st.prErr ? 'bad' : ''}">${st.prErr || (q && q.promo && !q.promo.err ? 'اتطبق: ' + q.promo.ar + ' · -' + N.mt(q.prAmt) : '')}</div>` : h`<button type="button" class="btn ghost sm" data-code style="margin-top:8px">عندك كود خصم؟</button>`}`);
    const di = host.querySelector('[data-f="disc"]');
    if (di) di.oninput = () => { st.disc = N.latin(di.value).replace(/[^\d.]/g, ''); clearTimeout(st.t); st.t = setTimeout(onChange, 400); };
    const wi = host.querySelector('[data-f="why"]'); if (wi) wi.oninput = () => { st.why = wi.value; wi.classList.remove('err'); };
    const pi = host.querySelector('[data-f="promo"]'); if (pi) { pi.oninput = () => { st.typed = pi.value; }; pi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }; }
    const sg = host.querySelector('[data-pct]'); if (sg) N.seg(sg, v => { st.pct = v === 'pct'; onChange(); host.querySelector('[data-f="disc"]').focus(); });
    if (wf) { const i = host.querySelector('[data-f="' + wf + '"]'); if (i) { i.focus(); const p = Math.min(wp ?? i.value.length, i.value.length); i.setSelectionRange(p, p); } }
  };
  const apply = () => { st.typed = null; st.promo = host.querySelector('[data-f="promo"]').value.trim().toUpperCase(); onChange(); };
  host.onclick = e => {
    const rd = e.target.closest('[data-ready]');
    if (rd) { clearTimeout(st.t); st.ready = st.ready === rd.dataset.ready ? null : rd.dataset.ready; st.open = false; st.disc = ''; st.why = ''; st.bad = false; return onChange(); }
    if (e.target.closest('[data-open]')) {
      clearTimeout(st.t); st.open = !st.open; st.ready = null; st.disc = ''; st.why = ''; st.bad = false;   // closing it takes the discount off
      onChange(); const i = host.querySelector('[data-f="disc"]'); if (i) i.focus(); return;
    }
    if (e.target.closest('[data-code]')) { st.code = true; onChange(); return host.querySelector('[data-f="promo"]').focus(); }
    if (e.target.closest('[data-apply]')) apply();
  };
  /* a number typed a moment before pressing pay still counts */
  const settle = () => { if (st.t) { clearTimeout(st.t); st.t = null; } };
  /* a discount typed by hand does not go through without its reason */
  const missing = () => {
    if (!st.open || !(+st.disc > 0) || st.why.trim().length >= 3) return false;
    st.bad = true; const i = host.querySelector('[data-f="why"]'); if (i) { i.classList.add('err'); i.focus(); i.scrollIntoView({ block: 'center' }); } return true;
  };
  return { st, draw, settle, val, missing };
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
    const dv = disc.val(), qq = R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), promo: disc.st.promo, disc: dv.disc, discPct: dv.pct, regFee: !disc.st.waive, extra: lines });
    return qq;
  };
  const drawSum = () => {
    const plain = q.lines.length === 1 && !q.disc && !q.prAmt && !disc.st.waive && q.lines[0].k !== 'fee';
    N.set(sumH, h`<div class="sum">${(plain ? [] : q.lines).map((l, i) => h`<div class="r"><span>${l.d}${l.q > 1 ? ' × ' + l.q : ''}${l.k === 'fee' ? h` <button type="button" class="btn ghost sm" data-waive style="min-height:24px;padding:0 8px">${disc.st.waive ? 'رجّعها' : 'إعفاء'}</button>` : ''}</span><span class="v">${N.fmt(l.t)}</span></div>`)}
      ${disc.st.waive && R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), extra: o.lines ? o.lines() : [] }).lines.some(l => l.k === 'fee') ? h`<div class="r mut"><span>رسوم التسجيل (معفي)</span><span class="v">0</span></div>` : ''}
      ${q.prAmt ? h`<div class="r" style="color:var(--ok)"><span>كود ${q.promo.code}</span><span class="v">-${N.fmt(q.prAmt)}</span></div>` : ''}
      ${q.disc ? h`<div class="r" style="color:var(--ok)"><span>${disc.val().name || 'خصم يدوي'}</span><span class="v">-${N.fmt(q.disc)}</span></div>` : ''}
      <div class="r tot"><span>الإجمالي</span><span class="v">${N.fmt(q.tot)} ج.م</span></div></div>`);
    const w = sumH.querySelector('[data-waive]'); if (w) w.onclick = () => { disc.st.waive = !disc.st.waive; recalc(); };
  };
  const payLabel = (paid, due) => { const b = sh.foot && sh.foot.querySelector('[data-pay] span'); if (!b || !q) return; b.textContent = !q.tot ? 'سجّل الاشتراك' : !due ? 'ادفع ' + N.mt(q.tot) : paid ? 'ادفع ' + N.mt(paid) + ' · الباقي ' + N.mt(due) : 'سجّل ' + N.mt(due) + ' متأخرات'; };
  const pay = N.payPanel(payH, () => q ? q.tot : 0, { onChange: payLabel });
  const recalc = () => {
    q = quote();
    disc.st.prErr = q.promo && q.promo.err ? q.promo.err : '';
    if (o.top) N.set(topH, o.top());
    drawSum(); disc.draw(q); pay.redraw();
    N.set(sh.foot, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-pay ${q.lines.length ? '' : N.raw('disabled')}>${ic('check')}<span>${q.tot ? 'ادفع ' + N.mt(q.tot) : 'سجّل الاشتراك'}</span></button>`);
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-pay]').onclick = go;
    const now = pay.get(); payLabel(now.paid, now.due);
    o.onRecalc && o.onRecalc(q);
  };
  const go = async () => {
    const seen = q.tot; disc.settle();
    if (quote().tot !== seen) { recalc(); return N.toast('الإجمالي اتغيّر بعد الخصم. راجعه وادفع', 'info'); }
    if (disc.missing()) return N.toast('اكتب سبب الخصم الأول', 'bad');
    if (o.validate) { const err = o.validate(); if (err) { N.toast(err, 'bad'); return; } }
    const p = pay.get();
    let ok = null;
    const full = R.quote({ plan: o.plan ? o.plan() : null, m: o.m && o.m(), extra: o.lines ? o.lines() : [] });
    const waived = full.sub - q.sub;
    if (p.due > 0) {
      if (!o.needMember && (!o.m || !o.m())) { N.toast('البيع بالآجل لازم يبقى على عضو', 'bad'); return; }
      const ap = await N.approve('debt_allow', 'يدفع ' + N.mt(p.paid) + ' والباقي ' + N.mt(p.due) + ' لحد ' + N.fd(p.dd));
      if (!ap) return; ok = ok || ap.ok;
    }
    const btn = sh.foot.querySelector('[data-pay]'); btn.disabled = true;
    let m = o.m && o.m();
    if (o.beforeSell) { m = await o.beforeSell(m); if (!m && o.needMember) { btn.disabled = false; return; } }
    const lines = q.lines.map(l => Object.assign({}, l));
    if (o.decorate) o.decorate(lines);
    const res = R.sell({ m, name: o.name ? o.name() : null, lines, disc: q.disc, dn: disc.val().name, dw: disc.val().why, waived, prAmt: q.prAmt, promo: q.promo && !q.promo.err ? q.promo.code : null, tot: q.tot, pays: p.pays, dd: p.due ? p.dd : null, ok });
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
N.planCards = (sel, filter = () => true) => {
  const gs = R.plansBySec(p => p.on && filter(p)).filter(g => g.plans.length);
  return h`${gs.map(g => h`<section class="plansec">${gs.length > 1 ? h`<h4>${g.sec.ar} <small>${g.sec.en || ''}</small></h4>` : ''}<div class="planpick">${g.plans.map(p => h`<button type="button" class="pp ${sel === p.id ? 'on' : ''}" data-plan="${p.id}">${p.pop ? h`<span class="pop-t">POPULAR</span>` : ''}<span class="stripe" style="background:${p.color}"></span><span class="pp-en">${p.en}</span><span class="pn">${p.ar}</span><span class="tiny mut">${p.desc || ''}</span><span class="pr">${N.fmt(p.price)} <small>ج.م</small></span></button>`)}</div></section>`)}`;
};
/* a start day is picked while selling only. The end day follows it. */
const startBox = (name, val, min, p, note) => h`<div class="field"><label>Starts <small>يبدأ من</small></label><input class="inp" type="date" ${N.raw(name)} value="${val}" min="${min}"><div class="hint">بيخلص ${N.fd(N.addD(val, p.days - 1), true)}${note ? ' · ' + note : ''}</div></div>`;
const startOk = (v, min) => v && v >= min ? v : min;

/* ---------- JOIN: new member in 3 steps ---------- */
N.join = (pre = {}) => {
  if (!R.can('member_create')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const d = Object.assign({ name: '', ph: '', g: 'm', dob: '', addr: '', job: '', src: '', photo: null, plan: 'm1', start: N.today(), coach: '', ref: null, tags: [] }, pre);
  let step = 1, dupes = [];
  const sh = N.sheet({ title: 'New member', ar: 'عضو جديد في 3 خطوات', wide: true, icon: 'userplus' });
  const steps = () => h`<div class="steps">${[1, 2, 3].map(i => h`<span class="st ${i < step ? 'done' : i === step ? 'on' : ''}"></span>`)}</div><div class="row small mut" style="margin:-10px 0 16px;justify-content:space-between"><span>${['البيانات', 'الباقة', 'الدفع'][step - 1]}</span><span>${step}/3</span></div>`;
  const s1 = () => {
    sh.set(h`${steps()}<form data-f autocomplete="off"><div class="fgrid">
        <div class="field full"><label>Full name <small>الاسم رباعي</small></label><input class="inp" name="name" value="${d.name}" placeholder="مثلاً: محمد أحمد محمود علي" autocomplete="off"></div>
        <div class="field"><label>Mobile <small>رقم التليفون</small></label><input class="inp num" name="ph" value="${d.ph}" inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="off"></div>
        <div class="field"><label>Birth date <small>تاريخ الميلاد</small></label><input class="inp" type="date" name="dob" value="${d.dob}" max="${N.today()}"></div>
        <div class="field full"><label>Address <small>العنوان</small></label><input class="inp" name="addr" value="${d.addr}" autocomplete="off"></div>
        <div class="field"><label>Job <small>الوظيفة</small></label><input class="inp" name="job" value="${d.job}" autocomplete="off"></div>
        <div class="field"><label>Gender <small>رجالة ولا سيدات</small></label><div class="seg" data-g><span class="pill"></span><button type="button" data-v="m" class="${d.g === 'm' ? 'on' : ''}">راجل</button><button type="button" data-v="f" class="${d.g === 'f' ? 'on' : ''}">ست</button></div></div>
      </div>
      <div data-dupe></div></form>`, h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-next>الباقة ${ic('arrow', 's')}</button>`);
    const f = sh.body.querySelector('form');
    f.onsubmit = e => e.preventDefault();
    N.seg(f.querySelector('[data-g]'), v => d.g = v);
    const dupeH = f.querySelector('[data-dupe]');
    const checkDupe = () => {
      dupes = R.dupes(f.ph.value);
      N.set(dupeH, dupes.length ? h`<div class="banner warn" style="margin:14px 0 0">${ic('alert')}<span>فيه عضو مسجّل بنفس الموبايل: <b>${dupes[0].name}</b> #${dupes[0].no}</span><button class="btn sm" data-open="${dupes[0].id}">افتحه بدل كده</button></div>` : '');
      const ob = dupeH.querySelector('[data-open]'); if (ob) ob.onclick = () => { sh.close(); N.go('#/member/' + ob.dataset.open); };
    };
    f.ph.oninput = checkDupe;
    f.querySelectorAll('.inp').forEach(i => i.addEventListener('input', () => i.classList.remove('err')));
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-next]').onclick = () => {
      const name = f.name.value.trim().replace(/\s+/g, ' '), ph = N.normPhone(f.ph.value), addr = f.addr.value.trim(), job = f.job.value.trim(), dob = f.dob.value;
      let bad = false;
      const red = x => { x.classList.add('err'); bad = true; };
      if (name.split(' ').length < 4) red(f.name);
      if (!N.okPhone(ph)) red(f.ph);
      if (!dob || dob > N.today()) red(f.dob);
      if (!addr) red(f.addr);
      if (!job) red(f.job);
      if (bad) { N.toast(name && name.split(' ').length < 4 ? 'اكتب الاسم رباعي، وراجع الخانات الحمرا' : 'راجع الخانات اللي باللون الأحمر', 'bad'); return; }
      if (dupes.length) { N.toast('فيه عضو بنفس البيانات. افتحه أو غيّر الرقم', 'bad'); return; }
      Object.assign(d, { name, ph, dob, addr, job });
      step = 2; s2();
    };
  };
  const s2 = () => {
    const p = R.plan(d.plan);
    const coaches = S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === N.branchId));
    sh.set(h`${steps()}<div class="lbl" style="margin-bottom:10px">Plan <small>اختار الباقة</small></div>
      ${N.planCards(d.plan, p2 => p2.k !== 'pass' && (!p2.tag || d.tags.includes(p2.tag)))}
      <div class="fgrid" style="margin-top:16px">
        ${startBox('name="start"', d.start, N.today(), p)}
        ${p.k === 'pt' ? h`<div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" name="coach">${coaches.map(c => h`<option value="${c.id}" ${d.coach === c.id ? N.raw('selected') : ''}>${R.uname(c.id)} · ${c.sp}</option>`)}</select></div>` : ''}
      </div>
      <div class="banner ac" style="margin-top:14px">${ic('info')}<span>${p.ar}: ${p.n ? N.sess(p.n) + ' في ' : ''}${N.days(p.days)}${p.fz ? ' · تجميد لحد ' + N.days(p.fz) : ''}${p.cls ? ' · شامل الكلاسات' : ''}${p.win ? ' · من ' + N.fmin(p.win[0]) + ' لـ ' + N.fmin(p.win[1]) : ''}${p.br === 'all' ? ' · الفرعين' : ''}</span></div>`,
      h`<button class="btn ghost" data-back>${ic('arrow', 's flip')} رجوع</button><span class="sp"></span><button class="btn pri lg" data-next>الدفع ${ic('arrow', 's')}</button>`);
    sh.body.onclick = e => { const b = e.target.closest('[data-plan]'); if (b) { d.plan = b.dataset.plan; if (R.plan(d.plan).k === 'pt' && !d.coach) d.coach = coaches[0] && coaches[0].id; s2(); } };
    sh.body.querySelector('[name=start]').onchange = e => { d.start = startOk(e.target.value, N.today()); s2(); };
    const c = sh.body.querySelector('[name=coach]'); if (c) c.onchange = () => d.coach = c.value;
    sh.foot.querySelector('[data-back]').onclick = () => { step = 1; s1(); };
    sh.foot.querySelector('[data-next]').onclick = () => { if (R.plan(d.plan).k === 'pt') d.coach = sh.body.querySelector('[name=coach]').value; step = 3; s3(); };
  };
  const s3 = () => {
    const pl = R.plan(d.plan);
    let created = null;
    N.checkout({
      sheet: sh, title: 'New member', wide: true,
      top: () => h`${steps()}<div class="row">${d.photo ? h`<span class="av l"><img src="${d.photo}" alt=""></span>` : N.av({ name: d.name }, 'l')}<div><div class="b" style="font-size:18px">${d.name}</div><div class="mut small">${N.fph(d.ph)} · ${pl.ar} من ${N.fd(d.start)}</div></div><span class="sp"></span><button class="btn ghost sm" data-back>${ic('edit', 's')} تعديل</button></div>`,
      plan: () => d.plan, m: () => null, who: () => d.name + ' (عضو جديد)',
      decorate: lines => lines.forEach(l => { if (l.k === 'sub') { l.start = d.start; if (pl.k === 'pt') { l.coach = d.coach; l.k = 'pt'; } if (pl.k === 'cls') l.k = 'cls'; } }),
      beforeSell: () => {
        created = R.addMember({ name: d.name, ph: d.ph, g: d.g, dob: d.dob, addr: d.addr, job: d.job, src: d.src, photo: d.photo, ref: d.ref, tags: d.tags });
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
N.renew = (m, planId, onDone) => {
  if (!R.can('sell')) return N.toast('مش ضمن صلاحياتك', 'warn');
  const st = R.status(m); const cur = st.sub;
  const last = R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.k !== 'pass').pop();
  let plan = planId || (last ? last.p : 'm1');
  /* what they still have: the running plan, and any plan already bought to follow it */
  const live = R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.k !== 'pass' && x.st === 'ok' && x.e >= N.today() && (x.n == null || (x.u || 0) < x.n));
  const active = live.length > 0;
  const lastEnd = active ? live.map(x => x.e).sort().pop() : null;
  const queued = live.filter(x => x.s > N.today());
  const coaches = S().users.filter(u => u.role === 'coach' && u.on && (!u.b || u.b === N.branchId));
  let mode = active ? 'after' : 'today', from = null, coach = coaches[0] && coaches[0].id;
  /* a PT or class pack sits beside the membership: it never replaces it */
  const isAccess = () => { const p = R.plan(plan); return R.ACCESS.includes(p.k) && p.k !== 'pass'; };
  const upgrading = () => mode === 'now' && active && isAccess();
  /* the first day it may start: after what they already have, or today. PT and class packs run beside the membership, so today. */
  const minStart = () => mode === 'after' && active && isAccess() ? N.addD(lastEnd, 1) : N.today();
  const startOf = () => upgrading() ? N.today() : startOk(from, minStart());
  const credit = () => upgrading() ? N.sum(live, x => R.upgradeCredit(x)) : 0;
  let co = null;
  co = N.checkout({
    title: 'Renew', ar: 'تجديد أو ترقية · ' + m.name, wide: true, icon: 'renew',
    top: () => { const p = R.plan(plan); return h`<div class="row">${N.av(m, 'm')}<div class="grow"><div class="b">${m.name} <span class="mut">#${m.no}</span></div><div class="small mut">${cur ? (R.plan(cur.p) || {}).ar + ' · ' + st.ar + (cur.e ? ' · لحد ' + N.fd(cur.e) : '') : 'مفيش اشتراك قبل كده'}</div></div>${N.stp(st)}</div>
      ${queued.length && isAccess() ? h`<div class="banner warn" style="margin:12px 0 0">${ic('alert')}<span>عنده اشتراك متجدد بالفعل من ${N.fd(queued[0].s)} لحد ${N.fd(lastEnd)}. اتأكد إنك مش بتجدد مرتين</span></div>` : ''}
      <div class="lbl" style="margin:16px 0 10px">Plan <small>الباقة</small></div>${N.planCards(plan, p2 => (p2.k !== 'pass' && (!p2.tag || (m.tags || []).includes(p2.tag))) || p2.id === plan)}
      ${active && isAccess() ? h`<div class="lbl" style="margin:16px 0 8px">Start <small>يبدأ إمتى</small></div><div class="seg" data-mode><span class="pill"></span><button type="button" data-v="after" class="${mode === 'after' ? 'on' : ''}">بعد ما الحالي يخلص</button><button type="button" data-v="now" class="${mode === 'now' ? 'on' : ''}">النهارده (ترقية)</button></div>
        ${mode === 'now' ? h`<div class="banner ac" style="margin:10px 0 0">${ic('info')}<span>الباقي من اشتراكه الحالي بيتحسب رصيد ${N.mt(credit())} ويتقفل النهارده</span></div>` : ''}` : ''}
      <div class="fgrid" style="margin-top:14px">${upgrading() ? h`<div class="field"><label>Ends <small>بيخلص</small></label><div class="b">${N.fd(N.addD(N.today(), p.days - 1), true)}</div></div>` : startBox('data-from', startOf(), minStart(), p)}
      ${p.k === 'pt' ? h`<div class="field"><label>Coach <small>الكابتن</small></label><select class="inp" data-coach>${coaches.map(c => h`<option value="${c.id}" ${coach === c.id ? N.raw('selected') : ''}>${R.uname(c.id)} · ${c.sp}</option>`)}</select></div>` : ''}</div>`; },
    plan: () => plan, m: () => m,
    lines: () => credit() ? [{ k: 'credit', d: 'رصيد الاشتراك الحالي', q: 1, p: -credit(), t: -credit() }] : [],
    validate: () => upgrading() && credit() > R.plan(plan).price ? 'رصيده الباقي أكبر من سعر الباقة دي. اختار باقة أغلى، أو خليها تبدأ بعد ما الحالي يخلص' : null,
    decorate: lines => { const p = R.plan(plan); lines.forEach(l => { if (l.k === 'sub') { l.start = startOf(); if (p.k === 'pt') { l.k = 'pt'; l.coach = coach; } if (p.k === 'cls') l.k = 'cls'; if (credit()) l.credit = credit(); } }); },
    after: res => {
      if (upgrading()) { const why = 'ترقية لـ ' + R.plan(plan).ar + ' برصيد ' + N.mt(credit()), nw = res.subs[0] && res.subs[0].id; live.forEach(x => R.closeForUpgrade(x, why, nw)); }
      onDone && onDone();
    },
    get done() { return { checkin: isAccess() && startOf() === N.today() && (!active || upgrading()) }; },
    onRecalc: () => {
      const b = co && co.sh.body;
      if (!b) return;
      b.onclick = e => { const x = e.target.closest('[data-plan]'); if (x) { plan = x.dataset.plan; co.recalc(); } };
      const sg = b.querySelector('[data-mode]'); if (sg) N.seg(sg, v => { mode = v; from = null; co.recalc(); });
      const fr = b.querySelector('[data-from]'); if (fr) fr.onchange = () => { from = startOk(fr.value, minStart()); co.recalc(); };
      const cs = b.querySelector('[data-coach]'); if (cs) cs.onchange = () => { coach = cs.value; };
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
    h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('check')}<span>حصّل ${N.mt(bal.due)}</span></button>`);
  const pay = N.payPanel(sh.body.querySelector('[data-pay]'), () => bal.due, { collect: true, onChange: paid => { const b = sh.foot.querySelector('[data-go] span'); if (b) b.textContent = paid ? 'حصّل ' + N.mt(paid) : 'حصّل'; } });
  sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
  sh.foot.querySelector('[data-go]').onclick = async () => {
    const p = pay.get(); if (!p.paid) return N.toast('اكتب المبلغ', 'bad');
    for (const x of p.pays) R.collect(m, x.a, x.mt);
    sh.close(); N.toast('اتحصّل ' + N.mt(p.paid) + ' من ' + m.name, 'ok'); N.refresh(true);
  };
};

/* ---------- freeze ---------- */
N.freezeFlow = (m, onDone) => {
  const st = R.status(m), sub = st.sub;
  if (!sub || !['active', 'expiring', 'future'].includes(st.k)) return N.toast('مفيش اشتراك شغّال يتجمّد', 'warn');
  const fi = R.freezeInfo(sub), rules = S().settings.rules;
  const first = sub.s > N.today() ? sub.s : N.today();
  let days = Math.min(14, Math.max(rules.freezeMin, fi.leftDays || 7)), from = first, why = '';
  const sh = N.sheet({ title: 'Freeze', ar: 'تجميد الاشتراك · ' + m.name, icon: 'snow' });
  const draw = () => {
    const over = days > fi.leftDays || fi.leftTimes <= 0;
    sh.set(h`<div class="grid g3" style="gap:10px">
      <div class="card pad sunk"><div class="tiny mut">مسموح في الباقة</div><b class="num" style="font-size:20px">${fi.maxDays}</b> <span class="small mut">يوم على ${fi.maxTimes} مرات</span></div>
      <div class="card pad sunk"><div class="tiny mut">اتستخدم</div><b class="num" style="font-size:20px">${fi.used}</b> <span class="small mut">يوم · ${fi.times} مرات</span></div>
      <div class="card pad sunk"><div class="tiny mut">فاضل</div><b class="num" style="font-size:20px;color:${fi.leftDays ? 'var(--ok)' : 'var(--bad)'}">${fi.leftDays}</b> <span class="small mut">يوم</span></div></div>
      <div class="fgrid" style="margin-top:16px"><div class="field"><label>From <small>من يوم</small></label><input class="inp" type="date" data-from value="${from}" min="${first}" max="${sub.e}"></div>
      <div class="field"><label>Days <small>كام يوم (أقل حاجة ${rules.freezeMin})</small></label><input class="inp num" data-days inputmode="numeric" value="${days}"><div class="chips" style="margin-top:6px">${[7, 14, 21, 30].map(x => h`<button type="button" class="chip ${days === x ? 'on' : ''}" data-d="${x}">${x}</button>`)}</div></div>
      <div class="field full"><label>Reason <small>السبب</small></label><input class="inp" data-why value="${why}" placeholder="سفر، إصابة، امتحانات"><div class="chips" style="margin-top:6px">${['سفر', 'إصابة', 'امتحانات', 'شغل', 'ظرف عائلي'].map(x => h`<button type="button" class="chip" data-w="${x}">${x}</button>`)}</div></div></div>
      <div class="tl" style="margin-top:18px"><div class="ti vio"><b>التجميد</b><div class="small mut">${N.fd(from)} ← ${N.fd(N.addD(from, days - 1))}</div></div><div class="ti ok"><b>يرجع يكمل</b><div class="small mut">${N.fd(N.addD(from, days))}</div></div><div class="ti"><b>الاشتراك يخلص</b><div class="small mut">${N.fd(sub.e)} ← <b>${N.fd(N.addD(sub.e, days))}</b></div></div></div>
      ${over ? h`<div class="banner warn">${ic('shield')}<span>ده أكتر من المسموح في الباقة. محتاج موافقة مدير</span></div>` : ''}`,
      h`<button class="btn ghost" data-x2>إلغاء</button><span class="sp"></span><button class="btn pri lg" data-go>${ic('snow')} جمّد ${N.days(days)}</button>`);
    const b = sh.body;
    b.querySelector('[data-from]').onchange = e => { from = e.target.value && e.target.value >= first ? e.target.value : first; draw(); };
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
      N.refresh(true); onDone && onDone();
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

/* ---------- photo, card ---------- */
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
/* the owner only, signed in as themself. The system says what is left by what was used; the owner types what goes back. */
N.cancelFlow = (m, subId) => {
  if (!R.can('refund')) return N.toast('استرجاع الاشتراك للمالك بس', 'warn');
  const list = R.refundable(m); if (!list.length) return N.toast('مفيش اشتراك شغّال يترجع', 'warn');
  const cur = R.status(m).sub;
  let sub = list.find(x => x.id === subId) || list.find(x => cur && x.id === cur.id) || list[0], mt = 'cash', why = '', amt = '';
  const sh = N.sheet({ title: 'Refund', ar: 'استرجاع اشتراك · ' + m.name, icon: 'receipt' });
  const unit = (q, n) => q.by === 'sess' ? N.sess(n) : N.days(n);
  const draw = () => {
    const q = R.refundQuote(sub), p = R.plan(sub.p) || {};
    sh.set(h`${list.length > 1 ? h`<div class="field" style="margin-bottom:14px"><label>Which one <small>أنهي اشتراك</small></label><select class="inp" data-sub>${list.map(x => h`<option value="${x.id}" ${x.id === sub.id ? N.raw('selected') : ''}>${(R.plan(x.p) || {}).ar} · ${N.fd(x.s)} لـ ${N.fd(x.e)}</option>`)}</select></div>` : ''}
      <div class="sum" data-q><div class="r"><span>${p.ar} · سعره</span><span class="v">${N.fmt(q.price)}</span></div>
        <div class="r"><span>استهلك ${unit(q, q.used)} من ${N.fmt(q.all)}</span><span class="v">-${N.fmt(q.eaten)}</span></div>
        ${q.owed ? h`<div class="r"><span>لسه ما دفعهوش</span><span class="v">-${N.fmt(q.owed)}</span></div>` : ''}
        <div class="r tot"><span>المفروض يرجع</span><span class="v">${N.fmt(q.suggest)} ج.م</span></div></div>
      <div class="hint">اتدفع في فاتورته ${N.mt(q.net)}، ومينفعش يرجع أكتر منها${q.used < q.all ? '. فاضل له ' + unit(q, q.left) : ''}</div>
      <div class="fgrid" style="margin-top:14px"><div class="field"><label>Refund <small>اكتب المبلغ اللي هيرجع</small></label><input class="inp num" data-a value="${amt}" placeholder="0" inputmode="numeric"></div><div class="field"><label>Method <small>إزاي</small></label><select class="inp" data-mt>${Object.entries(R.METHODS).map(([k, v]) => h`<option value="${k}" ${k === mt ? N.raw('selected') : ''}>${v[1]}</option>`)}</select></div>
      <div class="field full"><label>Reason <small>السبب</small></label><input class="inp" data-why value="${why}" placeholder="مثلاً: نقل سكن، ظرف صحي"></div></div>`,
      h`<button class="btn ghost" data-x2>رجوع</button><span class="sp"></span><button class="btn bad" data-go>${ic('receipt', 's')} الغِ الاشتراك واسترجع</button>`);
    const $ = s => sh.body.querySelector(s);
    const pick = $('[data-sub]'); if (pick) pick.onchange = () => { sub = list.find(x => x.id === pick.value); amt = ''; draw(); };
    $('[data-a]').oninput = e => { amt = e.target.value; }; $('[data-mt]').onchange = e => { mt = e.target.value; }; $('[data-why]').oninput = e => { why = e.target.value; };
    sh.foot.querySelector('[data-x2]').onclick = () => sh.close();
    sh.foot.querySelector('[data-go]').onclick = async () => {
      const raw = String(amt).trim(), a = Math.round(+raw);
      if (!raw || !(a >= 0)) return N.toast('اكتب المبلغ اللي هيرجع. لو مفيش اكتب 0', 'bad');
      if (a > q.net) return N.toast('أكبر من اللي اتدفع (' + N.mt(q.net) + ')', 'bad');
      if (!why.trim()) return N.toast('اكتب السبب', 'bad');
      const ap = await N.approve('refund', 'إلغاء ' + p.ar + ' لـ ' + m.name + ' واسترجاع ' + N.mt(a), { force: true }); if (!ap) return;
      R.cancelSub(sub, a, mt, why.trim(), ap.ok || ap.by); sh.close(); N.toast('الاشتراك اتلغى' + (a ? ' واترجع ' + N.mt(a) : ''), 'ok'); N.refresh(true);
    };
  };
  draw();
};
N.extendFlow = async m => {
  if (!R.can('extend')) return N.toast('مد الاشتراك للمالك والمدير بس', 'warn');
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
    validate: () => { if (!d.name.trim()) return 'اكتب الاسم'; if (!N.okPhone(d.ph)) return 'رقم الموبايل مش مظبوط'; if (existing && ['active', 'expiring'].includes(R.status(existing).k)) return existing.name.split(' ')[0] + ' اشتراكه شغّال. سجّل دخوله على طول من غير تذكرة'; },
    beforeSell: () => existing || R.addMember({ name: d.name.trim(), ph: N.normPhone(d.ph), g: d.g, src: 'walkin', tags: ['day'] }),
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

/* ---------- guest visit ---------- */
N.guestFlow = async m => {
  const sub = R.status(m).sub;
  if (!sub || !(sub.g > 0)) return N.toast('مفيش زيارات ضيوف في باقته. ممكن تبيع تذكرة يوم', 'warn', { l: 'تذكرة يوم', fn: () => N.dayPass() });
  const name = await N.ask({ title: 'Guest visit', text: 'فاضل له ' + sub.g + ' زيارات ضيوف', label: 'اسم الضيف' }); if (!name) return;
  const ph = await N.ask({ title: 'Guest mobile', label: 'موبايل الضيف', type: 'tel', ph: '01xxxxxxxxx' }); if (!ph || !N.okPhone(ph)) return N.toast('رقم مش مظبوط', 'bad');
  N.tx(s => {
    const x = s.subs.find(y => y.id === sub.id); x.g--;
    s.ins.push({ id: N.uid('i'), m: null, gn: name, gph: N.normPhone(ph), host: m.id, t: N.now(), b: N.branchId, by: N.me.id });
    N.audit.add(s, 'guest', 'member', m.id, m.name + ' دخّل ضيف: ' + name + ' · ' + N.normPhone(ph));
  });
  N.toast(name + ' دخل ضيف على ' + m.name + '', 'ok'); N.refresh(true);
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
    <div class="field"><label>Address <small>العنوان</small></label><input class="inp" name="addr" value="${m.addr || ''}"></div><div class="field"><label>Job <small>الوظيفة</small></label><input class="inp" name="job" value="${m.job || ''}"></div>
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
    const patch = { name: f.name.value.trim(), ph, ph2: N.normPhone(f.ph2.value) || null, dob: f.dob.value || null, nid: nid || null, addr: f.addr.value.trim() || null, job: f.job.value.trim() || null, med: f.med.value.trim() || null, em: { n: f.emn.value.trim(), p: N.normPhone(f.emp.value) }, tags: N.$$('[name=tag]:checked', f).map(x => x.value) };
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
    { l: 'ضيف معاه', icon: 'userplus', fn: () => N.guestFlow(m) },
    '-',
    { l: 'تعديل البيانات', icon: 'edit', fn: () => N.editFlow(m) },
    { l: 'صورة جديدة', icon: 'camera', fn: () => N.photoFlow(m) },
    { l: 'كارت العضوية', icon: 'idcard', fn: () => N.cardFlow(m) },
    { l: 'بدل فاقد للكارت', icon: 'idcard', fn: () => N.cardFlow(m, true) },
    '-',
    { l: 'نقل الاشتراك', icon: 'swap', fn: () => N.transferFlow(m) },
    R.can('extend') ? { l: 'مد الاشتراك', icon: 'calendar', fn: () => N.extendFlow(m) } : null,
    R.can('refund') ? { l: 'استرجاع الاشتراك', icon: 'receipt', tone: 'bad', fn: () => N.cancelFlow(m) } : null,
    { l: m.ban ? 'شيل الإيقاف' : 'إيقاف العضو', icon: 'ban', tone: 'bad', fn: () => N.banFlow(m) },
  ].filter(Boolean));
};
N.fix = async (fx, m, ev) => {
  if (!fx) return;
  const a = fx.a;
  if (a === 'renew') return N.renew(m);
  if (a === 'pay') return N.payDebt(m);
  if (a === 'unfreeze') return N.unfreezeFlow(m);
  if (a === 'photo') return N.photoFlow(m);
  if (a === 'reqs') return N.go('#/requests');
  if (a === 'checkout') { R.checkout(fx.id); N.toast('اتسجّل خروجه', 'ok'); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'startnow') { const ap = await N.approve('extend', 'بدء اشتراك ' + m.name + ' النهارده'); if (!ap) return; R.startNow(ev.sub); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'restore') { const ap = await N.approve('member_edit', 'رجوع ' + m.name + ' من الأرشيف'); if (!ap) return; R.editMember(m, { arch: false }, 'member.restore'); return N.deskOpen && N.deskOpen(R.mem(m.id)); }
  if (a === 'override') { const r = await N.override(m, ev); if (r) N.deskDone && N.deskDone(R.mem(m.id), r); }
};
})();
