/* =========================================================================
   BRXDGE — SIDEWAYS HOMEPAGE
   Turns index.html's sections into one horizontal journey (see the
   .sw-journey markup and sideways.css). Loaded right after script.js, only
   on index.html.

   Desktop (>820px): the mouse wheel, sideways trackpad swipes and the
   arrow / Page / Home / End keys move along the track with smoothing.
   A section (or form, list) that is taller than the screen scrolls up and
   down first, then the page carries on sideways.
   Phones (≤820px): native sideways swipe with one-section snapping; each
   section scrolls up and down on its own. A mouse can drag sideways too.

   script.js calls window.brxSideways.jumpTo(id) from scrollToSection()
   and the clean-URL landing code, so nav links, /about-style URLs and the
   "Build your campaign" style CTAs all move sideways to the right place.
   ========================================================================= */
(function () {
  'use strict';

  const root = document.documentElement;
  const journey = document.getElementById('swJourney');
  const track = document.getElementById('swTrack');
  const rail = document.getElementById('swRail');
  if (!root.classList.contains('sw') || !journey || !track || !rail) return;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const mq = window.matchMedia('(max-width: 820px)');
  const rmq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mobile = mq.matches;
  let reduce = rmq.matches;

  /* ---------------------------------------------------------------- state */
  let chapters = [];          // visible .sw-chapter elements, in order
  let lefts = [], rights = [], stops = [];
  let vw = 0, maxX = 0, measured = false;

  // Distance from el to an ancestor along the offsetParent chain.
  function offsetIn(el, ancestor, prop) {
    let v = 0, n = el;
    while (n && n !== ancestor) { v += n[prop]; n = n.offsetParent; }
    return v;
  }
  // The pinned heading of a wide stop (its width is how far a sub-section
  // must sit from the left edge to land right beside it).
  function headOf(chapter) {
    return chapter.querySelector(':scope > .sw-head') || chapter.querySelector('.category-head');
  }
  // Track position that puts sub-section `el` right next to the pinned heading.
  function subX(el, chapter) {
    const head = headOf(chapter);
    return offsetIn(el, track, 'offsetLeft') - (head ? head.offsetWidth : 0);
  }

  function measure() {
    chapters = $$('.sw-chapter', track).filter((c) => c.offsetWidth > 0);
    vw = journey.clientWidth;
    maxX = Math.max(0, journey.scrollWidth - vw);
    lefts = chapters.map((c) => c.offsetLeft);
    rights = chapters.map((c) => c.offsetLeft + c.offsetWidth);
    const s = [];
    chapters.forEach((c, i) => {
      s.push(Math.min(lefts[i], maxX));
      // A section wider than the screen gets a second stop showing its end.
      if (!mobile && rights[i] - vw - lefts[i] > 40) s.push(Math.min(rights[i] - vw, maxX));
      // ...and one per marked sub-section (Brands / Pages / Talent,
      // Manifesto / Team) so the arrow keys and rail arrows visit each.
      if (!mobile && c.classList.contains('sw-chapter--wide')) {
        $$('[data-sw-stop]', c).forEach((el) => {
          if (el.offsetWidth) s.push(Math.min(Math.max(subX(el, c), lefts[i]), rights[i] - vw, maxX));
        });
      }
    });
    if (!mobile) s.push(maxX);
    const sorted = s.map((v) => Math.round(v)).sort((a, b) => a - b);
    stops = sorted.filter((v, k) => k === 0 || v - sorted[k - 1] > 30);   // drop near-duplicates
    measured = true;
  }

  // A section counts as "the one you're in" once its left edge passes this
  // fraction of the screen (the strip's bridge uses the same rule).
  const probeK = () => (mobile ? 0.5 : 0.42);
  function indexAt(x) {
    const probe = x + vw * probeK();
    let idx = 0;
    for (let i = 0; i < chapters.length; i++) if (lefts[i] <= probe) idx = i;
    return idx;
  }

  /* --------------------------------------------- desktop smoothing engine */
  let target = 0, current = 0, raf = 0, lastSet = 0, tween = null, lastT = 0;
  const clampX = (x) => Math.max(0, Math.min(maxX, x));

  function write(x) { lastSet = Math.round(x); journey.scrollLeft = lastSet; }

  function loop(t) {
    raf = 0;
    const dt = lastT ? Math.min(64, t - lastT) : 16.7;
    lastT = t;
    if (tween) {
      const p = Math.min(1, (t - tween.t0) / tween.dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      current = tween.from + (tween.to - tween.from) * e;
      write(current);
      if (p < 1) raf = requestAnimationFrame(loop);
      else { tween = null; target = current; lastT = 0; }
      return;
    }
    const d = target - current;
    if (Math.abs(d) < 0.5) { current = target; write(current); lastT = 0; return; }
    current += d * (1 - Math.pow(1 - 0.14, dt / 16.7));
    write(current);
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  // script.js only starts the "What we do" typewriter after a real
  // wheel/touch/key scroll. Moving with the rail, nav links or the arrow
  // keys is the visitor scrolling too, so tell it once (a no-op wheel event
  // the engine itself ignores).
  let toldScrolled = false, synthetic = false;
  function markUserScrolled() {
    if (toldScrolled) return;
    toldScrolled = true;
    synthetic = true;
    try { window.dispatchEvent(new WheelEvent('wheel', { deltaY: 0 })); } catch (err) { /* old browser */ }
    synthetic = false;
  }

  function goTo(x, instant) {
    markUserScrolled();
    if (!measured) measure();
    x = clampX(x);
    if (mobile) { journey.scrollTo({ left: x, behavior: (reduce || instant) ? 'auto' : 'smooth' }); return; }
    if (reduce || instant) { tween = null; target = current = x; write(x); return; }
    tween = { from: current, to: x, t0: performance.now(), dur: Math.min(1400, 520 + Math.abs(x - current) * 0.11) };
    target = x;
    kick();
  }

  function nudge(delta) {
    markUserScrolled();
    if (tween) { tween = null; target = current; }
    target = clampX(target + delta);
    if (reduce) { current = target; write(current); return; }
    kick();
  }

  // Phones: a section you jump to (bar, list, link, arrows) starts at its top.
  function toTop(i) {
    if (mobile && chapters[i]) chapters[i].scrollTo({ top: 0, behavior: 'auto' });
  }

  function step(dir) {
    if (!measured) measure();
    const x = mobile ? journey.scrollLeft : target;
    let to;
    if (dir > 0) { to = stops.find((s) => s > x + 4); if (to === undefined) to = maxX; }
    else { to = 0; for (let i = stops.length - 1; i >= 0; i--) { if (stops[i] < x - 4) { to = stops[i]; break; } } }
    toTop(lefts.indexOf(to));
    goTo(to);
  }

  // Public: move to the section holding element #id. Returns false when the
  // id isn't on this track, so callers can fall back to their old behavior.
  function jumpTo(id, opts) {
    const el = document.getElementById(id);
    if (!el || !track.contains(el)) return false;
    if (!measured) measure();
    const chapter = el.classList.contains('sw-chapter') ? el : el.closest('.sw-chapter');
    const instant = !!(opts && opts.instant);
    // A marked sub-section (e.g. #for-pages, #team): land on it, not just
    // on the start of the stop that holds it.
    if (chapter && chapter !== el && el.hasAttribute('data-sw-stop') && chapter.offsetWidth > 0) {
      const ci = chapters.indexOf(chapter);
      if (mobile) {
        goTo(lefts[ci], instant);
        const nav = document.querySelector('.navbar');
        const top = offsetIn(el, chapter, 'offsetTop') - ((nav ? nav.offsetHeight : 60) + 14);
        chapter.scrollTo({ top: Math.max(0, top), behavior: (instant || reduce) ? 'auto' : 'smooth' });
      } else {
        goTo(Math.min(Math.max(subX(el, chapter), lefts[ci]), rights[ci] - vw), instant);
      }
      return true;
    }
    let x;
    if (chapter && chapter.offsetWidth > 0) x = chapter.offsetLeft;
    else {
      // Something outside a chapter (e.g. the footer): bring its left edge in.
      let n = el, left = 0;
      while (n && n !== track) { left += n.offsetLeft; n = n.offsetParent; }
      x = left;
    }
    if (mobile && chapter) chapter.scrollTo({ top: 0, behavior: 'auto' });
    goTo(x, instant);
    return true;
  }

  // Something other than the engine moved the track (touch swipe, tabbing
  // into a field in another section, find-in-page): follow it.
  journey.addEventListener('scroll', () => {
    if (!mobile && !drag && Math.abs(journey.scrollLeft - lastSet) > 2) {
      tween = null;
      current = target = lastSet = journey.scrollLeft;
    }
    scheduleUI();
  }, { passive: true });

  /* ------------------------------------------- is something else on top? */
  const OVERLAY_SEL = '.modal-overlay.show, .mediakit-overlay.show, .faq-panel.open, .sw-sheet.open';
  function blocked() {
    const loader = document.getElementById('loader');
    if (loader && loader.style.display !== 'none') return true;
    if (document.body.style.overflow === 'hidden') return true;   // setBodyScrollLocked()
    return !!document.querySelector(OVERLAY_SEL);
  }

  /* ------------------------------------------------- wheel and trackpad */
  let wheelAcc = 0, wheelLock = false, wheelIdle = 0, innerUntil = 0;
  function canScrollY(el, dy) {
    while (el && el !== journey && el.nodeType === 1) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 && Math.ceil(el.scrollTop + el.clientHeight) < el.scrollHeight - 1) return true;
        if (dy < 0 && el.scrollTop > 0) return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  window.addEventListener('wheel', (e) => {
    if (synthetic || e.ctrlKey) return;                          // our own signal / pinch zoom
    const t = e.target;
    if (t && t.closest && t.closest('.modal-overlay, .mediakit-overlay, .faq-panel, .sw-sheet, #loader')) return;
    if (blocked()) return;
    if (!measured) measure();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vw : 1;
    const dx = e.deltaX * k, dy = e.deltaY * k;
    const vertical = Math.abs(dy) >= Math.abs(dx);
    const now = performance.now();
    if (vertical && canScrollY(t, dy)) { innerUntil = now + 260; return; }       // tall form/list first
    if (vertical && now < innerUntil) { e.preventDefault(); innerUntil = now + 120; return; } // leftover momentum
    if (mobile) {
      // One direction per gesture (client revision, Nov 2026): up/down only
      // ever scrolls inside a section; a sideways trackpad swipe moves one
      // whole section, however long its momentum runs.
      if (vertical) return;
      e.preventDefault();
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => { wheelLock = false; wheelAcc = 0; }, 200);
      if (wheelLock) return;
      wheelAcc += dx;
      if (Math.abs(wheelAcc) > 36) { wheelLock = true; glideTo(neighbour(journey.scrollLeft, Math.sign(wheelAcc))); wheelAcc = 0; }
      return;
    }
    e.preventDefault();
    nudge(vertical ? dy : dx);
  }, { passive: false });

  /* ------------------------------------------------------------ keyboard */
  window.addEventListener('keydown', (e) => {
    const sheetOpen = sheet && sheet.classList.contains('open');
    if (sheetOpen && e.key === 'Escape') { closeSheet(); return; }
    if (blocked()) {
      // An overlay (Our Story, FAQ, a popup) is open but focus may still sit
      // on the button that opened it, inside the track — stop the browser's
      // own arrow-key scrolling from nudging the homepage behind it.
      const nav = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
      const a = document.activeElement;
      if (nav.indexOf(e.key) !== -1 && a && journey.contains(a) && !(a.closest && a.closest('input, textarea, select'))) e.preventDefault();
      return;
    }
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    let dir = 0;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': dir = 1; break;
      case 'ArrowLeft': case 'PageUp': dir = -1; break;
      case 'ArrowDown': case 'ArrowUp':
        if (mobile) return;                                       // sections scroll vertically on phones
        if (t && t.closest && canScrollY(document.activeElement, e.key === 'ArrowDown' ? 1 : -1)) return;
        dir = e.key === 'ArrowDown' ? 1 : -1; break;
      case ' ':
        if (t && t.closest && t.closest('button, a, [role="button"], [tabindex]')) return;
        dir = e.shiftKey ? -1 : 1; break;
      case 'Home': e.preventDefault(); goTo(0); return;
      case 'End': e.preventDefault(); goTo(maxX); return;
      default: return;
    }
    e.preventDefault();
    step(dir);
  });

  /* ------------------------------ phones: each swipe goes ONE way only
     Client revision, Nov 2026 ("there's horizontal scroll then eventually
     vertical"): on iPhones a slightly diagonal swipe moved the page
     sideways AND scrolled the section, then snapped. Now the browser never
     pans sideways by itself (touch-action: pan-y in sideways.css) and each
     swipe picks one direction from its first few pixels:
       mostly sideways -> the page follows the finger, then glides to the
                          next/previous section (no up/down while it does)
       mostly up/down  -> the section scrolls; nothing moves sideways */
  // Where a swipe can land: each section's start, and the footer at the end.
  function snapPoints() {
    const pts = lefts.map((l) => Math.min(l, maxX));
    if (!pts.length || maxX - pts[pts.length - 1] > 30) pts.push(maxX);
    return pts;
  }
  function nearestIndex(x) {
    const pts = snapPoints();
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(p - x) < Math.abs(pts[best] - x)) best = i; });
    return best;
  }
  function neighbour(x, dir) {
    const pts = snapPoints();
    return pts[Math.max(0, Math.min(pts.length - 1, nearestIndex(x) + dir))];
  }
  // Snapping is paused while the page glides, then restored once it has
  // landed exactly on a section (so nothing re-snaps with a jump).
  let glideTimer = 0;
  function glideTo(x) {
    markUserScrolled();
    journey.classList.add('is-dragging');
    journey.scrollTo({ left: x, behavior: reduce ? 'auto' : 'smooth' });
    clearInterval(glideTimer);
    const t0 = performance.now();
    glideTimer = setInterval(() => {
      if (Math.abs(journey.scrollLeft - x) < 1 || performance.now() - t0 > 1200) {
        clearInterval(glideTimer);
        if (!swipe || swipe.axis !== 'x') journey.classList.remove('is-dragging');
      }
    }, 50);
  }
  let swipe = null;
  journey.addEventListener('touchstart', (e) => {
    if (!mobile || e.touches.length !== 1 || blocked()) { swipe = null; return; }
    const tp = e.touches[0], now = performance.now();
    swipe = { x: tp.clientX, y: tp.clientY, left: journey.scrollLeft, axis: '', lastX: tp.clientX, lastT: now, v: 0 };
  }, { passive: true });
  journey.addEventListener('touchmove', (e) => {
    if (!swipe) return;
    if (e.touches.length !== 1) { swipe = null; return; }             // pinch zoom: hands off
    const tp = e.touches[0];
    const dx = tp.clientX - swipe.x, dy = tp.clientY - swipe.y;
    if (!swipe.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (swipe.axis === 'x') {
        clearInterval(glideTimer);
        journey.classList.add('is-dragging');
        swipe.left = journey.scrollLeft;                                 // pick up mid-glide
        swipe.x = tp.clientX;
      }
    }
    if (swipe.axis !== 'x') return;
    if (e.cancelable) e.preventDefault();                                // no up/down during it
    journey.scrollLeft = Math.max(0, Math.min(maxX, swipe.left - (tp.clientX - swipe.x)));
    const now = performance.now(), dt = now - swipe.lastT;
    if (dt > 0) { swipe.v = 0.7 * ((tp.clientX - swipe.lastX) / dt) + 0.3 * swipe.v; swipe.lastX = tp.clientX; swipe.lastT = now; }
  }, { passive: false });
  const endSwipe = (e) => {
    const sw = swipe; swipe = null;
    if (!sw || sw.axis !== 'x') return;
    const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : sw.lastX;
    const dx = endX - sw.x;
    const from = nearestIndex(sw.left);
    // a fifth of the screen, or a quick flick, moves one section
    const flick = Math.abs(sw.v) > 0.35 && Math.sign(sw.v) === Math.sign(dx);
    const dir = (Math.abs(dx) > vw * 0.2 || flick) ? (dx < 0 ? 1 : -1) : 0;
    const pts = snapPoints();
    glideTo(pts[Math.max(0, Math.min(pts.length - 1, from + dir))]);
  };
  journey.addEventListener('touchend', endSwipe);
  journey.addEventListener('touchcancel', endSwipe);

  /* ---------------------------- mouse drag on the phone layout (testing,
     small laptop windows); real touch swipes are handled natively. */
  let drag = null, suppressClickUntil = 0;
  journey.addEventListener('pointerdown', (e) => {
    if (!mobile || e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('input, textarea, select, label, .brands-marquee, .logo-marquee')) return;
    drag = { x: e.clientX, left: journey.scrollLeft, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; journey.classList.add('is-dragging'); }
    if (drag.moved) journey.scrollLeft = drag.left - dx;
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    suppressClickUntil = performance.now() + 80;
    const dx = e.clientX - d.x;
    const from = indexAt(d.left);
    const dir = Math.abs(dx) > vw * 0.12 ? (dx < 0 ? 1 : -1) : 0;
    const i = Math.max(0, Math.min(chapters.length - 1, from + dir));
    journey.scrollTo({ left: lefts[i], behavior: reduce ? 'auto' : 'smooth' });
    const done = () => journey.classList.remove('is-dragging');
    if ('onscrollend' in window) journey.addEventListener('scrollend', done, { once: true });
    setTimeout(done, 700);
  });
  window.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---------------------------------------- the strip: arches and sheet */
  const railDots = $('#swRailDots'), sheet = $('#swSheet'), sheetList = $('#swSheetList');
  const railName = $('#swRailName'), railNow = $('#swRailNow'), railMap = $('#swRailMap');
  const railBridge = $('#swRailBridge'), railHere = $('#swRailHere');
  const railNext = $('#swRailNext'), railNextK = $('#swRailNextK'), railNextT = $('#swRailNextT');
  let dotLis = [], sheetBtns = [], builtFor = '';

  function buildRail() {
    const key = chapters.map((c) => c.id).join('|');
    if (key === builtFor) return;
    builtFor = key;
    railDots.innerHTML = ''; sheetList.innerHTML = '';
    chapters.forEach((c, i) => {
      const title = c.getAttribute('data-sw-title') || '';
      // one invisible hit area per arch (sized in buildBridge)
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sw-rail-dot'; b.dataset.swGoto = String(i);
      b.setAttribute('aria-label', 'Go to ' + title);
      const tip = document.createElement('span'); tip.className = 'sw-rail-tip'; tip.textContent = title;
      b.appendChild(tip); li.appendChild(b); railDots.appendChild(li);
      const sli = document.createElement('li');
      const sb = document.createElement('button');
      sb.type = 'button'; sb.dataset.swGoto = String(i);
      sb.innerHTML = '<span class="n"></span><span class="t"></span>';
      sb.firstChild.textContent = pad(i + 1); sb.lastChild.textContent = title;
      sli.appendChild(sb); sheetList.appendChild(sli);
    });
    dotLis = $$('li', railDots); sheetBtns = $$('button', sheetList);
    shownIdx = -1;
  }

  /* The strip's bridge: one arch per section. An arch's length is the
     stretch of scrolling during which that section is "the one you're in"
     (same rule as indexAt), so the marker crosses into the next arch at the
     moment the name on the left changes. */
  let mapW = 0;
  function buildBridge() {
    if (!railBridge || !railMap || !chapters.length) return;
    const W = Math.round(railMap.clientWidth);
    if (!W) return;
    mapW = W;
    const H = mobile ? 16 : 26, deck = mobile ? 11 : 18, rise = mobile ? 5 : 8;
    const total = maxX || 1, k = probeK() * vw;
    const xs = chapters.map((c, i) => (i === 0 ? 0 : Math.round(Math.min(1, Math.max(0, (lefts[i] - k) / total)) * W)));
    xs.push(W);
    let arch = '', hang = '', towers = '';
    for (let i = 0; i < chapters.length; i++) {
      const x0 = xs[i], x1 = xs[i + 1], w = x1 - x0;
      const li = dotLis[i];
      if (li) { li.style.left = x0 + 'px'; li.style.width = Math.max(0, w) + 'px'; }
      if (w < 3) continue;
      const h = Math.min(rise, Math.max(2.5, w * 0.14)), mx = (x0 + x1) / 2;
      arch += 'M' + (x0 + 1) + ' ' + deck + 'Q' + mx + ' ' + (deck - 2 * h) + ' ' + (x1 - 1) + ' ' + deck;
      for (let x = x0 + 7; x < x1 - 4; x += 7) {
        const t = (x - x0) / w;
        hang += 'M' + x + ' ' + (deck - 4 * h * t * (1 - t)).toFixed(1) + 'V' + deck;
      }
      towers += 'M' + (x0 + 0.5) + ' ' + (deck - 5) + 'V' + (deck + 4);
    }
    towers += 'M' + (W - 0.5) + ' ' + (deck - 5) + 'V' + (deck + 4);
    const paths = '<path class="swb-hang" d="' + hang + '"/><path class="swb-arch" d="' + arch + '"/>' +
      '<path class="swb-deck" d="M0 ' + deck + 'H' + W + '"/><path class="swb-tower" d="' + towers + '"/>';
    railBridge.setAttribute('width', W);
    railBridge.setAttribute('height', H);
    railBridge.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    railBridge.innerHTML =
      '<defs><linearGradient id="swRailChrome" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="' + Math.max(160, W / 3) + '" y2="0" spreadMethod="repeat">' +
      '<stop offset="0" style="stop-color:var(--sw-c1)"/><stop offset=".3" style="stop-color:var(--sw-c2)"/>' +
      '<stop offset=".55" style="stop-color:var(--sw-c3)"/><stop offset=".8" style="stop-color:var(--sw-c2)"/>' +
      '<stop offset="1" style="stop-color:var(--sw-c1)"/></linearGradient>' +
      '<clipPath id="swRailClip"><rect id="swRailLit" x="0" y="0" width="0" height="' + H + '"/></clipPath></defs>' +
      '<g class="swb-base">' + paths + '</g><g class="swb-lit" clip-path="url(#swRailClip)">' + paths + '</g>';
    railMap.style.setProperty('--sw-deck', deck + 'px');
    shownIdx = -1;
  }

  let shownIdx = -1, uiQueued = false;
  function scheduleUI() { if (!uiQueued) { uiQueued = true; requestAnimationFrame(updateUI); } }
  function updateUI() {
    uiQueued = false;
    if (!chapters.length) return;
    const x = journey.scrollLeft;
    const idx = indexAt(x);
    // how far along the bridge you are
    const along = (maxX ? Math.min(1, Math.max(0, x / maxX)) : 0) * mapW;
    const lit = document.getElementById('swRailLit');
    if (lit) lit.setAttribute('width', along.toFixed(1));
    if (railHere) railHere.style.transform = 'translateX(' + along.toFixed(1) + 'px)';
    if (idx !== shownIdx) {
      shownIdx = idx;
      const c = chapters[idx];
      railName.textContent = c.getAttribute('data-sw-title') || '';
      dotLis.forEach((li, i) => {
        li.classList.toggle('is-active', i === idx);
        li.classList.toggle('is-past', i < idx);
        li.firstChild.setAttribute('aria-current', i === idx ? 'step' : 'false');
      });
      sheetBtns.forEach((b, i) => b.setAttribute('aria-current', i === idx ? 'step' : 'false'));
      // Next names the section it goes to; the last one offers the start.
      if (railNext) {
        const nextC = chapters[idx + 1];
        railNext.dataset.swGoto = nextC ? String(idx + 1) : '0';
        railNext.classList.toggle('is-end', !nextC);
        railNextK.textContent = nextC ? 'Next' : 'Back to';
        railNextT.textContent = nextC ? (nextC.getAttribute('data-sw-title') || '') : 'the start';
        railNext.setAttribute('aria-label', nextC ? 'Next section: ' + railNextT.textContent : 'Back to the start');
      }
      // nav highlight: which top-nav link points at this section
      $$('.navbar a[data-sw-nav]').forEach((a) => a.classList.toggle('sw-nav-active', a.dataset.swNav === c.id));
      document.documentElement.classList.toggle('sw-on-hero', c.id === 'home' || c.id === 'categories' || c.id === 'contact');
    }
    for (const el of $$('.sw-chapter, .sw-connector', track)) {
      if (!el.offsetWidth) continue;
      const l = el.offsetLeft - x, r = l + el.offsetWidth;
      const vis = r > vw * 0.1 && l < vw * 0.9;
      el.classList.toggle('sw-in-view', vis);
    }
    updateAudience();
    updateDepth();
    updateReels();
    syncVideos();
  }


  /* ------------------------------------------------------------- videos
     Clips load and play only while their section is on screen, always
     muted and looping; with reduced motion they stay on their poster. */
  const vids = $$('video.sw-vid', track).map((v) => ({ v, ch: v.closest('.sw-chapter'), on: false }));
  const vidSeen = (v) => { const r = v.getBoundingClientRect(); return r.right > 0 && r.left < vw && r.bottom > 0 && r.top < window.innerHeight; };
  function syncVideos() {
    for (const it of vids) {
      const want = !reduce && !document.hidden && it.ch && it.ch.classList.contains('sw-in-view') && vidSeen(it.v);
      if (want === it.on) continue;
      it.on = want;
      const v = it.v;
      if (want) {
        if (!v.getAttribute('src') && v.dataset.src) { v.src = v.dataset.src; v.preload = 'auto'; }
        const pr = v.play(); if (pr && pr.catch) pr.catch(() => { it.on = false; });
      } else v.pause();
    }
  }
  document.addEventListener('visibilitychange', syncVideos);

  /* ------------------------- which audience card matches what's on screen */
  const audChapter = document.getElementById('sw-who');
  const audCards = $$('.sw-aud-card');
  function updateAudience() {
    if (!audChapter || !audCards.length) return;
    const secs = audCards.map((c) => document.getElementById(c.dataset.swSub));
    let active = 0;
    if (mobile) {
      const line = window.innerHeight * 0.45;
      secs.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top <= line) active = i; });
    } else {
      const head = headOf(audChapter);
      const edge = (head ? head.getBoundingClientRect().right : 0) + 80;
      secs.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().left <= edge) active = i; });
    }
    audCards.forEach((c, i) => {
      c.classList.toggle('is-active', i === active);
      if (i === active) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    updateCrossing();
  }

  /* ------------- the four steps of each audience light up one by one
     As a section slides in, --cross runs 0 → 1 (it also brings the photo
     from black and white into colour) and the step cards light in turn;
     on phones each card lights as it scrolls into view. */
  const crosses = $$('.sw-aud-sec').map((sec) => {
    const ol = sec.querySelector('.sw-steps');
    return ol ? { sec, ol, lis: $$(':scope > li', ol), p: -1, lit: '' } : null;
  }).filter(Boolean);

  function updateCrossing() {
    if (!crosses.length) return;
    const head = audChapter ? headOf(audChapter) : null;
    const edge = head ? head.offsetWidth : 0;
    const vh = window.innerHeight;
    for (const c of crosses) {
      let p = 1;
      if (!reduce && !mobile) {
        // starts once a quarter of the section is in view and lands as the
        // section reaches its stop
        const left = c.sec.getBoundingClientRect().left;
        const start = edge + (vw - edge) * 0.75;
        p = Math.min(1, Math.max(0, (start - left) / Math.max(1, start - edge)));
      }
      let lit = '';
      c.lis.forEach((li, i) => {
        const on = reduce || (mobile ? li.getBoundingClientRect().top < vh * 0.9 : p >= 0.04 + i * 0.22);
        lit += on ? '1' : '0';
      });
      if (Math.abs(p - c.p) > 0.0005) { c.p = p; c.sec.style.setProperty('--cross', mobile ? '1' : p.toFixed(3)); }
      if (lit !== c.lit) { c.lit = lit; c.lis.forEach((li, i) => li.classList.toggle('is-lit', lit[i] === '1')); }
    }
  }


  /* ----------------------------------------------- the picture stack that
     streams upward while you move sideways (second reference, Nov 2026).
     Each audience has a tall stack of pictures in a fixed frame. Moving
     the section sideways slides the stack up: it eases from the clip at the
     top (where it rests) to the last pictures as the section leaves.
     Phones and reduced motion keep just the clip. */
  const reels = $$('.sw-reel', track).map((el) => ({ el, sec: el.closest('.sw-aud-sec'), frame: el.parentElement, last: '' }));
  function updateReels() {
    if (!reels.length) return;
    const head = audChapter ? headOf(audChapter) : null;
    const body = audChapter ? audChapter.querySelector(':scope > .sw-body') : null;
    const gap = body ? (parseFloat(getComputedStyle(body).columnGap) || 40) : 40;
    const restLeft = (head ? head.offsetWidth : 0) + gap;
    for (const r of reels) {
      let v = '';
      if (!mobile && !reduce && r.sec) {
        const rect = r.sec.getBoundingClientRect();
        const travel = Math.max(0, r.el.offsetHeight - r.frame.clientHeight);
        const REST = 0.18;
        let q;
        if (rect.left >= restLeft) q = REST * Math.min(1, Math.max(0, (vw - rect.left) / Math.max(1, vw - restLeft)));
        else q = REST + (1 - REST) * Math.min(1, Math.max(0, (restLeft - rect.left) / (rect.width * 0.6)));
        v = '0 ' + (-q * travel).toFixed(1) + 'px';
      }
      if (v !== r.last) { r.last = v; r.el.style.translate = v; }
    }
  }

  /* ----------------------------------------------------------- DEPTH
     Everything below moves by scroll position only. `translate` (not
     transform) is used so hover and entrance transforms keep working. */
  const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // [selector, depth d (+ nearer: arrives and leaves faster, − farther), vertical dy, per-item d]
  const MOVES = [
    ['#home .hero-title-mask', (i) => 0.05 + i * 0.07, 0],
    ['#home .hero-actions', () => 0.24, 0],
    ['.sw-service', (i) => [0.05, 0.1, 0.16][i] || 0.16, 0.035],
    ['.sw-aud-sec .sw-steps', () => 0.05, 0],
    ['.sw-story', () => 0.05, 0], ['.sw-values', () => 0.1, 0],
    ['#categories .category-row', (i) => (i % 2 ? 0.02 : 0.075), 0],
    ['.sw-brands .logo-tile', (i) => 0.03 + 0.025 * (i % 4), 0.02],
    ['#contact .ct-live', () => 0.08, 0],
    ['#home .bh-bridge-wrap', () => 0.09, 0, 'chapter'],
    ['#home .bh-cap', () => 0.2, 0, 'chapter'],
    ['.sw-ghost', () => -0.4, 0, 'chapter'],
  ];
  const IMGS = ['.sw-service-photo', '.sw-connector-img'];
  let pars = [], imgs = [];

  function collectDepth() {
    pars = []; imgs = [];
    if (reduce) return;
    const stopList = stops.length ? stops : [0];
    MOVES.forEach(([sel, dFn, dy, anchor]) => {
      $$(sel, track).forEach((el, i) => {
        if (!el.offsetWidth) return;
        const w = el.offsetWidth;
        const base = offsetIn(el, track, 'offsetLeft') + w / 2;
        let stop;
        if (anchor === 'chapter') {
          const ch = el.closest('.sw-chapter');
          stop = Math.min(ch ? ch.offsetLeft : 0, maxX);
        } else {
          // the first stop where this element is fully in view: that is
          // where it comes to rest, so it only shifts while travelling
          stop = stopList.find((st) => base - st <= vw - w / 2 - 10 && base - st >= w / 2) ;
          if (stop === undefined) stop = stopList[stopList.length - 1];
        }
        pars.push({ el, base, d: dFn(i), dy, stop, last: '' });
      });
    });
    IMGS.forEach((sel) => $$(sel, track).forEach((img) => {
      const frame = img.parentElement;
      if (!frame || !frame.offsetWidth) return;
      imgs.push({ img, frame, base: offsetIn(frame, track, 'offsetLeft') + frame.offsetWidth / 2, w: frame.offsetWidth, last: '' });
    }));
  }

  // Glow orbs: the page has one set, and each pinned heading carries a copy
  // (its backdrop is opaque), so the glow runs straight through them.
  const ORB_SPEED = [0.15, 0.27, 0.45], ORB_START = [0.18, 0.72, 0.45];
  const mkOrbs = (cls) => {
    const d = document.createElement('div');
    d.className = 'sw-orbs ' + cls; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i></i><i></i><i></i>';
    return d;
  };
  const pageOrbs = mkOrbs('sw-orbs--page');
  journey.parentNode.insertBefore(pageOrbs, journey);
  const headOrbs = [];
  $$('.sw-chapter--wide > .sw-head, #categories .category-head', track).forEach((h) => {
    const o = mkOrbs('sw-orbs--head'); h.insertBefore(o, h.firstChild); headOrbs.push({ h, o });
  });
  function moveOrbs(sl) {
    const set = (box, shiftX) => {
      const els = box.children;
      for (let k = 0; k < els.length; k++) {
        const sz = els[k].offsetWidth || 400, period = vw + 2 * sz;
        let x = (ORB_START[k] * vw - sl * ORB_SPEED[k]) % period;
        if (x < 0) x += period;
        els[k].style.transform = 'translate3d(' + (x - sz - shiftX).toFixed(1) + 'px,0,0)';
      }
    };
    set(pageOrbs, 0);
    if (mobile) return;
    headOrbs.forEach(({ h, o }) => {
      const r = h.getBoundingClientRect();
      if (r.right < 0 || r.left > vw) return;
      set(o, r.left);
    });
  }

  function updateDepth() {
    const sl = journey.scrollLeft;
    moveOrbs(sl);
    if (reduce) return;
    if (!mobile) {
      for (const it of pars) {
        const nat = it.base - sl;
        if (nat < -vw * 0.7 || nat > vw * 1.7) continue;
        const o = clampN(it.stop - sl, -vw * 1.2, vw * 1.2);
        const v = (o * it.d).toFixed(1) + 'px ' + (o * it.dy).toFixed(1) + 'px';
        if (v !== it.last) { it.last = v; it.el.style.translate = v; }
      }
      for (const it of imgs) {
        const off = it.base - sl - vw / 2;
        if (off < -vw * 0.8 || off > vw * 0.8) continue;
        const sh = clampN(-off * 0.065, -it.w * 0.075, it.w * 0.075);
        const v = sh.toFixed(1) + 'px 0px';
        if (v !== it.last) { it.last = v; it.img.style.translate = v; }
      }
    } else {
      const vh = window.innerHeight;
      for (const it of imgs) {
        const r = it.frame.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh || r.left > vw || r.right < 0) continue;
        const sh = clampN(-(r.top + r.height / 2 - vh / 2) * 0.09, -r.height * 0.07, r.height * 0.07);
        const v = '0px ' + sh.toFixed(1) + 'px';
        if (v !== it.last) { it.last = v; it.img.style.translate = v; }
      }
    }
  }
  // phones scroll each section up and down on its own: follow that too
  track.addEventListener('scroll', () => { if (mobile) scheduleUI(); }, { capture: true, passive: true });
  if (audChapter) audChapter.addEventListener('scroll', updateAudience, { passive: true });

  function openSheet() { sheet.classList.add('open'); const b = sheetBtns[Math.max(0, shownIdx)]; if (b) b.focus(); }
  function closeSheet() { sheet.classList.remove('open'); railNow.focus(); }
  railNow.addEventListener('click', openSheet);
  $('[data-sw-close-sheet]').addEventListener('click', closeSheet);

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-sw-goto]');
    if (g) {
      const i = Number(g.dataset.swGoto);
      if (sheet.classList.contains('open')) closeSheet();
      if (chapters[i]) { toTop(i); goTo(lefts[i]); }
      return;
    }
    const s = e.target.closest('[data-sw-step]');
    if (s) { step(Number(s.dataset.swStep)); return; }
    // Brands / Pages / Talent cards jump to that audience's own section.
    const card = e.target.closest('.sw-aud-card');
    if (card && card.dataset.swSub) {
      if (jumpTo(card.dataset.swSub)) e.preventDefault();
      return;
    }
    // Nav/footer "Talent" now means the Talent Network section on this page;
    // its "View all talent" button still opens the full /talent page.
    const a = e.target.closest('.navbar a[href="/talent"], .sw-end a[href="/talent"]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      if (jumpTo('categories')) e.preventDefault();
    }
  });

  // Mark which top-nav link belongs to which section (for the highlight).
  const NAV_MAP = { '/home': 'home', '/about': 'about', '/talent': 'categories', '/services': 'what-we-do', '/contact': 'contact' };
  $$('.navbar a[href]').forEach((a) => {
    const id = NAV_MAP[a.getAttribute('href')];
    if (id) a.dataset.swNav = id;
  });


  /* ------------------------------------------- About Us: hide empty team */
  const teamGrid = document.getElementById('managersGrid');
  const teamBlock = teamGrid ? teamGrid.closest('.sw-team') : null;
  // Hidden while empty, and while switched off with data-sw-off (Team is
  // off for now, client revision Nov 2026).
  function syncTeam() { if (teamBlock) teamBlock.hidden = teamBlock.hasAttribute('data-sw-off') || !teamGrid.children.length; }

  /* ------------------------------- stops that stay hidden until there's
     real content (client revision, Nov 2026 — no placeholders):
     Case Studies until the admin adds a campaign / case study / article,
     and Brands in Our Network if the admin brands list is empty. Hidden
     stops drop out of the rail too, and the numbers re-flow. */
  function shown(id) {
    const el = document.getElementById(id);
    return !!el && el.style.display !== 'none' && el.children.length > 0 &&
      !el.closest('[style*="display: none"]');
  }
  function syncOptionalStops() {
    const cases = document.getElementById('sw-cases');
    if (cases) cases.hidden = !['campaignsGrid', 'caseStudiesGrid', 'blogGrid'].some(shown);
    const brands = document.getElementById('sw-brands');
    if (brands) brands.hidden = !document.querySelector('#logoMarqueeTrack .logo-tile');
  }

  function relayout(keepIdx) {
    const had = measured && chapters.length;
    const idx = keepIdx != null ? keepIdx : (had ? indexAt(journey.scrollLeft) : 0);
    const prevChapter = had ? chapters[idx] : null;
    const offsetIn = had ? journey.scrollLeft - (lefts[idx] || 0) : 0;
    // A scroll already on its way somewhere (End, a nav jump) keeps going
    // to the same place after the re-layout instead of stopping halfway.
    const tw = (!mobile && had && tween) ? tween : null;
    const destIdx = tw ? indexAt(tw.to) : -1;
    const destChapter = tw ? chapters[destIdx] : null;
    const destOff = tw ? tw.to - (lefts[destIdx] || 0) : 0;
    const destEnd = tw ? tw.to >= maxX - 2 : false;
    syncOptionalStops();
    syncTeam();
    measure();
    buildRail();
    buildBridge();
    let x = 0;
    if (prevChapter) {
      const i = chapters.indexOf(prevChapter);
      const base = i >= 0 ? lefts[i] : 0;
      x = mobile ? base : clampX(base + Math.max(0, offsetIn));
    }
    tween = null; target = current = x; write(x);
    if (tw) {
      const j = chapters.indexOf(destChapter);
      const to = destEnd ? maxX : clampX((j >= 0 ? lefts[j] : 0) + destOff);
      if (Math.abs(to - x) > 1) {
        tween = { from: x, to, t0: performance.now(), dur: Math.min(1400, 520 + Math.abs(to - x) * 0.11) };
        target = to; kick();
      }
    }
    lastSig = layoutSig();
    collectDepth();
    scheduleUI();
  }

  // Re-lay out only when something that sets positions really changed:
  // the window size, the track's total width, or which sections are shown.
  // (Reveal animations inside Case Studies change inline styles as you pass
  // them; re-laying out for those used to cancel a scroll mid-way.)
  let lastSig = '';
  function layoutSig() {
    syncOptionalStops();
    syncTeam();
    return [journey.clientWidth, journey.clientHeight, journey.scrollWidth, mobile ? 1 : 0].join('|');
  }
  let roT = 0;
  const queueRelayout = () => {
    clearTimeout(roT);
    roT = setTimeout(() => { if (layoutSig() !== lastSig) relayout(); }, 90);
  };
  if ('ResizeObserver' in window) {
    // The strip's bridge follows its own width (window size, fonts).
    new ResizeObserver(() => { buildBridge(); scheduleUI(); }).observe(railMap);
    const ro = new ResizeObserver(queueRelayout);
    ro.observe(journey);
    ro.observe(track);
  }
  window.addEventListener('resize', queueRelayout);
  // Campaigns / case studies / posts, the team and the brands arrive from
  // the API after load. Only watch for real content changes: the logo
  // ticker's own script rewrites its inline transform every frame (CSS
  // keeps it still), so style changes there must not trigger a re-layout —
  // they'd keep re-arming the debounce and starve every real re-layout.
  [['proof', true], ['blog', true], ['managersGrid', false], ['logoMarqueeTrack', false]].forEach(([id, styles]) => {
    const el = document.getElementById(id);
    if (!el) return;
    new MutationObserver(queueRelayout).observe(el, styles
      ? { attributes: true, attributeFilter: ['style'], childList: true, subtree: true }
      : { childList: true, subtree: true });
  });
  const onMode = () => {
    const i = measured && chapters.length ? indexAt(journey.scrollLeft) : 0;
    mobile = mq.matches;
    relayout(i);
  };
  if (mq.addEventListener) mq.addEventListener('change', onMode); else mq.addListener(onMode);
  const onReduce = () => { reduce = rmq.matches; collectDepth(); vids.forEach((x) => { x.on = !reduce ? false : x.on; }); scheduleUI(); };
  if (rmq.addEventListener) rmq.addEventListener('change', onReduce); else rmq.addListener(onReduce);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => relayout());
  window.addEventListener('load', () => relayout());

  window.brxSideways = { jumpTo, step, relayout };

  relayout(0);

  // First visit on a phone: once the loader is gone, slide the page a
  // little to the left and back so it's obvious there's more sideways.
  if (mobile && !reduce) {
    let seen = false;
    try { seen = sessionStorage.getItem('brx-sw-peek') === '1'; } catch (err) { /* private mode */ }
    if (!seen) {
      const wait = setInterval(() => {
        const loader = document.getElementById('loader');
        if (loader && loader.style.display !== 'none') return;
        clearInterval(wait);
        setTimeout(() => {
          if (journey.scrollLeft > 4) return;
          track.classList.add('sw-peek');
          track.addEventListener('animationend', () => track.classList.remove('sw-peek'), { once: true });
          try { sessionStorage.setItem('brx-sw-peek', '1'); } catch (err) { /* private mode */ }
        }, 900);
      }, 250);
    }
  }
})();
