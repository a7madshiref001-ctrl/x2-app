/* X2 live — the gym keeps moving while the demo is open (one tab only) */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store;
const S = () => ST.S;
const HW = [.6, .45, .3, .2, .05, .15, .6, .9, .8, .55, .45, .4, .35, .35, .45, .6, .8, 1.2, 1.6, 1.8, 1.6, 1.3, .9, .6];
const pick = a => a[Math.floor(Math.random() * a.length)];
const as = (who, fn) => { const prev = N.me; N.me = who; try { return fn(); } finally { N.me = prev; } };

const branchOpen = () => S().branches.filter(b => R.isOpen(b.id));
const ev = {
  gate() {
    const b = pick(branchOpen()); if (!b) return;
    const inside = new Set(R.inside(b.id).map(x => x.m));
    const gp = R.genderNow(b.id);
    const pool = S().members.filter(m => m.b === b.id && !inside.has(m.id) && ['active', 'expiring'].includes(R.status(m).k) && (gp.g === 'mix' || gp.g === m.g));
    const m = pick(pool); if (!m) return;
    const e = R.evaluate(m, { b: b.id }); if (e.v === 'deny') return;
    const li = R.lastIn(m); if (li && N.today(li.t) === N.today()) return;
    as({ id: 'gate' }, () => R.checkin(m, { ev: e, b: b.id, by: 'gate', src: Math.random() < .7 ? 'phone' : 'card' }));
    return { quiet: true };
  },
  out() { const x = pick(S().ins.filter(i => !i.o && !i.v && i.t < N.now() - 55 * N.MIN && i.t >= N.bdStart())); if (x) as({ id: 'gate' }, () => R.checkout(x.id)); return { quiet: true }; },
  book() {
    const dk = Math.random() < .6 ? N.today() : N.addD(N.today(), 1);
    const inst = pick(R.slotsOn(dk, 'b1').filter(x => x.start > N.now() + 30 * N.MIN && !x.cx)); if (!inst) return;
    const m = pick(S().members.filter(x => x.b === 'b1' && !R.canBook(x, inst))); if (!m) return;
    const bk = as({ id: 'app' }, () => R.book(m, inst, 'app'));
    return { t: m.name.split(' ')[0] + (bk.st === 'wait' ? ' دخل الانتظار في ' : ' حجز ') + inst.cls.ar + ' ' + N.fmin(inst.sl.tm) + ' من الأبلكيشن', tone: 'info' };
  },
  reject() {
    const m = pick(S().members.filter(x => x.b === 'b1' && x.photo)); if (!m) return;
    as({ id: 'gate' }, () => N.tx(s => N.audit.add(s, 'scan.reject', 'member', m.id, 'الكود قديم (سكرين شوت) · ' + m.name, { code: 'HD1.P.' + m.no + '…' })));
    return { t: 'البوابة رفضت كود قديم باسم ' + m.name.split(' ')[0] + ' (سكرين شوت)', tone: 'warn' };
  },
  req() {
    const m = pick(S().members.filter(x => ['active', 'expiring'].includes(R.status(x).k))); if (!m) return;
    const k = pick(['freeze', 'renew', 'pt']);
    N.tx(s => s.reqs.push({ id: N.uid('rq'), m: m.id, k, d: { freeze: 'مسافر أسبوع من بكرة', renew: 'عايز أجدد نفس الباقة', pt: 'عايز أسعار البرايفت' }[k], at: N.now(), st: 'new' }));
    return { t: m.name.split(' ')[0] + ' بعت طلب ' + R.REQ[k] + ' من الأبلكيشن', tone: 'info' };
  },
};
const W = [['gate', 60], ['out', 18], ['book', 8], ['reject', 2], ['req', 2]];
const tick = () => {
  const hw = HW[new Date().getHours()];
  const delay = (14000 + Math.random() * 20000) / Math.max(.25, hw);
  setTimeout(tick, Math.min(delay, 120000));
  if (!ST.S || document.hidden) return;
  let v = Math.random() * N.sum(W, x => x[1]); let k = W[0][0]; for (const [n, w] of W) { v -= w; if (v <= 0) { k = n; break; } }
  try {
    const r = ev[k]();
    if (r && !r.quiet && N.me && !N.locked) N.toast(r.t, r.tone || 'info');
    if (r) N.refresh();
  } catch (e) { console.warn('live', e); }
};
N.live = {
  start() {
    const go = () => setTimeout(tick, 6000);
    if (navigator.locks) navigator.locks.request('x2-live', { ifAvailable: true }, lock => { if (!lock) return; go(); return new Promise(() => { }); });
    else go();
  },
};
})();
