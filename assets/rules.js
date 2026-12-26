/* X2 rules — every business decision lives here, views only call these */
(() => {
'use strict';
const N = window.N, ST = N.store;
const R = N.R = {};
const S = () => ST.S;

/* ---------- permissions ---------- */
R.PERMS = [
  ['checkin', 'Check in', 'تسجيل الدخول'],
  ['checkin_override', 'Override entry', 'دخول استثنائي'],
  ['member_create', 'Add members', 'إضافة أعضاء'],
  ['member_edit', 'Edit members', 'تعديل بيانات'],
  ['member_phone', 'See phone numbers', 'يشوف الأرقام كاملة'],
  ['member_medical', 'See medical notes', 'يشوف الملاحظات الطبية'],
  ['member_ban', 'Block members', 'إيقاف عضو'],
  ['sell', 'Sell & renew', 'بيع وتجديد'],
  ['debt_allow', 'Sell on credit', 'بيع بالآجل'],
  ['freeze', 'Freeze', 'تجميد'],
  ['freeze_over', 'Freeze beyond plan', 'تجميد فوق المسموح'],
  ['extend', 'Extend / move dates', 'تمديد وتعديل تواريخ'],
  ['transfer', 'Transfer membership', 'نقل اشتراك'],
  ['refund', 'Refund & cancel', 'استرجاع وإلغاء'],
  ['void', 'Void invoice', 'إلغاء فاتورة'],
  ['cash_move', 'Cash in / out', 'إدخال وصرف من الدرج'],
  ['expense', 'Record expenses', 'تسجيل مصروفات'],
  ['classes', 'Edit classes', 'تعديل الكلاسات'],
  ['pt_manage', 'Manage PT', 'إدارة البرايفت'],
  ['messages', 'WhatsApp messages', 'رسايل واتساب'],
  ['reports', 'Reports', 'التقارير'],
  ['finance', 'Finance numbers', 'أرقام الفلوس'],
  ['export', 'Export data', 'تصدير البيانات'],
  ['plans', 'Plans & prices', 'الباقات والأسعار'],
  ['staff', 'Staff & payroll', 'الموظفين والمرتبات'],
  ['roles', 'Roles & permissions', 'الصلاحيات'],
  ['settings', 'Settings', 'الإعدادات'],
  ['security', 'Security & audit', 'الأمان والسجل'],
  ['backup', 'Backup & restore', 'النسخ الاحتياطي'],
];
R.ROLES = {
  owner: { en: 'Owner', ar: 'صاحب الجيم', perms: R.PERMS.map(p => p[0]) },
  manager: { en: 'Manager', ar: 'مدير فرع', perms: R.PERMS.map(p => p[0]).filter(p => !['roles', 'backup', 'refund'].includes(p)) },
  reception: { en: 'Reception', ar: 'استقبال', perms: ['checkin', 'member_create', 'member_edit', 'member_phone', 'sell', 'freeze', 'messages', 'cash_move'] },
  coach: { en: 'Coach', ar: 'كابتن', perms: ['member_medical'] },
};
/* some things stay with these roles whatever the permissions page or one person's extras say */
R.ONLY = { refund: ['owner'], extend: ['owner', 'manager'] };
R.can = (perm, u = N.me) => {
  if (!u) return false;
  if (R.ONLY[perm] && !R.ONLY[perm].includes(u.role)) return false;
  /* a permission given to (or taken from) one person comes before their role's. The owner always has everything. */
  const px = u.id && u.role !== 'owner' && (R.user(u.id) || u).px;
  if (px && perm in px) return !!px[perm];
  const ov = (S().perms || {})[u.role];
  if (ov && perm in ov) return !!ov[perm];
  return (R.ROLES[u.role] || { perms: [] }).perms.includes(perm);
};
/* one permission for one person: on = true or false, null = back to what their role says */
R.grant = (u, perm, on, ok) => N.tx(s => {
  const x = s.users.find(y => y.id === u.id); if (!x || x.role === 'owner') return;
  x.px = x.px || {}; if (on == null) delete x.px[perm]; else x.px[perm] = !!on;
  A(s, 'perm.change', 'user', x.id, R.uname(x.id) + ' · «' + R.PERMS.find(p => p[0] === perm)[2] + '» ' + (R.can(perm, x) ? 'اتفتحت' : 'اتقفلت'), null, ok);
});

/* ---------- indexes (rebuilt when data changes) ---------- */
let IX = null, IXv = -1;
R.ix = () => {
  if (IX && IXv === ST.ver) return IX;
  const s = S();
  const m = new Map(), no = new Map(), subs = new Map(), ins = new Map(), invs = new Map(), pays = new Map(), pt = new Map(), plan = new Map(), user = new Map(), inv = new Map(), sub = new Map(), cls = new Map(), slot = new Map();
  const push = (map, k, v) => { let a = map.get(k); if (!a) map.set(k, a = []); a.push(v); };
  s.members.forEach(x => { m.set(x.id, x); no.set(String(x.no), x); });
  s.subs.forEach(x => { push(subs, x.m, x); sub.set(x.id, x); });
  s.ins.forEach(x => { if (x.m) push(ins, x.m, x); });
  s.invs.forEach(x => { inv.set(x.id, x); if (x.m) push(invs, x.m, x); });
  s.pays.forEach(x => push(pays, x.inv, x));
  s.pt.forEach(x => push(pt, x.m, x));
  s.plans.forEach(x => plan.set(x.id, x));
  s.users.forEach(x => user.set(x.id, x));
  s.classes.forEach(x => cls.set(x.id, x));
  s.sched.forEach(x => slot.set(x.id, x));
  IX = { m, no, subs, ins, invs, pays, pt, plan, user, inv, sub, cls, slot, st: new Map() };
  IXv = ST.ver;
  return IX;
};
R.mem = id => R.ix().m.get(id);
R.byNo = no => R.ix().no.get(String(no));
R.plan = id => R.ix().plan.get(id);
R.user = id => R.ix().user.get(id);
R.cls = id => R.ix().cls.get(id);
R.slot = id => R.ix().slot.get(id);
R.subsOf = m => (R.ix().subs.get(m.id || m) || []).slice().sort(N.by('s'));
R.insOf = m => R.ix().ins.get(m.id || m) || [];
R.invsOf = m => (R.ix().invs.get(m.id || m) || []).slice().sort(N.by('at', -1));
R.paysOf = inv => R.ix().pays.get(inv.id || inv) || [];
R.branch = id => S().branches.find(b => b.id === id);
/* X2: two floors, men upstairs and ladies downstairs, open at the same time */
R.floorOf = m => (m && m.g === 'f') ? 'f' : 'm';
R.floors = (b = N.branchId || 'b1') => (R.branch(b) || {}).floors || [];
R.floor = (id, b) => R.floors(b).find(f => f.id === id) || { id, ar: id === 'f' ? 'دور السيدات' : 'دور الرجالة', en: id === 'f' ? "Ladies' floor" : "Men's floor", loc: '', cap: 60 };
/* X2 has one reception on the ground floor for both floors; after it men take their own door up to the first floor
   and ladies their own door on the ground floor. Only coaches belong to one floor. */
R.myFl = (u = N.me) => (u && u.role === 'coach' && (u.fl || R.floorOf(u))) || 'all';
/* staff saved before the desk was shared may still say men's or ladies' reception: it is one reception for everyone */
R.post = u => u.role === 'coach' ? (u.sp || '') : (u.sp || '').replace(/استقبال (الرجالة|السيدات)/g, 'الاستقبال');
R.door = m => R.floorOf(m) === 'f' ? 'باب السيدات · الدور الأرضي' : 'باب الرجالة · يطلع الدور الأول';
R.recFl = x => x.fl || (x.m ? R.floorOf(R.mem(x.m)) : 'm');
/* privacy: ladies' photos and medical notes only for female staff and the owner */
R.private = (m, u = N.me) => {
  if (!m || m.g !== 'f' || !S().settings.rules.ladiesPrivacy) return false;
  if (!u || !R.ROLES[u.role]) return false;
  return !(u.g === 'f' || u.role === 'owner');
};
R.uname = id => {
  if (id === 'gate') return 'البوابة'; if (id === 'app') return 'الأبلكيشن'; if (id === 'sys') return 'النظام';
  const u = R.user(id); if (!u) return '—';
  return u.role === 'coach' ? (u.g === 'f' ? 'كابتنة ' : 'كابتن ') + u.name : u.name;
};

/* ---------- money ---------- */
R.paid = inv => N.sum(R.paysOf(inv).filter(p => p.a > 0), p => p.a);
R.refunded = inv => -N.sum(R.paysOf(inv).filter(p => p.a < 0), p => p.a);
R.due = inv => inv.st === 'void' ? 0 : Math.max(0, Math.round(inv.tot - (inv.adj || 0) - R.paid(inv)));
R.balance = m => {
  const today = N.today();
  const open = R.invsOf(m).filter(i => R.due(i) > 0);
  const due = N.sum(open, R.due);
  const over = open.filter(i => i.dd && i.dd < today);
  const oldest = over.length ? over.map(i => i.dd).sort()[0] : null;
  return { due, open, over: N.sum(over, R.due), lateDays: oldest ? N.diffD(oldest, today) : 0, next: open.map(i => i.dd).filter(Boolean).sort()[0] || null };
};
R.METHODS = { cash: ['Cash', 'كاش', 'cash'], card: ['Card', 'فيزا', 'card'], insta: ['InstaPay', 'إنستاباي', 'zap'], vf: ['Vodafone Cash', 'فودافون كاش', 'phone'], bank: ['Bank', 'تحويل بنكي', 'building'] };

/* ---------- hours & gender periods ---------- */
R.isOpen = (b, ts = N.now()) => {
  const br = R.branch(b); if (!br) return true;
  const d = new Date(ts), wd = d.getDay(), mn = d.getHours() * 60 + d.getMinutes();
  const h = br.hours[wd], hp = br.hours[(wd + 6) % 7];
  if (h && h[0] <= mn && mn < h[1]) return true;
  if (hp && hp[1] > 1440 && mn < hp[1] - 1440) return true;
  return false;
};
R.hoursText = (b, wd = new Date().getDay()) => { const h = R.branch(b).hours[wd]; if (!h) return 'مقفول'; if (h[0] === 0 && h[1] >= 1440) return '24 ساعة'; return N.fmin(h[0]) + ' – ' + N.fmin(h[1]); };
R.genderNow = (b, ts = N.now()) => {
  const br = R.branch(b); if (!br) return 'mix';
  const d = new Date(ts), wd = d.getDay(), mn = d.getHours() * 60 + d.getMinutes();
  for (const p of br.periods || []) if (p.d.includes(wd) && p.f <= mn && mn < p.t) return p;
  return { g: br.def || 'mix' };
};
R.periodText = p => p.g === 'f' ? 'فترة السيدات' : p.g === 'm' ? 'فترة الرجالة' : 'مختلط';

/* ---------- subscriptions ---------- */
R.ACCESS = ['time', 'sess', 'pass'];
R.frozenOn = (sub, dk) => (sub.fz || []).find(z => z.f <= dk && dk <= z.t);
R.left = (sub, dk = N.today()) => ({ days: N.diffD(dk, sub.e) + 1, sess: sub.n == null ? null : sub.n - (sub.u || 0) });
R.mainSub = (m, dk = N.today()) => {
  const subs = R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.st === 'ok');
  const cur = subs.filter(x => x.s <= dk && dk <= x.e);
  if (cur.length) {
    const usable = cur.filter(x => x.n == null || x.u < x.n);
    return (usable.length ? usable : cur).sort(N.by('e'))[0];
  }
  const fut = subs.filter(x => x.s > dk).sort(N.by('s'))[0];
  if (fut) return fut;
  return subs.sort(N.by('e')).pop() || null;
};
R.nextSub = (m, sub, dk = N.today()) => R.subsOf(m).find(x => x !== sub && R.ACCESS.includes(x.k) && x.st === 'ok' && x.s > dk);
R.status = (m, dk = N.today()) => {
  const ix = R.ix(); const key = m.id + '|' + dk;
  if (ix.st.has(key)) return ix.st.get(key);
  let r;
  const sub = R.mainSub(m, dk);
  const rules = S().settings.rules;
  if (m.ban) r = { k: 'ban', tone: 'bad', en: 'Blocked', ar: 'موقوف' };
  else if (m.arch) r = { k: 'arch', tone: '', en: 'Archived', ar: 'أرشيف' };
  else if (!sub) r = { k: 'none', tone: '', en: 'No plan', ar: 'مفيش اشتراك' };
  else if (sub.s > dk) r = { k: 'future', tone: 'ac', en: 'Starts soon', ar: 'بيبدأ ' + N.fd(sub.s) };
  else if (sub.e < dk && sub.k === 'pass') r = { k: 'visitor', tone: '', en: 'Visitor', ar: 'زائر يوم' };
  else if (sub.k === 'pass' && (sub.u || 0) < (sub.n || 1)) r = { k: 'active', tone: 'ok', en: 'Day pass', ar: 'تذكرة يوم' };
  else if (sub.e < dk) r = { k: 'expired', tone: 'bad', en: 'Expired', ar: 'منتهي' };
  else if (R.frozenOn(sub, dk)) r = { k: 'frozen', tone: 'vio', en: 'Frozen', ar: 'متجمّد' };
  else {
    const L = R.left(sub, dk);
    if (L.sess != null && L.sess <= 0) r = { k: 'used', tone: 'bad', en: 'No sessions', ar: 'الحصص خلصت' };
    else if (L.days <= rules.expDays || (L.sess != null && L.sess <= rules.lowSess)) r = { k: 'expiring', tone: 'warn', en: 'Expiring', ar: 'قرّب يخلص' };
    else r = { k: 'active', tone: 'ok', en: 'Active', ar: 'شغّال' };
  }
  r.sub = sub;
  if (sub) r.left = R.left(sub, dk);
  ix.st.set(key, r);
  return r;
};
R.lastIn = m => { const a = R.insOf(m); for (let i = a.length - 1; i >= 0; i--) if (!a[i].v) return a[i]; return null; };
R.visitsSince = (m, ts) => R.insOf(m).filter(x => !x.v && x.t >= ts).length;
R.freezeInfo = sub => {
  const p = R.plan(sub.p) || {};
  const used = N.sum(sub.fz || [], z => z.days);
  const times = (sub.fz || []).length;
  return { used, times, maxDays: p.fz || 0, maxTimes: p.fzn || 0, leftDays: Math.max(0, (p.fz || 0) - used), leftTimes: Math.max(0, (p.fzn || 0) - times) };
};

/* ---------- check-in evaluation ---------- */
R.evaluate = (m, opt = {}) => {
  const at = opt.at || N.now(), dk = N.today(at), b = opt.b || N.branchId || 'b1';
  const s = S(), rules = s.settings.rules, out = [];
  const add = (lv, k, t, fix) => out.push({ lv, k, t, fix });
  const st = R.status(m, dk), sub = st.sub;
  if (m.ban) add('deny', 'ban', 'العضو موقوف' + (m.ban.why ? ': ' + m.ban.why : ''), null);
  if (m.arch) add('deny', 'arch', 'العضوية في الأرشيف', { a: 'restore', l: 'رجّعه' });
  if (!sub) add('deny', 'none', 'مفيش اشتراك', { a: 'renew', l: 'اشترك' });
  else {
    const L = R.left(sub, dk), p = R.plan(sub.p) || {};
    if (sub.s > dk) add('deny', 'future', 'الاشتراك بيبدأ ' + N.fd(sub.s), R.can('extend') ? { a: 'startnow', l: 'ابدأه النهارده' } : null);
    else if (sub.e < dk) {
      const ago = N.diffD(sub.e, dk);
      if (ago <= (rules.grace || 0)) add('warn', 'grace', 'خلص من ' + N.days(ago) + ' (فترة سماح)', { a: 'renew', l: 'جدّد' });
      else add('deny', 'expired', 'الاشتراك خلص ' + (ago === 1 ? 'إمبارح' : 'من ' + N.days(ago)), { a: 'renew', l: 'جدّد' });
    } else if (R.frozenOn(sub, dk)) add('deny', 'frozen', 'الاشتراك متجمّد لحد ' + N.fd(R.frozenOn(sub, dk).t), { a: 'unfreeze', l: 'فك التجميد' });
    else if (L.sess != null && L.sess <= 0) add('deny', 'used', 'الحصص خلصت (' + sub.n + ' من ' + sub.n + ')', { a: 'renew', l: 'جدّد' });
    else {
      if (p.br !== 'all' && sub.b && sub.b !== b) add('deny', 'branch', 'اشتراكه في فرع ' + (R.branch(sub.b) || {}).name + ' بس', { a: 'override', l: 'دخول استثنائي' });
      if (p.win) { const mn = N.minOfDay(at); if (mn < p.win[0] || mn >= p.win[1]) add('deny', 'window', 'باقته ' + p.ar + ' من ' + N.fmin(p.win[0]) + ' لـ ' + N.fmin(p.win[1]) + ' بس', { a: 'override', l: 'دخول استثنائي' }); }
      if (L.days <= rules.expDays && sub.k !== 'pass') add('warn', 'exp', L.days <= 1 ? 'آخر يوم في الاشتراك النهارده' : 'فاضل ' + N.days(L.days) + ' على الاشتراك', { a: 'renew', l: 'جدّد' });
      if (L.sess != null && L.sess <= rules.lowSess && sub.k !== 'pass') add('warn', 'lowsess', L.sess === 1 ? 'دي آخر حصة' : 'فاضل ' + N.sess(L.sess) + ' بس', { a: 'renew', l: 'جدّد' });
    }
  }
  if (!R.isOpen(b, at)) add(rules.hoursMode === 'deny' ? 'deny' : 'warn', 'closed', 'الفرع مقفول دلوقتي (' + R.hoursText(b, new Date(at).getDay()) + ')', null);
  const gp = R.genderNow(b, at);
  if (gp.g !== 'mix' && gp.g !== m.g && rules.genderMode !== 'off') add(rules.genderMode === 'deny' ? 'deny' : 'warn', 'gender', 'دلوقتي ' + R.periodText(gp) + (gp.t ? ' لحد ' + N.fmin(gp.t) : ''), { a: 'override', l: 'دخول استثنائي' });
  const li = R.lastIn(m);
  if (li && !li.o && at - li.t < rules.passback * N.MIN && N.today(li.t) === dk) {
    add(rules.passbackMode === 'deny' ? 'deny' : 'warn', 'passback', 'دخل ' + N.ago(li.t) + ' ولسه ماخرجش', { a: 'checkout', l: 'سجّل خروجه', id: li.id });
  }
  const bal = R.balance(m);
  if (bal.due > 0) {
    if (bal.over > 0 && rules.debtDays && bal.lateDays >= rules.debtDays) add(rules.debtMode === 'deny' ? 'deny' : 'warn', 'debt', 'عليه ' + N.mt(bal.due) + ' متأخرين من ' + N.days(bal.lateDays), { a: 'pay', l: 'ادفع' });
    else add('warn', 'debt', 'عليه ' + N.mt(bal.due) + (bal.next ? ' (ميعادها ' + N.fd(bal.next) + ')' : ''), { a: 'pay', l: 'ادفع' });
  }
  if (!m.photo) add('info', 'photo', 'مفيش صورة. صوّره عشان محدش يدخل بكارته', { a: 'photo', l: 'صوّر' });
  if (opt.fl && opt.fl !== 'all' && opt.fl !== R.floorOf(m)) add(rules.floorGate === 'deny' ? 'deny' : 'warn', 'floor', 'ده ' + (opt.fl === 'f' ? 'باب السيدات' : 'باب الرجالة') + '. ' + (R.floorOf(m) === 'f' ? 'بابك جنب الاستقبال في الأرضي' : 'بابك هو سلم الدور الأول'), null);
  if (m.med && R.can('member_medical') && !R.private(m)) add('info', 'med', 'ملاحظة طبية: ' + m.med, null);
  if (m.dob && m.dob.slice(5) === dk.slice(5)) add('ok', 'bday', 'النهارده عيد ميلاده', null);
  const ptToday = (R.ix().pt.get(m.id) || []).find(x => x.st === 'plan' && N.today(x.at) === dk);
  if (ptToday) add('info', 'pt', 'عنده برايفت مع ' + R.uname(ptToday.coach) + ' الساعة ' + N.ft(ptToday.at), null);
  const rq = S().reqs.filter(r => r.m === m.id && r.st === 'new');
  if (rq.length) add('info', 'req', 'عنده طلب من الأبلكيشن: ' + R.REQ[rq[0].k], { a: 'reqs', l: 'شوف الطلب' });
  const v = out.some(x => x.lv === 'deny') ? 'deny' : out.some(x => x.lv === 'warn') ? 'warn' : 'ok';
  const order = { deny: 0, warn: 1, ok: 2, info: 3 };
  out.sort((a, b2) => order[a.lv] - order[b2.lv]);
  return { v, reasons: out, st, sub, b };
};
R.REQ = { freeze: 'تجميد', renew: 'تجديد', pt: 'برايفت', info: 'استفسار', cancel: 'إلغاء', pay: 'دفع من الأبلكيشن', guest: 'ضيف', transfer: 'تحويل اشتراك', issue: 'بلاغ مشكلة', feedback: 'تقييم', program: 'برنامج تمرين', profile: 'تعديل بيانات', delete: 'حذف الحساب' };

/* ---------- actions (each one is a transaction + audit) ---------- */
const A = N.audit.add;
R.checkin = (m, o = {}) => N.tx(s => {
  const ev = o.ev || R.evaluate(m, o);
  const sub = ev.sub && ev.sub.s <= N.today() && N.today() <= ev.sub.e ? ev.sub : null;
  const rec = { id: N.uid('i'), m: m.id, t: o.at || N.now(), b: o.b || N.branchId || 'b1', fl: R.floorOf(m), by: o.by || (N.me && N.me.id) || 'sys' };
  if (sub) { rec.s = sub.id; const live = s.subs.find(x => x.id === sub.id); if (live && live.n != null) live.u = (live.u || 0) + 1; }
  if (o.ov) rec.ov = o.ov;
  if (o.src) rec.src = o.src;
  s.ins.push(rec);
  A(s, o.ov ? 'checkin.override' : 'checkin', 'member', m.id, m.name + (o.ov ? ' · ' + o.ov.why : ''), o.ov ? { reasons: ev.reasons.filter(r => r.lv === 'deny').map(r => r.k) } : null, o.ov && o.ov.by);
  return rec;
});
R.undoCheckin = id => N.tx(s => {
  const r = s.ins.find(x => x.id === id); if (!r || r.v) return;
  r.v = { at: N.now(), by: N.me && N.me.id };
  if (r.s) { const sub = s.subs.find(x => x.id === r.s); if (sub && sub.n != null && sub.u > 0) sub.u--; }
  A(s, 'checkin.undo', 'member', r.m, (R.mem(r.m) || {}).name);
});
R.checkout = id => N.tx(s => { const r = s.ins.find(x => x.id === id); if (r && !r.o) { r.o = N.now(); A(s, 'checkout', 'member', r.m, (R.mem(r.m) || {}).name); } });
R.inside = (b = N.branchId, ts = N.now(), fl) => {
  const start = N.bdStart(ts), auto = S().settings.rules.autoOut * N.MIN;
  return S().ins.filter(x => !x.v && x.t >= start && (!b || x.b === b) && !x.o && ts - x.t < auto && x.t <= ts && (!fl || fl === 'all' || R.recFl(x) === fl));
};
R.todayIns = (b = N.branchId, fl) => { const st = N.bdStart(); return S().ins.filter(x => !x.v && x.t >= st && (!b || x.b === b) && (!fl || fl === 'all' || R.recFl(x) === fl)); };

/* pricing */
R.isNew = m => !m || !R.subsOf(m).some(x => R.ACCESS.includes(x.k));
R.promo = (code, planId, dk = N.today()) => {
  if (!code) return null;
  const p = S().promos.find(x => x.code.toUpperCase() === String(code).trim().toUpperCase());
  if (!p) return { err: 'الكود ده مش موجود' };
  if (!p.on) return { err: 'الكود ده متوقف' };
  if (p.f && dk < p.f) return { err: 'الكود بيبدأ ' + N.fd(p.f) };
  if (p.t && dk > p.t) return { err: 'الكود خلص ' + N.fd(p.t) };
  if (p.max && p.used >= p.max) return { err: 'الكود خلص عدد استخدامه' };
  if (p.plans && p.plans.length && planId && !p.plans.includes(planId)) return { err: 'الكود مش على الباقة دي' };
  return p;
};
R.quote = ({ plan, m, promo, disc = 0, discPct = false, regFee, extra = [] }) => {
  const lines = [];
  const p = R.plan(plan);
  if (p) lines.push({ k: 'sub', ref: p.id, d: p.ar, q: 1, p: p.price, t: p.price });
  const rf = S().settings.rules.regFee;
  if (p && R.ACCESS.includes(p.k) && p.k !== 'pass' && R.isNew(m) && rf && regFee !== false) lines.push({ k: 'fee', d: 'رسوم تسجيل', q: 1, p: rf, t: rf });
  extra.forEach(x => lines.push(x));
  const sub = N.sum(lines, l => l.t);
  let pr = null, prAmt = 0;
  if (promo) { pr = R.promo(promo, plan); if (pr && !pr.err) prAmt = Math.round(pr.kind === 'pct' ? (p ? p.price : sub) * pr.v / 100 : Math.min(pr.v, sub)); }
  const d = N.clamp(Math.round(discPct ? sub * (+disc || 0) / 100 : +disc || 0), 0, Math.max(0, sub - prAmt));
  const tot = Math.max(0, sub - prAmt - d);
  const pct = sub ? Math.round((prAmt + d) / sub * 100) : 0;
  return { lines, sub, promo: pr, prAmt, disc: d, tot, pct, discPct: sub ? Math.round(d / sub * 100) : 0 };
};

/* an order sent from the member app is checked against today's prices before reception confirms it:
   the phone builds the order, so a changed price, total, plan or discount must never reach R.sell */
R.checkAppOrder = (o, m) => {
  const bad = why => ({ ok: false, why });
  const num = x => typeof x === 'number' && isFinite(x) && x >= 0;
  if (!o || !Array.isArray(o.lines) || !o.lines.length || o.lines.length > 3) return bad('الطلب ناقص');
  if (o.upgrade || o.promo || o.prAmt || o.disc) return bad('الطلب فيه خصم أو ترقية، ودول مش بيتعملوا من الأبلكيشن');
  if (!['plan', 'pt', 'due'].includes(o.kind)) return bad('نوع الطلب مش معروف');
  let tot = 0, main = 0;
  for (const l of o.lines) {
    if (!l || !num(l.t) || (l.q != null && l.q !== 1)) return bad('سطر في الطلب مش مظبوط');
    if (o.kind === 'due') {
      if (l.k !== 'due' || o.lines.length !== 1) return bad('طلب سداد المتأخر فيه حاجات تانية');
      const due = m ? R.balance(m).due : 0;
      if (l.t > due + 0.5) return bad('المبلغ ' + N.mt(l.t) + ' أكبر من المتأخر عليه (' + N.mt(due) + ')');
    } else if (['sub', 'pt', 'cls'].includes(l.k)) {
      const p = R.plan(l.ref); main++;
      if (!p || p.on === false) return bad('الباقة اللي في الطلب مش موجودة أو متوقفة');
      if (l.k !== (p.k === 'pt' ? 'pt' : p.k === 'cls' ? 'cls' : 'sub')) return bad('نوع الباقة في الطلب مش مطابق');
      if (Math.round(l.t) !== Math.round(p.price)) return bad('سعر ' + p.ar + ' في الطلب ' + N.mt(l.t) + '، والسعر الحالي ' + N.mt(p.price));
      if (l.coach) { const c = R.user(l.coach); if (!c || c.role !== 'coach') return bad('الكابتن اللي في الطلب مش موجود'); }
    } else if (l.k === 'fee') {
      if (Math.round(l.t) !== Math.round(S().settings.rules.regFee || 0)) return bad('رسوم التسجيل في الطلب مش مطابقة');
    } else return bad('الطلب فيه حاجة مش بتتباع من الأبلكيشن');
    tot += l.t;
  }
  if (o.kind !== 'due' && main !== 1) return bad('الطلب لازم يكون باقة واحدة');
  if (!num(o.tot) || tot <= 0 || Math.round(o.tot) !== Math.round(tot)) return bad('الإجمالي ' + N.mt(o.tot) + ' مش مطابق للأسعار (' + N.mt(tot) + ')');
  return { ok: true, tot };
};

/* plans are shown in sections, one under the other. The gym edits them from the Plans page; until it does, these are the ones.
   A plan with no section of its own goes by its type. */
R.PLAN_SECS = [{ id: 'gym', ar: 'اشتراكات الجيم', en: 'Gym' }, { id: 'cls', ar: 'اشتراكات التمارين والكلاسات', en: 'Training & classes' }, { id: 'pt', ar: 'اشتراكات البرايفت', en: 'Private' }, { id: 'day', ar: 'تذاكر اليوم', en: 'Day pass' }];
R.planSecs = () => { const x = S().settings.planSecs; return x && x.length ? x : R.PLAN_SECS; };
R.secOf = p => { const L = R.planSecs(), k = p.k === 'pt' ? 'pt' : p.k === 'cls' ? 'cls' : p.k === 'pass' ? 'day' : 'gym'; return (L.find(x => x.id === p.sec) || L.find(x => x.id === k) || L[0]).id; };
R.plansBySec = (filter = () => true) => {
  const all = S().plans, at = p => p.ord ?? all.indexOf(p);
  return R.planSecs().map(sec => ({ sec, plans: all.filter(p => R.secOf(p) === sec.id && filter(p)).sort((a, b) => at(a) - at(b)) }));
};
R.setPlanSecs = (L, ok) => N.tx(s => { s.settings.planSecs = L; A(s, 'plan.sections', 'plan', null, L.map(x => x.ar).join(' ← '), null, ok); });
/* move a plan one place inside its section */
R.movePlan = (id, by) => N.tx(s => {
  const p = s.plans.find(x => x.id === id), g = p && R.plansBySec().find(x => x.sec.id === R.secOf(p)); if (!g) return;
  const L = g.plans.slice(), i = L.indexOf(p), j = i + by; if (i < 0 || j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]]; L.forEach((x, n) => { const y = s.plans.find(q => q.id === x.id); if (y.ord !== n) y.ord = n; });
  A(s, 'plan.order', 'plan', p.id, 'ترتيب ' + p.ar);
});

/* ready discounts: the owner writes them once in Settings, and they are one press in every sale. Anything else is typed by hand with a reason. */
R.DISCS = [{ id: 'd20', ar: 'خصم', v: 20, pct: true, on: true }];
R.discs = all => (S().settings.discs || R.DISCS).filter(d => all || d.on);
R.discText = d => d.pct ? d.v + '%' : N.mt(d.v);
R.setDiscs = (L, what, ok) => { if (!N.me || N.me.role !== 'owner') return false; N.tx(s => { s.settings.discs = L; A(s, 'discount.set', 'settings', null, what, null, ok); }); return true; };

/* the one place money comes in */
R.sell = o => N.tx(s => {
  const dk = N.today();
  const invNo = N.nextNo(s, 'inv');
  const inv = { id: N.uid('v'), no: invNo, at: N.now(), m: o.m ? o.m.id : null, name: o.name || null, lines: o.lines.map(l => Object.assign({}, l)), sub: N.sum(o.lines, l => l.t), disc: o.disc || 0, prAmt: o.prAmt || 0, promo: o.promo || null, tot: o.tot, dd: null, st: 'ok', by: N.me && N.me.id, b: N.branchId || 'b1', note: o.note || '' };
  if (inv.disc && o.dn) inv.dn = o.dn;   // which ready discount
  if (inv.disc && o.dw) inv.dw = o.dw;   // why, when it was typed by hand
  if (o.ok) inv.ok = o.ok;
  s.invs.push(inv);
  const paidNow = N.sum(o.pays || [], p => p.a);
  if (inv.tot - paidNow > 0.5) inv.dd = o.dd || N.addD(dk, 7);
  (o.pays || []).filter(p => p.a > 0).forEach(p => s.pays.push({ id: N.uid('p'), inv: inv.id, at: inv.at, a: Math.round(p.a), mt: p.mt, by: inv.by, b: inv.b }));
  if (o.promo) { const pr = s.promos.find(x => x.code === o.promo); if (pr) pr.used = (pr.used || 0) + 1; }
  const created = [];
  const ratio = inv.sub > 0 ? inv.tot / inv.sub : 1;
  inv.lines.forEach(l => {
    if (l.k === 'sub' || l.k === 'day' || l.k === 'pt' || l.k === 'cls') {
      const p = R.plan(l.ref); if (!p || !o.m) return;
      const start = l.start || dk;
      const sub = { id: N.uid('s'), m: o.m.id, p: p.id, k: p.k, s: start, e: N.addD(start, p.days - 1), n: p.n ?? null, u: 0, price: Math.round(l.t * ratio), list: p.price, inv: inv.id, st: 'ok', fz: [], b: p.br === 'all' ? null : (N.branchId || 'b1'), at: N.now(), by: inv.by, g: p.guests || 0 };
      if (l.coach) sub.coach = l.coach;
      if (l.credit) sub.credit = l.credit;
      s.subs.push(sub); created.push(sub); l.sub = sub.id;
    }
  });
  const what = inv.lines.map(l => l.d).join(' + ');
  A(s, 'sale', 'invoice', inv.id, '#' + inv.no + ' · ' + (o.m ? o.m.name : (o.name || 'عميل')) + ' · ' + what + ' · ' + N.mt(inv.tot) + (inv.disc ? ' · خصم ' + N.mt(inv.disc) + (inv.dn ? ' (' + inv.dn + ')' : inv.dw ? ' يدوي، السبب: ' + inv.dw : '') : '') + (o.waived ? ' · إعفاء من رسوم ' + N.mt(o.waived) : ''), (inv.disc || inv.prAmt) ? Object.assign({ disc: inv.disc, promo: inv.promo }, inv.dn ? { dn: inv.dn } : null, inv.dw ? { dw: inv.dw } : null) : null, o.ok);
  return { inv, subs: created };
});
R.collect = (m, amount, mt) => N.tx(s => {
  let left = Math.round(amount); const done = [];
  const open = R.invsOf(m).filter(i => R.due(i) > 0).sort(N.by('at'));
  for (const i of open) {
    if (left <= 0) break;
    const a = Math.min(left, R.due(i));
    s.pays.push({ id: N.uid('p'), inv: i.id, at: N.now(), a, mt, by: N.me && N.me.id, b: N.branchId || 'b1', kind: 'debt' });
    left -= a; done.push(i.no);
  }
  A(s, 'debt.collect', 'member', m.id, m.name + ' · ' + N.mt(amount) + ' · فواتير ' + done.map(x => '#' + x).join(' '));
  return done;
});
R.refund = (inv, amount, mt, why, ok) => N.tx(s => {
  s.pays.push({ id: N.uid('p'), inv: inv.id, at: N.now(), a: -Math.round(amount), mt, by: N.me && N.me.id, b: N.branchId || 'b1', kind: 'refund', why, ok });
  A(s, 'refund', 'invoice', inv.id, '#' + inv.no + ' · ' + N.mt(amount) + ' · ' + why, { mt }, ok);
});
R.voidInv = (inv, why, ok) => N.tx(s => {
  const v = s.invs.find(x => x.id === inv.id); if (!v || v.st === 'void') return;
  v.st = 'void'; v.vd = { at: N.now(), by: N.me && N.me.id, why, ok };
  v.lines.forEach(l => {
    if (l.sub) {
      const sub = s.subs.find(x => x.id === l.sub);
      if (sub) {
        sub.st = 'cxl'; sub.cx = { at: N.now(), why: 'فاتورة ملغية' };
        /* a wrong upgrade gives the plan it replaced back */
        (sub.up || []).forEach(o => { const old = s.subs.find(x => x.id === o.id); if (old && old.st === 'up') { old.st = 'ok'; old.e = o.e; old.cx = null; } });
      }
    }
  });
  if (v.promo) { const pr = s.promos.find(x => x.code === v.promo); if (pr && pr.used > 0) pr.used--; }
  const net = {}; s.pays.filter(p => p.inv === v.id).forEach(p => { net[p.mt] = (net[p.mt] || 0) + p.a; });
  const paid = R.paid(v) - R.refunded(v);
  Object.entries(net).forEach(([mt, a]) => { if (a > 0) s.pays.push({ id: N.uid('p'), inv: v.id, at: N.now(), a: -a, mt, by: N.me && N.me.id, b: N.branchId || 'b1', kind: 'refund', why: 'إلغاء فاتورة', ok }); });
  A(s, 'invoice.void', 'invoice', v.id, '#' + v.no + ' · ' + why, { paid }, ok);
});

/* plans already bought for later move with the running one, so a freeze or an extension never makes them overlap */
const shiftQueued = (s, x, days) => { if (!days || !R.ACCESS.includes(x.k)) return; s.subs.forEach(y => { if (y !== x && y.m === x.m && y.st === 'ok' && R.ACCESS.includes(y.k) && y.s > x.e) { y.s = N.addD(y.s, days); y.e = N.addD(y.e, days); } }); };

/* freeze */
R.freeze = (sub, from, days, why, ok) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id);
  const to = N.addD(from, days - 1);
  x.fz = x.fz || []; x.fz.push({ f: from, t: to, days, why, by: N.me && N.me.id, at: N.now(), ok });
  shiftQueued(s, x, days);
  x.e = N.addD(x.e, days);
  const m = R.mem(x.m);
  A(s, 'freeze', 'member', x.m, (m || {}).name + ' · ' + N.days(days) + ' من ' + N.fd(from) + ' · ' + why, null, ok);
});
R.unfreeze = sub => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id); const dk = N.today();
  const z = (x.fz || []).find(q => q.f <= dk && dk <= q.t) || (x.fz || []).filter(q => q.f > dk)[0];
  if (!z) return 0;
  const end = z.f > dk ? N.addD(z.f, -1) : N.addD(dk, -1);
  const unused = N.diffD(end, z.t);
  z.t = end; z.early = N.now(); z.days -= unused;
  shiftQueued(s, x, -unused);
  x.e = N.addD(x.e, -unused);
  if (z.days <= 0) x.fz = x.fz.filter(q => q !== z);
  A(s, 'unfreeze', 'member', x.m, (R.mem(x.m) || {}).name + ' · رجعله ' + N.days(unused));
  return unused;
});
R.extend = (sub, days, why, ok) => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); shiftQueued(s, x, days); x.e = N.addD(x.e, days); x.ext = (x.ext || 0) + days; A(s, 'extend', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + N.days(days) + ' · بقى بيخلص ' + N.fd(x.e) + ' · ' + why, null, ok); });
R.startNow = sub => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); const len = N.diffD(x.s, x.e); x.s = N.today(); x.e = N.addD(x.s, len); A(s, 'sub.start', 'member', x.m, 'بدأ ' + (R.plan(x.p) || {}).ar + ' النهارده'); });
R.upgradeCredit = (sub, dk = N.today()) => {
  if (!sub || sub.e < dk || sub.st !== 'ok') return 0;
  const total = N.diffD(sub.s, sub.e) + 1;
  const left = R.left(sub, dk);
  const ratio = sub.n != null ? Math.max(0, left.sess) / sub.n : Math.max(0, Math.min(total, left.days)) / total;
  return Math.max(0, Math.round((sub.price || 0) * ratio / 10) * 10);
};
R.closeForUpgrade = (sub, why, newId) => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); const nw = newId && s.subs.find(y => y.id === newId); if (nw) (nw.up = nw.up || []).push({ id: x.id, e: x.e }); x.st = 'up'; x.e = N.addD(N.today(), -1); x.cx = { at: N.now(), why }; A(s, 'upgrade', 'member', x.m, why); });
R.transfer = (sub, to, ok) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id); const dk = N.today(); const L = R.left(x, dk);
  const nsub = Object.assign({}, x, { id: N.uid('s'), m: to.id, s: dk, n: x.n == null ? null : L.sess, u: 0, fz: [], at: N.now(), from: x.m, inv: null, price: 0 });
  x.st = 'xfer'; x.e = N.addD(dk, -1); x.to = to.id;
  s.subs.push(nsub);
  A(s, 'transfer', 'member', x.m, (R.mem(x.m) || {}).name + ' ← ' + to.name + ' · ' + (L.sess != null ? N.sess(L.sess) : N.days(L.days)), null, ok);
  return nsub;
});
R.cancelSub = (sub, refund, mt, why, ok) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id); x.st = 'cxl'; x.cx = { at: N.now(), why, by: N.me && N.me.id, ok }; x.e = N.addD(N.today(), -1);
  const inv = x.inv && s.invs.find(i => i.id === x.inv);
  if (inv) { const due = R.due(inv); if (due > 0) inv.adj = (inv.adj || 0) + due; }
  if (refund > 0 && inv) s.pays.push({ id: N.uid('p'), inv: inv.id, at: N.now(), a: -Math.round(refund), mt, by: N.me && N.me.id, b: N.branchId || 'b1', kind: 'refund', why, ok });
  A(s, 'sub.cancel', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + (R.plan(x.p) || {}).ar + ' · استرجاع ' + N.mt(refund) + ' · ' + why, null, ok);
});
/* what a cancelled plan should give back: what was paid for it less what was used, by sessions if it has them, by days if not */
R.refundQuote = (sub, dk = N.today()) => {
  const inv = sub.inv && R.ix().inv.get(sub.inv), price = sub.price || 0;
  const net = inv && inv.st !== 'void' ? Math.max(0, R.paid(inv) - R.refunded(inv)) : 0;
  /* frozen days are not used days */
  const fz = N.sum(sub.fz || [], z => z.days), fzPast = N.sum(sub.fz || [], z => z.f >= dk ? 0 : Math.min(z.days, N.diffD(z.f, dk)));
  const all = sub.n != null ? sub.n : Math.max(1, N.diffD(sub.s, sub.e) + 1 - fz);
  const used = sub.n != null ? Math.min(all, sub.u || 0) : N.clamp(N.diffD(sub.s, dk) - fzPast, 0, all);
  const eaten = all ? Math.round(price * used / all) : 0;
  const owed = inv ? R.due(inv) : 0;   // not paid yet, so it is not theirs to get back
  return { net, price, all, used, left: all - used, by: sub.n != null ? 'sess' : 'days', eaten, owed, suggest: N.clamp(Math.round(price - eaten - owed), 0, net) };
};
R.refundable = m => R.subsOf(m).filter(x => x.st === 'ok' && x.e >= N.today());

/* ---------- one drawer per branch ----------
   There is one box of cash and no shifts: everybody works on it, and every movement carries the name of the account that
   made it. At midnight the cash leaves the drawer and the day is closed. All of this is worked out from the records, so
   every device gets the same answer and nothing has to be running at midnight. */
/* cash in and out of a branch's drawer between two moments (both included) */
R.cashFlow = (b, from, to, s = S()) => {
  const hit = x => (x.b || 'b1') === b && x.at >= from && x.at <= to, cash = x => x.mt === 'cash' && hit(x);
  const pays = s.pays.filter(cash), mv = s.moves.filter(hit);
  const sales = N.sum(pays.filter(p => p.a > 0), p => p.a), refunds = -N.sum(pays.filter(p => p.a < 0), p => p.a);
  const cin = N.sum(mv.filter(x => x.k === 'in'), x => x.a), cout = N.sum(mv.filter(x => x.k === 'out'), x => x.a), exp = N.sum(s.exps.filter(cash), x => x.a);
  return { sales, refunds, cin, cout, exp, net: sales - refunds + cin - cout - exp };
};
/* what should be in the drawer at a moment: what moved since midnight.
   Shifts are gone, but days that had them still start from what was counted then, so their closed totals do not change. */
R.inDrawer = (b = N.branchId || 'b1', t = N.now(), s = S()) => {
  const m0 = N.sod(t); let from = m0, base = 0;
  s.shifts.forEach(x => {
    if ((x.b || 'b1') !== b) return;
    if (x.fl && !x.auto && x.o >= m0 && x.o <= t && x.o >= from) { from = x.o; base = x.fl; }   // an old shift, when the float was typed by hand
    if (x.c && x.c >= m0 && x.c <= t && x.c >= from) { from = x.c + 1; base = x.cnt || 0; }
  });
  return Math.round(base + R.cashFlow(b, from, t, s).net);
};
/* a day of money runs midnight to midnight */
R.moneyDay = (ts = N.now()) => N.dk(ts);
R.dayClose = (b, dk) => {
  const a = N.parse(dk), z = N.parse(N.addD(dk, 1)) - 1, s = S();
  const pays = s.pays.filter(p => (p.b || 'b1') === b && p.at >= a && p.at <= z), by = {}; Object.keys(R.METHODS).forEach(k => by[k] = 0);
  pays.forEach(p => { by[p.mt] = (by[p.mt] || 0) + p.a; });
  return { dk, z, by, total: N.sum(pays, p => p.a), refunds: -N.sum(pays.filter(p => p.a < 0), p => p.a), exp: N.sum(s.exps.filter(e => (e.b || 'b1') === b && e.at >= a && e.at <= z), e => e.a), drawer: R.inDrawer(b, z), n: new Set(pays.map(p => p.inv)).size };
};
/* the day that has just closed stays within reach for two hours */
R.DAY_PEEK = 2;
R.lastDay = (t = N.now()) => { const m0 = N.sod(t); return t - m0 < R.DAY_PEEK * N.HOUR ? N.dk(m0 - 1) : null; };
/* who moved money between two moments, and how much. Sales, debts, refunds, drawer moves and expenses all count. */
R.byPerson = (b, from, to = N.now()) => {
  const s = S(), P = new Map(), hit = x => (x.b || 'b1') === b && x.at >= from && x.at <= to;
  const at = u => P.get(u) || P.set(u, { u, n: 0, cash: 0, other: 0, back: 0, out: 0, L: [] }).get(u);
  s.pays.forEach(p => { if (!hit(p)) return; const x = at(p.by); x.n++; if (p.a < 0) x.back -= p.a; else if (p.mt === 'cash') x.cash += p.a; else x.other += p.a; x.L.push({ k: 'pay', at: p.at, a: p.a, x: p }); });
  s.moves.forEach(m => { if (!hit(m)) return; const x = at(m.by); x.n++; if (m.k === 'out') x.out += m.a; x.L.push({ k: 'move', at: m.at, a: m.k === 'out' ? -m.a : m.a, x: m }); });
  s.exps.forEach(e => { if (!hit(e)) return; const x = at(e.by); x.n++; x.out += e.a; x.L.push({ k: 'exp', at: e.at, a: -e.a, x: e }); });
  return [...P.values()].map(x => { x.L.sort(N.by('at', -1)); x.total = x.cash + x.other - x.back; return x; }).sort((x, y) => y.total - x.total || y.n - x.n);
};
R.cashMove = (k, a, why, ok) => N.tx(s => { const mv = { id: N.uid('c'), k, a: Math.round(a), why, at: N.now(), by: N.me.id, b: N.branchId || 'b1', ok }; s.moves.push(mv); A(s, 'cash.' + k, 'drawer', mv.id, N.mt(a) + ' · ' + why, null, ok); });
R.expense = (cat, a, mt, why, ok) => N.tx(s => { const e = { id: N.uid('e'), at: N.now(), cat, a: Math.round(a), mt, why, by: N.me.id, b: N.branchId || 'b1', ok }; s.exps.push(e); A(s, 'expense', 'expense', e.id, R.EXP[cat] + ' · ' + N.mt(a) + ' · ' + why, null, ok); });
/* repairs and goods stay readable on old expenses, but are no longer offered */
R.EXP_OFF = ['maint', 'stock'];
R.EXP = { rent: 'إيجار', salary: 'مرتبات', power: 'كهربا ومياه', maint: 'صيانة', clean: 'نظافة', supply: 'مستلزمات', ads: 'إعلانات', stock: 'بضاعة', other: 'أخرى' };

/* ---------- payroll ----------
   Bonuses, deductions and advances are lines in `adv` (k: bonus / ded / adv; the old ones have no k and are advances), each on
   a month. Paying a salary, and giving an advance, is an expense too, so profit is right without typing it twice. A paid
   month keeps the numbers it was paid with. Nothing is erased: a cancelled line stays, marked, with an opposite expense. */
R.PAY_FROM = { out: 'كاش من بره الدرج', cash: 'كاش من الدرج', insta: 'إنستاباي', vf: 'فودافون كاش', bank: 'تحويل بنكي' };
R.payMo = (ts = N.now()) => N.dk(ts).slice(0, 7);
R.addMo = (mo, n) => { const [y, m] = mo.split('-').map(Number); return N.dk(new Date(y, m - 1 + n, 1).getTime()).slice(0, 7); };
R.slipOf = (uid, mo) => S().exps.find(e => e.slip && e.pu === uid && e.mo === mo && !e.x) || null;
R.payItems = (uid, mo) => S().adv.filter(x => x.u === uid && !x.x && (x.mo || R.payMo(x.at)) === mo).sort(N.by('at'));
R.workDays = (uid, mo) => new Set(S().att.filter(a => a.u === uid).map(a => N.today(a.i)).filter(d => d.startsWith(mo))).size;
R.payRow = (u, mo) => {
  const slip = R.slipOf(u.id, mo), items = R.payItems(u.id, mo);
  if (slip) return Object.assign({ u, mo, slip, items }, slip.slip);
  /* a month paid before it ended leaves the rest of its commissions to the next one */
  const prev = R.slipOf(u.id, R.addMo(mo, -1)), a = N.parse(mo + '-01'), from = prev && prev.at < a ? prev.at + 1 : a, to = N.parse(R.addMo(mo, 1) + '-01');
  const pt = u.role === 'coach' ? Math.round(N.sum(S().pt.filter(x => x.coach === u.id && x.st === 'done' && x.at >= from && x.at < to), x => { const pk = R.ix().sub.get(x.sub); return pk && pk.n ? pk.price / pk.n : 0; }) * (u.ptPct || 0) / 100) : 0;
  const sales = u.salePct ? Math.round(N.sum(S().invs.filter(i => i.by === u.id && i.at >= from && i.at < to && i.st !== 'void'), i => i.tot) * u.salePct / 100) : 0;
  const of = k => N.sum(items.filter(x => (x.k || 'adv') === k), x => x.a), base = Math.round(u.sal || 0), bonus = of('bonus'), ded = of('ded'), adv = of('adv');
  return { u, mo, slip: null, items, base, ptPct: u.ptPct || 0, salePct: u.salePct || 0, pt, sales, bonus, ded, adv, net: Math.round(base + pt + sales + bonus - ded - adv) };
};
/* everyone who is owed something that month: who works here, and who was stopped but still has a line in it */
R.payroll = mo => S().users.filter(u => u.role !== 'owner' && (!u.since || String(u.since).slice(0, 7) <= mo) && (u.on || (u.offAt && u.offAt.slice(0, 7) >= mo) || R.slipOf(u.id, mo) || R.payItems(u.id, mo).length)).map(u => R.payRow(u, mo));
const payExp = (s, u, a, mt, why, ok, more) => { const e = Object.assign({ id: N.uid('e'), at: N.now(), cat: 'salary', a: Math.round(a), mt, why, by: N.me.id, b: N.branchId || u.b || 'b1', pu: u.id }, ok ? { ok } : null, more); s.exps.push(e); return e; };
R.payAdd = (k, u, a, why, mo, mt, ok) => !R.slipOf(u.id, mo) && N.tx(s => {
  const x = { id: N.uid('ad'), k, u: u.id, at: N.now(), a: Math.round(a), why, mo, by: N.me.id }; if (ok) x.ok = ok;
  if (k === 'adv') x.e = payExp(s, u, a, mt, 'سلفة ' + R.uname(u.id), ok).id;
  s.adv.push(x); A(s, 'payroll.' + k, 'user', u.id, R.uname(u.id) + ' · ' + N.mt(a) + ' · ' + why + ' · شهر ' + mo, null, ok);
  return x;
});
const backExp = (s, id, why, ok) => { const e = s.exps.find(y => y.id === id); if (!e || e.x) return; e.x = { at: N.now(), by: N.me.id }; if (e.a) payExp(s, R.user(e.pu), -e.a, e.mt, why, ok, { rev: e.id }); };
R.payDel = (id, ok) => { const i = S().adv.find(x => x.id === id); return !!i && !i.x && !R.slipOf(i.u, i.mo || R.payMo(i.at)) && N.tx(s => {
  const x = s.adv.find(y => y.id === id); x.x = { at: N.now(), by: N.me.id }; if (x.e) backExp(s, x.e, 'إلغاء سلفة ' + R.uname(x.u), ok);
  A(s, 'payroll.del', 'user', x.u, R.uname(x.u) + ' · ' + ({ bonus: 'حافز ', ded: 'خصم ' }[x.k] || 'سلفة ') + N.mt(x.a) + ' · ' + x.why, null, ok); return true;
}); };
R.paySet = (uid, v, ok) => N.tx(s => {
  const x = s.users.find(y => y.id === uid), old = { sal: x.sal || 0, ptPct: x.ptPct || 0, salePct: x.salePct || 0 }; Object.assign(x, v);
  A(s, 'payroll.set', 'user', uid, R.uname(uid) + ' · ' + N.mt(old.sal) + ' ← ' + N.mt(v.sal), { before: old, after: v }, ok);
});
/* the id is made from the person and the month, so two devices paying the same salary make one record and not two */
R.payOut = (u, mo, mt, ok) => {
  const x = R.payRow(u, mo), nx = R.addMo(mo, 1); if (x.slip) return 'المرتب ده اتصرف خلاص';
  if (x.net < 0 && R.slipOf(u.id, nx)) return 'مرتب الشهر اللي بعده اتصرف، فمينفعش يترحّل عليه حاجة';
  N.tx(s => {
    const n = s.exps.filter(e => e.slip && e.pu === u.id && e.mo === mo).length, id = 'sl' + u.id + '-' + mo + (n ? '-' + n : ''), v = Math.max(0, x.net);
    const { base, ptPct, salePct, pt, sales, bonus, ded, adv } = x;
    payExp(s, u, v, mt, 'مرتب ' + R.uname(u.id) + ' · ' + mo, ok, { id, mo, slip: { base, ptPct, salePct, pt, sales, bonus, ded, adv, net: v } });
    if (x.net < 0) s.adv.push({ id: 'ad' + id, k: 'adv', u: u.id, at: N.now(), a: -x.net, why: 'مرحّل من شهر ' + mo, mo: nx, by: N.me.id, slip: id });
    A(s, 'payroll.pay', 'user', u.id, R.uname(u.id) + ' · مرتب ' + mo + ' · ' + N.mt(v) + ' · ' + R.PAY_FROM[mt], null, ok);
  });
  return '';
};
R.payUndo = (id, ok) => {
  const e = S().exps.find(x => x.id === id); if (!e || e.x) return 'الصرف ده ملغي خلاص';
  const c = S().adv.find(x => x.slip === id && !x.x), nx = R.addMo(e.mo, 1);
  if (R.slipOf(e.pu, nx)) return 'مرتب الشهر اللي بعده اتصرف. الغيه هو الأول';
  N.tx(s => { if (c) s.adv.find(x => x.id === c.id).x = { at: N.now(), by: N.me.id }; backExp(s, id, 'إلغاء صرف مرتب ' + R.uname(e.pu) + ' · ' + e.mo, ok); A(s, 'payroll.undo', 'user', e.pu, R.uname(e.pu) + ' · مرتب ' + e.mo + ' · ' + N.mt(e.a), null, ok); });
  return '';
};

/* classes. A weekly slot may start on a date (f) and end on one (t, with off): that way an edit never rewrites the classes already held */
R.slotLive = (x, dk) => (!x.f || dk >= x.f) && (!x.off || (!!x.t && dk <= x.t));
R.slotsNow = () => S().sched.filter(x => !x.off);
R.slotsOn = (dk, b = N.branchId) => {
  const wd = N.wd(dk);
  return S().sched.filter(x => x.dw === wd && (!b || x.b === b) && R.slotLive(x, dk)).map(sl => {
    const start = N.parse(dk) + sl.tm * N.MIN;
    return { sl, d: dk, start, end: start + sl.dur * N.MIN, cls: R.cls(sl.c), cx: S().cxl.find(c => c.sl === sl.id && c.d === dk) };
  }).sort(N.by('start'));
};
R.cancelClass = (inst, why) => N.tx(s => {
  s.cxl.push({ id: N.uid('x'), sl: inst.sl.id, d: inst.d, why, by: N.me.id, at: N.now() });
  A(s, 'class.cancelled', 'class', inst.sl.id, R.cls(inst.sl.c).ar + ' ' + N.fd(inst.d) + ' · ' + why);
});
/* there is no booking: a class from a pack is counted at the desk when the member comes */
R.useClass = sub => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id), dk = N.today(); if (!x || x.k !== 'cls' || x.st !== 'ok' || x.s > dk || x.e < dk || x.u >= x.n) return null;
  x.u++; A(s, 'class.came', 'member', x.m, (R.mem(x.m) || {}).name + ' · فاضل ' + (x.n - x.u) + ' من ' + x.n); return x;
});

/* the weekly schedule: owner, manager, and anyone given 'classes'. New kinds of class are for the owner and manager */
R.canTypes = (u = N.me) => R.can('classes', u) && !!u && ['owner', 'manager'].includes(u.role);
R.classTypes = () => S().classes.filter(c => !c.off);
/* an edit counts from today, or from tomorrow when today's class (old time or new) has already started */
R.slotFrom = (...sl) => { const dk = N.today(), wd = N.wd(dk); return sl.some(x => x && x.dw === wd && N.parse(dk) + x.tm * N.MIN <= N.now()) ? N.addD(dk, 1) : dk; };
const clash = (a, b) => a.dw === b.dw && a.tm < b.tm + b.dur && b.tm < a.tm + a.dur;
R.slotWarn = (d, exceptId) => {
  const out = [], h = (R.branch(d.b) || { hours: [] }).hours[d.dw], t = x => R.cls(x.c).ar + ' ' + N.WD[x.dw] + ' ' + N.fmin(x.tm);
  R.slotsNow().filter(x => x.id !== exceptId && x.b === d.b && clash(x, d)).forEach(x => {
    if (x.coach === d.coach) out.push(R.uname(d.coach) + ' عنده ' + t(x) + ' في نفس الوقت');
    else if (x.room === d.room && String(d.room).includes(' · ')) out.push('المكان ده فيه ' + t(x) + ' في نفس الوقت');
  });
  if (!h) out.push('الجيم مقفول يوم ' + N.WD[d.dw]); else if (d.tm < h[0] || d.tm + d.dur > h[1]) out.push('برّه مواعيد الجيم يوم ' + N.WD[d.dw] + ' (' + R.hoursText(d.b, d.dw) + ')');
  return out;
};
const slotName = x => (R.cls(x.c) || {}).ar + ' ' + N.WD[x.dw] + ' ' + N.fmin(x.tm);
R.addSlots = (d, dws) => R.can('classes') ? N.tx(s => dws.map(dw => {
  const x = Object.assign({ id: N.uid('sl') }, d, { dw, g: d.fl }); x.f = R.slotFrom(x);
  s.sched.push(x); A(s, 'class.add', 'class', x.id, slotName(x) + ' · ' + R.uname(x.coach) + ' · ' + x.cap + ' مكان · من ' + N.fd(x.f), { after: d }); return x;
})) : null;
const SLK = ['c', 'dw', 'tm', 'dur', 'coach', 'cap', 'fl', 'room'];
R.editSlot = (id, d) => R.can('classes') ? N.tx(s => {
  const x = s.sched.find(y => y.id === id); if (!x || x.off) return null;
  const was = Object.assign({}, x), ks = SLK.filter(k => d[k] !== x[k]); if (!ks.length) return { from: null };
  const from = R.slotFrom(was, Object.assign({}, x, d)), hard = ks.some(k => !['cap', 'room'].includes(k));
  if (hard && !(x.f && x.f >= from)) {   // the classes held so far keep their own copy, exactly as they were
    const old = Object.assign({}, was, { id: N.uid('sl'), off: true, t: N.addD(from, -1) });
    s.sched.push(old);
    s.cxl.forEach(y => { if (y.sl === id && y.d < from) y.sl = old.id; });
    x.f = from;
  }
  ks.forEach(k => { x[k] = d[k]; }); x.g = x.fl;
  const pick = o => Object.fromEntries(ks.map(k => [k, o[k]]));
  A(s, 'class.edit', 'class', id, slotName(was) + (ks.some(k => ['c', 'dw', 'tm'].includes(k)) ? ' بقى ' + slotName(x) : '') + ' · من ' + N.fd(from), { before: pick(was), after: pick(x) });
  return { from, was };
}) : null;
R.delSlot = id => R.can('classes') ? N.tx(s => {
  const x = s.sched.find(y => y.id === id); if (!x || x.off) return null;
  const from = R.slotFrom(x); x.off = true; x.t = N.addD(from, -1);
  A(s, 'class.del', 'class', id, slotName(x) + ' · ' + R.uname(x.coach) + ' · من ' + N.fd(from));
  return { from, was: Object.assign({}, x) };
}) : null;
R.saveType = (id, d) => R.canTypes() ? N.tx(s => {
  let x = id && s.classes.find(y => y.id === id);
  if (!x) { x = Object.assign({ id: N.uid('k') }, d); s.classes.push(x); A(s, 'classtype.add', 'classtype', x.id, x.ar); return x; }
  const ks = Object.keys(d).filter(k => d[k] !== x[k]); if (!ks.length) return x;
  const pick = o => Object.fromEntries(ks.map(k => [k, o[k]])), was = pick(x);
  Object.assign(x, d); A(s, 'classtype.edit', 'classtype', x.id, x.ar, { before: was, after: pick(x) }); return x;
}) : null;
R.delType = id => R.canTypes() && !R.slotsNow().some(y => y.c === id) ? N.tx(s => { const x = s.classes.find(y => y.id === id); x.off = true; A(s, 'classtype.del', 'classtype', id, x.ar); return x; }) : null;

/* PT */
R.ptPacks = m => R.subsOf(m).filter(x => x.k === 'pt' && x.st === 'ok');
R.ptDone = (sess, ok) => N.tx(s => {
  const x = s.pt.find(y => y.id === sess.id); x.st = ok ? 'done' : 'no'; x.done = N.now(); x.by = N.me.id;
  const pk = s.subs.find(y => y.id === x.sub); if (pk) pk.u = (pk.u || 0) + 1;
  A(s, ok ? 'pt.done' : 'pt.noshow', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + R.uname(x.coach));
});
R.ptBook = (pack, at) => N.tx(s => { const x = { id: N.uid('t'), sub: pack.id, m: pack.m, coach: pack.coach, at, st: 'plan', by: N.me.id }; s.pt.push(x); A(s, 'pt.book', 'member', pack.m, (R.mem(pack.m) || {}).name + ' · ' + N.fdt(at)); return x; });

/* members */
R.addMember = d => N.tx(s => {
  const memNo = N.nextNo(s, 'mem');
  const m = Object.assign({ id: N.uid('m'), no: memNo, joined: N.now(), b: N.branchId || 'b1', tags: [], notes: [], card: 1, qs: N.crypto.hex(N.crypto.rand(16)) }, d);
  s.members.push(m);
  A(s, 'member.add', 'member', m.id, m.name + ' #' + m.no);
  return m;
});
R.editMember = (m, patch, what) => N.tx(s => {
  const x = s.members.find(y => y.id === m.id);
  const before = {}; Object.keys(patch).forEach(k => before[k] = x[k]);
  Object.assign(x, patch);
  const keys = Object.keys(patch).filter(k => k !== 'photo');
  const cut = v => typeof v === 'string' ? v.slice(0, 200) : v === undefined ? null : v, pickOf = o => Object.fromEntries(keys.map(k => [k, cut(o[k])]));
  A(s, what || 'member.edit', 'member', x.id, x.name, keys.length ? { before: pickOf(before), after: pickOf(x) } : null);
  return x;
});
R.note = (m, t) => N.tx(s => { const x = s.members.find(y => y.id === m.id); x.notes = x.notes || []; x.notes.push({ at: N.now(), u: N.me.id, t }); A(s, 'member.note', 'member', x.id, x.name + ' · ' + String(t).slice(0, 120)); });
R.dupes = (phone, nid, exceptId) => {
  const ph = N.normPhone(phone);
  return S().members.filter(m => m.id !== exceptId && ((ph && ph.length >= 10 && (m.ph === ph || m.ph2 === ph)) || (nid && m.nid && m.nid === nid)));
};
R.search = (q, lim = 8) => {
  q = String(q || '').trim(); if (!q) return [];
  const digits = q.replace(/\D/g, '');
  const ix = R.ix();
  if (/^\d{3,6}$/.test(q) && ix.no.get(q)) return [ix.no.get(q)];
  const norm = s => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
  const nq = norm(q);
  const res = [];
  for (const m of S().members) {
    let sc = 0;
    const nn = norm(m.name);
    if (digits.length >= 3 && (m.ph.includes(digits) || String(m.no).startsWith(digits) || (m.nid || '').includes(digits))) sc = String(m.no) === digits ? 100 : m.ph.endsWith(digits) ? 60 : 40;
    else if (nn.startsWith(nq)) sc = 80;
    else if (nn.split(' ').some(w => w.startsWith(nq))) sc = 60;
    else if (nq.length > 2 && nn.includes(nq)) sc = 30;
    if (sc) { if (m.arch) sc -= 20; res.push([sc + (R.lastIn(m) ? R.lastIn(m).t / 1e13 : 0), m]); }
  }
  return res.sort((a, b) => b[0] - a[0]).slice(0, lim).map(x => x[1]);
};

/* QR codes: card (static, signed, serial) + phone (rotating every 30 s) */
R.cardCode = async m => { const sig = (await N.crypto.hmac(S().meta.gk, 'C|' + m.no + '|' + (m.card || 1))).slice(0, 10); return 'HD1.C.' + m.no + '.' + (m.card || 1) + '.' + sig; };
R.WIN = 30;
R.phoneCode = async (m, t = N.now()) => { const w = Math.floor(t / 1000 / R.WIN); const sig = (await N.crypto.hmac(m.qs, 'P|' + m.no + '|' + w)).slice(0, 10); return 'HD1.P.' + m.no + '.' + w + '.' + sig; };
R.readCode = async (code, t = N.now()) => {
  const raw = String(code || '').trim();
  const p = raw.split('.');
  if (p[0] !== 'HD1') {
    if (/^\d{3,6}$/.test(raw)) { const m = R.byNo(raw); return m ? { m, kind: 'no' } : { err: 'رقم عضوية مش موجود' }; }
    return { err: 'الكود ده مش بتاع الجيم' };
  }
  const m = R.byNo(p[2]); if (!m) return { err: 'العضو مش موجود' };
  if (p[1] === 'C') {
    const sig = (await N.crypto.hmac(S().meta.gk, 'C|' + m.no + '|' + p[3])).slice(0, 10);
    if (sig !== p[4]) return { err: 'كارت مزوّر', m, bad: true };
    if (+p[3] !== (m.card || 1)) return { err: 'كارت قديم اتلغى (اتعمل بدل فاقد)', m, bad: true };
    return { m, kind: 'card' };
  }
  if (p[1] === 'P') {
    const w = Math.floor(t / 1000 / R.WIN), cw = +p[3];
    if (Math.abs(w - cw) > 1) return { err: 'الكود قديم. افتح الأبلكيشن تاني', m, bad: true };
    const sig = (await N.crypto.hmac(m.qs, 'P|' + m.no + '|' + cw)).slice(0, 10);
    if (sig !== p[4]) return { err: 'كود مش سليم', m, bad: true };
    return { m, kind: 'phone' };
  }
  return { err: 'كود مش معروف' };
};

/* alerts — the list of things that need a human today */
R.alerts = (b = N.branchId) => {
  const s = S(), dk = N.today(), rules = s.settings.rules, out = [];
  const mine = m => !b || m.b === b;
  const act = s.members.filter(m => !m.arch && mine(m));
  const exp3 = [], expired = [], debts = [], bday = [], frozenEnd = [], away = [];
  for (const m of act) {
    const st = R.status(m, dk);
    if (st.k === 'expiring' && st.left.days <= 3) exp3.push(m);
    if (st.k === 'expired' && st.sub.k !== 'pass' && N.diffD(st.sub.e, dk) <= 7 && !R.nextSub(m, st.sub)) expired.push(m);
    const bal = R.balance(m); if (bal.over > 0) debts.push(m);
    if (m.dob && m.dob.slice(5) === dk.slice(5)) bday.push(m);
    if (st.sub) { const z = R.frozenOn(st.sub, dk); if (z && N.diffD(dk, z.t) <= 2) frozenEnd.push(m); }
    if (['active', 'expiring'].includes(st.k)) { const li = R.lastIn(m); if (!li || N.diffD(N.today(li.t), dk) >= 14) away.push(m); }
  }
  const reqs = s.reqs.filter(r => r.st === 'new');
  if (reqs.length) out.push({ k: 'reqs', tone: 'ac', n: reqs.length, t: 'طلبات من الأبلكيشن', go: '#/requests' });
  if (exp3.length) out.push({ k: 'exp', tone: 'warn', n: exp3.length, t: 'اشتراكات بتخلص خلال 3 أيام', go: '#/members?f=expiring', list: exp3 });
  if (debts.length) out.push({ k: 'debt', tone: 'bad', n: debts.length, t: 'فلوس متأخرة', go: '#/money/debts', list: debts });
  if (expired.length) out.push({ k: 'expired', tone: 'bad', n: expired.length, t: 'خلصوا الأسبوع ده ومجدّدوش', go: '#/members?f=expired', list: expired });
  if (bday.length) out.push({ k: 'bday', tone: 'ok', n: bday.length, t: 'أعياد ميلاد النهارده', go: '#/messages', list: bday });
  if (frozenEnd.length) out.push({ k: 'frz', tone: 'vio', n: frozenEnd.length, t: 'تجميد بيخلص قريب', go: '#/members?f=frozen', list: frozenEnd });
  if (away.length) out.push({ k: 'away', tone: 'warn', n: away.length, t: 'بقالهم أسبوعين مجوش', go: '#/members?f=away', list: away });
  return out;
};

/* message queue */
R.fill = (t, m, extra = {}) => {
  const st = m ? R.status(m) : {}; const s = S();
  const v = Object.assign({ name: m ? m.name.split(' ')[0] : '', full: m ? m.name : '', no: m ? m.no : '', gym: s.gym.ar, plan: st.sub ? (R.plan(st.sub.p) || {}).ar : '', end: st.sub ? N.fd(st.sub.e) : '', days: st.left ? N.days(Math.max(0, st.left.days)) : '', phone: N.fph(s.gym.phone) }, extra);
  return String(t).replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : '');
};
R.queue = (b = N.branchId) => {
  const s = S(), dk = N.today(), out = [];
  const sentToday = new Set(s.sent.filter(x => N.today(x.at) === dk).map(x => x.k + '|' + x.m));
  const recent = new Set(s.sent.filter(x => N.diffD(N.today(x.at), dk) < 6).map(x => x.k + '|' + x.m));
  const tpl = k => s.tpls.find(x => x.k === k);
  const push = (k, m, extra) => { if (sentToday.has(k + '|' + m.id) || recent.has(k + '|' + m.id)) return; const t = tpl(k); if (t) out.push({ k, m, text: R.fill(t.t, m, extra), tpl: t }); };
  for (const m of s.members) {
    if (m.arch || (b && m.b !== b)) continue;
    const st = R.status(m, dk);
    if (N.today(m.joined) === dk) push('welcome', m);
    if (st.k === 'expiring' && st.left.days <= 3 && st.left.days >= 1) push('expiring', m);
    if (st.k === 'expired' && N.diffD(st.sub.e, dk) === 1 && !R.nextSub(m, st.sub)) push('expired', m);
    const bal = R.balance(m); if (bal.over > 0) push('debt', m, { amount: N.mt(bal.due), due: N.fd(bal.next) });
    if (m.dob && m.dob.slice(5) === dk.slice(5)) push('bday', m);
    if (['active', 'expiring'].includes(st.k)) { const li = R.lastIn(m); const d = li ? N.diffD(N.today(li.t), dk) : 99; if (d === 14 || d === 21) push('away', m, { days: N.days(d) }); }
    if (st.sub) { const z = R.frozenOn(st.sub, dk); if (z && N.diffD(dk, z.t) === 1) push('freeze', m, { date: N.fd(N.addD(z.t, 1)) }); }
  }
  return out;
};
R.markSent = (m, k) => N.tx(s => { s.sent.push({ id: N.uid('w'), m: m.id, k, at: N.now(), by: N.me && N.me.id }); A(s, 'wa.sent', 'member', m.id, m.name + ' · ' + k); });
})();
