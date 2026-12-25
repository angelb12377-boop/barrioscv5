// Work orders from property managers: one page, several units, photos. And the smaller "ask for the papers" form.
(function () {
  var X = window.Send, S = window.SITE, el = X && X.el, fill = X && X.fill;
  var form = document.getElementById('order-form'), papers = document.getElementById('papers-form');
  if (!form) return;
  var T = JSON.parse(document.getElementById('order-words').textContent), L = document.documentElement.lang;
  var box = X.keep('bc-order'), D = box.get() || { cid: X.newId(), v: {}, units: 1 };
  if (!D.cid) D.cid = X.newId();
  var units = document.getElementById('units'), model = units.querySelector('.unit').cloneNode(true), files = [];
  var said = form.querySelector('.said'), fail = form.querySelector('.fail'), live = document.getElementById('order-live');

  function name(u, n) {          // the same block again, with its own number
    u.innerHTML = u.innerHTML.replace(/_1(?=["\-])/g, '_' + n);
    u.querySelector('.unit-h').textContent = fill(T.unit_h, { n: n });
    u.querySelectorAll('input[type=text],textarea').forEach(function (i) { i.value = ''; });
    u.querySelectorAll(':checked').forEach(function (i) { i.checked = false; });
    return u;
  }
  function count() { return units.querySelectorAll('.unit').length; }
  function addUnit() {
    var n = count() + 1, u = name(model.cloneNode(true), n);
    u.appendChild(el('button', { type: 'button', 'class': 'link drop', on: { click: function () { dropUnit(u); } } }, fill(T.remove, { n: n })));
    units.appendChild(u); D.units = n; more.hidden = n >= 12; return u;
  }
  function dropUnit(u) {
    // keep what the others say: read all, take this one out, write them back
    var all = readUnits(), at = Array.prototype.indexOf.call(units.children, u); all.splice(at, 1);
    while (count() > 1) units.lastElementChild.remove();
    all.slice(1).forEach(addUnit); writeUnits(all); D.units = count(); remember(); live.textContent = T.removed; more.hidden = false; more.focus();
  }
  function each(n, f) { form.querySelectorAll('[name$="_' + n + '"]').forEach(f); }
  function readUnits() {
    var out = [];
    for (var n = 1; n <= count(); n++) { var o = {}; each(n, function (i) { var k = i.name.replace(/_\d+$/, ''); if (i.type === 'checkbox') { o[k] = (o[k] || []).concat(i.checked ? i.value : []); } else if (i.type === 'radio') { if (i.checked) o[k] = i.value; } else o[k] = i.value; }); out.push(o); }
    return out;
  }
  function writeUnits(all) { all.forEach(function (o, x) { each(x + 1, function (i) { var k = i.name.replace(/_\d+$/, ''); if (i.type === 'checkbox') i.checked = (o[k] || []).indexOf(i.value) > -1; else if (i.type === 'radio') i.checked = o[k] === i.value; else i.value = o[k] || ''; }); }); }
  function top() { var o = {}; form.querySelectorAll('[data-top]').forEach(function (i) { if (i.type === 'checkbox') o[i.name] = (o[i.name] || []).concat(i.checked ? i.value : []); else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.value.trim(); }); return o; }
  function remember() { D.v = top(); D.list = readUnits(); D.units = count(); box.set(D); }

  var more = document.getElementById('add-unit'); more.hidden = false;
  more.addEventListener('click', function () { var u = addUnit(); remember(); u.querySelector('input').focus(); });

  // what was typed before a lost signal or a refresh
  if (D.list) {
    for (var i = 1, want = D.list.length; i < want; i++) addUnit();
    writeUnits(D.list);
    form.querySelectorAll('[data-top]').forEach(function (i) { var v = D.v[i.name]; if (i.type === 'checkbox') i.checked = (v || []).indexOf(i.value) > -1; else if (i.type === 'radio') i.checked = v === i.value; else if (v) i.value = v; });
  }
  form.addEventListener('input', function (e) { mark(e.target, ''); remember(); });
  form.addEventListener('change', function (e) {
    if (e.target.name === 'papers' && e.target.checked) form.querySelectorAll('[name=papers]').forEach(function (i) { if ((e.target.value === 'none') !== (i.value === 'none')) i.checked = false; });
    remember(); slots();
  });

  // open times, only when the office has opened its hours
  var when = document.getElementById('when-box'), sel = when.querySelector('select'), T0 = null;
  function slots() {
    var m = (form.querySelector('[name=meet]:checked') || {}).value, list = T0 && T0[m] || [];
    when.hidden = !list.length; if (!list.length) { sel.value = ''; return; }
    if (sel.dataset.kind === m) return; sel.dataset.kind = m;
    sel.textContent = ''; sel.appendChild(el('option', { value: '' }, T.when_none));
    list.forEach(function (d) { sel.appendChild(el('optgroup', { label: X.day(d.date, L) }, d.times.map(function (t) { return el('option', { value: d.date + 'T' + t }, X.day(d.date, L) + ', ' + X.clock(t)); }))); });
  }
  X.times().then(function (t) { T0 = t; slots(); });

  // photos wait on the phone until the order is saved
  var pics = document.getElementById('order-pics'), chosen = document.getElementById('order-chosen'), clear = document.getElementById('order-clear');
  document.getElementById('order-photos').hidden = false;
  function showPics() { chosen.textContent = !files.length ? '' : files.length === 1 ? T.photos_count1 : fill(T.photos_count, { n: files.length }); clear.hidden = !files.length; }
  pics.addEventListener('change', function () { files = files.concat(Array.prototype.slice.call(pics.files)); pics.value = '';
    var p = 0, d = 0; files = files.filter(function (f) { return X.isPdf(f) ? ++d <= S.maxFiles : ++p <= S.maxPhotos; }); showPics(); });
  clear.addEventListener('click', function () { files = []; showPics(); pics.focus(); });

  function mark(i, msg) {
    var e = i.getAttribute && i.getAttribute('aria-describedby'); e = e && document.getElementById(e.split(' ').pop());
    if (!e || !/^e-/.test(e.id)) return;
    if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    e.textContent = msg || '';
  }
  function check(f) {
    var first = null;
    f.querySelectorAll('[data-err]').forEach(function (i) {
      var v = i.value.trim(), bad = !v || (i.type === 'tel' && X.digits(v).length < 10) || (i.type === 'email' && !X.isMail(v));
      if (/^note_/.test(i.name) && bad) bad = !i.closest('.unit').querySelector('[name^="job_"]:checked');
      mark(i, bad ? i.dataset.err : ''); if (bad && !first) first = i;
    });
    if (first) first.focus();
    return !first;
  }
  // the words next to a choice, in Spanish for the family
  function word(name, value) { return T.es_words[name][value] || value; }

  function compose() {
    var t = top(), list = readUnits(), F = [];
    var lines = list.map(function (u, i) {
      return ['Apartamento ' + (u.unit || i + 1) + ':', (u.job || []).map(function (j) { return word('job', j); }).join(', '), ({ empty: '(vacío)', lived_in: '(vive alguien)', common: '(área común)' })[u.occupied] || '', (u.note || '').trim()].filter(Boolean).join(' ');
    });
    var one = function (k) { return list.map(function (u) { return u[k]; }).filter(Boolean); }, live_in = one('occupied');
    var jobs = [].concat.apply([], one('job')).filter(function (x, i, all) { return all.indexOf(x) === i; });
    var answers = {}, said_ = [];
    if (jobs.length) answers.job = jobs;
    if (live_in.length) answers.occupied = live_in.indexOf('lived_in') > -1 ? 'lived_in' : live_in[0];
    ['how_soon', 'wage', 'papers', 'built', 'meet'].forEach(function (k) {
      var v = [].concat(t[k] || []); if (!v.length) return;
      answers[k] = t[k]; said_.push(T.es_words[k]._ + ' ' + v.map(function (x) { return word(k, x); }).join(', '));
    });
    var unit = one('unit').map(function (x) { return x.trim(); }).filter(Boolean).join(', ');
    var fields = { cid: D.cid, lang: L, page: location.pathname, work: 'property_manager', answers: JSON.stringify(answers), name: t.first_name, phone: t.phone, email: t.email, company: t.company,
      address: t.address, unit: unit, work_order: t.work_order, message: lines.join('\n'), photo_count: files.length, _gotcha: form.elements._gotcha.value };
    if (sel.value && !when.hidden) { fields.slot_kind = t.meet; fields.slot = sel.value; }
    var plain = { first_name: t.first_name, phone: t.phone, email: t.email, city: t.address, service: 'property_manager', language: L, _gotcha: form.elements._gotcha.value,
      message: ['Orden de trabajo' + (t.work_order ? ' ' + t.work_order : ''), 'Dirección: ' + t.address].concat('Compañía: ' + t.company, lines, said_, files.length ? 'Tiene ' + files.length + ' fotos o archivos: pedirlos por correo.' : '').filter(Boolean).join('\n') };
    return { fields: fields, plain: plain };
  }
  form.noValidate = true;
  form.addEventListener('submit', function (e) {
    e.preventDefault(); said.textContent = ''; fail.hidden = true;
    var mailit = document.getElementById('order-mail'); mailit.hidden = true;
    if (!check(form)) { fail.hidden = false; fail.firstElementChild.textContent = T.fix; return; }
    var b = form.querySelector('[type=submit]'), label = b.textContent, c = compose();
    b.disabled = true; b.textContent = T.sending; b.setAttribute('aria-busy', 'true');
    X.request(c.fields, c.plain).then(function (r) {
      var d = r.data || {}; box.clear();
      return sendPics(d.photo_key, said).then(function (left) { saved(d.ref, c.fields.email, left); });
    }).catch(function () {
      said.textContent = ''; fail.hidden = false; fail.firstElementChild.textContent = T.failed; b.disabled = false; b.textContent = label; b.removeAttribute('aria-busy');
      mailit.href = 'mailto:' + S.office + '?subject=' + encodeURIComponent(T.of + (c.fields.work_order ? ' ' + c.fields.work_order : '')) + '&body=' + encodeURIComponent(c.plain.message + '\n\n' + c.fields.name + ', ' + c.fields.company + '\n' + c.fields.phone);
      mailit.hidden = false;
    });
  });
  function sendPics(key, out) {      // how many did not go
    if (!files.length) return Promise.resolve(0);
    if (!key) return Promise.resolve(files.length);
    var i = 0, bad = 0;
    return (function one() {
      if (i >= files.length) return Promise.resolve(bad);
      out.textContent = fill(T.photos_n, { n: i + 1, m: files.length });
      return X.photo(key, files[i]).catch(function () { return X.photo(key, files[i]); }).then(function (r) { if (r !== 'ok') bad++; }, function () { bad++; }).then(function () { i++; return one(); });
    })();
  }
  function saved(ref, email, left) {
    var h = el('h2', { tabindex: '-1' }, T.saved_h);
    var done = el('div', { 'class': 'order-done' }, h, el('p', { 'class': 'lead' }, ref ? fill(T.saved, { ref: ref, email: email }) : fill(T.saved_noref, { email: email })),
      left ? el('p', { html: fill(T.photos_left, { n: left }) }) : null,
      el('button', { type: 'button', 'class': 'btn plain', on: { click: function () { location.reload(); } } }, T.another));
    form.replaceWith(done); h.focus(); h.scrollIntoView({ block: 'center' });
  }

  if (papers) {
    papers.noValidate = true;
    papers.addEventListener('input', function (e) { mark(e.target, ''); });
    papers.addEventListener('submit', function (e) {
      e.preventDefault(); if (!check(papers)) return;
      var b = papers.querySelector('[type=submit]'), out = papers.querySelector('.said'), label = b.textContent, to = papers.elements.email.value.trim();
      b.disabled = true; b.textContent = T.sending;
      X.toForm({ service: 'papers', message: 'Pide los papeles: certificado de seguro, W-9, licencia y registro. Nombre para el certificado: ' + papers.elements.certificate_name.value.trim(), certificate_name: papers.elements.certificate_name.value.trim(), email: to, language: L, _gotcha: papers.elements._gotcha.value })
        .then(function () { papers.reset(); out.textContent = fill(T.papers_ok, { email: to }); }, function () { out.textContent = T.papers_bad; })
        .then(function () { b.disabled = false; b.textContent = label; });
    });
  }
})();
