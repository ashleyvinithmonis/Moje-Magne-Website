// Shows only what the Church celebrates on the current day
(function () {
  const INFO = {"Mary, Mother of God": ["The Church honours Mary as Mother of God, because her Son Jesus is truly God. It is also the World Day of Peace.", "luke", 2], "Epiphany of the Lord": ["The wise men follow the star and adore the child Jesus, showing that he came for all peoples.", "matthew", 2], "Baptism of the Lord": ["Jesus is baptised by John in the Jordan and the Father calls him his beloved Son. The Christmas season ends.", "matthew", 3], "Conversion of Saint Paul": ["Saul, who persecuted the Church, meets the risen Jesus on the road to Damascus and becomes an apostle.", "acts-of-the-apostles", 9], "Presentation of the Lord": ["Mary and Joseph present Jesus in the Temple, where Simeon calls him a light for the nations. Candles are blessed.", "luke", 2], "Ash Wednesday (Lent begins)": ["Lent begins. Ashes remind us to repent and return to God. It is a day of fasting and abstinence.", "joel", 2], "Chair of Saint Peter": ["A celebration of the mission Jesus gave Peter to lead and strengthen the Church.", "matthew", 16], "Saint Joseph": ["Joseph, husband of Mary and guardian of Jesus, is honoured for his faith and quiet obedience.", "matthew", 1], "Palm Sunday": ["Jesus enters Jerusalem and is welcomed with branches. Holy Week begins.", "matthew", 21], "Annunciation of the Lord": ["The angel Gabriel tells Mary she will be the mother of Jesus, and she says yes to God.", "luke", 1], "Maundy Thursday": ["At the Last Supper Jesus gives the Eucharist, establishes the priesthood and washes his disciples' feet.", "john", 13], "Good Friday": ["The Church remembers the suffering and death of Jesus on the cross. It is a day of fasting and abstinence.", "john", 19], "Holy Saturday": ["A quiet day of waiting at the tomb. At night the Easter Vigil begins.", "matthew", 27], "Easter Sunday": ["Jesus is risen from the dead. This is the greatest feast of the Church.", "john", 20], "Divine Mercy Sunday": ["The second Sunday of Easter celebrates the mercy of God poured out through the risen Jesus.", "john", 20], "Saint Mark": ["Mark the Evangelist wrote the second Gospel.", "mark", 1], "Saints Philip and James": ["Two of the twelve apostles chosen by Jesus.", "john", 14], "Saint Matthias": ["Matthias was chosen to take the place of Judas among the apostles.", "acts-of-the-apostles", 1], "Ascension of the Lord": ["The risen Jesus returns to the Father and sends his followers to preach the Gospel.", "acts-of-the-apostles", 1], "Pentecost Sunday": ["The Holy Spirit comes upon the apostles, and the Church begins its mission.", "acts-of-the-apostles", 2], "Most Holy Trinity": ["The Church adores one God in three Persons: Father, Son and Holy Spirit.", "matthew", 28], "Corpus Christi": ["A celebration of the Body and Blood of Christ, truly present in the Eucharist.", "john", 6], "Visitation of the Blessed Virgin Mary": ["Mary visits her relative Elizabeth and praises God in the Magnificat.", "luke", 1], "Sacred Heart of Jesus": ["The love of Jesus for all people, shown in his heart opened on the cross.", "john", 19], "Birth of Saint John the Baptist": ["The birth of the prophet who prepared the way for Jesus.", "luke", 1], "Saints Peter and Paul": ["Two great apostles and martyrs: Peter the rock and Paul the missionary to the nations.", "matthew", 16], "Saint Thomas, Apostle of India": ["Thomas professed Jesus as Lord and God. By tradition he brought the Gospel to India.", "john", 20], "Saint Mary Magdalene": ["She was the first to see the risen Jesus and announced him to the apostles.", "john", 20], "Saint James": ["James, son of Zebedee, was the first of the apostles to be martyred.", "acts-of-the-apostles", 12], "Transfiguration of the Lord": ["Jesus shines with glory on the mountain before Peter, James and John.", "matthew", 17], "Saint Lawrence": ["A deacon of Rome and martyr, remembered for serving the poor.", "john", 12], "Assumption of the Blessed Virgin Mary": ["Mary is taken body and soul into the glory of heaven.", "revelation", 12], "Saint Bartholomew": ["One of the twelve apostles, often identified with Nathanael.", "john", 1], "Nativity of the Blessed Virgin Mary": ["The birthday of Mary, mother of Jesus, a joyful day for families.", "matthew", 1], "Exaltation of the Holy Cross": ["The Church honours the cross by which Jesus saved the world.", "john", 3], "Saint Matthew": ["A tax collector called by Jesus, who became an apostle and evangelist.", "matthew", 9], "Saints Michael, Gabriel and Raphael": ["The three archangels named in Scripture, God's messengers and helpers.", "revelation", 12], "Saint Thérèse of the Child Jesus": ["A Carmelite of Lisieux who taught the little way of trust, and a patroness of the missions.", "matthew", 18], "Saint Luke": ["Luke wrote the third Gospel and the Acts of the Apostles.", "luke", 1], "Saints Simon and Jude": ["Two of the twelve apostles. Many pray to Saint Jude in desperate needs.", "john", 14], "All Saints": ["The Church rejoices in all the saints in heaven, known and unknown.", "revelation", 7], "All Souls": ["We pray for all the faithful departed.", "john", 11], "Dedication of the Lateran Basilica": ["The cathedral of the Pope in Rome, a sign of unity for the whole Church.", "john", 2], "Saint Andrew": ["A fisherman and one of the first apostles, who brought his brother Peter to Jesus.", "john", 1], "Christ the King": ["The last Sunday of the Church year proclaims Jesus as King of all creation.", "matthew", 25], "First Sunday of Advent": ["A new Church year begins as we prepare for the coming of the Lord.", "matthew", 24], "Saint Francis Xavier": ["A great missionary to India and the East, whose body rests in Goa.", "mark", 16], "Immaculate Conception": ["Mary was preserved from original sin from the first moment of her life.", "luke", 1], "Christmas, the Nativity of the Lord": ["The Son of God is born in Bethlehem.", "luke", 2], "Saint Stephen": ["The first Christian martyr, who forgave those who killed him.", "acts-of-the-apostles", 7], "Saint John the Apostle": ["The apostle and evangelist known as the beloved disciple.", "john", 1], "Holy Innocents": ["The children of Bethlehem killed by King Herod in his search for Jesus.", "matthew", 2], "Holy Family": ["Jesus, Mary and Joseph, a model of love for every family.", "luke", 2]};
  if (typeof module !== 'undefined') { module.exports = INFO; return; }
  const box = document.getElementById('todayFeast');
  if (!box || !window.MMFeasts) return;
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const long = d => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  function draw() {
    box.textContent = '';
    const { upcoming, picture, KINDS } = window.MMFeasts;
    const now = new Date();
    box.append(el('p', 'today-date', long(now)));
    const all = upcoming(now);
    const today = all.filter(f => f.days === 0);
    today.forEach(f => {
      const card = el('section', 'today-card');
      card.append(picture(f), el('h2', '', f.name), el('small', '', KINDS[f.kind]));
      const info = INFO[f.name];
      if (info) {
        const [about, slug, chapter] = info;
        card.append(el('p', '', about));
        const a = el('a', 'btn-pill', `Read: ${slug[0].toUpperCase()}${slug.slice(1).split('-')[0]} ${chapter}`);
        a.href = `bible/${slug}/${chapter}.html`;
        card.append(a);
      }
      box.append(card);
    });
    if (today.length) return;
    const next = all[0];
    const card = el('section', 'today-card');
    card.append(el('h2', '', 'No major feast today'));
    if (next) card.append(el('p', '', `Next: ${next.name}, ${long(next.date)}.`));
    box.append(card);
  }
  draw();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
})();
