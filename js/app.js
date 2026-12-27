'use strict';
var App = (function () {
  var view = 'home', find = { q: '', t: '', n: 60 }, T = null, $ = UI.$;
  var TABS = [['home', 'home', 'Inicio'], ['practice', 'gap', 'Practicar'], ['cards', 'cards', 'Tarjetas'], ['progress', 'chart', 'Progreso'], ['settings', 'gear', 'Ajustes']];
  function topicName(id) { var t = TOPICS.filter(function (t) { return t.id === id; })[0]; return t ? t.es : ''; }
  function full(on) { document.body.classList.toggle('fullscreen', on); }
  function go(v) {
    Rec.stop(); Sound.stop(); view = v; full(false);
    $('#tabs').innerHTML = TABS.map(function (t) { return '<button type="button" data-act="tab" data-v="' + t[0] + '"' + (t[0] === v ? ' aria-current="page"' : '') + '>' + icon(t[1]) + '<span>' + t[2] + '</span></button>'; }).join('');
    UI.show('<div class="page">' + ({ home: home, practice: Practice.hub, cards: cards, progress: progress, settings: settings })[v]() + '</div>');
    if (v === 'cards') list();
  }

  /* ---------- Start ---------- */
  function home() {
    var q = Deck.queue(Date.now()), due = q.learn.length + q.rev.length, nu = q.fresh.length, total = due + nu, h = new Date().getHours(), l = S.log[today()] || { r: 0, p: 0 };
    var on = TOPICS.filter(function (t) { return S.set.off.indexOf(t.id) < 0; }).length;
    return '<header class="top"><h1>' + (h < 4 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches') + '</h1></header>' + notices() +
      '<section class="hero"><img src="icons/icon-192.png" alt=""><div>' + (total ? '<p class="count"><b>' + total + '</b> ' + (total === 1 ? 'tarjeta' : 'tarjetas') + ' para hoy</p><p>' + due + ' para repasar y ' + nu + (nu === 1 ? ' nueva' : ' nuevas') + '</p>' + btn('study', l.r ? 'Seguir estudiando' : 'Empezar', 'btn big') :
        '<p class="count">Terminaste por hoy</p><p>' + (on ? 'Tu próximo repaso llega solo. Si querés, agregá más tarjetas.' : 'No hay ningún tema activado.') + '</p>' + (q.freshAll ? btn('more', 'Agregar 5 nuevas', 'btn big') : '')) + '</div></section>' +
      '<div class="hub two"><button type="button" class="tile" data-act="topics">' + icon('cards') + '<span><b>Temas</b><small>' + on + ' de ' + TOPICS.length + ' activados</small></span></button>' +
      '<button type="button" class="tile" data-act="edit">' + icon('plus') + '<span><b>Agregar una palabra</b><small>Algo nuevo que oíste en el trabajo</small></span></button></div>' +
      '<h2>Ejercicios de hoy</h2><div class="hub two">' + Practice.daily() + '</div>' +
      '<p class="today">Hoy: ' + (l.r || 0) + ' respuestas y ' + (l.p || 0) + ' ejercicios. ' + (streak() > 1 ? 'Llevás ' + streak() + ' días seguidos.' : '') + '</p>';
  }
  function notices() {
    var ipad = /iPad|iPhone/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, out = '';
    if (ipad && !alone) out += '<div class="note"><p><b>Instalá la aplicación primero.</b> En Safari tocá Compartir y después «Añadir a pantalla de inicio». Abrila siempre desde ese icono: lo que estudiés aquí en Safari no pasa a la aplicación.</p></div>';
    var worked = Object.keys(S.prog).length || Object.keys(S.user).length;
    if (worked && Date.now() - (S.lastBackup || S.firstUse) > 14 * DAY) out += '<div class="note"><p><b>Hacé una copia de seguridad.</b> Así no perdés tu progreso si le pasa algo al iPad.</p>' + btn('backup', 'Hacer copia', 'btn soft') + '</div>';
    return out;
  }
  function streak() {
    var t = today(), n = 0, ok = function (d) { var e = S.log[d]; return e && (e.r || e.p); };
    if (!ok(t)) t--; while (ok(t)) { n++; t--; } return n;
  }
  function topics() {
    var cnt = {}; Deck.all().forEach(function (c) { if (!c.hidden) cnt[c.t] = (cnt[c.t] || 0) + 1; });
    UI.modal('<h2>Temas</h2><p>Solo estudiás los temas activados. Tu progreso en los demás se conserva.</p>' + GROUPS.map(function (g) {
      return '<fieldset><legend>' + g.es + '</legend>' + TOPICS.filter(function (t) { return t.g === g.id; }).map(function (t) { return '<label class="check"><input type="checkbox" data-topic="' + t.id + '"' + (S.set.off.indexOf(t.id) < 0 ? ' checked' : '') + '><span>' + t.es + '</span><small>' + (cnt[t.id] || 0) + '</small></label>'; }).join('') + '</fieldset>';
    }).join('') + '<div class="row end sticky">' + btn('close', 'Listo') + '</div>', function () { go('home'); });
  }

  /* ---------- Lernen ---------- */
  function study() { T = { turn: 0, last: null, undo: null }; full(true); nextCard(); }
  function nextCard() {
    Sound.stop(); T.open = false; T.k = Deck.next(Date.now(), T.turn, T.last);
    if (!T.k) {
      var l = S.log[today()] || {}; T = null;
      UI.show('<div class="full end"><img src="icons/icon-192.png" alt=""><h1>¡Listo por hoy!</h1><p class="lead">Respondiste ' + (l.r || 0) + ' veces. Mañana te espera el próximo repaso.</p>' + btn('tab', 'Hacer un ejercicio', 'btn big', '', 'data-v="practice"') + btn('tab', 'Volver al inicio', 'btn soft big', '', 'data-v="home"') + '</div>'); return;
    }
    card(true);
  }
  function card(first) {
    var k = T.k.split(':'), c = Deck.get(k[0]), d = k[1], q = Deck.queue(Date.now()), left = q.learn.length + q.rev.length + q.fresh.length, p = S.prog[T.k], id = c.id, now = Date.now();
    var de = '<p class="word ' + (c.k === 'f' ? 'long' : '') + '" lang="de">' + esc(german(c)) + '</p>', es = '<p class="word ' + (c.k === 'f' ? 'long' : '') + '">' + esc(c.es) + '</p>', ch = '<p class="word" lang="gsw">' + esc(c.ch) + '</p>', front, back;
    var rw = S.rec[id + ':w'], re = S.rec[id + ':e'];
    if (d === 'c') {
      front = ch + (rw ? speakBtn(id, 'w', 'Escuchar en suizo') : '');
      back = pair('Alemán', '<b lang="de">' + esc(c.de) + '</b>', speakBtn(id, 'h')) + pair('Español', '<b>' + esc(c.es) + '</b>', '') +
        (!c.exCh && !c.ex && !c.exEs ? '' : '<div class="ex"><div class="exl"><p lang="gsw">' + esc(c.exCh) + '</p>' + (re ? speakBtn(id, 'e', 'Escuchar ejemplo en suizo') : '') + '</div><div class="exl"><p lang="de">' + esc(c.ex) + '</p>' + (c.ex ? speakBtn(id, 'eh', 'Escuchar ejemplo') : '') + '</div><p class="trans">' + esc(c.exEs) + '</p></div>');
    } else {
      front = d === 'd' ? de + speakBtn(id, 'w') : es + speakBtn(id, 'es');
      back = (d === 'd' ? '<div class="ans">' + es + speakBtn(id, 'es') + '</div>' : '<div class="ans">' + de + speakBtn(id, 'w') + '</div>') + (c.k === 'n' ? '<p class="plural">' + (c.pl ? 'Plural: <b lang="de">' + esc(c.pl) + '</b>' : 'Sin plural habitual') + '</p>' : '') +
        (c.ex || c.exEs ? '<div class="ex"><div class="exl"><p lang="de">' + esc(c.ex) + '</p>' + (c.ex ? speakBtn(id, 'e', 'Escuchar ejemplo') : '') + '</div><p class="trans">' + esc(c.exEs) + '</p></div>' : '');
    }
    var ask = d === 'c' ? '¿Qué quiere decir?' : d === 'd' ? '¿Cómo se dice en español?' : '¿Cómo se dice en alemán?';
    var foot = T.open ? '<div class="rates">' + ['Otra vez', 'Difícil', 'Bien', 'Fácil'].map(function (n, i) { return '<button type="button" class="rate r' + (i + 1) + '" data-act="rate" data-g="' + (i + 1) + '"><b>' + n + '</b><small>' + FSRS.label(FSRS.rate(p || null, i + 1, now), now) + '</small></button>'; }).join('') + '</div>' : btn('flip', 'Mostrar la respuesta', 'btn big');
    UI.show('<div class="full"><div class="bar">' + round('quit', 'x', 'Salir') + '<span class="num">Quedan ' + left + '</span>' + (T.undo ? btn('undo', 'Deshacer', 'btn soft small', 'undo') : '<span></span>') + '</div><div class="stage"><article class="card' + (T.open ? ' open' : '') + '"><p class="tag">' + topicName(c.t) + (p ? '' : ' · nueva') + '</p><p class="ask">' + ask + '</p><div class="front">' + front + '</div>' + (T.open ? '<div class="back">' + back + '</div>' : '') + '</article></div><div class="foot">' + foot + '</div></div>');
    if (S.set.auto) { if (first && d === 'd') Sound.card(c, 'w'); else if (first && d === 'c' && rw) Sound.card(c, 'w'); else if (T.open && d === 'e' && !first) Sound.card(c, 'w'); }
  }
  function pair(l, v, b) { return '<div class="pair"><p><small>' + l + '</small>' + v + '</p>' + b + '</div>'; }
  function rate(g) {
    if (!T || !T.open) return; T.open = false;
    var k = T.k, old = S.prog[k] || null, day = today(), now = Date.now();
    S.prog[k] = FSRS.rate(old, g, now); DB.put('prog', k, S.prog[k]);
    logAdd('r', 1); if (!old) logAdd('n', 1);
    T.undo = { k: k, old: old, day: day }; T.last = k; T.turn++; nextCard();
  }
  function undo() {
    var u = T.undo, e = S.log[u.day]; if (!u) return;
    if (u.old) { S.prog[u.k] = u.old; DB.put('prog', u.k, u.old); } else { delete S.prog[u.k]; DB.del('prog', u.k); e.n--; }
    e.r--; saveKV('log'); T.undo = null; T.last = null; T.k = u.k; T.open = true; T.turn--; card();
  }

  /* ---------- Karten ---------- */
  function cards() {
    return '<header class="top"><h1>Tarjetas</h1></header><div class="tools"><input id="q" type="search" placeholder="Buscar en alemán, suizo o español" aria-label="Buscar" value="' + esc(find.q) + '" autocomplete="off" autocorrect="off" autocapitalize="off"><select id="ft" aria-label="Tema"><option value="">Todos los temas</option><option value="own"' + (find.t === 'own' ? ' selected' : '') + '>Mis tarjetas</option><option value="hidden"' + (find.t === 'hidden' ? ' selected' : '') + '>Ocultas</option>' + TOPICS.map(function (t) { return '<option value="' + t.id + '"' + (find.t === t.id ? ' selected' : '') + '>' + t.es + '</option>'; }).join('') + '</select></div><div class="row">' + btn('edit', 'Nueva tarjeta', 'btn', 'plus') + btn('series', 'Grabar suizo', 'btn soft', 'mic') + '</div><div id="list"></div>';
  }
  function list() {
    var q = norm(find.q.trim()), hit = Deck.all().filter(function (c) {
      if (find.t === 'hidden' ? !c.hidden : c.hidden) return false;
      if (find.t === 'own') { if (!c.own && !c.changed) return false; } else if (find.t && find.t !== 'hidden' && c.t !== find.t) return false;
      return !q || norm([c.ch, german(c), c.pl, c.es, c.exCh, c.ex, c.exEs].join(' ')).indexOf(q) >= 0;
    });
    if (q) { var r = function (c) { return [c.ch, c.de, c.es].some(function (x) { return x && norm(x).indexOf(q) >= 0; }) ? 0 : 1; }; hit.sort(function (a, b) { return r(a) - r(b); }); }
    $('#list').innerHTML = '<p class="found">' + hit.length + (hit.length === 1 ? ' tarjeta' : ' tarjetas') + '</p>' + (hit.length ? '<ul>' + hit.slice(0, find.n).map(function (c) { return '<li><button type="button" data-act="detail" data-id="' + esc(c.id) + '"><b lang="' + (c.ch ? 'gsw' : 'de') + '">' + esc(c.ch || german(c)) + '</b><span>' + esc(c.es) + '</span></button></li>'; }).join('') + '</ul>' : '<p class="empty">No encontramos nada. Podés crear una tarjeta nueva con esa palabra.</p>') + (hit.length > find.n ? btn('morelist', 'Mostrar más', 'btn soft') : '');
  }
  function detail(id) {
    var c = Deck.get(id), m = c.k === 'm', next = Deck.dirs(c).map(function (d) { var p = S.prog[id + ':' + d], n = { d: 'Alemán → español', e: 'Español → alemán', c: 'Comprensión' }[d]; return '<li>' + n + ': ' + (p ? p.st !== 2 ? 'aprendiendo' : dayNum(p.due) <= today() ? 'para repasar hoy' : 'próximo repaso el ' + new Date(p.due).toLocaleDateString('es', { day: 'numeric', month: 'long' }) : 'todavía no estudiada') + '</li>'; }).join('');
    UI.modal('<p class="tag">' + topicName(c.t) + '</p>' + (m ? '<div class="ans"><p class="word" lang="gsw">' + esc(c.ch) + '</p>' + (S.rec[id + ':w'] ? speakBtn(id, 'w') : '') + '</div>' : '') +
      '<div class="ans"><p class="' + (m ? 'sub' : 'word') + '" lang="de">' + esc(german(c)) + '</p>' + speakBtn(id, m ? 'h' : 'w') + '</div>' + (c.pl ? '<p class="plural">Plural: <b lang="de">' + esc(c.pl) + '</b></p>' : '') + '<div class="ans"><p class="sub">' + esc(c.es) + '</p>' + speakBtn(id, 'es', 'Escuchar en español') + '</div>' +
      '<div class="ex"' + (c.ex || c.exCh || c.exEs ? '' : ' hidden') + '>' + (m ? '<div class="exl"><p lang="gsw">' + esc(c.exCh) + '</p>' + (S.rec[id + ':e'] ? speakBtn(id, 'e') : '') + '</div>' : '') + '<div class="exl"><p lang="de">' + esc(c.ex) + '</p>' + (c.ex ? speakBtn(id, m ? 'eh' : 'e') : '') + '</div><p class="trans">' + esc(c.exEs) + '</p></div>' +
      '<h3>Grabación propia</h3>' + Rec.box(id + ':w', m ? c.ch : german(c)) + (c.exCh || c.ex ? Rec.box(id + ':e', m ? c.exCh : c.ex) : '') + '<h3>Repasos</h3><ul class="plain">' + next + '</ul><div class="row end wrap">' +
      btn('hide', c.hidden ? 'Volver a mostrar' : 'Ocultar', 'btn soft', '', 'data-id="' + esc(id) + '"') + btn('edit', 'Cambiar', 'btn soft', 'pen', 'data-id="' + esc(id) + '"') + btn('close', 'Cerrar') + '</div>', function () { Rec.stop(); if (view === 'cards') list(); });
  }
  function field(n, label, v, lang, req) { return '<label class="f"><span>' + label + (req ? '' : ' <small>(opcional)</small>') + '</span><textarea name="' + n + '" rows="1" lang="' + lang + '" autocapitalize="off">' + esc(v) + '</textarea></label>'; }
  function edit(id) {
    var c = id ? Deck.get(id) : { t: 'cuerpo', k: 'w', de: find.q && view === 'cards' ? find.q : '' }, kinds = { n: 'Sustantivo', w: 'Otra palabra', f: 'Frase', m: 'Alemán suizo' };
    UI.modal('<form id="form" data-id="' + esc(id || '') + '" class="k-' + c.k + '"><h2>' + (id ? 'Cambiar tarjeta' : 'Nueva tarjeta') + '</h2><p class="note">No escribás nombres ni datos de residentes o pacientes.</p><div class="cols"><label class="f"><span>Tipo</span><select name="k">' + Object.keys(kinds).map(function (k) { return '<option value="' + k + '"' + (k === c.k ? ' selected' : '') + '>' + kinds[k] + '</option>'; }).join('') + '</select></label><label class="f nosw"><span>Tema</span><select name="t">' + TOPICS.filter(function (t) { return t.id !== 'suizo'; }).map(function (t) { return '<option value="' + t.id + '"' + (t.id === c.t ? ' selected' : '') + '>' + t.es + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="sw">' + field('ch', 'Alemán suizo', c.ch, 'gsw', true) + '</div><div class="cols"><label class="f noun"><span>Artículo</span><select name="art">' + ['der', 'die', 'das'].map(function (a) { return '<option' + (a === c.art ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>' + field('de', 'Alemán', c.de, 'de', true) + '</div><div class="noun">' + field('pl', 'Plural', c.pl, 'de') + '</div>' + field('es', 'Español', c.es, 'es', true) +
      '<div class="sw">' + field('exCh', 'Ejemplo en suizo', c.exCh, 'gsw') + '</div>' + field('ex', 'Ejemplo en alemán', c.ex, 'de') + field('exEs', 'Ejemplo en español', c.exEs, 'es') +
      '<div class="row end wrap">' + (id && c.own ? btn('delcard', 'Borrar', 'btn soft', 'trash', 'data-id="' + esc(id) + '"') : '') + (id && c.changed ? btn('reset', 'Volver al original', 'btn soft', '', 'data-id="' + esc(id) + '"') : '') + btn('close', 'Cancelar', 'btn soft') + btn('savecard', 'Guardar') + '</div></form>', function () { refresh(); });
  }
  function refresh() { if (view === 'cards') list(); else go(view); }
  function saveCard() {
    var f = $('#form'), id = f.dataset.id, o = {}, bad;
    ['k', 't', 'ch', 'art', 'de', 'pl', 'es', 'exCh', 'ex', 'exEs'].forEach(function (n) { o[n] = f.elements[n].value.trim().replace(/\s+/g, ' ').replace(/ß/g, 'ss'); });
    if (o.k === 'm') o.t = 'suizo'; else { o.ch = o.exCh = ''; }
    if (o.k !== 'n') o.art = o.pl = ''; else { o.de = o.de.replace(/^(der|die|das)\s+/i, ''); if (o.pl && !/^die /i.test(o.pl)) o.pl = 'die ' + o.pl; }
    if (o.k === 'm' && !o.ch) bad = 'ch'; else if (!o.de) bad = 'de'; else if (!o.es) bad = 'es';
    if (bad) { UI.toast('Falta completar un campo.'); return f.elements[bad].focus(); }
    o.id = id || 'u' + Date.now().toString(36);
    if (id && S.user[id] && S.user[id].hidden) o.hidden = true;
    S.user[o.id] = o;
    DB.put('user', o.id, o).then(function () { Deck.build(); UI.close(); refresh(); if (!id) UI.toast('Tarjeta guardada. Sale primero entre las nuevas.'); });
  }
  function hide(id) {
    var c = Deck.get(id), u = S.user[id] || { id: id };
    u.hidden = !c.hidden; if (!u.hidden && !u.de) { delete S.user[id]; DB.del('user', id); } else { S.user[id] = u; DB.put('user', id, u); }
    Deck.build(); UI.close(); UI.toast(u.hidden ? 'Tarjeta oculta. Está en el tema «Ocultas».' : 'La tarjeta vuelve a aparecer.');
  }
  function delCard(id) {
    UI.confirm('¿Borrar esta tarjeta?', 'Se borran también su progreso y sus grabaciones. No se puede deshacer.', 'Borrar', function () {
      DB.write(function (o) { o('user').delete(id); ['d', 'e', 'c'].forEach(function (d) { o('prog').delete(id + ':' + d); delete S.prog[id + ':' + d]; }); ['w', 'e'].forEach(function (w) { o('audio').delete(id + ':' + w); delete S.rec[id + ':' + w]; }); }).then(function () { delete S.user[id]; Deck.build(); refresh(); });
    }, true);
  }
  /* Mundart der Reihe nach aufnehmen */
  var ser = 0;
  function series() {
    var todo = Deck.ordered().filter(function (c) { return c.k === 'm' && !c.hidden; }), done = todo.filter(function (c) { return S.rec[c.id + ':w']; }).length;
    ser = Math.max(0, Math.min(ser, todo.length - 1)); var c = todo[ser];
    UI.modal('<h2>Grabar alemán suizo</h2><p>' + done + ' de ' + todo.length + ' palabras grabadas. Pedile a alguien de Zúrich que las lea en voz alta.</p><p class="tag">Tarjeta ' + (ser + 1) + ' · ' + esc(c.de) + '</p>' + Rec.box(c.id + ':w', c.ch) + Rec.box(c.id + ':e', c.exCh || c.ch) + '<div class="row end wrap">' + btn('close', 'Cerrar', 'btn soft') + btn('serprev', 'Anterior', 'btn soft', '', ser ? '' : 'disabled') + btn('sernext', 'Siguiente', 'btn', '', ser < todo.length - 1 ? '' : 'disabled') + '</div>', function () { Rec.stop(); });
  }

  /* ---------- Fortschritt ---------- */
  function progress() {
    var st = {}, tot = { all: 0, seen: 0, firm: 0 }, left = 0;
    Deck.all().forEach(function (c) {
      if (c.hidden) return; var g = c.t, s = st[g] || (st[g] = { all: 0, seen: 0, firm: 0 }), ds = Deck.dirs(c), ps = ds.map(function (d) { return S.prog[c.id + ':' + d]; });
      s.all++; tot.all++; if (ps.some(Boolean)) { s.seen++; tot.seen++; } if (ps.every(function (p) { return p && p.st === 2 && p.s >= 21; })) { s.firm++; tot.firm++; }
      if (Deck.on(c)) left += ps.filter(function (p) { return !p; }).length;
    });
    var t = today(), week = '', r30 = 0; for (var i = 6; i >= 0; i--) { var e = S.log[t - i], n = e ? (e.r || 0) + (e.p || 0) : 0, dt = new Date((t - i) * DAY); week += '<li class="' + (n ? 'on' : '') + (i ? '' : ' now') + '"><span>' + ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'][dt.getUTCDay()] + '</span><b>' + n + '</b></li>'; }
    var end = S.set.perDay && left ? new Date(Date.now() + Math.ceil(left / S.set.perDay) * DAY).toLocaleDateString('es', { month: 'long', year: 'numeric' }) : '';
    return '<header class="top"><h1>Progreso</h1></header><section class="panel"><p class="count"><b>' + tot.seen + '</b> de ' + tot.all + ' tarjetas empezadas</p>' + meter(tot) + '<p class="key"><i class="k1"></i>Bien aprendidas: ' + tot.firm + ' <i class="k2"></i>En camino: ' + (tot.seen - tot.firm) + '</p>' + (end ? '<p>Con ' + S.set.perDay + ' nuevas por día vas a conocer todas las tarjetas hacia ' + end + '.</p>' : '') + '</section>' +
      '<section class="panel"><h2>Últimos 7 días</h2><ul class="week">' + week + '</ul><p>Respuestas y ejercicios por día.' + (streak() ? ' Racha actual: ' + streak() + (streak() === 1 ? ' día.' : ' días.') : '') + '</p></section>' +
      GROUPS.map(function (g) { return '<section class="panel"><h2>' + g.es + '</h2>' + TOPICS.filter(function (x) { return x.g === g.id && st[x.id]; }).map(function (x) { return '<div class="tp"><span>' + x.es + '</span><small>' + st[x.id].seen + ' de ' + st[x.id].all + '</small>' + meter(st[x.id]) + '</div>'; }).join('') + '</section>'; }).join('');
  }
  function meter(s) { return '<div class="meter" role="img" aria-label="' + s.firm + ' bien aprendidas, ' + (s.seen - s.firm) + ' en camino, de ' + s.all + '"><i class="k1" style="width:' + s.firm / s.all * 100 + '%"></i><i class="k2" style="width:' + (s.seen - s.firm) / s.all * 100 + '%"></i></div>'; }

  /* ---------- Einstellungen ---------- */
  function sel(name, opts, v) { return '<select data-set="' + name + '" id="s-' + name + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  function line(name, label, ctl, help) { return '<div class="set"><label for="s-' + name + '"><b>' + label + '</b>' + (help ? '<small>' + help + '</small>' : '') + '</label>' + ctl + '</div>'; }
  function voiceSel(name, lang) { var vs = Sound.voices(lang), p = Sound.pick(lang); return vs.length ? '<div class="row">' + sel(name, vs.map(function (v) { return [v.voiceURI, v.name + ' (' + v.lang + ')']; }), p && p.voiceURI) + round('testvoice', 'play', 'Probar voz', 'data-lang="' + lang + '"') + '</div>' : '<span>No hay voz instalada</span>'; }
  function settings() {
    var s = S.set, swiss = Sound.voices('gsw').length || Sound.voices('de-ch').length;
    return '<header class="top"><h1>Ajustes</h1></header><section class="panel"><h2>Estudio</h2>' +
      line('perDay', 'Tarjetas nuevas por día', '<div class="row">' + btn('per', '−', 'round', '', 'data-n="-1" aria-label="Menos"') + '<output id="s-perDay">' + s.perDay + '</output>' + btn('per', '+', 'round', '', 'data-n="1" aria-label="Más"') + '</div>', 'Con 10 por día conocés todas las tarjetas en unos cinco meses.') +
      line('dirs', 'Dirección', sel('dirs', [['both', 'Las dos'], ['d', 'Alemán → español'], ['e', 'Español → alemán']], s.dirs), 'El alemán suizo es solo para entender.') + '</section>' +
      '<section class="panel"><h2>Voz</h2>' + line('auto', 'Leer en voz alta automáticamente', sel('auto', [[true, 'Sí'], [false, 'No']], s.auto)) + line('rate', 'Velocidad', sel('rate', [[0.7, 'Lenta'], [0.9, 'Normal'], [1.05, 'Rápida']], s.rate)) + line('voiceDe', 'Voz alemana', voiceSel('voiceDe', 'de')) + line('voiceEs', 'Voz en español', voiceSel('voiceEs', 'es')) +
      '<p class="fine">' + (swiss ? 'Este aparato ofrece una voz de Suiza (de-CH), pero habla alemán estándar, no dialecto.' : 'Este aparato no tiene voz suiza.') + ' Para el dialecto se usan grabaciones propias.</p></section>' +
      '<section class="panel"><h2>Apariencia</h2>' + line('theme', 'Colores', sel('theme', [['auto', 'Como el iPad'], ['light', 'Claro'], ['dark', 'Oscuro']], s.theme)) + '</section>' +
      '<section class="panel"><h2>Copia de seguridad</h2><p>Todo se guarda solo en este aparato. ' + (S.lastBackup ? 'Última copia: ' + new Date(S.lastBackup).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Todavía no hiciste ninguna copia.') + '</p><div class="row wrap">' + btn('backup', 'Hacer copia', 'btn', 'file') + '<label class="btn soft"><span>Restaurar una copia</span><input type="file" id="restore"></label></div></section><p class="muted">Versión 2</p>';
  }
  function applyTheme() {
    var t = S.set.theme, dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.className = dark ? 'dark' : ''; $('meta[name=theme-color]').content = dark ? '#10201f' : '#edf3f4';
  }
  var file = null;
  function backup() {
    UI.modal('<h2>Copia de seguridad</h2><p id="bk">Preparando el archivo…</p><div class="row end">' + btn('close', 'Cerrar', 'btn soft') + btn('savefile', 'Guardar archivo', 'btn', 'file', 'disabled id="bks"') + '</div>', function () { go(view); });
    Backup.make().then(function (t) {
      var d = new Date(), n = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      file = new File([t], 'mi-aleman-copia-' + n + '.json', { type: 'application/json' });
      if ($('#bk')) { $('#bk').textContent = 'El archivo está listo (' + (file.size < 1e6 ? Math.ceil(file.size / 1e3) + ' KB' : (file.size / 1e6).toFixed(1).replace('.', ',') + ' MB') + '). En el iPad elegí «Guardar en Archivos». Contiene tu progreso, tus tarjetas y tus grabaciones.'; $('#bks').disabled = false; }
    }, function () { UI.toast('No se pudo crear la copia.'); });
  }
  function saveFile() {
    function ok() { S.lastBackup = Date.now(); saveKV('lastBackup'); UI.close(); UI.toast('Copia guardada.'); }
    var touch = navigator.maxTouchPoints > 1 && /Mac|iPad|iPhone/.test(navigator.platform);
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).then(ok, function (e) { if (e.name !== 'AbortError') UI.toast('No se pudo guardar el archivo.'); });
    var a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 6e4); ok();
  }
  function restore(f) {
    new Response(f).text().then(Backup.parse).then(function (d) {
      UI.confirm('¿Restaurar esta copia?', 'Copia del ' + new Date(d.date).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) + ' con ' + Object.keys(d.prog).length + ' repasos, ' + Object.keys(d.user).length + ' tarjetas propias o cambiadas y ' + Object.keys(d.audio).length + ' grabaciones. Reemplaza todo lo que hay ahora en la aplicación.', 'Restaurar', function () {
        Backup.restore(d).then(function () { applyTheme(); go('home'); UI.toast('Copia restaurada.'); }, function () { UI.toast('No se pudo restaurar. Tus datos siguen igual.'); });
      }, true);
    }, function () { UI.toast('Ese archivo no es una copia de esta aplicación.'); });
  }

  UI.on({
    tab: function (d) { go(d.v); }, study: study, topics: topics, quit: function () { T = null; go('home'); }, flip: function () { T.open = true; card(); }, rate: function (d) { rate(+d.g); }, undo: undo,
    more: function () { var t = today(); S.extra = { }; S.extra[t] = Math.max(0, ((S.log[t] || {}).n || 0) - S.set.perDay) + 5; saveKV('extra'); study(); },
    detail: function (d) { detail(d.id); }, edit: function (d) { edit(d.id); }, savecard: saveCard, hide: function (d) { hide(d.id); }, delcard: function (d) { delCard(d.id); },
    reset: function (d) { delete S.user[d.id]; DB.del('user', d.id); Deck.build(); UI.close(); UI.toast('Tarjeta original restaurada.'); },
    morelist: function () { find.n += 100; list(); }, series: series, sernext: function () { Rec.stop(); ser++; series(); }, serprev: function () { Rec.stop(); ser--; series(); },
    per: function (d) { S.set.perDay = Math.max(0, Math.min(50, S.set.perDay + +d.n)); saveKV('set'); $('#s-perDay').textContent = S.set.perDay; },
    testvoice: function (d) { Sound.say(d.lang === 'de' ? 'Guten Tag. Haben Sie gut geschlafen?' : 'Buenos días. ¿Durmió bien?', d.lang); }, backup: backup, savefile: saveFile
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'q') { find.q = e.target.value; find.n = 60; list(); } });
  document.addEventListener('submit', function (e) { e.preventDefault(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'ft') { find.t = t.value; find.n = 60; list(); }
    else if (t.name === 'k' && t.form && t.form.id === 'form') t.form.className = 'k-' + t.value;
    else if (t.dataset.topic) { S.set.off = S.set.off.filter(function (x) { return x !== t.dataset.topic; }); if (!t.checked) S.set.off.push(t.dataset.topic); saveKV('set'); }
    else if (t.id === 'restore' && t.files[0]) { restore(t.files[0]); t.value = ''; }
    else if (t.dataset.set) { var k = t.dataset.set, v = t.value; S.set[k] = k === 'auto' ? v === 'true' : k === 'rate' ? +v : v; saveKV('set'); if (k === 'theme') applyTheme(); }
  });
  document.addEventListener('keydown', function (e) {
    if (!T || $('#layer').innerHTML || e.repeat) return;
    if (!T.open && (e.key === ' ' || e.key === 'Enter') && (!document.activeElement || document.activeElement.tagName !== 'BUTTON')) { e.preventDefault(); T.open = true; card(); }
    else if (T.open && /^[1-4]$/.test(e.key)) rate(+e.key);
  });
  /* Nach längerer Pause (neuer Tag) die Startseite auffrischen */
  document.addEventListener('visibilitychange', function () { if (ready && !document.hidden && view === 'home' && !T && !$('#layer').innerHTML && !document.body.classList.contains('fullscreen')) go('home'); });

  var ready = false;
  function init() {
    DB.open().then(loadState).then(function () {
      Deck.build(); applyTheme(); ready = true; go('home');
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
      if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () { if (view === 'settings' && !$('#layer').innerHTML && document.activeElement.tagName !== 'SELECT') go('settings'); }; }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function (e) { console.error(e); });
    }).catch(function (e) { console.error(e); $('#main').innerHTML = '<div class="page"><h1>No se pudo abrir la aplicación</h1><p>El aparato no permite guardar datos. Cerrá la navegación privada y volvé a abrirla.</p></div>'; });
  }
  setTimeout(init, 0);
  return { go: go, full: full };
})();
