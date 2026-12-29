{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const recall = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const keep = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const later = [];                       // things to run again when the language changes

  /* ---------- Language: English is in the page, French in data-fr attributes ---------- */
  const langBtn = $('#lang');
  const texts = $$('[data-fr]').map(el => [el, el.innerHTML, el.dataset.fr]);
  const attrs = [['frAlt', 'alt'], ['frLabel', 'aria-label'], ['frPh', 'placeholder']].flatMap(([key, name]) =>
    $$(`[data-${key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`).map(el => [el, name, el.getAttribute(name), el.dataset[key]]));
  let lang = 'en';
  const t = (en, fr) => lang === 'fr' ? fr : en;

  function setLang(next) {
    lang = next;
    document.documentElement.lang = next;
    for (const [el, en, fr] of texts) el.innerHTML = t(en, fr);
    for (const [el, name, en, fr] of attrs) el.setAttribute(name, t(en, fr));
    langBtn.textContent = t('Français', 'English');
    langBtn.lang = t('fr', 'en');
    langBtn.setAttribute('aria-label', t('Lire le site en français', 'Read the site in English'));
    for (const again of later) again();
  }
  langBtn.addEventListener('click', () => { setLang(t('fr', 'en')); keep('lang', lang); });
  if ((recall('lang') || navigator.language || 'en').startsWith('fr')) setLang('fr');

  /* ---------- Header and phone menu ---------- */
  const top = $('#top'), menuBtn = $('#menu'), nav = $('#nav'), hero = $('.hero h1');
  if (hero) {
    const heroWatch = new IntersectionObserver(([e]) => top.classList.toggle('solid', !e.isIntersecting && e.boundingClientRect.top < 100), { rootMargin: '-80px 0px 0px' });
    heroWatch.observe(hero);
  } else top.classList.add('solid');
  function setMenu(open) { nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); }
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', e => { if (!e.target.closest('.top')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Moving backgrounds, with a pause button in the footer ---------- */
  let paused = recall('still') === '1';
  const still = () => paused || calm.matches;
  const motionBtn = $('[data-motion]');
  const wakers = [];
  function showMotion() {
    document.documentElement.classList.toggle('still', still());
    motionBtn.textContent = paused ? t('Play the moving background', 'Animer le fond') : t('Pause the moving background', 'Arrêter les animations du fond');
    motionBtn.hidden = calm.matches;
  }
  motionBtn.addEventListener('click', () => { paused = !paused; keep('still', paused ? '1' : '0'); showMotion(); wakers.forEach(w => w()); });
  later.push(showMotion);
  showMotion();

  // Sand carried by the wind, only while its canvas is on screen
  for (const canvas of $$('canvas.wind')) {
    const ctx = canvas.getContext('2d');
    let grains = [], w = 0, h = 0, seen = false, running = false, last = 0;
    const size = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      grains = Array.from({ length: Math.min(150, Math.round(w * h / 5200)) }, () => {
        const near = Math.random();
        return { x: Math.random() * w, y: h * (.3 + .7 * Math.sqrt(Math.random())), v: 50 + near * 190, l: 3 + near * 16, a: .18 + near * .42, p: Math.random() * 6.3 };
      });
    });
    size.observe(canvas);
    const loop = now => {
      if (!seen || still()) { running = false; ctx.clearRect(0, 0, w, h); return; }
      const dt = Math.min(.05, (now - last) / 1000), gust = .65 + .35 * Math.sin(now / 2600) + .2 * Math.sin(now / 900);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#ffe3bd'; ctx.lineCap = 'round'; ctx.lineWidth = 1.3;
      for (const g of grains) {
        g.x += g.v * gust * dt;
        if (g.x > w + 20) { g.x = -20; g.y = h * (.3 + .7 * Math.sqrt(Math.random())); }
        const y = g.y + Math.sin(now / 700 + g.p) * 5;
        ctx.globalAlpha = g.a * Math.min(1, gust);
        ctx.beginPath(); ctx.moveTo(g.x, y); ctx.lineTo(g.x + g.l * gust, y - 1); ctx.stroke();
      }
      requestAnimationFrame(loop);
    };
    const wake = () => { if (seen && !running && !still()) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
    wakers.push(wake);
    const seenWatch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    seenWatch.observe(canvas);
  }

  // A day passes in the doorway: morning ridge, midday dune, dusk ride, night camp
  const door = $('#door');
  if (door) addEventListener('load', () => {
    const scenes = [$('img', door), ...['img/robe.webp', 'img/dusk-ride.webp', 'img/night-camp.webp'].map(src => {
      const img = new Image(); img.src = src; img.alt = ''; return img;
    })];
    $('img', door).after(...scenes.slice(1));
    let now = 0;
    setInterval(() => {
      if (still() || document.hidden) return;
      const next = (now + 1) % scenes.length;
      if (!scenes[next].complete) return;
      scenes[now].classList.remove('on'); scenes[next].classList.add('on'); now = next;
    }, 6500);
  });

  /* ---------- Stars ---------- */
  function makeSky(canvas, perStar) {
    const ctx = canvas.getContext('2d');
    let stars = [], w = 0, h = 0;
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: Math.round(w * h / perStar) }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: .4 + Math.random() ** 4 * 1.5, a: .3 + Math.random() * .7, p: Math.random() * 6.3
      }));
    }
    function draw(sec) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fbeedd';
      for (const s of stars) {
        ctx.globalAlpha = s.a * (calm.matches ? 1 : .72 + .28 * Math.sin(sec * .8 + s.p));
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.3); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    return { size, draw };
  }
  for (const canvas of $$('canvas.stars')) {
    const field = makeSky(canvas, 5200);
    const fit = new ResizeObserver(() => { field.size(); field.draw(0); });
    fit.observe(canvas);
  }

  /* ---------- Things that follow the scroll: footprints, the sun, the dunes ---------- */
  const trail = $('#trail'), svg = $('#prints'), days = $('#days'), disc = $('.disc'), ending = $('.ending');
  const NS = 'http://www.w3.org/2000/svg';
  let prints = [];
  function layPrints() {
    const w = trail.clientWidth, h = trail.clientHeight;
    const box = trail.getBoundingClientRect();
    const narrow = w <= 800;
    // Pass through the open space beside each photo
    const stops = [[w * .72, 0]];
    $$('article', trail).forEach((a, i) => {
      const r = a.getBoundingClientRect(), top = r.top - box.top;
      const x = narrow ? [.7, .1, .6, .9][i] : [.84, .12, .2, .92][i];
      stops.push([w * x, top + r.height * (narrow ? .5 : i === 2 ? .12 : .35)]);
    });
    stops.push([w * .5, h]);
    let d = `M${stops[0]}`;
    for (let i = 1; i < stops.length; i++) {
      const [x0, y0] = stops[i - 1], [x1, y1] = stops[i], m = (y0 + y1) / 2;
      d += `C${x0} ${m} ${x1} ${m} ${x1} ${y1}`;
    }
    const line = document.createElementNS(NS, 'path');
    line.setAttribute('d', d);
    const size = narrow ? .72 : 1, step = 44 * size, len = line.getTotalLength();
    svg.replaceChildren();
    // Never step on the words
    const words = $$('h2, h3, p', trail).map(el => {
      const r = document.createRange(); r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return [b.left - box.left - 26, b.top - box.top - 26, b.right - box.left + 26, b.bottom - box.top + 26];
    });
    prints = [];
    for (let s = step, n = 0; s < len - step; s += step, n++) {
      const p = line.getPointAtLength(s), q = line.getPointAtLength(s + 1);
      if (words.some(([l, t, r, b]) => p.x > l && p.x < r && p.y > t && p.y < b)) continue;
      const angle = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90;
      const foot = document.createElementNS(NS, 'path');
      // Sole and heel, pointing the way you are going
      foot.setAttribute('d', 'M0-17C6-17 7-9 5-2 4 2-4 2-5-2-7-9-6-17 0-17ZM0 5C5 5 5 14 0 14S-5 5 0 5Z');
      foot.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle}) translate(${n % 2 ? 11 * size : -11 * size} 0) scale(${size})`);
      foot.setAttribute('class', 'print');
      svg.append(foot);
      prints.push([foot, p.y]);
    }
    walk();
  }
  function walk() {
    const here = innerHeight * .78 - trail.getBoundingClientRect().top;
    for (const [foot, y] of prints) foot.classList.toggle('off', !calm.matches && y > here);
  }
  function moveSun() {
    const r = days.getBoundingClientRect(), d = disc.offsetWidth;
    const p = still() ? .35 : Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / (r.height)));
    const x = -d * .3 + p * (r.width - d * .5);
    const y = r.height * .62 - Math.sin(p * Math.PI) * r.height * .5;
    disc.style.transform = `translate(${x}px, ${y}px)`;
  }
  const ridges = $$('.ridge');
  function moveDunes() {
    const p = still() ? .5 : 1 - ending.getBoundingClientRect().bottom / (innerHeight + ending.offsetHeight);
    ridges.forEach((el, i) => { el.style.transform = `translateX(${(p - .5) * [6, -10, 14][i]}%)`; });
  }
  function follow() {
    if (trail) walk();
    if (days) moveSun();
    if (ending) moveDunes();
  }
  if (trail) {
    const trailSize = new ResizeObserver(layPrints);
    trailSize.observe(trail);
    later.push(layPrints);
  }
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; follow(); });
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  wakers.push(follow);
  follow();

  /* ---------- The minute of silence ---------- */
  const minute = $('#minute');
  if (minute) {
    const say = $('.say', minute), windBtn = $('#wind'), deepSky = makeSky($('canvas', minute), 2600);
    let timers = [], frame = 0, audio = null, gain = null;
    const speak = words => { say.textContent = words; say.classList.add('on'); };
    const openMinute = () => {
      minute.showModal();
      $('#leave').focus({ preventScroll: true });
      deepSky.size();
      const start = performance.now();
      const loop = now => { deepSky.draw((now - start) / 1000); if (!calm.matches) frame = requestAnimationFrame(loop); };
      loop(start);
      timers = [
        setTimeout(() => speak(t('Nothing to do for one minute.', 'Rien à faire pendant une minute.')), 500),
        setTimeout(() => say.classList.remove('on'), 6000),
        setTimeout(() => speak(t('That was one minute. In the desert, you have days.', 'C’était une minute. Dans le désert, vous avez des jours.')), 60000)
      ];
    };
    function setWind(on) {
      windBtn.setAttribute('aria-pressed', on);
      windBtn.textContent = on ? t('Stop the wind', 'Arrêter le vent') : t('Hear the wind', 'Écouter le vent');
      if (on && !audio) {
        // Soft wind made from filtered noise, so there is no sound file to load
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = new AC();
        const buf = audio.createBuffer(1, audio.sampleRate * 8, audio.sampleRate), data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < data.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.2; }
        // Blend the end into the start so the loop has no click
        const fade = audio.sampleRate;
        for (let i = 0; i < fade; i++) { const k = i / fade, j = data.length - fade + i; data[j] = data[j] * (1 - k) + data[i] * k; }
        const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), sway = audio.createOscillator(), depth = audio.createGain();
        gain = audio.createGain();
        src.buffer = buf; src.loop = true; src.loopStart = 1;
        filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = .7;
        sway.frequency.value = .09; depth.gain.value = 230;
        sway.connect(depth).connect(filter.frequency);
        gain.gain.value = 0;
        src.connect(filter).connect(gain).connect(audio.destination);
        src.start(); sway.start();
      }
      if (!audio) return;
      if (on) audio.resume();
      gain.gain.cancelScheduledValues(audio.currentTime);
      gain.gain.setTargetAtTime(on ? .55 : 0, audio.currentTime, on ? 1.2 : .25);
    }
    windBtn.addEventListener('click', () => setWind(windBtn.getAttribute('aria-pressed') !== 'true'));
    $$('[data-minute]').forEach(b => b.addEventListener('click', openMinute));
    $('#leave').addEventListener('click', () => minute.close());
    minute.addEventListener('close', () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      say.classList.remove('on');
      setWind(false);
    });
    addEventListener('resize', () => { if (minute.open) { deepSky.size(); deepSky.draw(0); } });
  }

  /* ---------- Gallery viewer: arrows, keyboard or swipe ---------- */
  const viewer = $('#viewer');
  if (viewer) {
    const shots = $$('.shots button'), big = $('img', viewer), words = $('p', viewer);
    let at = 0, startX = 0;
    const show = i => {
      at = (i + shots.length) % shots.length;
      big.src = shots[at].dataset.full;
      big.alt = $('img', shots[at]).alt;
      words.textContent = `${big.alt} (${at + 1}/${shots.length})`;
    };
    shots.forEach((b, i) => b.addEventListener('click', () => { show(i); viewer.showModal(); }));
    $('.prev', viewer).addEventListener('click', () => show(at - 1));
    $('.next', viewer).addEventListener('click', () => show(at + 1));
    $('.shut', viewer).addEventListener('click', () => viewer.close());
    viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    viewer.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
    viewer.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - startX; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); });
    viewer.addEventListener('close', () => shots[at].focus());
  }

  /* ---------- Booking dates: a calendar for each, 4 to 15 days apart ---------- */
  const from = $('#f-from'), to = $('#f-to'), stay = $('#f-length');
  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const plus = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const nights = () => Math.round((Date.parse(to.value) - Date.parse(from.value)) / 864e5);
  const nice = day => new Date(day + 'T12:00').toLocaleDateString(t('en-GB', 'fr-FR'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (from) {
    const today = iso(new Date());
    from.min = plus(today, 1);
    from.max = plus(today, 730);
    const setDates = () => {
      const start = from.value && from.validity.valid ? from.value : '';
      to.min = plus(start || from.min, 3);
      to.max = plus(start || from.max, 14);
      const ready = start && to.value && to.validity.valid;
      stay.classList.toggle('set', !!ready);
      stay.textContent = ready ? t(`${nights() + 1} days in total`, `${nights() + 1} jours au total`)
        : t('Please choose both dates. A journey lasts 4 to 15 days.', 'Choisissez les deux dates. Un voyage dure de 4 à 15 jours.');
    };
    from.addEventListener('change', () => { setDates(); if (to.value && !to.validity.valid) { to.value = ''; setDates(); } });
    to.addEventListener('change', setDates);
    // Open the calendar from anywhere in the field, not only the small icon
    for (const el of [from, to]) el.addEventListener('click', () => { try { el.showPicker(); } catch {} });
    later.push(setDates);
    setDates();
  }

  /* ---------- Forms: open WhatsApp or email with the message already written ---------- */
  for (const form of $$('form[data-form]')) form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form), get = k => String(f.get(k) || '').trim();
    const lines = form.dataset.form === 'booking' ? [
      t(`Hello, my name is ${get('name')}. I would like to walk Abrid n Tilili.`, `Bonjour, je m'appelle ${get('name')}. J'aimerais participer à Abrid n Tilili.`),
      t(`Arrival: ${nice(get('from'))}`, `Arrivée : ${nice(get('from'))}`),
      t(`Departure: ${nice(get('to'))}`, `Départ : ${nice(get('to'))}`),
      t(`Length: ${nights() + 1} days`, `Durée : ${nights() + 1} jours`),
      t(`People: ${get('people')}`, `Personnes : ${get('people')}`),
      get('msg')
    ] : [t(`Hello, my name is ${get('name')}.`, `Bonjour, je m'appelle ${get('name')}.`), t(`About: ${get('topic')}`, `Sujet : ${get('topic')}`), get('msg')];
    const body = lines.filter(Boolean).join('\n');
    if (e.submitter?.value === 'email') {
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Abrid n Tilili')}&body=${encodeURIComponent(body)}`;
    } else {
      window.open(`https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
    }
  });
}
