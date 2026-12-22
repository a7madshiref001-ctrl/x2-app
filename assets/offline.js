/* X2 offline: asks the browser to keep this page on the device (sw.js), so it opens without internet next time.
   Live copy only; the public demo is left alone. N.cloud's panel shows the result as "Opens offline". */
(() => {
'use strict';
if (!(window.X2_CFG && window.X2_CFG.cloud) || !('serviceWorker' in navigator) || !window.isSecureContext) return;
const page = location.pathname.split('/').pop() || 'index.html';
const st = window.X2_OFFLINE = { ready: false, err: '' };
const keep = async () => {
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.onLine) { st.ready = !!navigator.serviceWorker.controller; return; }
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { st.ready = !!e.data.ok; st.err = e.data.err || ''; if (st.err) console.warn('offline copy', st.err); };
    reg.active.postMessage({ t: 'keep', page }, [ch.port2]);
    // ask the browser not to clear this device's data when space runs low
    if (page !== 'index.html' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  } catch (e) { st.err = e.message; console.warn('offline copy', e); }
};
if (document.readyState === 'complete') keep(); else addEventListener('load', keep);
addEventListener('online', () => { if (!st.ready) keep(); });
})();
