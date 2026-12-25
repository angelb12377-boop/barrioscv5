// Shared by the booking and the work order: keeping answers, open times, sending, photos.
(function () {
  var S = window.SITE;

  // ---- answers stay on this phone for a day, or until they are sent
  var DAY = 24 * 60 * 60 * 1000;
  function box(where, name) {
    var mem = null;
    return {
      get: function () {
        try { mem = JSON.parse(where().getItem(name)); } catch (e) { /* private mode: memory only */ }
        if (mem && Date.now() - mem.at >= DAY) { mem = null; try { where().removeItem(name); } catch (e) {} }
        return mem;
      },
      set: function (v) { v.at = Date.now(); mem = v; try { where().setItem(name, JSON.stringify(v)); } catch (e) {} },
      clear: function () { mem = null; try { where().removeItem(name); } catch (e) {} }
    };
  }
  var keep = function (name) { return box(function () { return window.localStorage; }, name); };
  var forNow = function (name) { return box(function () { return window.sessionStorage; }, name); };

  function newId() {
    var a = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (var i = 0; i < 16; i++) a[i] = Math.random() * 256;
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  // ---- fetch that gives up
  function ask(url, opts, wait) {
    var stop = 'AbortController' in window ? new AbortController() : null;
    var timer;
    var late = new Promise(function (ok, no) { timer = setTimeout(function () { if (stop) stop.abort(); no(new Error('late')); }, wait); });
    if (stop) opts.signal = stop.signal;
    return Promise.race([fetch(url, opts), late]).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  // ---- open times: {call: [{date, times}], visit: [...]} or null when there are none, or nobody answers
  var pending = null, known;
  function times() {
    if (!pending) {
      pending = ask(S.app + '/api/web/times', { method: 'GET', credentials: 'omit' }, S.waitTimes)
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { return d.ok && d.open ? { call: d.call || [], visit: d.visit || [], minutes: d.minutes || {} } : null; })
        .catch(function () { return null; })
        .then(function (t) { known = t; return t; });
    }
    return pending;
  }

  // ---- send: our job system first, the old form if it does not answer
  function toForm(plain) {
    var fd = new FormData();
    Object.keys(plain).forEach(function (k) { if (plain[k]) fd.append(k, plain[k]); });
    return ask(S.form, { method: 'POST', body: fd, headers: { Accept: 'application/json' } }, S.waitForm)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return { via: 'form' }; });
  }
  function post(fields) {
    var fd = new FormData();
    Object.keys(fields).forEach(function (k) {
      [].concat(fields[k]).forEach(function (v) { if (v !== '' && v !== null && v !== undefined) fd.append(k, v); });
    });
    return ask(S.app + '/api/web/request', { method: 'POST', body: fd, credentials: 'omit' }, S.waitApp)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { if (!d.ok) throw new Error(d.code); return d; });
  }
  function request(fields, plain) {
    return post(fields).then(function (d) { return { via: 'app', data: d }; }, function () { return toForm(plain); });
  }

  // ---- photos: smaller, and drawn again so the place they were taken is gone before they leave the phone
  function draw(src, w, h) {
    var k = Math.min(1, S.photoSide / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('draw')); }, 'image/jpeg', 0.84); });
  }
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { draw(im, im.naturalWidth, im.naturalHeight).then(ok, no).then(function () { URL.revokeObjectURL(url); }); };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('open')); };
      im.src = url;
    }).catch(function (e) {
      // iPhone photos some browsers cannot draw: the job system can, and it takes the place out too
      if (/heic|heif/i.test(file.type + file.name) && file.size < 8 * 1024 * 1024) return file;
      throw e;
    });
  }
  function isPdf(f) { return f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''); }
  // one photo, or a work order as PDF: 'ok', 'open' (not a photo we can read), 'full', or an error when the signal is bad
  function photo(key, file) {
    var pdf = isPdf(file);
    return (pdf ? Promise.resolve(file) : shrink(file)).then(function (blob) {
      var fd = new FormData();
      fd.append('photo_key', key);
      if (pdf) fd.append('file', blob, 'orden.pdf'); else fd.append('photo', blob, 'photo.jpg');
      return ask(S.app + '/api/web/request', { method: 'POST', body: fd, credentials: 'omit' }, 60000)
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { var p = d.photos || {}; return p.full ? 'full' : p.bad ? 'open' : 'ok'; });
    }, function () { return 'open'; });
  }
  function late(key, more) {
    var fd = new FormData(); fd.append('photo_key', key);
    Object.keys(more).forEach(function (k) { fd.append(k, more[k]); });
    return ask(S.app + '/api/web/request', { method: 'POST', body: fd, credentials: 'omit' }, S.waitApp).then(function (r) { if (!r.ok) throw new Error(r.status); });
  }

  // ---- days and hours in words
  var DAYS = { es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
  var MONTHS = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  function day(iso, lang) {
    var p = iso.split('-'), d = new Date(Date.UTC(+p[0], p[1] - 1, +p[2], 12)), w = DAYS[lang][d.getUTCDay()], m = MONTHS[lang][d.getUTCMonth()];
    return lang === 'es' ? w + ' ' + d.getUTCDate() + ' de ' + m : w + ', ' + m + ' ' + d.getUTCDate();
  }
  function clock(hhmm) { var h = +hhmm.slice(0, 2); return ((h + 11) % 12 + 1) + ':' + hhmm.slice(3) + ' ' + (h < 12 ? 'a.m.' : 'p.m.'); }
  function after(hhmm, min) { var t = +hhmm.slice(0, 2) * 60 + +hhmm.slice(3) + min; return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + t % 60).slice(-2); }
  function closedNow() {
    try {
      var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      var g = function (t) { return p.filter(function (x) { return x.type === t; })[0].value; };
      return /Sat|Sun/.test(g('weekday')) || +g('hour') < 7 || +g('hour') >= 18;
    } catch (e) { return false; }
  }

  // ---- make elements without ever putting typed words into HTML
  function el(tag, attrs) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'on') Object.keys(v).forEach(function (e) { n.addEventListener(e, v[e]); });
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;      // only our own words
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).forEach(function add(c) {
      if (Array.isArray(c)) c.forEach(add); else if (c || c === 0) n.appendChild(typeof c === 'object' ? c : document.createTextNode(c));
    });
    return n;
  }
  function fill(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return k in o ? o[k] : m; }).replace(/([ap]\.m\.)\./g, '$1'); }
  function sms(body) { return 'sms:' + S.phone + '?&body=' + encodeURIComponent(body); }
  function digits(s) { return s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); }
  function isMail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }

  window.Send = { keep: keep, forNow: forNow, newId: newId, times: times, knownTimes: function () { return known; }, request: request, post: post, toForm: toForm, photo: photo, isPdf: isPdf, late: late,
    day: day, clock: clock, after: after, closedNow: closedNow, el: el, fill: fill, sms: sms, digits: digits, isMail: isMail };
})();
