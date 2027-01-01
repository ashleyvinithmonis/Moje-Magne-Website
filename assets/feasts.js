// Catholic feasts (India). Movable dates are worked out from Easter, so this works for any year.
// Only the important celebrations: solemnities, feasts and holy days.
(function () {
  // S = solemnity, F = feast, D = holy day or season
  const FIXED = [
    [1, 1, 'Mary, Mother of God', 'S'],
    [1, 25, 'Conversion of Saint Paul', 'F'], [2, 2, 'Presentation of the Lord', 'F'], [2, 22, 'Chair of Saint Peter', 'F'],
    [4, 25, 'Saint Mark', 'F'],
    [5, 3, 'Saints Philip and James', 'F'],
    [5, 14, 'Saint Matthias', 'F'], [5, 31, 'Visitation of the Blessed Virgin Mary', 'F'], [6, 24, 'Birth of Saint John the Baptist', 'S'],
    [6, 29, 'Saints Peter and Paul', 'S'], [7, 3, 'Saint Thomas, Apostle of India', 'S'], [7, 22, 'Saint Mary Magdalene', 'F'],
    [7, 25, 'Saint James', 'F'], [8, 6, 'Transfiguration of the Lord', 'F'],
    [8, 10, 'Saint Lawrence', 'F'], [8, 15, 'Assumption of the Blessed Virgin Mary', 'S'],
    [8, 24, 'Saint Bartholomew', 'F'],
    [9, 8, 'Nativity of the Blessed Virgin Mary', 'F'], [9, 14, 'Exaltation of the Holy Cross', 'F'],
    [9, 21, 'Saint Matthew', 'F'], [9, 29, 'Saints Michael, Gabriel and Raphael', 'F'],
    [10, 1, 'Saint Thérèse of the Child Jesus', 'F'],
    [10, 18, 'Saint Luke', 'F'], [10, 28, 'Saints Simon and Jude', 'F'],
    [11, 1, 'All Saints', 'S'], [11, 2, 'All Souls', 'D'],
    [11, 9, 'Dedication of the Lateran Basilica', 'F'], [11, 30, 'Saint Andrew', 'F'],
    [12, 3, 'Saint Francis Xavier', 'S'], [12, 25, 'Christmas, the Nativity of the Lord', 'S'],
    [12, 26, 'Saint Stephen', 'F'], [12, 27, 'Saint John the Apostle', 'F'], [12, 28, 'Holy Innocents', 'F']
  ];
  const date = (y, m, d) => new Date(y, m - 1, d);
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const sundayFrom = d => add(d, (7 - d.getDay()) % 7);

  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return date(y, Math.floor(n / 31), (n % 31) + 1);
  }

  function year(y) {
    const out = [];
    const put = (d, name, kind) => out.push({ date: d, name, kind });
    FIXED.forEach(([m, d, name, kind]) => put(date(y, m, d), name, kind));
    const e = easter(y), palm = add(e, -7);
    const epiphany = sundayFrom(date(y, 1, 2));
    put(epiphany, 'Epiphany of the Lord', 'S');
    put(add(epiphany, epiphany.getDate() >= 7 ? 1 : 7), 'Baptism of the Lord', 'F');
    [[-46, 'Ash Wednesday (Lent begins)', 'D'], [-7, 'Palm Sunday', 'D'], [-3, 'Maundy Thursday', 'D'],
      [-2, 'Good Friday', 'D'], [-1, 'Holy Saturday', 'D'], [0, 'Easter Sunday', 'S'],
      [7, 'Divine Mercy Sunday', 'D'], [42, 'Ascension of the Lord', 'S'], [49, 'Pentecost Sunday', 'S'],
      [56, 'Most Holy Trinity', 'S'], [63, 'Corpus Christi', 'S'], [68, 'Sacred Heart of Jesus', 'S']
    ].forEach(([n, name, kind]) => put(add(e, n), name, kind));

    // Solemnities that move when they meet Holy Week, Easter week or a Sunday of Lent or Advent
    let joseph = date(y, 3, 19);
    if (joseph >= palm) joseph = add(palm, -1); else if (joseph.getDay() === 0) joseph = add(joseph, 1);
    put(joseph, 'Saint Joseph', 'S');
    let annunciation = date(y, 3, 25);
    if (annunciation >= palm && annunciation <= add(e, 7)) annunciation = add(e, 8);
    else if (annunciation.getDay() === 0) annunciation = add(annunciation, 1);
    put(annunciation, 'Annunciation of the Lord', 'S');
    put(date(y, 12, date(y, 12, 8).getDay() === 0 ? 9 : 8), 'Immaculate Conception', 'S');

    put(sundayFrom(date(y, 11, 20)), 'Christ the King', 'S');
    put(sundayFrom(date(y, 11, 27)), 'First Sunday of Advent', 'D');
    const family = sundayFrom(date(y, 12, 26));
    put(family.getFullYear() === y ? family : date(y, 12, 30), 'Holy Family', 'F');
    return out.sort((a, b) => a.date - b.date);
  }

  // Everything from today for the next twelve months
  function upcoming(now) {
    const start = date(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const end = date(now.getFullYear() + 1, now.getMonth() + 1, now.getDate());
    return year(start.getFullYear()).concat(year(start.getFullYear() + 1))
      .filter(f => f.date >= start && f.date < end)
      .map(f => Object.assign(f, { days: Math.round((f.date - start) / 86400000) }));
  }

  if (typeof module !== 'undefined') { module.exports = { year, upcoming, easter }; return; }
  if (typeof document === 'undefined') { self.MMFeasts = { upcoming }; return; } // service worker

  const KINDS = { S: 'Solemnity', F: 'Feast', D: 'Holy day' };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const day = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const when = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;

  // Simple symbols, shown until a picture is added to assets/saints/
  const ICONS = {
    cross: 'M20 6h8v11h10v8H28v17h-8V25H10v-8h10z',
    star: 'M24 5l5 13h14L32 27l4 15-12-9-12 9 4-15L5 18h14z',
    palm: 'M25 43h-3l1-20C16 22 11 17 9 10c7 0 12 3 14 8 0-6 2-10 5-13 3 4 3 9 0 13 3-4 7-6 12-6-2 7-7 11-14 11z',
    book: 'M6 11c7-3 13-2 17 2v27c-4-3-10-4-17-2zm36 0c-7-3-13-2-17 2v27c4-3 10-4 17-2z',
    crown: 'M8 36l-3-22 11 9 8-14 8 14 11-9-3 22zm0 3h32v5H8z',
    halo: 'M24 5c9 0 15 3 15 6s-6 6-15 6-15-3-15-6 6-6 15-6zm0 3c-6 0-10 1.500-10 3s4 3 10 3 10-1.500 10-3-4-3-10-3zm0 12a7 7 0 110 14 7 7 0 010-14zM10 45c1-7 7-10 14-10s13 3 14 10z'
  };
  const iconFor = n => /Mary, Mother|Our Lady|Blessed Virgin|Immaculate|Annunciation|Assumption|Visitation|Queenship/.test(n) ? 'star'
    : /Lord|Jesus|Christ|Easter|Cross|Trinity|Pentecost|Lent|Palm|Friday|Saturday|Thursday|Advent|Christmas|Mercy|Family|Heart|Souls/.test(n) ? 'cross'
    : /Martyr/i.test(n) ? 'palm' : /Doctor|Evangelist/.test(n) ? 'book' : /Pope|King/.test(n) ? 'crown' : 'halo';
  function picture(f) {
    const key = `${String(f.date.getMonth() + 1).padStart(2, '0')}-${String(f.date.getDate()).padStart(2, '0')}`;
    const file = f.kind !== 'D' && (window.MM_SAINT_PICTURES || {})[key];
    if (file) {
      const img = el('img', 'saint-pic');
      img.src = `assets/saints/${file}`;
      img.alt = f.name;
      img.loading = 'lazy';
      return img;
    }
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('class', 'saint-pic');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[iconFor(f.name)]);
    path.setAttribute('fill-rule', 'evenodd');
    svg.append(path);
    return svg;
  }

  // Notifications: shown when the site is opened; installed Android Chrome can also check in the background
  const flag = () => { try { return localStorage.getItem('mmNotify') === '1'; } catch { return false; } };
  const enabled = () => flag() && window.Notification && Notification.permission === 'granted';
  async function notifyToday() {
    if (!enabled()) return;
    const today = upcoming(new Date()).filter(f => f.days === 0);
    if (!today.length) return;
    const stamp = new Date().toDateString();
    try {
      const store = await caches.open('mm-notify');
      const last = await store.match('last');
      if (last && await last.text() === stamp) return;
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Today’s feast', { body: today.map(f => f.name).join('\n'), tag: 'mm-feast', icon: 'assets/icon-192.png' });
      await store.put('last', new Response(stamp));
    } catch {}
  }
  async function background(on) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (on) await reg.periodicSync.register('mm-feasts', { minInterval: 12 * 60 * 60 * 1000 });
      else await reg.periodicSync.unregister('mm-feasts');
    } catch {} // not supported in this browser
  }
  function notifyButton() {
    if (!window.Notification || !window.caches || !('serviceWorker' in navigator) || !window.isSecureContext) return null;
    const b = el('button', 'btn-pill');
    b.type = 'button';
    const show = () => { b.textContent = enabled() ? '🔕 Turn off notifications' : '🔔 Turn on notifications'; };
    show();
    b.onclick = async () => {
      const on = !enabled();
      if (on && await Notification.requestPermission() !== 'granted') {
        window.MM?.showToast('Notifications are blocked in your browser settings');
        return;
      }
      try { localStorage.setItem('mmNotify', on ? '1' : '0'); } catch {}
      show();
      await background(on);
      if (on) {
        window.MM?.showToast('Feast notifications are on');
        try { await (await caches.open('mm-notify')).delete('last'); } catch {}
        notifyToday();
      }
    };
    return b;
  }

  // Calendar file: the phone's own calendar then reminds even when this site is closed
  function calendarButton() {
    const b = el('button', 'btn-pill', '📅 Add feasts to my calendar');
    b.type = 'button';
    b.onclick = () => {
      const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      const made = ymd(new Date()) + 'T000000Z';
      const events = upcoming(new Date()).map(f => {
        const title = f.name.replace(/,/g, '\\,');
        const end = new Date(f.date.getFullYear(), f.date.getMonth(), f.date.getDate() + 1);
        return ['BEGIN:VEVENT', `UID:${ymd(f.date)}-${f.name.replace(/\W+/g, '')}@moje-magne`, `DTSTAMP:${made}`,
          `DTSTART;VALUE=DATE:${ymd(f.date)}`, `DTEND;VALUE=DATE:${ymd(end)}`, `SUMMARY:${title}`,
          'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT8H', 'END:VALARM', 'END:VEVENT'].join('\r\n');
      });
      const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moje Magne//Feasts//EN', ...events, 'END:VCALENDAR'].join('\r\n');
      const a = el('a');
      a.href = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
      a.download = 'catholic-feasts.ics';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    return b;
  }

  // Reminder on the home page: today's celebrations and the next ones
  function reminder() {
    const daily = document.getElementById('dailyScripture');
    if (!daily) return;
    document.querySelector('.feast-reminder')?.remove();
    const all = upcoming(new Date());
    const today = all.filter(f => f.days === 0);
    const box = el('section', today.length ? 'feast-reminder is-today' : 'feast-reminder');
    box.append(el('h2', '', today.length ? '🔔 Today’s feast' : '🔔 Coming feasts'));
    today.concat(all.filter(f => f.days > 0).slice(0, 3)).forEach(f => {
      const row = el('div', f.days === 0 ? 'feast-line feast-now' : 'feast-line');
      const text = el('div');
      text.append(el('strong', '', f.name), el('small', '', `${when(f.days)} · ${day(f.date)}`));
      row.append(picture(f), text);
      box.append(row);
    });
    const link = el('a', 'btn-link', 'See all feasts →');
    link.href = 'feasts.html';
    const actions = el('div', 'feast-actions');
    const bell = notifyButton();
    if (bell) actions.append(bell);
    actions.append(link);
    box.append(actions);
    daily.before(box);
  }

  // Full list on feasts.html
  function list() {
    const target = document.getElementById('feastList');
    if (!target) return;
    target.textContent = '';
    const actions = el('div', 'feast-actions');
    const bell = notifyButton();
    if (bell) actions.append(bell);
    actions.append(calendarButton());
    target.append(actions);
    let month = '';
    upcoming(new Date()).forEach(f => {
      const m = f.date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      if (m !== month) { month = m; target.append(el('h2', 'mark-title', m)); }
      const row = el('div', f.days === 0 ? 'feast-row is-today' : 'feast-row');
      const text = el('div');
      text.append(el('strong', '', f.name), el('small', '', f.days === 0 ? `Today · ${KINDS[f.kind]}` : KINDS[f.kind]));
      row.append(el('span', 'feast-date', day(f.date)), picture(f), text);
      target.append(row);
    });
  }

  window.MMFeasts = { upcoming, picture, KINDS };
  const draw = () => { reminder(); list(); notifyToday(); };
  if (window.isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  draw();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
})();
