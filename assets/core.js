/* X2 core — utils, icons, crypto, encrypted store, audit chain */
(() => {
'use strict';
const N = window.N = window.N || {};
N.VER = '1.0.0';
/* never run inside another site's frame (clickjacking): GitHub Pages cannot send frame-ancestors, so the page refuses itself */
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch (e) { }
  throw new Error('X2 pages cannot run inside a frame');
}
N.$ = (s, r = document) => r.querySelector(s);
N.$$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- safe templating (every interpolation is escaped unless N.raw) ---------- */
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
N.Raw = Raw;
N.raw = s => new Raw(String(s ?? ''));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
N.esc = s => s == null ? '' : String(s).replace(/[&<>"']/g, c => ESC[c]);
const val = x => x == null || x === false ? '' : x instanceof Raw ? x.s : Array.isArray(x) ? x.map(val).join('') : N.esc(x);
N.h = (str, ...v) => { let o = str[0]; for (let i = 0; i < v.length; i++) o += val(v[i]) + str[i + 1]; return new Raw(o); };
N.set = (el, html) => { if (el) el.innerHTML = Array.isArray(html) ? html.join('') : String(html ?? ''); return el; };
N.el = html => { const t = document.createElement('template'); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };

/* ---------- numbers, money, plurals ---------- */
N.fmt = (n, d = 0) => (Math.round((+n || 0) * 10 ** d) / 10 ** d).toLocaleString('en-US', { maximumFractionDigits: d });
N.mt = n => N.fmt(n) + ' ج.م';
N.m = (n, cls = '') => N.h`<span class="num ${cls}">${N.fmt(n)}</span> <small class="mut">ج.م</small>`;
N.pl = (n, one, two, few, many) => {
  n = Math.round(n);
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return n + ' ' + few;
  return n + ' ' + (many || one);
};
N.days = n => N.pl(n, 'يوم', 'يومين', 'أيام', 'يوم');
N.sess = n => N.pl(n, 'حصة', 'حصتين', 'حصص', 'حصة');
N.mins = n => N.pl(n, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة');
N.hrs = n => N.pl(n, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
N.mons = n => N.pl(n, 'شهر', 'شهرين', 'شهور', 'شهر');
N.ppl = n => N.pl(n, 'عضو', 'عضوين', 'أعضاء', 'عضو');
N.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
N.sum = (a, f = x => x) => a.reduce((s, x) => s + (+f(x) || 0), 0);
N.by = (k, dir = 1) => (a, b) => { const x = typeof k === 'function' ? k(a) : a[k], y = typeof k === 'function' ? k(b) : b[k]; return x < y ? -dir : x > y ? dir : 0; };
N.groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };

/* ---------- time ---------- */
const DAY = 864e5; N.DAY = DAY; N.HOUR = 36e5; N.MIN = 6e4;
const p2 = n => String(n).padStart(2, '0');
N.p2 = p2;
N.now = () => Date.now();
N.dayStart = 4; // business day starts 4 AM (late-night visits count for the previous day)
N.dk = (ts = N.now()) => { const d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
N.today = (ts = N.now()) => N.dk(ts - N.dayStart * N.HOUR);
N.bdStart = (ts = N.now()) => { const d = new Date(ts - N.dayStart * N.HOUR); d.setHours(0, 0, 0, 0); return d.getTime() + N.dayStart * N.HOUR; };
N.parse = dk => { const [y, m, d] = dk.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
N.addD = (dk, n) => { const d = new Date(N.parse(dk)); d.setDate(d.getDate() + n); return N.dk(d.getTime()); };
N.diffD = (a, b) => Math.round((N.parse(b) - N.parse(a)) / DAY);
N.sod = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
N.minOfDay = ts => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
N.wd = dk => new Date(N.parse(dk)).getDay();
N.MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
N.MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
N.WD = ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
N.WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
N.fd = (x, yr) => {
  if (!x) return '';
  const d = new Date(typeof x === 'string' ? N.parse(x) : x);
  const y = d.getFullYear();
  return d.getDate() + ' ' + N.MON[d.getMonth()] + (yr || y !== new Date().getFullYear() ? ' ' + y : '');
};
N.ft = ts => { const d = new Date(ts); let h = d.getHours(); const m = d.getMinutes(); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return h + ':' + p2(m) + ' ' + ap; };
N.fmin = mins => { mins = ((mins % 1440) + 1440) % 1440; let h = Math.floor(mins / 60); const m = mins % 60; const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return h + (m ? ':' + p2(m) : '') + ' ' + ap; };
N.fdt = ts => {
  const dk = N.dk(ts), t = N.dk();
  const pre = dk === t ? 'النهارده' : dk === N.addD(t, -1) ? 'إمبارح' : N.fd(ts);
  return pre + ' ' + N.ft(ts);
};
N.ago = ts => {
  const s = (N.now() - ts) / 1000;
  if (s < 45) return 'دلوقتي';
  if (s < 3600) return 'من ' + N.mins(Math.max(1, Math.round(s / 60)));
  if (s < 86400 && N.dk(ts) === N.dk()) return 'من ' + N.hrs(Math.round(s / 3600));
  const d = N.diffD(N.dk(ts), N.dk());
  if (d === 1) return 'إمبارح';
  if (d < 14) return 'من ' + N.days(d);
  if (d < 60) return 'من ' + N.pl(Math.round(d / 7), 'أسبوع', 'أسبوعين', 'أسابيع', 'أسبوع');
  return N.fd(ts);
};
N.inDays = n => n === 0 ? 'النهارده' : n === 1 ? 'بكرة' : n === -1 ? 'إمبارح' : n > 0 ? 'بعد ' + N.days(n) : 'من ' + N.days(-n);
N.age = dob => { if (!dob) return null; const d = new Date(N.parse(dob)), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; return a; };

/* ---------- egypt specifics ---------- */
N.latin = s => String(s == null ? '' : s).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
N.normPhone = s => { let d = N.latin(s || '').replace(/\D/g, ''); if (d.startsWith('0020')) d = d.slice(4); if (d.startsWith('20') && d.length === 12) d = d.slice(2); if (d.length === 10 && d[0] === '1') d = '0' + d; return d; };
N.okPhone = s => /^01[0125]\d{8}$/.test(N.normPhone(s));
N.fph = s => { const d = N.normPhone(s); return d.length === 11 ? d.slice(0, 3) + ' ' + d.slice(3, 7) + ' ' + d.slice(7) : s; };
N.mph = s => { const d = N.normPhone(s); return d.length === 11 ? d.slice(0, 3) + ' •••• ' + d.slice(7) : '•••'; };
N.wa = (phone, text) => 'https://wa.me/2' + N.normPhone(phone) + '?text=' + encodeURIComponent(text || '');
N.nid = s => {
  const d = String(s || '').replace(/\D/g, '');
  if (d.length !== 14) return { ok: false, why: 'الرقم القومي 14 رقم' };
  const c = +d[0]; if (c !== 2 && c !== 3) return { ok: false, why: 'أول رقم لازم 2 أو 3' };
  const y = (c === 2 ? 1900 : 2000) + +d.slice(1, 3), m = +d.slice(3, 5), dd = +d.slice(5, 7);
  const dt = new Date(y, m - 1, dd);
  if (dt.getMonth() !== m - 1 || dt.getDate() !== dd || dt > new Date()) return { ok: false, why: 'تاريخ الميلاد في الرقم مش مظبوط' };
  return { ok: true, dob: y + '-' + p2(m) + '-' + p2(dd), g: (+d[12]) % 2 ? 'm' : 'f', gov: d.slice(7, 9) };
};

/* ---------- ids, rng, colors ---------- */
N.isDemo = () => !(N.cloud && N.cloud.on);
N.uid = (p = '') => p + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
N.rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
N.hash32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
N.AVC = ['#6F5E4E', '#3E5C76', '#7A4E5E', '#4F6B4E', '#8A6A3B', '#5B4E7A', '#3F6E6E', '#7C5A44', '#4A5568'];
N.avc = s => N.AVC[N.hash32(String(s)) % N.AVC.length];
N.ini = name => { const p = String(name || '?').trim().split(/\s+/); return (p[0] || '?')[0] + (p[1] ? p[1][0] : ''); };

/* ---------- icons (stroke, 24 grid) ---------- */
const I = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  userplus: '<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6"/>',
  home: '<path d="M3 11 12 4l9 7v8a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  desk: '<path d="M3 10h18v4H3zM5 14v6M19 14v6M8 10V6h8v4"/>',
  in: '<path d="M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>',
  out: '<path d="M14 7l5 5-5 5M19 12H7M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
  idcard: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><circle cx="8.5" cy="11" r="2.3"/><path d="M5 16.5a3.8 3.8 0 0 1 7 0M14.5 9.5h4M14.5 13h4"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v.01M18 14.5v.01"/>',
  wallet: '<path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0 0 4h15v11.5a.5.5 0 0 1-.5.5H5a2 2 0 0 1-2-2V6"/><path d="M16 14h.01"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  wa: '<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M9 9.2c.2 2.6 2.4 4.9 5.2 5.4l1.2-1.4-2-1-1 .8c-.9-.5-1.7-1.2-2.1-2.1l.8-1-1-2z"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  bars: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  snow: '<path d="M12 2v20M4.2 7l15.6 10M4.2 17 19.8 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  renew: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
  arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  chev: '<path d="m15 6-6 6 6 6"/>',
  chevd: '<path d="m6 9 6 6 6-6"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M4 4h16"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A16 16 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  locker: '<rect x="5" y="2.5" width="14" height="19" rx="1.5"/><path d="M12 2.5v19M8.5 8h1M14.5 8h1M8.5 11h1M14.5 11h1"/>',
  wrench: '<path d="M14.5 4.5a5 5 0 0 0-4.4 6.8l-6.4 6.4a1.9 1.9 0 0 0 2.6 2.6l6.4-6.4a5 5 0 0 0 6.8-4.4l-3 1.5-2-2 1.5-3a5 5 0 0 0-1.5-1.5z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  msg: '<path d="M4 5h16v11H8l-4 4z"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
  gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  steam: '<path d="M8 4c-1.8 2 1.8 3.6 0 6M12.5 4c-1.8 2 1.8 3.6 0 6M17 4c-1.8 2 1.8 3.6 0 6"/><path d="M3 14h18l-1.6 5.2a1.5 1.5 0 0 1-1.4 1H6a1.5 1.5 0 0 1-1.4-1z"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  tag: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  building: '<path d="M4 21V5l8-3v19M12 9h8v12M3 21h18M8 8h.01M8 12h.01M8 16h.01M16 13h.01M16 17h.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9a5 5 0 0 1 8 0l-3 3"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>',
  sign: '<path d="M3 17c3-1 4-6 6-6s-1 6 1 6 3-4 5-4 1 3 3 3 3-1 3-1M3 21h18"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14 12h.01"/>',
  fingerprint: '<path d="M12 11v3a6 6 0 0 1-1.5 4M8.5 8.5A5 5 0 0 1 17 12v1.5M7 12a5 5 0 0 1 .3-1.7M17 16.5c-.2 1.3-.6 2.5-1.2 3.5M4 9a9 9 0 0 1 15-3M20 12v1M9 15a10 10 0 0 1-1 5"/>',
  device: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  sparkline: '<path d="M3 17l5-6 4 4 9-10"/>',
};
N.ICONS = I;
N.icon = (name, cls = '') => N.raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[name] || I.info}</svg>`);

/* ---------- crypto ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const C = N.crypto = {};
C.rand = n => crypto.getRandomValues(new Uint8Array(n));
C.hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
C.unhex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
C.ok = !!(window.crypto && crypto.subtle);
C.sha = async s => C.hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
C.ITER = 120000;
C.pbkdf2 = async (pin, saltHex, iter = C.ITER) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: C.unhex(saltHex), iterations: iter }, k, 256);
  return C.hex(bits);
};
C.hashPin = async pin => { const s = C.hex(C.rand(16)); return { s, h: await C.pbkdf2(pin, s), i: C.ITER }; };
C.checkPin = async (pin, rec) => !!rec && (await C.pbkdf2(pin, rec.s, rec.i || C.ITER)) === rec.h;
const hkCache = new Map();
C.hmac = async (keyHex, msg) => {
  let k = hkCache.get(keyHex);
  if (!k) { k = await crypto.subtle.importKey('raw', C.unhex(keyHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); hkCache.set(keyHex, k); }
  return C.hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
};
const gz = async (bytes, mode) => {
  if (!('CompressionStream' in window)) return bytes;
  const s = new Blob([bytes]).stream().pipeThrough(mode === 'c' ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
};
C.seal = async (key, obj) => {
  const raw = enc.encode(JSON.stringify(obj));
  const z = 'CompressionStream' in window;
  const body = z ? await gz(raw, 'c') : raw;
  const iv = C.rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body);
  return { iv, ct, z, n: raw.length };
};
C.open = async (key, rec) => {
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, key, rec.ct));
  return JSON.parse(dec.decode(rec.z ? await gz(pt, 'd') : pt));
};
C.passKey = async (pass, salt) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
};

/* ---------- IndexedDB ---------- */
/* The live copy keeps its own storage names, so a demo opened in the same browser (every github.io project shares one origin)
   can never read, overwrite or upload the real gym's data. */
N.NS = (() => { const c = window.X2_CFG && window.X2_CFG.cloud; return c && c.url ? '-' + String(c.url).replace(/^https?:\/\//, '').replace(/[^a-z0-9]/gi, '').slice(0, 32) : ''; })();
const DBN = 'x2-gym' + N.NS;
const db = N.db = {
  _p: null,
  open() {
    if (this._p) return this._p;
    this._p = new Promise((res, rej) => {
      const r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this._p;
  },
  async run(mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction('kv', mode); const st = t.objectStore('kv'); const r = fn(st); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  get(k) { return this.run('readonly', s => s.get(k)); },
  put(k, v) { return this.run('readwrite', s => s.put(v, k)); },
  del(k) { return this.run('readwrite', s => s.delete(k)); },
  keys() { return this.run('readonly', s => s.getAllKeys()); },
  async wipe() { const d = await this.open(); d.close(); this._p = null; await new Promise(r => { const q = indexedDB.deleteDatabase(DBN); q.onsuccess = q.onerror = q.onblocked = () => r(); }); },
};

/* ---------- encrypted store with cross-tab sync ---------- */
const ST = N.store = { S: null, rev: 0, ver: 0, pend: [], tab: N.uid('t'), key: null, mem: false, ls: new Map(), snaps: new Set() };
ST.ch = 'BroadcastChannel' in window ? new BroadcastChannel('x2-gym' + N.NS) : null;
ST.on = (ev, fn) => { if (!ST.ls.has(ev)) ST.ls.set(ev, new Set()); ST.ls.get(ev).add(fn); return () => ST.ls.get(ev).delete(fn); };
ST.emit = (ev, x) => { (ST.ls.get(ev) || []).forEach(f => { try { f(x); } catch (e) { console.error(e); } }); };
const withLock = fn => navigator.locks ? navigator.locks.request('x2-state' + N.NS, fn) : fn();
ST.deviceKey = async () => {
  let k = await db.get('dk');
  if (!k) {
    k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await db.put('dk', k);
  }
  return k;
};
ST.init = async () => {
  try {
    if (!C.ok) throw new Error('no webcrypto');
    ST.key = await ST.deviceKey();
    const rec = await db.get('state');
    if (!rec) return false;
    ST.S = await C.open(ST.key, rec);
    ST.rev = rec.rev; ST.ver++;
    return true;
  } catch (e) {
    console.warn('store init failed', e);
    ST.mem = true; ST.err = e;
    return false;
  }
};
ST.replace = async (S, why) => {
  ST.S = S; ST.ver++;
  await withLock(async () => {
    const rec = await db.get('state').catch(() => null);
    ST.rev = (rec ? rec.rev : 0) + 1;
    await N.audit.chain(S);
    const sealed = await C.seal(ST.key, S); sealed.rev = ST.rev; sealed.at = Date.now();
    await db.put('state', sealed);
  });
  ST.ch && ST.ch.postMessage({ t: 'saved', rev: ST.rev, tab: ST.tab, why });
  ST.emit('change', { remote: false, why });
};
N.tx = fn => {
  const r = fn(ST.S);
  ST.pend.push(fn); ST.ver++;
  ST.emit('change', { remote: false });
  clearTimeout(ST.t); ST.t = setTimeout(ST.flush, 40);
  return r;
};
ST.flush = async () => {
  if (ST.mem || !ST.key) { ST.pend = []; return; }
  if (ST.busy) { ST.again = true; return; }
  ST.busy = true;
  const batch = ST.pend.splice(0);
  let reloaded = false;
  try {
    await withLock(async () => {
      const rec = await db.get('state');
      if (rec && rec.rev !== ST.rev) {
        const fresh = await C.open(ST.key, rec);
        ST.S = fresh; ST.rev = rec.rev; reloaded = true;
        for (const f of batch.concat(ST.pend)) { try { f(ST.S); } catch (e) { console.warn('replay', e); } }
      }
      await N.audit.chain(ST.S);
      const sealed = await C.seal(ST.key, ST.S);
      sealed.rev = ++ST.rev; sealed.at = Date.now();
      await db.put('state', sealed);
      const day = N.today();
      if (!ST.snaps.has(day)) {
        ST.snaps.add(day);
        const k = 'snap:' + day;
        if (!(await db.get(k))) {
          await db.put(k, sealed);
          const ks = (await db.keys()).filter(x => String(x).startsWith('snap:')).sort();
          for (const old of ks.slice(0, Math.max(0, ks.length - 7))) await db.del(old);
        }
      }
    });
    ST.ch && ST.ch.postMessage({ t: 'saved', rev: ST.rev, tab: ST.tab });
    if (reloaded) { ST.ver++; ST.emit('change', { remote: true }); }
    ST.emit('saved', ST.rev);
  } catch (e) {
    console.error('save failed', e); ST.emit('error', e);
  } finally {
    ST.busy = false;
    if (ST.again) { ST.again = false; ST.flush(); }
  }
};
ST.reload = async () => {
  const rec = await db.get('state'); if (!rec || rec.rev === ST.rev) return;
  const fresh = await C.open(ST.key, rec);
  ST.S = fresh; ST.rev = rec.rev;
  for (const f of ST.pend) { try { f(ST.S); } catch (e) { } }
  ST.ver++; ST.emit('change', { remote: true });
};
if (ST.ch) ST.ch.onmessage = e => {
  const m = e.data || {};
  if (m.tab === ST.tab) return;
  if (m.t === 'saved' && !ST.busy) ST.reload().catch(console.error);
  ST.emit('msg', m);
};
ST.say = m => { ST.ch && ST.ch.postMessage(Object.assign({ tab: ST.tab }, m)); };
window.addEventListener('pagehide', () => { if (ST.pend.length) ST.flush(); });

/* ---------- audit log, hash-chained ---------- */
const AU = N.audit = {};
/* each device keeps its own chain (dv), so devices sharing one gym through the cloud never fork each other's log.
   lines written before devices were tagged form the '-' chain. */
AU.ser = e => JSON.stringify(e.dv ? [e.i, e.at, e.u, e.a, e.t, e.id, e.d, e.x || null, e.ok || null, e.dv] : [e.i, e.at, e.u, e.a, e.t, e.id, e.d, e.x || null, e.ok || null]);
/* details are stored in the order the server keeps them (shorter names first), so a line's fingerprint is the same on every device */
AU.tidy = v => Array.isArray(v) ? v.map(AU.tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(k => [k, AU.tidy(v[k])])) : v;
AU.dv = () => (N.device && N.device.id) || '-';
AU.add = (S, a, t, id, d, x, ok) => {
  const L = S.audit, dv = AU.dv();
  let j = L.length - 1; while (j >= 0 && L[j].dv !== dv) j--;
  const e = { i: j >= 0 ? L[j].i + 1 : 1, dv, at: N.now(), u: (N.me && N.me.id) || 'sys', a, t, id: id || null, d: d || '' };
  if (x) e.x = AU.tidy(JSON.parse(JSON.stringify(x))); if (ok) e.ok = ok;
  L.push(e);
  if (e.at > (S.meta.maxTs || 0)) S.meta.maxTs = e.at;
  return e;
};
AU.chain = async S => {
  const L = S.audit, todo = [];
  for (let i = L.length - 1; i >= 0; i--) if (!L[i].h) todo.push(i);
  if (!todo.length) return;
  todo.reverse();
  const head = {};
  for (const i of todo) {
    const e = L[i], k = e.dv || '-';
    if (!(k in head)) { let j = i - 1; while (j >= 0 && (L[j].dv || '-') !== k) j--; head[k] = j >= 0 && L[j].h ? L[j].h : 'GENESIS'; }
    e.p = head[k].slice(0, 16);
    e.h = await C.sha(head[k] + '|' + AU.ser(e));
    head[k] = e.h;
  }
};
AU.verify = async (S, onProg) => {
  const L = S.audit, prev = {}, lastI = {};
  for (let i = 0; i < L.length; i++) {
    const e = L[i], k = e.dv || '-', p = prev[k] || 'GENESIS';
    const h = await C.sha(p + '|' + AU.ser(e));
    if (h !== e.h || (k in lastI && e.i !== lastI[k] + 1)) return { ok: false, at: i, e };
    prev[k] = h; lastI[k] = e.i;
    if (onProg && i % 150 === 0) onProg(i / L.length);
  }
  const heads = Object.values(prev);
  return { ok: true, n: L.length, chains: heads.length, head: (heads.length ? await C.sha(heads.sort().join('|')) : 'GENESIS').slice(0, 12) };
};

/* member and invoice numbers: from the cloud's reserved block when connected, otherwise the local counter */
N.nextNo = (s, k) => {
  const seq = s.meta.seq || (s.meta.seq = {});
  const cl = N.cloud && N.cloud.on && N.cloud.take ? N.cloud.take(k) : null;
  let n = cl;
  if (!n) {
    n = (seq[k] || (k === 'mem' ? 1000 : 0)) + 1;
    if (N.cloud && N.cloud.on) for (const x of (k === 'mem' ? s.members : s.invs)) if (x.no >= n) n = x.no + 1;
  }
  if (n > (seq[k] || 0)) seq[k] = n;
  return n;
};

/* ---------- encrypted backup files ---------- */
N.backup = {
  async make(S, pass) {
    const salt = C.rand(16); const key = await C.passKey(pass, salt);
    const sealed = await C.seal(key, S);
    const head = enc.encode('NABD1');
    const zb = new Uint8Array([sealed.z ? 1 : 0]);
    return new Blob([head, zb, salt, sealed.iv, new Uint8Array(sealed.ct)], { type: 'application/octet-stream' });
  },
  async read(file, pass) {
    const b = new Uint8Array(await file.arrayBuffer());
    if (dec.decode(b.slice(0, 5)) !== 'NABD1') throw new Error('الملف ده مش نسخة احتياطية من النظام');
    const z = b[5] === 1, salt = b.slice(6, 22), iv = b.slice(22, 34), ct = b.slice(34);
    const key = await C.passKey(pass, salt);
    try { return await C.open(key, { iv, ct, z }); } catch (e) { throw new Error('الباسورد غلط أو الملف متعدّل'); }
  },
};
N.download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); };
N.csv = (rows, name) => {
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const txt = '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n');
  N.download(new Blob([txt], { type: 'text/csv;charset=utf-8' }), name);
};

/* ---------- device identity ---------- */
N.device = (() => {
  let d = null; try { d = JSON.parse(localStorage.getItem('x2.dev') || 'null'); } catch (e) { }
  if (!d) { d = { id: N.uid('d'), at: Date.now(), name: /Mobi|Android/i.test(navigator.userAgent) ? 'Phone' : 'Desk PC' }; try { localStorage.setItem('x2.dev', JSON.stringify(d)); } catch (e) { } }
  return d;
})();
})();
