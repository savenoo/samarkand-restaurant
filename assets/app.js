(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smooth = (p, e0, e1) => { const t = clamp((p - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const money = n => n.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸';
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c); };
  const WA = '77477871388';
  const RMQ = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------- nav ---------------- */
  const nav = $('#nav');
  let navSolid = null;
  function navState() {
    const solid = scrollY > innerHeight * 0.5;
    if (solid !== navSolid) { navSolid = solid; nav.classList.toggle('solid', solid); }
  }
  addEventListener('scroll', navState, { passive: true });
  navState();

  // highlight the section you are in, keep its link visible
  const navLinks = $$('.nav-a');
  let navOn = null;
  const secIO = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      const id = e.target.id;
      if (id === navOn) return;
      navOn = id;
      navLinks.forEach(a => {
        const on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('on', on);
        if (on) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['menu', 'halls', 'reviews', 'faq', 'book'].forEach(id => { const el = document.getElementById(id); if (el) secIO.observe(el); });

  /* ---------------- HERO ---------------- */
  const hero = $('.hero');
  const stage = $('.stage');
  const video = $('#hero-video');
  const cue = $('.cue');
  const ring = $('.ring');
  const VIDEO_URL = 'assets/hero-scrub.mp4';
  const VIDEO_BYTES = 4389635;
  const POSTER = 'assets/hero-poster.jpg';

  // split headlines into words (screen readers get the whole sentence)
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    const words = text.split(/\s+/);
    el.textContent = '';
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    words.forEach((w, i) => {
      const s = document.createElement('span'); s.className = 'w'; s.textContent = w;
      s.style.setProperty('--th', (i / Math.max(1, words.length - 1) * 0.5).toFixed(3));
      vis.append(s, i < words.length - 1 ? ' ' : '');
    });
    el.append(sr, vis);
  });

  const bands = $$('.band[data-a]').map(el => ({
    el, a: +el.dataset.a, b: +el.dataset.b,
    first: el.hasAttribute('data-first'), last: el.hasAttribute('data-last'),
    ramp: el.dataset.ramp ? +el.dataset.ramp : null, op: -1, k: -1, on: null
  }));

  function scrollRange() { return Math.max(1, hero.offsetHeight - innerHeight); }
  function heroProgress() {
    const r = hero.getBoundingClientRect();
    return clamp(-r.top / scrollRange(), 0, 1);
  }
  // ramps sized in viewport heights, converted to progress units for this hero
  function vhToP(vh) { return (vh / 100) * innerHeight / scrollRange(); }

  let loadK = 0;
  function updateCaptions(p) {
    const edge = vhToP(20);
    for (const b of bands) {
      const L = b.b - b.a;
      const f = Math.min(edge, L / 3);
      const op = (b.first ? 1 : smooth(p, b.a, b.a + f)) * (b.last ? 1 : 1 - smooth(p, b.b - f, b.b));
      let k = clamp((p - b.a) / (b.ramp || Math.min(vhToP(22), L * 0.35)), 0, 1);
      if (b.first) k = Math.max(k, loadK);
      if (Math.abs(op - b.op) > 0.004 || (op === 0) !== (b.op === 0) || (op === 1 && b.op !== 1)) {
        b.op = op; b.el.style.opacity = op.toFixed(3);
        const on = op > 0.01;
        if (on !== b.on) { b.on = on; b.el.classList.toggle('on', on); }
      }
      if (Math.abs(k - b.k) > 0.008 || (k === 1 && b.k !== 1) || (k === 0 && b.k !== 0)) {
        b.k = k; b.el.style.setProperty('--k', k.toFixed(3));
      }
    }
    const cueGone = p > 0.04;
    if (cueGone !== cue._gone) { cue._gone = cueGone; cue.classList.toggle('gone', cueGone); }
  }

  // seek gate
  let seekBusy = false, pendingTime = null;
  function requestSeek(t) {
    if (!video.duration || !videoReady) return;
    t = clamp(t, 0, video.duration - 0.04);
    if (seekBusy) { pendingTime = t; return; }
    if (Math.abs(video.currentTime - t) < 0.001) return;
    seekBusy = true;
    video.currentTime = t;
  }
  video.addEventListener('seeked', () => {
    seekBusy = false;
    if (pendingTime !== null) { const t = pendingTime; pendingTime = null; requestSeek(t); }
  });
  video.addEventListener('error', () => { seekBusy = false; pendingTime = null; failVideo(); });

  // lerp loop that rests
  let target = 0, shown = 0, rafId = null, lastTick = 0, heroOnScreen = true, videoReady = false;
  function tick(now) {
    const dt = Math.min(100, now - (lastTick || now));
    lastTick = now;
    shown += (target - shown) * (1 - Math.pow(1 - 0.14, dt / 16.667));
    if (Math.abs(target - shown) < 0.0005) { shown = target; rafId = null; lastTick = 0; }
    else rafId = requestAnimationFrame(tick);
    if (videoReady) requestSeek(shown * video.duration);
    updateCaptions(shown);
  }
  function onScroll() {
    target = heroProgress();
    if (rafId === null && heroOnScreen) rafId = requestAnimationFrame(tick);
  }
  new IntersectionObserver(es => { heroOnScreen = es[0].isIntersecting; if (heroOnScreen && scrubOn) onScroll(); }).observe(hero);

  // band one assembles on load, then hands over to scroll
  function loadRamp() {
    const t0 = performance.now();
    const step = now => {
      loadK = smooth(now - t0, 150, 1350);
      updateCaptions(shown);
      if (loadK < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // video: poster first, then a streamed Blob with an honest ring
  let inited = false;
  function initHeroOnce() {
    if (inited) return; inited = true;
    let started = false;
    const go = () => { if (started) return; started = true; loadHeroBlob().catch(failVideo); };
    const img = new Image(); img.onload = go; img.onerror = go; img.src = POSTER;
    setTimeout(go, 4000);
  }
  async function loadHeroBlob() {
    const ctrl = new AbortController();
    let watchdog = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(VIDEO_URL, { priority: 'low', signal: ctrl.signal });
    if (!res.ok) throw new Error('video ' + res.status);
    const total = Number(res.headers.get('Content-Length')) || VIDEO_BYTES;
    let blob;
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const chunks = []; let got = 0, lastRing = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(watchdog); watchdog = setTimeout(() => ctrl.abort(), 20000);
        chunks.push(value); got += value.length;
        const frac = Math.min(1, got / total), now = performance.now();
        if (now - lastRing > 100 || frac === 1) { lastRing = now; ring.style.setProperty('--ld', Math.round(126 * (1 - frac))); }
      }
      blob = new Blob(chunks, { type: 'video/mp4' });
    } else {
      blob = await res.blob();
    }
    clearTimeout(watchdog);
    ring.style.setProperty('--ld', 0);
    video.src = URL.createObjectURL(blob);
    video.load();
    video.addEventListener('loadeddata', () => {
      videoReady = true;
      cue.classList.add('done');
      requestSeek(heroProgress() * video.duration);
      stage.classList.add('video-ready');
    }, { once: true });
  }
  function failVideo() {
    if (stage.classList.contains('video-failed')) return;
    stage.classList.add('video-failed');
    hero.classList.add('static');
    disableScrub();
  }

  // static gate: only reduced motion (this site is built for phones, so phones scrub)
  const GATES = ['(prefers-reduced-motion: reduce)'];
  const MQLS = GATES.map(q => matchMedia(q));
  let scrubOn = false;
  function enableScrub() {
    if (scrubOn || stage.classList.contains('video-failed')) return;
    scrubOn = true;
    hero.classList.remove('static');
    initHeroOnce();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    bands.forEach(b => { b.op = -1; b.k = -1; b.on = null; });
    target = shown = heroProgress();
    updateCaptions(shown);
    onScroll();
  }
  function disableScrub() {
    hero.classList.add('static');
    if (!scrubOn) return;
    scrubOn = false;
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  }
  function applyHeroMode() {
    if (MQLS.some(m => m.matches)) { disableScrub(); pinToFinalStates(); }
    else { unpinFinalStates(); enableScrub(); }
  }
  MQLS.forEach(m => m.addEventListener('change', applyHeroMode));

  /* ---------------- reveal on view ---------------- */
  let pinned = false;
  const io = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
      setTimeout(() => e.target.classList.add('settled'), 1200);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  function watchReveal(root = document) { $$('.rv, .gold-line, .dish', root).forEach(el => pinned ? el.classList.add('in', 'settled') : io.observe(el)); }
  function pinToFinalStates() { pinned = true; $$('.rv, .gold-line, .dish').forEach(el => el.classList.add('in', 'settled')); }
  function unpinFinalStates() { pinned = false; }

  /* ---------------- MENU ---------------- */
  const MENU = window.SAM_MENU || [];
  const ITEMS = new Map();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('#chips').innerHTML = MENU.map(c => `<a class="chip-a" href="#cat-${c.id}" data-cat="${c.id}">${esc(c.t)}</a>`).join('');
  $('#menu-list').innerHTML = MENU.map(c => {
    const items = c.items.map((it, i) => {
      const id = c.id + '-' + i;
      ITEMS.set(id, it);
      return `<li class="dish rv${it.img ? ' has-img' : ''}" data-id="${id}">
        ${it.img ? `<img src="assets/menu/${it.img}.jpg" alt="${esc(it.n)}" loading="lazy" decoding="async" width="480" height="480">` : ''}
        <div class="dish-body">
          <div class="dish-row"><h4 class="dish-n">${esc(it.n)}${it.hot ? ' <span class="hot">остро</span>' : ''}${it.sig ? ' <span class="sig">хит</span>' : ''}</h4><span class="lead" aria-hidden="true"></span><span class="price">${money(it.p)}</span></div>
          ${it.d ? `<p class="dish-d">${esc(it.d)}</p>` : ''}
          <div class="dish-ctl">
            <button class="q-btn q-minus" type="button" data-act="minus" aria-label="Убрать одну порцию: ${esc(it.n)}">−</button>
            <span class="q-n" aria-live="polite">0</span>
            <button class="q-btn q-add" type="button" data-act="add" aria-label="Добавить в подсчёт: ${esc(it.n)}">+</button>
          </div>
        </div>
      </li>`;
    }).join('');
    return `<section class="cat" id="cat-${c.id}" aria-labelledby="ct-${c.id}">
      <h3 class="cat-t" id="ct-${c.id}">${esc(c.t)}</h3>
      ${c.note ? `<p class="cat-note">${esc(c.note)}</p>` : ''}
      <ul class="dishes">${items}</ul>
    </section>`;
  }).join('');

  // active chip follows the scroll
  const chipsIn = $('#chips');
  let activeChip = null;
  const catIO = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      const id = e.target.id.slice(4);
      if (id === activeChip) return;
      activeChip = id;
      $$('.chip-a', chipsIn).forEach(a => {
        const on = a.dataset.cat === id;
        a.classList.toggle('on', on);
        if (on) { a.setAttribute('aria-current', 'true'); chipsIn.scrollTo({ left: a.offsetLeft - 20, behavior: RMQ.matches ? 'auto' : 'smooth' }); }
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  $$('.cat').forEach(s => catIO.observe(s));

  /* ---------------- TRAY (the planning moment) ---------------- */
  const qty = new Map();
  const traybar = $('#traybar'), tray = $('#tray');
  let mode = 'dine';
  function totals(m = mode) {
    let sub = 0, count = 0;
    qty.forEach((q, id) => { sub += ITEMS.get(id).p * q; count += q; });
    const svc = m === 'take' ? 0 : Math.round(sub * 0.1);
    return { sub, svc, total: sub + svc, count };
  }
  function renderDish(id) {
    const li = document.querySelector(`.dish[data-id="${id}"]`);
    if (!li) return;
    const q = qty.get(id) || 0;
    li.classList.toggle('picked', q > 0);
    $('.q-n', li).textContent = q;
    $('.q-add', li).classList.toggle('has', q > 0);
  }
  function renderTray() {
    const t = totals();
    if (t.count > 0) {
      traybar.hidden = false;
      requestAnimationFrame(() => traybar.classList.add('show'));
    } else {
      traybar.classList.remove('show');
    }
    $('#tray-count').textContent = `${t.count} ${plural(t.count, 'блюдо', 'блюда', 'блюд')}`;
    $('#tray-sum').textContent = money(t.total);
    $('#t-sub').textContent = money(t.sub);
    $('#t-svc').textContent = money(t.svc);
    $('#t-total').textContent = money(t.total);
    $('#tray-list').innerHTML = [...qty].map(([id, q]) => {
      const it = ITEMS.get(id);
      return `<li data-id="${id}"><span class="tn">${esc(it.n)}</span><span class="tq"><button type="button" data-act="minus" aria-label="Меньше: ${esc(it.n)}">−</button><span>${q}</span><button type="button" data-act="add" aria-label="Больше: ${esc(it.n)}">+</button></span><span class="tp">${money(it.p * q)}</span></li>`;
    }).join('');
    renderFormOrder(totals('dine'));
  }
  function change(id, d) {
    const q = Math.max(0, (qty.get(id) || 0) + d);
    if (q === 0) qty.delete(id); else qty.set(id, q);
    renderDish(id);
    renderTray();
    if (qty.size === 0 && tray.open) closeTray();
  }
  $('#menu-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    change(btn.closest('.dish').dataset.id, btn.dataset.act === 'add' ? 1 : -1);
  });
  $('#tray-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    change(btn.closest('li').dataset.id, btn.dataset.act === 'add' ? 1 : -1);
  });
  traybar.addEventListener('transitionend', () => { if (!traybar.classList.contains('show')) traybar.hidden = true; });
  $('#tray-open').addEventListener('click', () => { resetDrag(); tray.showModal(); });

  // how to order: at the table or takeaway
  $$('.mode button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode;
    $$('.mode button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    tray.classList.toggle('take', mode === 'take');
    renderTray();
  }));

  // takeaway order straight to WhatsApp, no table needed
  const take = $('#take-form');
  take.addEventListener('submit', e => {
    e.preventDefault();
    const name = take.name.value.trim();
    take.name.setAttribute('aria-invalid', name ? 'false' : 'true');
    $('#take-err').hidden = !!name;
    if (!name) { take.name.focus(); return; }
    const t = totals('take');
    const lines = [
      'Здравствуйте! Хочу заказать с собой в Samarkand.',
      `Имя: ${name}`,
      `Заберу: ${take.time.value ? 'в ' + take.time.value : 'как можно скорее'}`,
      '', 'Заказ:', ...orderLines().map(l => '• ' + l),
      `Итого: ${money(t.total)}`
    ];
    const url = `https://wa.me/${WA}?text=${encodeURIComponent(lines.join('\n'))}`;
    $('#take-ok-link').href = url;
    $('#take-ok').hidden = false;
    window.open(url, '_blank', 'noopener');
  });

  // swipe the sheet down to close it
  let sy = null, dy = 0, t0 = 0, dragging = false;
  function resetDrag() { tray.style.transition = ''; tray.style.transform = ''; tray.classList.remove('swiped'); }
  tray.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest('input, textarea, select')) { sy = null; return; }
    const list = $('#tray-list');
    const inList = list.contains(e.target) && list.scrollTop > 0;
    if (tray.scrollTop > 0 || inList) { sy = null; return; }
    sy = e.touches[0].clientY; dy = 0; t0 = performance.now(); dragging = false;
  }, { passive: true });
  tray.addEventListener('touchmove', e => {
    if (sy === null) return;
    dy = e.touches[0].clientY - sy;
    if (dy <= 0) { if (dragging) tray.style.transform = 'translateY(0)'; return; }
    if (!dragging && dy < 6) return;
    dragging = true;
    tray.style.transition = 'none';
    tray.style.transform = `translateY(${dy}px)`;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  tray.addEventListener('touchend', () => {
    if (sy === null) return;
    sy = null;
    if (!dragging) return;
    const v = dy / Math.max(1, performance.now() - t0);
    if (dy > 110 || v > 0.6) {
      tray.style.transition = 'transform .26s cubic-bezier(.22,.61,.36,1)';
      tray.style.transform = 'translateY(100%)';
      tray.classList.add('swiped');
      setTimeout(() => { tray.close(); resetDrag(); }, 270);
    } else {
      tray.style.transition = 'transform .32s cubic-bezier(.16,1,.3,1)';
      tray.style.transform = 'translateY(0)';
      setTimeout(resetDrag, 340);
    }
  });
  function closeTray() {
    if (!tray.open || tray.classList.contains('closing')) return;
    if (RMQ.matches) { tray.close(); return; }
    tray.classList.add('closing');
    const done = () => { tray.classList.remove('closing'); tray.close(); };
    tray.addEventListener('animationend', done, { once: true });
    setTimeout(() => { if (tray.classList.contains('closing')) done(); }, 500);
  }
  tray.addEventListener('cancel', e => { e.preventDefault(); closeTray(); });
  $('#tray-close').addEventListener('click', closeTray);
  tray.addEventListener('click', e => { if (e.target === tray) closeTray(); });
  $('#tray-clear').addEventListener('click', () => { const ids = [...qty.keys()]; qty.clear(); ids.forEach(renderDish); renderTray(); closeTray(); });
  $('#tray-book').addEventListener('click', closeTray);

  /* ---------------- BOOKING FORM ---------------- */
  const form = $('#book-form');
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  form.date.min = today.toISOString().slice(0, 10);
  function orderLines() {
    return [...qty].map(([id, q]) => { const it = ITEMS.get(id); return `${it.n} × ${q}: ${money(it.p * q)}`; });
  }
  function renderFormOrder(t) {
    const box = $('#form-order');
    if (!t.count) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = `<b>Добавим в сообщение ваш заказ:</b><ul>${orderLines().map(l => `<li>${esc(l)}</li>`).join('')}</ul>Итого примерно ${money(t.total)} с обслуживанием.`;
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const need = ['name', 'date', 'time'];
    let bad = false;
    need.forEach(n => { const ok = form[n].value.trim() !== ''; form[n].setAttribute('aria-invalid', ok ? 'false' : 'true'); if (!ok) bad = true; });
    $('#form-err').hidden = !bad;
    if (bad) { form[need.find(n => !form[n].value.trim())].focus(); return; }
    const d = form.date.value.split('-').reverse().join('.');
    const lines = [
      'Здравствуйте! Хочу забронировать стол в Samarkand.',
      `Имя: ${form.name.value.trim()}`,
      `Дата: ${d}`,
      `Время: ${form.time.value}`,
      `Гостей: ${form.guests.value || 2}`,
      `Зал: ${form.hall.value}`
    ];
    if (form.wish.value.trim()) lines.push(`Пожелание: ${form.wish.value.trim()}`);
    const t = totals('dine');
    if (t.count) { lines.push('', 'Хотим заказать:', ...orderLines().map(l => '• ' + l), `Итого примерно ${money(t.total)} с обслуживанием.`); }
    const url = `https://wa.me/${WA}?text=${encodeURIComponent(lines.join('\n'))}`;
    $('#form-ok-link').href = url;
    $('#form-ok').hidden = false;
    window.open(url, '_blank', 'noopener');
  });

  /* ---------------- reveal targets ---------------- */
  $$('.hall, .open, .story, .rating, .rev-card, .rev-more, .qa, .form, .lede').forEach(el => el.classList.add('rv'));
  watchReveal();

  /* ---------------- pause loops on hidden tab ---------------- */
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('paused', document.hidden));

  /* ---------------- start ---------------- */
  applyHeroMode();
  if (!RMQ.matches) loadRamp(); else { loadK = 1; updateCaptions(0); }
})();
