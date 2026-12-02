/*
 * Phipps class calendar, website version.
 *
 * The Squarespace page holds only:
 *   <div id="phipps-classes"></div>
 *   <script src="https://<github pages address>/classes.js"></script>
 *
 * This small loader adds the styles (classes.css) and the page code
 * (classes-app.js). Both are fetched fresh every time, so a change to either
 * shows at once; this file itself may be cached by browsers for a few minutes.
 * The class list comes live from Jackrabbit when the page opens.
 */
(function () {
  var script = document.currentScript;
  var BASE = script ? script.src.replace(/[^/]*$/, '') : '';
  var root = document.getElementById('phipps-classes');
  if (!root || root.dataset.started) return;
  root.dataset.started = '1';
  var v = Date.now();

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = BASE + 'classes.css?v=' + v;
  document.head.appendChild(css);
  root.innerHTML = '<p style="text-align:center;padding:48px 0;color:#5E5755">Loading classes…</p>';

  var s = document.createElement('script');
  s.src = BASE + 'classes-app.js?v=' + v;
  s.onerror = function () {
    root.innerHTML = '<p style="text-align:center;padding:48px 0">The class list did not load. Please refresh the page, or call the Phipps at 715-386-2305.</p>';
  };
  document.head.appendChild(s);
})();
