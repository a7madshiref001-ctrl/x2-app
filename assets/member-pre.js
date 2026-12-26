/* runs in <head>, before the page paints: applies the saved language and theme so nothing flickers */
(() => { try { const d = document.documentElement, l = localStorage.getItem('x2.lang'), t = localStorage.getItem('x2.theme'); if (l === 'ar') { d.lang = 'ar'; d.dir = 'rtl'; } if (t === 'light') { d.dataset.theme = 'light'; } } catch (e) { } })();
