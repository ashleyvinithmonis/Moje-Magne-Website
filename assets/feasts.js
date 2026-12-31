// Catholic feasts (India). Movable dates are worked out from Easter, so this works for any year.
// To add a parish feast, add a line to FIXED: [month, day, name, kind]
(function () {
  // S = solemnity, F = feast, D = holy day or season, L = popular or local celebration
  const FIXED = [
    [1, 1, 'Mary, Mother of God', 'S'], [1, 14, 'Infant Jesus (Bikarnakatte shrine feast)', 'L'],
    [1, 25, 'Conversion of Saint Paul', 'F'], [2, 2, 'Presentation of the Lord', 'F'],
    [2, 11, 'Our Lady of Lourdes', 'L'], [2, 22, 'Chair of Saint Peter', 'F'],
    [4, 25, 'Saint Mark', 'F'], [5, 1, 'Saint Joseph the Worker', 'L'],
    [5, 3, 'Saints Philip and James', 'F'], [5, 13, 'Our Lady of Fatima', 'L'],
    [5, 14, 'Saint Matthias', 'F'], [5, 31, 'Visitation of the Blessed Virgin Mary', 'F'],
    [6, 13, 'Saint Anthony of Padua', 'L'], [6, 24, 'Birth of Saint John the Baptist', 'S'],
    [6, 29, 'Saints Peter and Paul', 'S'], [7, 3, 'Saint Thomas, Apostle of India', 'S'],
    [7, 16, 'Our Lady of Mount Carmel', 'L'], [7, 22, 'Saint Mary Magdalene', 'F'],
    [7, 25, 'Saint James', 'F'], [8, 6, 'Transfiguration of the Lord', 'F'],
    [8, 10, 'Saint Lawrence', 'F'], [8, 15, 'Assumption of the Blessed Virgin Mary', 'S'],
    [8, 24, 'Saint Bartholomew', 'F'], [9, 5, 'Saint Teresa of Calcutta', 'L'],
    [9, 8, 'Monti Fest (Nativity of the Blessed Virgin Mary)', 'F'], [9, 14, 'Exaltation of the Holy Cross', 'F'],
    [9, 21, 'Saint Matthew', 'F'], [9, 29, 'Saints Michael, Gabriel and Raphael', 'F'],
    [10, 1, 'Saint Thérèse of the Child Jesus', 'F'], [10, 7, 'Our Lady of the Rosary', 'L'],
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

  const KINDS = { S: 'Solemnity', F: 'Feast', D: 'Holy day', L: 'Popular celebration' };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const day = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const when = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;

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
      const row = el('p', f.days === 0 ? 'feast-now' : '');
      row.append(el('strong', '', f.name), el('small', '', `${when(f.days)} · ${day(f.date)}`));
      box.append(row);
    });
    const link = el('a', 'btn-link', 'See all feasts →');
    link.href = 'feasts.html';
    box.append(link);
    daily.before(box);
  }

  // Full list on feasts.html
  function list() {
    const target = document.getElementById('feastList');
    if (!target) return;
    target.textContent = '';
    let month = '';
    upcoming(new Date()).forEach(f => {
      const m = f.date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      if (m !== month) { month = m; target.append(el('h2', 'mark-title', m)); }
      const row = el('div', f.days === 0 ? 'feast-row is-today' : 'feast-row');
      const text = el('div');
      text.append(el('strong', '', f.name), el('small', '', f.days === 0 ? `Today · ${KINDS[f.kind]}` : KINDS[f.kind]));
      row.append(el('span', 'feast-date', day(f.date)), text);
      target.append(row);
    });
  }

  const draw = () => { reminder(); list(); };
  draw();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
})();
