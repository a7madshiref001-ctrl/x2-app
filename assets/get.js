/* X2 install page (get.html): works out the phone and the browser, then shows the right way to install.
   iPhone   Apple allows no app installs from a website, so the page walks the member through Share → Add to Home Screen,
            with an arrow pointing at the real button. The icon then opens member.html full screen, with a black launch screen.
   Android  downloads the signed APK from the latest GitHub release and shows the three taps that follow.
   In-app   Facebook, Instagram and Messenger browsers cannot install, so the page offers to open Safari or Chrome.
   Computer shows a QR code of this page. */
(() => {
'use strict';
const ua = navigator.userAgent;
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
// opened from the home screen icon or inside the Android app: go straight to the app
if (standalone || /X2App\//.test(ua)) { location.replace('member.html'); return; }

const APK = 'https://github.com/a7madshiref001-ctrl/x2-app/releases/latest/download/X2-GYM.apk';
const PAGE = location.href.split('#')[0].split('?')[0];
const iPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ios = /iPhone|iPod/.test(ua) || iPad;
const android = /Android/i.test(ua);
const inApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|Snapchat|TikTok|musical_ly|Bytedance|Twitter|LinkedInApp|GSA\//.test(ua) || (android && /; wv\)/.test(ua));
const iosChrome = ios && /CriOS/.test(ua);
const iosSafari = ios && !inApp && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|Brave/.test(ua);
const safariVer = +((/Version\/(\d+)/.exec(ua) || [])[1] || 0);

let mode = 'desktop';
if (ios) mode = iosSafari ? (iPad ? 'ipad' : safariVer >= 26 ? 'ios26' : 'ios') : iosChrome && !inApp ? 'ioschrome' : 'iosopen';
else if (android) mode = inApp ? 'droidopen' : 'droid';

const G = {
  share: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v11M8 7.2l4-3.7 4 3.7M8.5 10H6v10.5h12V10h-2.5"/></svg>',
  plus: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  dots: '<svg class="gl dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>',
  file: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 3.5H7v17h10V7z M13.5 3.5V7H17"/></svg>'
};
const ADD = { b: `${G.plus} Add to Home Screen`, s: 'انزل في القايمة لحد ما تلاقيها' };
const DONE = { b: 'Tap Add', s: 'وهيظهر X2 GYM على الشاشة الرئيسية' };
const S = {
  ios: { title: 'Install X2 GYM', sub: '3 خطوات على الآيفون، أقل من 10 ثواني', pos: 'top', arrow: 'bc',
    steps: [{ b: `Tap ${G.share} Share`, s: 'زرار المشاركة في الشريط اللي تحت' }, ADD, DONE] },
  ios26: { title: 'Install X2 GYM', sub: '3 خطوات على الآيفون، أقل من 10 ثواني', pos: 'top', arrow: 'br',
    steps: [{ b: `Tap ${G.dots} then ${G.share} Share`, s: 'الزرار اللي تحت على اليمين' },
      { b: `${G.plus} Add to Home Screen`, s: 'لو مش ظاهرة، اضغط View More' }, DONE] },
  ipad: { title: 'Install X2 GYM', sub: '3 خطوات على الآيباد، أقل من 10 ثواني', pos: 'bottom', arrow: 'tr',
    steps: [{ b: `Tap ${G.share} Share`, s: 'زرار المشاركة فوق جنب العنوان' }, ADD, DONE] },
  ioschrome: { title: 'Install X2 GYM', sub: '3 خطوات على الآيفون، أقل من 10 ثواني', pos: 'bottom', arrow: 'tr',
    steps: [{ b: `Tap ${G.share} Share`, s: 'زرار المشاركة فوق جنب العنوان' }, ADD, DONE] },
  iosopen: { title: 'Open in Safari first', sub: 'التثبيت على الآيفون بيتعمل من Safari', pos: 'bottom', arrow: 'tr',
    steps: [{ b: 'Tap Open in Safari', s: 'أو من القايمة اللي فوق' },
      { b: 'Then tap Install again', s: 'وكمّل الخطوات من هناك' }],
    act: [['Open in Safari', 'safari', 1], ['Copy link', 'copy']] },
  droid: { title: 'Downloading X2 GYM', sub: 'التحميل بدأ، فاضل 3 ضغطات', pos: 'bottom',
    steps: [{ b: 'Keep the file', s: 'لو كروم سألك، اضغط Download anyway' },
      { b: `Open ${G.file} X2-GYM.apk`, s: 'من الإشعار أو من Downloads' },
      { b: 'Tap Install', s: 'أول مرة بس هيسألك تسمح لكروم' }],
    act: [['Download again', 'apk']] },
  droidopen: { title: 'Open in Chrome', sub: 'التحميل بيشتغل من كروم أحسن', pos: 'bottom', arrow: 'tr',
    steps: [{ b: 'Tap Open in Chrome', s: 'أو من القايمة اللي فوق' },
      { b: 'Then tap Download', s: 'وكمّل الخطوات من هناك' }],
    act: [['Open in Chrome', 'chrome', 1], ['Download here', 'here']] }
};
const HINT = {
  ios: ['Free · Installs in 3 taps', 'مجاني، وبيتثبت على الشاشة الرئيسية'],
  droid: ['Free · Android 7 and up', 'مجاني، لأندرويد 7 وأحدث'],
  desktop: ['Free · iPhone & Android', 'مجاني للآيفون والأندرويد']
};

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
let cycle = 0;

function download() {
  const a = document.createElement('a'); a.href = APK; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
}
function open(key) {
  const d = S[key], sh = $('[data-sheet]');
  $('[data-sh-title]').textContent = d.title;
  $('[data-sh-sub]').textContent = d.sub;
  $('[data-sh-steps]').innerHTML = d.steps.map((x, i) => `<li${i ? '' : ' class="on"'}><i class="n">${i + 1}</i><div><b>${x.b}</b><span lang="ar" dir="rtl">${x.s}</span></div></li>`).join('');
  const act = $('[data-sh-act]');
  act.innerHTML = (d.act || []).map(([t, k, main]) => `<button type="button" class="${main ? 'b1' : 'b2'}" data-a="${k}">${t}</button>`).join('');
  act.hidden = !d.act;
  sh.className = `sh ${d.pos === 'top' ? 'top' : ''} ${d.arrow ? 'a-' + d.arrow : ''}`;
  sh.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => sh.classList.add('open')));
  document.documentElement.classList.add('locked');
  clearInterval(cycle);
  if (!reduce) {
    let k = 0; const li = [...sh.querySelectorAll('.sh-steps li')];
    cycle = setInterval(() => { li[k].classList.remove('on'); k = (k + 1) % li.length; li[k].classList.add('on'); }, 2200);
  }
  setTimeout(() => { const x = sh.querySelector('.sh-x'); if (x) x.focus({ preventScroll: true }); }, 60);
}
function close() {
  const sh = $('[data-sheet]'); if (sh.hidden) return;
  sh.classList.remove('open'); clearInterval(cycle);
  document.documentElement.classList.remove('locked');
  setTimeout(() => { if (!sh.classList.contains('open')) sh.hidden = true; }, reduce ? 0 : 420);
  $('[data-get]').focus({ preventScroll: true });
}
function act(k, btn) {
  if (k === 'apk') return download();
  if (k === 'here') { download(); return open('droid'); }
  if (k === 'safari') { location.href = 'x-safari-' + PAGE; return; }
  if (k === 'chrome') {
    location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(PAGE)};end`;
    return;
  }
  if (k === 'copy') {
    const ok = () => { btn.textContent = 'Link copied'; setTimeout(() => { btn.textContent = 'Copy link'; }, 2400); };
    if (navigator.clipboard) navigator.clipboard.writeText(PAGE).then(ok, () => prompt('Copy this link', PAGE));
    else prompt('Copy this link', PAGE);
  }
}
function qr() {
  if (typeof qrcode !== 'function') return;
  const q = qrcode(0, 'M'); q.addData(PAGE); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  $('[data-qr-code]').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR code of this page"><path d="${d}"/></svg>`;
}

function start() {
  const html = document.documentElement;
  html.dataset.mode = mode; html.classList.add('ready');
  const kind = mode.startsWith('ios') || mode === 'ipad' ? 'ios' : mode.startsWith('droid') ? 'droid' : 'desktop';
  const h = HINT[kind];
  $('[data-hint]').innerHTML = `${h[0]}<span lang="ar" dir="rtl">${h[1]}</span>`;
  if (kind === 'ios') { $('[data-sys]').textContent = iPad ? 'iPad' : 'iPhone'; $('[data-sys-ar]').textContent = iPad ? 'آيباد' : 'آيفون'; }
  if (kind === 'droid') { $('[data-get-label]').textContent = 'Download'; $('[data-sys]').textContent = 'Android'; $('[data-sys-ar]').textContent = 'أندرويد'; }
  if (kind === 'desktop') { $('[data-qr]').hidden = false; qr(); }

  $('[data-get]').addEventListener('click', () => {
    if (mode === 'droid') download();
    open(mode === 'desktop' ? 'droid' : mode);
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return close();
    const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
window.X2_GET = { mode, open, close };
})();
