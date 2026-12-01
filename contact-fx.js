/* Let's Connect: the live statement (Nov 2026, from the BLR reference).
   Cycles through the four inquiry types with a bar-and-dot sweep that
   covers the old line, then types the new one in with a block cursor.
   The copy is read from the four real option cards, so nothing is invented
   here and editing a card edits the statement. Hovering or focusing a card
   shows that card's statement. Under reduced motion it never cycles or
   types: the text just changes when a card is hovered. */
(function () {
  'use strict';
  var live = document.getElementById('ctLive');
  if (!live) return;
  var label = document.getElementById('ctLabel');
  var idx = document.getElementById('ctIdx');
  var text = document.getElementById('ctText');
  var bars = document.getElementById('ctBars');
  var start = document.getElementById('ctStart');
  var opts = Array.prototype.slice.call(document.querySelectorAll('#contactChooser .contact-option'));
  if (!label || !idx || !text || !bars || !start || !opts.length) return;

  var items = opts.map(function (b) {
    var t = b.querySelector('.contact-option-title');
    var s = b.querySelector('.contact-option-sub');
    return { type: b.getAttribute('data-choose') || (t && t.textContent.trim()) || '', line: (s && s.textContent.trim()) || '', btn: b };
  }).filter(function (x) { return x.type && x.line; });
  if (!items.length) return;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HOLD = 3400, CHAR = 24, ROWS = 3;
  var cur = 0, run = 0, timer = 0, held = false, seen = false, onScreen = false;

  var cursor = document.createElement('span');
  cursor.className = 'ct-cur';
  cursor.setAttribute('aria-hidden', 'true');

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function setMeta(i) {
    label.textContent = items[i].type;
    idx.textContent = pad(i + 1) + ' / ' + pad(items.length);
    start.setAttribute('aria-label', 'Start: ' + items[i].type);
  }
  function wait(ms, token) {
    return new Promise(function (res) { timer = setTimeout(function () { res(token === run); }, ms); });
  }

  // the bars: ROWS lines of segments joined by dots
  function buildBars() {
    bars.textContent = '';
    for (var r = 0; r < ROWS; r++) {
      var row = document.createElement('span');
      row.className = 'ct-bar';
      row.style.setProperty('--r', r);
      for (var k = 0; k < 3; k++) {
        row.appendChild(document.createElement('i'));
        if (k < 2) row.appendChild(document.createElement('b'));
      }
      bars.appendChild(row);
    }
  }
  function sweep(token) {
    return new Promise(function (res) {
      var rows = Array.prototype.slice.call(bars.children);
      if (!rows.length || !rows[0].animate) { res(); return; }
      var done = 0;
      text.classList.add('is-dim');
      rows.forEach(function (row, r) {
        var a = row.animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)', offset: 0.5 }, { clipPath: 'inset(0 0 0 100%)' }],
          { duration: 820, delay: r * 90, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' }
        );
        if (r === 0) a.onfinish = null;
        a.onfinish = function () { if (++done === rows.length) { rows.forEach(function (x) { x.getAnimations().forEach(function (an) { an.cancel(); }); }); res(); } };
      });
      // swap the words while the bars cover them
      setTimeout(function () { if (token === run) { text.textContent = ''; text.appendChild(cursor); } }, 430 + (rows.length - 1) * 90 / 2);
      void token;
    });
  }
  function type(line, token) {
    text.classList.remove('is-dim');
    return new Promise(function (res) {
      var i = 0;
      (function step() {
        if (token !== run) { res(false); return; }
        i++;
        text.textContent = line.slice(0, i);
        text.appendChild(cursor);
        if (i >= line.length) { res(true); return; }
        timer = setTimeout(step, CHAR + (Math.random() * 18 | 0));
      })();
    });
  }

  function showNow(i) {
    run++; clearTimeout(timer);
    cur = i; setMeta(i);
    text.classList.remove('is-dim');
    text.textContent = items[i].line;
    Array.prototype.forEach.call(bars.children, function (r) { r.getAnimations().forEach(function (a) { a.cancel(); }); });
  }

  function loop() {
    var token = ++run;
    clearTimeout(timer);
    (async function () {
      var first = !seen;
      seen = true;
      if (first) {
        text.textContent = ''; text.appendChild(cursor);
        if (!(await wait(250, token))) return;
        if (!(await type(items[cur].line, token))) return;
      }
      while (token === run) {
        if (!(await wait(HOLD, token))) return;
        var nx = (cur + 1) % items.length;
        await sweep(token);
        if (token !== run) return;
        cur = nx; setMeta(nx);
        if (!(await type(items[nx].line, token))) return;
      }
    })();
  }
  function stop() { run++; clearTimeout(timer); }

  buildBars();
  setMeta(0);
  text.textContent = items[0].line;

  // opens the form for the type on screen
  start.addEventListener('click', function () { items[cur].btn.click(); });

  // pointing at a card shows its statement
  items.forEach(function (it, i) {
    function on() { held = true; if (reduce || seen || true) { showNow(i); } }
    function off() { held = false; if (!reduce && onScreen) { seen = true; resume(); } }
    it.btn.addEventListener('mouseenter', on);
    it.btn.addEventListener('focus', on);
    it.btn.addEventListener('mouseleave', off);
    it.btn.addEventListener('blur', off);
  });
  function resume() {
    // keep what is shown, then carry on from it
    var token = ++run;
    clearTimeout(timer);
    text.textContent = items[cur].line;
    (async function () {
      while (token === run) {
        if (!(await wait(HOLD, token))) return;
        var nx = (cur + 1) % items.length;
        await sweep(token);
        if (token !== run) return;
        cur = nx; setMeta(nx);
        if (!(await type(items[nx].line, token))) return;
      }
    })();
  }

  // while the form is open the statement and START have nothing to do
  var chooser = document.getElementById('contactChooser');
  if (chooser && window.MutationObserver) {
    new MutationObserver(function () {
      var off = chooser.style.display === 'none';
      live.classList.toggle('is-off', off);
      if (off) { held = true; stop(); }
      else { held = false; if (!reduce && onScreen) { if (seen) resume(); else loop(); } }
    }).observe(chooser, { attributes: true, attributeFilter: ['style'] });
  }

  if (reduce || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      onScreen = e.isIntersecting;
      if (held) return;
      if (e.isIntersecting && !document.hidden) { if (seen) resume(); else loop(); } else stop();
    });
  }, { threshold: 0.4 }).observe(live);
  document.addEventListener('visibilitychange', function () {
    if (held) return;
    if (document.hidden) stop(); else if (onScreen) { if (seen) resume(); else loop(); }
  });
})();
