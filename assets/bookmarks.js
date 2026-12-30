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
  function draw() {
    const marks = read();
    list.replaceChildren();
    if (!marks.length) {
      list.append(el('div', 'empty-state', 'No bookmarks yet. Use "☆ Bookmark" on any verse, prayer or hymn.'));
      return;
    }
    marks.forEach(m => {
      if (!/^(bible\/|hymns\/|prayers\.html)/.test(m.url)) return;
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
  }
  draw();
  window.addEventListener('pageshow', draw);
})();
