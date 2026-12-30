'use strict';
// OLD SCRIPT: it rebuilds pages from a past commit and overwrites newer edits.
// For everyday rebuilds run scripts/build-extras.cjs instead.
if (!process.argv.includes('--overwrite-my-changes')) {
  console.error('Stopped: this script would overwrite newer changes. Use scripts/build-extras.cjs.');
  process.exit(1);
}

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = 'https://mojemagne.vercel.app';
const APK_URL = 'https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/releases/download/Moje_Magne_v1/app-debug.apk';
const BRAND_NAME = 'Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)';
const TODAY = '2026-12-28';

const SOURCE_REF = process.env.SOURCE_REF || '1c3964a:index.html';

// Load canonical data from git history so zero Konkani text or metadata is lost across rebuilds.
function loadSourceData() {
  const html = execSync(`git show ${SOURCE_REF}`, {
    cwd: ROOT,
    maxBuffer: 30 * 1024 * 1024,
    encoding: 'utf8'
  });
  const line = html.split(/\r?\n/).find(l => l.startsWith('const D='));
  if (!line) throw new Error(`Could not find const D= in ${SOURCE_REF}`);
  return JSON.parse(line.slice(8).replace(/;\s*$/, ''));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizePrayerHtml(raw) {
  return String(raw ?? '').replace(/<(?!\/?br\s*\/?\s*>)[^>]*>/gi, '');
}

function slugify(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function trunc(str, max) {
  const clean = String(str ?? '').replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + '…';
}

function renderHead({ title, description, canonicalPath, rootRel, ogType = 'website', jsonLd = null }) {
  const canonicalUrl = `${SITE_URL}/${canonicalPath}`.replace(/\/index\.html$/, '/');
  const iconHref = `${rootRel}icon.png`;
  const cssHref = `${rootRel}assets/style.css`;
  const ogImg = `${SITE_URL}/icon.png`;
  const ldTag = jsonLd
    ? `\n  <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`
    : '';
  return `<!doctype html>
<html lang="kn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#0f1e36">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <link rel="icon" href="${esc(iconHref)}">
  <meta property="og:site_name" content="${esc(BRAND_NAME)}">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:image" content="${esc(ogImg)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">${ldTag}
  <link rel="stylesheet" href="${esc(cssHref)}">
  <script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>`;
}

function renderHeader(rootRel, activeKey, { headingTag = 'div' } = {}) {
  const tabs = [
    { key: 'home', label: 'Home', href: `${rootRel}index.html` },
    { key: 'bible', label: 'Holy Bible', href: `${rootRel}bible.html` },
    { key: 'prayers', label: 'Chalthi Magni (Prayer)', href: `${rootRel}prayers.html` },
    { key: 'hymns', label: 'Somiyak Dhinvasuya (Hymn)', href: `${rootRel}hymns.html` },
    { key: 'about', label: 'About', href: `${rootRel}about.html` }
  ];
  const navHtml = tabs
    .map(t => `<a href="${esc(t.href)}"${t.key === activeKey ? ' class="active" aria-current="page"' : ''}>${esc(t.label)}</a>`)
    .join('');

  const brandInner = headingTag === 'h1'
    ? `<h1>Moje Magne <span>(ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)</span></h1>`
    : `<div class="brand-title">Moje Magne <span>(ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)</span></div>`;

  return `<header><a class="brand-link" href="${esc(rootRel)}index.html"><img src="${esc(rootRel)}icon.png" alt="Navy and gold praying hands">${brandInner}</a></header>
<nav aria-label="Primary navigation">${navHtml}</nav>`;
}

function renderFooter(rootRel) {
  return `<footer><strong>Moje Magne · ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ</strong><div class="footer-links"><a href="${esc(rootRel)}terms/index.html">Terms &amp; Conditions</a><a href="${esc(rootRel)}privacy/index.html">Privacy Policy</a></div><a class="footer-apk" href="${esc(APK_URL)}">↓ Download Android App</a></footer>
<script src="${esc(rootRel)}assets/app.js"></script>
</body>
</html>`;
}

function formatVerseRef(bookName, chapter, fromV, toV) {
  const f = Number(fromV);
  const t = toV != null ? Number(toV) : f;
  return `${bookName} ${chapter}:${f}${t > f ? '-' + t : ''}`;
}

function build() {
  const D = loadSourceData();

  // Enrich books with deterministic unique URL slugs
  const books = D.books.map(b => ({
    id: b.id,
    slug: slugify(b.en),
    local: b.local,
    en: b.en,
    test: b.test,
    chapters: b.chapters
  }));
  const bookById = new Map(books.map(b => [b.id, b]));

  // Sort ALL verses strictly numerically: book_id, chapter, from_verse, to_verse (stable sort for duplicates)
  const sortedVerses = D.verses
    .map((v, idx) => ({ v, idx }))
    .sort((a, b) =>
      (a.v[0] - b.v[0]) ||
      (a.v[1] - b.v[1]) ||
      (a.v[2] - b.v[2]) ||
      ((a.v[3] ?? a.v[2]) - (b.v[3] ?? b.v[2])) ||
      (a.idx - b.idx)
    )
    .map(x => x.v);

  // Group verses by book_id -> chapter
  const chapterMap = new Map();
  for (const v of sortedVerses) {
    const key = `${v[0]}:${v[1]}`;
    if (!chapterMap.has(key)) chapterMap.set(key, []);
    chapterMap.get(key).push(v);
  }

  // Write data files
  ensureDir(path.join(ROOT, 'data'));
  fs.writeFileSync(
    path.join(ROOT, 'data', 'books.js'),
    `window.MM_BOOKS=${JSON.stringify(books)};\n`,
    'utf8'
  );

  // Build 366 evenly spaced Daily Scripture entries for fast homepage load
  const dailyCount = 366;
  const dailyVerses = [];
  for (let i = 0; i < dailyCount; i++) {
    const v = sortedVerses[Math.floor((i * sortedVerses.length) / dailyCount)];
    const b = bookById.get(v[0]);
    if (!b) continue;
    dailyVerses.push([b.slug, b.en, b.local, v[1], v[2], v[3], v[4]]);
  }
  fs.writeFileSync(
    path.join(ROOT, 'data', 'daily-verses.js'),
    `window.MM_DAILY_VERSES=${JSON.stringify(dailyVerses)};\n`,
    'utf8'
  );

  // Preserve prayers verbatim
  fs.writeFileSync(
    path.join(ROOT, 'data', 'prayers.js'),
    `window.MM_PRAYERS=${JSON.stringify(D.prayers)};\n`,
    'utf8'
  );

  // Preserve hymns verbatim in exact original app order (never sorted)
  fs.writeFileSync(
    path.join(ROOT, 'data', 'hymns.js'),
    `window.MM_HYMNS=${JSON.stringify(D.hymns)};\n`,
    'utf8'
  );

  const sitemapUrls = [];

  // 1. HOME (index.html)
  const homeHtml = `${renderHead({
    title: `${BRAND_NAME} — Konkani Holy Bible, Chalthi Magni & Somiyak Dhinvasuya`,
    description: 'Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ) brings the Konkani Holy Bible, Chalthi Magni (Prayer), and Somiyak Dhinvasuya (Hymn) together with daily Scripture, verse sharing, and search.',
    canonicalPath: 'index.html',
    rootRel: '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: BRAND_NAME,
      url: `${SITE_URL}/`,
      inLanguage: 'kn',
      description: 'Konkani Catholic devotional library with Holy Bible, Chalthi Magni (Prayer), and Somiyak Dhinvasuya (Hymn).'
    }
  })}
<body data-root="">
<div id="intro" aria-label="Moje Magne introduction"><div class="intro-inner"><img src="icon.png" alt="Praying hands logo"><strong>Moje Magne</strong><span class="intro-kn">ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ</span><span class="line"></span></div><button type="button" id="skipIntro">Skip intro</button></div>
<script>(function(){const intro=document.getElementById('intro');if(!intro)return;let navType='';try{const e=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];navType=e?e.type:(performance.navigation&&performance.navigation.type===1?'reload':'');}catch{}let sameRef=false;try{sameRef=!!document.referrer&&new URL(document.referrer).origin===window.location.origin;}catch{}let seen=false;try{seen=sessionStorage.getItem('mmIntroShown')==='1';}catch{}const isReload=navType==='reload';if(!isReload&&(seen||sameRef||navType==='back_forward')){intro.remove();return;}try{sessionStorage.setItem('mmIntroShown','1');}catch{}let closed=false;function close(){if(closed)return;closed=true;intro.classList.add('leaving');setTimeout(()=>intro.remove(),450)}document.getElementById('skipIntro').onclick=close;setTimeout(close,1900);})();</script>
${renderHeader('', 'home', { headingTag: 'h1' })}
<main id="main">
  <div class="tools" data-mm-tools data-size="false"></div>
  <section class="hero">
    <div>
      <span class="hero-eyebrow">KONKANI DEVOTIONAL LIBRARY</span>
      <h2>Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)</h2>
      <p class="hero-kn">ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ</p>
      <p>Holy Bible, Chalthi Magni (Prayer), and Somiyak Dhinvasuya (Hymn) in Konkani — with shareable, Google-searchable Bible verses.</p>
      <a class="download" href="${esc(APK_URL)}">↓ Download Android App</a>
    </div>
    <img src="cross.svg" alt="Golden cross above a peaceful landscape">
  </section>

  <section class="daily" id="dailyScripture">
    <span class="daily-label">DAILY SCRIPTURE · KONKANI</span>
    <p id="dailyQuote">${esc(dailyVerses[0][6])}</p>
    <div class="daily-footer">
      <span class="daily-ref" id="dailyRef">${esc(formatVerseRef(dailyVerses[0][1], dailyVerses[0][3], dailyVerses[0][4], dailyVerses[0][5]))} · ${esc(formatVerseRef(dailyVerses[0][2], dailyVerses[0][3], dailyVerses[0][4], dailyVerses[0][5]))}</span>
      <div class="daily-actions">
        <a class="btn-link" id="dailyRead" href="bible/${esc(dailyVerses[0][0])}/${dailyVerses[0][3]}.html?from=${dailyVerses[0][4]}&amp;to=${dailyVerses[0][5] ?? dailyVerses[0][4]}#v${dailyVerses[0][4]}">Read chapter →</a>
        <button type="button" id="dailyShare">Share verse</button>
        <button type="button" class="btn-primary" id="dailyNext">Another verse →</button>
      </div>
    </div>
  </section>

  <div class="section-heading"><h2>Explore the library</h2></div>
  <div class="cards home-grid">
    <a class="tile homecard" href="bible.html">
      <div class="homecard-media"><img src="bible.svg" alt=""></div>
      <div class="homecard-body">
        <span class="homecard-title">Holy Bible<small>ಪವಿತ್ರ್ ಪುಸ್ತಕ್</small></span>
        <span class="homecard-arrow" aria-hidden="true">→</span>
      </div>
    </a>
    <a class="tile homecard" href="prayers.html">
      <div class="homecard-media"><img src="rosary.svg" alt=""></div>
      <div class="homecard-body">
        <span class="homecard-title">Chalthi Magni (Prayer)<small>ಮಾಗ್ಣಿಂ</small></span>
        <span class="homecard-arrow" aria-hidden="true">→</span>
      </div>
    </a>
    <a class="tile homecard" href="hymns.html">
      <div class="homecard-media"><img src="hymns.svg" alt=""></div>
      <div class="homecard-body">
        <span class="homecard-title">Somiyak Dhinvasuya (Hymn)<small>ಗಿತಾಂ</small></span>
        <span class="homecard-arrow" aria-hidden="true">→</span>
      </div>
    </a>
  </div>
</main>
<script src="data/daily-verses.js"></script>
${renderFooter('')}
<script>
(function(){
  const list = window.MM_DAILY_VERSES || [];
  if (!list.length) return;
  let n = Math.floor(Date.now() / 86400000) % list.length;
  const quote = document.getElementById('dailyQuote');
  const ref = document.getElementById('dailyRef');
  const read = document.getElementById('dailyRead');
  const share = document.getElementById('dailyShare');
  const next = document.getElementById('dailyNext');
  function show() {
    const [slug, en, local, ch, fv, tv, text] = list[n];
    const t = tv != null ? tv : fv;
    const refEn = window.MM.formatRef(en, ch, fv, t);
    const refLocal = window.MM.formatRef(local, ch, fv, t);
    quote.textContent = text;
    ref.textContent = refEn + ' · ' + refLocal;
    read.href = 'bible/' + slug + '/' + ch + '.html?from=' + fv + '&to=' + t + '#v' + fv;
  }
  share.onclick = () => {
    const [slug, en, local, ch, fv, tv, text] = list[n];
    const t = tv != null ? tv : fv;
    const refEn = window.MM.formatRef(en, ch, fv, t);
    const url = window.MM.buildVerseUrl(slug, ch, fv, t);
    window.MM.shareContent(refEn, refEn + ' — ' + text, url);
  };
  next.onclick = () => { n = (n + 1) % list.length; show(); };
  show();
})();
</script>`;
  fs.writeFileSync(path.join(ROOT, 'index.html'), homeHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/`, priority: '1.0' });

  // 2. HOLY BIBLE TAB (bible.html)
  const otCards = books
    .filter(b => b.test === 'OT')
    .map(b => `<a class="tile" data-test="OT" href="bible/${esc(b.slug)}/index.html">${esc(b.local)}<small>${esc(b.en)} · ${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'}</small></a>`)
    .join('\n');
  const ntCards = books
    .filter(b => b.test === 'NT')
    .map(b => `<a class="tile" data-test="NT" href="bible/${esc(b.slug)}/index.html" hidden>${esc(b.local)}<small>${esc(b.en)} · ${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'}</small></a>`)
    .join('\n');
  const bookOptions = books
    .map(b => `<option value="${esc(b.slug)}" data-chapters="${b.chapters}">${esc(b.en)} — ${esc(b.local)}</option>`)
    .join('');

  const bibleHtml = `${renderHead({
    title: `Holy Bible (ಪವಿತ್ರ್ ಪುಸ್ತಕ್) — ${BRAND_NAME}`,
    description: 'Read and search all 73 books of the Konkani Catholic Holy Bible (Old & New Testament), sorted by Book Chapter:from_verse-to_verse with shareable verse links.',
    canonicalPath: 'bible.html',
    rootRel: '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Holy Bible (ಪವಿತ್ರ್ ಪುಸ್ತಕ್)',
      url: `${SITE_URL}/bible.html`,
      inLanguage: 'kn'
    }
  })}
<body data-root="">
${renderHeader('', 'bible')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <h1>Holy Bible (ಪವಿತ್ರ್ ಪುಸ್ತಕ್)</h1>
  <p class="page-subtitle">All 73 books sorted in canonical order — find any verse range using <strong>Book chapter: from_verse-to_verse</strong> and share direct links.</p>

  <section class="ref-panel" aria-label="Find or share a Bible verse range">
    <h2>Find &amp; share a verse range</h2>
    <div class="ref-row">
      <div class="ref-field">
        <label for="refBook">Book</label>
        <select id="refBook">${bookOptions}</select>
      </div>
      <div class="ref-field">
        <label for="refChapter">Chapter</label>
        <input id="refChapter" type="number" min="1" max="50" value="1">
      </div>
      <div class="ref-field">
        <label for="refFrom">From verse</label>
        <input id="refFrom" type="number" min="1" value="1">
      </div>
      <div class="ref-field">
        <label for="refTo">To verse</label>
        <input id="refTo" type="number" min="1" value="5" placeholder="Optional">
      </div>
      <button type="button" class="btn-primary btn-pill" id="refGo">Open</button>
      <button type="button" class="btn-pill" id="refShare">Share link</button>
    </div>
    <div class="ref-quick">
      <input id="refQuick" type="search" placeholder="Or type a reference, e.g. Genesis 1:1-5, John 3:16, Psalms 23:1-6" aria-label="Quick Bible reference">
      <button type="button" class="btn-pill" id="refQuickGo">Go</button>
    </div>
    <div class="ref-error" id="refError" role="alert" hidden></div>
  </section>

  <div class="toolbar segmented" role="tablist" aria-label="Testament">
    <button type="button" id="tabOT" class="active" role="tab" aria-selected="true">Old Testament (${books.filter(b => b.test === 'OT').length})</button>
    <button type="button" id="tabNT" role="tab" aria-selected="false">New Testament (${books.filter(b => b.test === 'NT').length})</button>
  </div>

  <div class="cards" id="bookCards">
${otCards}
${ntCards}
  </div>
</main>
<script src="data/books.js"></script>
${renderFooter('')}
<script>
(function(){
  const books = window.MM_BOOKS || [];
  const bookSel = document.getElementById('refBook');
  const chInp = document.getElementById('refChapter');
  const fromInp = document.getElementById('refFrom');
  const toInp = document.getElementById('refTo');
  const errEl = document.getElementById('refError');
  const quickInp = document.getElementById('refQuick');

  function showErr(msg) {
    errEl.hidden = !msg;
    errEl.textContent = msg || '';
  }

  function syncChapterMax() {
    const b = books.find(x => x.slug === bookSel.value);
    if (!b) return;
    chInp.max = String(b.chapters);
    if (Number(chInp.value) > b.chapters) chInp.value = String(b.chapters);
    if (Number(chInp.value) < 1) chInp.value = '1';
  }
  bookSel.onchange = syncChapterMax;
  syncChapterMax();

  function getRange() {
    const b = books.find(x => x.slug === bookSel.value);
    if (!b) return null;
    const ch = Math.max(1, Math.min(b.chapters, Number(chInp.value) || 1));
    let fv = Math.max(1, Number(fromInp.value) || 1);
    let tv = toInp.value === '' ? fv : Math.max(1, Number(toInp.value) || fv);
    if (tv < fv) { const tmp = fv; fv = tv; tv = tmp; }
    return { book: b, ch, fv, tv };
  }

  document.getElementById('refGo').onclick = () => {
    showErr('');
    const r = getRange();
    if (!r) return;
    window.location.href = 'bible/' + r.book.slug + '/' + r.ch + '.html?from=' + r.fv + '&to=' + r.tv + '#v' + r.fv;
  };
  document.getElementById('refShare').onclick = () => {
    showErr('');
    const r = getRange();
    if (!r) return;
    const refEn = window.MM.formatRef(r.book.en, r.ch, r.fv, r.tv);
    const url = window.MM.buildVerseUrl(r.book.slug, r.ch, r.fv, r.tv);
    window.MM.shareContent(refEn, refEn, url);
  };

  function normBook(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\u0c80-\u0cff]+/g, '');
  }
  function parseQuick() {
    showErr('');
    const raw = quickInp.value.trim();
    const m = raw.match(/^(.+?)\\s+(\\d+)(?:\\s*:\\s*(\\d+)(?:\\s*[-–—]\\s*(\\d+))?)?$/);
    if (!m) {
      showErr('Enter a reference like "Genesis 1:1-5" or "John 3:16".');
      return;
    }
    const q = normBook(m[1].replace(/^([12])(?=.*(?:samuel|kings))/i, (d) => d === '1' ? 'I ' : 'II '));
    const match = books.find(b => normBook(b.en) === q || normBook(b.local) === q)
      || books.find(b => normBook(b.en).startsWith(q) || normBook(b.local).includes(q));
    if (!match) {
      showErr('Book not found: "' + m[1] + '".');
      return;
    }
    const ch = Math.max(1, Math.min(match.chapters, Number(m[2])));
    if (!m[3]) {
      window.location.href = 'bible/' + match.slug + '/' + ch + '.html';
      return;
    }
    let fv = Math.max(1, Number(m[3]));
    let tv = m[4] ? Math.max(1, Number(m[4])) : fv;
    if (tv < fv) { const tmp = fv; fv = tv; tv = tmp; }
    window.location.href = 'bible/' + match.slug + '/' + ch + '.html?from=' + fv + '&to=' + tv + '#v' + fv;
  }
  document.getElementById('refQuickGo').onclick = parseQuick;
  quickInp.addEventListener('keydown', e => { if (e.key === 'Enter') parseQuick(); });

  const tabOT = document.getElementById('tabOT');
  const tabNT = document.getElementById('tabNT');
  const cards = Array.from(document.querySelectorAll('#bookCards .tile'));
  function setTest(t) {
    tabOT.classList.toggle('active', t === 'OT');
    tabOT.setAttribute('aria-selected', String(t === 'OT'));
    tabNT.classList.toggle('active', t === 'NT');
    tabNT.setAttribute('aria-selected', String(t === 'NT'));
    cards.forEach(c => { c.hidden = c.dataset.test !== t; });
  }
  tabOT.onclick = () => setTest('OT');
  tabNT.onclick = () => setTest('NT');
})();
</script>`;
  fs.writeFileSync(path.join(ROOT, 'bible.html'), bibleHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/bible.html`, priority: '0.9' });

  // 3. CHALTHI MAGNI (PRAYER) TAB (prayers.html) — all prayers static & crawlable
  let prayerIdx = 0;
  const prayerToc = [];
  const prayerBody = D.prayers
    .map(section => {
      const cardsHtml = section.prayers
        .map(p => {
          prayerIdx++;
          const id = `prayer-${prayerIdx}`;
          prayerToc.push(`<a href="#${id}">${esc(p.title)}</a>`);
          return `<article class="prayer-card" id="${id}">
  <div class="prayer-head">
    <h3>${esc(p.title)}</h3>
    <button type="button" class="verse-share prayer-share" data-target="${id}" data-title="${esc(p.title)}" aria-label="Share ${esc(p.title)}">Share</button>
  </div>
  <div class="prayer-body">${sanitizePrayerHtml(p.content)}</div>
</article>`;
        })
        .join('\n');
      return `<section>
  <h2 class="prayer-section-title">${esc(section.sectionName)}</h2>
  ${cardsHtml}
</section>`;
    })
    .join('\n');

  const prayersHtml = `${renderHead({
    title: `Chalthi Magni (Prayer · ಮಾಗ್ಣಿಂ) — ${BRAND_NAME}`,
    description: 'Browse and read Konkani Catholic prayers from Chalthi Magni — searchable on Google with direct shareable links for every prayer.',
    canonicalPath: 'prayers.html',
    rootRel: '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Chalthi Magni (Prayer)',
      url: `${SITE_URL}/prayers.html`,
      inLanguage: 'kn'
    }
  })}
<body data-root="">
${renderHeader('', 'prayers')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <h1>Chalthi Magni (Prayer · ಮಾಗ್ಣಿಂ)</h1>
  <div class="prayer-toc" aria-label="Jump to prayer">${prayerToc.join('')}</div>
  ${prayerBody}
</main>
${renderFooter('')}`;
  fs.writeFileSync(path.join(ROOT, 'prayers.html'), prayersHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/prayers.html`, priority: '0.9' });

  // 4. SOMIYAK DHINVASUYA (HYMN) TAB (hymns.html) — exact order & search logic preserved
  const hymnsHtml = `${renderHead({
    title: `Somiyak Dhinvasuya (Hymn · ಗಿತಾಂ) — ${BRAND_NAME}`,
    description: 'Browse and search Konkani Catholic hymns from Somiyak Dhinvasuya by title, type, or number (A1, A.1, A-1, A01, A.01, A-01) in original app order.',
    canonicalPath: 'hymns.html',
    rootRel: '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Somiyak Dhinvasuya (Hymn)',
      url: `${SITE_URL}/hymns.html`,
      inLanguage: 'kn'
    }
  })}
<body data-root="">
${renderHeader('', 'hymns')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <div id="hymnApp"></div>
</main>
<script src="data/hymns.js"></script>
${renderFooter('')}
<script>
const D={hymns:window.MM_HYMNS||[]};
const app=document.getElementById('hymnApp');
// Search keys are derived only; hymn records are never rewritten.
function hymnNumberKey(value){return String(value??'').toLowerCase().replace(/[\\s.\\-]/g,'').replace(/\\d+/g,n=>n.replace(/^0+(?=\\d)/,''))}
function selectHymns(hymns, query=''){
 const q=String(query).trim().toLowerCase(), n=hymnNumberKey(q);
 return hymns.filter(h=>!q || [h.name,h.referenceNo,h.type].some(v=>String(v??'').toLowerCase().includes(q)) || (n && hymnNumberKey(h.referenceNo).includes(n)));
}
const labels=[];
function el(tag,txt,cls){let x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x}
function showHymnList(initialQuery=''){
 app.replaceChildren();
 app.append(el('h1','Somiyak Dhinvasuya (Hymn · ಗಿತಾಂ)'));
 let bar=el('div',undefined,'search-bar');
 let icon=el('span','⌕','search-icon');icon.setAttribute('aria-hidden','true');
 let inp=el('input');inp.type='search';inp.value=initialQuery;inp.placeholder='Search hymn name, type, or number (e.g. A1, A.01, A-1)';inp.setAttribute('aria-label','Search hymns');
 let clear=el('button','Clear','search-clear');clear.type='button';
 bar.append(icon,inp,clear);
 let meta=el('small','','search-meta');
 let grid=el('div',undefined,'cards');
 app.append(bar,meta,grid);
 function draw(){
  grid.replaceChildren();
  let q=inp.value.toLowerCase();
  const matches=selectHymns(D.hymns, q);
  const trimmed=inp.value.trim();
  clear.style.display=inp.value?'':'none';
  meta.style.display=trimmed?'':'none';
  meta.textContent=trimmed?matches.length+' of '+D.hymns.length+' hymns matching "'+trimmed+'"':'';
  if(!matches.length){grid.append(el('div','No hymns found for "'+trimmed+'".','empty-state'));return;}
  matches.forEach(h=>{
   let b=el('button',h.name,'tile');b.type='button';
   b.append(el('small',h.referenceNo+' · '+h.type));
   b.onclick=()=>{
    window.history.replaceState(null,'','?h='+encodeURIComponent(h.referenceNo));
    showHymn(h,inp.value);
   };
   grid.append(b);
  });
 }
 clear.onclick=()=>{inp.value='';draw();inp.focus()};
 inp.oninput=draw;
 draw();
}
function showHymn(h,savedQuery=''){
 app.replaceChildren();
 app.append(el('h1',h.name));
 let back=el('button','← Back to hymns','back');back.type='button';
 back.onclick=()=>{window.history.replaceState(null,'',window.location.pathname);showHymnList(savedQuery)};
 let row=el('div',undefined,'toolbar');
 let badge=el('small',h.referenceNo+' · '+h.type,'hymn-meta');
 let share=el('button','Share hymn','btn-pill');share.type='button';
 share.onclick=()=>{
  const url=window.location.origin+window.location.pathname+'?h='+encodeURIComponent(h.referenceNo);
  window.MM.shareContent(h.name+' ('+h.referenceNo+')',h.name+' ('+h.referenceNo+' · '+h.type+')',url);
 };
 row.append(badge,share);
 app.append(back,row,el('article',h.content||'Text unavailable.','prewrap'));
 window.scrollTo({top:0,behavior:'instant'});
}
const hParam=new URLSearchParams(window.location.search).get('h');
if(hParam){
 const k=hymnNumberKey(hParam);
 const found=D.hymns.find(x=>hymnNumberKey(x.referenceNo)===k);
 if(found)showHymn(found,'');
 else showHymnList(hParam);
}else{
 showHymnList('');
}
</script>`;
  fs.writeFileSync(path.join(ROOT, 'hymns.html'), hymnsHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/hymns.html`, priority: '0.9' });

  // 5. ABOUT TAB (about.html) — exact credits, links, centered alignment preserved
  const aboutHtml = `${renderHead({
    title: `About — ${BRAND_NAME}`,
    description: 'Credits, source apps, developer portfolio, and issue tracker for Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ).',
    canonicalPath: 'about.html',
    rootRel: ''
  })}
<body data-root="">
${renderHeader('', 'about')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <h1>About Moje Magne</h1>
  <section class="about-panel">
    <p>This app and website have been built on the basis of the following apps:</p>
    <div class="about-source"><a href="https://play.google.com/store/apps/details?id=org.ethiccoders.ckb" target="_blank" rel="noopener noreferrer">Holy Bible ↗</a></div>
    <div class="about-source"><a href="https://play.google.com/store/apps/details?id=com.lobosoft.chaltimagni" target="_blank" rel="noopener noreferrer">Prayer Book ↗</a></div>
    <div class="about-source"><a href="https://apkpure.com/somiyak-dhinvasuyam-%E0%B2%B8%E0%B3%8A%E0%B2%AE%E0%B3%8D%E0%B2%AF%E0%B2%BE%E0%B2%95%E0%B3%8D/com.crasta.kanthara/amp" target="_blank" rel="noopener noreferrer">Hymns Book ↗</a></div>
    <p>All credits go to the respective developers.</p>
    <hr>
    <p>Brought to you with love by</p>
    <a href="https://ashleyvinithmonis.vercel.app" target="_blank" rel="noopener noreferrer">Ashley Vinith Monis</a>
    <p>If you have any issues, please report them here:</p>
    <a href="https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/issues" target="_blank" rel="noopener noreferrer">Report an issue ↗</a>
    <p>Thank you…</p>
    <h3>Praise the Lord</h3>
    <p>God bless you all</p>
  </section>
</main>
${renderFooter('')}`;
  fs.writeFileSync(path.join(ROOT, 'about.html'), aboutHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/about.html`, priority: '0.6' });

  // 5b. TERMS & CONDITIONS (/terms/index.html)
  const termsDir = path.join(ROOT, 'terms');
  ensureDir(termsDir);
  const termsHtml = `${renderHead({
    title: `Terms & Conditions — ${BRAND_NAME}`,
    description: 'Terms & Conditions for using the Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ) website and Android application.',
    canonicalPath: 'terms/index.html',
    rootRel: '../'
  })}
<body data-root="../">
${renderHeader('../', '')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../index.html">Home</a> › <span>Terms &amp; Conditions</span></nav>
  <a class="back" href="../index.html">← Back to Home</a>

  <article class="legal-panel">
    <div class="legal-header">
      <h1>Terms &amp; Conditions</h1>
      <p class="legal-brand">Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)</p>
      <p class="legal-effective">Effective Date: [Insert publication date]</p>
    </div>

    <section>
      <h2>1. Introduction</h2>
      <p>Welcome to Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ), a devotional platform created and maintained by Ashley Vinith Monis.</p>
      <p>By accessing or using the Moje Magne website or Android application, you agree to these Terms &amp; Conditions. If you do not agree with these terms, please discontinue using the platform.</p>
    </section>

    <section>
      <h2>2. Purpose of the Platform</h2>
      <p>Moje Magne is intended to make devotional and religious resources conveniently accessible in one place. The platform provides access to:</p>
      <ul>
        <li>Holy Bible</li>
        <li>Catholic Prayer Book</li>
        <li>Konkani Hymns Book</li>
      </ul>
      <p>The platform is intended for personal prayer, worship, reading, and devotional use.</p>
    </section>

    <section>
      <h2>3. Content and Copyright</h2>
      <p>Moje Magne has been developed using content and resources based on the following applications:</p>
      <ul>
        <li>Holy Bible: <a href="https://play.google.com/store/apps/details?id=org.ethiccoders.ckb" target="_blank" rel="noopener noreferrer">Holy Bible – Google Play</a></li>
        <li>Prayer Book: <a href="https://play.google.com/store/apps/details?id=com.lobosoft.chaltimagni" target="_blank" rel="noopener noreferrer">Chalti Magni – Google Play</a></li>
        <li>Hymns Book: <a href="https://apkpure.com/somiyak-dhinvasuyam-%E0%B2%B8%E0%B3%8A%E0%B2%AE%E0%B3%8D%E0%B2%AF%E0%B2%BE%E0%B2%95%E0%B3%8D/com.crasta.kanthara/amp" target="_blank" rel="noopener noreferrer">Somiyak Dhinvasuyam – APKPure</a></li>
      </ul>
      <p>All rights, ownership, and credits relating to the original content remain with their respective developers, authors, publishers, and copyright holders.</p>
      <p>Moje Magne does not claim ownership of third-party content unless explicitly stated. If you are a rights holder and have a concern regarding content displayed on this platform, please contact the developer.</p>
    </section>

    <section>
      <h2>4. Acceptable Use</h2>
      <p>Users agree to use Moje Magne responsibly and only for lawful purposes.</p>
      <p>You must not:</p>
      <ul>
        <li>Attempt to disrupt or damage the website or application.</li>
        <li>Attempt unauthorized access to the platform or its resources.</li>
        <li>Reproduce or redistribute copyrighted material in violation of the rights of its owners.</li>
        <li>Use the platform for unlawful or harmful activities.</li>
      </ul>
    </section>

    <section>
      <h2>5. Third-Party Links and Services</h2>
      <p>Moje Magne may contain links to external websites, applications, and services. These third-party platforms operate independently and have their own terms and privacy policies.</p>
      <p>We are not responsible for the content, availability, security, or practices of external websites.</p>
    </section>

    <section>
      <h2>6. Accuracy and Availability</h2>
      <p>We make reasonable efforts to provide useful and accessible devotional content. However, we do not guarantee that all content will always be complete, accurate, error-free, or available without interruption.</p>
      <p>Features and content may be updated, modified, or discontinued when necessary.</p>
    </section>

    <section>
      <h2>7. Limitation of Liability</h2>
      <p>Moje Magne is provided for general devotional and informational use. To the extent permitted by applicable law, the developer shall not be liable for losses or damages arising from the use of, or inability to use, the platform or from reliance on its content.</p>
      <p>Nothing in these terms excludes liability where such exclusion is not permitted by applicable law.</p>
    </section>

    <section>
      <h2>8. Changes to These Terms</h2>
      <p>These Terms &amp; Conditions may be updated from time to time. Updated terms will be published on this page, together with a revised effective date.</p>
      <p>Continued use of Moje Magne after changes are published constitutes acceptance of the updated terms, to the extent permitted by law.</p>
    </section>

    <section>
      <h2>9. Contact</h2>
      <p>For questions, suggestions, or concerns regarding Moje Magne:</p>
      <div class="legal-contact">
        <p><strong>Developer:</strong> Ashley Vinith Monis</p>
        <p><strong>Website:</strong> <a href="https://ashleyvinithmonis.vercel.app" target="_blank" rel="noopener noreferrer">https://ashleyvinithmonis.vercel.app</a></p>
        <p><strong>Issues and Feedback:</strong> <a href="https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/issues" target="_blank" rel="noopener noreferrer">https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/issues</a></p>
        <p><strong>Instagram:</strong> <a href="https://www.instagram.com/ashleyvinithmonis" target="_blank" rel="noopener noreferrer">https://www.instagram.com/ashleyvinithmonis</a></p>
      </div>
    </section>

    <section>
      <h2>10. Acceptance</h2>
      <p>By using Moje Magne, you acknowledge that you have read and understood these Terms &amp; Conditions.</p>
    </section>

    <div class="legal-closing">
      <p>Thank you for using Moje Magne.</p>
      <p><strong>Praise the Lord. God bless you!</strong></p>
    </div>
  </article>
</main>
${renderFooter('../')}`;
  fs.writeFileSync(path.join(termsDir, 'index.html'), termsHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/terms/`, priority: '0.4' });

  // 5c. PRIVACY POLICY (/privacy/index.html)
  const privacyDir = path.join(ROOT, 'privacy');
  ensureDir(privacyDir);
  const privacyHtml = `${renderHead({
    title: `Privacy Policy — ${BRAND_NAME}`,
    description: 'Privacy Policy explaining how Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ) handles information on its website and Android application.',
    canonicalPath: 'privacy/index.html',
    rootRel: '../'
  })}
<body data-root="../">
${renderHeader('../', '')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../index.html">Home</a> › <span>Privacy Policy</span></nav>
  <a class="back" href="../index.html">← Back to Home</a>

  <article class="legal-panel">
    <div class="legal-header">
      <h1>Privacy Policy</h1>
      <p class="legal-brand">Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)</p>
      <p class="legal-effective">Effective Date: [Insert publication date]</p>
    </div>

    <section>
      <h2>1. Introduction</h2>
      <p>Your privacy is important to us.</p>
      <p>This Privacy Policy explains how Moje Magne, a devotional website and Android application developed by Ashley Vinith Monis, handles information when you use the platform.</p>
      <p>Moje Magne provides access to devotional resources, including the Holy Bible, Prayer Book, and Hymns Book.</p>
    </section>

    <section>
      <h2>2. Accounts and Personal Information</h2>
      <p>Moje Magne does not provide user account registration or login facilities.</p>
      <p>You are not required to create an account or provide personal information to access the platform's main devotional features.</p>
      <p>We do not intentionally collect personal information through account registration because account registration is not available.</p>
      <p>If you contact the developer voluntarily, the information you provide may be used to respond to your enquiry.</p>
    </section>

    <section>
      <h2>3. Analytics, Firebase and Advertisements</h2>
      <p>Moje Magne does not use:</p>
      <ul>
        <li>Google Analytics or other analytics services.</li>
        <li>Firebase services.</li>
        <li>Advertising networks or in-app advertisements.</li>
      </ul>
      <p>We do not intentionally track users' activity through analytics or advertising services.</p>
    </section>

    <section>
      <h2>4. Android Application Permissions</h2>
      <p>The Android application may require certain device permissions to support its functionality.</p>
      <p>The exact permissions used by the application must be considered alongside the permissions displayed by Android during installation or use.</p>
      <p>Moje Magne does not intentionally request access to personal information unrelated to the application's functionality.</p>
      <p class="legal-note"><strong>Note:</strong> The developer will publish an accurate list of Android permissions after verifying the application's final Android configuration.</p>
    </section>

    <section>
      <h2>5. Information Stored on Your Device</h2>
      <p>Certain application or website preferences, such as reading settings, theme preferences, or text-size choices, may be stored locally on your device if those features use local storage.</p>
      <p>Such locally stored preferences are not the same as an online user account.</p>
      <p>You may be able to clear this information through your browser or device settings. Clearing application data may reset locally stored preferences.</p>
    </section>

    <section>
      <h2>6. Hosting and Technical Information</h2>
      <p>When you access the website, the website hosting provider or related infrastructure may automatically process certain technical information, such as IP addresses, browser information, and server request logs, for purposes such as delivering the website, maintaining security, and troubleshooting.</p>
      <p>This information may be processed under the hosting provider's own policies.</p>
      <p>Moje Magne does not use a separate analytics service to monitor visitors.</p>
    </section>

    <section>
      <h2>7. Third-Party Websites and Applications</h2>
      <p>Moje Magne may provide links to external websites and applications, including:</p>
      <ul>
        <li>Google Play Store</li>
        <li>APKPure</li>
        <li>GitHub</li>
        <li>Developer's personal website</li>
      </ul>
      <p>When you visit an external platform, its own privacy policy and terms apply.</p>
      <p>We do not control how third-party platforms collect, use, or process information.</p>
    </section>

    <section>
      <h2>8. Data Sharing and Selling</h2>
      <p>Moje Magne does not sell personal information.</p>
      <p>We do not intentionally share users' personal information for advertising or analytics purposes.</p>
      <p>Information may be processed by service providers when technically necessary to operate the website or deliver external services, subject to their applicable policies.</p>
    </section>

    <section>
      <h2>9. Data Security</h2>
      <p>Reasonable care is taken to maintain the security and integrity of the platform.</p>
      <p>However, no website, application, or electronic transmission can be guaranteed to be completely secure.</p>
    </section>

    <section>
      <h2>10. Children's Privacy</h2>
      <p>Moje Magne is a general devotional platform and is not designed to collect personal information from children.</p>
      <p>Since the platform does not provide user accounts, children are not required to register or submit personal information to access its main features.</p>
      <p>Parents and guardians are encouraged to guide children's use of online services.</p>
    </section>

    <section>
      <h2>11. Your Privacy Choices</h2>
      <p>You may choose not to provide personal information when contacting the developer.</p>
      <p>You may also clear locally stored website preferences through your browser settings or clear application data through your Android device settings.</p>
      <p>For privacy-related questions or requests concerning information you have voluntarily provided, you may contact the developer.</p>
    </section>

    <section>
      <h2>12. Changes to This Privacy Policy</h2>
      <p>This Privacy Policy may be updated when the platform's features, services, or privacy practices change.</p>
      <p>Any updates will be published on this page with a revised effective date.</p>
    </section>

    <section>
      <h2>13. Contact</h2>
      <p>For questions or concerns regarding this Privacy Policy:</p>
      <div class="legal-contact">
        <p><strong>Developer:</strong> Ashley Vinith Monis</p>
        <p><strong>Website:</strong> <a href="https://ashleyvinithmonis.vercel.app" target="_blank" rel="noopener noreferrer">https://ashleyvinithmonis.vercel.app</a></p>
        <p><strong>Instagram:</strong> <a href="https://www.instagram.com/ashleyvinithmonis" target="_blank" rel="noopener noreferrer">https://www.instagram.com/ashleyvinithmonis</a></p>
        <p><strong>Issues and Feedback:</strong> <a href="https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/issues" target="_blank" rel="noopener noreferrer">https://github.com/ashleyvinithmonis/Somyak_Dhinvasuya/issues</a></p>
      </div>
    </section>

    <section>
      <h2>14. Closing Statement</h2>
      <p>Thank you for using Moje Magne.</p>
      <p>May this platform help you grow in faith, prayer, and devotion.</p>
      <p class="legal-closing"><strong>Praise the Lord. God bless you!</strong></p>
    </section>
  </article>
</main>
${renderFooter('../')}`;
  fs.writeFileSync(path.join(privacyDir, 'index.html'), privacyHtml, 'utf8');
  sitemapUrls.push({ loc: `${SITE_URL}/privacy/`, priority: '0.4' });

  // 6. BIBLE BOOK & CHAPTER STATIC PAGES (73 books + 1,334 chapters)
  const bibleDir = path.join(ROOT, 'bible');
  ensureDir(bibleDir);
  let chapterFilesWritten = 0;

  for (const b of books) {
    const bookDir = path.join(bibleDir, b.slug);
    ensureDir(bookDir);

    // Book index page
    const chapterLinks = [];
    for (let ch = 1; ch <= b.chapters; ch++) {
      chapterLinks.push(`<a class="tile chapter-tile" href="${ch}.html" aria-label="Chapter ${ch}">${ch}</a>`);
    }
    const bookPageHtml = `${renderHead({
      title: `${b.en} (${b.local}) — Holy Bible | ${BRAND_NAME}`,
      description: `Read all ${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'} of ${b.en} (${b.local}) in Konkani, sorted by chapter and verse with shareable verse links.`,
      canonicalPath: `bible/${b.slug}/index.html`,
      rootRel: '../../',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: `${b.en} (${b.local})`,
        inLanguage: 'kn',
        url: `${SITE_URL}/bible/${b.slug}/`
      }
    })}
<body data-root="../../">
${renderHeader('../../', 'bible')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../../bible.html">Holy Bible</a> › <span>${esc(b.en)}</span></nav>
  <h1>${esc(b.local)} · ${esc(b.en)}</h1>
  <p class="page-subtitle">${b.test === 'OT' ? 'Old Testament' : 'New Testament'} · ${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'}</p>

  <section class="ref-panel" aria-label="Jump to verse range in ${esc(b.en)}">
    <h2>Jump to ${esc(b.en)} chapter: from_verse-to_verse</h2>
    <div class="ref-row book-range">
      <div class="ref-field"><label for="bkCh">Chapter</label><input id="bkCh" type="number" min="1" max="${b.chapters}" value="1"></div>
      <div class="ref-field"><label for="bkFrom">From verse</label><input id="bkFrom" type="number" min="1" value="1"></div>
      <div class="ref-field"><label for="bkTo">To verse</label><input id="bkTo" type="number" min="1" value="5" placeholder="Optional"></div>
      <button type="button" class="btn-primary btn-pill" id="bkGo">Open</button>
      <button type="button" class="btn-pill" id="bkShare">Share link</button>
    </div>
  </section>

  <div class="cards chapter-grid">
    ${chapterLinks.join('\n    ')}
  </div>
</main>
${renderFooter('../../')}
<script>
(function(){
  const maxCh=${b.chapters}, slug=${JSON.stringify(b.slug)}, en=${JSON.stringify(b.en)};
  const chEl=document.getElementById('bkCh'), fEl=document.getElementById('bkFrom'), tEl=document.getElementById('bkTo');
  function getR(){
    const ch=Math.max(1,Math.min(maxCh,Number(chEl.value)||1));
    let fv=Math.max(1,Number(fEl.value)||1);
    let tv=tEl.value===''?fv:Math.max(1,Number(tEl.value)||fv);
    if(tv<fv){const tmp=fv;fv=tv;tv=tmp;}
    return {ch,fv,tv};
  }
  document.getElementById('bkGo').onclick=()=>{const r=getR();window.location.href=r.ch+'.html?from='+r.fv+'&to='+r.tv+'#v'+r.fv;};
  document.getElementById('bkShare').onclick=()=>{
    const r=getR();
    const ref=window.MM.formatRef(en,r.ch,r.fv,r.tv);
    window.MM.shareContent(ref,ref,window.MM.buildVerseUrl(slug,r.ch,r.fv,r.tv));
  };
})();
</script>`;
    fs.writeFileSync(path.join(bookDir, 'index.html'), bookPageHtml, 'utf8');
    sitemapUrls.push({ loc: `${SITE_URL}/bible/${b.slug}/`, priority: '0.8' });

    // Chapter HTML pages
    for (let ch = 1; ch <= b.chapters; ch++) {
      const verses = chapterMap.get(`${b.id}:${ch}`) || [];
      let maxVerse = 1;
      const seenIds = new Map();
      const verseBlocks = verses
        .map(v => {
          const fromV = v[2];
          const toV = v[3] != null ? v[3] : v[2];
          if (toV > maxVerse) maxVerse = toV;
          const label = v[3] != null && v[3] > v[2] ? `${v[2]}-${v[3]}` : `${v[2]}`;
          const baseId = `v${label}`;
          const count = (seenIds.get(baseId) || 0) + 1;
          seenIds.set(baseId, count);
          const id = count === 1 ? baseId : `${baseId}-${count}`;
          const head = v[5] ? `<h3>${esc(v[5])}</h3>\n` : '';
          return `${head}<div class="verse-row" id="${id}" data-from="${fromV}" data-to="${toV}" data-text="${esc(v[4])}"><p class="verse-text"><a class="verse-num" href="?from=${fromV}&amp;to=${toV}#${id}" aria-label="${esc(b.en)} ${ch}:${label}">${label}.</a>${esc(v[4])}</p><button type="button" class="verse-share" aria-label="Share ${esc(b.en)} ${ch}:${label}">Share</button></div>`;
        })
        .join('\n');

      const previewText = trunc(
        verses.slice(0, 3).map(v => `${v[2]}. ${v[4]}`).join(' '),
        155
      );
      const prevLink = ch > 1 ? `<a href="${ch - 1}.html">← Chapter ${ch - 1}</a>` : `<span></span>`;
      const nextLink = ch < b.chapters ? `<a href="${ch + 1}.html">Chapter ${ch + 1} →</a>` : `<span></span>`;

      const chHtml = `${renderHead({
        title: `${b.en} ${ch} (${b.local} ${ch}) — Holy Bible | ${BRAND_NAME}`,
        description: `${b.en} Chapter ${ch} (${b.local} ${ch}) in Konkani: ${previewText}`,
        canonicalPath: `bible/${b.slug}/${ch}.html`,
        rootRel: '../../',
        ogType: 'article',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Chapter',
          name: `${b.en} ${ch} (${b.local} ${ch})`,
          position: ch,
          inLanguage: 'kn',
          isPartOf: {
            '@type': 'Book',
            name: `${b.en} (${b.local})`,
            url: `${SITE_URL}/bible/${b.slug}/`
          },
          url: `${SITE_URL}/bible/${b.slug}/${ch}.html`
        }
      })}
<body data-root="../../">
${renderHeader('../../', 'bible')}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../../bible.html">Holy Bible</a> › <a href="index.html">${esc(b.en)}</a> › <span>Chapter ${ch}</span></nav>
  <h1>${esc(b.local)} · ${esc(b.en)} ${ch}</h1>

  <section class="ref-panel" aria-label="Select and share verse range">
    <div class="ref-row chapter-range">
      <div class="ref-field"><label for="rangeFrom">From verse</label><input id="rangeFrom" type="number" min="1" max="${maxVerse}" value="1"></div>
      <div class="ref-field"><label for="rangeTo">To verse</label><input id="rangeTo" type="number" min="1" max="${maxVerse}" value="${Math.min(5, maxVerse)}"></div>
      <button type="button" class="btn-primary btn-pill" id="rangeApply">Show range</button>
      <button type="button" class="btn-pill" id="rangeShare">Share range link</button>
      <button type="button" class="btn-pill" id="rangeReset">Clear</button>
    </div>
  </section>

  <div class="range-banner" id="rangeBanner" hidden></div>

  <article id="chapterVerses" data-book-en="${esc(b.en)}" data-book-local="${esc(b.local)}" data-slug="${esc(b.slug)}" data-chapter="${ch}" data-max-verse="${maxVerse}">
${verseBlocks}
  </article>

  <div class="toolbar chapter-nav">${prevLink}${nextLink}</div>
</main>
${renderFooter('../../')}`;

      fs.writeFileSync(path.join(bookDir, `${ch}.html`), chHtml, 'utf8');
      sitemapUrls.push({ loc: `${SITE_URL}/bible/${b.slug}/${ch}.html`, priority: '0.7' });
      chapterFilesWritten++;
    }
  }

  // 7. sitemap.xml + robots.txt
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${TODAY}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  fs.writeFileSync(path.join(ROOT, 'robots.txt'), robotsTxt, 'utf8');

  console.log(`Build complete:
  Books: ${books.length}
  Chapter pages: ${chapterFilesWritten}
  Sorted verses written: ${sortedVerses.length}
  Prayers written: ${prayerIdx}
  Hymns preserved: ${D.hymns.length}
  Sitemap URLs: ${sitemapUrls.length}`);
}

build();
