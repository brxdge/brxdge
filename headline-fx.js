/* Headline text effect (Nov 2026, from the BLR reference): when a marked
   heading comes into view, a row of silver bars and dots sweeps across each
   of its lines, and as it clears the heading is typed in with a block
   cursor. Mark a heading with data-fx="type". The words keep their final
   layout from the start (each letter is only hidden), so nothing reflows
   while typing. The cursor is a zero-width marker, for the same reason.
   Reduced motion, or no IntersectionObserver: the heading stays as plain text. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-fx="type"]'));
  if (!els.length || reduce || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  els.forEach(function (h) {
    var full = h.textContent.replace(/\s+/g, ' ').trim();
    h.setAttribute('aria-label', full);
    h.textContent = '';
    var chars = [];
    full.split(' ').forEach(function (w, wi, all) {
      var word = document.createElement('span');
      word.className = 'fx-w';
      word.setAttribute('aria-hidden', 'true');
      w.split('').forEach(function (ch) {
        var c = document.createElement('span');
        c.className = 'fx-c';
        c.textContent = ch;
        word.appendChild(c); chars.push(c);
      });
      h.appendChild(word);
      if (wi < all.length - 1) h.appendChild(document.createTextNode(' '));
    });
    var bars = document.createElement('span');
    bars.className = 'fx-bars'; bars.setAttribute('aria-hidden', 'true');
    var cursor = document.createElement('span');
    cursor.className = 'fx-cur'; cursor.setAttribute('aria-hidden', 'true');
    h.appendChild(bars);
    h.classList.add('fx-ready');

    var run = 0, timer = 0;
    function lines() {
      // one entry per visual line: its top, height and left/right edge
      var hb = h.getBoundingClientRect(), out = [];
      Array.prototype.forEach.call(h.querySelectorAll('.fx-w'), function (w) {
        var r = w.getBoundingClientRect();
        var l = out.filter(function (o) { return Math.abs(o.top - (r.top - hb.top)) < r.height * 0.5; })[0];
        if (!l) { l = { top: r.top - hb.top, h: r.height, x0: r.left - hb.left, x1: r.right - hb.left }; out.push(l); }
        l.x0 = Math.min(l.x0, r.left - hb.left); l.x1 = Math.max(l.x1, r.right - hb.left);
      });
      return out;
    }
    function build() {
      bars.textContent = '';
      return lines().map(function (l) {
        var row = document.createElement('span');
        row.className = 'fx-bar';
        var bh = l.h * 0.62;
        row.style.cssText = 'left:' + l.x0 + 'px;width:' + (l.x1 - l.x0) + 'px;top:' + (l.top + (l.h - bh) / 2) + 'px;height:' + bh + 'px';
        for (var k = 0; k < 3; k++) {
          row.appendChild(document.createElement('i'));
          if (k < 2) row.appendChild(document.createElement('b'));
        }
        bars.appendChild(row); return row;
      });
    }
    function reset() {
      run++; clearTimeout(timer);
      chars.forEach(function (c) { c.classList.remove('on'); });
      if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
      bars.textContent = '';
    }
    function play() {
      var token = ++run; clearTimeout(timer);
      chars.forEach(function (c) { c.classList.remove('on'); });
      var rows = build();
      rows.forEach(function (row, i) {
        row.animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)', offset: 0.5 }, { clipPath: 'inset(0 0 0 100%)' }],
          { duration: 900, delay: i * 110, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' });
      });
      var i = 0;
      timer = setTimeout(function step() {
        if (token !== run) return;
        if (i < chars.length) {
          chars[i].classList.add('on');
          chars[i].parentNode.insertBefore(cursor, chars[i].nextSibling);
          i++;
          timer = setTimeout(step, chars[i - 1].textContent === ' ' ? 0 : 42);
        } else {
          // finished: let the cursor blink a moment, then take it away
          timer = setTimeout(function () { if (token === run && cursor.parentNode) cursor.parentNode.removeChild(cursor); }, 1600);
        }
      }, 430 + (rows.length - 1) * 55);
    }

    var inView = false;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !inView) { inView = true; play(); }
        else if (!e.isIntersecting && inView) { inView = false; reset(); }
      });
    }, { threshold: 0.6 }).observe(h);
    // a resize changes the line breaks, so show the finished heading rather than a stale sweep
    var rt; window.addEventListener('resize', function () {
      clearTimeout(rt); rt = setTimeout(function () {
        if (!inView) return; run++; clearTimeout(timer); bars.textContent = '';
        chars.forEach(function (c) { c.classList.add('on'); });
        if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
      }, 200);
    });
  });
})();
