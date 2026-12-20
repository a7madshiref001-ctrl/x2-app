/* New password for a gym device account (the Supabase email + password used on "Connect this device").
   Supabase sends people here from its email with the session in the #hash. Without one, this page asks for the email
   and sends that message. Nothing is stored in the browser. */
(() => {
'use strict';
const view = document.getElementById('view');
const q = new URLSearchParams(location.hash.slice(1) || location.search);
const access_token = q.get('access_token'), refresh_token = q.get('refresh_token');
const linkError = q.get('error_code') || q.get('error');
// take the token out of the address bar and the history right away
if (location.hash || location.search) history.replaceState(null, '', location.pathname);

const CFG = window.X2_CFG && window.X2_CFG.cloud;
if (!CFG) { view.innerHTML = '<h1>Demo</h1><p class="ar">النسخة التجريبية ملهاش حسابات على السيرفر.</p>'; return; }
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

const errText = e => {
  const m = (e && e.message) || '';
  if (!navigator.onLine || /fetch|network|Load failed/i.test(m)) return 'مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.';
  if (/rate limit|security purposes|too many/i.test(m)) return 'طلبات كتير ورا بعض. استنى شوية وجرّب تاني.';
  if (/different from the old/i.test(m)) return 'ده نفس الباسورد القديم. اكتب واحد جديد.';
  if (/weak|pwned|at least/i.test(m)) return 'الباسورد ضعيف. خليه أطول وفيه حروف وأرقام.';
  if (/expired|invalid|missing/i.test(m)) return 'اللينك ده خلص أو اتستخدم قبل كده. اطلب لينك جديد.';
  return m || 'حصلت مشكلة.';
};

function askStep(note) {
  view.innerHTML = `<h1>Forgot password</h1><p class="ar">${note || 'اكتب إيميل حساب الجيم، وهيوصلك لينك تعمل منه باسورد جديد.'}</p>
    <form novalidate><label for="e">Email</label><input id="e" name="e" type="email" autocomplete="username">
    <div class="err"></div><button class="btn">Send link</button></form><a class="btn" style="background:#fff;color:#0a0a0a;border:1.5px solid #0a0a0a" href="app.html">Back</a>`;
  const f = view.querySelector('form'), err = view.querySelector('.err'), btn = f.querySelector('button');
  f.onsubmit = async ev => {
    ev.preventDefault(); err.textContent = '';
    const email = f.e.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'اكتب إيميل صحيح.'; return; }
    btn.disabled = true;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    btn.disabled = false;
    if (error) { err.textContent = errText(error); return; }
    view.innerHTML = '<h1>Check your email</h1><p class="ar">لو الإيميل ده عليه حساب، هيوصله لينك خلال دقيقة. افتح أحدث رسالة بس، وبص في السبام لو ملقيتهاش.</p>';
  };
}

function newStep(email) {
  view.innerHTML = `<h1>New password</h1><p class="ar">باسورد جديد لحساب <b dir="ltr"></b>. عشرة حروف أو أكتر، ومتكونش مستخدمه في حتة تانية.</p>
    <form novalidate><input type="email" name="u" autocomplete="username" hidden>
    <label for="p">New password</label><input id="p" name="p" type="password" autocomplete="new-password">
    <label for="p2">Repeat it</label><input id="p2" name="p2" type="password" autocomplete="new-password">
    <div class="err"></div><button class="btn">Save password</button></form>`;
  view.querySelector('b').textContent = email;
  const f = view.querySelector('form'), err = view.querySelector('.err'), btn = f.querySelector('button');
  f.u.value = email;
  f.onsubmit = async ev => {
    ev.preventDefault(); err.textContent = '';
    if (f.p.value.length < 10) { err.textContent = 'الباسورد لازم يكون ١٠ حروف على الأقل.'; return; }
    if (f.p.value !== f.p2.value) { err.textContent = 'الاتنين مش زي بعض.'; return; }
    btn.disabled = true;
    const { error } = await sb.auth.updateUser({ password: f.p.value });
    if (error) { btn.disabled = false; err.textContent = errText(error); return; }
    // only this page's session: the default would also sign out every device in the gym
    await sb.auth.signOut({ scope: 'local' }).catch(() => { });
    view.innerHTML = '<h1>Saved</h1><p class="ar">الباسورد اتغير. استخدمه وإنت بتربط أي جهاز، ولو جهاز متربط طلب منك تدخل تاني اكتب الجديد.</p><a class="btn" href="app.html">Open the system</a>';
  };
}

(async () => {
  if (linkError) return askStep(errText({ message: 'expired' }));
  if (!access_token) return askStep();
  view.innerHTML = '<p class="ar">بنتأكد من اللينك…</p>';
  const { data, error } = await sb.auth.setSession({ access_token, refresh_token });
  if (error || !data.user) return askStep(errText(error || { message: 'expired' }));
  newStep(data.user.email);
})();
})();
