/* Brand logo grid: alternating switch (Dec 2026).
   The "Brands in our network" stop shows a grid of 8 tiles. When the admin
   list has more brands than that, the extras used to be hidden. Now every
   few seconds half the tiles flip over to the next brands waiting in line,
   in a checkerboard: one beat the "black squares" flip, the next beat the
   "white squares". A brand that flips out goes to the back of the line, so
   every brand comes round in turn.
   It pauses while the grid is off screen, while the pointer is over it and
   while the tab is hidden. With reduced motion there is no flipping: every
   logo is shown in the grid instead. */
(function () {
  'use strict';
  var SLOTS = 8;          // tiles on screen (matches the 4 x 2 grid)
  var BEAT = 2600;        // ms between flips
  var FLIP = 640;         // ms for one flip (half out, half in)

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var section = document.getElementById('brandLogos');
  var group = document.querySelector('#logoMarqueeTrack .logo-marquee-group');
  if (!section || !group) return;

  var started = false;

  function start() {
    var tiles = Array.prototype.slice.call(group.querySelectorAll(':scope > .logo-tile'));
    if (started || !tiles.length) return;
    started = true;

    if (reduce || tiles.length <= SLOTS || !Element.prototype.animate) {
      if (tiles.length > SLOTS) section.classList.add('logos-all');
      return;
    }

    // Everything past the 8 visible tiles waits in a queue of brand markup.
    var queue = tiles.slice(SLOTS).map(function (t) {
      var b = { html: t.innerHTML, title: t.getAttribute('title') || '' };
      t.parentNode.removeChild(t);
      return b;
    });
    var slots = tiles.slice(0, SLOTS);
    section.classList.add('logos-switch');

    function cols() {
      var tpl = getComputedStyle(group).gridTemplateColumns;
      return Math.max(1, tpl ? tpl.split(' ').filter(Boolean).length : 4);
    }

    function swap(tile) {
      var next = queue.shift();
      queue.push({ html: tile.innerHTML, title: tile.getAttribute('title') || '' });
      tile.innerHTML = next.html;
      tile.setAttribute('title', next.title);
      var img = tile.querySelector('img');
      if (img) img.loading = 'eager';
    }

    function flip(tile, delay) {
      var half = FLIP / 2;
      var out = tile.animate(
        [{ transform: 'perspective(700px) rotateX(0deg)', opacity: 1 },
         { transform: 'perspective(700px) rotateX(90deg)', opacity: 0.35 }],
        { duration: half, delay: delay, easing: 'cubic-bezier(.55,0,.85,.35)', fill: 'forwards' });
      out.onfinish = function () {
        swap(tile);
        var back = tile.animate(
          [{ transform: 'perspective(700px) rotateX(-90deg)', opacity: 0.35 },
           { transform: 'perspective(700px) rotateX(0deg)', opacity: 1 }],
          { duration: half, easing: 'cubic-bezier(.15,.65,.45,1)', fill: 'forwards' });
        back.onfinish = function () { out.cancel(); back.cancel(); };
      };
    }

    var parity = 0;
    function beat() {
      var c = cols(), n = 0;
      slots.forEach(function (tile, i) {
        var row = Math.floor(i / c), col = i % c;
        if ((row + col) % 2 === parity && queue.length) flip(tile, (n++) * 70);
      });
      parity = 1 - parity;
    }

    // run only while the grid is on screen, not hovered, and the tab is visible
    var inView = false, hover = false, timer = 0;
    function update() {
      var run = inView && !hover && !document.hidden;
      if (run && !timer) timer = setInterval(beat, BEAT);
      else if (!run && timer) { clearInterval(timer); timer = 0; }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        inView = es[es.length - 1].isIntersecting; update();
      }, { threshold: 0.35 }).observe(group);
    } else { inView = true; }
    group.addEventListener('mouseenter', function () { hover = true; update(); });
    group.addEventListener('mouseleave', function () { hover = false; update(); });
    document.addEventListener('visibilitychange', update);
    update();
  }

  // script.js fills the grid from /api/brands after the page loads
  if (group.querySelector('.logo-tile')) start();
  else {
    var mo = new MutationObserver(function () {
      if (group.querySelector('.logo-tile')) { mo.disconnect(); setTimeout(start, 0); }
    });
    mo.observe(group, { childList: true });
  }
})();
