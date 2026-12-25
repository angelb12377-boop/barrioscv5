// The booking: one question per screen, the time, who to ask for, send, then photos.
(function () {
  var box = document.getElementById('ask'); if (!box) return;
  var X = window.Send, S = window.SITE, Q = window.QUESTIONS, el = X.el, fill = X.fill;
  var L = document.documentElement.lang, T = JSON.parse(document.getElementById('words').textContent), conf = box.dataset;
  var count = document.getElementById('count'), rule = document.getElementById('rule').children, backB = document.getElementById('back'), foot = document.getElementById('bfoot'), lang = document.querySelector('.btop .lang');
  var talk = foot.firstElementChild, kindsTpl = document.getElementById('kinds-tpl');
  var draft = X.keep('bc-draft'), sentBox = X.forNow('bc-sent');
  var SHARED = ['role', 'built', 'timing', 'meet'];   // the same question in every kind: keep it when the kind changes
  var times = null, timesKnown = false, notice = '', moreDays = false;

  var fresh = function () { return { cid: X.newId(), kind: '', a: {}, best: [], f: {}, day: '', time: '', spare: '', words: '', like: '', step: 'kind' }; };
  var D = draft.get() || fresh(), sent = sentBox.get();

  X.times().then(function (t) {
    times = t; timesKnown = true;
    if (D.day && !has(D.day, D.time)) D.day = D.time = D.spare = '';
    if (!sent && (D.step === 'time' || D.step === 'free')) show(D.step, true);
  });

  // ---------------------------------------------------------------- which screens, in order
  function kind() { return Q.kinds.filter(function (k) { return k.id === D.kind; })[0]; }
  function meet() { return D.a.meet; }
  function days() { return times && times[meet()] || []; }
  function has(day, time) { return days().some(function (d) { return d.date === day && d.times.indexOf(time) > -1; }); }
  function steps() {
    var k = kind(), s = ['kind'];
    if (!k) return s;
    if (k.id === 'other') s.push('words');
    for (var i = 0; i < k.questions.length; i++) {
      s.push('q:' + k.questions[i].id);
      if (k.id === 'leak' && k.questions[i].id === 'now' && D.a.now === 'yes' && !D.goOn) return s.concat('water');
    }
    if (meet() === 'call' || meet() === 'visit') s.push(!timesKnown || days().length ? 'time' : 'free');
    return s.concat('who');
  }
  function beside(step, by) { var s = steps(), i = s.indexOf(step) + by; return s[Math.max(0, Math.min(i, s.length - 1))]; }

  // ---------------------------------------------------------------- moving
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';      // every screen starts at its top, also after Back
  function save() { if (D.kind || D.f.name) draft.set(D); }
  function mark_(step) { return location.pathname + (step === 'kind' ? '' : '#' + step.replace('q:', '')); }
  function go(step) {
    D.step = step; save();
    history.pushState({ s: step, n: (history.state && history.state.n || 0) + 1 }, '', mark_(step));
    show(step);
  }
  function next() { go(beside(D.step, 1)); }
  backB.addEventListener('click', function () {
    if (history.state && history.state.n > 0) return history.back();
    D.step = beside(D.step, -1); save(); history.replaceState({ s: D.step, n: 0 }, '', mark_(D.step)); show(D.step);
  });
  window.addEventListener('popstate', function (e) {
    if (sent) { history.replaceState({ s: 'sent', n: e.state && e.state.n || 0 }, '', '#sent'); done(); requestAnimationFrame(function () { window.scrollTo(0, 0); }); return; }
    var s = e.state && e.state.s || 'kind';
    if (s === 'water') D.goOn = false;
    D.step = s; show(s); save();
  });

  // ---------------------------------------------------------------- one screen
  function icon(d, w, h, sw) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', sw); s.setAttribute('aria-hidden', 'true'); var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.appendChild(p); return s; }
  var tick = function () { return icon('m4 12 5 5L18 6', 22, 22, 3); };
  var btn = function (text, fn, cls) { return el('button', { type: 'button', 'class': cls || 'btn wide', on: { click: fn } }, text); };
  var h1 = function (text) { return el('h1', { id: 'ask-h', tabindex: '-1' }, text); };
  var line = function (t, c) { return t ? el('p', { 'class': c || null }, t) : null; };
  var named = function (o) { return { id: o.id, name: o[L] }; };

  function put(step, parts, quiet, action) {
    var k = kind(), s = steps(), i = s.indexOf(step), part = step === 'sent' ? 3 : step === 'who' ? 2 : step === 'time' || step === 'free' ? 1 : 0, nq = k ? k.questions.length + (k.id === 'other' ? 1 : 0) : 7;
    count.textContent = part === 2 ? T.progress_last : part || i < 1 || step === 'water' ? '' : fill(T.progress, { n: i, m: nq });
    Array.prototype.forEach.call(rule, function (r, n) { r.style.setProperty('--done', n < part ? '100%' : n > part ? '0%' : part ? '100%' : (Math.max(0, i) + .5) / (nq + 1) * 100 + '%'); });
    backB.hidden = i < 1; lang.hidden = i > 0;
    foot.replaceChildren(action || talk);
    box.replaceChildren.apply(box, parts.filter(Boolean));
    box.classList.remove('step-in');
    if (quiet) return;
    void box.offsetWidth; box.classList.add('step-in'); window.scrollTo(0, 0);
    var h = box.querySelector('h1'); if (h) h.focus({ preventScroll: true });
  }
  function kept() {
    if (!notice) return null;
    var n = el('p', { 'class': 'picked', role: 'status' }, el('span', {}, notice), btn(T.start_over, function () { var f = D.f; D = fresh(); D.f = f; draft.clear(); go('kind'); }, 'link'));
    notice = ''; return n;
  }
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function opts(list, now, pick, by) {          // one answer: a tap answers and moves on
    var busy = false;
    var g = el('div', { 'class': 'opts', role: 'group', 'aria-labelledby': by || 'ask-h' }, list.map(function (o) {
      return el('button', { type: 'button', 'class': 'opt', 'aria-pressed': String(o.id === now), on: { click: function () {
        if (busy) return; busy = true;
        g.querySelectorAll('.opt').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true');
        setTimeout(function () { busy = false; pick(o.id); }, calm ? 40 : 170);
      } } }, el('span', {}, o.name), tick());
    }));
    return g;
  }
  function checks(list, now, change, lone) {    // several answers: taps mark them, Next moves on
    var set = now.slice();
    var g = el('div', { 'class': 'opts', role: 'group', 'aria-labelledby': 'ask-h' }, list.map(function (o) {
      return el('label', { 'class': 'opt' }, el('input', { type: 'checkbox', value: o.id, checked: set.indexOf(o.id) > -1, on: { change: function () {
        if (this.checked && o.id === lone) set = [o.id];
        else set = set.filter(function (x) { return x !== o.id && x !== lone; }).concat(this.checked ? o.id : []);
        g.querySelectorAll('input').forEach(function (i) { i.checked = set.indexOf(i.value) > -1; });
        set = list.map(function (x) { return x.id; }).filter(function (x) { return set.indexOf(x) > -1; });
        change(set);
      } } }), el('span', {}, o.name), el('span', { 'class': 'box' }, icon('m3 9 4 4 8-9', 18, 18, 3)));
    }));
    return g;
  }

  function show(step, quiet) {
    var s = steps();
    if (s.indexOf(step) < 0) {      // the hours opened or closed meanwhile, or an answer changed
      step = step === 'time' && s.indexOf('free') > -1 ? 'free' : step === 'free' && s.indexOf('time') > -1 ? 'time' : 'kind';
      D.step = step;
    }
    if (step.indexOf('q:') === 0) return question(step, quiet);
    ({ kind: kindStep, words: wordsStep, water: waterStep, time: timeStep, free: freeStep, who: whoStep })[step](step, quiet);
  }

  function setKind(id) {
    if (D.kind !== id) {
      var a = {}; SHARED.forEach(function (k) { if (D.a[k]) a[k] = D.a[k]; });
      D.a = a; D.goOn = false; D.like = '';
    }
    D.kind = id;
  }
  function kindStep(step, quiet) {
    var list = kindsTpl.content.cloneNode(true), wrap = el('div', { 'class': 'kinds-in' }); wrap.appendChild(list);
    wrap.addEventListener('click', function (e) { var a = e.target.closest('a.kind'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); setKind(a.dataset.kind); D.step = 'kind'; next(); });
    put(step, [kept(), h1(Q.first[L]), line(T.lead, 'lead'), wrap], quiet);
  }
  function question(step, quiet) {
    var id = step.slice(2), q = kind().questions.filter(function (x) { return x.id === id; })[0], list = q.options.map(named);
    var skip = id === 'meet' ? null : btn(T.skip, function () { delete D.a[id]; next(); }, 'link skip-it');
    if (!q.many) return put(step, [kept(), h1(q[L]), opts(list, D.a[id], function (v) {
      if (id === 'meet' && D.a.meet !== v) D.day = D.time = D.spare = '';
      if (id === 'now') D.goOn = false;
      D.a[id] = v; next();
    }), skip], quiet);
    var g = checks(list, D.a[id] || [], function (set) { if (set.length) D.a[id] = set; else delete D.a[id]; skip.hidden = !!set.length; save(); }, 'none');
    skip.hidden = !!(D.a[id] || []).length;
    put(step, [kept(), h1(q[L]), line(T.multi, 'quiet'), g, skip, D.kind === 'floors' && id === 'where' ? line(T.one_trade, 'quiet') : null], quiet, btn(T.next, next));
  }
  function wordsStep(step, quiet) {
    var t = el('textarea', { rows: 6, 'aria-labelledby': 'ask-h', maxlength: 2000, value: D.words, on: { input: function () { D.words = this.value; save(); } } });
    put(step, [kept(), h1(T.words_h), el('div', { 'class': 'fields' }, el('div', { 'class': 'f' }, t))], quiet, btn(T.next, next));
  }
  function waterStep(step, quiet) {
    var w = el('div', { 'class': 'water-now' }); w.appendChild(document.getElementById('water-steps').content.cloneNode(true));
    put(step, [w, btn(T.go_on, function () { D.goOn = true; go('q:where'); }, 'btn plain wide')], quiet);
  }

  // ---------------------------------------------------------------- the time
  function headFor() { return [h1(meet() === 'visit' ? T.visit_h : T.call_h), line(meet() === 'visit' ? T.visit_p : T.call_p, 'lead'), line(T.request, 'quiet')]; }
  function slot(day, t, pick, on) {
    return el('button', { type: 'button', 'class': 'time', 'aria-pressed': String(!!on), 'aria-label': X.day(day, L) + ', ' + X.clock(t), on: { click: function () {
      box.querySelectorAll('.time').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true');
      setTimeout(function () { pick(day, t); }, calm ? 40 : 170);
    } } }, X.clock(t));
  }
  function dayList(list, pick) {
    return el('div', { 'class': 'days' }, list.map(function (d) { return el('section', {}, el('h2', {}, X.day(d.date, L).replace(/^./, function (c) { return c.toUpperCase(); })), el('div', { 'class': 'times' }, d.times.map(function (t) { return slot(d.date, t, pick, d.date === D.day && t === D.time); }))); }));
  }
  function timeStep(step, quiet) {
    if (!timesKnown) return put(step, headFor().slice(0, 2).concat(el('p', { 'class': 'quiet', role: 'status' }, T.checking)), quiet);
    var all = days(), cut = moreDays ? all.length : 4;
    var list = dayList(all.slice(0, cut), function (day, t) { D.day = day; D.time = t; if (D.spare === day + 'T' + t) D.spare = ''; next(); });
    var more = all.length > cut ? btn(T.more_days, function () { moreDays = true; var n = cut; timeStep(step, true); var s = box.querySelectorAll('.days section')[n]; if (s) s.querySelector('button').focus(); }, 'btn plain wide later') : null;
    put(step, [kept()].concat(headFor(), list, more, btn(T.none, function () { D.a.meet = 'text'; D.day = D.time = D.spare = ''; go('who'); }, 'link skip-it')), quiet);
  }
  function freeStep(step, quiet) {
    put(step, [kept(), h1(T.free_h), line(meet() === 'visit' ? T.free_visit : T.free_call, 'lead'), line(T.request, 'quiet'),
      checks(T.best.map(function (b) { return { id: b[0], name: b[1] }; }), D.best, function (set) { D.best = set; save(); }, 'any')], quiet, btn(T.next, next));
  }

  // ---------------------------------------------------------------- who, and send
  function mark(id, msg) {
    var i = document.getElementById('f-' + id), e = document.getElementById('e-' + id);
    if (i) { if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
    if (e) e.textContent = msg || '';
  }
  function wrapField(id, label, input) { return el('div', { 'class': 'f' }, el('label', { 'for': 'f-' + id }, label), input, el('p', { 'class': 'err', id: 'e-' + id, role: 'alert' })); }
  function field(id, label, o) {
    return wrapField(id, label, el(o.area ? 'textarea' : 'input', { id: 'f-' + id, name: id, type: o.area ? null : o.type || 'text', inputmode: o.mode, autocomplete: o.auto || 'off', autocapitalize: o.caps, rows: o.area ? 3 : null, maxlength: o.max || 160,
      required: o.need, enterkeyhint: o.area ? null : 'next', 'aria-describedby': 'e-' + id, value: D.f[id] || '', on: { input: function () { D.f[id] = this.value; save(); mark(id, ''); } } }));
  }
  function townField(label) {
    var other = el('div', { 'class': 'f', hidden: D.f.town !== '*' }, el('label', { 'for': 'f-town2' }, T.town_other),
      el('input', { id: 'f-town2', type: 'text', autocomplete: 'address-level2', maxlength: 80, 'aria-describedby': 'e-town', value: D.f.town2 || '', on: { input: function () { D.f.town2 = this.value; save(); mark('town', ''); } } }));
    var sel = el('select', { id: 'f-town', name: 'town', required: true, 'aria-describedby': 'e-town', on: { change: function () { D.f.town = this.value; other.hidden = this.value !== '*'; save(); mark('town', ''); if (this.value === '*') other.querySelector('input').focus(); } } },
      el('option', { value: '' }, T.town_pick), Q.towns.map(function (t) { return el('option', { value: t }, t); }), el('option', { value: '*' }, Q.other_town[L]));
    sel.value = D.f.town || '';
    return [wrapField('town', label, sel), other];
  }
  function town() { return D.f.town === '*' ? (D.f.town2 || '').trim() : D.f.town || ''; }
  function spareField() {        // a second time, in case the first one is taken
    var sel = el('select', { id: 'f-spare', on: { change: function () { D.spare = this.value; save(); } } }, el('option', { value: '' }, T.backup_none));
    days().forEach(function (d) {
      var g = el('optgroup', { label: X.day(d.date, L) });
      d.times.forEach(function (t) { var v = d.date + 'T' + t; if (v !== D.day + 'T' + D.time) g.appendChild(el('option', { value: v }, X.day(d.date, L) + ', ' + X.clock(t))); });
      if (g.children.length) sel.appendChild(g);
    });
    if (sel.children.length < 2) return null;
    sel.value = D.spare;
    return wrapField('spare', T.backup_h, sel);
  }
  var KINDS_OF = { name: { auto: 'name', max: 120, caps: 'words' }, phone: { type: 'tel', mode: 'tel', auto: 'tel', max: 40 }, email: { type: 'email', mode: 'email', auto: 'email' }, company: { auto: 'organization', max: 120 }, address: { auto: 'street-address' }, note: { area: true, max: 1500 } };
  function whoStep(step, quiet) {
    var k = kind(), defs = Q.fields[k.id === 'property_manager' ? 'property_manager' : 'home'], rows = [], at = D.day && D.time;
    defs.forEach(function (d) {
      if (d.id === 'note' && at) rows.push(spareField());
      if (d.id === 'town') { rows = rows.concat(townField(d[L])); return; }
      var o = { need: d.required }; Object.keys(KINDS_OF[d.id] || {}).forEach(function (x) { o[x] = KINDS_OF[d.id][x]; }); rows.push(field(d.id, d[L], o));
    });
    var fail = el('div', { 'class': 'fail', role: 'alert', hidden: true }, el('p', {}, T.failed), el('a', { 'class': 'link', href: '#' }, T.textit));
    var trap = el('input', { id: 'f-web', name: '_gotcha', tabindex: '-1', autocomplete: 'off' }), b = el('button', { type: 'submit', 'class': 'btn wide' }, Q.send[L]);
    var form = el('form', { 'class': 'fields', novalidate: true, on: { submit: function (e) { e.preventDefault(); send(b, fail, trap); } } }, rows,
      el('p', { 'class': 'hp', 'aria-hidden': 'true' }, el('label', { 'for': 'f-web' }, T.hp), trap),
      el('div', {}, b, fail, el('p', { 'class': 'quiet after-send' }, Q.consent[L] + ' ', el('a', { href: conf.privacy }, T.privacy_word))));
    var free = !at && D.best.length ? D.best.map(function (x) { return T.best.filter(function (y) { return y[0] === x; })[0][2]; }).join(', ') : '';
    var when = meet() === 'visit' || meet() === 'call' ? (meet() === 'visit' ? T.w_visit : T.w_call) + (at ? ', ' + X.day(D.day, L) + ', ' + X.clock(D.time) : free ? ', ' + free : '') : T.w_text;
    put(step, [kept(), h1(T.who_h), el('div', { 'class': 'picked' }, el('p', {}, el('b', {}, k[L]), el('br'), when), btn(T.change, function () { go(steps().indexOf('time') > -1 ? 'time' : steps().indexOf('free') > -1 ? 'free' : 'q:meet'); }, 'link')), form, review()], quiet);
  }
  function review() {
    return el('details', { 'class': 'review' }, el('summary', {}, T.review), el('dl', {}, lines(L).map(function (r) {
      return el('div', {}, el('dt', {}, r[0]), el('dd', {}, r[1]), r[2] ? el('button', { type: 'button', 'class': 'link', 'aria-label': T.change + ': ' + r[0], on: { click: function () { go(r[2]); } } }, T.change) : null);
    })));
  }
  // everything they said, in words: [question, answer, screen]
  function lines(lang) {
    var k = kind(), W = lang === L ? T : T.es, out = [];
    if (!k) return out;
    out.push([W.s_kind, k[lang], 'kind']);
    if (D.words.trim()) out.push([W.words_label, D.words.trim(), 'words']);
    k.questions.forEach(function (q) {
      var v = [].concat(D.a[q.id] || []);
      if (v.length) out.push([q[lang], v.map(function (x) { return q.options.filter(function (o) { return o.id === x; })[0][lang]; }).join(', '), 'q:' + q.id]);
    });
    if (D.day && D.time) out.push([W.s_time, X.day(D.day, lang) + ', ' + X.clock(D.time), 'time']);
    if (D.spare) out.push([W.s_backup, X.day(D.spare.slice(0, 10), lang) + ', ' + X.clock(D.spare.slice(11)), '']);
    if (!D.day && D.best.length && /call|visit/.test(meet())) out.push([W.s_free, D.best.map(function (b) { return W.best.filter(function (x) { return x[0] === b; })[0][1]; }).join(', '), 'free']);
    return out;
  }

  function check() {
    var need = kind().id === 'property_manager' ? { name: T.e_name, company: T.e_company, phone: Q.e_phone[L], email: T.e_mail, address: T.e_address } : { name: T.e_name, phone: Q.e_phone[L], town: T.e_town };
    var first = null;
    Object.keys(need).forEach(function (id) {
      var v = id === 'town' ? town() : (D.f[id] || '').trim();
      var bad = !v || (id === 'phone' && X.digits(v).length < 10) || (id === 'email' && !X.isMail(v));
      mark(id, bad ? need[id] : '');
      if (bad && !first) first = document.getElementById(id === 'town' && D.f.town === '*' ? 'f-town2' : 'f-' + id);
    });
    if (first) first.focus();
    return !first;
  }
  function asText() {
    var w = lines(L).map(function (r) { return r[0].replace(/[:.]$/, '') + ' ' + r[1] + '.'; });
    return [T.hello].concat(w, [D.f.note, D.f.address, town(), (D.f.name || '').trim()].filter(Boolean)).join('\n');
  }
  function send(b, fail, trap) {
    fail.hidden = true;
    if (!check()) return;
    var F = D.f, pm = kind().id === 'property_manager', es = lines('es'), answers = {};
    kind().questions.forEach(function (q) { if (D.a[q.id]) answers[q.id] = D.a[q.id]; });
    if (D.like) answers['Foto que le gustó'] = D.like;
    var fields = {
      cid: D.cid, lang: L, page: location.pathname, work: D.kind, answers: JSON.stringify(answers), name: F.name.trim(), phone: F.phone.trim(), email: pm ? F.email.trim() : '',
      town: pm ? '' : town(), address: pm ? F.address.trim() : '', message: [D.words, F.note].filter(Boolean).join('\n\n'), company: pm ? F.company : '', work_order: pm ? F.order_number : '',
      best_time: (es.filter(function (r) { return r[2] === 'free'; })[0] || [])[1] || '', photo_count: 0, _gotcha: trap.value
    };
    if (D.day && D.time) { fields.slot_kind = meet(); fields.slot = D.day + 'T' + D.time; fields.slot_2 = D.spare; }
    var plain = { first_name: fields.name, phone: fields.phone, email: fields.email, city: fields.town || fields.address, service: D.kind, language: L, _gotcha: trap.value,
      message: es.map(function (r) { return r[0] + ' ' + r[1]; }).concat(pm ? ['Compañía: ' + F.company, F.order_number ? 'Orden: ' + F.order_number : ''] : [], pm ? 'Dirección: ' + F.address : '', F.note || '', D.like ? 'Foto que le gustó: ' + D.like : '').filter(Boolean).join('\n') };
    b.setAttribute('aria-busy', 'true'); b.disabled = true; b.textContent = T.sending;
    X.request(fields, plain).then(function (r) {
      var d = r.data || {}, k = d.booking || null;
      sent = { via: r.via, ref: d.ref || '', key: d.photo_key || '', link: d.link || '', ics: d.ics || '', name: fields.name.split(' ')[0], kind: D.kind, meet: meet(), email: fields.email,
        day: D.day, time: D.time, min: k && k.minutes || (meet() === 'visit' ? 45 : 15), again: !!d.again, asked: !!(k && k.status === 'asked'), taken: !!(k && k.status === 'taken'), open: k && k.days || [], late: X.closedNow(), photos: 0,
        fields: { cid: D.cid, lang: L, name: fields.name, phone: fields.phone } };
      sentBox.set(sent); draft.clear(); D = fresh(); moreDays = false;
      var n = history.state && history.state.n || 0;
      if (n > 0) history.go(-n);      // so Back from here leaves the form instead of walking through it again
      else { history.replaceState({ s: 'sent', n: 0 }, '', '#sent'); done(); }
    }).catch(function () {
      fail.hidden = false; fail.querySelector('a').href = X.sms(asText());
      b.removeAttribute('aria-busy'); b.disabled = false; b.textContent = Q.send[L]; b.focus();
    });
  }

  // ---------------------------------------------------------------- we got it
  function done() {
    var s = sent, k = Q.kinds.filter(function (x) { return x.id === s.kind; })[0], what = s.meet === 'visit' ? T.a_visit : T.a_call, text;
    if (s.day && !s.taken) text = fill(s.meet === 'call' || !conf.minutes ? T.done_on : T.done_at, { what: what, day: X.day(s.day, L), from: X.clock(s.time), to: X.clock(X.after(s.time, s.min)) });
    else if (s.email) text = fill(T.done_mail, { email: s.email });
    else text = s.meet === 'text' || !s.meet ? fill(T.done_text, { said: k.said[L] }) : fill(T.done_free, { what: what });
    if (s.again) text = fill(T.done_again, { ref: s.ref }) + (s.asked ? ' ' + fill(T.done_free, { what: what }) : '');
    put('sent', [el('div', { 'class': 'done-mark' }, icon('m5 17 8 8L27 7', 32, 32, 4)), h1(fill(T.done_h, { name: s.name })),
      s.taken ? null : line(text, 'lead'),
      s.kind === 'leak' ? el('p', { 'class': 'urgent' }, T.done_water + ' ', el('a', { 'class': 'num', href: 'tel:' + S.phone }, '(415) 652-9745')) : null,
      s.taken ? again() : null,
      s.ref && !s.again ? line(fill(T.ref, { ref: s.ref })) : null, conf.promise ? line(T.done_promise) : null, s.late && conf.hours ? line(T.done_hours) : null,
      photos(k), s.key ? later() : null,
      el('div', { 'class': 'then' }, s.ics && !s.taken ? el('a', { 'class': 'link', href: s.ics }, T.calendar) : null, s.link ? el('a', { 'class': 'link', href: s.link }, T.own_page) : null, el('a', { 'class': 'link', href: conf.next }, T.what_next),
        btn(T.again, function () { sentBox.clear(); sent = null; D = fresh(); go('kind'); }, 'link'))]);
    count.textContent = ''; backB.hidden = true; lang.hidden = true;
  }
  // the time went to someone else while they were typing: the request is safe, pick again
  function again() {
    var sec = el('section', { 'class': 'part' }, el('h2', {}, T.taken_h), el('p', {}, T.taken_p));
    if (sent.open.length) sec.appendChild(dayList(sent.open.slice(0, 4), function (day, t) {
      var f = {}; Object.keys(sent.fields).forEach(function (x) { f[x] = sent.fields[x]; }); f.slot_kind = sent.meet; f.slot = day + 'T' + t;
      X.post(f).then(function (d) {
        if (d.booking && d.booking.status === 'taken') sent.open = d.booking.days || [];
        else { sent.taken = false; sent.again = false; sent.day = day; sent.time = t; sent.ics = d.ics || sent.ics; sent.link = d.link || sent.link; }
        sentBox.set(sent); done();
      }).catch(function () { sec.appendChild(el('p', { 'class': 'err', role: 'alert' }, T.failed_short)); });
    }));
    return sec;
  }
  function photos(k) {
    var byText = el('a', { href: X.sms(T.photos_sms + (sent.ref ? ' ' + sent.ref : '') + ', ' + sent.name + '. ') }, sent.key ? T.photos_text : T.photos_only_text);
    var sec = el('section', { 'class': 'part', 'aria-labelledby': 'ph-h' }, el('h2', { id: 'ph-h' }, T.photos_h), el('ul', { 'class': 'hints' }, k.photos.map(function (p) { return el('li', {}, p[L]); })));
    if (sent.key) {
      var list = el('ul', { 'class': 'thumbs' }), said = el('p', { 'class': 'said', role: 'status' }, count_());
      var input = el('input', { type: 'file', accept: 'image/*', multiple: true, id: 'pics', 'class': 'vh', on: { change: function () { var f = Array.prototype.slice.call(this.files); this.value = ''; upload(f, list, said); } } });
      sec.appendChild(el('div', { 'class': 'pickfile' }, input, el('label', { 'for': 'pics', 'class': 'btn wide' }, T.photos_b))); sec.appendChild(said); sec.appendChild(list);
    }
    sec.appendChild(el('p', { 'class': 'quiet' }, byText));
    return sec;
  }
  function count_() { return sent.photos ? sent.photos === 1 ? T.photos_ok1 : fill(T.photos_ok, { n: sent.photos }) : ''; }
  function upload(files, list, said) {
    var room = S.maxPhotos - sent.photos, extra = files.length > room, i = 0;
    files = files.slice(0, Math.max(0, room));
    (function one() {
      if (i >= files.length) { said.textContent = [count_(), extra ? T.photos_full : ''].filter(Boolean).join(' '); return; }
      var file = files[i], state = el('span', { 'class': 'state' }), row = el('li', { 'class': 'going' }, el('img', { src: URL.createObjectURL(file), alt: '' }), state);
      list.appendChild(row); i++;
      function trySend(then) {
        row.className = 'going'; state.textContent = ''; said.textContent = fill(T.photos_n, { n: i, m: files.length });
        X.photo(sent.key, file).then(function (r) {
          if (r === 'ok') { sent.photos++; sentBox.set(sent); row.className = 'ok'; state.appendChild(tick()); }
          else { row.className = 'bad'; state.textContent = r === 'full' ? T.photos_full : T.photos_no; }
        }, function (err) {
          if (/^4(00|10)$/.test(err.message)) { sent.key = ''; sentBox.set(sent); done(); return new Promise(function () {}); }   // the request is gone: stop
          row.className = 'bad';
          var again = btn(T.photos_bad, function () { trySend(function () { said.textContent = count_(); }); }, 'link');
          state.appendChild(again);
          window.addEventListener('online', function () { if (again.isConnected) again.click(); }, { once: true });      // the signal came back
        }).then(then);
      }
      trySend(one);
    })();
  }
  function later() {      // two small things that are easier to ask once the request is safe
    var out = el('p', { 'class': 'said', role: 'status' });
    var push = function (o) { X.late(sent.key, o).then(function () { out.textContent = T.late_saved; }, function () { out.textContent = T.failed_short; }); };
    var sec = el('section', { 'class': 'part' });
    if (sent.meet === 'visit') {
      var a = el('input', { id: 'late-a', type: 'text', autocomplete: 'street-address', maxlength: 160 });
      sec.appendChild(el('form', { 'class': 'f late', on: { submit: function (e) { e.preventDefault(); if (a.value.trim()) push({ address: a.value.trim() }); } } }, el('label', { 'for': 'late-a' }, T.late_address), a, el('button', { type: 'submit', 'class': 'btn plain' }, T.late_save)));
    }
    var sel = el('select', { id: 'late-h', on: { change: function () { if (this.value) push({ heard: this.value }); } } }, el('option', { value: '' }, T.town_pick_one), Q.found_us.options.map(function (o) { return el('option', { value: o.id }, o[L]); }));
    sec.appendChild(el('div', { 'class': 'f' }, el('label', { 'for': 'late-h' }, Q.found_us[L]), sel)); sec.appendChild(out);
    return sec;
  }

  // ---------------------------------------------------------------- start
  var p = new URLSearchParams(location.search), k0 = p.get('kind');
  if (k0 && Q.kinds.some(function (k) { return k.id === k0; })) {
    if (sent) { sentBox.clear(); sent = null; }
    setKind(k0); D.like = (p.get('like') || '').replace(/[^\w -]/g, '').slice(0, 60);
    var first = kind().questions[0], a0 = p.get('a'), known = first.options.some(function (o) { return o.id === a0; });
    if (known) { D.a[first.id] = first.many ? [a0] : a0; if (first.id === 'now') D.goOn = false; }
    D.step = k0 === 'other' ? 'words' : known && !first.many ? beside('q:' + first.id, 1) : 'q:' + first.id;
    save(); history.replaceState({ s: D.step, n: 0 }, '', mark_(D.step)); show(D.step, true);
  } else if (sent && !draft.get()) {
    history.replaceState({ s: 'sent', n: 0 }, '', mark_('sent')); done();
  } else {
    sent = null;
    var nav = performance.getEntriesByType && (performance.getEntriesByType('navigation')[0] || {}).type || '';
    if (D.step !== 'kind' && !/reload|back_forward/.test(nav)) notice = T.resumed;
    history.replaceState({ s: D.step, n: history.state && history.state.n || 0 }, '', mark_(D.step)); show(D.step, true);
  }
})();
