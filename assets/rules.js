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
  ['extend', 'Extend / move dates', 'تمديد وتعديل تواريخ'],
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
  reception: { en: 'Reception', ar: 'استقبال', perms: ['checkin', 'member_create', 'member_edit', 'member_phone', 'sell', 'messages', 'cash_move'] },
  coach: { en: 'Coach', ar: 'كابتن', perms: ['member_medical'] },
};
/* some things stay with these roles whatever the permissions page or one person's extras say */
R.ONLY = { refund: ['owner'], extend: ['owner', 'manager'], freeze: ['owner', 'manager'] };
R.boss = (u = N.me) => !!u && ['owner', 'manager'].includes(u.role);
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
/* a payment row may carry the coach's half of a private pack (cs, for the coach cu). Paid in cash, that half is put aside for
   the coach and never enters the drawer. Paid any other way it reaches the gym's account, and reception takes the coach's half
   out as an ordinary expense (R.coachOwed / R.coachPay). It is never part of a salary. */
R.PT_SHARE = .5;
R.aside = p => p.ca != null ? p.ca : p.mt === 'cash' ? p.cs || 0 : 0;
R.gymA = p => p.a - R.aside(p);
/* how much of this invoice is private packs, after its discount */
const ptPart = (s, inv) => N.sum(inv.lines.filter(l => l.k === 'pt'), l => { const x = l.sub && s.subs.find(y => y.id === l.sub); return x ? x.price : inv.sub > 0 ? l.t * inv.tot / inv.sub : 0; });
const invPays = (s, id) => s.pays.filter(p => p.inv === id);
/* every row of money goes through here: it works out the coach's half (exactly half over the whole invoice, whatever way it
   was paid) and remembers the seller's commission rate of that day */
const pushPay = (s, inv, row) => {
  const L = invPays(s, inv.id), before = N.sum(L, p => p.a), csBefore = N.sum(L, p => p.cs || 0), pt = ptPart(s, inv);
  const p = Object.assign({ id: N.uid('p'), inv: inv.id, at: N.now(), by: N.me && N.me.id, b: N.branchId || 'b1' }, row, { a: Math.round(row.a) });
  if (pt > 0 && inv.tot > 0 && (inv.sh || csBefore)) {
    const line = inv.lines.find(l => l.k === 'pt'), sub = line && line.sub && s.subs.find(y => y.id === line.sub);
    const want = Math.round(Math.max(0, before + p.a) * pt / inv.tot * R.PT_SHARE);
    let cs = want - csBefore; if (p.a > 0) cs = N.clamp(cs, 0, p.a); else cs = N.clamp(cs, p.a, 0);
    if (cs) { p.cs = cs; if (cs < 0 && p.mt === 'cash') p.ca = -Math.min(-cs, Math.max(0, N.sum(L, R.aside)));   // the coach gives back only what they were handed in cash
      p.cu = (sub && sub.coach) || (line && line.coach) || null; }
  }
  const seller = s.users.find(u => u.id === inv.by); if (seller) p.sp = seller.salePct || 0;
  s.pays.push(p); return p;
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
/* the business day runs to 4 AM, but something sold after midnight starts on the date it was sold: both count as begun */
const begun = (x, dk) => x.s <= dk || (dk === N.today() && x.s <= N.dk(N.now()));
R.begun = begun;
/* a class or private pack that opens the door by itself: running, and with sessions left */
R.livePack = (m, dk = N.today()) => R.subsOf(m).filter(x => (x.k === 'cls' || x.k === 'pt') && x.st === 'ok' && begun(x, dk) && dk <= x.e && (x.u || 0) < (x.n == null ? 1e9 : x.n)).sort((a, b) => (a.k === 'cls' ? 0 : 1) - (b.k === 'cls' ? 0 : 1) || (a.e < b.e ? -1 : 1))[0] || null;
R.mainSub = (m, dk = N.today()) => {
  const subs = R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.st === 'ok');
  const cur = subs.filter(x => begun(x, dk) && dk <= x.e);
  /* an open plan is used before one that counts sessions */
  const usable = cur.filter(x => x.n == null || (x.u || 0) < x.n);
  if (usable.length) return usable.sort((a, b) => (a.n == null ? 0 : 1) - (b.n == null ? 0 : 1) || (a.e < b.e ? -1 : 1))[0];
  const pack = R.livePack(m, dk), fut = subs.filter(x => !begun(x, dk)).sort(N.by('s'))[0];
  /* the sessions are finished and the next plan is already paid for: it takes over at once */
  if (cur.length && fut && !cur.some(x => x.k === 'pass')) return fut;
  if (pack) return pack;
  if (cur.length) return cur.sort(N.by('e'))[0];
  if (fut) return fut;
  const real = subs.filter(x => x.k !== 'pass');
  return (real.length ? real : subs).sort(N.by('e')).pop() || null;
};
/* the paid plan that starts by itself on the next entry, because the one before it has no sessions left */
R.takesOver = (m, sub, dk = N.today()) => !!sub && !begun(sub, dk) && R.subsOf(m).some(x => x !== sub && ['time', 'sess'].includes(x.k) && x.st === 'ok' && begun(x, dk) && dk <= x.e && x.n != null && (x.u || 0) >= x.n);
R.nextSub = (m, sub, dk = N.today()) => R.subsOf(m).find(x => x !== sub && R.ACCESS.includes(x.k) && x.st === 'ok' && !begun(x, dk));
/* the first free day after everything already paid for */
R.liveSubs = m => R.subsOf(m).filter(x => R.ACCESS.includes(x.k) && x.k !== 'pass' && x.st === 'ok' && x.e >= N.today() && (x.n == null || (x.u || 0) < x.n));
R.startFor = m => { const d0 = N.dk(N.now()), L = m ? R.liveSubs(m) : []; if (!L.length) return d0; const n = N.addD(L.map(x => x.e).sort().pop(), 1); return n > d0 ? n : d0; };
R.status = (m, dk = N.today()) => {
  const ix = R.ix(); const key = m.id + '|' + dk;
  if (ix.st.has(key)) return ix.st.get(key);
  let r;
  const sub = R.mainSub(m, dk);
  const rules = S().settings.rules;
  if (m.ban) r = { k: 'ban', tone: 'bad', en: 'Blocked', ar: 'موقوف' };
  else if (m.arch) r = { k: 'arch', tone: '', en: 'Archived', ar: 'أرشيف' };
  else if (!sub) r = { k: 'none', tone: '', en: 'No plan', ar: 'مفيش اشتراك' };
  else if (R.takesOver(m, sub, dk)) r = { k: 'active', tone: 'ok', en: 'Ready', ar: 'الجديد جاهز', auto: true };
  else if (!begun(sub, dk)) r = { k: 'future', tone: 'ac', en: 'Starts soon', ar: 'بيبدأ ' + N.fd(sub.s) };
  else if (sub.e < dk && sub.k === 'pass') r = { k: 'visitor', tone: '', en: 'Visitor', ar: 'زائر يوم' };
  else if (sub.k === 'pass' && (sub.u || 0) < (sub.n || 1)) r = { k: 'active', tone: 'ok', en: 'Day pass', ar: 'تذكرة يوم' };
  else if (sub.e < dk) r = { k: 'expired', tone: 'bad', en: 'Expired', ar: 'منتهي' };
  else if (R.frozenOn(sub, dk)) r = { k: 'frozen', tone: 'vio', en: 'Frozen', ar: 'متجمّد' };
  else {
    const L = R.left(sub, dk);
    if (L.sess != null && L.sess <= 0) r = { k: 'used', tone: 'bad', en: 'No sessions', ar: 'الحصص خلصت' };
    else if (L.days <= rules.expDays || (L.sess != null && L.sess <= rules.lowSess)) r = { k: 'expiring', tone: 'warn', en: 'Expiring', ar: 'قرّب يخلص' };
    else r = { k: 'active', tone: 'ok', en: 'Active', ar: 'شغّال' };
    if (['cls', 'pt'].includes(sub.k)) { r.pack = sub.k; if (r.k === 'active') { r.en = sub.k === 'cls' ? 'Class pack' : 'Private'; r.ar = sub.k === 'cls' ? 'باقة كلاسات' : 'برايفت'; } }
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
  const st = R.status(m, dk); let sub = st.sub, start = null;
  /* a class or private pack opens the door by itself while it has sessions left, also when the gym plan is frozen */
  if (sub && !['cls', 'pt'].includes(sub.k) && ['frozen', 'future', 'expired', 'used'].includes(st.k)) sub = R.livePack(m, dk) || sub;
  if (m.ban) add('deny', 'ban', 'العضو موقوف' + (m.ban.why ? ': ' + m.ban.why : ''), null);
  if (m.arch) add('deny', 'arch', 'العضوية في الأرشيف', { a: 'restore', l: 'رجّعه' });
  if (!sub) add('deny', 'none', 'مفيش اشتراك', { a: 'renew', l: 'اشترك' });
  else {
    const L = R.left(sub, dk), p = R.plan(sub.p) || {};
    if (st.auto && sub === st.sub) { start = sub.id; add('ok', 'auto', 'حصص الباقة اللي فاتت خلصت، و' + (p.ar || 'الجديدة') + ' هتبدأ دلوقتي', null); }
    else if (!begun(sub, dk)) add('deny', 'future', 'الاشتراك بيبدأ ' + N.fd(sub.s), R.can('extend') ? { a: 'startnow', l: 'ابدأه النهارده' } : null);
    else if (sub.e < dk) {
      const ago = N.diffD(sub.e, dk);
      if (ago <= (rules.grace || 0)) add('warn', 'grace', 'خلص من ' + N.days(ago) + ' (فترة سماح)', { a: 'renew', l: 'جدّد' });
      else add('deny', 'expired', 'الاشتراك خلص ' + (ago === 1 ? 'إمبارح' : 'من ' + N.days(ago)), { a: 'renew', l: 'جدّد' });
    } else if (R.frozenOn(sub, dk)) add('deny', 'frozen', 'الاشتراك متجمّد لحد ' + N.fd(R.frozenOn(sub, dk).t), R.can('freeze') ? { a: 'unfreeze', l: 'فك التجميد' } : null);
    else if (L.sess != null && L.sess <= 0) add('deny', 'used', 'الحصص خلصت (' + sub.n + ' من ' + sub.n + ')', { a: 'renew', l: 'جدّد' });
    else {
      if (p.br !== 'all' && sub.b && sub.b !== b) add('deny', 'branch', 'اشتراكه في فرع ' + (R.branch(sub.b) || {}).name + ' بس', { a: 'override', l: 'دخول استثنائي' });
      if (p.win) { const mn = N.minOfDay(at); if (mn < p.win[0] || mn >= p.win[1]) add('deny', 'window', 'باقته ' + p.ar + ' من ' + N.fmin(p.win[0]) + ' لـ ' + N.fmin(p.win[1]) + ' بس', { a: 'override', l: 'دخول استثنائي' }); }
      if (L.days <= rules.expDays && sub.k !== 'pass') add('warn', 'exp', L.days <= 1 ? 'آخر يوم في الاشتراك النهارده' : 'فاضل ' + N.days(L.days) + ' على الاشتراك', { a: 'renew', l: 'جدّد' });
      if (L.sess != null && L.sess <= rules.lowSess && sub.k !== 'pass') add('warn', 'lowsess', L.sess === 1 ? 'دي آخر حصة' : 'فاضل ' + N.sess(L.sess) + ' بس', { a: 'renew', l: 'جدّد' });
      if (sub.k === 'cls') add('info', 'pack', 'داخل بباقة الكلاسات، والدخول بيتحسب كلاس', null);
      if (sub.k === 'pt') add('info', 'pack', 'داخل بباقة البرايفت مع ' + R.uname(sub.coach) + '. الحصة بيسجلها الكابتن', null);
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
  const rq = S().reqs.filter(r => r.m === m.id && r.st === 'new' && R.reqSee(r));
  if (rq.length) add('info', 'req', 'عنده طلب: ' + R.REQ[rq[0].k], { a: 'reqs', l: 'شوف الطلب', id: rq[0].id });
  const v = out.some(x => x.lv === 'deny') ? 'deny' : out.some(x => x.lv === 'warn') ? 'warn' : 'ok';
  const order = { deny: 0, warn: 1, ok: 2, info: 3 };
  out.sort((a, b2) => order[a.lv] - order[b2.lv]);
  return { v, reasons: out, st, sub, b, start };
};
R.REQ = { freeze: 'تجميد', renew: 'تجديد', pt: 'برايفت', info: 'استفسار', cancel: 'إلغاء', pay: 'دفع من الأبلكيشن', guest: 'ضيف', transfer: 'طلب قديم', issue: 'بلاغ مشكلة', feedback: 'تقييم', program: 'برنامج تمرين', profile: 'تعديل بيانات', delete: 'حذف الحساب' };

/* ---------- actions (each one is a transaction + audit) ---------- */
const A = N.audit.add;
/* sessions used = the entries, classes and private sessions really recorded on the plan (plus u0: what was used before this
   counting began). Two devices that each record one entry then end with two, instead of one overwriting the other. */
const counted = (s, x) => N.sum(s.ins, r => r.s === x.id && !r.v ? 1 : 0) + (x.cu || []).filter(c => !c.x).length + (x.k === 'pt' ? N.sum(s.pt, t => t.sub === x.id && (t.st === 'done' || t.st === 'no') ? 1 : 0) : 0);
const use = (s, x, by) => { if (x.n == null) return; if (x.u0 == null) x.u0 = Math.max(0, (x.u || 0) - (counted(s, x) - by)); x.u = Math.max(0, x.u0 + counted(s, x)); };
R.recount = s => { let n = 0; s.subs.forEach(x => { if (x.n == null || x.u0 == null) return; const u = Math.max(0, x.u0 + counted(s, x)); if (u !== x.u) { x.u = u; n++; } }); return n; };
/* days added to a plan are kept one by one (exts), so two devices adding days at the same time both count */
const addDays = (x, d, k, more) => { if (!d) return; (x.exts = x.exts || []).push(Object.assign({ id: N.uid('d'), k, d, at: N.now(), by: N.me && N.me.id }, more)); x.e = N.addD(x.e, d); };
/* move a plan that has not begun to another day, keeping its length */
const moveSub = (x, dk, why) => { const d = N.diffD(x.s, dk); if (!d) return; (x.exts = x.exts || []).push({ id: N.uid('d'), k: 'mv', d, mv: 1, why, at: N.now(), by: N.me && N.me.id }); x.s = N.addD(x.s, d); x.e = N.addD(x.e, d); };
/* the running plan ended early (cancelled or voided): the paid one waiting behind it does not wait for the old date */
const pullNext = (s, x, wasE) => {
  if (!R.ACCESS.includes(x.k) || x.k === 'pass') return;
  const dk = N.dk(N.now()), rest = s.subs.filter(y => y !== x && y.m === x.m && y.st === 'ok' && R.ACCESS.includes(y.k) && y.k !== 'pass');
  if (rest.some(y => y.s <= dk && dk <= y.e)) return;
  const q = rest.filter(y => y.s > dk).sort(N.by('s')); if (!q.length || q[0].s !== N.addD(wasE, 1)) return;
  const d = N.diffD(q[0].s, dk); q.forEach(y => { const e = N.addD(y.s, d); moveSub(y, e, 'next'); });
};
R.checkin = (m, o = {}) => N.tx(s => {
  const ev = o.ev || R.evaluate(m, o);
  const dk = N.today();
  if (ev.start) { const x = s.subs.find(y => y.id === ev.start); if (x && !begun(x, dk)) moveSub(x, dk, 'auto'); }
  const now = ev.sub && s.subs.find(y => y.id === ev.sub.id);
  const sub = now && begun(now, dk) && dk <= now.e ? now : null;
  const rec = { id: N.uid('i'), m: m.id, t: o.at || N.now(), b: o.b || N.branchId || 'b1', fl: R.floorOf(m), by: o.by || (N.me && N.me.id) || 'sys' };
  if (o.ov) rec.ov = o.ov;
  if (o.src) rec.src = o.src;
  s.ins.push(rec);
  /* a private session is counted when the coach marks it done, not at the door */
  if (sub) { if (sub.k !== 'pt') { rec.s = sub.id; use(s, sub, 1); } else rec.pk = sub.id; }
  A(s, o.ov ? 'checkin.override' : 'checkin', 'member', m.id, m.name + (o.ov ? ' · ' + o.ov.why : ''), o.ov ? { reasons: ev.reasons.filter(r => r.lv === 'deny').map(r => r.k) } : null, o.ov && o.ov.by);
  return rec;
});
R.undoCheckin = id => N.tx(s => {
  const r = s.ins.find(x => x.id === id); if (!r || r.v) return;
  r.v = { at: N.now(), by: N.me && N.me.id };
  if (r.s) { const sub = s.subs.find(x => x.id === r.s); if (sub) use(s, sub, -1); }
  A(s, 'checkin.undo', 'member', r.m, (R.mem(r.m) || {}).name);
});
R.checkout = id => N.tx(s => { const r = s.ins.find(x => x.id === id); if (r && !r.o) { r.o = N.now(); A(s, 'checkout', 'member', r.m, (R.mem(r.m) || {}).name); } });
R.inside = (b = N.branchId, ts = N.now(), fl) => {
  const start = N.bdStart(ts), auto = S().settings.rules.autoOut * N.MIN;
  return S().ins.filter(x => !x.v && x.t >= start && (!b || x.b === b) && !x.o && ts - x.t < auto && x.t <= ts && (!fl || fl === 'all' || R.recFl(x) === fl));
};
R.todayIns = (b = N.branchId, fl) => { const st = N.bdStart(); return S().ins.filter(x => !x.v && x.t >= st && (!b || x.b === b) && (!fl || fl === 'all' || R.recFl(x) === fl)); };

/* ---------- requests ---------- */
/* a complaint about the staff is for the owner and manager only, and so is a freeze to decide */
R.reqBoss = r => r.k === 'issue' && ['staff', 'coach'].includes(r.cat);
R.reqSee = (r, u = N.me) => !R.reqBoss(r) || R.boss(u);
R.reqOpen = () => S().reqs.filter(r => r.st === 'new' && R.reqSee(r));
/* st: done = finished, no = refused. why = what the member reads */
R.reqEnd = (id, st, more = {}) => N.tx(s => { const r = s.reqs.find(x => x.id === id); if (!r || r.st !== 'new') return null; Object.assign(r, more, { st, by: N.me.id, at2: N.now() }); A(s, 'request.' + st, 'member', r.m, (R.mem(r.m) || {}).name + ' · ' + (R.REQ[r.k] || r.k) + (more.why || more.ans ? ' · ' + (more.why || more.ans) : '')); return r; });
R.askFreeze = (m, sub, from, days, why) => N.tx(s => { const r = { id: N.uid('rq'), m: m.id, k: 'freeze', d: 'تجميد ' + N.days(days) + ' من ' + N.fd(from) + (why ? ' · ' + why : ''), fz: { sub: sub.id, from, days, why }, at: N.now(), st: 'new', src: 'desk', from: N.me.id }; s.reqs.push(r); A(s, 'request.new', 'member', m.id, m.name + ' · ' + r.d); return r; });

/* pricing */
const wasVoid = x => x.st === 'cxl' && x.cx && x.cx.why === 'فاتورة ملغية';
/* only someone who has subscribed at the gym before can renew from the app */
R.canRenewApp = m => !!m && !m.ban && !m.arch && R.subsOf(m).some(x => x.k !== 'pass' && !wasVoid(x));
R.isStudent = m => !!m && (m.tags || []).includes('student');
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
R.quote = ({ plan, m, promo, disc = 0, discPct = false, extra = [] }) => {
  const lines = [];
  const p = R.plan(plan);
  if (p) lines.push({ k: 'sub', ref: p.id, d: p.ar, q: 1, p: p.price, t: p.price });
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
/* the price the member saw when they paid stays good for two days after it changes */
R.priceOk = (p, t, at = N.now()) => Math.round(t) === Math.round(p.price) || (p.was || []).some(w => Math.round(w.price) === Math.round(t) && at - w.till < 48 * N.HOUR);
R.checkAppOrder = (o, m, at) => {
  const bad = why => ({ ok: false, why });
  const num = x => typeof x === 'number' && isFinite(x) && x >= 0;
  if (!o || !Array.isArray(o.lines) || !o.lines.length || o.lines.length > 3) return bad('الطلب ناقص');
  if (o.upgrade || o.promo || o.prAmt || o.disc) return bad('الطلب فيه خصم أو ترقية، ودول مش بيتعملوا من الأبلكيشن');
  if (!['plan', 'due'].includes(o.kind)) return bad('نوع الطلب ده مش بيتدفع من الأبلكيشن');
  if (o.kind === 'plan' && !R.canRenewApp(m)) return bad('الأبلكيشن للتجديد بس، والعضو ده ما اشتركش قبل كده');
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
      if (p.k === 'pt' || p.k === 'pass') return bad('الباقة دي مش بتتباع من الأبلكيشن');
      if (p.tag === 'student' && !R.isStudent(m)) return bad('باقة الطلبة للي متعلّم عليه طالب بس');
      if (!R.priceOk(p, l.t, at)) return bad('سعر ' + p.ar + ' في الطلب ' + N.mt(l.t) + '، والسعر الحالي ' + N.mt(p.price));
      if (l.coach) { const c = R.user(l.coach); if (!c || c.role !== 'coach') return bad('الكابتن اللي في الطلب مش موجود'); }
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

/* ---------- sauna, jacuzzi and the like ----------
   svcs = the list with its prices and the coach's cut. pts = one row per sold line: which coach sent the client (u) and the cut of
   that day. Both live apart from the invoice, because the member's app reads their invoices and must not see any of this. */
const SVC0 = [{ id: 'sauna', en: 'Sauna', ar: 'ساونا', price: null, on: true }, { id: 'jacuzzi', en: 'Jacuzzi', ar: 'جاكوزي', price: null, on: true }];
R.svcs = all => { const L = S().svcs || []; return SVC0.map(x => L.find(y => y.id === x.id) || x).concat(L.filter(x => !SVC0.some(y => y.id === x.id))).filter(x => all || x.on); };
R.svc = id => R.svcs(true).find(x => x.id === id) || null;
R.svcOk = x => !!x && x.on && x.price > 0;   // no price yet: it is not for sale
R.svcSet = (d, ok) => N.tx(s => {
  const L = s.svcs = s.svcs || [], old = R.svc(d.id), x = Object.assign({ id: d.id || N.uid('sv') }, old, d.id ? d : Object.assign({}, d, { id: undefined })); if (!x.id) x.id = N.uid('sv');
  const n = L.findIndex(y => y.id === x.id); if (n < 0) L.push(x); else L[n] = x;
  const cut = y => !y || y.cv == null ? 'من غير نصيب' : y.cp ? y.cv + '% للكابتن' : N.mt(y.cv) + ' للكابتن', t = y => !y ? '' : (y.price > 0 ? N.mt(y.price) : 'من غير سعر') + ' · ' + cut(y) + (y.on ? '' : ' · مقفولة');
  A(s, 'svc.set', 'settings', x.id, x.ar + ': ' + (old ? t(old) + ' ← ' : '') + t(x), null, ok); return x;
});
const ptId = (inv, n) => 'k' + inv.id + '-' + n;
const addPoints = (s, inv) => inv.lines.forEach((l, n) => {
  if (l.k !== 'svc') return; const u = l.coach || null; delete l.coach; if (!u) return;
  const v = R.svc(l.ref) || {}, x = { id: ptId(inv, n), inv: inv.id, n, sv: l.ref, d: l.d, q: l.q || 1, u, at: inv.at, by: inv.by };
  if (v.cv != null) { x.cv = v.cv; x.cp = !!v.cp; }
  (s.pts = s.pts || []).push(x);
});
const dropPoints = (s, id) => (s.pts || []).forEach(x => { if (x.inv === id) x.x = 1; });
let PM = null, PMv = -1;
const ptMap = () => { if (PMv !== ST.ver || !PM) { PM = new Map((S().pts || []).map(x => [x.id, x])); PMv = ST.ver; } return PM; };
/* every sold line in these days: its coach, and what was really paid for it in the same days (less what went back) */
R.svcRows = (from, to = Infinity, b) => {
  const out = [], pm = ptMap();
  S().invs.forEach(i => {
    if ((b && (i.b || 'b1') !== b) || !i.lines.some(l => l.k === 'svc')) return;
    const all = R.paysOf(i), here = N.sum(all.filter(p => p.at >= from && p.at < to), p => p.a), sold = i.at >= from && i.at < to;
    if (!sold && !here) return;
    const back = i.st === 'void' || (i.tot > 0 && all.some(p => p.a < 0) && N.sum(all, p => p.a) <= 0);
    i.lines.forEach((l, n) => {
      if (l.k !== 'svc') return;
      const pt = pm.get(ptId(i, n)), u = (pt && pt.u) || null, v = R.svc(l.ref) || {}, cut = pt && pt.cv != null ? pt : v, q = l.q || 1;
      const share = i.sub > 0 ? l.t / i.sub : 0, paid = here * share, full = i.tot * share;
      out.push({ i, l, n, u, q: sold && !back ? q : 0, paid, back, cut: !u || cut.cv == null || !full ? 0 : cut.cp ? paid * cut.cv / 100 : q * cut.cv * paid / full, unset: !!u && cut.cv == null });
    });
  });
  return out;
};
/* a coach's points: one for each one sold to someone they sent */
R.points = (rows, uid) => { const L = rows.filter(x => x.u === uid); return { n: N.sum(L, x => x.q), sales: Math.round(N.sum(L, x => x.paid)), cut: Math.round(N.sum(L, x => x.cut)), unset: L.some(x => x.unset && x.q) }; };
R.ptsText = n => n === 1 ? 'نقطة' : n === 2 ? 'نقطتين' : N.fmt(n) + (n >= 3 && n <= 10 ? ' نقط' : ' نقطة');
/* whose client it was: reception on the same day only, the manager and the owner any day */
R.canCoach = (inv, u = N.me) => !!u && !!inv && inv.st !== 'void' && inv.lines.some(l => l.k === 'svc') && (R.boss(u) || (u.role === 'reception' && R.can('sell', u) && N.dk(inv.at) === N.dk(N.now())));
R.svcCoach = inv => { const n = inv.lines.findIndex(l => l.k === 'svc'), x = n < 0 ? null : ptMap().get(ptId(inv, n)); return (x && x.u) || null; };
/* a salary that already counted this sale keeps its numbers */
const inSlip = (inv, uid) => !!uid && R.paysOf(inv).some(p => { const mo = R.payMo(p.at), a = R.slipOf(uid, mo); return !!a && (a.at >= p.at || !!R.slipOf(uid, R.addMo(mo, 1))); });
R.coachWhy = (inv, uid, u = N.me) => {
  if (!R.canCoach(inv, u)) return inv.st === 'void' ? 'الفاتورة دي ملغية' : 'تغيير الكابتن للاستقبال في نفس يوم البيع بس. قول للمدير';
  const paid = [R.svcCoach(inv), uid].find(x => inSlip(inv, x)); return paid ? 'مرتب ' + R.uname(paid) + ' اتصرف والبيعة دي محسوبة فيه. الغي صرف المرتب الأول' : '';
};
R.setSvcCoach = (inv, uid) => {
  const now = R.ix().inv.get(inv.id), was = now && R.svcCoach(now); if (!now) return 'الفاتورة مش موجودة'; uid = uid || null;
  if (was === uid) return ''; const why = R.coachWhy(now, uid); if (why) return why;
  if (uid && (R.user(uid) || {}).role !== 'coach') return 'اختار كابتن';
  N.tx(s => {
    s.pts = s.pts || [];
    now.lines.forEach((l, n) => {
      if (l.k !== 'svc') return; let x = s.pts.find(y => y.id === ptId(now, n));
      if (!x) { const v = R.svc(l.ref) || {}; x = { id: ptId(now, n), inv: now.id, n, sv: l.ref, d: l.d, q: l.q || 1, u: null, at: now.at, by: N.me.id }; if (v.cv != null) { x.cv = v.cv; x.cp = !!v.cp; } s.pts.push(x); }
      else if (x.u && !(x.w || []).includes(x.u)) x.w = (x.w || []).concat(x.u);   // who had it before: their phone must hear that it moved
      x.u = uid;
    });
    A(s, 'svc.coach', 'invoice', now.id, '#' + now.no + ' · ' + now.lines.filter(l => l.k === 'svc').map(l => l.d).join(' + ') + ' · ' + (was ? R.uname(was) : 'من غير كابتن') + ' ← ' + (uid ? R.uname(uid) : 'من غير كابتن'));
  });
  return '';
};

/* the one place money comes in. o.key makes the ids: the same app request confirmed on two devices is one invoice, not two */
R.sell = o => N.tx(s => {
  const dk = N.dk(N.now());
  if (o.key) { const had = s.invs.find(x => x.id === 'v' + o.key); if (had) return { inv: had, subs: s.subs.filter(x => x.inv === had.id), dup: true }; }
  const invNo = N.nextNo(s, 'inv');
  const inv = { id: o.key ? 'v' + o.key : N.uid('v'), no: invNo, at: N.now(), m: o.m ? o.m.id : null, name: o.name || null, lines: o.lines.map(l => Object.assign({}, l)), sub: N.sum(o.lines, l => l.t), disc: o.disc || 0, prAmt: o.prAmt || 0, promo: o.promo || null, tot: o.tot, dd: null, st: 'ok', by: N.me && N.me.id, b: N.branchId || 'b1', note: o.note || '' };
  if (inv.disc && o.dn) inv.dn = o.dn;   // which ready discount
  if (inv.disc && o.dw) inv.dw = o.dw;   // why, when it was typed by hand
  if (o.ok) inv.ok = o.ok;
  if (o.req) inv.req = o.req;
  addPoints(s, inv);
  if (inv.lines.some(l => l.k === 'pt')) inv.sh = 1;   // the coach's half is worked out payment by payment
  s.invs.push(inv);
  const paidNow = N.sum(o.pays || [], p => p.a);
  if (inv.tot - paidNow > 0.5) inv.dd = o.dd || N.addD(dk, 7);
  if (o.promo) { const pr = s.promos.find(x => x.code === o.promo); if (pr) pr.used = (pr.used || 0) + 1; }
  const created = [];
  /* the discount is off the plan, not off what an upgrade gave back */
  const ratio = inv.sub > 0 ? inv.tot / inv.sub : 1;
  inv.lines.forEach(l => {
    if (l.k === 'sub' || l.k === 'day' || l.k === 'pt' || l.k === 'cls') {
      const p = R.plan(l.ref); if (!p || !o.m) return;
      const start = l.start || dk;
      const sub = { id: o.key ? 's' + o.key : N.uid('s'), m: o.m.id, p: p.id, k: p.k, s: start, e: N.addD(start, p.days - 1), n: p.n ?? null, u: 0, u0: 0, price: Math.round(l.t * ratio), list: p.price, inv: inv.id, st: 'ok', fz: [], b: p.br === 'all' ? null : (N.branchId || 'b1'), at: N.now(), by: inv.by, g: p.guests || 0 };
      if (l.coach) sub.coach = l.coach;
      if (l.credit) sub.credit = l.credit;
      s.subs.push(sub); created.push(sub); l.sub = sub.id;
    }
  });
  (o.pays || []).filter(p => p.a > 0).forEach((p, n) => pushPay(s, inv, Object.assign({ at: inv.at, a: p.a, mt: p.mt }, o.key ? { id: 'p' + o.key + n } : null)));
  if (o.req) { const r = s.reqs.find(x => x.id === o.req); if (r) Object.assign(r, { st: 'done', by: N.me && N.me.id, at2: N.now(), inv: inv.id }); }
  const what = inv.lines.map(l => l.d).join(' + ');
  A(s, 'sale', 'invoice', inv.id, '#' + inv.no + ' · ' + (o.m ? o.m.name : (o.name || 'عميل')) + ' · ' + what + ' · ' + N.mt(inv.tot) + (inv.disc ? ' · خصم ' + N.mt(inv.disc) + (inv.dn ? ' (' + inv.dn + ')' : inv.dw ? ' يدوي، السبب: ' + inv.dw : '') : ''), (inv.disc || inv.prAmt) ? Object.assign({ disc: inv.disc, promo: inv.promo }, inv.dn ? { dn: inv.dn } : null, inv.dw ? { dw: inv.dw } : null) : null, o.ok);
  return { inv, subs: created };
});
/* returns what was really recorded: another device may have collected the same money a moment ago */
R.collect = (m, amount, mt, o = {}) => N.tx(s => {
  let left = Math.round(amount), got = 0; const done = [];
  if (o.key && s.pays.some(p => String(p.id).startsWith('p' + o.key))) return { a: 0, done, dup: true };
  const open = s.invs.filter(i => i.m === m.id && i.st !== 'void').map(i => ({ i, due: Math.max(0, Math.round(i.tot - (i.adj || 0) - N.sum(invPays(s, i.id), p => p.a > 0 ? p.a : 0))) })).filter(x => x.due > 0).sort((a, b) => a.i.at - b.i.at);
  open.forEach(({ i, due }, n) => {
    if (left <= 0) return;
    const a = Math.min(left, due);
    pushPay(s, i, Object.assign({ a, mt, kind: 'debt' }, o.key ? { id: 'p' + o.key + n } : null));
    left -= a; got += a; done.push(i.no);
  });
  if (o.req && got) { const r = s.reqs.find(x => x.id === o.req); if (r) Object.assign(r, { st: 'done', by: N.me && N.me.id, at2: N.now(), got }); }
  if (got) A(s, 'debt.collect', 'member', m.id, m.name + ' · ' + N.mt(got) + ' · فواتير ' + done.map(x => '#' + x).join(' '));
  return { a: got, done };
});
/* a plan bought on top of this invoice's plan (an upgrade) must be undone first, or the money goes back and the plan stays */
R.builtOn = inv => { const s = S(); for (const l of inv.lines) { const x = l.sub && s.subs.find(y => y.id === l.sub); if (x && x.st === 'up') return s.subs.find(y => (y.up || []).some(o => o.id === x.id) && y.st === 'ok') || null; } return null; };
R.refund = (inv, amount, mt, why, ok) => N.tx(s => {
  const net = N.sum(invPays(s, inv.id), p => p.a), a = Math.min(Math.round(amount), net); if (a <= 0) return 0;
  pushPay(s, inv, { a: -a, mt, kind: 'refund', why, ok });
  if (a >= net) dropPoints(s, inv.id);
  A(s, 'refund', 'invoice', inv.id, '#' + inv.no + ' · ' + N.mt(a) + ' · ' + why, { mt }, ok);
  return a;
});
const dropPt = (s, id) => s.pt.forEach(t => { if (t.sub === id && t.st === 'plan') t.st = 'cxl'; });
R.voidInv = (inv, why, ok) => N.tx(s => {
  const v = s.invs.find(x => x.id === inv.id); if (!v || v.st === 'void') return;
  dropPoints(s, v.id);
  v.st = 'void'; v.vd = { at: N.now(), by: N.me && N.me.id, why, ok };
  v.lines.forEach(l => {
    if (l.sub) {
      const sub = s.subs.find(x => x.id === l.sub);
      if (sub) {
        const wasE = sub.e;
        sub.st = 'cxl'; sub.cx = { at: N.now(), why: 'فاتورة ملغية', by: N.me && N.me.id }; dropPt(s, sub.id);
        /* a wrong upgrade gives the plan it replaced back */
        (sub.up || []).forEach(o => { const old = s.subs.find(x => x.id === o.id); if (old && old.st === 'up') { old.st = 'ok'; old.e = o.e; old.cx = null; old.re = N.now(); } });
        if (!(sub.up || []).length) pullNext(s, sub, wasE);
      }
    }
  });
  if (v.promo) { const pr = s.promos.find(x => x.code === v.promo); if (pr && pr.used > 0) pr.used--; }
  const net = {}; s.pays.filter(p => p.inv === v.id).forEach(p => { net[p.mt] = (net[p.mt] || 0) + p.a; });
  const paid = R.paid(v) - R.refunded(v);
  Object.entries(net).forEach(([mt, a]) => { if (a > 0) pushPay(s, v, { a: -a, mt, kind: 'refund', why: 'إلغاء فاتورة', ok }); });
  A(s, 'invoice.void', 'invoice', v.id, '#' + v.no + ' · ' + why, { paid }, ok);
});

/* ---------- fixing a sale ----------
   The person who made it can fix it on the same day, from their own account. After that, or for anyone else, the manager or owner. */
R.canFix = (inv, u = N.me) => !!u && !!inv && inv.st !== 'void' && (['owner', 'manager'].includes(u.role) || (inv.by === u.id && R.can('sell', u) && N.dk(inv.at) === N.dk(N.now())));
R.fixWhy = inv => { if (inv.st === 'void') return 'الفاتورة ملغية'; const b = R.builtOn(inv); if (b) return 'الاشتراك ده اتعمل عليه ترقية. ألغي الترقية الأول'; const ls = inv.lines.filter(l => l.sub); if (ls.length !== 1) return 'الفاتورة دي مفيهاش اشتراك واحد يتعدل'; const x = S().subs.find(y => y.id === ls[0].sub); if (!x || x.st !== 'ok') return 'الاشتراك ده مش شغال'; if (x.up || x.credit) return 'دي ترقية. ألغيها واعملها من الأول'; return ''; };
/* what the invoice becomes with another plan: the same discount, and any other line stays */
R.fixQuote = (inv, planId) => { const p = R.plan(planId), l = inv.lines.find(y => y.sub), rest = N.sum(inv.lines.filter(y => y !== l), y => y.t), t = l.ref === planId ? l.t : p.price, sub = rest + t, off = inv.disc && inv.sub ? Math.round(sub * inv.disc / inv.sub) : 0, pr = inv.prAmt && inv.sub ? Math.round(sub * inv.prAmt / inv.sub) : 0; return l.ref === planId ? { sub: inv.sub, disc: inv.disc || 0, prAmt: inv.prAmt || 0, t, tot: inv.tot } : { sub, disc: off, prAmt: pr, t, tot: Math.max(0, sub - off - pr) }; };
/* d: { plan, start, coach, mt, pays, back:{a, mt}, why } */
R.fixSale = (inv, d, ok) => N.tx(s => {
  const v = s.invs.find(x => x.id === inv.id); if (!v || !R.canFix(v) || R.fixWhy(v)) return null;
  const l = v.lines.find(y => y.sub), x = s.subs.find(y => y.id === l.sub), p = R.plan(d.plan), q = R.fixQuote(v, d.plan), was = [];
  const old = R.plan(x.p) || {}, len = N.diffD(x.s, x.e);
  if (d.plan !== x.p) {
    was.push((old.ar || '') + ' بقت ' + p.ar);
    Object.assign(l, { ref: p.id, d: p.ar, p: q.t, t: q.t, k: p.k === 'pt' ? 'pt' : p.k === 'cls' ? 'cls' : 'sub' });
    Object.assign(v, { sub: q.sub, disc: q.disc, prAmt: q.prAmt, tot: q.tot });
    Object.assign(x, { p: p.id, k: p.k, n: p.n ?? null, list: p.price, g: p.guests || 0, b: p.br === 'all' ? null : v.b, price: Math.round(q.t * (q.sub > 0 ? q.tot / q.sub : 1)) });
    x.s = d.start; x.e = N.addD(d.start, p.days - 1); x.exts = []; x.fz = []; x.fix = N.now();
    if (p.k !== 'pt') { delete x.coach; dropPt(s, x.id); }
  } else if (d.start !== x.s) { was.push('البداية ' + N.fd(x.s) + ' بقت ' + N.fd(d.start)); moveSub(x, d.start, 'fix'); }
  if (p.k === 'pt' && d.coach && d.coach !== x.coach) { was.push('الكابتن بقى ' + R.uname(d.coach)); x.coach = d.coach; s.pt.forEach(t => { if (t.sub === x.id && t.st === 'plan') t.coach = d.coach; }); }
  if (v.lines.some(y => y.k === 'pt')) v.sh = 1; else delete v.sh;
  /* the same money, on the right method and with the coach's half worked out again */
  const L = invPays(s, v.id), rows = L.map(y => Object.assign({}, y));
  if (d.mt || d.plan !== old.id || d.coach) {
    s.pays = s.pays.filter(y => y.inv !== v.id);
    rows.forEach(y => { const mt = d.mt && y.a > 0 ? d.mt : y.mt; if (mt !== y.mt) was.push(R.METHODS[y.mt][1] + ' بقى ' + R.METHODS[mt][1]); const keep = Object.assign({}, y, { mt }); ['cs', 'ca', 'cu'].forEach(k => delete keep[k]); pushPay(s, v, keep); });
  }
  (d.pays || []).filter(y => y.a > 0).forEach(y => pushPay(s, v, { a: y.a, mt: y.mt }));
  if (d.back && d.back.a > 0) pushPay(s, v, { a: -d.back.a, mt: d.back.mt, kind: 'refund', why: 'فرق تعديل بيعة', ok });
  v.dd = v.tot - (v.adj || 0) - N.sum(invPays(s, v.id), y => Math.max(0, y.a)) > .5 ? v.dd || N.addD(N.today(), 7) : null;
  (v.fix = v.fix || []).push({ at: N.now(), by: N.me.id, t: was.join('، '), why: d.why });
  A(s, 'sale.fix', 'invoice', v.id, '#' + v.no + ' · ' + (was.join('، ') || 'تعديل') + (d.why ? ' · ' + d.why : ''), null, ok);
  return v;
});

/* plans already bought for later move with the running one, so a freeze or an extension never makes them overlap */
const shiftQueued = (s, x, days) => { if (!days || !R.ACCESS.includes(x.k)) return; s.subs.forEach(y => { if (y !== x && y.m === x.m && y.st === 'ok' && R.ACCESS.includes(y.k) && y.k !== 'pass' && y.s > x.e) moveSub(y, N.addD(y.s, days), 'shift'); }); };

/* freeze */
R.freeze = (sub, from, days, why, ok) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id);
  const to = N.addD(from, days - 1);
  x.fz = x.fz || []; x.fz.push({ id: N.uid('z'), f: from, t: to, days, why, by: N.me && N.me.id, at: N.now(), ok });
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
  if (z.days <= 0) { z.days = 0; z.off = true; }
  A(s, 'unfreeze', 'member', x.m, (R.mem(x.m) || {}).name + ' · رجعله ' + N.days(unused));
  return unused;
});
R.extend = (sub, days, why, ok) => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); shiftQueued(s, x, days); addDays(x, days, 'ext', { why }); x.ext = (x.ext || 0) + days; A(s, 'extend', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + N.days(days) + ' · بقى بيخلص ' + N.fd(x.e) + ' · ' + why, null, ok); });
R.startNow = sub => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); if (!R.can('extend')) return; moveSub(x, N.dk(N.now()), 'now'); A(s, 'sub.start', 'member', x.m, 'بدأ ' + (R.plan(x.p) || {}).ar + ' النهارده'); });
R.upgradeCredit = (sub, dk = N.today()) => {
  if (!sub || sub.e < dk || sub.st !== 'ok') return 0;
  const q = R.refundQuote(sub, dk);   // the same sum as a refund: frozen days are not used days
  return Math.max(0, Math.round((q.price - q.eaten) / 10) * 10);
};
R.closeForUpgrade = (sub, why, newId) => N.tx(s => { const x = s.subs.find(y => y.id === sub.id); const nw = newId && s.subs.find(y => y.id === newId); if (nw) (nw.up = nw.up || []).push({ id: x.id, e: x.e }); x.st = 'up'; x.e = N.addD(N.today(), -1); x.cx = { at: N.now(), why }; A(s, 'upgrade', 'member', x.m, why); });
const chain = (s, x) => { const out = [], seen = new Set(), go = y => { if (!y || seen.has(y.id)) return; seen.add(y.id); const i = y.inv && s.invs.find(v => v.id === y.inv); if (i && i.st !== 'void') out.push(i); (y.up || []).forEach(o => go(s.subs.find(z => z.id === o.id))); }; go(x); return out; };
R.cancelSub = (sub, refund, mt, why, ok) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id); const wasE = x.e; x.st = 'cxl'; x.cx = { at: N.now(), why, by: N.me && N.me.id, ok }; x.e = N.addD(N.today(), -1); dropPt(s, x.id); pullNext(s, x, wasE);
  const inv = x.inv && s.invs.find(i => i.id === x.inv);
  if (inv) { const due = R.due(inv); if (due > 0) inv.adj = (inv.adj || 0) + due; }
  /* after an upgrade the money sits on more than one invoice: the newest gives back first */
  let left = Math.round(refund) || 0;
  chain(s, x).forEach(i => { const a = Math.min(left, Math.max(0, N.sum(invPays(s, i.id), p => p.a))); if (a > 0) { pushPay(s, i, { a: -a, mt, kind: 'refund', why, ok }); left -= a; } });
  A(s, 'sub.cancel', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + (R.plan(x.p) || {}).ar + ' · استرجاع ' + N.mt(refund) + ' · ' + why, null, ok);
});
/* what a cancelled plan should give back: what was paid for it less what was used, by sessions if it has them, by days if not */
R.refundQuote = (sub, dk = N.today()) => {
  const inv = sub.inv && R.ix().inv.get(sub.inv), ch = chain(S(), sub), back = N.sum(ch, i => R.refunded(i));
  const price = (sub.price || 0) + (sub.credit || 0);
  const net = Math.max(0, N.sum(ch, i => R.paid(i) - R.refunded(i)));
  /* frozen days are not used days */
  const fz = N.sum(sub.fz || [], z => z.days), fzPast = N.sum(sub.fz || [], z => z.f >= dk ? 0 : Math.min(z.days, N.diffD(z.f, dk)));
  const all = sub.n != null ? sub.n : Math.max(1, N.diffD(sub.s, sub.e) + 1 - fz);
  const used = sub.n != null ? Math.min(all, sub.u || 0) : N.clamp(N.diffD(sub.s, dk) - fzPast, 0, all);
  const eaten = all ? Math.round(price * used / all) : 0;
  const owed = inv ? R.due(inv) : 0;   // not paid yet, so it is not theirs to get back
  return { net, price, all, used, left: all - used, by: sub.n != null ? 'sess' : 'days', eaten, owed, back, suggest: N.clamp(Math.round(price - eaten - owed - (R.refunded(inv || { id: '-' }) || 0)), 0, net) };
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
  const sales = N.sum(pays.filter(p => p.a > 0), R.gymA), refunds = -N.sum(pays.filter(p => p.a < 0), R.gymA), aside = N.sum(pays, R.aside);
  const cin = N.sum(mv.filter(x => x.k === 'in'), x => x.a), cout = N.sum(mv.filter(x => x.k === 'out'), x => x.a), exp = N.sum(s.exps.filter(cash), x => x.a);
  return { sales, refunds, cin, cout, exp, aside, net: sales - refunds + cin - cout - exp };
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
  pays.forEach(p => { by[p.mt] = (by[p.mt] || 0) + R.gymA(p); });
  return { dk, z, by, aside: N.sum(pays, R.aside), total: N.sum(pays, R.gymA), refunds: -N.sum(pays.filter(p => p.a < 0), R.gymA), exp: N.sum(s.exps.filter(e => (e.b || 'b1') === b && e.at >= a && e.at <= z), e => e.a), drawer: R.inDrawer(b, z), n: new Set(pays.map(p => p.inv)).size };
};
/* the day that has just closed stays within reach for two hours */
R.DAY_PEEK = 2;
R.lastDay = (t = N.now()) => { const m0 = N.sod(t); return t - m0 < R.DAY_PEEK * N.HOUR ? N.dk(m0 - 1) : null; };
/* who moved money between two moments, and how much. Sales, debts, refunds, drawer moves and expenses all count. */
R.byPerson = (b, from, to = N.now()) => {
  const s = S(), P = new Map(), hit = x => (x.b || 'b1') === b && x.at >= from && x.at <= to;
  const at = u => P.get(u) || P.set(u, { u, n: 0, cash: 0, other: 0, back: 0, out: 0, aside: 0, L: [] }).get(u);
  s.pays.forEach(p => { if (!hit(p)) return; const x = at(p.by); x.n++; const a = R.gymA(p); x.aside += R.aside(p); if (p.a < 0) x.back -= a; else if (p.mt === 'cash') x.cash += a; else x.other += a; x.L.push({ k: 'pay', at: p.at, a, cs: R.aside(p), x: p }); });
  s.moves.forEach(m => { if (!hit(m)) return; const x = at(m.by); x.n++; if (m.k === 'out') x.out += m.a; x.L.push({ k: 'move', at: m.at, a: m.k === 'out' ? -m.a : m.a, x: m }); });
  s.exps.forEach(e => { if (!hit(e)) return; const x = at(e.by); x.n++; x.out += e.a; x.L.push({ k: 'exp', at: e.at, a: -e.a, x: e }); });
  return [...P.values()].map(x => { x.L.sort(N.by('at', -1)); x.total = x.cash + x.other - x.back; return x; }).sort((x, y) => y.total - x.total || y.n - x.n);
};
/* the coach's half, set aside in cash: who it is for and how much */
R.asideBy = (b, from, to = N.now()) => { const M = new Map(); S().pays.forEach(p => { if ((p.b || 'b1') !== b || p.at < from || p.at > to || !R.aside(p)) return; M.set(p.cu, (M.get(p.cu) || 0) + R.aside(p)); }); return [...M].map(([u, a]) => ({ u, a })).filter(x => x.a); };
/* halves that came by InstaPay, card or transfer and are still to be taken out for the coach, one line per invoice.
   A minus means the sale was refunded after the coach had the money, so it comes back from them. */
R.coachOwed = b => {
  const M = new Map(), add = (inv, u, a, at) => { const k = inv + '|' + u, x = M.get(k) || M.set(k, { inv, u, a: 0, n: 0, at: 0 }).get(k); x.a += a; if (at > x.at) x.at = at; return x; };
  S().pays.forEach(p => { if (p.cs && p.cu && (!b || (p.b || 'b1') === b)) add(p.inv, p.cu, p.cs - R.aside(p), p.at); });
  S().exps.forEach(e => { if (e.cat === 'coach' && !e.x && e.ci && (!b || (e.b || 'b1') === b)) add(e.ci, e.pu, -e.a, 0).n++; });
  return [...M.values()].filter(x => Math.round(x.a)).sort((x, y) => x.at - y.at);
};
/* the id comes from the invoice, the coach and the turn, so two desks pressing together make one expense */
R.coachPay = (inv, u, mt) => N.tx(s => {
  const x = R.coachOwed().find(y => y.inv === inv && y.u === u); if (!x) return 0;
  const id = 'ec' + inv + '-' + u + '-' + x.n, a = Math.round(x.a), i = s.invs.find(y => y.id === inv) || {}; if (s.exps.some(e => e.id === id)) return 0;
  s.exps.push({ id, at: N.now(), cat: 'coach', a, mt, why: 'نصيب ' + R.uname(u) + ' من برايفت · فاتورة #' + i.no, by: N.me.id, b: i.b || N.branchId || 'b1', pu: u, ci: inv });
  A(s, 'expense', 'expense', id, R.EXP.coach + ' · ' + R.uname(u) + ' · ' + N.mt(a) + ' · فاتورة #' + i.no); return a;
});
/* money that came in, split by what it was paid for. It always adds up to the money itself */
R.TYPE = { sub: 'اشتراكات', fee: 'رسوم تسجيل', prod: 'منتجات', day: 'تذاكر يوم', pt: 'برايفت', cls: 'كلاسات', locker: 'لوكرات', xfer: 'رسوم نقل', svc: 'ساونا وجاكوزي' };
R.byType = pays => { const out = {}; pays.forEach(p => { const i = R.ix().inv.get(p.inv), L = i ? i.lines.filter(l => l.t > 0) : [], t = N.sum(L, l => l.t), a = R.gymA(p); if (!t) { out['أخرى'] = (out['أخرى'] || 0) + a; return; } const as = R.aside(p); L.forEach(l => { const k = R.TYPE[l.k] || 'أخرى'; out[k] = (out[k] || 0) + (a + as) * l.t / t - (l.k === 'pt' ? as : 0); }); }); Object.keys(out).forEach(k => { out[k] = Math.round(out[k]); if (!out[k]) delete out[k]; }); return out; };
/* transfers and card payments of the last two weeks that the owner has not found in the bank yet */
R.toCheck = b => { const from = N.now() - 14 * N.DAY; return S().pays.filter(p => p.a > 0 && p.mt !== 'cash' && !p.bk && p.at >= from && (p.b || 'b1') === b && (R.ix().inv.get(p.inv) || {}).st !== 'void').sort(N.by('at')); };
R.bankOk = ids => N.me.role === 'owner' && N.tx(s => { const L = s.pays.filter(p => ids.includes(p.id) && !p.bk); L.forEach(p => { p.bk = { at: N.now(), by: N.me.id }; }); if (L.length) A(s, 'pay.bank', 'pay', L[0].id, 'وصلت البنك: ' + L.length + ' · ' + N.mt(N.sum(L, p => p.a))); return L.length; });
/* what the drawer can give right now */
R.drawerHas = a => Math.round(a) <= R.inDrawer();
R.cashMove = (k, a, why, ok) => N.tx(s => { const mv = { id: N.uid('c'), k, a: Math.round(a), why, at: N.now(), by: N.me.id, b: N.branchId || 'b1', ok }; s.moves.push(mv); A(s, 'cash.' + k, 'drawer', mv.id, N.mt(a) + ' · ' + why, null, ok); });
R.expense = (cat, a, mt, why, ok) => N.tx(s => { const e = { id: N.uid('e'), at: N.now(), cat, a: Math.round(a), mt, why, by: N.me.id, b: N.branchId || 'b1', ok }; s.exps.push(e); A(s, 'expense', 'expense', e.id, R.EXP[cat] + ' · ' + N.mt(a) + ' · ' + why, null, ok); });
/* repairs and goods stay readable on old expenses, but are no longer offered */
R.EXP_OFF = ['maint', 'stock', 'coach'];   // coach: written only from the private sale itself
R.EXP = { rent: 'إيجار', salary: 'مرتبات', power: 'كهربا ومياه', maint: 'صيانة', clean: 'نظافة', supply: 'مستلزمات', ads: 'إعلانات', coach: 'نصيب الكباتن', stock: 'بضاعة', other: 'أخرى' };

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
  if (slip) return Object.assign({ u, mo, slip, items, pts: 0, ptsN: 0, ptsSales: 0 }, slip.slip);
  /* a month paid before it ended leaves the rest of its commissions to the next one */
  const prev = R.slipOf(u.id, R.addMo(mo, -1)), a = N.parse(mo + '-01'), from = prev && prev.at < a ? prev.at + 1 : a, to = N.parse(R.addMo(mo, 1) + '-01');
  const mine = S().pays.filter(p => p.at >= from && p.at < to);
  /* private: the coach gets half of every payment at reception (put aside from the cash, or taken out as an expense), so it is
     never in the salary; ptCash only shows it. Packs sold before the halves began still pay by finished session. */
  const old = u.role === 'coach' ? N.sum(S().pt.filter(x => { const t = x.done || x.at; return x.coach === u.id && x.st === 'done' && t >= from && t < to; }), x => { const pk = R.ix().sub.get(x.sub), i = pk && R.ix().inv.get(pk.inv); return pk && pk.n && !(i && i.sh) ? pk.price / pk.n : 0; }) * (u.ptPct || 0) / 100 : 0;
  const pt = Math.round(old), ptCash = N.sum(mine.filter(p => p.cu === u.id), R.aside) + N.sum(S().exps.filter(e => e.cat === 'coach' && e.pu === u.id && !e.x && e.at >= from && e.at < to), e => e.a);
  /* sales commission: on money that really came in (less what went back), at the rate of that day */
  const sales = Math.round(N.sum(mine, p => { const i = R.ix().inv.get(p.inv); if (!i || i.by !== u.id) return 0; const r = p.sp ?? u.salePct ?? 0; return R.gymA(p) * r / 100; }));
  /* sauna and jacuzzi: a point for each one sold to a client they sent, and their cut of what was paid for it */
  const P = R.points(R.svcRows(from, to), u.id), pts = P.cut, ptsN = P.n, ptsSales = P.sales;
  const of = k => N.sum(items.filter(x => (x.k || 'adv') === k), x => x.a), base = Math.round(u.sal || 0), bonus = of('bonus'), ded = of('ded'), adv = of('adv');
  return { u, mo, slip: null, items, base, ptPct: u.ptPct || 0, salePct: u.salePct || 0, pt, ptCash, sales, pts, ptsN, ptsSales, ptsUnset: P.unset, bonus, ded, adv, net: Math.round(base + pt + sales + pts + bonus - ded - adv) };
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
    const { base, ptPct, salePct, pt, ptCash, sales, pts, ptsN, ptsSales, bonus, ded, adv } = x;
    payExp(s, u, v, mt, 'مرتب ' + R.uname(u.id) + ' · ' + mo, ok, { id, mo, slip: { base, ptPct, salePct, pt, ptCash, sales, pts, ptsN, ptsSales, bonus, ded, adv, net: v } });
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
R.uncancelClass = inst => N.tx(s => { const n = s.cxl.length; s.cxl = s.cxl.filter(c => !(c.sl === inst.sl.id && c.d === inst.d)); if (s.cxl.length === n) return false; A(s, 'class.back', 'class', inst.sl.id, R.cls(inst.sl.c).ar + ' ' + N.fd(inst.d) + ' · رجع في ميعاده'); return true; });
R.cancelClass = (inst, why) => N.tx(s => {
  s.cxl.push({ id: N.uid('x'), sl: inst.sl.id, d: inst.d, why, by: N.me.id, at: N.now() });
  A(s, 'class.cancelled', 'class', inst.sl.id, R.cls(inst.sl.c).ar + ' ' + N.fd(inst.d) + ' · ' + why);
});
/* there is no booking: a class from a pack is counted at the desk when the member comes. inst = the class of today, once each */
R.useClass = (sub, inst) => N.tx(s => {
  const x = s.subs.find(y => y.id === sub.id), dk = N.today(); if (!x || x.k !== 'cls' || x.st !== 'ok' || !begun(x, dk) || x.e < dk || x.u >= x.n) return null;
  const c = { id: N.uid('cu'), at: N.now(), by: N.me && N.me.id, d: dk }; if (inst) { c.sl = inst.sl.id; c.c = inst.sl.c; }
  if (inst && (x.cu || []).some(y => !y.x && y.d === dk && y.sl === c.sl)) return null;
  (x.cu = x.cu || []).push(c); use(s, x, 1);
  A(s, 'class.came', 'member', x.m, (R.mem(x.m) || {}).name + (inst ? ' · ' + R.cls(inst.sl.c).ar : '') + ' · فاضل ' + (x.n - x.u) + ' من ' + x.n); return { sub: x, c };
});
R.undoClass = (sub, id) => N.tx(s => { const x = s.subs.find(y => y.id === sub.id), c = x && (x.cu || []).find(y => y.id === id); if (!c || c.x) return; c.x = { at: N.now(), by: N.me && N.me.id }; use(s, x, -1); A(s, 'class.undo', 'member', x.m, (R.mem(x.m) || {}).name + ' · فاضل ' + (x.n - x.u) + ' من ' + x.n); });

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
/* who may touch a pack: its own coach, or whoever manages private at the desk */
R.ptMine = coach => !!N.me && (N.me.id === coach || (N.me.role !== 'coach' && (R.can('pt_manage') || R.can('sell'))));
/* '' = it can be marked. Otherwise why not */
R.ptWhy = sess => {
  const x = S().pt.find(y => y.id === sess.id), pk = x && S().subs.find(y => y.id === x.sub);
  if (!x || x.st !== 'plan') return 'الحصة دي اتقفلت خلاص';
  if (!R.ptMine(x.coach)) return 'الحصة دي مع كابتن تاني';
  if (!pk || pk.st !== 'ok') return 'الباقة دي اتلغت';
  if (pk.n != null && (pk.u || 0) >= pk.n) return 'حصص الباقة خلصت. العضو محتاج يجدّد';
  if (N.today(x.at) > N.today()) return 'ميعاد الحصة لسه ما جاش';
  return '';
};
R.ptDone = (sess, ok) => !R.ptWhy(sess) && N.tx(s => {
  const x = s.pt.find(y => y.id === sess.id); if (!x || x.st !== 'plan') return false; x.st = ok ? 'done' : 'no'; x.done = N.now(); x.by = N.me.id;
  const pk = s.subs.find(y => y.id === x.sub); if (pk) use(s, pk, 1);
  A(s, ok ? 'pt.done' : 'pt.noshow', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + R.uname(x.coach));
  return true;
});
/* a wrong press: the coach can take it back the same day, the owner or manager any day */
R.ptCanUndo = x => (x.st === 'done' || x.st === 'no') && (R.boss() || (R.ptMine(x.coach) && N.today(x.done || x.at) === N.today()));
R.ptUndo = id => N.tx(s => { const x = s.pt.find(y => y.id === id); if (!x || !R.ptCanUndo(x)) return false; const pk = s.subs.find(y => y.id === x.sub); x.st = 'plan'; delete x.done; if (pk) use(s, pk, -1); A(s, 'pt.undo', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + R.uname(x.coach)); return true; });
R.ptCancel = (id, why) => N.tx(s => { const x = s.pt.find(y => y.id === id); if (!x || x.st !== 'plan') return false; x.st = 'cxl'; x.cxl = { at: N.now(), by: N.me && N.me.id, why }; A(s, 'pt.cancel', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + N.fdt(x.at) + (why ? ' · ' + why : '')); return true; });
/* '' = the time is free. Otherwise why it can not be booked */
R.ptBookWhy = (pack, at, exceptId) => {
  const pk = S().subs.find(y => y.id === pack.id), m = pk && R.mem(pk.m), c = pk && R.user(pk.coach), d = N.dk(at);
  if (!pk || pk.st !== 'ok') return 'الباقة دي مش شغالة';
  if (m && m.ban) return 'العضو موقوف';
  if (!c || !c.on) return 'الكابتن ده مش شغال. غيّر الكابتن الأول';
  if (!(at > N.now() - N.HOUR)) return 'اختار ميعاد لسه ما فاتش';
  if (d < pk.s || d > pk.e) return 'الميعاد برّه مدة الباقة (لحد ' + N.fd(pk.e) + ')';
  if (!R.isOpen(pk.b || N.branchId || 'b1', at)) return 'الجيم مقفول في الوقت ده';
  const plan = S().pt.filter(x => x.st === 'plan' && x.id !== exceptId);
  if (pk.n != null && plan.filter(x => x.sub === pk.id).length + (pk.u || 0) >= pk.n) return 'كل حصص الباقة متحجزة أو خلصت';
  const hit = plan.find(x => x.coach === pk.coach && Math.abs(x.at - at) < N.HOUR); if (hit) return R.uname(pk.coach) + ' عنده ' + ((R.mem(hit.m) || {}).name || 'عميل') + ' الساعة ' + N.ft(hit.at);
  return '';
};
R.ptBook = (pack, at) => N.tx(s => { const x = { id: N.uid('t'), sub: pack.id, m: pack.m, coach: pack.coach, at, st: 'plan', by: N.me.id }; s.pt.push(x); A(s, 'pt.book', 'member', pack.m, (R.mem(pack.m) || {}).name + ' · ' + N.fdt(at)); return x; });
R.ptMove = (id, at) => N.tx(s => { const x = s.pt.find(y => y.id === id); if (!x || x.st !== 'plan') return false; const was = x.at; x.at = at; A(s, 'pt.move', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + N.fdt(was) + ' بقت ' + N.fdt(at)); return true; });
R.ptCoach = (pack, uid) => N.tx(s => { const x = s.subs.find(y => y.id === pack.id); if (!x || x.coach === uid) return; const was = x.coach; x.coach = uid; s.pt.forEach(t => { if (t.sub === x.id && t.st === 'plan') t.coach = uid; }); A(s, 'pt.coach', 'member', x.m, (R.mem(x.m) || {}).name + ' · ' + R.uname(was) + ' بقى ' + R.uname(uid)); });
/* coaches this member can train with: their own floor, and still working here */
R.coachesFor = m => S().users.filter(u => u.role === 'coach' && u.on && R.myFl(u) === R.floorOf(m));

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
/* every season the owner clears the student marks, and each student brings the proof again. Running plans are not touched */
R.students = () => S().members.filter(R.isStudent);
R.clearStudents = ok => { if (!N.me || N.me.role !== 'owner') return 0; return N.tx(s => { let n = 0; s.members.forEach(m => { if (R.isStudent(m)) { m.tags = m.tags.filter(t => t !== 'student'); m.stuOff = N.today(); n++; } }); A(s, 'students.clear', 'settings', null, 'اتشالت علامة طالب من ' + n + ' عضو', null, ok); return n; }); };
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

/* QR codes: card (static, signed, serial) + phone (rotating every 30 s) + staff phone (rotating too).
   Written in capitals and digits only: the QR then needs fewer, bigger squares, so a camera reads it from further away. */
R.cardCode = async m => { const sig = (await N.crypto.hmac(S().meta.gk, 'C|' + m.no + '|' + (m.card || 1))).slice(0, 10); return 'HD1.C.' + m.no + '.' + (m.card || 1) + '.' + sig.toUpperCase(); };
R.WIN = 30;
R.phoneCode = async (m, t = N.now() + (N.skew || 0)) => { const w = Math.floor(t / 1000 / R.WIN); const sig = (await N.crypto.hmac(m.qs, 'P|' + m.no + '|' + w)).slice(0, 10); return 'HD1.P.' + m.no + '.' + w + '.' + sig.toUpperCase(); };
const staffSig = async (u, w) => (await N.crypto.hmac(u.qs, 'S|' + u.id + '|' + w)).slice(0, 10).toUpperCase();
R.staffCode = async (u, t = N.now() + (N.skew || 0)) => { const w = Math.floor(t / 1000 / R.WIN); return 'HD1.S.' + u.id.toUpperCase() + '.' + w % 1000 + '.' + await staffSig(u, w); };
R.readCode = async (code, t = N.now() + (N.skew || 0)) => {
  const raw = String(code || '').trim();
  const p = raw.split('.');
  if (p[0] !== 'HD1') {
    if (/^\d{3,6}$/.test(raw)) { const m = R.byNo(raw); return m ? { m, kind: 'no' } : { err: 'رقم عضوية مش موجود' }; }
    return { err: 'الكود ده مش بتاع الجيم' };
  }
  const got = String(p[4] || '').toLowerCase();
  if (p[1] === 'S') {
    const u = S().users.find(x => x.id.toUpperCase() === p[2]);
    if (!u || !u.on || !u.qs) return { err: 'الموظف ده مش موجود أو حسابه موقوف', bad: true };
    const now = Math.floor(t / 1000 / R.WIN), w = [now, now - 1, now + 1].find(x => x % 1000 === +p[3]);
    if (w == null) return { err: 'الكود قديم. افتح الأبلكيشن تاني، ولو اتكرر خلّي ساعة الموبايل أوتوماتيك', bad: true };
    return await staffSig(u, w) === got.toUpperCase() ? { u, kind: 'staff' } : { err: 'كود مش سليم', bad: true };
  }
  const m = R.byNo(p[2]); if (!m) return { err: 'العضو مش موجود' };
  if (p[1] === 'C') {
    const sig = (await N.crypto.hmac(S().meta.gk, 'C|' + m.no + '|' + p[3])).slice(0, 10);
    if (sig !== got) return { err: 'كارت مزوّر', m, bad: true };
    if (+p[3] !== (m.card || 1)) return { err: 'كارت قديم اتلغى (اتعمل بدل فاقد)', m, bad: true };
    return { m, kind: 'card' };
  }
  if (p[1] === 'P') {
    const w = Math.floor(t / 1000 / R.WIN), cw = +p[3];
    if (Math.abs(w - cw) > 1) return { err: 'الكود قديم. افتح الأبلكيشن تاني، ولو اتكرر خلّي ساعة الموبايل أوتوماتيك', m, bad: true };
    const sig = (await N.crypto.hmac(m.qs, 'P|' + m.no + '|' + cw)).slice(0, 10);
    if (sig !== got) return { err: 'كود مش سليم', m, bad: true };
    return { m, kind: 'phone' };
  }
  return { err: 'كود مش معروف' };
};

/* staff attendance by QR: the first scan of the day is "in", the next one is "out".
   Two scans close together never sign anyone out, and a floor door (door = true) only ever signs in: people pass it all day. */
R.STAFF_GAP = 15;
R.onDuty = uid => S().att.filter(a => a.u === uid && !a.o && N.today(a.i) === N.today()).pop();
R.staffScan = (u, { b, door } = {}) => {
  const a = R.onDuty(u.id), now = N.now();
  if (a && (door || now - a.i < R.STAFF_GAP * N.MIN)) return { k: 'still', at: a.i };
  if (a) {
    N.tx(s => { const x = s.att.find(y => y.id === a.id); if (x) { x.o = now; x.co = 1; } N.audit.add(s, 'clock.out', 'user', u.id, u.name + ' · بالكاميرا'); });
    return { k: 'out', at: now, ms: now - a.i };
  }
  N.tx(s => { s.att.push({ id: N.uid('a'), u: u.id, i: now, o: null, b: b || u.b || 'b1', ci: 1 }); N.audit.add(s, 'clock.in', 'user', u.id, u.name + ' · بالكاميرا'); });
  return { k: 'in', at: now };
};
R.staffScanText = r => r.k === 'in' ? 'اتسجل حضورك ' + N.ft(r.at) : r.k === 'out' ? 'اتسجل انصرافك ' + N.ft(r.at) + ' · ' + R.span(r.ms) : 'حضورك متسجل من ' + N.ft(r.at);
R.span = ms => { const t = Math.max(0, Math.round(ms / N.MIN)), hh = Math.floor(t / 60), mm = t % 60; return [hh ? N.hrs(hh) : '', mm || !hh ? N.pl(mm, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة') : ''].filter(Boolean).join(' و'); };

/* alerts — the list of things that need a human today */
R.alerts = (b = N.branchId) => {
  const s = S(), dk = N.today(), rules = s.settings.rules, out = [];
  const mine = m => !b || m.b === b;
  const act = s.members.filter(m => !m.arch && mine(m));
  const exp3 = [], expired = [], debts = [], bday = [], frozenEnd = [], away = [];
  for (const m of act) {
    const st = R.status(m, dk);
    if (st.k === 'expiring' && st.left.days <= 3 && !R.nextSub(m, st.sub)) exp3.push(m);
    if (st.k === 'expired' && st.sub.k !== 'pass' && N.diffD(st.sub.e, dk) <= 7 && !R.nextSub(m, st.sub)) expired.push(m);
    const bal = R.balance(m); if (bal.over > 0) debts.push(m);
    if (m.dob && m.dob.slice(5) === dk.slice(5)) bday.push(m);
    if (st.sub) { const z = R.frozenOn(st.sub, dk); if (z && N.diffD(dk, z.t) <= 2) frozenEnd.push(m); }
    if (['active', 'expiring'].includes(st.k)) { const li = R.lastIn(m); if (!li || N.diffD(N.today(li.t), dk) >= 14) away.push(m); }
  }
  const reqs = R.reqOpen();
  /* two devices sold or collected the same thing while one of them was offline */
  const twice = act.filter(m => { const L = R.subsOf(m).filter(x => ['time', 'sess'].includes(x.k) && x.st === 'ok' && x.e >= dk && (x.n == null || (x.u || 0) < x.n)).sort(N.by('s')); return L.some((x, i) => i && x.s <= L[i - 1].e) || R.invsOf(m).some(i => i.st !== 'void' && R.paid(i) - R.refunded(i) > i.tot + .5); });
  if (twice.length) out.push({ k: 'twice', tone: 'bad', n: twice.length, t: 'ممكن يكونوا دفعوا مرتين. راجعهم', go: '#/member/' + twice[0].id, list: twice });
  if (reqs.length) out.push({ k: 'reqs', tone: 'ac', n: reqs.length, t: 'طلبات مستنية رد', go: '#/requests' });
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
    if (st.k === 'expiring' && st.left.days <= 3 && st.left.days >= 1 && !R.nextSub(m, st.sub)) push('expiring', m);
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
