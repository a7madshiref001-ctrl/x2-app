/* Where this copy of X2 keeps its data.
   cloud: null  → everything stays on this device (the public demo).
   cloud: { url, key } → every screen shares one gym through X2's own Supabase project (x2-gym, Frankfurt):
     url = Project URL, key = the publishable key (Supabase > Project Settings > API Keys). It is meant to be public;
     what it can do is limited by supabase/migrations/001_x2_cloud.sql.
   The public demo (github.io/x2-demo) always stays a demo, even when this file is pushed there. */
(function () {
  var LIVE = { url: 'https://njeqatrqyaqtlsyjmwml.supabase.co', key: 'sb_publishable_DHlCYbYgs91iA1SfbwnhSQ_bGikry1T' };
  var demo = /(^|\.)github\.io$/.test(location.hostname) && /^\/x2-demo(\/|$)/.test(location.pathname);
  window.X2_CFG = { cloud: demo ? null : LIVE };
})();
