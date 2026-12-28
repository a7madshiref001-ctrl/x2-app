/* X2 activity — who did what, when and from where. Reads the tamper-proof log; nothing here can change it. */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, ic = N.icon;
const S = () => ST.S;

/* labels for every logged action. Sections that were removed keep theirs, so old lines stay readable. */
N.AUDIT = {
  checkin: 'دخول عضو', 'checkin.override': 'دخول استثنائي', 'checkin.undo': 'إلغاء دخول', checkout: 'خروج عضو', guest: 'دخول ضيف', 'scan.reject': 'كود مرفوض', 'gate.deny': 'البوابة منعت دخول', 'gate.pair': 'تشغيل البوابة', 'gate.unpair': 'إيقاف البوابة', 'gate.cam': 'تشغيل كاميرا الدخول',
  sale: 'بيع', 'debt.collect': 'تحصيل متأخرات', refund: 'استرجاع فلوس', 'invoice.void': 'إلغاء فاتورة', 'discount.approved': 'خصم بموافقة', 'discount.set': 'الخصومات الجاهزة', 'shift.open': 'فتح وردية', 'shift.close': 'قفل وردية', 'drawer.view': 'كشف الدرج', 'day.close': 'قفل اليوم', 'day.view': 'كشف إيراد يوم', 'cash.in': 'إدخال للدرج', 'cash.out': 'صرف من الدرج', expense: 'مصروف', payroll: 'سلفة موظف', 'payroll.adv': 'سلفة موظف', 'payroll.bonus': 'حافز لموظف', 'payroll.ded': 'خصم من مرتب', 'payroll.del': 'إلغاء حافز أو خصم أو سلفة', 'payroll.set': 'تعديل مرتب', 'payroll.pay': 'صرف مرتب', 'payroll.undo': 'إلغاء صرف مرتب',
  'member.add': 'عضو جديد', 'member.edit': 'تعديل بيانات عضو', 'member.photo': 'صورة عضو', 'member.waiver': 'إقرار السلامة', 'member.ban': 'إيقاف عضو', 'member.unban': 'رفع إيقاف', 'member.note': 'ملاحظة على عضو', 'member.restore': 'رجوع عضو من الأرشيف', 'member.appcode': 'كود أبلكيشن لعضو', 'member.weight': 'وزن من الأبلكيشن', 'card.reissue': 'بدل فاقد كارت',
  freeze: 'تجميد', unfreeze: 'فك تجميد', extend: 'تمديد', 'sub.start': 'بدء اشتراك', upgrade: 'ترقية', transfer: 'نقل اشتراك', 'sub.cancel': 'إلغاء اشتراك',
  'class.book': 'حجز كلاس', 'class.wait': 'انتظار كلاس', 'class.cancel': 'إلغاء حجز', 'class.late': 'إلغاء حجز متأخر', 'class.came': 'حضور كلاس', 'class.noshow': 'غياب كلاس', 'class.cancelled': 'إلغاء كلاس يوم', 'class.add': 'كلاس جديد في الجدول', 'class.edit': 'تعديل كلاس', 'class.del': 'شيل كلاس من الجدول', 'classtype.add': 'نوع كلاس جديد', 'classtype.edit': 'تعديل نوع كلاس', 'classtype.del': 'شيل نوع كلاس',
  'pt.book': 'حجز برايفت', 'pt.done': 'حصة برايفت اتعملت', 'pt.noshow': 'غياب برايفت', 'pt.cancel': 'إلغاء برايفت', 'meas.add': 'قياس', 'program.assign': 'برنامج تمرين لعضو', 'program.template': 'برنامج جاهز', 'workout.log': 'تمرين اتسجل',
  'request.new': 'طلب من الأبلكيشن', 'request.done': 'طلب اتنفذ', 'request.no': 'طلب اترفض', 'request.mismatch': 'طلب سعره مش مطابق', 'wa.sent': 'رسالة واتساب', 'template.edit': 'تعديل قالب رسالة', 'task.add': 'مهمة جديدة', 'task.done': 'مهمة خلصت',
  'staff.add': 'موظف جديد', 'staff.pin': 'تغيير PIN', 'cloud.device': 'حساب جهاز اتشال', 'pay.bank': 'تحويل وصل البنك', 'class.back': 'كلاس رجع', 'svc.set': 'سعر الساونا والجاكوزي', 'svc.coach': 'تغيير كابتن بيعة ساونا أو جاكوزي', 'staff.toggle': 'إيقاف أو تشغيل موظف', 'staff.appcode': 'كود أبلكيشن لموظف', 'perm.change': 'تغيير صلاحية', 'clock.in': 'حضور موظف', 'clock.out': 'انصراف موظف',
  settings: 'تغيير في الإعدادات', 'plan.price': 'تغيير سعر', 'plan.edit': 'تعديل باقة', 'plan.add': 'باقة جديدة', 'plan.sections': 'أقسام الباقات', 'plan.order': 'ترتيب الباقات', 'promo.add': 'كود خصم جديد', 'promo.toggle': 'تشغيل أو إيقاف كود خصم',
  login: 'دخول موظف', 'login.fail': 'PIN غلط', 'login.locked': 'قفل بعد محاولات', logout: 'خروج موظف', unlock: 'فتح الشاشة', lock: 'قفل الشاشة', 'lock.idle': 'قفل تلقائي', 'lock.all': 'قفل طوارئ', approval: 'موافقة مدير', export: 'تصدير بيانات', backup: 'نسخة احتياطية', restore: 'استرجاع نسخة', 'system.seed': 'تجهيز السيستم', 'clock.warn': 'تحذير الساعة',
  'stock.adjust': 'جرد', 'stock.in': 'وارد', 'price.change': 'سعر منتج', 'lead.add': 'عميل محتمل', 'lead.stage': 'مرحلة عميل', 'lead.won': 'عميل اشترك', 'lead.trial': 'يوم تجربة', 'locker.free': 'تفضية لوكر', 'locker.broken': 'لوكر عطلان', 'locker.fixed': 'لوكر اتصلح',
};
N.auditLabel = a => N.AUDIT[a] || (a.startsWith('equipment') ? 'صيانة' : a);
N.auditSens = e => !!e.ok || !!(e.a === 'shift.close' && e.x && e.x.var) || /override|void|refund|cancelled|sub\.cancel|ban|export|perm|restore|backup|login\.(fail|locked)|lock\.all|settings|price|^svc\.|approval|discount|cash\.out|scan\.reject|staff|extend|transfer|payroll|mismatch|^plan\.|^promo\.|class\.(add|edit|del)|classtype|checkin\.undo|clock\.warn/.test(e.a);

const CATS = [
  ['money', 'Money', 'الفلوس', /^(sale|debt|refund|invoice|discount|shift|drawer|day|cash|expense|payroll|stock|price|svc)/],
  ['members', 'Members', 'الأعضاء والاشتراكات', /^(member|card|freeze|unfreeze|extend|sub\.|upgrade|transfer|lead|locker)/],
  ['door', 'Entry', 'الدخول والخروج', /^(checkin|checkout|guest|scan|gate)/],
  ['classes', 'Classes & PT', 'الكلاسات والبرايفت', /^(class|pt\.|meas|program|workout)/],
  ['control', 'Settings & staff', 'الإعدادات والموظفين', /^(settings|plan\.|promo\.|perm|staff|template|equipment|backup|restore|export|system)/],
  ['msgs', 'Requests', 'الطلبات والرسايل', /^(request|wa\.|task)/],
  ['sign', 'Sign-ins', 'دخول الموظفين', /^(login|logout|lock|unlock|clock|approval)/],
];
const catOf = a => (CATS.find(c => c[3].test(a)) || ['control'])[0];
const ICON = { money: 'cash', members: 'users', door: 'in', classes: 'zap', control: 'settings', msgs: 'phone', sign: 'lock' };

/* a coach's own phone keeps its log to itself, so what coaches do from the X2 app is read from the records they touched */
const fromPhones = (from, to) => {
  const s = S(), out = [], seen = new Map();
  s.audit.forEach(e => { if (e.at >= from - 6000 && e.at <= to + 6000) { const k = e.a + '|' + e.id; (seen.get(k) || seen.set(k, []).get(k)).push(e.at); } });
  const has = (a, id, at) => (seen.get(a + '|' + id) || []).some(t => Math.abs(t - at) < 5000);
  const coach = id => (R.user(id) || {}).role === 'coach';
  const add = (at, u, a, id, d) => { if (at >= from && at <= to && coach(u) && !has(a, id, at)) out.push({ at, u, a, t: 'member', id, d, phone: true }); };
  const nm = id => (R.mem(id) || {}).name || '';
  s.pt.forEach(x => { if (x.done && (x.st === 'done' || x.st === 'no')) add(x.done, x.by, x.st === 'done' ? 'pt.done' : 'pt.noshow', x.m, nm(x.m)); });
  s.meas.forEach(x => add(x.at, x.by, 'meas.add', x.m, nm(x.m) + ' · ' + x.w + ' كجم'));
  s.progs.forEach(x => add(x.at, x.coach, 'program.assign', x.m, nm(x.m) + ' · ' + x.name));
  s.members.forEach(m => (m.notes || []).forEach(n => add(n.at, n.u, 'member.note', m.id, m.name)));
  return out;
};
/* the drawer empties itself at midnight, so that line is worked out too (two months back at most) */
const midnights = (from, to) => {
  const out = [], pays = S().pays, first = pays.reduce((m, p) => Math.min(m, p.at), Infinity);
  for (let dk = N.dk(Math.min(to, N.now())), i = 0; i < 60; i++, dk = N.addD(dk, -1)) {
    const at = N.parse(dk); if (at < from || at <= first) break; if (at > to) continue;
    S().branches.forEach(b => { const x = R.dayClose(b.id, N.addD(dk, -1)); if (x.n || x.drawer) out.push({ at, u: 'sys', a: 'day.close', t: 'day', id: null, d: N.fd(x.dk) + ' · إيراد ' + N.mt(x.total) + ' · اتسحب من الدرج ' + N.mt(x.drawer) }); });
  }
  return out;
};
N.trail = (from, to) => S().audit.filter(e => e.at >= from && e.at <= to).concat(fromPhones(from, to), midnights(from, to)).sort(N.by('at', -1));

/* devices: every sign-in line says which device it was, so the lines written on it can be named */
const devices = () => { const m = new Map(); S().audit.forEach(e => { if (e.dv && (e.a === 'login' || e.a === 'unlock')) { const t = String(e.d).split(' · '); if (t.length > 1) m.set(e.dv, t[t.length - 1]); } }); return m; };
const devName = (e, D) => e.phone ? 'موبايل الكابتن' : e.u === 'app' ? 'موبايل العضو' : !e.dv || e.dv === '-' ? '' : (D.get(e.dv) || 'جهاز') + ' ' + String(e.dv).slice(-3) + (e.dv === N.audit.dv() ? ' (الجهاز ده)' : '');

/* before / after, in words */
const F = { sal: 'المرتب الأساسي', ptPct: 'نسبة البرايفت %', salePct: 'عمولة البيع %', name: 'الاسم', ph: 'الموبايل', ph2: 'رقم تاني', dob: 'تاريخ الميلاد', nid: 'الرقم القومي', addr: 'العنوان', job: 'الوظيفة', med: 'ملاحظة طبية', em: 'رقم الطوارئ', tags: 'التصنيفات', goal: 'الهدف', ban: 'الإيقاف', arch: 'الأرشيف', card: 'رقم الكارت', g: 'النوع', notes: 'الملاحظات',
  c: 'الكلاس', dw: 'اليوم', tm: 'الساعة', dur: 'المدة', coach: 'الكابتن', cap: 'العدد', fl: 'الدور', room: 'المكان', ar: 'الاسم', en: 'الاسم الإنجليزي', color: 'اللون', img: 'الصورة',
  price: 'السعر', days: 'المدة بالأيام', n: 'عدد الحصص', fz: 'أيام التجميد', fzn: 'مرات التجميد', guests: 'زيارات الضيوف', desc: 'الوصف', cls: 'شامل الكلاسات', br: 'الفروع', on: 'متاحة', k: 'النوع', v: 'القيمة', t: 'النص' };
const val = (k, v, e) => {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return 'فاضي';
  if (['ph', 'ph2'].includes(k)) return R.can('member_phone') ? N.fph(v) : N.mph(v);
  if (k === 'em') return [v.n, v.p ? (R.can('member_phone') ? N.fph(v.p) : N.mph(v.p)) : ''].filter(Boolean).join(' · ') || 'فاضي';
  if (k === 'med') return !R.can('member_medical') || (e.t === 'member' && R.private(R.mem(e.id))) ? 'مخفية' : v;
  if (k === 'nid') return '•••• ' + String(v).slice(-4);
  if (k === 'c') return (R.cls(v) || {}).ar || v;
  if (k === 'dw') return N.WD[v];
  if (k === 'tm') return N.fmin(v);
  if (k === 'dur') return v + ' دقيقة';
  if (k === 'coach') return R.uname(v);
  if (k === 'fl') return R.floor(v).ar;
  if (k === 'dob') return N.fd(v, true);
  if (typeof v === 'boolean') return v ? 'أيوه' : 'لأ';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};
const memOf = e => e.t === 'member' ? R.mem(e.id) : e.t === 'invoice' ? R.mem((R.ix().inv.get(e.id) || {}).m) : null;
const recName = e => { const m = memOf(e); return m ? m.name : e.t === 'user' ? R.uname(e.id) : e.t === 'class' ? ((R.cls((R.slot(e.id) || {}).c) || {}).ar || '') : e.t === 'classtype' ? ((R.cls(e.id) || {}).ar || '') : ''; };

const detail = e => {
  const D = devices(), x = e.x || {}, m = memOf(e), inv = e.t === 'invoice' && R.ix().inv.get(e.id);
  const keys = [...new Set([...Object.keys(x.before || {}), ...Object.keys(x.after || {})])];
  const row = (l, v) => h`<div class="r"><span class="mut2">${l}</span><span class="b" style="text-align:end">${v}</span></div>`;
  const sh = N.sheet({ title: 'Details', ar: N.auditLabel(e.a), icon: ICON[catOf(e.a)] });
  sh.set(h`<div class="row">${R.user(e.u) ? N.av(R.user(e.u), 'l') : h`<span class="av l">${ic(ICON[catOf(e.a)])}</span>`}<div class="grow"><div class="small mut">اللي عملها</div><b style="font-size:19px">${R.uname(e.u)}</b>${R.user(e.u) ? h`<div class="small mut2">${R.ROLES[R.user(e.u).role].ar}</div>` : ''}</div></div>
    <div class="sum" style="margin-top:16px">${row('العملية', N.auditLabel(e.a))}${e.d ? row('التفاصيل', e.d) : ''}${row('الوقت', N.WD[new Date(e.at).getDay()] + ' ' + N.fdt(e.at))}${e.ok ? row('وافق عليها', R.uname(e.ok)) : ''}${devName(e, D) ? row('من فين', devName(e, D)) : ''}${e.i ? row('رقمها في السجل', h`<span class="num">${e.i}</span> <span class="tiny mut en">${(e.h || '').slice(0, 10)}</span>`) : ''}</div>
    ${keys.length ? h`<div class="sec-t">WHAT CHANGED · اللي اتغيّر</div><div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>كان</th>${x.after ? h`<th>بقى</th>` : ''}</tr></thead><tbody>${keys.map(k => h`<tr><td class="b">${F[k] || k}</td><td class="mut2">${val(k, (x.before || {})[k], e)}</td>${x.after ? h`<td class="b">${val(k, x.after[k], e)}</td>` : ''}</tr>`)}</tbody></table></div></div>` : ''}`,
    h`${m ? h`<a class="btn" href="#/member/${m.id}" data-go>${ic('user', 's')} ملف العضو</a>` : ''}${inv ? h`<button class="btn" data-inv>${ic('receipt', 's')} الفاتورة</button>` : ''}<span class="sp"></span>${e.id && !['role', 'settings', 'report', 'system'].includes(e.t) ? h`<button class="btn pri" data-rec>${ic('history', 's')} كل اللي حصل عليه</button>` : ''}`);
  sh.foot.onclick = ev => {
    if (ev.target.closest('[data-go]')) sh.close();
    if (ev.target.closest('[data-inv]')) N.invMenu(ev.target.closest('[data-inv]'), inv);
    if (ev.target.closest('[data-rec]')) { sh.close(); N.go('#/activity?r=all&id=' + encodeURIComponent(m ? m.id : e.id)); }
  };
};

N.views.activity = {
  title: 'Activity', perm: 'security',
  live() { if (N._act) N._act(); },
  render(el, a, q) {
    const f = { r: ['today', 'yday', 'w', 'mo', 'all'].includes(q.r) ? q.r : 'today', day: '', u: q.u || '', c: q.c || '', q: '', sens: q.s === '1', id: q.id || '' };
    let lim = 100, L = [];
    const RNG = [['today', 'النهارده'], ['yday', 'امبارح'], ['w', '7 أيام'], ['mo', '30 يوم'], ['all', 'الكل']];
    const span = () => {
      const st = N.bdStart(), now = N.now() + N.MIN;
      if (f.day) { const t = N.parse(f.day) + N.dayStart * N.HOUR; return [t, t + N.DAY - 1]; }
      return { today: [st, now], yday: [st - N.DAY, st - 1], w: [st - 6 * N.DAY, now], mo: [st - 29 * N.DAY, now], all: [0, now] }[f.r];
    };
    const norm = s => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
    N.set(el, h`${N.ph('Activity', 'سجل الحركة · مين عمل إيه وإمتى', h`<button class="btn" data-csv>${ic('download', 's')} CSV</button>`)}
      ${f.id ? h`<div class="banner ac">${ic('history')}<span class="grow">كل اللي حصل على <b>${(R.mem(f.id) || {}).name || recName(S().audit.find(e => e.id === f.id) || {}) || 'السجل ده'}</b></span><a class="btn sm" href="#/activity">رجوع لكل الحركة</a></div>` : ''}
      <div class="row w" style="gap:10px"><div class="seg" id="ar"><span class="pill"></span>${RNG.map(x => h`<button data-v="${x[0]}" class="${x[0] === f.r ? 'on' : ''}">${x[1]}</button>`)}</div><label class="row small b" style="gap:8px">يوم معيّن <input type="date" class="inp" id="ad" data-live="1" max="${N.today()}" style="width:auto;min-height:40px"></label></div>
      <div class="ppl" id="ap"></div>
      <div class="card" style="margin-top:14px"><div class="card-b col" style="gap:12px;border-bottom:1px solid var(--line)">
        <div class="row w"><div class="inp-ic grow" style="min-width:200px">${ic('search', 's')}<input class="inp" id="aq" placeholder="اسم عضو، رقم فاتورة، أو أي كلمة" data-live="1"></div><label class="row small b" style="gap:8px"><span class="sw"><input type="checkbox" id="as" data-live="1" ${f.sens ? N.raw('checked') : ''}><span></span></span>الحساس بس</label></div>
        <div class="chips scroll" id="ac"><button class="chip" data-c="">الكل</button>${CATS.map(c => h`<button class="chip" data-c="${c[0]}">${c[2]}</button>`)}</div></div>
        <div id="al"></div></div>`);
    const draw = () => {
      if (!el.querySelector('#al')) return;
      const [from, to] = span(), D = devices();
      let B = N.trail(from, to);
      if (f.id) B = B.filter(e => e.id === f.id || (memOf(e) || {}).id === f.id);
      const per = new Map(); B.forEach(e => { const p = per.get(e.u) || { n: 0, s: 0 }; p.n++; if (N.auditSens(e)) p.s++; per.set(e.u, p); });
      if (f.u && !per.has(f.u)) per.set(f.u, { n: 0, s: 0 });
      const who = [...per.entries()].sort((x, y) => (!!R.user(y[0]) - !!R.user(x[0])) || y[1].n - x[1].n);
      N.set(el.querySelector('#ap'), h`<button class="pp ${f.u ? '' : 'on'}" data-u=""><span class="av s">${ic('users', 's')}</span><span class="grow"><b>كل الناس</b><small>${N.fmt(B.length)} حركة</small></span></button>${who.map(([u, p]) => h`<button class="pp ${f.u === u ? 'on' : ''}" data-u="${u}">${R.user(u) ? N.av(R.user(u), 's') : h`<span class="av s">${ic(u === 'app' ? 'phone' : u === 'gate' ? 'door' : 'settings', 's')}</span>`}<span class="grow"><b>${u === 'app' ? 'الأعضاء من الأبلكيشن' : R.uname(u)}</b><small>${N.fmt(p.n)} حركة${p.s ? h` · <i>${N.fmt(p.s)} حساسة</i>` : ''}</small></span></button>`)}`);
      N.$$('[data-c]', el).forEach(x => x.classList.toggle('on', x.dataset.c === f.c));
      const nq = norm(f.q);
      L = B.filter(e => (!f.u || e.u === f.u || e.ok === f.u) && (!f.c || catOf(e.a) === f.c) && (!f.sens || N.auditSens(e)) && (!nq || norm(e.d + ' ' + N.auditLabel(e.a) + ' ' + R.uname(e.u) + ' ' + recName(e)).includes(nq)));
      let day = '';
      N.set(el.querySelector('#al'), h`${L.slice(0, lim).map((e, i) => { const dk = N.today(e.at), hd = dk !== day; day = dk; const sens = N.auditSens(e), dn = devName(e, D); return h`${hd ? h`<div class="act-d">${dk === N.today() ? 'النهارده' : N.WD[N.wd(dk)]} <span class="num">${N.fd(dk)}</span></div>` : ''}<button class="li click act" data-i="${i}"><span class="av s sq ${sens ? 'sens' : ''}">${ic(ICON[catOf(e.a)], 's')}</span><span class="grow"><span class="t1">${R.uname(e.u)} <span class="tag ${sens ? 'warn' : ''}">${N.auditLabel(e.a)}</span></span><span class="t2">${e.d || recName(e)}</span>${e.ok || dn ? h`<span class="t2">${[e.ok ? 'بموافقة ' + R.uname(e.ok) : '', dn].filter(Boolean).join(' · ')}</span>` : ''}</span><span class="tiny mut num">${N.ft(e.at)}</span></button>`; })}
        ${!L.length ? N.empty('history', 'مفيش حركة هنا', 'غيّر اليوم أو شيل الفلاتر') : ''}${L.length > lim ? h`<div style="padding:14px;text-align:center"><button class="btn" data-more>كمان · فاضل ${N.fmt(L.length - lim)}</button></div>` : ''}`);
    };
    N._act = draw; draw();
    const seg = el.querySelector('#ar'), ad = el.querySelector('#ad');
    N.seg(seg, v => { f.r = v; f.day = ''; ad.value = ''; lim = 100; draw(); });
    ad.onchange = () => { f.day = ad.value; lim = 100; seg.style.opacity = f.day ? '.5' : ''; draw(); };
    seg.addEventListener('click', e => { seg.style.opacity = ''; if (f.day && e.target.closest('button')) { f.day = ''; ad.value = ''; draw(); } });
    el.querySelector('#aq').oninput = e => { f.q = e.target.value.trim(); lim = 100; draw(); };
    el.querySelector('#as').onchange = e => { f.sens = e.target.checked; lim = 100; draw(); };
    el.onclick = async e => {
      const u = e.target.closest('[data-u]'); if (u) { f.u = f.u === u.dataset.u ? '' : u.dataset.u; lim = 100; draw(); return; }
      const c = e.target.closest('[data-c]'); if (c) { f.c = c.dataset.c; lim = 100; draw(); return; }
      if (e.target.closest('[data-more]')) { lim += 200; draw(); return; }
      const i = e.target.closest('[data-i]'); if (i) return detail(L[+i.dataset.i]);
      if (e.target.closest('[data-csv]')) {
        const D = devices(), rows = [['Date', 'Time', 'Who', 'Role', 'Action', 'Details', 'Approved by', 'Device'], ...L.map(x => [N.dk(x.at), new Date(x.at).toTimeString().slice(0, 5), R.uname(x.u), R.user(x.u) ? R.ROLES[R.user(x.u).role].en : '', N.auditLabel(x.a), x.d || '', x.ok ? R.uname(x.ok) : '', devName(x, D)])];
        const ap = await N.approve('export', 'تصدير سجل الحركة · ' + L.length + ' سطر'); if (!ap) return;
        N.tx(s => N.audit.add(s, 'export', 'report', 'activity', 'سجل الحركة · ' + L.length + ' سطر', null, ap.ok));
        N.csv(rows, 'x2-activity-' + N.today() + '.csv');
      }
    };
    return () => { N._act = null; };
  },
};
})();
