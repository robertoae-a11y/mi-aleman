'use strict';
var ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', play: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.500 8.500 0 010 12"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>', cards: '<rect x="4" y="7" width="12" height="13" rx="2"/><path d="M8 7V4h12v13h-4"/>',
  chart: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M14 6l-6 6 6 6"/>', undo: '<path d="M9 7L5 11l4 4"/><path d="M5 11h9a5 5 0 010 10h-2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0012 0M12 17v4"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 13l4 4L19 7"/>', ear: '<path d="M7 10a5 5 0 0110 0c0 4-4 4-4 7a3 3 0 01-5 2"/><path d="M10 10a2 2 0 014 0c0 1.500-1 2-1.500 2.500"/>',
  gap: '<path d="M3 17h5M16 17h5"/><rect x="8" y="8" width="8" height="8" rx="2"/>', order: '<rect x="3" y="5" width="8" height="5" rx="1.500"/><rect x="13" y="5" width="8" height="5" rx="1.500"/><rect x="6" y="14" width="12" height="5" rx="1.500"/>',
  chat: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>', mount: '<path d="M3 19l6-11 4 7 2-3 6 7z"/>', file: '<path d="M12 4v10M8 10l4 4 4-4M5 19h14"/>', up: '<path d="M12 16V5M8 9l4-4 4 4M5 20h14"/>', trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', next: '<path d="M10 6l6 6-6 6"/>'
};
function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }
function btn(act, text, cls, ic, extra) { return '<button type="button" data-act="' + act + '" class="' + (cls || 'btn') + '" ' + (extra || '') + '>' + (ic ? icon(ic) : '') + (text ? '<span>' + text + '</span>' : '') + '</button>'; }
function round(act, ic, label, extra) { return '<button type="button" class="round" data-act="' + act + '" aria-label="' + label + '" ' + (extra || '') + '>' + icon(ic) + '</button>'; }
function speakBtn(id, what, label) { return round('speak', 'play', label || 'Escuchar', 'data-id="' + esc(id) + '" data-what="' + what + '"'); }

var UI = (function () {
  var acts = {}, tt, onclose, lastFocus;
  function $(q) { return document.querySelector(q); }
  function show(html, focus) {   // Vollbild-Übung oder normale Seite
    $('#main').innerHTML = html; window.scrollTo(0, 0);
    if (focus !== false) $('#main').focus({ preventScroll: true });
  }
  function toast(t) { var e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(function () { e.className = ''; }, 3500); }
  function modal(html, close) {
    if (!$('#layer').innerHTML) lastFocus = document.activeElement;
    onclose = close; $('#layer').innerHTML = '<div class="veil"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div></div>';
    document.body.classList.add('locked'); $('.sheet').focus();
  }
  function close() {
    var f = onclose; onclose = null; $('#layer').innerHTML = ''; document.body.classList.remove('locked');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    if (f) f();
  }
  function confirm(title, text, yes, fn, danger) {
    modal('<h2>' + title + '</h2><p>' + text + '</p><div class="row end">' + btn('close', 'Cancelar', 'btn soft') + btn('yes', yes, danger ? 'btn danger' : 'btn') + '</div>');
    acts.yes = function () { close(); fn(); };
  }
  function on(o) { Object.keys(o).forEach(function (k) { acts[k] = o[k]; }); }
  document.addEventListener('click', function (e) {
    if (e.target.classList.contains('veil')) return close();
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || b.disabled) return;
    var f = acts[b.dataset.act]; if (f) f(b.dataset, b, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('#layer').innerHTML) { e.preventDefault(); return close(); }
    if (e.key === 'Tab' && $('#layer').innerHTML) {
      var f = $('#layer').querySelectorAll('button:not([disabled]),input,select,textarea'), a = f[0], z = f[f.length - 1];
      if (!f.length) return e.preventDefault();
      if (e.shiftKey && (document.activeElement === a || document.activeElement === $('.sheet'))) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  on({ close: close, speak: function (d) { var c = Deck.get(d.id); if (c) Sound.card(c, d.what); } });
  return { $: $, show: show, toast: toast, modal: modal, close: close, confirm: confirm, on: on };
})();
window.UI = UI;

/* ---------- Aufnahmefeld für eine Karte ---------- */
var Rec = (function () {
  var busy = null;
  function box(key, title) {
    var has = S.rec[key], now = busy === key, k = 'data-key="' + esc(key) + '"';
    return '<div class="rec" data-rec="' + esc(key) + '" data-title="' + esc(title) + '"><div class="rec-t"><b>' + esc(title) + '</b><small>' + (now ? 'Grabando… tocá para terminar' : has ? 'Grabación guardada' : 'Sin grabación') + '</small></div><div class="row">' +
      btn('rec', now ? 'Terminar' : 'Grabar', now ? 'btn live' : 'btn soft', now ? 'stop' : 'mic', k) +
      (has && !now ? round('recplay', 'play', 'Escuchar grabación', k) + round('recdel', 'trash', 'Borrar grabación', k) : '') +
      (now ? '' : '<label class="round" aria-label="Usar un archivo de audio">' + icon('up') + '<input type="file" accept="audio/*,.m4a,.mp3,.wav" data-recfile="' + esc(key) + '"></label>') + '</div></div>';
  }
  function redraw(key) { document.querySelectorAll('.rec').forEach(function (e) { if (e.dataset.rec === key) e.outerHTML = box(key, e.dataset.title); }); }
  function denied(e) { UI.toast(e && e.name === 'NotAllowedError' ? 'El micrófono no tiene permiso.' : e && e.name === 'Silencio' ? 'No se oyó nada. Revisá el micrófono y probá otra vez.' : 'No se pudo grabar (' + ((e && e.name) || 'error') + ').'); }
  UI.on({
    rec: function (d) {
      if (busy) return Sound.finish();
      if (!Sound.canRecord()) return UI.toast('Aquí no se puede grabar. Podés elegir un archivo de audio.');
      var key = d.key; busy = key; redraw(key);
      Sound.record().then(function (a) { return Sound.save(key, a); }).then(function () { busy = null; redraw(key); }, function (e) { busy = null; redraw(key); denied(e); });
    },
    recplay: function (d) { DB.get('audio', d.key).then(function (a) { if (a) Sound.playBuf(a); }); },
    recdel: function (d) { UI.confirm('¿Borrar la grabación?', 'No se puede deshacer.', 'Borrar', function () { Sound.remove(d.key).then(function () { redraw(d.key); }); }, true); }
  });
  document.addEventListener('change', function (e) {
    var key = e.target.dataset && e.target.dataset.recfile, f = e.target.files && e.target.files[0];
    if (!key || !f) return;
    Sound.toWav(f).then(function (a) { return Sound.save(key, a); }).then(function () { redraw(key); UI.toast('Audio guardado.'); }, function () { UI.toast('No se pudo leer ese archivo de audio.'); });
  });
  return { box: box, denied: denied, stop: function () { if (busy) Sound.finish(); } };
})();
