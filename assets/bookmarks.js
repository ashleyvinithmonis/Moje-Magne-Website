(function () {
  const list = document.getElementById('markList');
  const read = () => {
    try { const m = JSON.parse(localStorage.getItem('mmBookmarks') || '[]'); return Array.isArray(m) ? m : []; }
    catch { return []; }
  };
  const el = (tag, cls, text) => {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text) x.textContent = text;
    return x;
  };
  // Library order: Bible by book, chapter, verse; prayers by number; hymns by letter and number
  const bookOrder = new Map((window.MM_BOOKS || []).map((b, i) => [b.slug, i]));
  const sortKey = m => {
    const [type, a, b, c] = m.id.split(':');
    if (type === 'v') return [bookOrder.get(a) ?? 999, Number(b), parseInt(c, 10), Number(c.split('-')[1])];
    if (type === 'p') return [Number((a.match(/\d+/) || [0])[0])];
    const [, letter, num] = a.match(/^([A-Za-z]*)\D*(\d*)/);
    return [letter.toUpperCase(), Number(num)];
  };
  const compare = (x, y) => {
    const a = sortKey(x), b = sortKey(y);
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    }
    return 0;
  };
  const groups = [['v', 'Holy Bible'], ['p', 'Prayers'], ['h', 'Hymns']];

  function draw() {
    const marks = read();
    list.replaceChildren();
    if (!marks.length) {
      list.append(el('div', 'empty-state', 'No bookmarks yet. Use "☆ Bookmark" on any verse, prayer or hymn.'));
      return;
    }
    groups.forEach(([type, label]) => {
      const items = marks.filter(m => m.id.startsWith(type + ':') && /^(bible\/|hymns\/|prayers\.html)/.test(m.url)).sort(compare);
      if (!items.length) return;
      list.append(el('h2', 'mark-title', `${label} (${items.length})`));
      items.forEach(m => {
        const row = el('div', 'mark-row');
        const a = el('a', 'tile', m.title);
        a.href = m.url;
        a.append(el('small', '', m.sub));
        const del = el('button', 'btn-pill', 'Remove');
        del.type = 'button';
        del.onclick = () => {
          try { localStorage.setItem('mmBookmarks', JSON.stringify(read().filter(x => x.id !== m.id))); } catch {}
          draw();
        };
        row.append(a, del);
        list.append(row);
      });
    });
  }
  draw();
  window.addEventListener('pageshow', draw);
})();
