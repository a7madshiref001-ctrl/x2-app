/* X2 member app — English or Arabic, dark or light, on the X2 identity. Kept to the essentials:
   entry code, plan, renew and pay, classes, workout. Reads and writes the same encrypted store as
   the staff system, so bookings and payments show up at reception and with the coach. */
(() => {
'use strict';
const N = window.N, R = N.R, ST = N.store, h = N.h, raw = N.raw, ic = N.icon;
const S = () => ST.S;
const root = document.getElementById('mp');
const SK = 'x2.member' + N.NS;
const IMG = 'assets/img/app/';
N.me = { id: 'app', name: 'Member app', role: 'member' };

/* ================= language & theme ================= */
/* every string sits next to its Arabic: L('English', 'عربي') */
const LK = 'x2.lang', TK = 'x2.theme';
const pref = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
let LANG = pref(LK, 'en') === 'ar' ? 'ar' : 'en', THEME = pref(TK, 'dark') === 'light' ? 'light' : 'dark';
const AR = () => LANG === 'ar';
const L = (en, ar) => LANG === 'ar' ? ar : en;
const LIVE = !N.isDemo();   // connected to the gym's server: each member has their own account
const cloudErr = e => {
  const m = (e && e.message) || '';
  if (N.cloud && N.cloud.offline && N.cloud.offline(e)) return L('No internet connection. Try again.', 'مفيش نت. جرّب تاني.');
  if (/wrong phone or password/i.test(m)) return L("That mobile and password don't match.", 'الرقم أو الباسورد مش مظبوطين.');
  if (/wrong code/i.test(m)) return L('That code is wrong or expired. Ask reception for a new one.', 'الكود غلط أو خلص. اطلب كود جديد من الاستقبال.');
  if (/too many/i.test(m)) return L('Too many tries. Try again in a few minutes.', 'محاولات كتير. جرّب بعد شوية.');
  if (/phone exists/i.test(m)) return L('This number already has an account. Sign in, or ask reception for an app code.', 'الرقم ده عليه حساب بالفعل. سجّل دخول، أو اطلب كود الأبلكيشن من الاستقبال.');
  if (/password too short/i.test(m)) return L('Use a password of at least 6 characters.', 'الباسورد 6 حروف أو أرقام على الأقل.');
  if (/weak password/i.test(m)) return L('That password is too easy to guess (like 123456 or your mobile number). Choose another.', 'الباسورد ده سهل يتخمّن (زي 123456 أو رقم موبايلك). اختار غيره.');
  return L('Something went wrong. Try again.', 'حصلت مشكلة. جرّب تاني.');
};
const applyPrefs = () => {
  const de = document.documentElement;
  de.lang = LANG; de.dir = AR() ? 'rtl' : 'ltr'; de.dataset.theme = THEME;
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = THEME === 'light' ? '#F4F4F2' : '#050505';
  const cs = document.querySelector('meta[name="color-scheme"]'); if (cs) cs.content = THEME;
};
applyPrefs();
const setLang = l => { LANG = l; try { localStorage.setItem(LK, l); } catch (e) { } applyPrefs(); if (me) shell(); else welcome(); };
const setTheme = t => { THEME = t; try { localStorage.setItem(TK, t); } catch (e) { } applyPrefs(); refresh(); };
const langSw = () => h`<div class="lng" role="group" aria-label="${L('Language', 'اللغة')}"><button type="button" data-lang="en" lang="en" class="${AR() ? '' : 'on'}" aria-pressed="${!AR()}">EN</button><button type="button" data-lang="ar" lang="ar" class="${AR() ? 'on' : ''}" aria-pressed="${AR()}">ع</button></div>`;

/* ================= format ================= */
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const mon = i => AR() ? N.MON[i] : MO[i];
const wdN = i => AR() ? N.WD[i] : WD[i];
const dOf = x => new Date(typeof x === 'number' ? x : N.parse(x));
const fDate = (x, y) => { const d = dOf(x); return d.getDate() + ' ' + mon(d.getMonth()) + (y ? ' ' + d.getFullYear() : ''); };
const fDay = x => { const d = dOf(x); return wdN(d.getDay()) + ' ' + d.getDate() + ' ' + mon(d.getMonth()); };
const todayW = () => L('Today', 'النهارده'), tmrwW = () => L('Tomorrow', 'بكرة');
const rel = dk => dk === N.today() ? todayW() : dk === N.addD(N.today(), 1) ? tmrwW() : fDay(dk);
const fMin = m => { m = ((m % 1440) + 1440) % 1440; let hh = Math.floor(m / 60); const mm = m % 60, am = hh < 12; hh = hh % 12 || 12; return hh + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' ' + (AR() ? (am ? 'ص' : 'م') : (am ? 'am' : 'pm')); };
const fTs = ts => { const d = new Date(ts); return fMin(d.getHours() * 60 + d.getMinutes()); };
const relTs = ts => { const k = N.dk(ts), t = N.dk(); return k === t ? todayW() : k === N.addD(t, 1) ? tmrwW() : fDay(k); };
const comma = () => L(', ', '، ');
const fWhen = ts => relTs(ts) + comma() + fTs(ts);
const egp = n => AR() ? N.fmt(Math.round(+n || 0)) + ' ج.م' : 'EGP ' + Math.round(+n || 0).toLocaleString('en-US');
const neg = n => '‎−' + egp(n);
/* plurals: English one/many, Arabic like the staff system (1 noun, 2 dual, 3–10 plural, 11+ singular) */
const PL = {
  day: ['day', 'days', 'يوم', 'يومين', 'أيام'], visit: ['visit', 'visits', 'زيارة', 'زيارتين', 'زيارات'], hour: ['hour', 'hours', 'ساعة', 'ساعتين', 'ساعات'],
  month: ['month', 'months', 'شهر', 'شهرين', 'شهور'], year: ['year', 'years', 'سنة', 'سنتين', 'سنين'], class: ['class', 'classes', 'كلاس', 'كلاسين', 'كلاسات'],
  session: ['session', 'sessions', 'حصة', 'حصتين', 'حصص'], set: ['set', 'sets', 'مجموعة', 'مجموعتين', 'مجموعات'], spot: ['spot', 'spots', 'مكان', 'مكانين', 'أماكن'],
  person: ['person', 'people', 'شخص', 'شخصين', 'أشخاص'], payment: ['payment', 'payments', 'دفعة', 'دفعتين', 'دفعات'], order: ['order', 'orders', 'طلب', 'طلبين', 'طلبات'],
  guest: ['guest pass', 'guest passes', 'دعوة ضيف', 'دعوتين ضيوف', 'دعوات ضيوف'], min: ['min', 'min', 'دقيقة', 'دقيقتين', 'دقايق'],
};
const pl = (n, k) => { const f = PL[k]; if (!AR()) return n + ' ' + (n === 1 ? f[0] : f[1]); return n === 1 ? f[2] : n === 2 ? f[3] : n >= 3 && n <= 10 ? n + ' ' + f[4] : n + ' ' + f[2]; };
/* the word that follows a big number on its own: "8 / people", "8 / أشخاص" */
const unitW = (n, k) => { const f = PL[k]; return AR() ? (n >= 3 && n <= 10 ? f[4] : f[2]) : (n === 1 ? f[0] : f[1]); };
const dur = d => d >= 365 && d % 365 === 0 ? pl(d / 365, 'year') : d >= 30 && d % 30 === 0 ? pl(d / 30, 'month') : pl(d, 'day');
const ago = ts => { const s = (N.now() - ts) / 1000; if (s < 60) return L('Just now', 'دلوقتي'); if (s < 3600) return L(Math.floor(s / 60) + ' min ago', 'من ' + pl(Math.floor(s / 60), 'min')); if (s < 86400) return L(pl(Math.floor(s / 3600), 'hour') + ' ago', 'من ' + pl(Math.floor(s / 3600), 'hour')); const d = Math.floor(s / 86400); return d === 1 ? L('Yesterday', 'امبارح') : d < 7 ? L(d + ' days ago', 'من ' + pl(d, 'day')) : fDate(ts); };
const first = n => String(n || '').trim().split(/\s+/)[0];
const digits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

/* data the system writes in Arabic: shown as is in Arabic, translated in English */
const EX = { 'بنش برس': 'Bench press', 'إنكلاين دمبل': 'Incline dumbbell press', 'كابل فلاي': 'Cable fly', 'ديبس': 'Dips', 'تراي بوش داون': 'Triceps pushdown', 'ديدليفت': 'Deadlift', 'لات بول داون': 'Lat pulldown', 'سيتد رو': 'Seated row', 'باي باربل': 'Barbell curl', 'سكوات': 'Squat', 'ليج برس': 'Leg press', 'ليج كيرل': 'Leg curl', 'سمانة': 'Calf raise', 'أوفرهيد برس': 'Overhead press', 'لاترال ريز': 'Lateral raise', 'فيس بول': 'Face pull', 'بلانك': 'Plank', 'جوبلت سكوات': 'Goblet squat', 'بوش أب': 'Push-up', 'رو بالدمبل': 'Dumbbell row', 'تريدميل مايل': 'Incline treadmill', 'روينج': 'Rowing', 'بايك': 'Bike', 'دد باج': 'Dead bug', 'رومانيان ديدليفت': 'Romanian deadlift', 'لانجز': 'Lunges', 'فارمر ووك': "Farmer's walk" };
const DAYN = { 'صدر وتراي': 'Chest & triceps', 'ضهر وباي': 'Back & biceps', 'رجل': 'Legs', 'كتف وبطن': 'Shoulders & core', 'جسم كامل A': 'Full body A', 'كارديو وبطن': 'Cardio & core', 'جسم كامل B': 'Full body B' };
const PROGN = { 'تضخيم 4 أيام': 'Muscle gain · 4 days', 'نزول وزن 3 أيام': 'Fat loss · 3 days' };
const GOALS = [['تخسيس', 'Lose fat'], ['تضخيم', 'Build muscle'], ['لياقة', 'Get fit'], ['قوة', 'Get stronger'], ['علاج طبيعي', 'Recover']];
const exN = s => AR() ? s : (EX[s] || s);
const dayN = s => AR() ? s : (DAYN[s] || String(s).replace(/^يوم\s*(\d+)$/, 'Day $1'));
const progN = s => AR() ? s : (PROGN[s] || s);
const repsN = s => AR() ? String(s) : String(s).replace('لحد الفشل', 'To failure').replace(/(\d+)\s*ث$/, '$1 s').replace(/(\d+)\s*د$/, '$1 min').replace(/(\d+)\s*م$/, '$1 m');
const noLoad = s => /[دثم]$/.test(String(s).trim());
const goalT = x => AR() ? x[0] : x[1];
const goalN = g => g ? goalT(GOALS.find(x => x[0] === g) || [g, g]) : L('Not set', 'مش محدد');
const planN = p => p ? (AR() ? (p.ar || p.en) : (p.en || p.ar)) : L('No plan', 'مفيش اشتراك');
const clsN = c => c ? (AR() ? (c.ar || c.en) : (c.en || c.ar)) : '';
const flN = F => AR() ? F.ar : F.en;
const kg = () => L('kg', 'كيلو');
const EXTRA = { vip: ['Locker and towel', 'لوكر وفوطة'] };
const perks = p => {
  const a = [], inD = () => L(' in ', ' في ') + pl(p.days, 'day');
  if (p.k === 'sess') a.push(pl(p.n, 'visit') + inD());
  else if (p.k === 'pass') a.push(L('One visit', 'زيارة واحدة'));
  else if (p.k === 'cls') a.push(pl(p.n, 'class') + inD());
  else if (p.k === 'pt') a.push(pl(p.n, 'session') + inD());
  else a.push(dur(p.days));
  if (p.win) a.push(L(fMin(p.win[0]) + ' to ' + fMin(p.win[1]), 'من ' + fMin(p.win[0]) + ' لـ ' + fMin(p.win[1])));
  if (p.k === 'time' || p.k === 'sess') a.push(p.cls ? L('Classes included', 'شامل الكلاسات') : L('Gym floor only', 'الصالة بس'));
  if (p.guests) a.push(pl(p.guests, 'guest'));
  if (EXTRA[p.id]) a.push(L(...EXTRA[p.id]));
  if (p.tag === 'student') a.push(L('Student ID needed', 'محتاج كارنيه الجامعة'));
  return a;
};
const SP = { 'قوة وتضخيم': 'Strength & muscle', 'بوكسينج': 'Boxing', 'كروس فيت': 'CrossFit', 'كارديو وهيت': 'Cardio & HIIT', 'فانكشنال': 'Functional', 'بيلاتس وتنشيف': 'Pilates & toning', 'فانكشنال سيدات': 'Functional', 'كارديو دانس': 'Dance cardio' };
const spN = s => s ? (AR() ? s : (SP[s] || s)) : L('Coach', 'كوتش');
const coachN = id => { const u = R.user(id); return u ? u.name : L('your coach', 'الكوتش بتاعك'); };
const floorN = m => flN(R.floor(R.floorOf(m), m.b));
const lineN = l => {
  if (['sub', 'day', 'pt', 'cls'].includes(l.k)) { const p = R.plan(l.ref); return planN(p) + (l.coach ? ' · ' + coachN(l.coach) : ''); }
  if (l.k === 'fee') return /تحويل/.test(l.d) ? L('Transfer fee', 'رسوم التحويل') : L('Registration fee', 'رسوم الاشتراك');
  if (l.k === 'credit') return L('Unused value of current plan', 'الباقي من اشتراكك الحالي');
  if (l.k === 'prod') { const p = R.prod(l.ref); return p ? (AR() ? p.n : p.en) : l.d; }
  if (l.k === 'locker') { const x = /(\d+)/.exec(l.d); return L('Locker', 'لوكر') + (x ? ' ' + x[1] : ''); }
  if (l.k === 'due') return L('Balance', 'متأخرات');
  return AR() ? l.d : (l.en || l.d);
};
const MT = { insta: ['InstaPay', 'zap', 'إنستاباي'], vf: ['Vodafone Cash', 'phone', 'فودافون كاش'], desk: ['At reception', 'building', 'في الاستقبال'], card: ['Card', 'card', 'كارت'], cash: ['Cash', 'wallet', 'كاش'], bank: ['Bank transfer', 'building', 'تحويل بنكي'] };
const mtN = k => { const x = MT[k]; return x ? (AR() ? x[2] : x[0]) : k; };
const REQ_EN = { freeze: 'Freeze', renew: 'Renewal', pt: 'Personal training', info: 'Question', cancel: 'Cancel membership', pay: 'Payment', guest: 'Guest pass', transfer: 'Plan transfer', issue: 'Problem report', feedback: 'Feedback', program: 'Training program', profile: 'Profile change', delete: 'Delete account' };
const reqN = k => AR() ? (R.REQ[k] || 'طلب') : (REQ_EN[k] || 'Request');
const stN = st => AR() ? st.ar : st.en;

/* ================= small UI kit ================= */
const av = (p, cls = '') => {
  if (!p) return h`<span class="av ${cls}">?</span>`;
  const pic = p.photo && (p.g !== 'f' || String(p.photo).startsWith('data:'));
  return pic ? h`<span class="av ${cls}"><img src="${String(p.photo).startsWith('data:') ? p.photo : 'assets/img/' + p.photo}" alt=""></span>` : h`<span class="av ${cls}">${N.ini(p.name)}</span>`;
};
/* points forward: right in English, left in Arabic (the CSS flips it) */
const chev = raw('<svg class="ic s chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>');
const row = (o) => h`<button class="li ${o.cls || ''}" ${o.act ? raw('data-act="' + N.esc(o.act) + '"') : ''} ${o.arg != null ? raw('data-arg="' + N.esc(o.arg) + '"') : ''}>${o.i ? h`<span class="li-i">${ic(o.i, 's')}</span>` : ''}<span class="grow"><span class="t1" style="display:block">${o.t}</span>${o.s ? h`<span class="t2" style="display:block">${o.s}</span>` : ''}</span>${o.v != null ? h`<span class="v">${o.v}</span>` : ''}${o.noChev ? '' : chev}</button>`;
const empty = (i, t, s, btn) => h`<div class="empty">${ic(i)}<b>${t}</b>${s ? h`<span class="small">${s}</span>` : ''}${btn || ''}</div>`;
const stChip = st => h`<span class="st ${st.tone || ''}">${stN(st)}</span>`;

let toastT;
const toast = (t, tone = 'ok') => {
  let el = N.$('.toast');
  if (!el) { el = document.createElement('div'); el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = 'toast ' + tone; N.set(el, h`${ic(tone === 'ok' ? 'check' : 'alert', 's')}<span>${t}</span>`);
  requestAnimationFrame(() => el.classList.add('on'));
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3000);
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };

/* layers (pages and sheets) live in browser history, so the phone's back button closes them */
const layers = []; let after = null;
const pushLayer = close => { layers.push(close); history.pushState({ x2: layers.length }, ''); };
addEventListener('popstate', e => {
  const want = (e.state && e.state.x2) || 0;
  while (layers.length > want) layers.pop()();
  if (after) { const f = after; after = null; setTimeout(f, 0); }
});
const back = fn => { if (layers.length) { if (fn) after = fn; history.back(); } else if (fn) fn(); };
const backAll = fn => { if (layers.length) { if (fn) after = fn; history.go(-layers.length); } else if (fn) fn(); };

const sheet = (title, opt = {}) => {
  const el = N.el(String(h`<div class="sh-wrap"><div class="sh-bg"></div><div class="sh" role="dialog" aria-modal="true" aria-label="${title}"><div class="sh-grab"></div><div class="sh-h"><b>${title}</b><button class="ib" data-x aria-label="${L('Close', 'قفل')}">${ic('x')}</button></div><div class="sh-b"></div></div></div>`));
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  const sh = { el, b: el.querySelector('.sh-b'), open: true, set: x => N.set(sh.b, x), close: fn => back(fn) };
  pushLayer(() => { sh.open = false; clearInterval(sh.t); el.classList.remove('on'); setTimeout(() => el.remove(), 330); if (opt.onClose) opt.onClose(); });
  el.querySelector('.sh-bg').onclick = () => sh.close();
  el.querySelector('[data-x]').onclick = () => sh.close();
  return sh;
};
const ask = (title, text, ok, danger) => new Promise(res => {
  let v = false; const sh = sheet(title, { onClose: () => res(v) });
  sh.set(h`<p class="soft">${text}</p><div class="btns"><button class="btn line" data-n>${L('Not now', 'مش دلوقتي')}</button><button class="btn ${danger ? 'danger' : 'red'}" data-y>${ok || L('Confirm', 'تأكيد')}</button></div>`);
  sh.b.onclick = e => { if (e.target.closest('[data-y]')) { v = true; sh.close(); } else if (e.target.closest('[data-n]')) sh.close(); };
});
const pages = [];
const openPage = (title, fn) => {
  const el = N.el(String(h`<section class="page" role="dialog" aria-label="${title}"><header class="page-h"><button class="ib" data-back aria-label="${L('Back', 'رجوع')}">${ic('arrow')}</button><b>${title}</b></header><div class="page-b"></div></section>`));
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  const pg = { el, b: el.querySelector('.page-b'), title, draw: () => fn(pg.b, pg) };
  pages.push(pg);
  pushLayer(() => { pages.splice(pages.indexOf(pg), 1); if (pg.bye) pg.bye(); el.remove(); if (!pages.length) document.body.style.overflow = ''; refresh(); });
  el.querySelector('[data-back]').onclick = () => back();
  pg.draw(); pg.b.classList.add('enter');
  return pg;
};

/* images picked on the phone get shrunk before they are stored */
const shrink = (file, max = 900, q = .72) => new Promise((res, rej) => {
  const url = URL.createObjectURL(file); const img = new Image();
  img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q)); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
  img.src = url;
});
const pickImage = (max, q) => new Promise(res => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return res(null); try { res(await shrink(f, max, q)); } catch (e) { toast(L('That image could not be read', 'الصورة دي مش راضية تتفتح'), 'bad'); res(null); } };
  i.click();
});

/* ================= state & data ================= */
let me = null, tab = 'home', trainSeg = 'workout', cDay = 0, qrT = null;
const save = () => { try { localStorage.setItem(SK, JSON.stringify({ m: me.id, t: Date.now() })); } catch (e) { } };
const rules = () => S().settings.rules;
const myReqs = () => S().reqs.filter(r => r.m === me.id);
const pendingOrders = () => myReqs().filter(r => r.k === 'pay' && r.st === 'new');
const orderTitle = o => o ? o.lines.map(lineN).join(' + ') : L('Order', 'طلب');
const myProg = () => S().progs.filter(x => x.m === me.id).pop();
const classPack = dk => R.subsOf(me).find(x => x.k === 'cls' && x.st === 'ok' && x.s <= dk && dk <= x.e && x.u < x.n);
const req = (k, d, o) => {
  N.tx(s => { s.reqs.push(Object.assign({ id: N.uid('rq'), m: me.id, k, d, at: N.now(), st: 'new', src: 'app' }, o ? { o } : {})); N.audit.add(s, 'request.new', 'member', me.id, me.name + ' · ' + (R.REQ[k] || k) + ' · ' + d); });
};
const WHY = { cx: ['Cancelled', 'اتلغى'], done: ['Finished', 'خلص'], ladies: ['Ladies only', 'للسيدات بس'], men: ['Men only', 'للرجالة بس'], paused: ['Booking paused', 'الحجز موقوف'], plan: ['Needs a plan', 'محتاج اشتراك'], notin: ['Not in your plan', 'مش في باقتك'] };
const whyT = k => L(...WHY[k]);
const whyNot = inst => {
  if (inst.cx) return 'cx';
  if (inst.end < N.now()) return 'done';
  if (inst.sl.g !== 'any' && inst.sl.g !== me.g) return inst.sl.g === 'f' ? 'ladies' : 'men';
  if (me.strikes && me.strikes.until && me.strikes.until >= N.today()) return 'paused';
  if (classPack(inst.d)) return null;
  const st = R.status(me, inst.d);
  if (!st.sub || !['active', 'expiring'].includes(st.k)) return 'plan';
  if (!(R.plan(st.sub.p) || {}).cls) return 'notin';
  return null;
};

/* ================= welcome, sign in, join ================= */
const welcome = () => {
  clearInterval(qrT); stopRest();
  const progs = new Set(S().progs.map(x => x.m));
  const recent = new Set(S().ins.filter(x => !x.v && x.t > N.now() - 4 * N.DAY).map(x => x.m));
  const ok = m => m && !m.arch && recent.has(m.id) && ['active', 'expiring'].includes(R.status(m).k);
  const demo = LIVE ? [] : [S().members.find(m => m.g === 'm' && m.photo && ok(m) && progs.has(m.id) && R.ptPacks(m).length), S().members.find(m => m.g === 'm' && ok(m) && progs.has(m.id)), S().members.find(m => m.g === 'f' && ok(m) && progs.has(m.id))].filter(Boolean).filter((m, i, a) => a.indexOf(m) === i);
  N.set(root, h`<div class="wel"><img class="wel-bg" src="${IMG}welcome.webp" alt=""><div class="wel-top">${langSw()}</div>
    <div class="wel-in"><img class="wel-mk" src="${IMG}mark.webp" alt="X2"><div class="wel-gym" dir="ltr">GYM</div><div class="wel-tag" dir="ltr"><i></i>Stronger everyday<i></i></div></div>
    <div class="wel-cta"><button class="btn red xl block" data-w="signin">${L('Sign in', 'تسجيل الدخول')}</button><button class="btn line xl block" data-w="join">${L('Join X2', 'اشترك في X2')}</button>
      ${demo.length ? h`<div class="demo"><div class="row"><span class="badge">${L('Demo', 'ديمو')}</span><span class="tiny mute">${L('Try it as a member', 'جرّبه كعضو')}</span></div><div class="chips">${demo.map(m => h`<button class="chip" data-demo="${m.id}">${av(m, 's')}<span><bdi>${first(m.name)}</bdi> · ${m.g === 'f' ? L('Ladies', 'سيدات') : L('Men', 'رجالة')}</span></button>`)}</div></div>` : ''}
      <div class="foot">${L('Built by', 'تنفيذ')} <b>ATHR</b></div></div></div>`);
  root.onclick = e => {
    const d = e.target.closest('[data-demo]'); if (d) { signIn(R.mem(d.dataset.demo)); return; }
    const w = e.target.closest('[data-w]'); if (!w) return;
    if (w.dataset.w === 'signin') (LIVE ? signInLive : signInSheet)(); else joinPage();
  };
};
const signIn = m => { me = m; save(); tab = 'home'; root.onclick = null; backAll(() => shell()); };
const tries = () => { try { return JSON.parse(sessionStorage.getItem('x2.ptries') || '{"n":0,"u":0}'); } catch (e) { return { n: 0, u: 0 }; } };
const signInSheet = () => {
  const sh = sheet(L('Sign in', 'تسجيل الدخول'));
  sh.set(h`<form class="form" autocomplete="off" novalidate><div class="field"><label for="f-no">${L('Member number', 'رقم العضوية')}</label><input class="inp num" id="f-no" name="no" inputmode="numeric" placeholder="1042" autocomplete="off"></div>
    <div class="field"><label for="f-ph">${L('Mobile number', 'رقم الموبايل')}</label><input class="inp num" id="f-ph" name="ph" inputmode="tel" placeholder="01X XXXX XXXX" autocomplete="tel"></div>
    <div class="err" data-err></div><button class="btn red block xl">${L('Sign in', 'دخول')}</button><p class="tiny mute" style="text-align:center">${L('No member number yet? Ask reception, or join from the app.', 'لسه معندكش رقم عضوية؟ اسأل الاستقبال، أو اشترك من الأبلكيشن.')}</p></form>`);
  const f = sh.b.querySelector('form'), err = sh.b.querySelector('[data-err]');
  setTimeout(() => f.no.focus(), 350);
  f.onsubmit = e => {
    e.preventDefault();
    const t = tries(); if (Date.now() < t.u) { const sec = Math.ceil((t.u - Date.now()) / 1000); err.textContent = L('Too many tries. Wait ' + sec + ' seconds.', 'محاولات كتير. استنى ' + sec + ' ثانية.'); return; }
    const m = R.byNo(digits(f.no.value).trim());
    if (!m || m.ph !== N.normPhone(digits(f.ph.value)) || m.arch) {
      t.n++; if (t.n >= 5) t.u = Date.now() + 60000 * Math.pow(2, Math.floor(t.n / 5) - 1);
      sessionStorage.setItem('x2.ptries', JSON.stringify(t));
      err.textContent = t.n >= 5 ? L('Too many tries. Locked for a minute.', 'محاولات كتير. الدخول اتقفل دقيقة.') : L("That doesn't match our records.", 'البيانات دي مش مطابقة لأي حساب عندنا.'); return;
    }
    sessionStorage.removeItem('x2.ptries'); signIn(m);
  };
};
/* live: mobile + password; the first time, the one-time code from reception */
const pwField = (id, label, auto) => h`<div class="field"><label for="${id}">${label}</label><input class="inp" id="${id}" name="pw" type="password" autocomplete="${auto}" dir="ltr"></div>`;
/* a coach signs in on the same screen and gets the coach pages */
const toCoach = () => location.replace('coach.html?app=1');
const signInLive = () => {
  const sh = sheet(L('Sign in', 'تسجيل الدخول'));
  sh.set(h`<form class="form" novalidate><div class="field"><label for="f-ph">${L('Mobile number', 'رقم الموبايل')}</label><input class="inp num" id="f-ph" name="ph" inputmode="tel" placeholder="01X XXXX XXXX" autocomplete="tel"></div>
    ${pwField('f-pw', L('Password', 'الباسورد'), 'current-password')}
    <div class="err" data-err></div><button class="btn red block xl">${L('Sign in', 'دخول')}</button>
    <button type="button" class="btn line block" data-act-code>${L('First time? Use the code from reception', 'أول مرة؟ ادخل بالكود اللي من الاستقبال')}</button>
    <p class="tiny mute" style="text-align:center">${L('Reception gives every member and coach a 6-digit code to set up the app.', 'الاستقبال بيدّي كل عضو وكل كابتن كود من 6 أرقام عشان يفعّل الأبلكيشن.')}</p></form>`);
  const f = sh.b.querySelector('form'), err = sh.b.querySelector('[data-err]'), btn = f.querySelector('.btn.red');
  sh.b.querySelector('[data-act-code]').onclick = () => sh.close(() => activateLive());
  setTimeout(() => f.ph.focus(), 350);
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const ph = N.normPhone(digits(f.ph.value)), pw = f.pw.value;
    if (!N.okPhone(ph) || !pw) { err.textContent = L('Write your mobile and password.', 'اكتب رقمك والباسورد.'); return; }
    btn.disabled = true;
    try { const who = await N.cloud.appSignIn(ph, pw); if (who.kind === 'coach') return toCoach(); const m = R.mem(who.mid); if (!m) throw new Error('no member'); signIn(m); }
    catch (x) { err.textContent = cloudErr(x); btn.disabled = false; }
  };
};
const activateLive = () => {
  const sh = sheet(L('Set up the app', 'فعّل الأبلكيشن'));
  sh.set(h`<p class="soft small">${L('Use the mobile you registered with and the 6-digit code from reception, then choose a password for next time.', 'اكتب الرقم اللي متسجل بيه في الجيم والكود اللي خدته من الاستقبال، واختار باسورد تدخل بيه بعد كده.')}</p>
    <form class="form" novalidate style="margin-top:14px"><div class="field"><label for="a-ph">${L('Mobile number', 'رقم الموبايل')}</label><input class="inp num" id="a-ph" name="ph" inputmode="tel" placeholder="01X XXXX XXXX" autocomplete="tel"></div>
    <div class="field"><label for="a-c">${L('Code from reception', 'الكود من الاستقبال')}</label><input class="inp num" id="a-c" name="c" inputmode="numeric" maxlength="7" autocomplete="one-time-code" placeholder="000000" style="letter-spacing:.3em"></div>
    ${pwField('a-pw', L('New password', 'باسورد جديد'), 'new-password')}
    <div class="err" data-err></div><button class="btn red block xl">${L('Set up', 'فعّل')}</button></form>`);
  const f = sh.b.querySelector('form'), err = sh.b.querySelector('[data-err]'), btn = f.querySelector('.btn.red');
  setTimeout(() => f.ph.focus(), 350);
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const ph = N.normPhone(digits(f.ph.value)), code = digits(f.c.value).replace(/\D/g, ''), pw = f.pw.value;
    if (!N.okPhone(ph)) { err.textContent = L('Use an Egyptian mobile number, 11 digits.', 'اكتب رقم موبايل مصري، 11 رقم.'); return; }
    if (code.length !== 6) { err.textContent = L('The code is 6 digits.', 'الكود 6 أرقام.'); return; }
    if (pw.length < 6) { err.textContent = L('Choose a password of at least 6 characters.', 'اختار باسورد 6 حروف أو أرقام على الأقل.'); return; }
    btn.disabled = true;
    try { const who = await N.cloud.appActivate(ph, code, pw); if (who.kind === 'coach') return toCoach(); const m = R.mem(who.mid); if (!m) throw new Error('no member'); signIn(m); toast(L('Your app is ready', 'الأبلكيشن جاهز')); }
    catch (x) { err.textContent = cloudErr(x); btn.disabled = false; }
  };
};
const joinPage = () => {
  const d = { step: 1, name: '', ph: '', g: 'm', goal: 'لياقة', plan: 'm1' };
  const redraw = () => { pg.draw(); pg.el.scrollTop = 0; };
  const pg = openPage(L('Join X2', 'اشترك في X2'), (b) => {
    const plans = S().plans.filter(p => p.on && ['time', 'sess'].includes(p.k));
    if (d.step === 1) {
      N.set(b, h`<div class="dots"><i class="on"></i><i></i><i></i></div><h1 class="h1" style="margin:16px 0 6px">${L('About you', 'عرّفنا بيك')}</h1><p class="soft small">${L('Two floors, one standard. Pick yours.', 'دورين بنفس المستوى. اختار دورك.')}</p>
        <form class="form" style="margin-top:20px" novalidate autocomplete="off">
          <div class="field"><label for="j-n">${L('Full name', 'الاسم بالكامل')}</label><input class="inp" id="j-n" name="name" value="${d.name}" autocomplete="name" dir="auto"></div>
          <div class="field"><label for="j-p">${L('Mobile number', 'رقم الموبايل')}</label><input class="inp num" id="j-p" name="ph" value="${d.ph}" inputmode="tel" placeholder="01X XXXX XXXX" autocomplete="tel"></div>
          ${LIVE ? pwField('j-pw', L('Choose a password', 'اختار باسورد'), 'new-password') : ''}
          <div class="field"><label>${L('Your floor', 'دورك')}</label><div class="pick">${[['m', L("Men's floor", 'دور الرجالة')], ['f', L("Ladies' floor", 'دور السيدات')]].map(x => h`<button type="button" class="${d.g === x[0] ? 'on' : ''}" data-g="${x[0]}">${x[1]}</button>`)}</div></div>
          <div class="field"><label>${L('Your goal', 'هدفك')}</label><div class="pick">${GOALS.slice(0, 4).map(x => h`<button type="button" class="${d.goal === x[0] ? 'on' : ''}" data-goal="${x[0]}">${goalT(x)}</button>`)}</div></div>
          <div class="err" data-err></div><button class="btn red block xl">${L('Continue', 'كمّل')}</button></form>`);
      const f = b.querySelector('form'), err = b.querySelector('[data-err]');
      b.onclick = e => { const g = e.target.closest('[data-g]'); if (g) { d.g = g.dataset.g; b.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === g)); } const o = e.target.closest('[data-goal]'); if (o) { d.goal = o.dataset.goal; b.querySelectorAll('[data-goal]').forEach(x => x.classList.toggle('on', x === o)); } };
      f.onsubmit = e => {
        e.preventDefault(); d.name = f.name.value.trim().replace(/\s+/g, ' '); d.ph = N.normPhone(digits(f.ph.value));
        if (d.name.length < 3 || !/\s/.test(d.name)) { err.textContent = L('Please write your first and last name.', 'اكتب اسمك الأول واسم العيلة.'); f.name.focus(); return; }
        if (!N.okPhone(d.ph)) { err.textContent = L('Use an Egyptian mobile number, 11 digits.', 'اكتب رقم موبايل مصري، 11 رقم.'); f.ph.focus(); return; }
        if (LIVE) { d.pw = f.pw.value; if (d.pw.length < 6) { err.textContent = L('Choose a password of at least 6 characters.', 'اختار باسورد 6 حروف أو أرقام على الأقل.'); f.pw.focus(); return; } }
        if (!LIVE && R.dupes(d.ph).length) { err.textContent = L('This number already has an account. Sign in instead.', 'الرقم ده عليه حساب بالفعل. سجّل دخول بيه.'); return; }
        d.step = 2; b.onclick = null; redraw();
      };
    } else {
      N.set(b, h`<div class="dots"><i class="on"></i><i class="on"></i><i></i></div><div class="row" style="margin:16px 0 6px"><h1 class="h1 grow">${L('Pick a plan', 'اختار باقتك')}</h1>${plans.some(p => p.demo) ? h`<span class="badge">${L('Demo prices', 'أسعار تجريبية')}</span>` : ''}</div><p class="soft small">${L('You pay in the next step. Your plan starts once the payment is confirmed.', 'هتدفع في الخطوة الجاية. اشتراكك يبدأ أول ما الدفع يتأكد.')}</p>
        <div style="margin-top:18px">${plans.map(p => planCard(p, d.plan === p.id))}</div>
        <button class="btn red block xl" data-next style="margin-top:18px">${L('Continue to payment', 'كمّل للدفع')}</button><button class="btn ghost block" data-prev style="margin-top:6px">${L('Back', 'رجوع')}</button>`);
      b.onclick = e => {
        const p = e.target.closest('[data-plan]'); if (p) { d.plan = p.dataset.plan; b.querySelectorAll('[data-plan]').forEach(x => x.classList.toggle('on', x === p)); return; }
        if (e.target.closest('[data-prev]')) { d.step = 1; redraw(); return; }
        const nx = e.target.closest('[data-next]');
        if (nx && LIVE) {
          if (nx.disabled) return; nx.disabled = true;
          const planId = d.plan;
          N.cloud.memberJoin({ name: d.name, ph: d.ph, g: d.g, goal: d.goal }, d.pw)
            .then(who => { const m = R.mem(who.mid); if (!m) throw new Error('no member'); me = m; save(); tab = 'home'; root.onclick = null; backAll(() => { shell(); checkoutPage({ kind: 'plan', plan: planId, welcome: true }); }); })
            .catch(x => { nx.disabled = false; toast(cloudErr(x), 'warn'); if (/phone exists/.test(x.message)) { d.step = 1; redraw(); } });
          return;
        }
        if (e.target.closest('[data-next]')) {
          const m = R.addMember({ name: d.name, ph: d.ph, g: d.g, dob: '', src: 'app', em: null, goal: d.goal, photo: null, tags: [], b: 'b1' });
          me = m; save(); tab = 'home'; root.onclick = null;
          const planId = d.plan;
          backAll(() => { shell(); checkoutPage({ kind: 'plan', plan: planId, welcome: true }); });
        }
      };
    }
  });
};
const planCard = (p, on) => h`<button class="plan ${on ? 'on' : ''}" data-plan="${p.id}">${p.pop ? h`<span class="tag red pop">${L('Most popular', 'الأكثر طلبًا')}</span>` : ''}<div class="plan-h"><b>${planN(p)}</b><span class="p num">${egp(p.price)}</span></div><div class="perks">${perks(p).map(x => h`<span>${x}</span>`)}</div></button>`;

/* ================= shell & tabs ================= */
const TABS = [['home', 'home', 'Home', 'الرئيسية'], ['classes', 'calendar', 'Classes', 'الكلاسات'], ['train', 'dumbbell', 'Train', 'التمرين'], ['me', 'user', 'Account', 'حسابي']];
const shell = () => {
  N.set(root, h`<div class="app"><main class="view" id="view"></main><nav class="tabs" aria-label="${L('Main', 'القايمة')}">${TABS.map(t => h`<button data-tab="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${ic(t[1])}<span>${L(t[2], t[3])}</span></button>`)}</nav></div>`);
  root.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) goTab(b.dataset.tab); };
  draw(true);
};
const goTab = t => { tab = t; N.$$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); if (t !== 'train') stopRest(); draw(true); scrollTo(0, 0); };
const draw = anim => {
  clearInterval(qrT); const v = N.$('#view'); if (!v || !me) return;
  me = R.mem(me.id) || me;
  v.onclick = null; v.oninput = null;
  homeAnim = !!anim; VIEWS[tab](v); homeAnim = false;
  if (anim) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
};
const refresh = () => { if (!me) return; me = R.mem(me.id) || me; if (pages.length) pages[pages.length - 1].draw(); else draw(); };

/* ================= HOME ================= */
const feed = () => {
  const out = [], st = R.status(me);
  myReqs().filter(r => r.st !== 'new' && r.at2 && !(r.k === 'pay' && r.st === 'done')).forEach(r => out.push({ t: r.at2, i: r.st === 'done' ? 'check' : 'x', ti: reqN(r.k) + (r.st === 'done' ? L(': done', ': اتنفذ') : L(': declined', ': اترفض')), s: r.k === 'pay' ? orderTitle(r.o) : (r.why || '') }));
  (R.ix().bksM.get(me.id) || []).forEach(b => {
    const sl = R.slot(b.sl); if (!sl || b.d < N.addD(N.today(), -7)) return; const c = R.cls(sl.c);
    if (b.prom) out.push({ t: b.prom, i: 'zap', ti: L("You're in from the waitlist", 'دخلت الكلاس من قايمة الانتظار'), s: clsN(c) + comma() + rel(b.d) + ' ' + fMin(sl.tm) });
    if (b.byGym) { const x = S().cxl.find(q => q.sl === b.sl && q.d === b.d); out.push({ t: x ? x.at : b.at, i: 'ban', ti: L('Class cancelled by the gym', 'الجيم لغى الكلاس'), s: clsN(c) + comma() + rel(b.d) + ' ' + fMin(sl.tm) }); }
  });
  R.invsOf(me).filter(i => i.st !== 'void' && i.at > N.now() - 30 * N.DAY).forEach(i => out.push({ t: i.at, i: 'receipt', ti: L('Payment received', 'الدفع وصل'), s: egp(R.paid(i)) + ' · ' + i.lines.map(lineN).join(' + ') }));
  const pt = (R.ix().pt.get(me.id) || []).find(x => x.st === 'plan' && x.at > N.now() && x.at < N.now() + 26 * N.HOUR);
  if (pt) out.push({ t: pt.at - 24 * N.HOUR, i: 'award', ti: L('Personal training ' + relTs(pt.at).toLowerCase(), 'برايفت ' + relTs(pt.at)), s: fTs(pt.at) + L(' with ', ' مع ') + coachN(pt.coach) });
  if (st.k === 'expiring' && !R.nextSub(me, st.sub)) out.push({ t: N.bdStart(), i: 'renew', ti: L('Your plan ends soon', 'اشتراكك قرّب يخلص'), s: planN(R.plan(st.sub.p)) + L(' ends ', ' بيخلص ') + fDate(st.sub.e) });
  const bal = R.balance(me); if (bal.due) out.push({ t: N.bdStart() + 1, i: 'wallet', ti: L(egp(bal.due) + ' due', 'عليك ' + egp(bal.due)), s: bal.next ? L('By ', 'قبل ') + fDate(bal.next) : '' });
  return out.filter(x => x.t <= N.now()).sort(N.by('t', -1)).slice(0, 30);
};
const seenKey = () => 'x2.seen.' + me.id;
const unread = () => { const s = +localStorage.getItem(seenKey()) || 0; return feed().filter(x => x.t > s).length; };

const alerts = () => {
  const st = R.status(me), sub = st.sub, out = [], p = sub && R.plan(sub.p);
  const pend = pendingOrders(), nx = sub && R.nextSub(me, sub);
  if (pend.length) out.push({ i: 'clock', tone: 'warn', t: L('Payment under review', 'الدفع بيتراجع'), s: pend.length > 1 ? L(pend.length + ' orders waiting', pl(pend.length, 'order') + ' مستنية') : orderTitle(pend[0].o), act: 'payments', a: L('View', 'عرض') });
  const bal = R.balance(me); if (bal.due) out.push({ i: 'wallet', t: L(egp(bal.due) + ' due', 'عليك ' + egp(bal.due)), s: bal.next ? L('By ', 'قبل ') + fDate(bal.next) : L('Pay any time', 'ادفع في أي وقت'), act: 'paydue', a: L('Pay', 'ادفع') });
  /* renewing lives on the entry card itself, so no renew alert here */
  if (nx) out.push({ i: 'calendar', tone: 'ok', t: L('Next plan starts ', 'اشتراكك الجاي بيبدأ ') + fDate(nx.s), s: planN(R.plan(nx.p)) });
  if (st.k === 'future') out.push({ i: 'calendar', tone: 'ok', t: L('Your plan starts ', 'اشتراكك بيبدأ ') + fDate(sub.s), s: planN(p) });
  if (me.strikes && me.strikes.until && me.strikes.until >= N.today()) out.push({ i: 'ban', t: L('Class booking paused', 'حجز الكلاسات موقوف'), s: L('Until ' + fDate(me.strikes.until) + ' after missed classes', 'لحد ' + fDate(me.strikes.until) + ' بسبب كلاسات فاتتك') });
  return out;
};
const alertRow = a => h`<button class="alert ${a.tone || ''}" ${a.act ? raw('data-act="' + a.act + '"') : ''}>${ic(a.i)}<span class="grow"><b>${a.t}</b>${a.s ? h`<span>${a.s}</span>` : ''}</span>${a.a ? h`<span class="btn sm line" style="pointer-events:none">${a.a}</span>` : ''}</button>`;

const nextBk = () => (R.ix().bksM.get(me.id) || []).filter(x => ['in', 'wait'].includes(x.st)).map(x => { const sl = R.slot(x.sl); return { x, sl, at: N.parse(x.d) + sl.tm * N.MIN }; }).filter(o => o.at + o.sl.dur * N.MIN > N.now()).sort(N.by('at'))[0];
const nextPt = () => (R.ix().pt.get(me.id) || []).filter(x => x.st === 'plan' && x.at > N.now() - N.HOUR).sort(N.by('at'))[0];

/* "How busy is it?" — now, and the usual crowd later today; both on the floor's capacity, so the colors agree */
const LV = [['Quiet', 'هادي', 'ok'], ['Steady', 'متوسط', 'warn'], ['Busy', 'زحمة', 'bad']];
const lvOf = r => r < .35 ? 0 : r < .7 ? 1 : 2;
const liveCard = () => {
  const b = me.b, br = R.branch(b), fl = R.floorOf(me), F = R.floor(fl, b), inside = R.inside(b, N.now(), fl).length, cap = F.cap || 1;
  const open = R.isOpen(b), now = lvOf(inside / cap), auto = rules().autoOut * N.MIN;
  /* today's opening window in minutes; after midnight we are still in yesterday's window */
  const d = new Date(), wd = d.getDay(), hp = br.hours[(wd + 6) % 7];
  let mn = d.getHours() * 60 + d.getMinutes(), win = br.hours[wd];
  if (hp && hp[1] > 1440 && mn < hp[1] - 1440) { mn += 1440; win = hp; }
  /* the usual crowd at half past each hour: the same weekday over the last 4 weeks */
  const past = [1, 2, 3, 4].map(k => { const s0 = N.bdStart() - k * 7 * N.DAY; return { mid: new Date(s0).setHours(0, 0, 0, 0), list: S().ins.filter(x => !x.v && x.b === b && R.recFl(x) === fl && x.t >= s0 && x.t < s0 + N.DAY) }; });
  const usual = hh => Math.round(past.reduce((a, p) => { const ts = p.mid + hh * N.HOUR + 30 * N.MIN; return a + p.list.filter(x => x.t <= ts && ts < (x.o || x.t + auto)).length; }, 0) / past.length);
  const openHrs = win ? [...Array(Math.ceil((win[1] - win[0]) / 60)).keys()].map(i => Math.floor(win[0] / 60) + i) : [];
  const ahead = openHrs.filter(hh => hh * 60 > (open ? mn : Math.max(mn, win[0] - 60)));
  const next = ahead.slice(0, 4).map(hh => ({ hh, n: usual(hh) }));
  const pool = ahead.filter(hh => (hh + 1) * 60 < win[1]).map(hh => ({ hh, n: usual(hh) })); /* not the last hour before closing */
  const best = pool.length ? pool.reduce((a, c) => c.n < a.n ? c : a) : null, nowBest = best && open && inside <= best.n;
  const ppl = n => n ? '~' + pl(n, 'person') : L('almost empty', 'تقريبًا فاضي');
  const good = h`<b class="w">${L('Good time to come:', 'وقت حلو تيجي فيه:')}</b> `;
  const tip = !best ? '' : nowBest ? (Math.max(...pool.map(x => x.n)) - inside <= 2 ? h`${good}${L('it usually stays this quiet today.', 'عادةً بيفضل هادي كده باقي اليوم.')}` : h`${good}${L('it usually gets busier later.', 'عادةً بيزحم أكتر بعد شوية.')}`)
    : h`${open ? L('Quietest later today', 'أهدى وقت باقي اليوم') : L('Quietest after opening', 'أهدى وقت بعد ما يفتح')}: ${L('around', 'حوالي')} <b class="w">${fMin(best.hh * 60)}</b> (${ppl(best.n)})`;
  const opensAt = !open && win && mn < win[0] ? fMin(win[0]) : null;
  const w = L(LV[now][0], LV[now][1]), tone = LV[now][2];
  const who = inside === 0 ? L('Nobody training right now', 'مفيش حد بيتمرن دلوقتي') : inside === 1 ? L('1 person training now', 'شخص واحد بيتمرن دلوقتي') : L(pl(inside, 'person') + ' training now', pl(inside, 'person') + ' بيتمرنوا دلوقتي');
  return h`<section class="card live"><div class="row"><div class="lbl grow">${flN(F)} · ${L('right now', 'دلوقتي')}</div>${open ? h`<span class="st ok">${L('Open', 'مفتوح')}</span>` : ''}</div>
    ${open ? h`<div class="lv"><i class="d ${tone}"></i>${w}</div>
      <div class="small soft">${who}${win && win[1] - mn <= 60 ? L(' · closes at ', ' · بيقفل ') + fMin(win[1]) : ''}</div>
      <div class="gauge" role="img" aria-label="${w}: ${L(inside + ' of ' + cap + ' people', inside + ' من ' + cap)}"><i class="${now === 0 ? 'ok' : ''}"></i><i class="${now === 1 ? 'warn' : ''}"></i><i class="${now === 2 ? 'bad' : ''}"></i><b style="inset-inline-start:${Math.min(97, Math.max(3, inside / cap * 100)).toFixed(1)}%"></b></div>
      <div class="gauge-x">${LV.map((x, i) => h`<span class="${i === now ? 'on' : ''}">${L(x[0], x[1])}</span>`)}</div>`
    : h`<div class="lv"><i class="d"></i>${L('Closed', 'مقفول')}</div><div class="small soft">${opensAt ? L('Opens today at ', 'بيفتح النهارده ') + opensAt : L('See the hours in Account', 'المواعيد موجودة في حسابي')}</div>`}
    ${next.length ? h`<div class="later"><div class="lbl">${open ? L('Usually later today', 'عادةً باقي اليوم') : L('Usually after opening', 'عادةً بعد ما يفتح')}</div>
      <div class="hrs" style="grid-template-columns:repeat(${next.length},1fr)">${next.map(x => h`<div class="${best && !nowBest && x.hh === best.hh ? 'best' : ''}"><span>${fMin(x.hh * 60)}</span><b><i class="d ${LV[lvOf(x.n / cap)][2]}"></i>${x.n}</b><small>${unitW(x.n, 'person')}</small></div>`)}</div>
      ${tip ? h`<div class="small soft" style="margin-top:12px">${tip}</div>` : ''}</div>` : ''}</section>`;
};

/* plan progress on the entry card: the bar is split into one cell per session, and each visit lights the next one.
   Plans by time get one cell per day (one per month on plans longer than 45 days). */
const planBar = (st, anim) => {
  const sub = st.sub;
  if (!sub || !st.left || !['active', 'expiring', 'used', 'future'].includes(st.k)) return '';
  const fut = st.k === 'future', D = N.diffD(sub.s, sub.e) + 1;
  let n, done, cap;
  if (sub.n != null) {
    n = Math.max(1, sub.n); done = fut ? 0 : Math.min(n, sub.u || 0);
    cap = [L('Sessions done', 'الحصص اللي خلصت'), done + '/' + n];
  } else {
    const gone = fut ? 0 : Math.max(0, Math.min(D, D - st.left.days));
    if (D <= 45) { n = D; done = gone; } else { n = Math.max(2, Math.round(D / 30)); done = gone / D * n; }
    cap = [L('Days gone', 'الأيام اللي عدّت'), gone + '/' + D];
  }
  /* cells lit since the member last saw the card pop in, one after the other */
  const k = 'x2.seg.' + me.id + '.' + sub.id, whole = Math.floor(done + 1e-9);
  let seen = whole; try { const x = localStorage.getItem(k); if (x != null) seen = Math.min(+x || 0, whole); localStorage.setItem(k, whole); } catch (e) { }
  const step = Math.min(70, 650 / Math.max(1, Math.ceil(done))), base = 220;
  const cells = [...Array(n).keys()].map(i => {
    const f = Math.max(0, Math.min(1, done - i)), fresh = sub.n != null && i >= seen && i < whole;
    const cls = (f >= 1 ? 'on' : f > 0 ? 'part' : '') + (fresh ? ' new' : '') + (sub.n != null && !fut && st.k !== 'used' && i === whole ? ' nx' : '');
    const d = fresh && !anim ? base + (i - seen) * 160 : base + i * step;
    return raw(`<i class="${cls}" style="--f:${f.toFixed(3)};--d:${Math.round(d)}ms"></i>`);
  });
  return h`<div class="segs ${anim ? 'go' : ''}" role="img" aria-label="${cap[0]}: ${cap[1]}"><div class="segs-h"><span>${cap[0]}</span><b class="num">${cap[1]}</b></div><div class="segs-r ${n > 20 ? 'thin' : ''}">${cells}</div></div>`;
};

/* visits: this month, weeks in a row, all time, and the last 12 weeks — on Home and in My progress */
const visitsOf = () => {
  const ins = R.insOf(me).filter(x => !x.v);
  const mo = N.parse(N.today().slice(0, 8) + '01'), thisMo = ins.filter(x => x.t >= mo).length;
  let streak = 0; for (let w = 0; w < 52; w++) { const a = N.bdStart() - (w + 1) * 7 * N.DAY + N.DAY, b2 = N.bdStart() - w * 7 * N.DAY + N.DAY; if (ins.some(x => x.t >= a && x.t < b2)) streak++; else break; }
  const weeks = 12, end = N.parse(N.today()), start = end - (weeks * 7 - 1) * N.DAY, by = new Set(ins.map(x => N.today(x.t)));
  const cells = []; for (let t = start; t <= end; t += N.DAY) cells.push(h`<i class="${by.has(N.dk(t)) ? 'on' : ''}"></i>`);
  return { thisMo, streak, total: ins.length, cells, by, inDays: [...by].filter(k => N.parse(k) >= start).length };
};
const visitStats = a => h`<div class="stats">${[[a.thisMo, L('Visits this month', 'زيارات الشهر ده')], [a.streak, a.streak === 1 ? L('Week streak', 'أسبوع مستمر') : L('Weeks in a row', 'أسابيع ورا بعض')], [a.total, L('Total visits', 'كل الزيارات')]].map(x => h`<div class="stat"><b class="num">${x[0]}</b><span>${x[1]}</span></div>`)}</div>`;
const visitHeat = a => h`<div class="card" style="margin-top:12px"><div class="row"><span class="lbl grow">${L('Last 12 weeks', 'آخر 12 أسبوع')}</span><span class="tiny mute">${a.by.size ? L(pl(a.inDays, 'day') + ' in', pl(a.inDays, 'day') + ' حضور') : ''}</span></div><div class="heat">${a.cells}</div></div>`;

let homeAnim = false;
const home = v => {
  const st = R.status(me), sub = st.sub, p = sub && R.plan(sub.p);
  const total = sub ? (sub.n != null ? sub.n : N.diffD(sub.s, sub.e) + 1) : 0;
  const left = sub && st.left ? (sub.n != null ? Math.max(0, st.left.sess) : Math.max(0, st.left.days)) : 0;
  const unit = sub && sub.n != null ? L(left === 1 ? 'visit left' : 'visits left', left >= 3 && left <= 10 ? 'زيارات فاضلة' : 'زيارة فاضلة') : L(left === 1 ? 'day left' : 'days left', left >= 3 && left <= 10 ? 'أيام فاضلة' : 'يوم فاضل');
  const hr = new Date().getHours(), greet = hr >= 5 && hr < 12 ? L('Good morning', 'صباح الخير') : hr >= 12 && hr < 17 ? L('Good afternoon', 'نهارك سعيد') : L('Good evening', 'مساء الخير');
  const nb = nextBk(), np = nextPt(), un = unread(), al = alerts(), va = visitsOf();
  N.set(v, h`<div class="top"><div class="grow hello"><div class="eb">${greet}</div><h1 class="h1"><bdi>${first(me.name)}</bdi></h1></div>${langSw()}<button class="ib" data-act="notifs" aria-label="${L('Notifications', 'الإشعارات')}">${ic('bell')}${un ? h`<i class="dot"></i>` : ''}</button></div>
    <section class="pass"><div class="pass-top"><img src="${IMG}mark-160.webp" alt="X2">${stChip(st)}</div>
      <div class="pass-mid"><button class="qr" data-act="qr" aria-label="${L('Show my entry code', 'اعرض كود الدخول')}"><div id="qr"></div><div class="qr-bar"><i id="qrbar"></i></div></button>
        <div class="pass-info grow"><div class="lbl">${planN(p)}</div>${sub && !['none', 'expired', 'used'].includes(st.k) ? h`<b class="big num">${left}</b><div class="small soft">${unit}${total ? h` <span class="mute">${L('of', 'من')} ${total}</span>` : ''}</div><div class="tiny mute" style="margin-top:4px">${st.k === 'future' ? L('Starts ', 'بيبدأ ') + fDate(sub.s) : L('Until ', 'لحد ') + fDate(sub.e, true)}</div>` : h`<b class="big">—</b><div class="small soft">${stN(st)}</div>`}</div></div>
      ${planBar(st, homeAnim)}
      <div class="pass-foot"><span class="num">#${me.no}</span><span>${floorN(me)}</span><button class="pass-renew" data-act="renew"><span>${st.k === 'none' ? L('Get a plan', 'اختار باقة') : L('Renew', 'جدّد')}</span>${chev}</button></div></section>
    ${al.length ? h`<div class="stack" style="margin-top:12px">${al.map(alertRow)}</div>` : ''}
    ${nb || np ? h`<div class="sec"><div class="sec-h"><span class="lbl">${L('Up next', 'الجاي')}</span></div><div class="list">${nb ? row({ i: 'calendar', t: clsN(R.cls(nb.sl.c)) + (nb.x.st === 'wait' ? L(' · waitlist', ' · انتظار') : ''), s: rel(nb.x.d) + comma() + fMin(nb.sl.tm) + ' · ' + L(nb.sl.dur + ' min', nb.sl.dur + ' دقيقة'), act: 'mybk' }) : ''}${np ? row({ i: 'award', t: L('Personal training', 'برايفت'), s: fWhen(np.at) + ' · ' + coachN(np.coach), act: 'coach' }) : ''}</div></div>` : ''}
    <div class="sec">${liveCard()}</div>
    <div class="sec"><div class="sec-h"><span class="lbl">${L('My progress', 'تقدّمي')}</span><button class="more" data-act="progress">${L('See all', 'الكل')}${chev}</button></div>${visitStats(va)}${visitHeat(va)}</div>`);
  paintQr();
};
const paintQr = () => {
  clearInterval(qrT);
  const paint = async () => {
    const box = N.$('#qr'); if (!box || !me) return clearInterval(qrT);
    const code = await R.phoneCode(me); N.set(box, N.qrSvg(code, 'M'));
    const leftS = R.WIN - (Math.floor(Date.now() / 1000) % R.WIN); const bar = N.$('#qrbar'); if (bar) bar.style.transform = `scaleX(${leftS / R.WIN})`;
  };
  paint(); qrT = setInterval(paint, 1000);
};
const qrSheet = () => {
  const sh = sheet(L('Entry code', 'كود الدخول'));
  sh.set(h`<div class="qr-big" id="qrbig"></div><div style="text-align:center"><div class="h3"><bdi>${me.name}</bdi></div><div class="small mute num" style="margin-top:4px">#${me.no} · ${floorN(me)}</div></div><div class="bar"><i id="qrbig-bar" style="width:100%"></i></div><p class="tiny mute" style="text-align:center">${L('The code changes every ' + R.WIN + " seconds, so screenshots won't work. Turn your brightness up.", 'الكود بيتغير كل ' + R.WIN + ' ثانية، فالسكرين شوت مش هتنفع. علّي إضاءة الشاشة.')}</p>`);
  const paint = async () => { if (!sh.open) return; const code = await R.phoneCode(me); N.set(sh.b.querySelector('#qrbig'), N.qrSvg(code, 'M')); sh.b.querySelector('#qrbig-bar').style.width = ((R.WIN - (Math.floor(Date.now() / 1000) % R.WIN)) / R.WIN * 100) + '%'; };
  paint(); sh.t = setInterval(paint, 1000);
};

/* ================= CLASSES ================= */
const cancelRule = () => L('Cancel at least ' + pl(rules().lateCancel, 'hour') + ' before.', 'الغي قبل الكلاس بـ' + pl(rules().lateCancel, 'hour') + ' على الأقل.');
const clsCard = (x, mine) => {
  const b = mine.find(y => y.sl === x.sl.id && y.d === x.d && ['in', 'wait'].includes(y.st));
  const why = b ? null : whyNot(x), left = x.sl.cap - x.in.length, t = fMin(x.sl.tm).split(' ');
  const action = b ? h`<span class="tag ${b.st === 'wait' ? 'warn' : 'red'}">${b.st === 'wait' ? L('Waitlist', 'انتظار') : L('Booked', 'محجوز')}</span><button class="btn sm line" data-cx="${b.id}">${L('Cancel', 'إلغاء')}</button>`
    : x.cx ? '' : why ? h`<span class="tag">${whyT(why)}</span>${why === 'notin' || why === 'plan' ? h`<button class="btn sm line" data-act="renew" data-arg="cls">${L('Get access', 'اشترك')}</button>` : ''}`
      : h`<button class="btn sm red" data-bk="${x.sl.id}">${left > 0 ? L('Book', 'احجز') : L('Waitlist', 'انتظار')}</button>`;
  return h`<article class="cls ${b ? 'mine' : ''} ${x.cx ? 'off' : ''}"><div class="cls-t"><b>${t[0]}</b><small>${t[1]}</small></div><div class="cls-m grow"><b>${clsN(x.cls)}</b><span>${L(x.sl.dur + ' min', x.sl.dur + ' دقيقة')} · <bdi>${coachN(x.sl.coach)}</bdi></span>${x.cx ? h`<span class="full">${L('Cancelled by the gym', 'الجيم لغاه')}</span>` : b ? '' : left > 0 ? h`<span class="left">${L(pl(left, 'spot') + ' left', 'فاضل ' + pl(left, 'spot'))}</span>` : h`<span class="full">${L('Full · ' + x.wait.length + ' waiting', 'كامل · ' + x.wait.length + ' مستنيين')}</span>`}</div><div class="cls-a">${action}</div></article>`;
};
const cancelBk = async id => {
  const bk = S().bks.find(x => x.id === id); if (!bk) return; const sl = R.slot(bk.sl), r = rules();
  const late = bk.st === 'in' && N.parse(bk.d) + sl.tm * N.MIN - N.now() < r.lateCancel * N.HOUR;
  const text = late ? L('The class starts in less than ' + pl(r.lateCancel, 'hour') + '. Cancelling now counts as a no-show. ' + r.strikes + ' no-shows pause booking for ' + pl(r.strikeDays, 'day') + '.', 'الكلاس هيبدأ بعد أقل من ' + pl(r.lateCancel, 'hour') + '. لو لغيت دلوقتي هيتحسب غياب. ' + r.strikes + ' غيابات بيوقفوا الحجز ' + pl(r.strikeDays, 'day') + '.')
    : clsN(R.cls(sl.c)) + comma() + rel(bk.d) + L(' at ', ' الساعة ') + fMin(sl.tm) + '.';
  const ok = await ask(late ? L('Late cancel', 'إلغاء متأخر') : L('Cancel booking', 'إلغاء الحجز'), text, late ? L('Cancel anyway', 'ألغي برضه') : L('Cancel booking', 'إلغاء الحجز'), true);
  if (!ok) return; R.cancelBooking(bk); toast(L('Booking cancelled', 'الحجز اتلغى')); refresh();
};
const dayChip = (d, i, on, attr) => h`<button class="chip ${on ? 'on' : ''}" ${raw(attr + '="' + i + '"')}>${i === 0 ? todayW() : wdN(dOf(d).getDay())}<small>${dOf(d).getDate()}</small></button>`;
const classes = v => {
  const days = [...Array(7).keys()].map(i => N.addD(N.today(), i)), dk = days[cDay];
  const list = R.slotsOn(dk, me.b).filter(x => (x.sl.g === 'any' || x.sl.g === me.g) && x.end > N.now());
  const mine = R.ix().bksM.get(me.id) || [];
  const upc = mine.filter(x => ['in', 'wait'].includes(x.st) && x.d >= N.today()).length;
  N.set(v, h`<div class="top"><div class="grow"><div class="eb">${floorN(me)}</div><h1 class="h1">${L('Classes', 'الكلاسات')}</h1></div>${upc ? h`<button class="btn sm line" data-act="mybk">${L('My bookings', 'حجوزاتي')} · ${upc}</button>` : ''}</div>
    <div class="chips">${days.map((d, i) => dayChip(d, i, i === cDay, 'data-day'))}</div>
    <div class="stack" style="margin-top:16px">${list.map(x => clsCard(x, mine))}${!list.length ? h`<div class="card">${empty('calendar', L('No more classes this day', 'مفيش كلاسات تانية اليوم ده'), L('Try another day.', 'جرّب يوم تاني.'))}</div>` : ''}</div>
    <p class="tiny mute" style="margin-top:16px;text-align:center">${cancelRule()} ${L('Later counts as a no-show.', 'بعد كده بيتحسب غياب.')}</p>`);
  v.onclick = e => {
    const d = e.target.closest('[data-day]'); if (d) { cDay = +d.dataset.day; draw(); return; }
    const b = e.target.closest('[data-bk]');
    if (b) { const inst = R.slotsOn(dk, me.b).find(x => x.sl.id === b.dataset.bk); const err = whyNot(inst); if (err) return toast(whyT(err), 'warn'); const bk = R.book(me, inst, 'app'); buzz(15); toast(bk.st === 'wait' ? L("You're on the waitlist. You'll move in if a spot opens.", 'إنت في قايمة الانتظار. هتدخل أول ما مكان يفضى.') : L('Booked: ', 'اتحجز: ') + clsN(inst.cls) + comma() + rel(inst.d) + ' ' + fMin(inst.sl.tm)); draw(); return; }
    const c = e.target.closest('[data-cx]'); if (c) cancelBk(c.dataset.cx);
  };
};
const myBookings = () => {
  const sh = sheet(L('My bookings', 'حجوزاتي'));
  const paint = () => {
    const list = (R.ix().bksM.get(me.id) || []).filter(x => ['in', 'wait'].includes(x.st)).map(x => ({ x, sl: R.slot(x.sl) })).filter(o => N.parse(o.x.d) + (o.sl.tm + o.sl.dur) * N.MIN > N.now()).sort((a, b) => (N.parse(a.x.d) + a.sl.tm * N.MIN) - (N.parse(b.x.d) + b.sl.tm * N.MIN));
    sh.set(list.length ? h`<div class="list">${list.map(o => h`<div class="li"><span class="li-i">${ic('calendar', 's')}</span><div class="grow"><div class="t1">${clsN(R.cls(o.sl.c))}${o.x.st === 'wait' ? L(' · waitlist', ' · انتظار') : ''}</div><div class="t2">${rel(o.x.d)}${comma()}${fMin(o.sl.tm)} · <bdi>${coachN(o.sl.coach)}</bdi></div></div><button class="btn sm line" data-cx="${o.x.id}">${L('Cancel', 'إلغاء')}</button></div>`)}</div>` : empty('calendar', L('No bookings', 'مفيش حجوزات'), L('Book a class from the Classes tab.', 'احجز كلاس من تاب الكلاسات.')));
  };
  paint();
  sh.b.onclick = e => { const c = e.target.closest('[data-cx]'); if (c) sh.close(() => cancelBk(c.dataset.cx)); };
};

/* ================= TRAIN ================= */
let wDay = null; const draft = {};
let restEnd = 0, restT = null;
const stopRest = () => { clearInterval(restT); restT = null; const el = N.$('#rest'); if (el) el.remove(); };
const startRest = sec => {
  restEnd = Date.now() + sec * 1000; clearInterval(restT);
  let el = N.$('#rest');
  if (!el) { el = N.el(String(h`<div class="rest" id="rest" role="timer"><span class="lbl">${L('Rest', 'راحة')}</span><b class="num"></b><button class="btn sm line" data-rest="15">+15</button><button class="btn sm ghost" data-rest="0">${L('Skip', 'تخطّي')}</button></div>`)); document.body.appendChild(el); el.onclick = e => { const b = e.target.closest('[data-rest]'); if (!b) return; if (+b.dataset.rest) restEnd += 15000; else stopRest(); }; }
  const tick = () => { const l = Math.ceil((restEnd - Date.now()) / 1000); if (l <= 0) { stopRest(); buzz([180, 90, 180]); toast(L('Rest over. Next set.', 'الراحة خلصت. يلا المجموعة الجاية.')); return; } el.querySelector('b').textContent = Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0'); };
  tick(); restT = setInterval(tick, 250);
};
const setTxt = (s, nl) => (s.w ? s.w + ' ' + kg() + ' × ' : '') + (nl || typeof s.r === 'string' ? repsN(s.r) : s.r);
const workout = el => {
  const prog = myProg();
  if (!prog) {
    const asked = myReqs().some(r => r.k === 'program' && r.st === 'new');
    N.set(el, h`<div class="card">${empty('list', L('No program yet', 'لسه مفيش برنامج'), asked ? L('You asked for one. A coach will set it up and it shows up here.', 'إنت طلبت برنامج. الكوتش هيجهزه ويظهر هنا.') : L('Ask a coach. Your program shows up here, set by set.', 'اطلب من الكوتش. برنامجك هيظهر هنا مجموعة بمجموعة.'), asked ? '' : h`<button class="btn red" data-act="askprog">${L('Ask for a program', 'اطلب برنامج')}</button>`)}</div>`);
    return;
  }
  const logs = (S().wlogs || []).filter(x => x.m === me.id && x.prog === prog.id).sort(N.by('at'));
  const di = wDay != null ? wDay : (logs.length ? (logs[logs.length - 1].day + 1) % prog.days.length : 0);
  const day = prog.days[di];
  const last = n => { for (let i = logs.length - 1; i >= 0; i--) { const e = logs[i].ex.find(x => x.n === n); if (e) return e; } return null; };
  const key = prog.id + '|' + di;
  const D = draft[key] || (draft[key] = day.ex.map(e => { const lp = last(e[0]); const n = Math.max(1, Math.min(8, +e[1] || 1)); return Array.from({ length: n }, (_, i) => ({ w: lp && lp.sets[i] ? lp.sets[i].w || '' : '', r: lp && lp.sets[i] && !noLoad(e[2]) ? lp.sets[i].r : (parseInt(e[2]) || ''), ok: 0 })); }));
  const doneN = N.sum(D, s => s.filter(x => x.ok).length), allN = N.sum(D, s => s.length);
  const todayLog = logs.find(l => N.today(l.at) === N.today());
  const setL = j => L('set ' + (j + 1), 'المجموعة ' + (j + 1));
  N.set(el, h`<div class="row" style="margin-bottom:12px"><div class="grow"><div class="lbl">${progN(prog.name)}</div><div class="tiny mute" style="margin-top:6px">${L('By', 'من')} <bdi>${coachN(prog.coach)}</bdi> · ${L('numbers filled from last time', 'الأرقام من آخر مرة')}</div></div></div>
    <div class="chips" style="margin-bottom:12px">${prog.days.map((d, i) => h`<button class="chip ${i === di ? 'on' : ''}" data-wd="${i}">${dayN(d.n)}</button>`)}</div>
    ${todayLog ? h`<div class="alert ok" style="margin-bottom:12px">${ic('check')}<span class="grow"><b>${L('Logged today', 'اتسجل النهارده')}</b><span>${dayN(prog.days[todayLog.day].n)}. ${L('Nice work.', 'عاش!')}</span></span></div>` : ''}
    <div class="card" style="margin-bottom:12px;padding:14px 16px"><div class="row"><b class="grow">${dayN(day.n)}</b><span class="small mute num">${doneN}/${allN} ${unitW(allN, 'set')}</span></div><div class="bar" style="margin-top:10px"><i style="width:${allN ? doneN / allN * 100 : 0}%"></i></div></div>
    ${day.ex.map((e, i) => { const lp = last(e[0]); const nl = noLoad(e[2]); return h`<div class="ex"><div class="ex-h"><b>${exN(e[0])}</b><span class="tag">${e[1]} × ${repsN(e[2])}</span></div>${lp ? h`<div class="ex-last">${L('Last time:', 'آخر مرة:')} ${lp.sets.filter(s => s.ok).map(s => setTxt(s, nl)).join(comma()) || '—'}</div>` : ''}
      <div class="sets">${D[i].map((s, j) => nl ? h`<div class="set timed ${s.ok ? 'on' : ''}"><span class="n">${j + 1}</span><span class="small soft">${repsN(e[2])}</span><button class="tick ${s.ok ? 'on' : ''}" data-ok="${i}|${j}" aria-label="${L('Done', 'خلصت')}: ${setL(j)}">${ic('check', 's')}</button></div>` : h`<div class="set ${s.ok ? 'on' : ''}"><span class="n">${j + 1}</span><input class="inp num" data-w="${i}|${j}" value="${s.w}" placeholder="${kg()}" inputmode="decimal" aria-label="${L('Weight', 'الوزن')}, ${setL(j)}"><span class="x">×</span><input class="inp num" data-r="${i}|${j}" value="${s.r}" placeholder="${L('reps', 'عدات')}" inputmode="numeric" aria-label="${L('Reps', 'العدات')}, ${setL(j)}"><button class="tick ${s.ok ? 'on' : ''}" data-ok="${i}|${j}" aria-label="${L('Done', 'خلصت')}: ${setL(j)}">${ic('check', 's')}</button></div>`)}</div></div>`; })}
    <button class="btn red block xl" data-save style="margin-top:16px" ${doneN ? '' : raw('disabled')}>${L('Finish workout', 'خلّصت التمرين')}</button>
    <button class="btn ghost block" data-act="askprog" style="margin-top:6px">${L('Ask for a new program', 'اطلب برنامج جديد')}</button>`);
  el.onclick = e => {
    const d = e.target.closest('[data-wd]'); if (d) { wDay = +d.dataset.wd; draw(); return; }
    const o = e.target.closest('[data-ok]');
    if (o) { const [i, j] = o.dataset.ok.split('|').map(Number); D[i][j].ok = D[i][j].ok ? 0 : 1; buzz(12); const nowDone = N.sum(D, s => s.filter(x => x.ok).length); if (D[i][j].ok && nowDone < allN && !noLoad(day.ex[i][2])) startRest(90); draw(); return; }
    if (e.target.closest('[data-save]')) {
      N.tx(s => { s.wlogs = s.wlogs || []; s.wlogs.push({ id: N.uid('wl'), m: me.id, at: N.now(), prog: prog.id, day: di, by: 'self', ex: day.ex.map((x, i) => ({ n: x[0], sets: D[i].map(z => ({ w: +z.w || 0, r: noLoad(x[2]) ? x[2] : (+z.r || 0), ok: z.ok })) })) }); N.audit.add(s, 'workout.log', 'member', me.id, me.name + ' · ' + day.n); });
      delete draft[key]; wDay = null; stopRest(); buzz([20, 40, 20]);
      toast(L('Workout saved. Your coach can see it.', 'التمرين اتسجل. الكوتش يقدر يشوفه.')); draw();
    }
  };
  el.oninput = e => { const w = e.target.dataset.w, r = e.target.dataset.r; if (w) { const [i, j] = w.split('|').map(Number); D[i][j].w = e.target.value; } if (r) { const [i, j] = r.split('|').map(Number); D[i][j].r = e.target.value; } };
};
const ptPack = () => { const dk = N.today(); const ps = R.ptPacks(me).filter(x => x.s <= dk && x.e >= dk); return ps.find(x => x.n - (x.u || 0) > 0) || ps[0]; };
const ptPlanned = pack => (R.ix().pt.get(me.id) || []).filter(x => x.st === 'plan' && x.sub === pack.id);
const coachesHere = () => S().users.filter(u => u.role === 'coach' && u.on && u.b === me.b && (u.fl || 'm') === R.floorOf(me));
const hour60 = () => L('60 min', '60 دقيقة');
const coach = el => {
  const pack = ptPack();
  const sess = (R.ix().pt.get(me.id) || []).filter(x => x.st === 'plan' && x.at > N.now() - N.HOUR).sort(N.by('at'));
  if (!pack) {
    const cs = coachesHere();
    N.set(el, h`<div class="card tight"><img src="${IMG}coach.webp" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover"><div style="padding:16px"><div class="eb">${L('Personal training', 'برايفت')}</div><div class="h2" style="margin-top:8px">${L('One coach. Your plan.', 'كوتش واحد. خطة ليك إنت.')}</div><p class="small soft" style="margin-top:8px">${L('A program built for you, sessions booked here, every set tracked.', 'برنامج معمول ليك، الحصص بتتحجز من هنا، وكل مجموعة متسجلة.')}</p><button class="btn red block" data-act="ptbuy" style="margin-top:14px">${L('Choose a coach', 'اختار كوتش')}</button></div></div>
      ${cs.length ? h`<div class="sec"><div class="sec-h"><span class="lbl">${L('Coaches on your floor', 'الكوتشز في دورك')}</span></div><div class="list">${cs.map(u => h`<button class="li" data-act="ptbuy" data-arg="${u.id}">${av(u, 's')}<span class="grow"><span class="t1" style="display:block"><bdi>${u.name}</bdi></span><span class="t2" style="display:block"><bdi>${spN(u.sp)}</bdi></span></span>${chev}</button>`)}</div></div>` : ''}`);
    return;
  }
  const leftN = pack.n - (pack.u || 0), planned = ptPlanned(pack).length, canBook = leftN - planned > 0 && pack.e >= N.today();
  N.set(el, h`<section class="pass" style="padding:16px"><div class="row"><div class="grow"><div class="lbl">${planN(R.plan(pack.p))}</div><div class="h3" style="margin-top:8px"><bdi>${coachN(pack.coach)}</bdi></div><div class="tiny mute" style="margin-top:4px">${L('Until ', 'لحد ')}${fDate(pack.e, true)}</div></div><div style="text-align:end"><b class="num" style="font:900 34px/1 var(--f)">${leftN}</b><div class="tiny mute">${L('of ' + pack.n + ' left', 'فاضل من ' + pack.n)}</div></div></div></section>
    <button class="btn red block xl" data-act="ptbook" style="margin-top:12px" ${canBook ? '' : raw('disabled')}>${L('Book a session', 'احجز حصة')}</button>
    ${!canBook && leftN > 0 ? h`<p class="tiny mute" style="text-align:center;margin-top:8px">${L('All your sessions are booked.', 'كل حصصك محجوزة.')}</p>` : ''}
    ${leftN <= 0 ? h`<button class="btn line block" data-act="ptbuy" data-arg="${pack.coach}" style="margin-top:8px">${L('Get more sessions', 'زوّد حصص')}</button>` : ''}
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Booked sessions', 'الحصص المحجوزة')}</span></div>${sess.length ? h`<div class="list">${sess.map(x => h`<div class="li"><span class="li-i">${ic('award', 's')}</span><div class="grow"><div class="t1">${fWhen(x.at)}</div><div class="t2"><bdi>${coachN(x.coach)}</bdi> · ${hour60()}</div></div><button class="btn sm line" data-ptcx="${x.id}">${L('Cancel', 'إلغاء')}</button></div>`)}</div>` : h`<div class="card">${empty('calendar', L('Nothing booked', 'مفيش حاجة محجوزة'), L('Pick a time that works for you.', 'اختار ميعاد يناسبك.'))}</div>`}</div>`);
  el.onclick = async e => {
    const c = e.target.closest('[data-ptcx]'); if (!c) return;
    const x = S().pt.find(y => y.id === c.dataset.ptcx); if (!x) return;
    if (x.at - N.now() < rules().lateCancel * N.HOUR) return toast(L('Too late to cancel. Talk to your coach.', 'فات وقت الإلغاء. كلّم الكوتش.'), 'warn');
    if (!(await ask(L('Cancel session', 'إلغاء الحصة'), fWhen(x.at) + L(' with ', ' مع ') + coachN(x.coach) + L('. The session goes back to your package.', '. الحصة هترجع لباقتك.'), L('Cancel session', 'إلغاء الحصة'), true))) return;
    N.tx(s => { const y = s.pt.find(q => q.id === x.id); y.st = 'cxl'; y.cxAt = N.now(); N.audit.add(s, 'pt.cancel', 'member', me.id, me.name + ' · ' + N.fdt(x.at)); });
    toast(L('Session cancelled', 'الحصة اتلغت')); refresh();
  };
};
const ptBookSheet = () => {
  const pack = ptPack(); if (!pack) return;
  const sh = sheet(L('Book a session', 'احجز حصة')); let di = 0, pick = null;
  const days = [...Array(7).keys()].map(i => N.addD(N.dk(), i));
  const busy = (ts) => S().pt.some(x => x.coach === pack.coach && x.st === 'plan' && Math.abs(x.at - ts) < N.HOUR) || R.slotsOn(N.today(ts), me.b).some(x => x.sl.coach === pack.coach && !x.cx && x.start < ts + N.HOUR && x.end > ts) || (R.ix().pt.get(me.id) || []).some(x => x.st === 'plan' && Math.abs(x.at - ts) < N.HOUR);
  const paint = () => {
    const dk = days[di], base = N.parse(dk);
    const slots = [...Array(15).keys()].map(i => (i + 8) * 60).map(mn => ({ mn, ts: base + mn * N.MIN })).filter(x => x.ts > N.now() + 2 * N.HOUR && R.isOpen(me.b, x.ts));
    sh.set(h`<div class="row"><span class="small soft grow">${L('With', 'مع')} <bdi>${coachN(pack.coach)}</bdi> · ${hour60()}</span></div>
      <div class="chips">${days.map((d, i) => dayChip(d, i, i === di, 'data-d'))}</div>
      ${slots.length ? h`<div class="pick" style="grid-template-columns:repeat(3,1fr)">${slots.map(x => { const b = busy(x.ts); return h`<button class="${pick === x.ts ? 'on' : ''}" data-t="${x.ts}" ${b ? raw('disabled style="opacity:.3"') : ''}>${fMin(x.mn)}</button>`; })}</div>` : empty('clock', L('No times left this day', 'مفيش مواعيد فاضلة اليوم ده'), L('Try another day.', 'جرّب يوم تاني.'))}
      <button class="btn red block xl" data-go ${pick ? '' : raw('disabled')}>${pick ? L('Book ', 'احجز ') + relTs(pick) + comma() + fTs(pick) : L('Pick a time', 'اختار ميعاد')}</button>`);
  };
  paint();
  sh.b.onclick = e => {
    const d = e.target.closest('[data-d]'); if (d) { di = +d.dataset.d; pick = null; paint(); return; }
    const t = e.target.closest('[data-t]'); if (t && !t.disabled) { pick = +t.dataset.t; paint(); return; }
    if (e.target.closest('[data-go]') && pick) { R.ptBook(pack, pick); buzz(15); const at = pick; sh.close(() => { toast(L('Booked: ', 'اتحجز: ') + fWhen(at)); refresh(); }); }
  };
};
const ptBuyPage = coachId => {
  const st = { coach: coachId || null, plan: null };
  const pg = openPage(L('Personal training', 'برايفت'), b => {
    const cs = coachesHere(); const packs = S().plans.filter(p => p.on && p.k === 'pt');
    if (!st.plan && packs.length) st.plan = packs[0].id;
    N.set(b, h`<div class="lbl">1 · ${L('Your coach', 'الكوتش')}</div><div style="margin-top:10px">${cs.map(u => h`<button class="pm ${st.coach === u.id ? 'on' : ''}" data-c="${u.id}"><span class="radio"></span>${av(u, 's')}<span class="grow"><b style="display:block"><bdi>${u.name}</bdi></b><span class="tiny mute"><bdi>${spN(u.sp)}</bdi></span></span></button>`)}</div>
      <div class="lbl" style="margin-top:24px">2 · ${L('Your package', 'الباقة')}</div><div style="margin-top:10px">${packs.map(p => planCard(p, st.plan === p.id))}</div>
      <button class="btn red block xl" data-next style="margin-top:18px" ${st.coach && st.plan ? '' : raw('disabled')}>${L('Continue', 'كمّل')}</button>`);
    b.onclick = e => { const c = e.target.closest('[data-c]'); if (c) { st.coach = c.dataset.c; pg.draw(); return; } const p = e.target.closest('[data-plan]'); if (p) { st.plan = p.dataset.plan; pg.draw(); return; } if (e.target.closest('[data-next]')) checkoutPage({ kind: 'pt', plan: st.plan, coach: st.coach }); };
  });
};
const history_ = el => {
  const logs = (S().wlogs || []).filter(x => x.m === me.id).sort(N.by('at', -1)).slice(0, 40);
  N.set(el, logs.length ? h`<div class="list">${logs.map(l => { const sets = N.sum(l.ex, x => x.sets.filter(s => s.ok).length); const vol = N.sum(l.ex, x => N.sum(x.sets.filter(s => s.ok), s => (+s.w || 0) * (+s.r || 0))); const prog = S().progs.find(p => p.id === l.prog); return h`<button class="li" data-log="${l.id}"><span class="li-i">${ic('dumbbell', 's')}</span><span class="grow"><span class="t1" style="display:block">${prog ? dayN(prog.days[l.day].n) : L('Workout', 'تمرين')}</span><span class="t2" style="display:block">${relTs(l.at)} · ${pl(sets, 'set')}${vol ? ' · ' + Math.round(vol).toLocaleString('en-US') + ' ' + L('kg moved', 'كيلو إجمالي') : ''}${l.by !== 'self' ? L(' · with coach', ' · مع الكوتش') : ''}</span></span>${chev}</button>`; })}</div>` : h`<div class="card">${empty('history', L('No workouts yet', 'لسه مفيش تمارين'), L('Finish a workout and it shows up here.', 'خلّص تمرين وهيظهر هنا.'))}</div>`);
  el.onclick = e => {
    const b = e.target.closest('[data-log]'); if (!b) return; const l = S().wlogs.find(x => x.id === b.dataset.log);
    const sh = sheet(fDay(N.dk(l.at)));
    sh.set(h`${l.ex.map(x => h`<div class="ex"><div class="ex-h"><b>${exN(x.n)}</b></div><div class="ex-last">${x.sets.filter(s => s.ok).map(s => setTxt(s, false)).join(comma()) || L('Skipped', 'اتساب')}</div></div>`)}`);
  };
};
const train = v => {
  N.set(v, h`<div class="top"><div class="grow"><div class="eb">${L('Train. Progress. Repeat.', 'اتمرن. اتقدم. كرر.')}</div><h1 class="h1">${L('Train', 'تمرينك')}</h1></div></div>
    <div class="seg" role="tablist">${[['workout', 'Workout', 'البرنامج'], ['coach', 'Coach', 'الكوتش'], ['history', 'History', 'السجل']].map(s => h`<button role="tab" class="${trainSeg === s[0] ? 'on' : ''}" data-seg="${s[0]}">${L(s[1], s[2])}</button>`)}</div><div id="tseg" style="margin-top:16px"></div>`);
  v.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-seg]'); if (b) { trainSeg = b.dataset.seg; if (trainSeg !== 'workout') stopRest(); draw(); } };
  const el = v.querySelector('#tseg');
  ({ workout, coach, history: history_ })[trainSeg](el);
};

/* ================= PROGRESS ================= */
const spark = (pts) => {
  if (pts.length < 2) return '';
  const W = 320, H = 110, ys = pts.map(p => p.y), mn = Math.min(...ys), mx = Math.max(...ys), rg = Math.max(1, mx - mn);
  const xy = pts.map((p, i) => [12 + i * (W - 24) / (pts.length - 1), 14 + (1 - (p.y - mn) / rg) * (H - 34)]);
  const d = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
  return raw(`<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${xy[xy.length - 1][0]} ${H - 14} L${xy[0][0]} ${H - 14}Z" fill="rgba(225,6,6,.10)"/><path d="${d}" fill="none" stroke="#E10606" stroke-width="2" vector-effect="non-scaling-stroke"/>${xy.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="3" style="fill:var(--s1)" stroke="#E10606" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`);
};
/* lives in Account as its own page, not a tab */
const progressPage = () => openPage(L('My progress', 'تقدّمي'), v => {
  const va = visitsOf();
  const ms = S().meas.filter(x => x.m === me.id && x.w).sort(N.by('at'));
  const body = S().meas.filter(x => x.m === me.id && x.fat).sort(N.by('at')).pop();
  const best = new Map();
  (S().wlogs || []).filter(x => x.m === me.id).forEach(l => l.ex.forEach(x => x.sets.forEach(s => { if (s.ok && +s.w > 0) { const c = best.get(x.n); if (!c || +s.w > c.w || (+s.w === c.w && +s.r > c.r)) best.set(x.n, { w: +s.w, r: s.r, at: l.at }); } })));
  const pbs = [...best.entries()].sort((a, b) => b[1].w - a[1].w).slice(0, 6);
  const lw = ms[ms.length - 1], fw = ms[0];
  N.set(v, h`${visitStats(va)}
    ${visitHeat(va)}
    <div class="card" style="margin-top:12px"><div class="row"><div class="grow"><div class="lbl">${L('Weight', 'الوزن')}</div>${lw ? h`<div class="h2 num" style="margin-top:8px">${lw.w} <span class="small mute">${kg()}</span></div>` : ''}</div>${lw && fw && lw !== fw ? h`<span class="tag ${lw.w <= fw.w ? 'ok' : 'warn'}"><bdi dir="ltr">${(lw.w - fw.w > 0 ? '+' : '') + (lw.w - fw.w).toFixed(1)}</bdi>&nbsp;${kg()}</span>` : ''}<button class="btn sm line" data-act="logw">${L('Log', 'سجّل')}</button></div>${ms.length > 1 ? spark(ms.slice(-10).map(x => ({ y: x.w }))) : h`<p class="small mute" style="margin-top:10px">${ms.length ? L('Log again next week to see your trend.', 'سجّل تاني الأسبوع الجاي عشان تشوف الفرق.') : L('Log your weight to track it here.', 'سجّل وزنك عشان تتابعه هنا.')}</p>`}</div>
    ${body ? h`<div class="card" style="margin-top:12px"><div class="row"><span class="lbl grow">${L('Body check', 'قياسات الجسم')}</span><span class="tiny mute">${fDate(body.at)}</span></div><div class="kv">${body.fat ? h`<div><b class="num">${body.fat}%</b><span>${L('Body fat', 'نسبة الدهون')}</span></div>` : ''}${body.mus ? h`<div><b class="num">${body.mus}</b><span>${L('Muscle, kg', 'العضل، كيلو')}</span></div>` : ''}${body.waist ? h`<div><b class="num">${body.waist}</b><span>${L('Waist, cm', 'الوسط، سم')}</span></div>` : ''}</div></div>` : ''}
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Personal bests', 'أحسن أرقامك')}</span></div>${pbs.length ? h`<div class="list">${pbs.map(([n, b]) => h`<div class="li"><span class="li-i">${ic('award', 's')}</span><div class="grow"><div class="t1">${exN(n)}</div><div class="t2">${fDate(b.at)}</div></div><span class="v num">${b.w} ${kg()} × ${b.r}</span></div>`)}</div>` : h`<div class="card">${empty('award', L('No bests yet', 'لسه مفيش أرقام'), L('Log your sets in Train and your best lifts show up here.', 'سجّل مجموعاتك في التمرين وأحسن أوزانك هتظهر هنا.'))}</div>`}</div>
    <div class="sec"><div class="list">${row({ i: 'target', t: L('Goal', 'الهدف'), s: goalN(me.goal), act: 'profile' })}</div></div>`);
});
const logWeight = () => {
  const lw = S().meas.filter(x => x.m === me.id && x.w).sort(N.by('at')).pop();
  const sh = sheet(L('Log weight', 'سجّل وزنك'));
  sh.set(h`<form class="form" novalidate><div class="field"><label for="lw">${L('Weight, kg', 'الوزن بالكيلو')}</label><input class="inp num" id="lw" name="w" inputmode="decimal" value="${lw ? lw.w : ''}" placeholder="80.5"></div><div class="err" data-err></div><button class="btn red block xl">${L('Save', 'حفظ')}</button></form>`);
  const f = sh.b.querySelector('form'); setTimeout(() => f.w.select(), 350);
  f.onsubmit = e => { e.preventDefault(); const w = Math.round(parseFloat(digits(f.w.value).replace(',', '.')) * 10) / 10; if (!(w >= 30 && w <= 250)) { sh.b.querySelector('[data-err]').textContent = L('Enter a weight between 30 and 250 kg.', 'اكتب وزن بين 30 و250 كيلو.'); return; } N.tx(s => { s.meas.push({ id: N.uid('q'), m: me.id, at: N.now(), w, by: 'self' }); N.audit.add(s, 'member.weight', 'member', me.id, me.name + ' · ' + w); }); sh.close(() => { toast(L('Logged: ', 'اتسجل: ') + w + ' ' + kg()); refresh(); }); };
};

/* ================= ACCOUNT ================= */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const account = v => {
  const st = R.status(me), sub = st.sub, p = sub && R.plan(sub.p), bal = R.balance(me), pend = pendingOrders().length;
  const mo = N.parse(N.today().slice(0, 8) + '01'), visits = R.insOf(me).filter(x => !x.v && x.t >= mo).length;
  const lw = S().meas.filter(x => x.m === me.id && x.w).sort(N.by('at')).pop();
  const dark = THEME === 'dark';
  N.set(v, h`<div class="top"><div class="grow"><div class="eb">${L('Account', 'حسابي')}</div><h1 class="h1"><bdi>${first(me.name)}</bdi></h1></div></div>
    <button class="card row" data-act="profile" style="width:100%;text-align:start">${av(me, 'l')}<span class="grow"><span class="h3" style="display:block"><bdi>${me.name}</bdi></span><span class="small mute num" style="display:block;margin-top:4px">#${me.no} · ${floorN(me)}</span></span>${chev}</button>
    <button class="pass" data-act="membership" style="display:block;width:100%;text-align:start;margin-top:12px;padding:16px"><div class="row"><div class="grow"><div class="lbl">${L('My plan', 'اشتراكي')}</div><div class="h3" style="margin-top:8px">${planN(p)}</div><div class="tiny mute" style="margin-top:4px">${sub ? (st.k === 'future' ? L('Starts ', 'بيبدأ ') + fDate(sub.s, true) : (sub.e >= N.today() ? L('Until ', 'لحد ') : L('Ended ', 'خلص ')) + fDate(sub.e, true)) : L('Pick a plan to get started', 'اختار باقة وابدأ')}</div></div>${stChip(st)}</div></button>
    <div class="sec"><div class="list">${row({ i: 'chart', t: L('My progress', 'تقدّمي'), s: L(pl(visits, 'visit') + ' this month', pl(visits, 'visit') + ' الشهر ده') + (lw ? ' · ' + lw.w + ' ' + kg() : ''), act: 'progress' })}</div></div>
    <div class="sec"><div class="list">
      ${row({ i: 'renew', t: L('Renew or change plan', 'جدّد أو غيّر باقتك'), act: 'renew' })}
      ${bal.due ? row({ i: 'wallet', t: L('Pay balance', 'ادفع المتأخر'), s: bal.next ? L('Due ', 'مستحق ') + fDate(bal.next) : '', v: egp(bal.due), act: 'paydue' }) : ''}
      ${row({ i: 'receipt', t: L('Payments and receipts', 'المدفوعات والإيصالات'), s: pend ? L(pl(pend, 'payment') + ' waiting', pl(pend, 'payment') + ' مستنية تأكيد') : '', act: 'payments' })}
    </div></div>
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Help', 'مساعدة')}</span></div><div class="list">
      ${row({ i: 'building', t: L('Hours and location', 'المواعيد والعنوان'), s: L('And how to reach us', 'وإزاي توصلنا'), act: 'gym' })}
      ${row({ i: 'wrench', t: L('Report a problem', 'بلّغ عن مشكلة'), s: L('A machine, cleanliness, anything', 'جهاز، نضافة، أي حاجة'), act: 'issue' })}
      ${row({ i: 'file', t: L('Gym rules', 'قوانين الجيم'), act: 'rules' })}
    </div></div>
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Settings', 'الإعدادات')}</span></div><div class="list">
      <div class="li"><span class="li-i tx" aria-hidden="true">${AR() ? 'ع' : 'Aa'}</span><span class="grow"><span class="t1" style="display:block">${L('Language', 'اللغة')}</span><span class="t2" style="display:block">${L('English', 'العربي')}</span></span>${langSw()}</div>
      <button class="li" data-theme-sw role="switch" aria-checked="${dark}"><span class="li-i">${ic(dark ? 'moon' : 'sun', 's')}</span><span class="grow"><span class="t1" style="display:block">${L('Dark mode', 'الوضع الداكن')}</span><span class="t2" style="display:block">${dark ? L('On', 'شغّال') : L('Off', 'مقفول')}</span></span><span class="sw ${dark ? 'on' : ''}" aria-hidden="true"><i></i></span></button>
    </div></div>
    <div class="sec"><div class="list">
      ${!standalone() ? row({ i: 'download', t: L('Install the app', 'نزّل الأبلكيشن'), s: L('Add X2 to your home screen', 'حط X2 على الشاشة الرئيسية'), act: 'install' }) : ''}
      ${row({ i: 'out', t: L('Sign out', 'تسجيل الخروج'), act: 'signout', noChev: true })}
    </div></div>
    <div class="foot" style="margin-top:22px"><span class="badge">${L('Demo', 'ديمو')}</span> &nbsp;${L('Built by', 'تنفيذ')} <b>ATHR</b></div>`);
};
const membershipPage = () => openPage(L('My plan', 'اشتراكي'), b => {
  const st = R.status(me), sub = st.sub, p = sub && R.plan(sub.p), nx = sub && R.nextSub(me, sub);
  N.set(b, sub ? h`<section class="pass"><div class="pass-top"><img src="${IMG}mark-160.webp" alt="X2">${stChip(st)}</div><div class="h2">${planN(p)}</div><div class="small soft" style="margin-top:6px">${perks(p).join(' · ')}</div></section>
    <div class="card" style="margin-top:12px"><div class="sum">
      <div class="r"><span>${L('Started', 'بدأ')}</span><span>${fDate(sub.s, true)}</span></div>
      <div class="r"><span>${sub.e >= N.today() ? L('Ends', 'بيخلص') : L('Ended', 'خلص')}</span><span>${fDate(sub.e, true)}</span></div>
      ${st.left && !['expired', 'none'].includes(st.k) ? h`<div class="r"><span>${L('Left', 'فاضل')}</span><span>${sub.n != null ? pl(Math.max(0, st.left.sess), 'visit') : pl(Math.max(0, st.left.days), 'day')}</span></div>` : ''}
      <div class="r"><span>${L('Classes', 'الكلاسات')}</span><span>${p.cls ? L('Included', 'معاه') : L('Not included', 'مش معاه')}</span></div>
      ${p.guests ? h`<div class="r"><span>${L('Guest passes left', 'دعوات الضيوف الفاضلة')}</span><span>${sub.g || 0}</span></div>` : ''}
      <div class="r"><span>${L('Floor', 'الدور')}</span><span>${floorN(me)}</span></div></div></div>
    ${nx ? h`<div class="alert ok" style="margin-top:12px">${ic('calendar')}<span class="grow"><b>${L('Next: ', 'الجاي: ')}${planN(R.plan(nx.p))}</b><span>${L('Starts ', 'بيبدأ ')}${fDate(nx.s, true)}</span></span></div>` : ''}
    <button class="btn red block xl" data-act="renew" style="margin-top:16px">${L('Renew', 'جدّد')}</button>`
    : h`<div class="card">${empty('ticket', L('No plan yet', 'لسه مفيش اشتراك'), L('Pick a plan and pay from the app.', 'اختار باقة وادفع من الأبلكيشن.'), h`<button class="btn red" data-act="renew">${L('See plans', 'شوف الباقات')}</button>`)}</div>`);
});
const plansPage = filter => openPage(filter === 'cls' ? L('Class access', 'الكلاسات') : L('Plans', 'الباقات'), b => {
  const st = R.status(me), sub = st.sub, live = sub && ['active', 'expiring', 'frozen', 'future'].includes(st.k);
  const main = S().plans.filter(p => p.on && ['time', 'sess'].includes(p.k));
  const list = filter === 'cls' ? main.filter(p => p.cls).concat(S().plans.filter(p => p.on && p.k === 'cls')) : main;
  N.set(b, h`<div class="row"><h1 class="h1 grow">${filter === 'cls' ? L('Get classes', 'اشترك في الكلاسات') : L('Plans', 'الباقات')}</h1>${S().plans.some(p => p.demo) ? h`<span class="badge">${L('Demo prices', 'أسعار تجريبية')}</span>` : ''}</div>
    <p class="small soft" style="margin:8px 0 18px">${live ? L('Renewing? Your new plan starts the day after ' + fDate(sub.e) + '.', 'بتجدد؟ الباقة الجديدة بتبدأ من اليوم اللي بعد ' + fDate(sub.e) + '.') : L('Your plan starts once the payment is confirmed.', 'اشتراكك يبدأ أول ما الدفع يتأكد.')}</p>
    ${list.map(p => planCard(p, sub && sub.p === p.id && live))}`);
  b.onclick = e => { const p = e.target.closest('[data-plan]'); if (p) checkoutPage({ kind: 'plan', plan: p.dataset.plan }); };
});

/* ================= CHECKOUT ================= */
const checkoutPage = o => {
  const c = { mt: 'insta', proof: null, sent: null };
  const pg = openPage(o.kind === 'due' ? L('Pay balance', 'ادفع المتأخر') : L('Checkout', 'الدفع'), b => {
    if (c.sent) return sentView(b, c.sent, o);
    me = R.mem(me.id) || me;
    const st = R.status(me), sub = st.sub, live = sub && ['active', 'expiring', 'frozen'].includes(st.k) && o.kind === 'plan';
    const plan = o.plan && R.plan(o.plan);
    const isAccess = plan && ['time', 'sess'].includes(plan.k);
    let q, lines, startDk = null;
    if (o.kind === 'due') { const due = R.balance(me).due; lines = [{ k: 'due', d: 'سداد متأخرات', q: 1, p: due, t: due }]; q = { lines, sub: due, tot: due }; }
    else {
      q = R.quote({ plan: o.plan, m: me }); lines = q.lines;
      /* a renewal starts the day after the current (or already-queued) plan ends */
      if (lines[0]) { if (o.coach) lines[0].coach = o.coach; if (o.kind === 'pt') lines[0].k = 'pt'; if (plan.k === 'cls') lines[0].k = 'cls'; if (live && isAccess) { startDk = N.addD((R.nextSub(me, sub) || sub).e, 1); lines[0].start = startDk; } }
    }
    const proofNeeded = ['insta', 'vf'].includes(c.mt);
    N.set(b, h`${o.welcome ? h`<div class="dots"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1 class="h1" style="margin:16px 0 6px">${L('Pay', 'ادفع')}</h1><p class="small soft" style="margin-bottom:16px">${L('Welcome to X2. Your member number is', 'أهلًا بيك في X2. رقم عضويتك')} <b class="num">#${me.no}</b>.</p>` : ''}
      <div class="card"><div class="sum">${lines.map(l => h`<div class="r"><span>${lineN(l)}${l.q > 1 ? ' × ' + l.q : ''}</span><span class="num">${l.t < 0 ? neg(-l.t) : egp(l.t)}</span></div>`)}
        <div class="r tot"><span>${L('Total', 'الإجمالي')}</span><span class="num">${egp(q.tot)}</span></div></div>
        ${startDk ? h`<div class="tiny mute" style="margin-top:10px">${L('Starts ', 'بيبدأ ')}${fDate(startDk, true)}</div>` : ''}</div>
      <div class="field" style="margin-top:18px"><label>${L('Pay with', 'ادفع بـ')}</label><div>${['insta', 'vf', 'desk'].map(k => h`<button class="pm ${c.mt === k ? 'on' : ''}" data-mt="${k}"><span class="radio"></span>${ic(MT[k][1], 's')}<span class="grow"><b style="display:block">${mtN(k)}</b><span class="tiny mute">${k === 'desk' ? L('Cash or card on your next visit', 'كاش أو كارت في زيارتك الجاية') : L('Send, then attach the receipt', 'حوّل وبعدين ارفع الإيصال')}</span></span></button>`)}</div></div>
      ${proofNeeded ? h`<div class="box" style="margin-top:12px"><div class="small">${L('Send', 'حوّل')} <b class="num">${egp(q.tot)}</b> ${L('to X2 GYM on ' + mtN(c.mt) + '.', 'لـ X2 GYM على ' + mtN(c.mt) + '.')}</div><div class="tiny mute" style="margin-top:6px"><span class="badge">${L('Demo', 'ديمو')}</span> ${L("The gym's " + mtN(c.mt) + ' details appear here.', 'بيانات ' + mtN(c.mt) + ' بتاعة الجيم هتظهر هنا.')}</div>
        ${c.proof ? h`<div class="proof"><img src="${c.proof}" alt="${L('Receipt', 'الإيصال')}"><span class="grow small soft">${L('Receipt attached', 'الإيصال اترفع')}</span><button class="btn sm line" data-proof>${L('Change', 'غيّر')}</button></div>` : h`<button class="btn line block" data-proof style="margin-top:12px">${ic('camera', 's')} ${L('Attach receipt', 'ارفع الإيصال')}</button>`}</div>` : ''}
      <button class="btn red block xl" data-pay style="margin-top:18px" ${(proofNeeded && !c.proof) || q.tot <= 0 ? raw('disabled') : ''}>${proofNeeded ? L("I've paid ", 'دفعت ') + egp(q.tot) : L('Place order', 'أكّد الطلب')}</button>
      <p class="tiny mute" style="text-align:center;margin-top:10px">${o.kind === 'due' ? L('Reception confirms the payment.', 'الاستقبال بيأكد الدفع.') : L('Starts as soon as reception confirms the payment.', 'بيبدأ أول ما الاستقبال يأكد الدفع.')}</p>`);
    b.onclick = async e => {
      const m = e.target.closest('[data-mt]'); if (m) { c.mt = m.dataset.mt; pg.draw(); return; }
      if (e.target.closest('[data-proof]')) { const img = await pickImage(900, .7); if (img) { c.proof = img; pg.draw(); } return; }
      if (e.target.closest('[data-pay]')) {
        const order = { kind: o.kind, lines: lines.map(l => Object.assign({}, l)), tot: q.tot, sub: q.sub, mt: c.mt, proof: proofNeeded ? c.proof : null };
        const ar = (o.kind === 'due' ? 'سداد متأخرات' : order.lines.map(l => l.d + (l.q > 1 ? ' × ' + l.q : '')).join(' + ')) + ' · ' + N.mt(q.tot) + ' · ' + MT[c.mt][2];
        req('pay', ar, order); buzz([20, 40, 20]);
        c.sent = order; pg.draw(); pg.el.scrollTop = 0;
      }
    };
  });
  return pg;
};
const sentView = (b, order, o) => {
  const desk = order.mt === 'desk';
  N.set(b, h`<div class="done" style="padding-top:30px"><span class="done-i">${ic(desk ? 'receipt' : 'clock')}</span><h1 class="h1">${desk ? L('Order placed', 'الطلب اتسجل') : L('Payment sent', 'الدفع اتبعت')}</h1><p class="soft">${desk ? L('Pay ' + egp(order.tot) + ' at reception on your next visit.', 'ادفع ' + egp(order.tot) + ' في الاستقبال في زيارتك الجاية.') : L('Reception is checking your transfer. You get a notification once it is confirmed.', 'الاستقبال بيراجع التحويل. هيجيلك إشعار أول ما يتأكد.')}</p></div>
    <div class="card" style="margin-top:18px"><div class="sum">${order.lines.map(l => h`<div class="r"><span>${lineN(l)}</span><span class="num">${l.t < 0 ? neg(-l.t) : egp(l.t)}</span></div>`)}<div class="r tot"><span>${L('Total', 'الإجمالي')}</span><span class="num">${egp(order.tot)}</span></div></div></div>
    <button class="btn red block xl" data-home style="margin-top:18px">${L('Done', 'تمام')}</button>`);
  b.onclick = e => { if (e.target.closest('[data-home]')) backAll(() => goTab(o.kind === 'pt' ? 'train' : 'home')); };
};

/* ================= sheets & pages from the account ================= */
const paymentsPage = () => openPage(L('Payments', 'المدفوعات'), b => {
  const invs = R.invsOf(me).filter(i => i.st !== 'void').slice().sort(N.by('at', -1));
  const pend = pendingOrders();
  N.set(b, h`${pend.length ? h`<div class="lbl" style="margin-bottom:10px">${L('Waiting for confirmation', 'مستنية تأكيد')}</div><div class="list" style="margin-bottom:22px">${pend.map(r => h`<div class="li" style="align-items:flex-start"><span class="li-i">${ic('clock', 's')}</span><div class="grow"><div class="t1">${orderTitle(r.o)}</div><div class="t2">${mtN(r.o.mt)} · ${ago(r.at)}</div><button class="btn sm ghost" data-wd="${r.id}" style="padding:0;margin-top:6px">${L('Cancel', 'إلغاء')}</button></div><span class="v num">${egp(r.o.tot)}</span></div>`)}</div>` : ''}
    <div class="lbl" style="margin-bottom:10px">${L('Receipts', 'الإيصالات')}</div>${invs.length ? h`<div class="list">${invs.map(i => { const due = R.due(i); return h`<button class="li" data-inv="${i.id}"><span class="li-i">${ic('receipt', 's')}</span><span class="grow"><span class="t1 ell" style="display:block">${i.lines.map(lineN).join(' + ')}</span><span class="t2" style="display:block">#${i.no} · ${fDate(i.at, true)}${due ? ' · ' + L(egp(due) + ' due', 'باقي ' + egp(due)) : ''}</span></span><span class="v num">${egp(i.tot)}</span></button>`; })}</div>` : h`<div class="card">${empty('receipt', L('No payments yet', 'لسه مفيش مدفوعات'))}</div>`}`);
  b.onclick = async e => {
    const w = e.target.closest('[data-wd]');
    if (w) { if (!(await ask(L('Cancel payment', 'إلغاء الدفع'), L('Reception will not confirm it. If you already sent the money, talk to reception.', 'الاستقبال مش هيأكده. لو كنت حوّلت الفلوس بالفعل، كلّم الاستقبال.'), L('Cancel payment', 'إلغاء الدفع'), true))) return; N.tx(s => { const r = s.reqs.find(x => x.id === w.dataset.wd); if (r && r.st === 'new') { r.st = 'no'; r.why = 'سحبه العضو من الأبلكيشن'; r.by = 'app'; r.at2 = N.now(); } }); toast(L('Payment cancelled', 'الدفع اتلغى')); refresh(); return; }
    const x = e.target.closest('[data-inv]'); if (!x) return; const i = S().invs.find(v => v.id === x.dataset.inv); const pays = R.paysOf(i), due = R.due(i);
    const sh = sheet(L('Receipt #', 'إيصال #') + i.no);
    sh.set(h`<div class="row"><img src="${IMG}mark-160.webp" alt="X2" class="rc-mk"><span class="grow"></span><span class="small mute">${fDate(i.at, true)} · ${fTs(i.at)}</span></div>
      <div class="sum">${i.lines.map(l => h`<div class="r"><span>${lineN(l)}${l.q > 1 ? ' × ' + l.q : ''}</span><span class="num">${egp(l.t)}</span></div>`)}${(i.prAmt || 0) + (i.disc || 0) ? h`<div class="r disc"><span>${L('Discount', 'خصم')}</span><span class="num">${neg((i.prAmt || 0) + (i.disc || 0))}</span></div>` : ''}<div class="r tot"><span>${L('Total', 'الإجمالي')}</span><span class="num">${egp(i.tot)}</span></div>
      ${pays.map(p => h`<div class="r"><span>${p.a < 0 ? L('Refund', 'استرجاع') : L('Paid', 'مدفوع')} · ${mtN(p.mt)} · ${fDate(p.at)}</span><span class="num">${egp(p.a)}</span></div>`)}${due ? h`<div class="r" style="color:var(--redT)"><span>${L('Still due', 'لسه عليك')}</span><span class="num">${egp(due)}</span></div>` : ''}</div>
      ${due ? h`<button class="btn red block" data-pd>${L('Pay ', 'ادفع ')}${egp(due)}</button>` : ''}`);
    const pd = sh.b.querySelector('[data-pd]'); if (pd) pd.onclick = () => sh.close(() => payDue());
  };
});
const payDue = () => { if (pendingOrders().some(r => r.o && r.o.kind === 'due')) return toast(L('Your payment is already with reception.', 'دفعتك عند الاستقبال بالفعل.'), 'warn'); if (!R.balance(me).due) return toast(L('Nothing due. You are all set.', 'مفيش عليك حاجة. كله تمام.')); checkoutPage({ kind: 'due' }); };
const notifsPage = () => {
  const pg = openPage(L('Notifications', 'الإشعارات'), b => {
    const items = feed(), seen = +localStorage.getItem(seenKey()) || 0;
    N.set(b, items.length ? h`<div class="list">${items.map(x => h`<div class="li" style="align-items:flex-start">${x.t > seen ? h`<i class="dot" style="position:static;flex:none;margin-top:16px"></i>` : ''}<span class="li-i">${ic(x.i, 's')}</span><div class="grow"><div class="t1">${x.ti}</div>${x.s ? h`<div class="t2">${x.s}</div>` : ''}<div class="t2">${ago(x.t)}</div></div></div>`)}</div>` : h`<div class="card">${empty('bell', L('All caught up', 'مفيش جديد'))}</div>`);
  });
  pg.bye = () => { try { localStorage.setItem(seenKey(), String(N.now())); } catch (e) { } };
};
const profilePage = () => openPage(L('Profile', 'بروفايلي'), b => {
  const d = { goal: me.goal, med: me.med || '' };
  const paint = () => {
    N.set(b, h`<div class="row" style="gap:16px">${av(me, 'l')}<div class="grow"><div class="h3"><bdi>${me.name}</bdi></div><div class="small mute num" style="margin-top:4px">#${me.no} · ${floorN(me)}</div><button class="btn sm line" data-photo style="margin-top:10px">${ic('camera', 's')} ${me.photo ? L('Change photo', 'غيّر الصورة') : L('Add photo', 'حط صورة')}</button></div></div>
      <div class="list" style="margin-top:18px"><div class="li"><div class="grow"><div class="t2">${L('Mobile', 'الموبايل')}</div><div class="t1 num"><bdi dir="ltr">${N.fph ? N.fph(me.ph) : me.ph}</bdi></div></div></div><div class="li"><div class="grow"><div class="t2">${L('Member since', 'عضو من')}</div><div class="t1">${fDate(me.joined, true)}</div></div></div></div>
      <form class="form" style="margin-top:22px" novalidate>
        <div class="field"><label>${L('Goal', 'الهدف')}</label><div class="pick">${GOALS.map(x => h`<button type="button" class="${d.goal === x[0] ? 'on' : ''}" data-goal="${x[0]}">${goalT(x)}</button>`)}</div></div>
        <div class="field"><label for="p-med">${L('Injuries or health notes', 'إصابات أو ملاحظات صحية')}</label><textarea class="inp" id="p-med" name="med" placeholder="${L('Only your coach and the manager see this', 'الكوتش والمدير بس اللي بيشوفوا ده')}" dir="auto">${d.med}</textarea></div>
        <button class="btn red block xl">${L('Save', 'حفظ')}</button></form>
      <p class="tiny mute" style="text-align:center;margin-top:12px">${L('To change your name or mobile, visit reception with your ID.', 'عشان تغيّر اسمك أو رقمك، عدّي على الاستقبال ومعاك البطاقة.')}</p>`);
  };
  paint();
  b.onclick = async e => {
    const g = e.target.closest('[data-goal]'); if (g) { d.goal = g.dataset.goal; b.querySelectorAll('[data-goal]').forEach(x => x.classList.toggle('on', x === g)); return; }
    if (e.target.closest('[data-photo]')) { const img = await pickImage(480, .8); if (img) { R.editMember(me, { photo: img }, 'member.photo'); me = R.mem(me.id); toast(L('Photo saved', 'الصورة اتحفظت')); paint(); } return; }
  };
  b.onsubmit = e => {
    e.preventDefault();
    R.editMember(me, { goal: d.goal, med: e.target.med.value.trim() }, 'member.edit');
    me = R.mem(me.id); toast(L('Saved', 'اتحفظ'));
  };
});
const gymPage = () => openPage(L('Hours and location', 'المواعيد والعنوان'), b => {
  const br = R.branch(me.b), order = [6, 0, 1, 2, 3, 4, 5], groups = [];
  order.forEach(wd => { const x = br.hours[wd], k = x ? x.join('-') : 'closed', g = groups[groups.length - 1]; if (g && g.k === k) g.d.push(wd); else groups.push({ k, d: [wd], x }); });
  const dayRange = d => d.length === 1 ? wdN(d[0]) : wdN(d[0]) + ' – ' + wdN(d[d.length - 1]);
  const open = R.isOpen(me.b);
  N.set(b, h`<div class="card tight"><img src="${IMG}classes.webp" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover"><div style="padding:16px"><div class="eb">${L('Beni Suef', 'بني سويف')}</div><div class="h2" style="margin-top:8px">${L('Nile Corniche', 'كورنيش النيل')}</div><p class="small soft" style="margin-top:6px">${L('Full address and map at opening.', 'العنوان بالتفصيل والخريطة مع الافتتاح.')}</p></div></div>
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Hours', 'المواعيد')}</span><span class="st ${open ? 'ok' : ''}">${open ? L('Open now', 'مفتوح دلوقتي') : L('Closed now', 'مقفول دلوقتي')}</span></div><div class="card"><div class="sum">${groups.map(g => h`<div class="r"><span>${dayRange(g.d)}</span><span class="num">${g.x ? fMin(g.x[0]) + ' – ' + fMin(g.x[1]) : L('Closed', 'مقفول')}</span></div>`)}</div><p class="tiny mute" style="margin-top:10px">${L('Both floors keep the same hours.', 'الدورين ليهم نفس المواعيد.')}</p></div></div>
    <div class="sec"><div class="sec-h"><span class="lbl">${L('Floors', 'الأدوار')}</span></div><div class="list">${R.floors(me.b).map(f => h`<div class="li"><span class="li-i">${ic('building', 's')}</span><div class="grow"><div class="t1">${flN(f)}</div><div class="t2">${f.id === 'f' ? L('Ground floor · a private floor, just for ladies', 'الدور الأرضي · دور خاص للسيدات بس') : L('First floor', 'الدور الأول')}</div></div></div>`)}</div></div>
    <div class="sec"><a class="btn line block xl" href="https://m.me/x2gym.benisuef" target="_blank" rel="noopener">${ic('msg', 's')} ${L('Message us', 'ابعتلنا رسالة')}</a></div>`);
});

const issueSheet = () => {
  const fl = R.floorOf(me);
  const eqs = S().eq.filter(e => e.b === me.b && e.fl === fl);
  const types = [['machine', 'Machine', 'جهاز'], ['clean', 'Cleanliness', 'نضافة'], ['staff', 'Staff', 'الموظفين'], ['other', 'Other', 'حاجة تانية']];
  const eqN = e => { const n = (/(\d+)/.exec(e.n) || [])[1]; return AR() ? e.n : e.en + (n ? ' ' + n : ''); };
  const d = { t: 'machine', eq: '' };
  const sh = sheet(L('Report a problem', 'بلّغ عن مشكلة'));
  const paint = txt => {
    sh.set(h`<div class="pick">${types.map(x => h`<button type="button" class="${d.t === x[0] ? 'on' : ''}" data-t="${x[0]}">${L(x[1], x[2])}</button>`)}</div>
      ${d.t === 'machine' ? h`<div class="field"><label for="i-eq">${L('Which one', 'أنهي جهاز')}</label><select class="inp" id="i-eq">${h`<option value="">${L('Pick a machine', 'اختار الجهاز')}</option>`}${eqs.map(e => h`<option value="${e.id}" ${d.eq === e.id ? raw('selected') : ''}>${eqN(e)}</option>`)}</select></div>` : ''}
      <div class="field"><label for="i-t">${L('What happened', 'إيه اللي حصل')}</label><textarea class="inp" id="i-t" placeholder="${L('A few words are enough', 'كلمتين كفاية')}" dir="auto">${txt || ''}</textarea></div><div class="err" data-err></div><button class="btn red block xl" data-go>${L('Send', 'ابعت')}</button>`);
  };
  paint();
  sh.b.onchange = e => { if (e.target.id === 'i-eq') d.eq = e.target.value; };
  sh.b.onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { const txt = sh.b.querySelector('textarea').value; d.t = t.dataset.t; paint(txt); return; }
    if (e.target.closest('[data-go]')) {
      const txt = sh.b.querySelector('textarea').value.trim(); if (txt.length < 3 && !(d.t === 'machine' && d.eq)) { sh.b.querySelector('[data-err]').textContent = L('Tell us a little about it.', 'قولنا تفاصيل بسيطة.'); return; }
      const eq = d.eq && S().eq.find(x => x.id === d.eq);
      req('issue', 'مشكلة · ' + ({ machine: 'جهاز', clean: 'نضافة', staff: 'موظفين', other: 'تانية' })[d.t] + (eq ? ' · ' + eq.n : '') + (txt ? ' · ' + txt : ''));
      if (eq) N.tx(s => { s.maint.push({ id: N.uid('mt'), eq: eq.id, at: N.now(), k: 'issue', d: (txt || 'بلاغ من عضو') + ' · من الأبلكيشن', by: 'app', m: me.id }); });
      sh.close(() => toast(L("Thanks. We're on it.", 'شكرًا. هنتابعها.')));
    }
  };
};
const rulesPage = () => openPage(L('Gym rules', 'قوانين الجيم'), b => {
  const r = rules();
  const items = [
    ['qr', L('Your entry code', 'كود الدخول بتاعك'), L('It changes every ' + R.WIN + " seconds, so screenshots don't work. Your membership is for you only.", 'بيتغير كل ' + R.WIN + ' ثانية، فالسكرين شوت مش بتنفع. الاشتراك ليك إنت بس.')],
    ['calendar', L('Classes', 'الكلاسات'), cancelRule() + ' ' + L(r.strikes + ' no-shows pause booking for ' + pl(r.strikeDays, 'day') + '.', r.strikes + ' غيابات بيوقفوا الحجز ' + pl(r.strikeDays, 'day') + '.')],
    ['userplus', L('Guests', 'الضيوف'), L("Guests use your plan's guest passes and show an ID at reception.", 'الضيف بيدخل بدعوة من باقتك ولازم يوري بطاقته في الاستقبال.')],
    ['swap', L('Transfers', 'التحويل'), L('At reception, you can pass the rest of your plan to a friend for ' + egp(r.transferFee) + '.', 'من الاستقبال تقدر تحوّل باقي اشتراكك لصاحبك بـ' + egp(r.transferFee) + '.')],
    ['shield', L("Ladies' floor", 'دور السيدات'), L('A private floor, just for ladies.', 'دور خاص للسيدات بس.')]];
  N.set(b, h`<div class="list">${items.map(x => h`<div class="li" style="align-items:flex-start"><span class="li-i">${ic(x[0], 's')}</span><div class="grow"><div class="t1">${x[1]}</div><div class="t2" style="line-height:1.6">${x[2]}</div></div></div>`)}</div>`);
});
/* ================= global actions ================= */
const ACT = {
  classes: () => goTab('classes'), workout: () => { trainSeg = 'workout'; goTab('train'); }, coach: () => { trainSeg = 'coach'; backAll(() => goTab('train')); },
  renew: arg => plansPage(arg), progress: progressPage, issue: issueSheet, rules: rulesPage, qr: qrSheet, notifs: notifsPage, mybk: myBookings,
  paydue: payDue, payments: paymentsPage, membership: membershipPage, profile: profilePage,
  gym: gymPage, logw: logWeight, ptbook: ptBookSheet, ptbuy: arg => ptBuyPage(arg),
  askprog: () => { if (myReqs().some(r => r.k === 'program' && r.st === 'new')) return toast(L('You already asked. A coach will reach out.', 'إنت طلبت قبل كده. الكوتش هيكلمك.'), 'warn'); req('program', 'عايز برنامج تمرين' + (myProg() ? ' جديد' : '') + ' · هدفه: ' + (me.goal || '—')); toast(L('Sent. A coach will set up your program.', 'اتبعت. الكوتش هيجهز برنامجك.')); refresh(); },
  install: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; return; } const sh = sheet(L('Install the app', 'نزّل الأبلكيشن')); sh.set(AR() ? h`<p class="soft">على الآيفون: من Safari دوس <b>مشاركة</b> وبعدين <b>إضافة إلى الشاشة الرئيسية</b>. على الأندرويد: افتح قايمة المتصفح ودوس <b>تثبيت التطبيق</b>.</p>` : h`<p class="soft">On iPhone, tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>. On Android, open the browser menu and tap <b>Install app</b>.</p>`); },
  signout: async () => { if (!(await ask(L('Sign out', 'تسجيل الخروج'), LIVE ? L('You can sign back in with your mobile and password.', 'تقدر تدخل تاني برقمك والباسورد.') : L('You can sign back in with your member number and mobile.', 'تقدر تدخل تاني برقم العضوية والموبايل.'), L('Sign out', 'خروج')))) return; if (LIVE) await N.cloud.memberSignOut().catch(() => { }); try { localStorage.removeItem(SK); } catch (e) { } location.replace('member.html'); },
};
document.addEventListener('click', e => {
  const lg = e.target.closest('[data-lang]'); if (lg) { if (lg.dataset.lang !== LANG) setLang(lg.dataset.lang); return; }
  if (e.target.closest('[data-theme-sw]')) { setTheme(THEME === 'dark' ? 'light' : 'dark'); return; }
  const a = e.target.closest('[data-act]'); if (!a || !me) return; const f = ACT[a.dataset.act]; if (f) { e.preventDefault(); f(a.dataset.arg); }
});

const VIEWS = { home, classes, train, me: account };

/* ================= without internet: the entry code only ================= */
let cardSig = '';
const keepCard = () => {
  if (!LIVE || !me || !me.qs) return;
  const m = R.mem(me.id) || me, st = R.status(m), p = st.sub && R.plan(st.sub.p);
  const o = { v: 1, m: { id: m.id, no: m.no, name: m.name, qs: m.qs }, plan: p ? { en: p.en, ar: p.ar } : null, e: st.sub ? st.sub.e : null };
  const sig = JSON.stringify(o); if (sig === cardSig) return; cardSig = sig; N.cloud.card.put(o);
};
const entryOnly = (c, trying) => {
  clearInterval(qrT);
  const line = c.plan ? planN(c.plan) + (c.e ? ' · ' + (c.e < N.today() ? L('Ended ', 'خلص ') : L('Until ', 'لحد ')) + fDate(c.e, true) : '') : '';
  N.set(root, h`<div class="wel"><div class="wel-in"><div class="h3" style="margin-bottom:18px">${L('Entry code', 'كود الدخول')}</div><div class="qr-big" id="qroff"></div>
    <div class="h3" style="margin-top:18px"><bdi>${c.m.name}</bdi></div><div class="small mute num" style="margin-top:4px">#${c.m.no}</div>${line ? h`<div class="small soft" style="margin-top:6px">${line}</div>` : ''}
    <p class="soft" style="margin-top:20px;max-width:300px">${trying ? L('Slow connection. Your code works while the app loads.', 'النت بطيء. الكود شغال لحد ما الأبلكيشن يفتح.') : L('No internet. Your code still works. Booking and payments need a connection.', 'مفيش نت. الكود شغال عادي، والحجز والدفع محتاجين نت.')}</p>
    ${trying ? '' : h`<a class="btn red" href="member.html" style="margin-top:16px">${L('Try again', 'جرّب تاني')}</a>`}</div></div>`);
  const paint = async () => { const box = N.$('#qroff'); if (!box) return clearInterval(qrT); const code = await R.phoneCode(c.m); if (N.$('#qroff') === box) N.set(box, N.qrSvg(code, 'M')); };
  paint(); qrT = setInterval(paint, 1000);
  if (!trying) addEventListener('online', () => location.reload(), { once: true });
};

/* ================= boot ================= */
(async () => {
  history.replaceState({ x2: 0 }, '');
  N.set(root, h`<div class="wel"><div class="wel-in"><img class="wel-mk" src="${IMG}mark.webp" alt="X2"><div class="wel-tag" style="margin-top:22px"><i></i>${L('Loading', 'بيحمّل')}<i></i></div></div></div>`);
  if (LIVE) {
    let who = null, held = await N.cloud.card.get(), up = false;
    if (held && held.v !== 1) held = null;
    // no line: their entry code opens at once. A slow line: the code shows first and the app takes over when it is in
    const wait = held ? setTimeout(() => { if (!up) entryOnly(held, true); }, navigator.onLine ? 4000 : 0) : 0;
    try { who = await N.cloud.bootMember(); up = true; clearTimeout(wait); clearInterval(qrT); }
    catch (e) { up = true; clearTimeout(wait); console.error(e); if (held && N.cloud.offline(e)) return entryOnly(held, false); N.set(root, h`<div class="wel"><div class="wel-in"><b class="h2">${L("Can't reach the gym", 'مش قادرين نوصل للجيم')}</b><p class="soft" style="margin-top:10px">${cloudErr(e)}</p><a class="btn red" href="member.html" style="margin-top:18px">${L('Try again', 'جرّب تاني')}</a></div></div>`); return; }
    if (who && who.kind === 'coach') { await N.cloud.card.del(); return toCoach(); }
    const m = who && who.kind === 'member' && R.mem(who.mid);
    if (m && !m.arch) { me = m; save(); shell(); keepCard(); } else { N.cloud.card.del(); welcome(); }
    ST.on('change', () => keepCard());
    ST.on('change', e => { if (!e || !e.remote || !me) return; const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && me && !N.$('.sh-wrap')) refresh(); });
    return;
  }
  let ok = await ST.init();
  if (!ok) {
    try { await N.loadScript('assets/seed.js?v=5'); const S0 = await N.seed(() => { }); if (ST.mem) { ST.S = S0; ST.ver++; } else await ST.replace(S0, 'seed'); ok = true; }
    catch (e) { console.error(e); N.set(root, h`<div class="wel"><div class="wel-in"><b class="h2">${L('Something went wrong', 'حصلت مشكلة')}</b><p class="soft" style="margin-top:10px">${e.message}</p><a class="btn red" href="member.html" style="margin-top:18px">${L('Try again', 'جرّب تاني')}</a></div></div>`); return; }
  }
  let s = null; try { s = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { }
  const m = s && s.m && R.mem(s.m);
  if (m && !m.arch && Date.now() - s.t < 30 * N.DAY) { me = m; save(); shell(); } else welcome();
  ST.on('change', e => { if (!e || !e.remote || !me) return; const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me && !N.$('.sh-wrap')) refresh(); });
})();
})();
