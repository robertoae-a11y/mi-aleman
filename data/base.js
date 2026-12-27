/* Wortschatz. Die "id" einer Karte darf nie geändert werden: daran hängt der Lernstand.
   k: n = Nomen, w = anderes Wort, f = Satz, m = Mundart */
window.TOPICS = [
  { g: 'care', id: 'cuerpo', es: 'Cuerpo' },
  { g: 'care', id: 'dolor', es: 'Dolor' },
  { g: 'care', id: 'medicamentos', es: 'Medicamentos' },
  { g: 'care', id: 'higiene', es: 'Higiene personal' },
  { g: 'care', id: 'comida', es: 'Comer y beber' },
  { g: 'care', id: 'movilizacion', es: 'Movilización' },
  { g: 'care', id: 'emergencia', es: 'Emergencias' },
  { g: 'care', id: 'turno', es: 'Entrega de turno' },
  { g: 'care', id: 'animo', es: 'Ánimo y demencia' },
  { g: 'phrases', id: 'frases', es: 'Frases con residentes' },
  { g: 'talk', id: 'saludos', es: 'Saludos' },
  { g: 'talk', id: 'clima', es: 'El clima' },
  { g: 'talk', id: 'familia', es: 'La familia' },
  { g: 'talk', id: 'cocina', es: 'Hablar de comida' },
  { g: 'talk', id: 'finde', es: 'Fin de semana' },
  { g: 'talk', id: 'feriados', es: 'Días feriados' },
  { g: 'talk', id: 'antes', es: 'Antes y hoy' },
  { g: 'swiss', id: 'suizo', es: 'Alemán suizo' }
];
window.GROUPS = [
  { id: 'care', es: 'Cuidados' },
  { id: 'phrases', es: 'Frases' },
  { id: 'talk', es: 'Conversación' },
  { id: 'swiss', es: 'Alemán suizo' }
];
window.CARDS = [];
window.CLOZE = [];
window.DIALOGS = [];
window.D = (function () {
  var L = window.CARDS;
  function n(id, t, art, de, pl, es, ex, exEs) { L.push({ id: id, t: t, k: 'n', art: art, de: de, pl: pl, es: es, ex: ex, exEs: exEs }); }
  function w(id, t, de, es, ex, exEs) { L.push({ id: id, t: t, k: 'w', de: de, es: es, ex: ex, exEs: exEs }); }
  function f(id, t, de, es, ex, exEs) { L.push({ id: id, t: t, k: 'f', de: de, es: es, ex: ex, exEs: exEs }); }
  function m(id, ch, de, es, exCh, ex, exEs) { L.push({ id: id, t: 'suizo', k: 'm', ch: ch, de: de, es: es, exCh: exCh, ex: ex, exEs: exEs }); }

  return { n: n, w: w, f: f, m: m };
})();
