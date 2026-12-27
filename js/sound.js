'use strict';
var Sound = (function () {
  var synth = window.speechSynthesis, player = new Audio(), keep, token = 0;
  /* Schweizer Schreibung -> Aussprache mit langem Vokal, nur für die Computerstimme */
  var SZ = [[/\b(g|G)ross/g, '$1roß'], [/\b(g|G)röss/g, '$1röß'], [/([sS])trass/g, '$1traß'], [/([fF])uss/g, '$1uß'], [/([fF])üss/g, '$1üß'], [/([hH])eiss/g, '$1eiß'], [/([wW])eiss/g, '$1eiß'], [/([sS])üss/g, '$1üß'],
    [/([gG])rüss/g, '$1rüß'], [/([dD])rauss/g, '$1rauß'], [/([aA])usser/g, '$1ußer'], [/([sS])chliess/g, '$1chließ'], [/([gG])eniess/g, '$1enieß'], [/([gG])iess/g, '$1ieß'], [/([fF])liess/g, '$1ließ'], [/([sS])pass\b/g, '$1paß'], [/mässig/g, 'mäßig'], [/([fF])leiss/g, '$1leiß'], [/([dD])reissig/g, '$1reißig'], [/([gG])esäss/g, '$1esäß'], [/([sS])toss/g, '$1toß'], [/([mM])assnahm/g, '$1aßnahm']];
  function voices(lang) {
    if (!synth) return [];
    return synth.getVoices().filter(function (v) { return v.lang.replace('_', '-').toLowerCase().indexOf(lang) === 0; });
  }
  function score(v, lang) {
    var l = v.lang.replace('_', '-').toLowerCase(), pref = lang === 'es' ? ['es-mx', 'es-us', 'es-419', 'es-co', 'es-es'] : ['de-ch', 'de-de', 'de-at'], i = pref.indexOf(l);
    return (i < 0 ? 9 : i) + (/eloquence/i.test(v.voiceURI) || /^(Eddy|Flo|Grand|Reed|Rocko|Sandy|Shelley)/.test(v.name) ? 20 : 0) + (v.localService ? 0 : 5);
  }
  function pick(lang) {
    var vs = voices(lang), want = lang === 'de' ? S.set.voiceDe : S.set.voiceEs;
    return vs.filter(function (v) { return v.voiceURI === want; })[0] || vs.sort(function (a, b) { return score(a, lang) - score(b, lang); })[0] || null;
  }
  function stop() { token++; if (synth && (synth.speaking || synth.pending)) synth.cancel(); player.pause(); if (node) { try { node.stop(); } catch (e) {} node = null; } }
  function say(text, lang) {
    stop(); var my = token;
    return new Promise(function (ok) {
      if (!synth) { UI.toast('Este aparato no tiene voz.'); return ok(); }
      if (lang === 'de') SZ.forEach(function (r) { text = text.replace(r[0], r[1]); });
      var u = keep = new SpeechSynthesisUtterance(text), v = pick(lang);
      if (!v && synth.getVoices().length) { UI.toast(lang === 'de' ? 'Falta una voz alemana en este aparato.' : 'Falta una voz en español en este aparato.'); return ok(); }
      if (v) u.voice = v; u.lang = v ? v.lang : lang === 'de' ? 'de-DE' : 'es-MX'; u.rate = S.set.rate;
      u.onend = u.onerror = function () { ok(my === token); };
      synth.speak(u);
    });
  }
  /* Safari spielt Ton nur, wenn er direkt beim Antippen startet. Darum beim ersten Antippen
     den Spieler mit einem Hauch Stille freischalten; danach darf er auch später starten. */
  var free = false, viaCtx = false, ctx = null, node = null;
  function silence() { return URL.createObjectURL(new Blob([wav(new Float32Array(1100), 1)], { type: 'audio/wav' })); }
  function unlock() {
    if (viaCtx) { if (!ctx) ctx = new AC(); if (ctx.state !== 'running') ctx.resume(); }
    if (free || !player.paused) return;
    free = true; player.src = silence();
    var p = player.play(); if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') free = false; });
  }
  document.addEventListener('click', unlock, true);
  function playBuf(a) {
    stop(); var my = token;
    return new Promise(function (ok) {
      var url = URL.createObjectURL(new Blob([a.buf], { type: a.type })), done = false;
      function end(v) { if (done) return; done = true; URL.revokeObjectURL(url); ok(v); }
      function other(e) {  // zweiter Weg, falls der normale Spieler nicht will
        if (done || my !== token) return end(false);
        done = true; URL.revokeObjectURL(url); viaCtx = true;
        playCtx(a, my).then(ok, function (e2) { UI.toast('No se pudo reproducir la grabación (' + ((e && e.name) || 'audio') + ', ' + ((e2 && e2.name) || 'error') + ').'); ok(false); });
      }
      if (viaCtx) return other();
      player.onended = function () { end(my === token); };
      player.onerror = function () { other(player.error && { name: 'MediaError ' + player.error.code }); };
      player.src = url;
      player.play().catch(function (e) { if (e.name === 'AbortError') end(false); else other(e); });
    });
  }
  function playCtx(a, my) {
    if (!ctx) ctx = new AC();
    var go = ctx.state === 'running' ? Promise.resolve() : Promise.race([ctx.resume(), new Promise(function (ok, no) { setTimeout(function () { no({ name: 'bloqueado' }); }, 1500); })]);
    return go.then(function () { return new Promise(function (ok, no) { ctx.decodeAudioData(a.buf.slice(0), ok, no); }); }).then(function (b) {
      if (my !== token) return false;
      return new Promise(function (ok) { node = ctx.createBufferSource(); node.buffer = b; node.connect(ctx.destination); node.onended = function () { ok(my === token); }; node.start(); });
    });
  }
  function rec(key) { return DB.get('audio', key).then(function (a) { return a && playBuf(a); }); }
  /* what: w = Wort, e = Beispiel, es = Spanisch, exEs, h = Hochdeutsch, eh = Hochdeutsch-Beispiel */
  function card(c, what) {
    if (what === 'es') return say(c.es, 'es');
    if (what === 'exEs') return say(c.exEs, 'es');
    if (what === 'h') return say(c.de, 'de');
    if (what === 'eh') return say(c.ex, 'de');
    if (S.rec[c.id + ':' + what]) return rec(c.id + ':' + what);
    if (c.k === 'm') { UI.toast('Todavía no hay grabación en alemán suizo.'); return Promise.resolve(); }
    return say(what === 'e' ? c.ex : german(c), 'de');
  }

  /* ---------- Aufnahme ---------- */
  var mr, stream, timer, AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
  function record() {  // liefert { type, buf } sobald gestoppt wird
    stop();
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      stream = st;
      return new Promise(function (ok, no) {
        var parts = [];
        mr = new MediaRecorder(st);
        mr.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
        mr.onerror = function () { release(); no(new Error('rec')); };
        mr.onstop = function () { var type = mr.mimeType; release(); toWav(new Blob(parts, { type: type })).then(ok, no); };
        mr.start(); timer = setTimeout(finish, 20000);
      });
    });
  }
  function release() { clearTimeout(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; mr = null; }
  function finish() { if (mr && mr.state !== 'inactive') mr.stop(); }
  /* Immer als WAV speichern: so läuft eine Aufnahme vom PC auch auf dem alten iPad */
  function toWav(blob) {
    return new Response(blob).arrayBuffer().then(function (buf) {
      var ctx = new AC();
      return new Promise(function (ok, no) { ctx.decodeAudioData(buf, ok, no); }).then(function (a) {
        ctx.close(); var rate = 22050, len = Math.ceil(Math.min(a.duration, 30) * rate), off = new OAC(1, Math.max(1, len), rate), src = off.createBufferSource();
        src.buffer = a; src.connect(off.destination); src.start();
        return new Promise(function (ok) { off.oncomplete = function (e) { ok(e.renderedBuffer); }; off.startRendering(); });
      }).then(function (r) {
        var x = r.getChannelData(0), max = 0, i;
        for (i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i]));
        if (max < 0.002) throw { name: 'Silencio' };
        return { type: 'audio/wav', buf: wav(x, max > 0.01 ? Math.min(8, 0.9 / max) : 1) };
      });
    });
  }
  function wav(x, gain) {
    var i, o = new DataView(new ArrayBuffer(44 + x.length * 2));
    function str(p, t) { for (var j = 0; j < t.length; j++) o.setUint8(p + j, t.charCodeAt(j)); }
    str(0, 'RIFF'); o.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 1, true);
    o.setUint32(24, 22050, true); o.setUint32(28, 44100, true); o.setUint16(32, 2, true); o.setUint16(34, 16, true); str(36, 'data'); o.setUint32(40, x.length * 2, true);
    for (i = 0; i < x.length; i++) o.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i] * gain)) * 32767, true);
    return o.buffer;
  }
  function save(key, a) { return DB.put('audio', key, a).then(function () { S.rec[key] = true; }); }
  function remove(key) { return DB.del('audio', key).then(function () { delete S.rec[key]; }); }
  return { say: say, card: card, stop: stop, playBuf: playBuf, voices: voices, pick: pick, canRecord: canRecord, record: record, finish: finish, toWav: toWav, save: save, remove: remove,
    recording: function () { return !!mr; } };
})();
