'use strict';
var Practice = (function () {
  var P = null, N = 10;
  var KINDS = [
    { id: 'cloze', ic: 'gap', t: 'Completar la frase', d: 'Tocá el espacio y elegí la palabra que falta.' },
    { id: 'listen', ic: 'ear', t: 'Escuchar y elegir', d: 'Escuchá en alemán y elegí qué significa.' },
    { id: 'swiss', ic: 'mount', t: 'Entender el suizo', d: 'Expresiones que dicen las personas mayores en Zúrich.' },
    { id: 'speak', ic: 'mic', t: 'Hablar y comparar', d: 'Repetí la frase, grabate y compará.' },
    { id: 'order', ic: 'order', t: 'Ordenar la frase', d: 'Escuchá y poné las palabras en orden.' },
    { id: 'dialog', ic: 'chat', t: 'Diálogos cortos', d: 'Alguien te habla: elegí la respuesta adecuada.' }
  ];
  function tile(k) { return '<button type="button" class="tile" data-act="start" data-kind="' + k.id + '">' + icon(k.ic) + '<span><b>' + k.t + '</b><small>' + k.d + '</small></span></button>'; }
  function daily() { var i = today() % KINDS.length; return [KINDS[i], KINDS[(i + 3) % KINDS.length]].map(tile).join(''); }
  function hub() {
    return '<header class="top"><h1>Practicar</h1><p>Ejercicios de unos cinco minutos. No cambian el plan de tus tarjetas.</p></header><div class="hub">' +
      KINDS.map(tile).join('') + '</div>';
  }
  /* Zuerst Fehler vom letzten Mal, dann Neues, dann was am längsten her ist */
  function choose(kind, pool) {
    function score(x) { var s = S.prac[kind + ':' + x.id]; return !s ? 1 : s.bad ? 0 : 2 + s.last / 1e13; }
    var a = shuffle(pool).sort(function (x, y) { return score(x) - score(y); });
    return shuffle(a.slice(0, N));
  }
  function known(filter) {  // bevorzugt Karten, die sie schon gesehen hat
    var all = Deck.ordered().filter(function (c) { return Deck.on(c) && filter(c); });
    var seen = all.filter(function (c) { return S.prog[c.id + ':d'] || S.prog[c.id + ':c'] || S.prog[c.id + ':e']; });
    return seen.length >= 20 ? seen : seen.concat(all.filter(function (c) { return seen.indexOf(c) < 0; }).slice(0, 30 - seen.length));
  }
  function sentences(min, max) {
    var out = [];
    known(function (c) { return c.k !== 'm'; }).forEach(function (c) {
      var s = c.k === 'f' ? { id: c.id, de: c.de, es: c.es, c: c, w: 'w' } : { id: c.id, de: c.ex, es: c.exEs, c: c, w: 'e' }, n = s.de.split(' ').length;
      if (n >= min && n <= max && !/[.!?] /.test(s.de)) out.push(s);
    });
    return out;
  }
  function start(kind) {
    var pool = kind === 'cloze' ? CLOZE : kind === 'dialog' ? DIALOGS : kind === 'swiss' ? known(function (c) { return c.k === 'm'; }) : kind === 'listen' ? known(function (c) { return c.k !== 'm'; }) : sentences(kind === 'order' ? 4 : 3, kind === 'order' ? 9 : 14);
    if (pool.length < 4) return UI.toast('Activá más temas en Inicio para este ejercicio.');
    P = { kind: kind, items: choose(kind, pool), i: 0, good: 0 };
    App.full(true); step();
  }
  function step() {
    Sound.stop(); P.bad = false; P.done = false;
    if (P.i >= P.items.length) return finish();
    P.x = P.items[P.i];
    ({ cloze: cloze, listen: listen, swiss: listen, speak: speak, order: order, dialog: dialog })[P.kind](true);
  }
  function frame(body, foot) {
    UI.show('<div class="full"><div class="bar">' + round('pquit', 'x', 'Salir') + '<div class="prog" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="' + P.items.length + '" aria-valuenow="' + P.i + '"><i style="width:' + (P.i / P.items.length * 100) + '%"></i></div><span class="num">' + (P.i + 1) + ' / ' + P.items.length + '</span></div><div class="stage">' + body + '</div><div class="foot">' + (foot || '') + '</div></div>');
  }
  function settle() {
    if (P.done) return; P.done = true; if (!P.bad) P.good++;
    var k = P.kind + ':' + P.x.id, s = S.prac[k] || { n: 0 };
    S.prac[k] = { n: s.n + 1, bad: P.bad, last: Date.now() }; saveKV('prac'); logAdd('p', 1);
  }
  var NEXT = btn('pnext', 'Siguiente', 'btn big');
  function verdict(why) { return '<div class="verdict"><b>' + icon('check') + (P.bad ? 'Ahora sí, correcto' : '¡Muy bien!') + '</b>' + (why ? '<p lang="es">' + esc(why) + '</p>' : '') + '</div>'; }
  function finish() {
    var n = P.items.length;
    UI.show('<div class="full end"><img src="icons/icon-192.png" alt=""><h1>Ejercicio terminado</h1><p class="lead">' + (P.kind === 'speak' ? 'Practicaste ' + n + ' frases en voz alta.' : P.good + ' de ' + n + ' correctas al primer intento.') + '</p><p>' + (P.good < n ? 'Las que fallaste vuelven primero la próxima vez.' : 'Todo salió bien a la primera.') + '</p>' + btn('start', 'Otra ronda', 'btn big', '', 'data-kind="' + P.kind + '"') + btn('pquit', 'Volver', 'btn soft big') + '</div>');
  }

  /* ---------- Lücken mit kleinem Fenster im Satz ---------- */
  function clozeText(x) { return x.s.replace(/\{(\d)\}/g, function (_, i) { return x.g[i][0]; }); }
  function cloze(first) {
    var x = P.x;
    if (first) { P.sel = x.g.map(function () { return null; }); P.wrong = x.g.map(function () { return []; }); P.opts = x.g.map(shuffle); }
    var html = esc(x.s).replace(/\{(\d)\}/g, function (_, i) {
      var v = P.sel[i], bad = v && P.wrong[i].indexOf(v) >= 0, cls = P.done || (v && P.checked && v === x.g[i][0]) ? 'ok' : bad ? 'bad' : v ? 'has' : '';
      return '<button type="button" class="gap ' + cls + '" data-act="gap" data-i="' + i + '" aria-haspopup="listbox" aria-label="Espacio ' + (+i + 1) + (v ? ': ' + esc(v) : ', vacío') + '"' + (P.done ? ' disabled' : '') + '>' + (v ? esc(v) : '<i>▾</i>') + '</button>';
    });
    frame('<h2 class="q">Completá la frase</h2><p class="sentence" lang="de">' + html + '</p>' +
      (P.done ? '<div class="row mid">' + btn('sayz', 'Escuchar', 'btn soft', 'play') + '</div><p class="trans">' + esc(x.es) + '</p>' + verdict(x.why) :
        P.checked && P.bad ? '<p class="hint bad-t">Casi. Tocá la palabra marcada y probá otra.</p>' : '<p class="hint">Tocá el espacio para ver las opciones.</p>'), P.done ? NEXT : '');
  }
  function openGap(i, el) {
    closeGap(); var r = el.getBoundingClientRect(), m = document.createElement('div');
    m.id = 'pop'; m.setAttribute('role', 'listbox'); m.lang = 'de';
    m.innerHTML = P.opts[i].map(function (o) { return '<button type="button" role="option" data-act="pick" data-i="' + i + '" data-v="' + esc(o) + '"' + (P.wrong[i].indexOf(o) >= 0 ? ' disabled' : '') + '>' + esc(o) + '</button>'; }).join('');
    document.body.appendChild(m);
    var w = m.offsetWidth, h = m.offsetHeight, left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 12));
    var up = r.bottom + h + 20 > window.innerHeight && r.top > h + 20;
    m.style.left = left + window.pageXOffset + 'px'; m.style.top = (up ? r.top - h - 12 : r.bottom + 12) + window.pageYOffset + 'px';
    m.style.setProperty('--tip', (r.left + r.width / 2 - left) + 'px'); m.className = up ? 'up' : '';
    var b = m.querySelector('button:not([disabled])'); if (b) b.focus({ preventScroll: true });
  }
  function closeGap() { var m = document.getElementById('pop'); if (m) m.remove(); }
  document.addEventListener('click', function (e) { if (!e.target.closest('#pop') && !e.target.closest('.gap')) closeGap(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeGap(); });
  window.addEventListener('resize', closeGap);
  function pick(i, v) {
    closeGap(); P.sel[i] = v;
    if (P.sel.indexOf(null) < 0) {
      P.checked = true; var ok = true;
      P.x.g.forEach(function (g, j) { if (P.sel[j] !== g[0]) { ok = false; P.bad = true; if (P.wrong[j].indexOf(P.sel[j]) < 0) P.wrong[j].push(P.sel[j]); } });
      if (ok) { settle(); Sound.say(clozeText(P.x), 'de'); }
    } else P.checked = false;
    cloze();
  }

  /* ---------- Hören / Mundart: vier Bedeutungen ---------- */
  function listen(first) {
    var c = P.x, m = c.k === 'm', rec = S.rec[c.id + ':w'];
    if (first) {
      var others = shuffle(Deck.all().filter(function (o) { return !o.hidden && o.id !== c.id && o.k === c.k && o.es !== c.es && o.de !== c.de; }));
      others.sort(function (a, b) { return (b.t === c.t) - (a.t === c.t); });
      var es = [c.es]; others.forEach(function (o) { if (es.length < 4 && es.indexOf(o.es) < 0) es.push(o.es); });
      P.opts = shuffle(es); P.wrong = [];
    }
    var head = m ? '<p class="word" lang="gsw">' + esc(c.ch) + '</p>' + (rec ? '<div class="row mid">' + btn('sayq', 'Escuchar', 'btn', 'play') + '</div>' : '') :
      '<div class="row mid">' + btn('sayq', 'Escuchar', 'btn listen', 'play') + btn('slow', 'Más lento', 'btn soft') + '</div>' + (P.done ? '' : P.text ? '<p class="word" lang="de">' + esc(german(c)) + '</p>' : '<p class="mid">' + btn('seetext', 'No puedo escuchar: ver el texto', 'link') + '</p>');
    frame('<h2 class="q">¿Qué significa?</h2>' + head + options(P.opts, c.es) +
      (P.done ? '<div class="answer">' + (m ? '<p><small>En alemán</small><b lang="de">' + esc(c.de) + '</b></p><p lang="gsw">' + esc(c.exCh) + '</p>' : '<p><b lang="de">' + esc(german(c)) + '</b></p>') + '<p lang="de">' + esc(c.ex) + '</p><p class="trans">' + esc(c.exEs) + '</p></div>' + verdict() : ''), P.done ? NEXT : '');
    if (first && (!m || rec)) Sound.card(c, 'w');
  }
  function options(list, right) {
    return '<div class="opts">' + list.map(function (o, i) { var bad = P.wrong.indexOf(o) >= 0, ok = P.done && o === right; return '<button type="button" class="opt ' + (bad ? 'bad' : ok ? 'ok' : '') + '" data-act="opt" data-i="' + i + '"' + (bad || P.done ? ' disabled' : '') + '>' + esc(o) + '</button>'; }).join('') + '</div>';
  }

  /* ---------- Sprechen: sich selbst aufnehmen und vergleichen ---------- */
  function speak(first) {
    if (first) { P.mine = null; P.live = false; }
    var x = P.x;
    frame('<h2 class="q">Repetí en voz alta</h2><p class="sentence" lang="de">' + esc(x.de) + '</p><p class="trans">' + esc(x.es) + '</p><div class="row mid">' + btn('sayq', 'Modelo', 'btn soft', 'play') +
      btn('mine', P.live ? 'Terminar' : P.mine ? 'Grabar otra vez' : 'Grabar mi voz', P.live ? 'btn live' : 'btn', P.live ? 'stop' : 'mic') + '</div>' +
      (P.mine && !P.live ? '<div class="row mid">' + btn('hearme', 'Mi voz', 'btn soft', 'play') + btn('compare', 'Comparar las dos', 'btn soft', 'ear') + '</div><p class="hint">¿Suena parecido? Fijate en el ritmo y en las vocales largas.</p>' : '<p class="hint">Tu grabación no se guarda.</p>'), btn('pnext', P.mine ? 'Siguiente' : 'Seguir sin grabar', 'btn big' + (P.mine ? '' : ' soft'), '', P.live ? 'disabled' : ''));
    if (first) Sound.card(x.c, x.w);
  }

  /* ---------- Satz bauen ---------- */
  function order(first) {
    var words = P.x.de.split(' ');
    if (first) { P.tok = words.map(function (w, i) { return { w: w, i: i }; }); do P.tok = shuffle(P.tok); while (P.tok.every(function (t, i) { return t.w === words[i]; })); P.put = []; P.miss = false; }
    function chip(t, put) { var pos = P.put.indexOf(t), cls = P.done ? 'ok' : put && P.miss && t.w !== words[pos] ? 'bad' : ''; return '<button type="button" class="chip ' + cls + '" data-act="chip" data-i="' + t.i + '"' + (P.done || (!put && pos >= 0) ? ' disabled' : '') + '>' + esc(t.w) + '</button>'; }
    frame('<h2 class="q">Ordená la frase</h2><p class="trans">' + esc(P.x.es) + '</p><div class="row mid">' + btn('sayq', 'Escuchar', 'btn soft', 'play') + '</div><div class="line" lang="de">' + P.put.map(function (t) { return chip(t, true); }).join('') + '</div><div class="bank" lang="de">' + (P.done ? '' : P.tok.map(function (t) { return chip(t, false); }).join('')) + '</div>' +
      (P.done ? verdict() : P.miss ? '<p class="hint bad-t">Tocá las palabras marcadas para quitarlas.</p>' : ''), P.done ? NEXT : '');
    if (first) Sound.card(P.x.c, P.x.w);
  }
  function chip(i) {
    var t = P.tok.filter(function (t) { return t.i === +i; })[0], at = P.put.indexOf(t), words = P.x.de.split(' ');
    if (at >= 0) P.put.splice(at, 1); else P.put.push(t);
    P.miss = false;
    if (P.put.length === words.length) { if (P.put.every(function (t, j) { return t.w === words[j]; })) { settle(); Sound.card(P.x.c, P.x.w); } else P.miss = P.bad = true; }
    order();
  }

  /* ---------- Mini-Dialoge ---------- */
  function dialog(first) {
    var x = P.x;
    if (first) { P.opts = shuffle(x.a.map(function (a) { return a[0]; })); P.wrong = []; P.hd = false; }
    var tr = {}; x.a.forEach(function (a) { tr[a[0]] = a[1]; });
    frame('<h2 class="q">' + esc(x.sit) + '</h2><div class="bubble"><p lang="' + (x.ch ? 'gsw' : 'de') + '">' + esc(x.ch || x.de) + '</p>' + (x.ch && (P.hd || P.done) ? '<p class="hd" lang="de">' + esc(x.de) + '</p>' : '') + (P.done ? '<p class="trans">' + esc(x.es) + '</p>' : '') + '</div><div class="row">' +
      (x.ch && !P.hd && !P.done ? btn('hd', 'Ver en alemán estándar', 'btn soft') : btn('sayq', x.ch ? 'Escuchar en alemán estándar' : 'Escuchar', 'btn soft', 'play')) + '</div><h3>¿Qué respondés?</h3>' + options(P.opts, x.a[0][0]) +
      (P.done ? '<p class="trans">' + esc(tr[x.a[0][0]]) + '</p>' + verdict(x.why) : P.wrong.length ? '<p class="hint bad-t">Esa respuesta no queda bien aquí. Probá otra.</p>' : ''), P.done ? NEXT : '');
    if (first && !x.ch) Sound.say(x.de, 'de');
  }

  UI.on({
    start: function (d) { start(d.kind); },
    pquit: function () { closeGap(); Sound.finish(); Sound.stop(); P = null; App.full(false); App.go('practice'); },
    pnext: function () { if (P.kind === 'speak') settle(); P.i++; P.text = false; P.checked = false; step(); },
    gap: function (d, el) { openGap(+d.i, el); }, pick: function (d) { pick(+d.i, d.v); },
    sayz: function () { Sound.say(clozeText(P.x), 'de'); },
    sayq: function () { if (P.kind === 'dialog') Sound.say(P.x.de, 'de'); else if (P.x.c) Sound.card(P.x.c, P.x.w); else Sound.card(P.x, 'w'); },
    slow: function () { var r = S.set.rate; S.set.rate = 0.6; Sound.card(P.x, 'w'); S.set.rate = r; },
    seetext: function () { P.text = true; listen(); }, hd: function () { P.hd = true; dialog(); },
    opt: function (d) {
      var v = P.opts[+d.i], right = P.kind === 'dialog' ? P.x.a[0][0] : P.x.es;
      if (v === right) { settle(); if (P.kind === 'dialog') Sound.say(right, 'de'); } else { P.wrong.push(v); P.bad = true; }
      (P.kind === 'dialog' ? dialog : listen)();
    },
    chip: function (d) { chip(d.i); },
    mine: function () {
      if (P.live) return Sound.finish();
      if (!Sound.canRecord()) return UI.toast('Aquí no se puede grabar.');
      var x = P.x; P.live = true; speak();
      Sound.record().then(function (a) { if (P && P.x === x) { P.mine = a; P.live = false; speak(); } }, function (e) { Rec.denied(e); if (P && P.x === x) { P.live = false; speak(); } });
    },
    hearme: function () { Sound.playBuf(P.mine); },
    compare: function () { var m = P.mine; Sound.card(P.x.c, P.x.w).then(function (ok) { if (ok && P && P.mine === m) Sound.playBuf(m); }); }
  });
  return { hub: hub, daily: daily };
})();
