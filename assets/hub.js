/* Landing page: the live copy (connected to X2's server) drops the demo labels. */
(function () {
  if (!(window.X2_CFG && window.X2_CFG.cloud)) return;
  document.querySelectorAll('[data-demo-only]').forEach(function (e) { e.remove(); });
  var n = document.querySelector('[data-demo-note]'); if (n) n.textContent = 'X2 GYM';
})();
