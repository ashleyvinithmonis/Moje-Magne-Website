(function(){
  const TEXT_SCALES = [0.78, 0.89, 1, 1.18, 1.36, 1.54, 1.72];
  const clampSize = v => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(-2, Math.min(4, Math.round(n))) : 0;
  };
  const readPref = () => {
    try { return JSON.parse(localStorage.getItem('mmPrefs') || '{}'); }
    catch { return {}; }
  };
  const savePref = (k, v) => {
    const p = readPref();
    p[k] = v;
    try { localStorage.setItem('mmPrefs', JSON.stringify(p)); } catch {}
  };

  if (readPref().night) document.body.classList.add('night');

  // Toast helper
  let toastTimer;
  function showToast(msg) {
    let t = document.getElementById('mmToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'mmToast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // Share / copy helper
  async function shareContent(title, text, url) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const payload = text ? `${text}\n${url}` : url;
    try {
      await navigator.clipboard.writeText(payload);
      showToast('Link copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showToast('Link copied to clipboard'); }
      catch { showToast('Copy failed — use browser address bar'); }
      ta.remove();
    }
  }

  function formatRef(bookEn, chapter, fromV, toV) {
    const f = Number(fromV);
    const t = toV != null && toV !== '' ? Number(toV) : f;
    return `${bookEn} ${chapter}:${f}${t > f ? '-' + t : ''}`;
  }

  function getBaseUrl() {
    const rel = document.body.dataset.root || '';
    const href = new URL(rel || './', window.location.href).href;
    return href.endsWith('/') ? href : href + '/';
  }

  function buildVerseUrl(slug, chapter, fromV, toV) {
    const base = getBaseUrl();
    const f = Number(fromV);
    const t = toV != null && toV !== '' ? Number(toV) : f;
    const qs = t > f ? `?from=${f}&to=${t}` : `?from=${f}&to=${f}`;
    return `${base}bible/${slug}/${chapter}.html${qs}#v${f}`;
  }

  // Mount reading tools (Night mode + A− / 100% / A+)
  function mountTools() {
    const tools = document.querySelector('.tools[data-mm-tools]');
    const main = document.getElementById('main');
    if (!tools || !main) return;
    const showSize = tools.dataset.size !== 'false';

    const nightBtn = document.createElement('button');
    nightBtn.type = 'button';
    nightBtn.className = 'night-btn';
    const syncNight = () => {
      const n = document.body.classList.contains('night');
      nightBtn.textContent = n ? '☀ Light mode' : '☾ Night mode';
    };
    syncNight();
    nightBtn.onclick = () => {
      const n = document.body.classList.toggle('night');
      savePref('night', n);
      syncNight();
    };
    tools.appendChild(nightBtn);

    if (showSize) {
      let size = clampSize(readPref().size);
      const group = document.createElement('div');
      group.className = 'size-group';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', 'Text size');

      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = 'A−';
      minus.setAttribute('aria-label', 'Decrease text size');

      const sizeVal = document.createElement('button');
      sizeVal.type = 'button';
      sizeVal.className = 'size-val';
      sizeVal.title = 'Reset text size';
      sizeVal.setAttribute('aria-label', 'Reset text size');
      sizeVal.setAttribute('aria-live', 'polite');

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = 'A+';
      plus.setAttribute('aria-label', 'Increase text size');

      const apply = () => {
        const scale = TEXT_SCALES[size + 2];
        main.style.setProperty('--text-scale', String(scale));
        sizeVal.textContent = Math.round(scale * 100) + '%';
        minus.disabled = size <= -2;
        plus.disabled = size >= 4;
      };

      minus.onclick = () => { size = clampSize(size - 1); savePref('size', size); apply(); };
      sizeVal.onclick = () => { size = 0; savePref('size', size); apply(); };
      plus.onclick = () => { size = clampSize(size + 1); savePref('size', size); apply(); };

      apply();
      group.append(minus, sizeVal, plus);
      tools.appendChild(group);
    }
  }

  // Chapter page: verse sorting, range highlight, per-verse & range share
  function initChapterPage() {
    const article = document.getElementById('chapterVerses');
    if (!article) return;

    const bookEn = article.dataset.bookEn;
    const bookLocal = article.dataset.bookLocal;
    const slug = article.dataset.slug;
    const chapter = Number(article.dataset.chapter);
    const maxVerse = Number(article.dataset.maxVerse) || 1;
    const rows = Array.from(article.querySelectorAll('.verse-row'));

    // Ensure numeric sorting by from_verse, to_verse in the DOM
    const sorted = rows.slice().sort((a, b) => {
      const af = Number(a.dataset.from), at = Number(a.dataset.to);
      const bf = Number(b.dataset.from), bt = Number(b.dataset.to);
      return (af - bf) || (at - bt);
    });
    const orderChanged = sorted.some((el, idx) => el !== rows[idx]);
    if (orderChanged) {
      sorted.forEach(el => article.appendChild(el));
    }

    const fromInput = document.getElementById('rangeFrom');
    const toInput = document.getElementById('rangeTo');
    const applyBtn = document.getElementById('rangeApply');
    const shareRangeBtn = document.getElementById('rangeShare');
    const resetBtn = document.getElementById('rangeReset');
    const banner = document.getElementById('rangeBanner');

    function getSelectedRange(fromRaw, toRaw) {
      let f = Math.max(1, Math.min(maxVerse, Number(fromRaw) || 1));
      let t = toRaw === '' || toRaw == null ? f : Math.max(1, Math.min(maxVerse, Number(toRaw) || f));
      if (t < f) { const tmp = f; f = t; t = tmp; }
      return [f, t];
    }

    function applyRange(fromV, toV, scroll) {
      const [f, t] = getSelectedRange(fromV, toV);
      if (fromInput) fromInput.value = f;
      if (toInput) toInput.value = t;

      const selectedTexts = [];
      let firstMatch = null;
      sorted.forEach(row => {
        const rf = Number(row.dataset.from);
        const rt = Number(row.dataset.to);
        const hit = rt >= f && rf <= t;
        row.classList.toggle('is-selected', hit);
        if (hit) {
          if (!firstMatch) firstMatch = row;
          selectedTexts.push((rt > rf ? `${rf}-${rt}. ` : `${rf}. `) + row.dataset.text);
        }
      });

      const refEn = formatRef(bookEn, chapter, f, t);
      const refLocal = formatRef(bookLocal, chapter, f, t);
      const shareUrl = buildVerseUrl(slug, chapter, f, t);

      if (banner) {
        banner.hidden = false;
        banner.innerHTML = '';
        const info = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = `${refEn} (${refLocal})`;
        info.appendChild(strong);
        const acts = document.createElement('div');
        acts.className = 'range-banner-actions';
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-primary';
        copyBtn.textContent = 'Share link';
        copyBtn.onclick = () => shareContent(refEn, `${refEn} — ${selectedTexts.join(' ')}`.slice(0, 1200), shareUrl);
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.textContent = 'Clear highlight';
        clearBtn.onclick = clearRange;
        acts.append(copyBtn, clearBtn);
        banner.append(info, acts);
      }

      if (scroll && firstMatch) {
        firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return { f, t, refEn, selectedTexts, shareUrl };
    }

    function clearRange() {
      sorted.forEach(r => r.classList.remove('is-selected'));
      if (banner) banner.hidden = true;
      const cleanUrl = window.location.pathname;
      window.history.replaceState(null, '', cleanUrl);
    }

    // Wire per-verse share buttons
    sorted.forEach(row => {
      const btn = row.querySelector('.verse-share');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const f = Number(row.dataset.from);
        const t = Number(row.dataset.to);
        const refEn = formatRef(bookEn, chapter, f, t);
        const url = buildVerseUrl(slug, chapter, f, t);
        window.history.replaceState(null, '', `?from=${f}&to=${t}#v${f}`);
        applyRange(f, t, false);
        shareContent(refEn, `${refEn} — ${row.dataset.text}`, url);
      });
    });

    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        const { f, t } = applyRange(fromInput.value, toInput.value, true);
        window.history.replaceState(null, '', `?from=${f}&to=${t}#v${f}`);
      });
    }
    if (shareRangeBtn) {
      shareRangeBtn.addEventListener('click', () => {
        const { f, t, refEn, selectedTexts, shareUrl } = applyRange(fromInput.value, toInput.value, true);
        window.history.replaceState(null, '', `?from=${f}&to=${t}#v${f}`);
        shareContent(refEn, `${refEn} — ${selectedTexts.join(' ')}`.slice(0, 1200), shareUrl);
      });
    }
    if (resetBtn) resetBtn.addEventListener('click', clearRange);

    // Check URL query (?from=X&to=Y or ?v=X) or hash (#vX / #vX-Y)
    const params = new URLSearchParams(window.location.search);
    if (params.has('from') || params.has('v')) {
      const f = params.get('from') || params.get('v');
      const t = params.get('to') || f;
      applyRange(f, t, true);
    } else if (window.location.hash && /^#v\d+(-\d+)?$/.test(window.location.hash)) {
      const parts = window.location.hash.slice(2).split('-');
      applyRange(parts[0], parts[1] || parts[0], true);
    }
  }

  // Prayer share buttons on prayers.html
  function initPrayerShare() {
    document.querySelectorAll('.prayer-share').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.target;
        const title = btn.dataset.title || 'Prayer';
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        shareContent(title, title, url);
      });
    });
  }

  // Bookmarks: kept in this browser only
  const readMarks = () => {
    try {
      const m = JSON.parse(localStorage.getItem('mmBookmarks') || '[]');
      return Array.isArray(m) ? m : [];
    } catch { return []; }
  };
  const writeMarks = m => {
    try { localStorage.setItem('mmBookmarks', JSON.stringify(m)); return true; }
    catch { showToast('This browser is not allowing bookmarks'); return false; }
  };

  function wireMark(btn, item) {
    const sync = () => {
      const on = readMarks().some(m => m.id === item.id);
      btn.textContent = on ? '★ Saved' : '☆ Bookmark';
      btn.setAttribute('aria-pressed', String(on));
    };
    btn.addEventListener('click', () => {
      const marks = readMarks();
      const i = marks.findIndex(m => m.id === item.id);
      if (i < 0) marks.unshift(item); else marks.splice(i, 1);
      if (writeMarks(marks)) sync();
    });
    sync();
  }

  function makeButton(cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    return b;
  }

  function initBookmarks() {
    const article = document.getElementById('chapterVerses');
    if (article) {
      const d = article.dataset;
      article.querySelectorAll('.verse-row').forEach(row => {
        const share = row.querySelector('.verse-share');
        if (!share) return;
        const { from, to, text } = row.dataset;
        const btn = makeButton('verse-share verse-mark');
        const wrap = document.createElement('div');
        wrap.className = 'verse-actions';
        share.replaceWith(wrap);
        wrap.append(share, btn);
        wireMark(btn, {
          id: `v:${d.slug}:${d.chapter}:${from}-${to}`,
          title: `${formatRef(d.bookEn, d.chapter, from, to)} · ${formatRef(d.bookLocal, d.chapter, from, to)}`,
          sub: text,
          url: `bible/${d.slug}/${d.chapter}.html?from=${from}&to=${to}#v${from}`
        });
      });
    }
    document.querySelectorAll('.prayer-share').forEach(share => {
      const btn = makeButton('verse-share verse-mark');
      const wrap = document.createElement('div');
      wrap.className = 'verse-actions';
      share.replaceWith(wrap);
      wrap.append(share, btn);
      const id = share.dataset.target;
      wireMark(btn, { id: `p:${id}`, title: share.dataset.title, sub: 'Prayer', url: `prayers.html#${id}` });
    });
    const hymn = document.querySelector('article[data-hymn-ref]');
    if (hymn) {
      const { hymnRef, hymnName, hymnType, hymnPath } = hymn.dataset;
      wireMark(document.getElementById('hymnMark'), {
        id: `h:${hymnRef}`, title: hymnName, sub: `${hymnRef} · ${hymnType}`, url: hymnPath
      });
      document.getElementById('hymnShare').addEventListener('click', () => {
        const label = `${hymnName} (${hymnRef} · ${hymnType})`;
        shareContent(`${hymnName} (${hymnRef})`, label, window.location.origin + window.location.pathname);
      });
    }
  }

  // Offline reading
  function initOffline() {
    const tools = document.querySelector('.tools[data-mm-tools]');
    if (!tools) return;
    if (!('serviceWorker' in navigator) || !window.isSecureContext || !window.caches) return;
    const base = getBaseUrl();
    const group = document.createElement('div');
    group.className = 'tool-group';
    navigator.serviceWorker.register(new URL('sw.js', base)).catch(() => {});
    const btn = makeButton('offline-btn');
    group.append(btn);
    tools.append(group);

    // Written only after every file has been saved
    const marker = new URL('offline-complete', base).href;
    let saved = false;
    const show = () => { btn.textContent = saved ? '🗑 Delete offline data' : '↓ Save for offline'; };
    const detect = async () => {
      try { saved = Boolean(await (await caches.open('mm-library')).match(marker)); }
      catch { saved = false; }
      show();
    };
    detect();
    window.addEventListener('pageshow', detect);

    btn.addEventListener('click', async () => {
      if (saved) {
        if (!window.confirm('Delete the offline library from this device? Your bookmarks are kept.')) return;
        btn.disabled = true;
        try {
          await caches.delete('mm-library');
          showToast('Offline data deleted');
        } catch { showToast('Could not delete the offline data'); }
        btn.disabled = false;
        await detect();
        return;
      }
      if (!window.confirm('Download the whole library (about 65 MB) for reading without internet?')) return;
      btn.disabled = true;
      let failed = 0;
      try {
        const files = await (await fetch(new URL('offline-files.json', base))).json();
        const cache = await caches.open('mm-library');
        for (let i = 0; i < files.length; i += 12) {
          await Promise.all(files.slice(i, i + 12).map(f => cache.add(new URL(f, base)).catch(() => { failed++; })));
          btn.textContent = `Saving ${Math.round(Math.min(files.length, i + 12) / files.length * 100)}%`;
        }
        if (!failed) await cache.put(marker, new Response('ok'));
      } catch { failed = -1; }
      btn.disabled = false;
      await detect();
      if (failed) btn.textContent = '↓ Retry offline save';
      showToast(failed ? 'Some pages could not be saved. Check your connection and retry.' : 'Library saved for offline reading');
    });
  }

  // Install to home screen
  function initInstall() {
    [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'assets/icon-192.png']].forEach(([rel, file]) => {
      const link = document.createElement('link');
      link.rel = rel;
      link.href = new URL(file, getBaseUrl()).href;
      document.head.append(link);
    });
  }

  // Continue reading: remembers the last chapter and hymn on this device
  const readLast = () => {
    try { return JSON.parse(localStorage.getItem('mmLast') || '{}') || {}; }
    catch { return {}; }
  };
  function initLastRead() {
    const chapter = document.getElementById('chapterVerses');
    const hymn = document.querySelector('article[data-hymn-ref]');
    const last = readLast();
    if (chapter) {
      const d = chapter.dataset;
      last.chapter = { title: `${d.bookEn} ${d.chapter} · ${d.bookLocal} ${d.chapter}`, url: `bible/${d.slug}/${d.chapter}.html` };
    }
    if (hymn) {
      const d = hymn.dataset;
      last.hymn = { title: `${d.hymnRef} · ${d.hymnName}`, url: d.hymnPath };
    }
    if (chapter || hymn) {
      try { localStorage.setItem('mmLast', JSON.stringify(last)); } catch {}
    }
    const daily = document.getElementById('dailyScripture');
    const items = [last.chapter, last.hymn].filter(x => x && /^(bible|hymns)\//.test(x.url));
    if (!daily || !items.length) return;
    const box = document.createElement('section');
    box.className = 'continue';
    const h = document.createElement('h2');
    h.textContent = 'Continue reading';
    box.append(h);
    items.forEach(item => {
      const a = document.createElement('a');
      a.className = 'tile';
      a.href = item.url;
      a.textContent = item.title;
      box.append(a);
    });
    daily.after(box);
  }

  // New Year theme: shows by itself from 31 December to 6 January (device date)
  function initNewYear() {
    const now = new Date();
    const m = now.getMonth(), day = now.getDate();
    if (!((m === 11 && day === 31) || (m === 0 && day <= 6))) return;
    const year = m === 11 ? now.getFullYear() + 1 : now.getFullYear();
    document.body.classList.add('newyear');

    const daily = document.getElementById('dailyScripture');
    if (!daily) return;
    const box = document.createElement('section');
    box.className = 'ny-banner';
    const add = (tag, cls, text) => {
      const e = document.createElement(tag);
      e.className = cls;
      e.textContent = text;
      box.append(e);
      return e;
    };
    add('h2', 'ny-title', `✨ Happy New Year ${year} ✨`);
    add('p', 'ny-local', 'ನವ್ಯಾ ವರ್ಸಾಚೆ ಉಲ್ಲಾಸ್');
    add('p', 'ny-verse', '“ ಪಳೆ, ಆತಾಂ ಸಗ್ಳ್ಯೊ ವಸ್ತು ಹಾಂವ್ ನವ್ಯಾನ್ ರಚ್ತಾಂ. ”');
    add('a', 'ny-ref', 'Revelation 21:5 →').href = 'bible/revelation/21.html?from=5&to=5#v5';
    // Top of the home page, just under the reading tools
    const tools = document.querySelector('.tools[data-mm-tools]');
    if (tools) tools.after(box); else daily.before(box);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colours = ['#f3d289', '#c99a44', '#e5657a', '#5aa9e6', '#7ccf8a'];
    const layer = cls => {
      const e = document.createElement('div');
      e.className = cls;
      e.setAttribute('aria-hidden', 'true');
      document.body.append(e);
      return e;
    };
    const piece = (parent, i, styles) => {
      const e = document.createElement('i');
      e.style.background = colours[i % colours.length];
      Object.assign(e.style, styles);
      parent.append(e);
      return e;
    };

    // Gentle snow for as long as the home page is open
    const snow = layer('ny-snow');
    for (let i = 0; i < 40; i++) {
      const flake = document.createElement('i');
      const size = 4 + Math.random() * 6;
      const time = 8 + Math.random() * 10;
      Object.assign(flake.style, {
        left: `${Math.random() * 100}%`, width: `${size}px`, height: `${size}px`,
        opacity: String(0.5 + Math.random() * 0.5),
        animationDuration: `${time}s`, animationDelay: `${-Math.random() * time}s`
      });
      snow.append(flake);
    }

    // Party poppers from both bottom corners, with a shower of confetti
    let popping = false;
    const pop = () => {
      if (popping) return;
      popping = true;
      const sky = layer('ny-confetti');
      for (let i = 0; i < 40; i++) {
        piece(sky, i, {
          left: `${Math.random() * 100}%`,
          animationDelay: `${0.6 + Math.random() * 2}s`,
          animationDuration: `${2.5 + Math.random() * 2}s`
        });
      }
      ['left', 'right'].forEach(side => {
        const popper = document.createElement('span');
        popper.className = `ny-popper ny-${side}`;
        popper.textContent = '🎉';
        sky.append(popper);
        const dir = side === 'left' ? 1 : -1;
        for (let i = 0; i < 36; i++) {
          const bit = piece(sky, i, { [side]: '26px', top: 'auto', bottom: '34px' });
          bit.className = 'ny-burst';
          bit.style.setProperty('--x', `${dir * (20 + Math.random() * window.innerWidth * 0.6)}px`);
          bit.style.setProperty('--y', `${-(0.25 + Math.random() * 0.55) * window.innerHeight}px`);
          bit.style.animationDelay = `${Math.random() * 0.25}s`;
        }
      });
      setTimeout(() => { sky.remove(); popping = false; }, 6000);
    };

    const again = add('button', 'ny-pop', '🎉 Pop again');
    again.type = 'button';
    again.addEventListener('click', pop);

    // Once per visit, after the opening animation so that it is seen
    try {
      if (sessionStorage.getItem('mmConfetti')) return;
      sessionStorage.setItem('mmConfetti', '1');
    } catch {}
    const start = () => {
      if (document.getElementById('intro')) { setTimeout(start, 200); return; }
      pop();
    };
    start();
  }

  // Export lightweight helpers for inline page scripts
  window.MM = {
    shareContent,
    showToast,
    formatRef,
    buildVerseUrl,
    getBaseUrl
  };

  mountTools();
  initChapterPage();
  initPrayerShare();
  initBookmarks();
  initOffline();
  initInstall();
  initLastRead();
  initNewYear();
  // Keep the current tab visible when the tabs scroll sideways on phones
  const tab = document.querySelector('nav[aria-label="Primary navigation"] a.active');
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
})();
