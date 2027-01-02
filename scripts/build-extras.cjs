'use strict';
// Builds hymn pages, the Bible search index, bookmarks page, sitemap entries and offline file list.
// Run after editing content: node scripts/build-extras.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://mojemagne.vercel.app';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s, 'utf8');
const load = f => { const c = { window: {} }; vm.runInNewContext(read(f), c); return c.window; };
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = v => v.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);

// Page shell is taken from hymns.html so header, navigation and footer stay identical.
const shell = read('hymns.html');
const cut = (a, b) => shell.slice(shell.indexOf(a), shell.indexOf(b) + b.length);
const header = cut('<header>', '</nav>');
const footer = cut('<footer>', '</footer>');
const rel = (html, root) => html.replace(/(href|src)="(?!https?:|#|\/)/g, `$1="${root}`);

function page({ file, root, title, desc, body, scripts = '', noindex = false }) {
  const top = !['bookmarks.html', 'feasts.html', 'cards.html', 'today.html'].includes(file) ? header : header
    .replace(' class="active" aria-current="page"', '')
    .replace(`href="${file}"`, `href="${file}" class="active" aria-current="page"`);
  const url = `${SITE}/${file}`;
  write(file, `<!doctype html>
<html lang="kn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#0f1e36">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">${noindex ? '\n  <meta name="robots" content="noindex">' : `
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/og/hymns.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">`}
  <link rel="icon" href="${root}icon.png">
  <link rel="stylesheet" href="${root}assets/style.css">
  <script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body data-root="${root}">
${rel(top, root)}
<main id="main" class="reading">
  <div class="tools" data-mm-tools></div>
${body}
</main>
${rel(footer, root)}
<script src="${root}assets/app.js"></script>
${scripts}</body>
</html>
`);
}

// 1. One page per hymn, in the original app order
const hymns = load('data/hymns.js').MM_HYMNS;
const slugs = hymns.map(h => h.referenceNo.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
if (new Set(slugs).size !== slugs.length) throw new Error('Two hymns share a number, so their links would clash');
fs.mkdirSync(path.join(ROOT, 'hymns'), { recursive: true });
hymns.forEach((h, i) => {
  const nav = (j, label) => j >= 0 && j < hymns.length ? `<a href="${slugs[j]}.html">${label}</a>` : '<span></span>';
  page({
    file: `hymns/${slugs[i]}.html`,
    root: '../',
    title: `${h.name} (${h.referenceNo}) — Somiyak Dhinvasuya | Moje Magne (ಮೊಜೆ ಮಾಗ್ಣೆಂ)`,
    desc: `${h.referenceNo} · ${h.type} · ${h.name} — Konkani Catholic hymn.`,
    body: `  <a class="back" href="../hymns.html?cat=${slugs[i].split('-')[0].toUpperCase()}">← Back to hymns</a>
  <h1>${esc(h.name)}</h1>
  <div class="toolbar"><small class="hymn-meta">${esc(h.referenceNo)} · ${esc(h.type)}</small><button type="button" class="btn-pill" id="hymnShare">Share hymn</button><button type="button" class="btn-pill" id="hymnMark">☆ Bookmark</button></div>
  <article class="prewrap" data-hymn-ref="${esc(h.referenceNo)}" data-hymn-name="${esc(h.name)}" data-hymn-type="${esc(h.type)}" data-hymn-path="hymns/${slugs[i]}.html">${esc(h.content || 'Text unavailable.')}</article>
  <div class="toolbar chapter-nav">${nav(i - 1, '← Previous hymn')}${nav(i + 1, 'Next hymn →')}</div>`
  });
});

// 2. Bible search index, read from the published chapter pages
const books = load('data/books.js').MM_BOOKS;
const verses = [];
for (const b of books) {
  for (let c = 1; c <= b.chapters; c++) {
    const html = read(`bible/${b.slug}/${c}.html`);
    for (const m of html.matchAll(/class="verse-row"[^>]*data-from="(\d+)" data-to="(\d+)" data-text="([^"]*)"/g)) {
      verses.push([b.slug, c, Number(m[1]), Number(m[2]), unesc(m[3])]);
    }
  }
}
write('data/verses.js', `window.MM_VERSES=${JSON.stringify(verses)};\n`);

// Daily verses: hand-picked in scripts/daily-verses.txt, shuffled the same way on every build
const daily = read('scripts/daily-verses.txt').split('\n').map(s => s.trim()).filter(Boolean).map(line => {
  const [, slug, ch, from, to] = line.match(/^(\S+) (\d+):(\d+)(?:-(\d+))?$/);
  const first = Number(from), last = Number(to || from);
  const rows = verses.filter(v => v[0] === slug && v[1] === Number(ch) && v[2] >= first && v[3] <= last);
  if (!rows.length || rows[0][2] !== first || rows[rows.length - 1][3] !== last) throw new Error(`Daily verse not found: ${line}`);
  const b = books.find(x => x.slug === slug);
  return [slug, b.en, b.local, Number(ch), first, last === first ? null : last, rows.map(v => v[4]).join(' ')];
});
let seed = 2027;
for (let i = daily.length - 1; i > 0; i--) {
  seed = (seed * 48271) % 2147483647;
  const j = seed % (i + 1);
  [daily[i], daily[j]] = [daily[j], daily[i]];
}
write('data/daily-verses.js', `window.MM_DAILY_VERSES=${JSON.stringify(daily)};\n`);

// Verse cards: comfort and courage verses from both lists
const pick = new Map(daily.map(d => [`${d[0]} ${d[3]}:${d[4]}`, d]));
for (const line of read('scripts/card-verses.txt').split('\n').map(s => s.trim()).filter(Boolean)) {
  const [, slug, ch, from, to] = line.match(/^(\S+) (\d+):(\d+)(?:-(\d+))?$/);
  const first = Number(from), last = Number(to || from);
  const rows = verses.filter(v => v[0] === slug && v[1] === Number(ch) && v[2] >= first && v[3] <= last);
  if (pick.has(`${slug} ${ch}:${first}`)) continue;
  if (!rows.length || rows[0][2] !== first || rows[rows.length - 1][3] !== last) { console.warn(`Card verse skipped: ${line}`); continue; }
  const b = books.find(x => x.slug === slug);
  pick.set(`${slug} ${ch}:${first}`, [slug, b.en, b.local, Number(ch), first, last === first ? null : last, rows.map(v => v[4]).join(' ')]);
}
write('data/card-verses.js', `window.MM_CARD_VERSES=${JSON.stringify([...pick.values()])};\n`);

page({
  file: 'cards.html', root: '',
  title: 'Pick a Verse — Moje Magne (ಮೊಜೆ ಮಾಗ್ಣೆಂ)',
  desc: 'Pray, shuffle the cards and receive a Bible verse in Konkani.',
  body: `  <h1>Pick a Verse</h1>
  <div id="cardTable" class="card-table"></div>`,
  scripts: '<script src="data/card-verses.js"></script>\n<script src="data/books.js"></script>\n<script src="assets/cards.js"></script>\n'
});

page({
  file: 'today.html', root: '',
  title: "Today's Feast — Moje Magne (ಮೊಜೆ ಮಾಗ್ಣೆಂ)",
  desc: 'What the Catholic Church celebrates today.',
  body: `  <h1>Today’s Feast</h1>
  <div id="todayFeast"></div>`,
  scripts: '<script src="data/saint-pictures.js"></script>\n<script src="assets/feasts.js"></script>\n<script src="assets/today.js"></script>\n'
});

// 3. Bookmarks page
page({
  file: 'bookmarks.html', root: '', noindex: true,
  title: 'Bookmarks — Moje Magne (ಮೊಜೆ ಮಾಗ್ಣೆಂ)',
  desc: 'Your saved verses, prayers and hymns.',
  body: `  <h1>Bookmarks</h1>
  <p class="page-subtitle">Saved on this device and browser only.</p>
  <div id="markList"></div>`,
  scripts: '<script src="data/books.js"></script>\n<script src="assets/bookmarks.js"></script>\n'
});

// Pictures in assets/saints/ are named by date, for example 12-25.jpg
const fsx = require('fs'), px = require('path');
const picDir = px.join(__dirname, '..', 'assets', 'saints');
const pictures = {};
for (const f of fsx.readdirSync(picDir)) {
  const m = f.match(/^(\d\d-\d\d)\.(jpe?g|png|webp)$/i);
  if (m) pictures[m[1]] = f;
}
fsx.writeFileSync(px.join(__dirname, '..', 'data', 'saint-pictures.js'), `window.MM_SAINT_PICTURES=${JSON.stringify(pictures)};\n`);

page({
  file: 'feasts.html', root: '',
  title: 'Catholic Feasts — Moje Magne (ಮೊಜೆ ಮಾಗ್ಣೆಂ)',
  desc: 'Catholic feasts and holy days in India for the next twelve months.',
  body: `  <h1>Catholic Feasts</h1>
  <p>The next twelve months, following the calendar for India. Please confirm Mass and parish feast times with your parish.</p>
  <div id="feastList"></div>`,
  scripts: '<script src="data/saint-pictures.js"></script>\n<script src="assets/feasts.js"></script>\n'
});

// 4. Sitemap
let map = read('sitemap.xml').replace(/^.*\/hymns\/.*\n/gm, '');
const stamp = (map.match(/<lastmod>([^<]+)/) || [])[1];
map = map.replace('</urlset>', slugs.map(s => `  <url><loc>${SITE}/hymns/${s}.html</loc><lastmod>${stamp}</lastmod><priority>0.6</priority></url>\n`).join('') + '</urlset>');
write('sitemap.xml', map);

// 5. Files for "Save for offline"
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (e.name !== 'scripts' && !e.name.startsWith('.')) walk(p); }
    else if (/\.(html|css|js|svg|png|webmanifest)$/.test(e.name) && e.name !== 'sw.js' && !e.name.startsWith('google')) {
      files.push(p.replace(/(^|\/)index\.html$/, '$1') || './');
    }
  }
})('');
write('offline-files.json', JSON.stringify(files));
const bytes = files.reduce((n, f) => n + fs.statSync(path.join(ROOT, f === './' ? 'index.html' : f.endsWith('/') ? f + 'index.html' : f)).size, 0);
console.log(`${hymns.length} hymn pages, ${verses.length} verses indexed, ${files.length} offline files, ${(bytes / 1e6).toFixed(1)} MB`);
