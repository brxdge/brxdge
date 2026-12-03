/* Headline fade-in (Dec 2026): headings marked data-fx="type" fade in
   when they scroll into view, and fade back out once they leave it, so
   they fade in again on the next pass. (This used to be a bar sweep plus
   a typed-in effect with a block cursor; that was replaced with a plain
   fade.) Reduced motion, or no IntersectionObserver: the heading is just
   shown as plain text. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-fx="type"]'));
  if (!els.length || reduce || !('IntersectionObserver' in window)) return;

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      e.target.classList.toggle('fx-in', e.isIntersecting);
    });
  }, { threshold: 0.6 });

  els.forEach(function (h) {
    h.classList.add('fx-ready');
    io.observe(h);
  });
})();
