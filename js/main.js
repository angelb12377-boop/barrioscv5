// Menu, before and after, the gallery and large photos. Reading and calling work without this file.
(function () {
  var d = document, root = d.documentElement;
  var all = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  // ---- while someone types, the bottom bar gets out of the way of the keyboard
  var typing = 'input:not([type=range]):not([type=file]):not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea';
  d.addEventListener('focusin', function (e) { root.classList.toggle('typing', e.target.matches(typing)); });
  d.addEventListener('focusout', function () { root.classList.remove('typing'); });

  // ---- half-filled forms older than a day are erased here, whatever page is opened
  try { ['bc-draft', 'bc-order'].forEach(function (k) { var v = JSON.parse(localStorage.getItem(k)); if (v && !(Date.now() - v.at < 864e5)) localStorage.removeItem(k); }); } catch (e) {}

  // ---- the menu and the large photo cover the page: the phone's Back button closes them, and so does everything else
  var layer = null;
  function cover(dl) { dl.showModal(); history.pushState({ layer: 1 }, ''); layer = dl; }
  addEventListener('popstate', function () { if (layer) { var l = layer; layer = null; l.close(); } });
  d.addEventListener('cancel', function (e) { if (e.target === layer) { e.preventDefault(); history.back(); } }, true);      // Escape

  d.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'), c = e.target.closest('[data-close]'), a = layer && e.target.closest('a[href]');
    if (o) { var m = d.getElementById(o.getAttribute('data-open')); if (m && m.showModal) { e.preventDefault(); cover(m); } }
    if (c) { var dl = c.closest('dialog'); if (dl === layer) history.back(); else dl.close(); }
    // a link in the menu takes the menu's place, so Back returns to the page and not to the menu
    if (a && layer.contains(a) && !/^(tel|sms|mailto):/.test(a.getAttribute('href')) && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); location.replace(a.href); }
  });

  // ---- two photos from the same spot: drag the line, tap a side, or use the arrow keys
  all('.ba').forEach(function (b) {
    var r = b.querySelector('input'), t = all('button.tag', b), start = null, drag = false;
    function set(v, glide) {
      v = Math.max(0, Math.min(100, v));
      b.classList.toggle('glide', !!glide);
      b.style.setProperty('--x', v + '%'); r.value = v;
      r.setAttribute('aria-valuetext', Math.round(v) + '% ' + t[0].textContent);
      t[0].setAttribute('aria-pressed', v > 97); t[1].setAttribute('aria-pressed', v < 3);
    }
    function at(e) { var q = b.getBoundingClientRect(); return (e.clientX - q.left) / q.width * 100; }
    b.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || e.button) return; start = e.clientX; drag = false; });
    b.addEventListener('pointermove', function (e) {
      if (start === null) return;
      if (!drag && Math.abs(e.clientX - start) > 4) { drag = true; try { b.setPointerCapture(e.pointerId); } catch (x) {} }
      if (drag) set(at(e));
    });
    b.addEventListener('pointerup', function (e) { if (start !== null && !drag) set(at(e), true); start = null; });
    b.addEventListener('pointercancel', function () { start = null; });
    b.addEventListener('dragstart', function (e) { e.preventDefault(); });
    r.addEventListener('input', function () { set(+r.value); });
    t[0].addEventListener('click', function () { set(100, true); });
    t[1].addEventListener('click', function () { set(0, true); });
    set(+r.value);
  });

  // ---- one job, stage by stage
  all('.stages').forEach(function (s) {
    var big = all('.main > *', s), b = all('.pick button', s);
    b.forEach(function (x, i) { x.addEventListener('click', function () {
      b.forEach(function (y, j) { y.setAttribute('aria-pressed', i === j); big[j].classList.toggle('on', i === j); });
    }); });
  });

  // ---- filters
  all('.filters').forEach(function (f) {
    var list = all('#list > article'), n = d.getElementById('n'), chips = all('.chip', f);
    function pick(k, chip) {
      var shown = 0;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x.value === k); });
      list.forEach(function (j) { var on = k === 'all' || (' ' + j.getAttribute('data-kind') + ' ').indexOf(' ' + k + ' ') > -1; j.hidden = !on; if (on) shown++; });
      n.textContent = shown + ' ' + n.getAttribute(shown === 1 ? 'data-one' : 'data-many');
      if (chip) chip.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
    f.addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (c) pick(c.value, c); });
    var asked = new URLSearchParams(location.search).get('show');       // from the service pages
    var c0 = chips.filter(function (x) { return x.value === asked; })[0]; if (c0) pick(asked, c0);
  });

  // ---- open a job. The phone's own Back button closes it
  var opened = false;
  function job() {
    var id = decodeURIComponent(location.hash.slice(1)), dl = id && d.getElementById('job-' + id);
    all('dialog.job[open]').forEach(function (x) { if (x !== dl) x.close(); });
    if (dl && !dl.open && dl.showModal) { dl.showModal(); dl.scrollTop = 0; }
  }
  if (d.querySelector('dialog.job')) {
    d.addEventListener('click', function (e) { if (e.target.closest('a.open')) opened = true; });
    // coming from another page, the browser moves to the job by itself: it must stop above the title, and leave the keyboard inside
    all('dialog.job .cap').forEach(function (c) { c.style.scrollMarginTop = '12rem'; });
    addEventListener('load', function () { [0, 120, 400].forEach(function (ms) { setTimeout(function () { var o = d.querySelector('dialog.job[open]'); if (o && !o.contains(d.activeElement)) o.querySelector('.back').focus({ preventScroll: true }); }, ms); }); });   // some browsers take the focus back a moment after loading
    addEventListener('hashchange', job); job();
    all('dialog.job').forEach(function (x) {
      x.addEventListener('close', function () {
        if (location.hash !== '#' + x.id.slice(4)) return;
        if (opened) { opened = false; history.back(); } else history.replaceState(null, '', location.pathname + location.search);
      });
      x.addEventListener('click', function (e) { if (e.target === x) x.close(); });
    });
  }

  // ---- one photo, whole and as large as the screen
  var big = d.getElementById('large');
  if (big && big.showModal) {
    var set = [], at = 0, img = big.querySelector('img'), cap = big.querySelector('.say'), num = big.querySelector('.count'), from = null, x0 = null, y0 = 0;
    var show = function (i) {
      at = (i + set.length) % set.length; var a = set[at];
      img.src = a.href; img.alt = a.querySelector('img').alt; cap.textContent = a.getAttribute('data-cap'); num.textContent = num.getAttribute('data-of').replace('{n}', at + 1).replace('{m}', set.length);
      all('.turn', big).forEach(function (b) { b.hidden = set.length < 2; });
    };
    d.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-large]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); from = a; set = all('a[data-large]', a.closest('.shots')); cover(big); show(set.indexOf(a));
    });
    big.addEventListener('click', function (e) { var t = e.target.closest('.turn'); if (t) show(at + +t.value); else if (e.target === big) history.back(); });
    big.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    big.addEventListener('close', function () { img.removeAttribute('src'); if (from) from.focus(); });
    big.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    big.addEventListener('touchend', function (e) { if (x0 === null || window.visualViewport && visualViewport.scale > 1.05) return; var t = e.changedTouches[0], m = t.clientX - x0; if (Math.abs(m) > 40 && Math.abs(m) > Math.abs(t.clientY - y0)) show(at + (m < 0 ? 1 : -1)); x0 = null; }, { passive: true });
  }
})();
