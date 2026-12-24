/* X2 boot — open the encrypted store, seed the demo once, sign in */
(async () => {
'use strict';
const N = window.N, ST = N.store, R = N.R, h = N.h;
const splash = document.getElementById('splash');
const prog = (p, t) => { if (!splash) return; splash.querySelector('i').style.width = Math.round(p * 100) + '%'; if (t) splash.querySelector('span').textContent = t; };
try {
  prog(.05, 'بنفتح البيانات المتشفرة');
  const ok = N.cloud && N.cloud.on ? await N.cloud.boot() : await ST.init();
  if (!ok) {
    prog(.1, 'أول مرة: بنجهّز جيم تجريبي');
    const S = await N.seed(prog);
    if (ST.mem) { ST.S = S; ST.ver++; }
    else await ST.replace(S, 'seed');
  }
  const S = ST.S;
  if (N.now() < (S.meta.maxTs || 0) - 5 * N.MIN) {
    N.tx(s => N.audit.add(s, 'clock.warn', 'system', null, 'ساعة الجهاز أقدم من آخر عملية بـ ' + N.mins(Math.round((S.meta.maxTs - N.now()) / N.MIN))));
    setTimeout(() => N.toast('ساعة الجهاز راجعة لورا. اتأكد منها قبل ما تكمل', 'bad', null, 8000), 1500);
  }
  if (ST.mem) setTimeout(() => N.toast('المتصفح ده مش بيحفظ البيانات متشفرة. اللي هتعمله هيتمسح لما تقفل', 'warn', null, 8000), 1800);
  let sess = null; try { sess = JSON.parse(sessionStorage.getItem('x2.sess' + N.NS) || 'null'); } catch (e) { }
  const u = sess && R.user(sess.u);
  if (splash) { splash.style.opacity = '0'; setTimeout(() => splash.remove(), 400); }
  if (u && u.on && !N.wasLocked() && Date.now() - sess.t < S.settings.rules.lockMin * 60000) {
    N.me = u; N.branchId = sess.b || u.b || 'b1'; N.locked = false;
    N.shell(); if (!location.hash || location.hash === '#') N.go(N.home(), true); else N.render();
  } else { N.locked = true; N.lockScreen(u && u.on ? u : null); }
  if (N.isDemo()) N.live.start();
} catch (e) {
  console.error(e);
  if (splash) N.set(splash, h`<div style="max-width:420px;text-align:center"><b style="font:800 22px CG">Something went wrong</b><p style="color:#7E7A70">حصلت مشكلة وإحنا بنفتح السيستم: ${e.message}</p><a class="btn pri" href="app.html">جرّب تاني</a></div>`);
}
})();
