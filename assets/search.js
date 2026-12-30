(function () {
  const panel = document.querySelector('.ref-panel');
  if (!panel) return;
  const box = document.createElement('section');
  box.className = 'ref-panel';
  box.innerHTML = '<h2>Search the Bible text</h2>'
    + '<div class="search-bar"><input id="verseSearch" type="search" placeholder="Type Konkani words" aria-label="Search Bible text"></div>'
    + '<small id="verseCount" role="status"></small><div class="search-results"></div>'
    + '<button type="button" class="btn-pill" hidden>Show more</button>';
  panel.before(box);
  const input = box.querySelector('input');
  const status = box.querySelector('#verseCount');
  const results = box.querySelector('.search-results');
  const more = box.querySelector('button');

  // Matching ignores invisible joiners and extra spaces. Displayed text is never changed.
  const norm = s => s.normalize('NFC').replace(/[\u200c\u200d]/g, '').replace(/\s+/g, ' ').toLowerCase();
  let index, loading, hits = [], shown = 0, timer;

  function load() {
    if (!loading) {
      loading = new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = 'data/verses.js';
        s.onload = ok;
        s.onerror = () => { loading = null; s.remove(); fail(); };
        document.head.append(s);
      }).then(() => { index = window.MM_VERSES.map(v => norm(v[4])); });
    }
    return loading;
  }

  function show() {
    const names = new Map(window.MM_BOOKS.map(b => [b.slug, b]));
    hits.slice(shown, shown + 30).forEach(i => {
      const [slug, ch, f, t, text] = window.MM_VERSES[i];
      const a = document.createElement('a');
      a.className = 'tile';
      a.href = `bible/${slug}/${ch}.html?from=${f}&to=${t}#v${f}`;
      a.textContent = text;
      const small = document.createElement('small');
      const b = names.get(slug);
      small.textContent = `${window.MM.formatRef(b.en, ch, f, t)} · ${window.MM.formatRef(b.local, ch, f, t)}`;
      a.append(small);
      results.append(a);
    });
    shown += 30;
    more.hidden = shown >= hits.length;
  }

  async function search() {
    const q = norm(input.value.trim());
    results.replaceChildren();
    more.hidden = true;
    shown = 0;
    if (q.length < 2) { status.textContent = ''; return; }
    status.textContent = 'Searching…';
    try { await load(); } catch { status.textContent = 'Could not load the search data. Check your connection.'; return; }
    if (q !== norm(input.value.trim())) return;
    results.replaceChildren();
    shown = 0;
    hits = [];
    index.forEach((text, i) => { if (text.includes(q)) hits.push(i); });
    status.textContent = hits.length ? `${hits.length} ${hits.length === 1 ? 'verse' : 'verses'} found` : 'No verses found.';
    show();
  }
  if (!window.MM_BOOKS) {
    const s = document.createElement('script');
    s.src = 'data/books.js';
    document.head.append(s);
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 250); });
  more.addEventListener('click', show);
})();
