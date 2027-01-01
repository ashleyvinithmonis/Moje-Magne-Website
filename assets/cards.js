// Pray, shuffle, pick a card: a verse from Scripture
(function () {
  const table = document.getElementById('cardTable');
  if (!table) return;
  const curated = window.MM_CARD_VERSES || [];
  let whole = false;

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const button = (text, run, cls = 'btn-pill') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = run;
    return b;
  };
  const random = n => {
    if (!window.crypto?.getRandomValues) return Math.floor(Math.random() * n);
    return crypto.getRandomValues(new Uint32Array(1))[0] % n;
  };

  // The whole-Bible list is large, so it is loaded only when asked for
  let loading;
  const loadWhole = () => loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'data/verses.js';
    s.onload = resolve;
    s.onerror = () => { loading = null; s.remove(); reject(new Error('offline')); };
    document.head.append(s);
  });

  async function draw() {
    if (!whole) return curated[random(curated.length)];
    await loadWhole();
    const [slug, ch, from, to, text] = window.MM_VERSES[random(window.MM_VERSES.length)];
    const book = window.MM_BOOKS.find(b => b.slug === slug);
    return [slug, book.en, book.local, ch, from, to === from ? null : to, text];
  }

  function pray() {
    table.textContent = '';
    const box = el('section', 'pray-box');
    box.append(el('p', 'pray-lead', '🙏 Take a quiet moment and pray.'),
      el('p', 'pray-text', 'Lord, you know what is in my heart today. Speak to me through your Word. Amen.'));
    const choice = el('fieldset', 'card-choice');
    choice.append(el('legend', '', 'Draw from'));
    [[false, 'Comfort and courage'], [true, 'Whole Bible']].forEach(([value, label]) => {
      const l = el('label');
      const r = el('input');
      r.type = 'radio';
      r.name = 'source';
      r.checked = whole === value;
      r.onchange = () => { whole = value; };
      l.append(r, ` ${label}`);
      choice.append(l);
    });
    box.append(choice, button('I have prayed — shuffle the cards', shuffle, 'btn-pill pray-go'));
    table.append(box);
  }

  function shuffle() {
    table.textContent = '';
    const hint = el('p', 'pray-lead', 'Shuffling…');
    hint.setAttribute('aria-live', 'polite');
    const deck = el('div', 'deck shuffling');
    const cards = [];
    for (let i = 0; i < 9; i++) {
      const c = button('✝', () => open(c, cards), 'verse-card');
      c.setAttribute('aria-label', `Card ${i + 1}`);
      c.style.setProperty('--i', i - 4);
      c.disabled = true;
      cards.push(c);
      deck.append(c);
    }
    table.append(hint, deck);
    const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 1600;
    setTimeout(() => {
      deck.classList.remove('shuffling');
      hint.textContent = 'Pick one card';
      cards.forEach(c => { c.disabled = false; });
    }, wait);
  }

  async function open(card, cards) {
    cards.forEach(c => { c.disabled = true; });
    card.classList.add('chosen');
    let verse;
    try { verse = await draw(); } catch {
      table.textContent = '';
      table.append(el('p', 'pray-lead', 'The whole Bible list could not be loaded. Check your connection.'),
        button('Try again', pray));
      return;
    }
    const [slug, en, local, ch, from, to, text] = verse;
    const ref = `${en} ${ch}:${from}${to ? `-${to}` : ''}`;
    const url = `bible/${slug}/${ch}.html?from=${from}&to=${to || from}#v${from}`;
    table.textContent = '';
    const shown = el('section', 'verse-reveal');
    shown.setAttribute('aria-live', 'polite');
    shown.append(el('p', 'reveal-text', text), el('p', 'reveal-ref', `${local} · ${ref}`));

    const actions = el('div', 'feast-actions');
    const link = el('a', 'btn-pill', 'Read the chapter');
    link.href = url;
    const share = button('Share', async () => {
      const message = `${text}\n— ${ref}`;
      try {
        if (navigator.share) await navigator.share({ text: message });
        else { await navigator.clipboard.writeText(message); window.MM?.showToast('Verse copied'); }
      } catch {}
    });
    const id = `v:${slug}:${ch}:${from}-${to || from}`;
    const marks = () => { try { const m = JSON.parse(localStorage.getItem('mmBookmarks')); return Array.isArray(m) ? m : []; } catch { return []; } };
    const mark = button('', () => {
      const list = marks();
      const next = list.some(m => m.id === id) ? list.filter(m => m.id !== id) : [{ id, title: ref, sub: text.slice(0, 90), url }, ...list];
      try { localStorage.setItem('mmBookmarks', JSON.stringify(next)); } catch {}
      label();
    });
    const label = () => { mark.textContent = marks().some(m => m.id === id) ? '★ Bookmarked' : '☆ Bookmark'; };
    label();
    actions.append(link, share, mark, button('🙏 Pray and pick again', pray));
    shown.append(actions);
    table.append(shown);
  }

  pray();
})();
