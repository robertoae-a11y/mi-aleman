'use strict';
/* ---------- Zeit: der Lerntag wechselt um 4 Uhr früh (Spätdienst) ---------- */
var DAY = 864e5, CUT = 4;
function dayNum(ts) { var d = new Date(ts); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY) - (d.getHours() < CUT ? 1 : 0); }
function dayStart(num) { var u = new Date(num * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), CUT).getTime(); }

/* ---------- FSRS-5 mit Lernschritten wie bei Anki ---------- */
var FSRS = (function () {
  var W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var MIN = 6e4, STEPS = [1, 10], RELEARN = 10, MAX = 365, F = 19 / 81;
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function d0(g) { return W[4] - Math.exp(W[5] * (g - 1)) + 1; }
  function nextD(d, g) { var x = d - W[6] * (g - 3) * (10 - d) / 9; return clamp(W[7] * d0(4) + (1 - W[7]) * x, 1, 10); }
  function recall(t, s) { return Math.pow(1 + F * t / s, -0.5); }
  function nextS(s, d, r, g) {
    if (g === 1) return clamp(Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r))), 0.01, 36500);
    return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
  }
  function days(s) { return clamp(Math.round(s), 1, MAX); }  // Ziel: 90 % behalten
  function memory(p, g, now) {
    if (!p) return { s: W[g - 1], d: clamp(d0(g), 1, 10) };
    var t = Math.max(0, dayNum(now) - dayNum(p.last));
    var s = t === 0 ? p.s * Math.exp(W[17] * (g - 3 + W[18])) : nextS(p.s, p.d, recall(t, p.s), g);
    return { s: clamp(s, 0.01, 36500), d: nextD(p.d, g) };
  }
  /* p = bisheriger Stand oder null; g = 1 Nochmal, 2 Schwer, 3 Gut, 4 Einfach. st: 1 lernen, 2 wiederholen, 3 neu lernen */
  function rate(p, g, now) {
    var m = memory(p, g, now), st = p ? p.st : 1, step = p ? p.step || 0 : 0, mins = 0, ivl = 0, lapses = p ? p.lapses : 0;
    if (st === 2) {
      if (g === 1) { st = 3; step = 0; mins = RELEARN; lapses++; }
      else {
        var h = days(memory(p, 2, now).s), gd = Math.max(days(memory(p, 3, now).s), h + 1), e = Math.max(days(memory(p, 4, now).s), gd + 1);
        ivl = [0, 0, h, gd, e][g];
      }
    } else if (g === 4) { ivl = Math.max(days(m.s), days(memory(p, 3, now).s) + 1); st = 2; }
    else if (st === 3) {
      if (g === 1) mins = RELEARN; else if (g === 2) mins = 15; else { ivl = days(m.s); st = 2; }
    } else if (g === 1) { step = 0; mins = STEPS[0]; }
    else if (g === 2) { mins = step === 0 ? 6 : STEPS[step]; }
    else { step++; if (step >= STEPS.length) { ivl = days(m.s); st = 2; } else mins = STEPS[step]; }
    if (ivl) step = 0;
    return { s: m.s, d: m.d, st: st, step: step, lapses: lapses, reps: (p ? p.reps : 0) + 1, last: now, ivl: ivl,
      due: ivl ? dayStart(dayNum(now) + Math.min(ivl, MAX)) : now + mins * MIN };
  }
  function label(n, now) {
    if (!n.ivl) return Math.round((n.due - now) / MIN) + ' min';
    var i = Math.min(n.ivl, MAX);
    if (i === 1) return '1 día';
    if (i < 30) return i + ' días';
    if (i < 365) { var m = Math.round(i / 30.4 * 10) / 10; return String(m).replace('.', ',') + (m === 1 ? ' mes' : ' meses'); }
    return '1 año';
  }
  return { rate: rate, label: label };
})();

/* ---------- Speicher auf dem Gerät (IndexedDB) ---------- */
var DB = (function () {
  var db, STORES = ['prog', 'user', 'audio', 'kv'];
  function open() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('aleman', 1);
      r.onupgradeneeded = function () { STORES.forEach(function (s) { r.result.createObjectStore(s); }); };
      r.onsuccess = function () { db = r.result; db.onversionchange = function () { db.close(); }; ok(); };
      r.onerror = function () { no(r.error); };
    });
  }
  function write(fn, stores) {
    return new Promise(function (ok, no) {
      var tx = db.transaction(stores || STORES, 'readwrite');
      tx.oncomplete = function () { ok(); };
      tx.onerror = tx.onabort = function () { no(tx.error); };
      fn(function (s) { return tx.objectStore(s); });
    });
  }
  function put(s, k, v) { return write(function (o) { o(s).put(v, k); }, [s]).catch(failed); }
  function del(s, k) { return write(function (o) { o(s).delete(k); }, [s]).catch(failed); }
  function failed(e) { console.error(e); if (window.UI) UI.toast('No se pudo guardar. Revisá el espacio libre del iPad.'); throw e; }
  function all(s) {
    return new Promise(function (ok, no) {
      var out = {}, r = db.transaction(s).objectStore(s).openCursor();
      r.onsuccess = function () { var c = r.result; if (!c) return ok(out); out[c.key] = c.value; c.continue(); };
      r.onerror = function () { no(r.error); };
    });
  }
  function get(s, k) {
    return new Promise(function (ok, no) { var r = db.transaction(s).objectStore(s).get(k); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; });
  }
  return { open: open, write: write, put: put, del: del, all: all, get: get, STORES: STORES };
})();

/* ---------- Zustand ---------- */
var S = {
  prog: {}, user: {}, rec: {}, log: {}, prac: {}, extra: {}, lastBackup: 0, firstUse: 0,
  set: { perDay: 10, dirs: 'both', auto: true, rate: 0.9, theme: 'auto', voiceDe: '', voiceEs: '', off: [] }
};
var KV = ['log', 'prac', 'extra', 'lastBackup', 'firstUse', 'set'];
function saveKV(k) { return DB.put('kv', k, S[k]); }
function loadState() {
  return Promise.all([DB.all('prog'), DB.all('user'), DB.all('kv'), DB.all('audio')]).then(function (r) {
    S.prog = r[0]; S.user = r[1];
    KV.forEach(function (k) { if (r[2][k] !== undefined) S[k] = k === 'set' ? Object.assign({}, S.set, r[2][k]) : r[2][k]; });
    S.rec = {}; Object.keys(r[3]).forEach(function (k) { S.rec[k] = true; });
    if (!S.firstUse) { S.firstUse = Date.now(); saveKV('firstUse'); }
  });
}
function today() { return dayNum(Date.now()); }
function logAdd(field, n) {
  var t = today(), e = S.log[t] || (S.log[t] = { r: 0, n: 0, p: 0 });
  e[field] = Math.max(0, (e[field] || 0) + n); saveKV('log');
}

/* ---------- Karten: mitgelieferte + eigene/geänderte ---------- */
var Deck = (function () {
  var list, map, order;
  function build() {
    list = []; map = {};
    var base = {};
    CARDS.forEach(function (c) { base[c.id] = true; var u = S.user[c.id]; list.push(u && u.de ? Object.assign({ changed: true }, u) : u ? Object.assign({}, c, { hidden: u.hidden }) : c); });
    Object.keys(S.user).forEach(function (id) { if (!base[id] && S.user[id].de) list.push(Object.assign({ own: true }, S.user[id])); });
    var size = {}, seen = {};
    list.forEach(function (c) { map[c.id] = c; if (!c.own) size[c.t] = (size[c.t] || 0) + 1; });
    /* Themen gleichmässig mischen, innerhalb eines Themas das Wichtigste zuerst; eigene Karten ganz vorne */
    order = list.map(function (c) { var i = c.own ? 0 : seen[c.t] = (seen[c.t] || 0) + 1; return { c: c, pos: c.own ? -1 : (i - 0.5) / size[c.t] }; });
    order.sort(function (a, b) { return a.pos - b.pos; });
  }
  function on(c) { return !c.hidden && S.set.off.indexOf(c.t) < 0; }
  function dirs(c) { if (c.k === 'm') return ['c']; return S.set.dirs === 'both' ? ['d', 'e'] : [S.set.dirs]; }
  function newLeft() { var t = today(), e = S.log[t]; return Math.max(0, S.set.perDay + (S.extra[t] || 0) - (e ? e.n : 0)); }
  function queue(now) {
    var t = dayNum(now), learn = [], rev = [], fresh = [];
    order.forEach(function (o) {
      if (!on(o.c)) return;
      dirs(o.c).forEach(function (d) {
        var k = o.c.id + ':' + d, p = S.prog[k];
        if (p) { if (p.st !== 2) learn.push({ k: k, due: p.due }); else if (dayNum(p.due) <= t) rev.push({ k: k, due: p.due }); return; }
        /* Gegenrichtung erst, wenn die erste Richtung sitzt, und nicht am selben Tag */
        if (d === 'e' && S.set.dirs === 'both') { var q = S.prog[o.c.id + ':d']; if (!q || q.st !== 2 || dayNum(q.last) >= t) return; fresh.push({ k: k, pos: o.pos + 0.02 }); }
        else fresh.push({ k: k, pos: o.pos });
      });
    });
    learn.sort(byDue); rev.sort(byDue); fresh.sort(function (a, b) { return a.pos - b.pos; });
    return { learn: learn, rev: rev, fresh: fresh.slice(0, newLeft()), freshAll: fresh.length };
  }
  function byDue(a, b) { return a.due - b.due; }
  function next(now, turn, avoid) {
    var q = queue(now), ready = q.learn.filter(function (x) { return x.due <= now; });
    if (ready.length > 1 && ready[0].k === avoid) ready.shift();
    if (ready.length && !(ready[0].k === avoid && (q.rev.length || q.fresh.length))) return ready[0].k;
    if (q.rev.length && q.fresh.length) { var every = Math.max(2, Math.round((q.rev.length + q.fresh.length) / q.fresh.length)); return (turn % every === every - 1 ? q.fresh : q.rev)[0].k; }
    if (q.rev.length) return q.rev[0].k;
    if (q.fresh.length) return q.fresh[0].k;
    if (q.learn.length) return (q.learn.length > 1 && q.learn[0].k === avoid ? q.learn[1] : q.learn[0]).k;
    return null;
  }
  return { build: build, queue: queue, next: next, on: on, dirs: dirs, newLeft: newLeft,
    get: function (id) { return map[id]; }, all: function () { return list; }, ordered: function () { return order.map(function (o) { return o.c; }); } };
})();

/* ---------- Sicherung ---------- */
var Backup = {
  make: function () {
    return DB.all('audio').then(function (a) {
      var audio = {};
      Object.keys(a).forEach(function (k) { audio[k] = { type: a[k].type, data: toB64(a[k].buf) }; });
      var kv = {}; KV.forEach(function (k) { kv[k] = S[k]; });
      return JSON.stringify({ app: 'aleman', version: 1, date: new Date().toISOString(), prog: S.prog, user: S.user, kv: kv, audio: audio });
    });
  },
  parse: function (text) {
    var d = JSON.parse(text), obj = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
    if (d.app !== 'aleman' || d.version !== 1 || !obj(d.prog) || !obj(d.user) || !obj(d.kv) || !obj(d.audio)) throw new Error('format');
    Object.keys(d.prog).forEach(function (k) { var p = d.prog[k]; if (!p || typeof p.due !== 'number' || !(p.s > 0) || !(p.d > 0)) throw new Error('format'); });
    Object.keys(d.audio).forEach(function (k) { d.audio[k] = { type: String(d.audio[k].type), buf: fromB64(d.audio[k].data) }; });
    return d;
  },
  restore: function (d) {  // alles in einem Schritt: entweder ganz oder gar nicht
    return DB.write(function (o) {
      DB.STORES.forEach(function (s) { o(s).clear(); });
      ['prog', 'user', 'audio'].forEach(function (s) { Object.keys(d[s]).forEach(function (k) { o(s).put(d[s][k], k); }); });
      KV.forEach(function (k) { if (d.kv[k] !== undefined) o('kv').put(d.kv[k], k); });
    }).then(loadState).then(Deck.build);
  }
};
function toB64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }
function fromB64(t) { var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }

/* ---------- Kleine Helfer ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function norm(s) { return String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function german(c) { return (c.art ? c.art + ' ' : '') + c.de; }
