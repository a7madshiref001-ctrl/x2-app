/* X2 cloud — keeps this device's copy of the gym in step with the gym's own server (Supabase).
   Off unless assets/config.js names a server, so the public demo runs exactly as before.
   Staff devices (system, gate, coach app) keep the whole gym, sealed on the device like before, and send only the
   records that changed. The member app keeps only its own member's rows, in memory; a coach signed in to the same app
   keeps only their own clients and classes, in memory too. The server decides who may see and change what
   (supabase/migrations/001_x2_cloud.sql). */
(() => {
'use strict';
const N = window.N, ST = N.store;
const CFG = (window.X2_CFG && window.X2_CFG.cloud) || null;
const CL = N.cloud = { on: !!(CFG && CFG.url && CFG.key), state: 'off', wait: 0, at: 0, err: '', kind: null };
if (!CL.on) return;

const SEP = '\u0001';
const SING = ['gym', 'settings', 'perms', 'meta', 'v'];
const LOCAL_META = ['seq', 'maxTs', 'cloud', 'demo'];
const COLLS = ['branches', 'users', 'plans', 'promos', 'members', 'subs', 'ins', 'invs', 'pays', 'exps', 'shifts', 'moves', 'classes', 'sched', 'bks', 'cxl', 'pt', 'meas', 'progs', 'leads', 'prods', 'stock', 'lockers', 'eq', 'maint', 'tpls', 'sent', 'reqs', 'tasks', 'att', 'adv', 'audit', 'logins', 'exlib', 'ptpl', 'wlogs', 'svcs', 'pts'];
const TAG = CFG.url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]/gi, '').slice(0, 32);
const MK = 'cloud:' + TAG;                 // IndexedDB: { uid, cur, base } for staff devices
const PK = 'x2.pool.' + TAG;               // localStorage: reserved member / invoice numbers for this device
const POOL = { mem: [20, 20], inv: [50, 60] }; // [block size, refill below]: enough for a busy day without internet (the server gives 50 at most per call)
const NUMS = !document.getElementById('gate');   // the gate never adds members or invoices, so it reserves no numbers

let sb = null, mode = null, base = new Map(), cur = 0, busy = false, again = false, timer = 0, leader = false, uid = null;

/* ---------- small helpers ---------- */
const hash = s => { let a = 0x811c9dc5, b = 0x9747b28c ^ s.length; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822507); } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length.toString(36); };
const canon = v => Array.isArray(v) ? '[' + v.map(x => canon(x === undefined ? null : x)).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const omit = (o, ks) => { const r = {}; for (const k in o || {}) if (!ks.includes(k)) r[k] = o[k]; return r; };
const pick = (o, ks) => { const r = {}; for (const k of ks) if (o && o[k] !== undefined) r[k] = o[k]; return r; };
const keyOf = (c, x) => c === 'audit' ? (x.dv || '-') + '.' + x.i : String(x.id);
const singOut = (k, v) => ({ v: k === 'meta' ? omit(v, LOCAL_META) : v });
const offline = e => !navigator.onLine || /fetch|network|Load failed|timed? ?out|ECONN/i.test((e && e.message) || '');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const skeleton = () => { const S = { v: 1, meta: { created: N.now(), seq: { mem: 1000, inv: 0 }, maxTs: 0 } }; COLLS.forEach(k => S[k] = []); return S; };
const say = m => ST.say && ST.say(Object.assign({ t: 'cloud' }, m));

async function client(kind) {
  if (sb) return sb;
  if (!window.supabase) await N.loadScript('assets/vendor/supabase.js?v=2116');
  sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { storageKey: 'x2-' + kind + '-' + TAG, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  return sb;
}
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args || {});
  if (error) { const e = new Error(error.message || String(error)); e.code = error.code; throw e; }
  return data;
}
CL.rpc = rpc;
const within = (p, ms) => new Promise((yes, no) => { const t = setTimeout(() => no(new Error('timed out')), ms); p.then(v => { clearTimeout(t); yes(v); }, e => { clearTimeout(t); no(e); }); });
const noNet = () => { if (!navigator.onLine) throw new Error('no network'); };
/* the sign-in saved on this device, read without the server (it can't be renewed while the internet is down) */
const savedLogin = kind => { try { const s = JSON.parse(localStorage.getItem('x2-' + kind + '-' + TAG) || 'null'); return s && s.refresh_token && s.user && s.user.id ? s : null; } catch (e) { return null; } };

/* ---------- what changed here: compare every record with what the server has (base) ---------- */
function scan() {
  const S = ST.S; if (!S) return [];
  const out = [], seen = new Set();
  for (const k of Object.keys(S)) {
    const v = S[k];
    if (Array.isArray(v)) {
      for (const x of v) {
        if (!x || typeof x !== 'object') continue;
        if (k === 'audit') { if (!x.h) continue; } else if (x.id == null) x.id = N.uid('k');
        const i = keyOf(k, x), key = k + SEP + i;
        if (seen.has(key)) continue; seen.add(key);
        const j = JSON.stringify(x), hh = hash(j);
        if (base.get(key) !== hh) out.push({ key, c: k, i, j, hh });
      }
    } else if (mode === 'staff' && SING.includes(k) && v != null) {
      const key = '_' + SEP + k; seen.add(key);
      const j = JSON.stringify(singOut(k, v)), hh = hash(j);
      if (base.get(key) !== hh) out.push({ key, c: '_', i: k, j, hh });
    }
  }
  for (const key of base.keys()) if (!seen.has(key)) {
    const [c, i] = key.split(SEP);
    if (c !== '_' && Array.isArray(S[c])) out.push({ key, c, i, x: true });
  }
  return out;
}

/* ---------- the same record changed here and on another device: keep both ----------
   A plan, an invoice or a request is never simply overwritten: days added, freezes and classes are lists with ids, so they are joined;
   a cancelled or closed state beats an open one; start and end follow the days that were added. */
const joinBy = (a, b, k) => { const m = new Map(); (b || []).forEach(x => m.set(x[k], x)); (a || []).forEach(x => { const y = m.get(x[k]); m.set(x[k], y ? mergeItem(y, x) : x); }); return [...m.values()]; };
const mergeItem = (srv, loc) => { const o = Object.assign({}, srv, loc); if (srv.x || loc.x) o.x = srv.x || loc.x; if (srv.off || loc.off) o.off = srv.off || loc.off; if (srv.days != null && loc.days != null) o.days = Math.min(srv.days, loc.days); if (srv.t && loc.t && srv.f === loc.f) o.t = srv.t < loc.t ? srv.t : loc.t; return o; };
const addDk = (dk, d) => N.addD(dk, d);
const MERGE = {
  reqs: (loc, srv) => srv.st !== 'new' ? srv : null,   // closed on the other device first: that answer stands
  invs: (loc, srv) => (srv.st === 'void') !== (loc.st === 'void') ? Object.assign({}, loc.st === 'void' ? srv : loc, loc.st === 'void' ? loc : srv) : null,
  subs: (loc, srv) => {
    if ((loc.fix || 0) !== (srv.fix || 0) && (loc.st === 'ok') === (srv.st === 'ok')) return (loc.fix || 0) > (srv.fix || 0) ? null : srv;   // the sale itself was corrected on one of them
    const o = Object.assign({}, srv, loc);
    if (srv.st !== 'ok' && loc.st === 'ok' && !(loc.re > ((srv.cx || {}).at || 0))) { o.st = srv.st; o.cx = srv.cx; }
    ['exts', 'fz', 'cu', 'up'].forEach(k => { if (loc[k] || srv[k]) o[k] = joinBy(loc[k], srv[k], 'id'); });
    /* the end date: what the server has, plus the days added here that it had not seen (and the reverse is already in it) */
    const has = new Set((srv.exts || []).map(x => x.id)), mine = (loc.exts || []).filter(x => x.id && !has.has(x.id));
    const zs = new Map((srv.fz || []).map(z => [z.id || z.f, z])), sum = a => a.reduce((n, x) => n + x, 0);
    const fzd = sum((loc.fz || []).filter(z => !zs.has(z.id || z.f)).map(z => z.days || 0)) + sum((loc.fz || []).filter(z => zs.has(z.id || z.f)).map(z => Math.min(0, (z.days || 0) - (zs.get(z.id || z.f).days || 0))));
    if (o.st === srv.st) { o.s = addDk(srv.s, sum(mine.filter(x => x.mv).map(x => x.d))); o.e = addDk(srv.e, sum(mine.map(x => x.d)) + fzd); }
    return o;
  },
};
/* ---------- what the server sent: work out the record changes, then apply them in one go ---------- */
function plan(S, rows, force) {
  const ops = [], idx = {};
  const look = c => { if (!idx[c]) { const m = new Map(); (S[c] || []).forEach(x => { if (x && typeof x === 'object') m.set(keyOf(c, x), x); }); idx[c] = m; } return idx[c]; };
  for (const r of rows) {
    const key = r.c + SEP + r.i;
    if (r.c === '_') {
      if (!SING.includes(r.i) || r.x) continue;
      const loc = S[r.i], locJ = loc === undefined ? undefined : JSON.stringify(singOut(r.i, loc));
      if (!force && locJ !== undefined && base.has(key) && hash(locJ) !== base.get(key)) continue;   // a change made here still to send wins
      if (locJ !== undefined && canon(JSON.parse(locJ)) === canon(r.d)) { base.set(key, hash(locJ)); continue; }
      ops.push({ c: '_', i: r.i, d: r.d }); continue;
    }
    if (mode !== 'staff' && !COLLS.includes(r.c)) continue;
    const loc = look(r.c).get(r.i), locJ = loc === undefined ? undefined : JSON.stringify(loc);
    if (!force && locJ !== undefined && base.get(key) !== hash(locJ)) {
      const mg = mode === 'staff' && !r.x && r.v !== N.device.id && base.has(key) && MERGE[r.c] && canon(loc) !== canon(r.d) && MERGE[r.c](loc, r.d);
      if (mg) { const same = canon(mg) === canon(r.d); ops.push({ c: r.c, i: r.i, d: mg, keep: same ? null : hash(JSON.stringify(r.d)) }); }
      continue;
    }
    if (r.x) { if (loc !== undefined) ops.push({ c: r.c, i: r.i, x: true }); base.delete(key); continue; }
    if (locJ !== undefined && canon(loc) === canon(r.d)) { base.set(key, hash(locJ)); continue; }
    ops.push({ c: r.c, i: r.i, d: r.d });
  }
  return ops;
}
function run(S, ops) {
  const idx = {};
  const look = c => { if (!idx[c]) { const m = new Map(), a = S[c] || (S[c] = []); a.forEach((x, n) => { if (x && typeof x === 'object') m.set(keyOf(c, x), n); }); idx[c] = { m, a }; } return idx[c]; };
  for (const op of ops) {
    if (op.c === '_') {
      const v = JSON.parse(JSON.stringify(op.d.v));
      if (op.i === 'meta') S.meta = Object.assign({}, v, pick(S.meta, LOCAL_META)); else S[op.i] = v;
      continue;
    }
    const t = look(op.c), n = t.m.get(op.i);
    if (op.x) { if (n !== undefined) { t.a.splice(n, 1); idx[op.c] = null; } continue; }
    const d = JSON.parse(JSON.stringify(op.d));
    if (n !== undefined) t.a[n] = d; else { t.a.push(d); t.m.set(op.i, t.a.length - 1); }
  }
}
function settle(S, ops) {   // after run(): remember what the server has
  for (const op of ops) {
    const key = op.c + SEP + op.i;
    if (op.x) { base.delete(key); continue; }
    if (op.c === '_') { base.set(key, hash(JSON.stringify(singOut(op.i, S[op.i])))); continue; }
    const x = (S[op.c] || []).find(y => y && keyOf(op.c, y) === op.i);
    if (x) base.set(key, op.keep || hash(JSON.stringify(x)));   // merged: what the server holds is still the other one, so ours goes up next
  }
}
function settleFast(S, ops) {
  const want = new Map(ops.map(o => [o.c + SEP + o.i, o]));
  for (const op of ops) if (op.x) base.delete(op.c + SEP + op.i);
  if (want.size > 200) {
    for (const c of Object.keys(S)) if (Array.isArray(S[c])) for (const x of S[c]) { if (!x || typeof x !== 'object') continue; const key = c + SEP + keyOf(c, x); if (want.has(key)) base.set(key, want.get(key).keep || hash(JSON.stringify(x))); }
    for (const op of ops) if (op.c === '_') base.set(op.c + SEP + op.i, hash(JSON.stringify(singOut(op.i, S[op.i]))));
  } else settle(S, ops.filter(o => !o.x));
}
function commit(ops) {
  if (!ops.length) return;
  const fn = s => run(s, ops);
  fn(ST.S); settleFast(ST.S, ops);
  ST.pend.push(fn); ST.ver++;
  ST.emit('change', { remote: true, cloud: true });
  clearTimeout(ST.t); ST.t = setTimeout(ST.flush, 40);
}

/* ---------- talking to the server ---------- */
async function push(list, onProg) {
  let done = 0;
  for (let n = 0; n < list.length;) {
    const batch = []; let bytes = 0;
    while (n < list.length && batch.length < 400 && (bytes < 800000 || !batch.length)) { const r = list[n++]; batch.push(r); bytes += r.j ? r.j.length : 60; }
    const res = await rpc('x2_push', { p_rows: batch.map(r => r.x ? { c: r.c, i: r.i, x: true } : { c: r.c, i: r.i, d: JSON.parse(r.j), s: cur }), p_dv: N.device.id });
    const bad = new Set((res.bad || []).map(b => b.c + SEP + b.i));
    for (const r of batch) if (!bad.has(r.key)) { if (r.x) base.delete(r.key); else base.set(r.key, r.hh); }
    const stale = new Set((res.bad || []).filter(b => b.why === 'stale').map(b => b.c + SEP + b.i));
    if (stale.size) again = true;   // another device changed it a moment ago: the pull that follows joins the two, then it goes up
    const no = batch.filter(r => bad.has(r.key) && !stale.has(r.key));
    if (no.length) { console.warn('cloud refused', res.bad); await refetch(no); refused(no.filter(r => !(res.bad || []).some(b => b.c === r.c && b.i === r.i && b.why === 'count')), res.bad); }
    done += batch.length; CL.wait = list.length - done; if (onProg) onProg(done, list.length);
  }
}
/* a change the server did not accept is never dropped in silence */
CL.bad = [];
const WHAT = { invs: 'فاتورة', pays: 'دفعة', subs: 'اشتراك', members: 'عضو', reqs: 'طلب', ins: 'دخول', pt: 'حصة برايفت', progs: 'برنامج', meas: 'قياس', users: 'موظف', _: 'إعدادات' };
function refused(list, why) {
  const L = list.filter(r => r.c !== 'audit' && r.c !== 'logins'); if (!L.length) return;
  L.forEach(r => CL.bad.push({ at: Date.now(), c: r.c, i: r.i, why: ((why || []).find(b => b.c === r.c && b.i === r.i) || {}).why }));
  CL.bad = CL.bad.slice(-50);
  ST.emit('refused', L.map(r => ({ c: r.c, i: r.i })));
  if (mode !== 'member' && N.toast) N.toast('السيرفر ما قبلش: ' + [...new Set(L.map(r => WHAT[r.c] || r.c))].join('، ') + '. راجعها واعملها تاني', 'bad');
}
/* has the server got this record yet? The app says "sent" only after this is true */
CL.has = (c, i) => base.has(c + SEP + i);
async function refetch(list) {
  const keys = list.map(r => ({ c: r.c, i: r.i }));
  const res = await rpc('x2_pull', { p_keys: keys });
  const got = new Set(res.rows.map(r => r.c + SEP + r.i));
  const rows = res.rows.concat(list.filter(r => !got.has(r.key) && r.c !== '_').map(r => ({ c: r.c, i: r.i, x: true })));
  commit(plan(ST.S, rows, true));
}
async function pull(onProg, into) {
  let more = true, n = 0;
  while (more) {
    const r = await rpc('x2_pull', { p_since: cur, p_lim: into ? 2000 : 1000 });
    if (mode === 'staff' && !['admin', 'staff'].includes(r.kind)) { const e = new Error('not staff'); e.code = 'KICK'; throw e; }
    if (mode === 'staff') CL.kind = r.kind;
    if (r.now) { const d = r.now - Date.now(); N.skew = Math.abs(d) > 8000 ? d : 0; }   // a phone whose clock is wrong still shows a good entry code
    if (r.rows.length) {
      if (into) { const ops = plan(into, r.rows); run(into, ops); settleFast(into, ops); }
      else commit(plan(ST.S, r.rows));
    }
    cur = r.rev; more = r.more; n += r.rows.length;
    if (onProg) onProg(n);
  }
  return n;
}

/* ---------- reserved numbers ---------- */
const readPool = () => { try { return JSON.parse(localStorage.getItem(PK) || '{}'); } catch (e) { return {}; } };
CL.take = k => {
  if (mode !== 'staff') return null;
  const p = readPool(), q = p[k] || [];
  while (q.length && q[0][0] > q[0][1]) q.shift();
  if (!q.length) { soon(50); return null; }
  const n = q[0][0]++; p[k] = q;
  try { localStorage.setItem(PK, JSON.stringify(p)); } catch (e) { }
  if (q.reduce((a, r) => a + r[1] - r[0] + 1, 0) < POOL[k][1]) soon(300);
  return n;
};
async function refill() {
  if (!NUMS) return;
  for (const k of Object.keys(POOL)) for (let n = 0; n < 4; n++) {
    const p = readPool(), q = (p[k] || []).filter(r => r[0] <= r[1]);
    if (q.reduce((a, r) => a + r[1] - r[0] + 1, 0) >= POOL[k][1]) break;
    const first = await rpc('x2_take', { p_k: k, p_n: POOL[k][0] });
    const p2 = readPool(), q2 = (p2[k] || []).filter(r => r[0] <= r[1]);
    q2.push([first, first + POOL[k][0] - 1]); p2[k] = q2;
    localStorage.setItem(PK, JSON.stringify(p2));
  }
}

/* ---------- the loop ---------- */
let saveT = 0;
const saveMeta = () => { if (mode !== 'staff' || ST.mem) return; clearTimeout(saveT); saveT = setTimeout(() => N.db.put(MK, { uid, cur, base, kind: CL.kind, at: Date.now() }).catch(e => console.warn('cloud meta', e)), 1200); };
function soon(ms) { clearTimeout(timer); timer = setTimeout(sync, ms == null ? 400 : ms); }
/* while the app swaps whose data it holds (sign in, sign out), no sync may compare the old screen with the new base */
let hold = 0;
async function paused(fn) {
  hold++;
  try { while (busy) await new Promise(r => setTimeout(r, 40)); return await fn(); }
  finally { hold--; if (!hold && leader) soon(80); }
}
async function sync() {
  if (!leader || hold) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    let out = scan(); CL.wait = out.length;
    noNet();
    if (mode === 'staff') {   // never talk to the server without this device's own sign-in
      const { data, error } = await sb.auth.getSession();
      if (!data || !data.session) { const e = error && offline(error) ? error : new Error('signed out'); e.code = e.message === 'signed out' ? 'LOGIN' : e.code; throw e; }
    }
    /* read first, so a change from another device is joined with ours instead of being written over */
    if (mode === 'staff') { const n = await pull(); if (n) out = scan(); recount(); if (n) out = scan(); }
    if (out.length) { CL.state = 'saving'; status(); await push(out); }
    await pull(); recount();
    if (mode === 'staff') await refill();
    if (mode === 'coach' && coachGap()) await reloadCoach();
    CL.state = 'ok'; CL.at = Date.now(); CL.err = ''; CL.wait = scan().length;
    saveMeta();
  } catch (e) {
    CL.err = e.message;
    if (e.code === 'KICK') { CL.state = 'kicked'; leader = false; status(); return gate('kicked'); }
    CL.state = e.code === 'LOGIN' ? 'login' : offline(e) ? 'offline' : 'error';
    if (!offline(e)) console.warn('cloud sync', e);
  } finally {
    busy = false; status();
    if (again) { again = false; soon(60); }
  }
}
/* sessions used are counted from the entries themselves, so two doors letting the same plan in both count */
function recount() {
  if (mode !== 'staff' || !ST.S || !N.R || !N.R.recount) return;
  if (!N.R.recount(ST.S)) return;
  ST.pend.push(s => N.R.recount(s)); ST.ver++; ST.emit('change', { remote: true, cloud: true });
  clearTimeout(ST.t); ST.t = setTimeout(ST.flush, 40); soon(300);
}
function startLoop() {
  leader = true; CL.state = 'ok';
  ST.on('change', e => { if (e && e.cloud) return; soon(mode === 'member' ? 150 : 500); });
  const every = CFG.rt === false ? 4000 : mode === 'staff' ? 30000 : 20000;
  setInterval(() => { if (!document.hidden || mode === 'staff') sync(); }, every);
  addEventListener('online', () => soon(100));
  addEventListener('offline', () => soon(0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(100); });
  if (CFG.rt !== false) {
    try { sb.channel('x2-rows-' + N.uid()).on('postgres_changes', { event: '*', schema: 'public', table: 'x2_rows' }, () => soon(250)).subscribe(); } catch (e) { console.warn('realtime', e); }
  }
  sync();
}

/* ---------- status pill (staff screens) ---------- */
let pill = null;
function status() {
  say({ st: CL.state, w: CL.wait, at: CL.at });
  ST.emit('cloud', CL);
  if (mode !== 'staff' || !document.body) return;
  css();
  const s = CL.state, w = CL.wait;
  const t = s === 'ok' && !w ? ['ok', 'Synced', 'متزامن مع باقي الأجهزة'] : s === 'saving' || (s === 'ok' && w) ? ['go', 'Saving ' + w, 'بيرفع التغييرات'] : s === 'offline' ? ['off', 'Offline' + (w ? ' · ' + w : ''), 'من غير نت، هيرفع لما النت يرجع'] : s === 'login' ? ['bad', 'Sign in to sync', 'الجهاز محتاج يدخل بحساب الجيم تاني عشان يرفع. الشغل اللي عليه محفوظ'] : s === 'follow' ? ['ok', 'Synced', 'متزامن مع باقي الأجهزة'] : ['bad', 'Sync problem', 'مشكلة في الربط'];
  const live = document.querySelector('.top .live');
  if (live) {   // the system's header already has a "Live" chip: it becomes the sync status
    if (pill) { pill.remove(); pill = null; }
    const html = `<span class="live-dot"></span>${esc(t[1])}`;
    if (live.innerHTML !== html) live.innerHTML = html;
    live.className = 'live hide-m x2c-live ' + t[0]; live.title = t[2]; live.setAttribute('role', 'button'); live.tabIndex = 0;
    if (!live.dataset.x2c) { live.dataset.x2c = 1; live.addEventListener('click', panel); }
    return;
  }
  if (!pill) { pill = document.createElement('button'); pill.type = 'button'; pill.id = 'x2c-pill'; pill.onclick = panel; document.body.appendChild(pill); }
  pill.className = 'x2c-pill ' + t[0]; pill.title = t[2];
  const html = `<i></i><span>${esc(t[1])}</span>`;
  if (pill.innerHTML !== html) pill.innerHTML = html;
}
setInterval(() => { if (mode === 'staff' && CL.state !== 'off') status(); }, 2500);
ST.on('msg', m => { if (m && m.t === 'cloud' && !leader && mode === 'staff') { CL.state = m.st === 'kicked' ? 'error' : m.st; CL.wait = m.w; CL.at = m.at; status(); } });
function panel() {
  const ago = CL.at ? Math.max(0, Math.round((Date.now() - CL.at) / 1000)) : null;
  const owner = N.me && N.me.role === 'owner';
  const box = sheet(`<h2>Cloud sync</h2><p class="ar">الجهاز ده مربوط بسيرفر الجيم. أي حاجة بتتعمل هنا بتوصل لباقي الأجهزة، واللي بيتعمل هناك بيوصل هنا.</p>
    <dl><dt>Status</dt><dd>${esc(CL.state)}${CL.wait ? ' · ' + CL.wait + ' waiting' : ''}</dd><dt>Last sync</dt><dd>${ago == null ? '—' : ago < 5 ? 'just now' : ago + 's ago'}</dd>
    ${CL.bad.length ? `<dt>Not accepted</dt><dd>${CL.bad.slice(-5).map(b => esc((WHAT[b.c] || b.c) + ' · ' + new Date(b.at).toLocaleTimeString('en-GB').slice(0, 5))).join('<br>')}</dd>` : ''}
    <dt>Account</dt><dd dir="ltr">${esc(CL.email || '—')} · ${esc(CL.kind || '')}</dd><dt>Device</dt><dd dir="ltr">${esc(N.device.id)}</dd><dt>Opens offline</dt><dd>${window.X2_OFFLINE && window.X2_OFFLINE.ready ? 'Ready' : 'Not yet'}</dd>${CL.err ? `<dt>Last error</dt><dd dir="ltr">${esc(CL.err)}</dd>` : ''}</dl>
    ${owner && CL.kind === 'admin' ? `<div class="add" data-devs></div><form data-add class="add"><label>Add a device account</label><p class="ar">لكل جهاز في الجيم (كمبيوتر الاستقبال، تابلت البوابة، موبايل المدير) اعمل له حساب في Supabase (Authentication ← Add user)، واكتب الإيميل بتاعه هنا مرة واحدة.</p><div class="row"><input name="e" type="email" dir="ltr" placeholder="desk@…" required><button class="x2c-btn">Add</button></div><div class="msg"></div></form>` : ''}
    <div class="row">${CL.state === 'login' ? '<button class="x2c-btn" data-k="login">Sign in again</button>' : '<button class="x2c-btn" data-k="now">Sync now</button>'}${owner ? '<button class="x2c-btn line" data-k="out">Disconnect this device</button>' : ''}<button class="x2c-btn ghost" data-k="close">Close</button></div>`);
  const devs = box.querySelector('[data-devs]');
  const drawDevs = async () => {
    try {
      const L = await rpc('x2_staff_list');
      devs.innerHTML = '<label>Accounts</label>' + L.map(d => `<div class="dv"><span dir="ltr">${esc(d.email || '—')}</span>${d.kind === 'admin' ? '<small>Owner</small>' : `<button type="button" class="x2c-btn line" data-off="${esc(d.uid)}" data-e="${esc(d.email || '')}">Remove</button>`}</div>`).join('');
    } catch (e) { devs.innerHTML = '<p class="ar">' + esc(errText(e)) + '</p>'; }
  };
  if (devs) { drawDevs(); devs.onclick = async e => {
    const b = e.target.closest('[data-off]'); if (!b) return;
    if (!confirm('تشيل ' + b.dataset.e + '؟ أي جهاز داخل بالحساب ده مش هيشوف بيانات الجيم تاني.')) return;
    b.disabled = true; try { await rpc('x2_staff_off', { p_uid: b.dataset.off }); if (N.audit && N.tx) N.tx(s => N.audit.add(s, 'cloud.device', 'device', b.dataset.off, 'اتشال حساب ' + b.dataset.e)); } catch (x) { alert(errText(x)); } drawDevs();
  }; }
  const add = box.querySelector('[data-add]');
  if (add) add.onsubmit = async e => {
    e.preventDefault(); const msg = add.querySelector('.msg'); msg.textContent = '…';
    try { await CL.addDevice(add.e.value.trim()); msg.textContent = 'اتضاف. ادخل بيه من الجهاز التاني.'; add.e.value = ''; drawDevs(); }
    catch (x) { msg.textContent = /no account/i.test(x.message) ? 'مفيش حساب بالإيميل ده في Supabase لسه. اعمله الأول من Authentication ← Add user.' : errText(x); }
  };
  box.onclick = async e => {
    const k = e.target.closest('[data-k]'); if (!k) return;
    if (k.dataset.k === 'now') { sync(); box.parentNode.remove(); }
    if (k.dataset.k === 'login') location.reload();
    if (k.dataset.k === 'close') box.parentNode.remove();
    if (k.dataset.k === 'out') {
      if (CL.wait) { alert('فيه ' + CL.wait + ' تغيير لسه ما اترفعش. استنى لما يتزامن الأول.'); return; }
      if (!confirm('الجهاز هيبطّل يتزامن ويرجع لشاشة الربط. البيانات اللي عليه هتفضل متشفرة لحد ما حد يربطه تاني. تكمّل؟')) return;
      await sb.auth.signOut().catch(() => { }); await N.db.del(MK).catch(() => { }); location.reload();
    }
  };
}

/* ---------- full-screen steps for connecting a staff device ---------- */
const CSS = `
#x2c{position:fixed;inset:0;z-index:400;background:#F4F1EA;color:#0a0a0a;display:grid;place-items:center;padding:24px;overflow:auto;font-family:CG,Montserrat,system-ui,sans-serif}
#x2c .card{width:100%;max-width:440px;background:#fff;border:1px solid #E4DFD3;border-radius:18px;padding:28px;box-shadow:0 18px 50px -30px rgba(0,0,0,.35)}
#x2c .logo{height:34px;width:auto;display:block;margin-bottom:22px}
#x2c h1{font:800 26px/1.1 CG,Montserrat,sans-serif;margin:0 0 8px;letter-spacing:-.01em}
#x2c .ar,.x2c-sheet .ar{font-family:ES,system-ui,sans-serif;direction:rtl;text-align:right;color:#5E5A52;font-size:14px;line-height:1.75;margin:0 0 18px}
#x2c label{display:block;font:700 12px CG,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#7E7A70;margin:14px 0 6px}
#x2c input{width:100%;box-sizing:border-box;border:1.5px solid #DDD8CC;border-radius:12px;padding:13px 14px;font:600 16px CG,system-ui,sans-serif;background:#FBFAF7;outline:none}
#x2c input:focus{border-color:#0a0a0a;background:#fff}
#x2c .err{min-height:20px;color:#C40505;font:600 13px ES,CG,sans-serif;margin:12px 0 0;direction:rtl;text-align:right}
#x2c .opt{display:block;width:100%;text-align:inherit;border:1.5px solid #DDD8CC;background:#FBFAF7;border-radius:14px;padding:14px 16px;margin:10px 0 0;cursor:pointer;font:inherit;color:inherit}
#x2c .opt:hover{border-color:#0a0a0a}
#x2c .opt b{display:block;font:800 16px CG,sans-serif}
#x2c .opt span{display:block;font:500 13px/1.7 ES,sans-serif;direction:rtl;text-align:right;color:#5E5A52;margin-top:4px}
#x2c .bar{height:6px;background:#EEEAE0;border-radius:6px;overflow:hidden;margin:18px 0 8px}#x2c .bar i{display:block;height:100%;width:0;background:#E10606;transition:width .3s}
#x2c .mut{color:#7E7A70;font:600 13px CG,sans-serif}
.x2c-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:12px;background:#E10606;color:#fff;font:800 15px CG,Montserrat,sans-serif;padding:14px 18px;cursor:pointer}
.x2c-btn.block{width:100%;margin-top:18px}.x2c-btn.line{background:#fff;color:#0a0a0a;border:1.5px solid #0a0a0a}.x2c-btn.ghost{background:transparent;color:#5E5A52}
.x2c-btn[disabled]{opacity:.55;cursor:default}
.x2c-pill{position:fixed;left:12px;bottom:12px;z-index:90;display:flex;align-items:center;gap:7px;border:1px solid #E4DFD3;background:#fff;border-radius:999px;padding:6px 12px 6px 10px;font:700 12px CG,sans-serif;color:#0a0a0a;cursor:pointer;box-shadow:0 6px 18px -12px rgba(0,0,0,.4)}
.x2c-pill i{width:8px;height:8px;border-radius:50%;background:#1E8E4E}.x2c-pill.go i{background:#D99A00}.x2c-pill.off i{background:#8A867C}.x2c-pill.bad i{background:#E10606}
.x2c-pill small{font:500 11px ES,sans-serif;color:#7E7A70}
@media print{.x2c-pill{display:none}}
.x2c-wrap{position:fixed;inset:0;z-index:410;background:rgba(10,10,10,.35);display:grid;place-items:center;padding:20px}
.x2c-sheet{background:#fff;border-radius:18px;max-width:460px;width:100%;padding:24px;font-family:CG,sans-serif;color:#0a0a0a}
.x2c-sheet h2{font:800 22px CG,sans-serif;margin:0 0 6px}.x2c-sheet dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px;margin:0 0 18px}.x2c-sheet dt{color:#7E7A70;font-weight:700}.x2c-sheet dd{margin:0;word-break:break-all}
.x2c-sheet .row{display:flex;gap:8px;flex-wrap:wrap}
.x2c-sheet .add{border-top:1px solid #EEEAE0;padding-top:14px;margin:0 0 16px}.x2c-sheet .add label{font:800 13px CG,sans-serif}.x2c-sheet .add .ar{font-size:13px;margin:4px 0 10px}
.x2c-sheet .dv{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #F1EDE4;font:600 13px CG,sans-serif}.x2c-sheet .dv span{flex:1;min-width:0;word-break:break-all}.x2c-sheet .dv small{color:#7E7A70}.x2c-sheet .dv .x2c-btn{padding:7px 12px;font-size:12px}.x2c-sheet{max-height:calc(100vh - 40px);overflow:auto}
.x2c-sheet .add input{flex:1;min-width:0;border:1.5px solid #DDD8CC;border-radius:10px;padding:10px 12px;font:600 14px CG,sans-serif}.x2c-sheet .add .x2c-btn{padding:10px 16px}.x2c-sheet .msg{font:600 13px ES,sans-serif;color:#5E5A52;margin-top:8px;direction:rtl}
.x2c-live{cursor:pointer}.x2c-live.go .live-dot{background:#D99A00;box-shadow:none}.x2c-live.off .live-dot{background:#8A867C;box-shadow:none}.x2c-live.bad .live-dot{background:#E10606;box-shadow:none}.x2c-live.bad{color:#C40505}`;
function css() { if (!document.getElementById('x2c-css')) { const s = document.createElement('style'); s.id = 'x2c-css'; s.textContent = CSS; document.head.appendChild(s); } }
function sheet(html) { css(); const w = document.createElement('div'); w.className = 'x2c-wrap'; w.innerHTML = `<div class="x2c-sheet">${html}</div>`; w.onclick = e => { if (e.target === w) w.remove(); }; document.body.appendChild(w); return w.firstChild; }
function screen(html) {
  css();
  let el = document.getElementById('x2c');
  if (!el) { el = document.createElement('div'); el.id = 'x2c'; document.body.appendChild(el); }
  el.innerHTML = `<div class="card"><img class="logo" src="assets/img/x2-logo.webp" alt="X2 GYM">${html}</div>`;
  const sp = document.getElementById('splash'); if (sp) sp.style.display = 'none';
  return el.firstChild;
}
function closeScreen() { const el = document.getElementById('x2c'); if (el) el.remove(); const sp = document.getElementById('splash'); if (sp) sp.style.display = ''; }
const busyBtn = (b, on, t) => { b.disabled = on; if (t) b.textContent = t; };
const errText = e => {
  const m = (e && e.message) || '';
  if (offline(e)) return 'مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.';
  if (/Invalid login credentials/i.test(m)) return 'الإيميل أو الباسورد غلط.';
  if (/wrong setup code/i.test(m)) return 'كود الإعداد غلط.';
  if (/too many/i.test(m)) return 'محاولات كتير. استنى شوية وجرّب تاني.';
  if (/already has an owner/i.test(m)) return 'الجيم ليه حساب مالك بالفعل.';
  return m || 'حصلت مشكلة.';
};

function signInStep() {
  return new Promise(res => {
    const c = screen(`<h1>Connect this device</h1><p class="ar">الجهاز ده هيشتغل على نفس بيانات الجيم مع باقي الأجهزة. ادخل بحساب الجيم اللي اتعمل على Supabase. ده بيتعمل مرة واحدة على كل جهاز.</p>
      <form novalidate autocomplete="on"><label for="x2c-e">Email</label><input id="x2c-e" name="e" type="email" autocomplete="username" dir="ltr" required>
      <label for="x2c-p">Password</label><input id="x2c-p" name="p" type="password" autocomplete="current-password" dir="ltr" required>
      <div class="err"></div><button class="x2c-btn block">Connect</button></form><a class="x2c-btn ghost block" href="reset.html" style="margin-top:6px;text-decoration:none">Forgot password?</a>`);
    const f = c.querySelector('form'), err = c.querySelector('.err'), btn = f.querySelector('button');
    setTimeout(() => f.e.focus(), 50);
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = '';
      const email = f.e.value.trim(), pw = f.p.value;
      if (!email || !pw) { err.textContent = 'اكتب الإيميل والباسورد.'; return; }
      busyBtn(btn, true, 'Connecting…');
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      busyBtn(btn, false, 'Connect');
      if (error) { err.textContent = errText(error); return; }
      res();
    };
  });
}
function setupStep() {
  return new Promise(res => {
    const c = screen(`<h1>First device</h1><p class="ar">ده أول جهاز يتربط بسيرفر الجيم، فهيبقى جهاز المالك. اكتب كود الإعداد اللي ظهر آخر ما ملف الإعداد اشتغل في Supabase (setup_code).</p>
      <form novalidate><label for="x2c-c">Setup code</label><input id="x2c-c" name="c" dir="ltr" autocomplete="off" maxlength="12" style="letter-spacing:.2em;text-transform:uppercase">
      <div class="err"></div><button class="x2c-btn block">Continue</button><button type="button" class="x2c-btn ghost block" data-out style="margin-top:6px">Use another account</button></form>`);
    const f = c.querySelector('form'), err = c.querySelector('.err'), btn = f.querySelector('button');
    c.querySelector('[data-out]').onclick = async () => { await sb.auth.signOut().catch(() => { }); res(); };
    setTimeout(() => f.c.focus(), 50);
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = ''; busyBtn(btn, true, 'Checking…');
      try { await rpc('x2_bootstrap', { p_code: f.c.value.trim() }); res(); } catch (x) { err.textContent = errText(x); }
      busyBtn(btn, false, 'Continue');
    };
  });
}
function notStaffStep(email) {
  return new Promise(res => {
    const c = screen(`<h1>Not a staff account</h1><p class="ar">الحساب <b dir="ltr">${esc(email)}</b> مش في قايمة أجهزة الجيم. المالك يضيفه من جهازه (Cloud sync ← Add a device account)، أو ادخل بحساب الجيم.</p>
      <button class="x2c-btn block" data-k="again">Check again</button><button class="x2c-btn line block" data-k="out" style="margin-top:8px">Use another account</button>`);
    c.onclick = async e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === 'out') await sb.auth.signOut().catch(() => { }); res(); };
  });
}
function waitStep() {
  return new Promise(res => {
    const c = screen(`<h1>Waiting for the owner</h1><p class="ar">سيرفر الجيم لسه فاضي. أول جهاز يتجهّز لازم يكون جهاز المالك، وبعده الأجهزة التانية بتاخد البيانات منه.</p><button class="x2c-btn block">Check again</button>`);
    c.querySelector('button').onclick = () => res();
  });
}
function errorStep(e) {
  return new Promise(res => {
    const c = screen(`<h1>Can't reach the server</h1><p class="ar">${esc(errText(e))}</p><button class="x2c-btn block">Try again</button>`);
    c.querySelector('button').onclick = () => res();
  });
}
function joinStep(who) {
  return new Promise(res => {
    const c = screen(`<h1>Get the gym's data</h1><p class="ar">السيرفر عليه بيانات الجيم (${N.fmt ? N.fmt(who.rows) : who.rows} سجل). الجهاز ده هياخدها ويشتغل عليها. أي بيانات تجريبية على الجهاز ده هتتشال (بيتحفظ منها نسخة على الجهاز).</p>
      <button class="x2c-btn block">Download and start</button><div class="bar" hidden><i></i></div><div class="mut" hidden></div>`);
    const btn = c.querySelector('button'), bar = c.querySelector('.bar'), txt = c.querySelector('.mut');
    btn.onclick = async () => {
      busyBtn(btn, true, 'Downloading…'); bar.hidden = txt.hidden = false;
      try {
        const S = skeleton(); base = new Map(); cur = 0;
        await pull(n => { bar.firstChild.style.width = Math.min(100, Math.round(n / Math.max(1, who.rows) * 100)) + '%'; txt.textContent = n + ' / ' + who.rows; }, S);
        S.meta.cloud = TAG;
        if (!ST.mem) { const old = await N.db.get('state').catch(() => null); if (old) await N.db.put('pre-cloud', old); }
        await ST.replace(S, 'cloud-join');
        res();
      } catch (x) { busyBtn(btn, false, 'Try again'); txt.textContent = errText(x); }
    };
  });
}
function startStep(hasLocal) {
  return new Promise(res => {
    const demo = hasLocal && ST.S && ST.S.meta && ST.S.meta.demo;
    const c = screen(`<h1>Start the gym's data</h1><p class="ar">السيرفر فاضي، والجهاز ده هو اللي هيبدأه. اختار هتبدأ بإيه:</p>
      <button class="opt" data-k="clean"><b>Start clean</b><span>الباقات والكلاسات والموظفين والإعدادات بس، من غير أعضاء ولا فلوس. ${demo ? 'المتاخدة من الديمو: غيّر أسماء الموظفين وأكوادهم قبل الافتتاح.' : ''}</span></button>
      ${hasLocal ? `<button class="opt" data-k="all"><b>Upload this device as it is</b><span>كل اللي على الجهاز ده يترفع زي ما هو${demo ? '، وده ديمو فيه أعضاء وفلوس تجريبية. للتجربة بس.' : '.'}</span></button>` : ''}
      <div class="bar" hidden><i></i></div><div class="mut" hidden></div><div class="err"></div>`);
    const bar = c.querySelector('.bar'), txt = c.querySelector('.mut'), err = c.querySelector('.err');
    c.onclick = async e => {
      const k = e.target.closest('[data-k]'); if (!k || c.dataset.busy) return; c.dataset.busy = 1;
      c.querySelectorAll('.opt').forEach(b => b.disabled = true); bar.hidden = txt.hidden = false; err.textContent = '';
      try {
        let S;
        if (k.dataset.k === 'all') S = ST.S;
        else {
          if (!N.cleanState) await N.loadScript('assets/seed.js?v=14');
          const src = hasLocal && ST.S && ST.S.users && ST.S.users.length ? ST.S : await N.seed(() => { });
          S = N.cleanState(src);
        }
        S.users.forEach(u => { if (!u.qs) u.qs = N.crypto.hex(N.crypto.rand(16)); });   // everyone on the team starts with their attendance code
        S.meta.cloud = TAG; delete S.meta.demo;
        await ST.replace(S, 'cloud-start');
        base = new Map(); cur = 0;
        const list = scan();
        await push(list, (d, t) => { bar.firstChild.style.width = Math.round(d / t * 100) + '%'; txt.textContent = 'Uploading ' + d + ' / ' + t; });
        const who = await rpc('x2_whoami'); cur = who.rev;
        res();
      } catch (x) { err.textContent = errText(x); delete c.dataset.busy; c.querySelectorAll('.opt').forEach(b => b.disabled = false); }
    };
  });
}
async function gate(why) {
  if (why === 'kicked') { await N.db.del(MK).catch(() => { }); location.reload(); }
}

/* ---------- boot: staff screens (system, gate, coach app) ---------- */
CL.boot = async () => {
  mode = 'staff';
  await client('staff');
  const hasLocal = await ST.init();
  let saved = ST.mem ? null : await N.db.get(MK).catch(() => null);
  /* no internet (or too slow to count): open with what this device already holds and send the work later */
  const mine = s => !!(hasLocal && saved && s && saved.uid === s.user.id && ST.S && ST.S.meta && ST.S.meta.cloud === TAG);
  const openLocal = s => { uid = s.user.id; CL.email = s.user.email; CL.kind = saved.kind || 'staff'; base = saved.base instanceof Map ? saved.base : new Map(saved.base); cur = saved.cur || 0; };
  for (;;) {
    const kept = savedLogin('staff');
    if (!navigator.onLine && mine(kept)) { openLocal(kept); break; }
    let data = null, gone = null;
    try { const r = await (mine(kept) ? within(sb.auth.getSession(), 8000) : sb.auth.getSession()); data = r.data; gone = r.error; } catch (e) { gone = e; }
    const ses = data && data.session;
    if (!ses && gone && offline(gone) && kept) { if (mine(kept)) { openLocal(kept); break; } await errorStep(gone); continue; }
    if (!ses) { await signInStep(); continue; }
    uid = ses.user.id; CL.email = ses.user.email;
    let who;
    try { who = await (mine(ses) ? within(rpc('x2_whoami'), 8000) : rpc('x2_whoami')); }
    catch (e) {
      if (offline(e) && mine(ses)) { openLocal(ses); break; }
      await errorStep(e); continue;
    }
    if (!['admin', 'staff'].includes(who.kind)) { if (!who.hasAdmin && who.kind === 'none') await setupStep(); else await notStaffStep(ses.user.email); continue; }
    CL.kind = who.kind;
    if (hasLocal && saved && saved.uid === uid && ST.S && ST.S.meta && ST.S.meta.cloud === TAG) { base = saved.base instanceof Map ? saved.base : new Map(saved.base); cur = saved.cur || 0; break; }
    if (who.rows > 0) { await joinStep(who); break; }
    if (who.kind === 'admin') { await startStep(hasLocal); break; }
    await waitStep();
  }
  closeScreen();
  N.db.put(MK, { uid, cur, base, kind: CL.kind, at: Date.now() }).catch(() => { });
  const go = () => { leader = true; startLoop(); };
  if (navigator.locks) navigator.locks.request('x2-cloud-' + TAG, () => new Promise(() => go()));
  else go();
  if (!leader) { CL.state = 'follow'; }
  setTimeout(status, 0);
  return true;
};
CL.addDevice = async email => rpc('x2_staff_add', { p_email: email });
/* is this the gym's owner account? Asked with its own email and password, beside the device's sign-in and without touching it */
CL.ownerCheck = async (email, pass) => {
  noNet();
  const c = window.supabase.createClient(CFG.url, CFG.key, { auth: { storageKey: 'x2-check-' + TAG, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: pass }); if (error) throw error;
  const { data, error: e2 } = await c.rpc('x2_whoami'); await c.auth.signOut({ scope: 'local' }).catch(() => { }); if (e2) throw e2;
  return !!data && data.kind === 'admin';
};

/* ---------- boot: member app (only its own rows, in memory) ---------- */
CL.bootMember = async () => {
  mode = 'member';
  ST.mem = true; if (ST.ch) { try { ST.ch.close(); } catch (e) { } ST.ch = null; }
  await client('member');
  noNet();
  // a sign-in that could not be renewed because the line dropped is still theirs: never replace it with a new empty one
  const ensure = async () => { const { data, error } = await sb.auth.getSession(); if (!data || !data.session) { if (error && offline(error)) throw error; const r = await sb.auth.signInAnonymously(); if (r.error) throw r.error; } };
  await ensure();
  let who;
  try { who = await reloadMember(); }
  catch (e) { if (offline(e)) throw e; await sb.auth.signOut().catch(() => { }); await ensure(); who = await reloadMember(); }   // an old app session the server no longer knows
  leader = true; startLoop();
  return who;
};
async function reloadMember() {
  const S = skeleton(); base = new Map(); cur = 0;
  await pull(null, S);
  ST.S = S; ST.ver++;
  const r = await rpc('x2_whoami');
  CL.kind = r.kind; CL.mid = r.mid;
  return r;
}
/* a wrong password or code comes back as an answer (null, or { err }), not an error, so the server can count every try */
const must = (r, why) => { if (r == null) throw new Error(why); if (r && r.err) throw new Error(r.err); return r; };
/* the one sign-in screen of the X2 app: a member stays, a coach is sent on to the coach pages (this page stops syncing) */
const memberOrCoach = r => { if (r.kind !== 'member') { leader = false; return r; } return reloadMember(); };
CL.appSignIn = (phone, pass) => paused(async () => memberOrCoach(must(await rpc('x2_app_login', { p_phone: phone, p_pass: pass }), 'wrong phone or password')));
CL.appActivate = (phone, code, pass) => paused(async () => memberOrCoach(must(await rpc('x2_app_claim', { p_phone: phone, p_code: code, p_pass: pass }), 'wrong code')));
/* what the phone has not sent yet goes up first, then the link to this member or coach is dropped */
CL.memberSignOut = () => paused(async () => {
  try { const out = scan(); if (out.length) await push(out); } catch (e) { }
  await CL.card.del();
  try { noNet(); await rpc('x2_member_logout'); } catch (e) { try { localStorage.removeItem('x2-member-' + TAG); } catch (x) { } }   // no line: forget the sign-in on this phone at least
  return reloadMember();
});
/* the member's entry card, sealed on their phone, so the app can still show the entry code without internet */
CL.card = {
  async put(o) { try { await N.db.put('card', await N.crypto.seal(await ST.deviceKey(), o)); } catch (e) { console.warn('card', e); } },
  async get() { try { const r = await N.db.get('card'); return r ? await N.crypto.open(await ST.deviceKey(), r) : null; } catch (e) { return null; } },
  async del() { try { await N.db.del('card'); } catch (e) { } },
};
/* a payment the member just sent, kept sealed on the phone until the server has it: closing the app does not lose it */
CL.outbox = {
  async put(o) { try { await N.db.put('outbox', await N.crypto.seal(await ST.deviceKey(), o)); } catch (e) { console.warn('outbox', e); } },
  async get() { try { const r = await N.db.get('outbox'); return r ? await N.crypto.open(await ST.deviceKey(), r) : null; } catch (e) { return null; } },
  async del() { try { await N.db.del('outbox'); } catch (e) { } },
};
CL.syncNow = () => soon(0);
CL.errText = errText;
CL.offline = offline;

/* ---------- boot: a coach in the X2 app (their clients and classes only, in memory) ---------- */
CL.bootCoach = async () => {
  mode = 'coach';
  ST.mem = true; if (ST.ch) { try { ST.ch.close(); } catch (e) { } ST.ch = null; }
  await client('member');   // the app's own sign-in, shared with member.html
  noNet();
  const { data, error } = await sb.auth.getSession();
  if (error && offline(error)) throw error;
  if (!data || !data.session) return { kind: 'none' };
  const who = await reloadCoach();
  if (!['coach', 'crew'].includes(who.kind)) return who;   // crew: reception and managers, who get their attendance code only
  leader = true; startLoop();
  return who;
};
async function reloadCoach() {
  const S = skeleton(); base = new Map(); cur = 0;
  await pull(null, S);
  ST.S = S; ST.ver++;
  const r = await rpc('x2_whoami');
  CL.kind = r.kind; CL.cid = r.cid;
  if (ST.emit) ST.emit('change', { remote: true, cloud: true });
  return r;
}
/* a new PT client or a new name in a class: their older rows came before they were this coach's, so read everything again */
let lastGap = '';
function coachGap() {
  const S = ST.S; if (!S || !CL.cid) return false;
  const have = new Set(S.members.map(m => m.id)), mine = new Set(S.sched.filter(x => x.coach === CL.cid).map(x => x.id)), miss = new Set();
  S.subs.forEach(x => { if (x.k === 'pt' && x.coach === CL.cid && x.m && !have.has(x.m)) miss.add(x.m); });
  S.reqs.forEach(r => { if (r.to === CL.cid && r.m && !have.has(r.m)) miss.add(r.m); });
  S.bks.forEach(b => { if (mine.has(b.sl) && b.m && b.m !== '-' && !have.has(b.m)) miss.add(b.m); });
  const sig = [...miss].sort().join(',');
  if (!sig || sig === lastGap) return false;   // once per new name, so a record the server keeps back never loops
  lastGap = sig; return true;
}

/* reception hands a member a one-time code for the app; only its hash is stored. It also resets a forgotten password, so it lasts one day. */
const CODE_LIFE = N.DAY;
CL.makeAppCode = async m => {
  const code = String(100000 + (N.crypto.rand(4).reduce((a, b) => a * 256 + b, 0) % 900000));
  const hsh = await N.crypto.sha(m.id + '|' + code);
  N.tx(s => { const x = s.members.find(y => y.id === m.id); if (x) x.act = { h: hsh, exp: N.now() + CODE_LIFE }; N.audit.add(s, 'member.appcode', 'member', m.id, (x || m).name + ' · كود تفعيل الأبلكيشن'); });
  soon(50);
  return code;
};
/* the same for a coach (Team page): they sign in to the X2 app with their mobile and this code, then a password */
CL.makeCoachCode = async (u, ph) => {
  const code = String(100000 + (N.crypto.rand(4).reduce((a, b) => a * 256 + b, 0) % 900000));
  const hsh = await N.crypto.sha(u.id + '|' + code);
  N.tx(s => { const x = s.users.find(y => y.id === u.id); if (!x) return; if (ph) x.ph = ph; x.act = { h: hsh, exp: N.now() + CODE_LIFE }; N.audit.add(s, 'staff.appcode', 'user', u.id, x.name + ' · كود أبلكيشن'); });
  soon(50);
  return code;
};
})();
