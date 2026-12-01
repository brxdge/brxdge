/* Floating nav: open/close the drop-down panel. Esc, outside click and any
   link inside it close it again. */
(function () {
  var nav = document.getElementById('navbar'), btn = document.getElementById('navBurger'), menu = document.getElementById('navMenu');
  if (!nav || !btn || !menu) return;
  function set(open) {
    nav.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); set(!nav.classList.contains('menu-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', function (e) { if (nav.classList.contains('menu-open') && !nav.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('menu-open')) { set(false); btn.focus(); }
  });
})();
