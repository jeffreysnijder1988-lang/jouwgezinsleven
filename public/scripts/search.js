// Zoeken op de site met Pagefind. Extern bestand i.v.m. Content-Security-Policy (script-src 'self').
// De index (/pagefind/) wordt pas geladen als iemand het zoekvenster opent.
(function () {
  var dialog = document.getElementById('zoek');
  var opener = document.querySelector('[data-search-open]');
  if (!dialog || !opener || typeof dialog.showModal !== 'function') return;

  var PAGE = 8;
  var MIN = 2;
  var form = dialog.querySelector('[data-search-form]');
  var input = dialog.querySelector('input');
  var status = dialog.querySelector('[data-search-status]');
  var list = dialog.querySelector('[data-search-results]');
  var more = dialog.querySelector('[data-search-more]');
  var topics = dialog.querySelector('[data-search-topics]');
  var loading = null;
  var run = 0;       // volgnummer: een antwoord op een oudere zoekopdracht wordt genegeerd
  var hits = [];
  var shown = 0;

  function load() {
    if (!loading) {
      loading = import('/pagefind/pagefind.js').then(function (p) {
        return Promise.resolve(p.options({ excerptLength: 22 })).then(function () { return p.init(); }).then(function () { return p; });
      });
      // Na een fout (bijvoorbeeld geen verbinding) mag de volgende poging opnieuw laden.
      loading.catch(function () { loading = null; });
    }
    return loading;
  }

  function reset(message) {
    hits = [];
    shown = 0;
    list.textContent = '';
    more.hidden = true;
    topics.hidden = false;
    status.textContent = message || '';
  }

  function item(d) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    var title = document.createElement('strong');
    var excerpt = document.createElement('span');
    a.href = d.url;
    if (d.meta.onderwerp) {
      var topic = document.createElement('span');
      topic.className = 'zoek__onderwerp';
      topic.textContent = d.meta.onderwerp;
      a.appendChild(topic);
    }
    title.textContent = d.meta.title || d.url;
    a.appendChild(title);
    excerpt.className = 'zoek__fragment';
    excerpt.innerHTML = d.excerpt; // eigen paginatekst, door Pagefind ge-escaped, met <mark> om de treffer
    a.appendChild(excerpt);
    li.appendChild(a);
    return li;
  }

  function plain(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  // Pagefind kort een onbekend woord in tot het wél iets vindt ("xqzwv" → "x"). Dat zijn geen treffers:
  // minstens één gemarkeerd woord moet het begin van een zoekwoord bevatten.
  function relevant(term, d) {
    var words = plain(term).split(/[^a-z0-9]+/).filter(Boolean);
    var box = document.createElement('div');
    box.innerHTML = d.excerpt;
    var marks = Array.prototype.map.call(box.querySelectorAll('mark'), function (m) { return plain(m.textContent); });
    return !words.length || !marks.length || words.some(function (w) {
      return marks.some(function (m) { return m.indexOf(w.slice(0, 3)) !== -1; });
    });
  }

  function showMore(id, focus) {
    var part = hits.slice(shown, shown + PAGE);
    return Promise.all(part.map(function (h) { return h.data(); })).then(function (data) {
      if (id !== run) return;
      var items = data.map(item);
      if (!shown) list.textContent = '';
      items.forEach(function (li) { list.appendChild(li); });
      shown += part.length;
      more.hidden = shown >= hits.length;
      if (focus && items[0]) items[0].firstChild.focus();
    });
  }

  function fail(id) {
    if (id === run) reset('Zoeken lukt nu even niet. Probeer het later opnieuw.');
  }

  function search() {
    var id = ++run;
    var term = input.value.trim();
    if (term.length < MIN) { reset(); return; }
    load().then(function (p) { return p.debouncedSearch(term, {}, 200); }).then(function (res) {
      if (id !== run || !res) return;
      return Promise.all(res.results.slice(0, PAGE).map(function (h) { return h.data(); })).then(function (first) {
        if (id !== run) return;
        if (!first.some(function (d) { return relevant(term, d); })) {
          reset('Niets gevonden voor “' + term + '”. Probeer een ander woord.');
          return;
        }
        hits = res.results;
        shown = 0;
        return showMore(id).then(function () {
          if (id !== run) return;
          topics.hidden = true;
          status.textContent = hits.length + (hits.length === 1 ? ' resultaat' : ' resultaten') + ' voor “' + term + '”';
        });
      });
    }).catch(function () { fail(id); });
  }

  opener.addEventListener('click', function () {
    dialog.showModal();
    input.focus();
    input.select();
    load().catch(function () { /* melding volgt zodra er gezocht wordt */ });
  });
  dialog.querySelector('[data-search-close]').addEventListener('click', function () { dialog.close(); });
  // Klik naast het venster: het doel is dan de dialog zelf, niet de inhoud.
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  input.addEventListener('input', search);
  form.addEventListener('submit', function (e) { e.preventDefault(); search(); });
  more.addEventListener('click', function () { var id = run; showMore(id, true).catch(function () { fail(id); }); });
})();
