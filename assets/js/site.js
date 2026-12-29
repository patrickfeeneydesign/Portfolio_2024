/* Project pages: films, the picture viewer, the cast of characters and the draggable process bench. */
(() => {
  // Animated covers swap to a still frame when the visitor prefers less motion.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) document.querySelectorAll('img[data-still]').forEach(i => { i.src = i.dataset.still; });

  // Films: the cover is a link to the film. Pressing it plays the film here, in its place.
  document.querySelectorAll('[data-film]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const v = document.createElement('video'), box = document.createElement('div');
    v.src = a.href; v.poster = a.querySelector('img').currentSrc; v.controls = v.autoplay = v.playsInline = true; v.setAttribute('aria-label', a.dataset.film);
    box.className = a.className; box.append(v); a.replaceWith(box); v.focus();
  }));

  // Previous and Next: their words take the colour of the block passing behind them, each side for itself.
  // Over the cover, and over blocks too dark to read against the black button, they keep the page's own colour.
  const hops = [...document.querySelectorAll('.hop a')];
  if (hops.length) {
    const light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(v => (v / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b; };
    const colour = a => {
      const b = a.getBoundingClientRect();
      for (const el of document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2)) {
        if (a.contains(el)) continue;
        if (el.matches('.poster, .fold:not(.book)')) return '';
        const c = getComputedStyle(el).backgroundColor;
        if (!/^rgb\(/.test(c)) continue;       // see-through, so look further back
        return light(c) > .13 ? c : '';
      }
      return '';
    };
    let due = 0;
    const read = () => { due = 0; const now = hops.map(colour); hops.forEach((a, i) => { if (a.style.getPropertyValue('--behind') !== now[i]) a.style.setProperty('--behind', now[i]); }); };
    const soon = () => { due ||= requestAnimationFrame(read); };
    addEventListener('scroll', soon, { passive: true });
    new ResizeObserver(soon).observe(document.body);   // the page also moves when Process opens or the window changes
  }

  // Picture viewer
  const view = document.createElement('dialog');
  view.className = 'viewer';
  view.innerHTML = '<img alt="">';
  view.addEventListener('click', () => view.close());
  document.body.append(view);
  const open = (img, mate) => {               // mate: the facing page, when a spread is asked for
    view.classList.toggle('pair', !!mate); view.querySelector('.mate')?.remove();
    if (mate) { const two = new Image(); two.src = mate.src; two.alt = mate.alt; two.className = 'mate'; view.append(two); }
    const big = view.firstElementChild;
    big.src = img.src;
    big.alt = img.alt;
    // shown as large as the window allows, but never past 120% of the original
    const n = +img.getAttribute('width'), h = +img.getAttribute('height');
    big.style.cssText = mate ? '' : `max-width: calc(${n * 1.2}px + 120px); max-height: calc(${h * 1.2}px + 120px); position: absolute; inset: 0; margin: auto`;
    view.showModal();
  };
  const button = (el, img) => {   // anything that opens a picture can also be reached and pressed from the keyboard
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Enlarge picture: ' + img.alt);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
  };
  document.querySelectorAll('[data-zoom]').forEach(img => { button(img, img); img.addEventListener('click', () => open(img)); });

  document.addEventListener('enlarge', e => open(e.target, e.detail));   // asked for by fold.js

  // The cast: a name brings up its card, and the card turns over
  const cast = document.getElementById('cast');
  if (cast) {
    const card = cast.querySelector('.flip'), [front, back] = card.querySelectorAll('img'), names = [...cast.querySelectorAll('li button')];
    const show = b => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      names.forEach(n => n.setAttribute('aria-pressed', n === b));
      card.classList.remove('over');
      front.src = `assets/cards/${b.dataset.i}-front.svg`; back.src = `assets/cards/${b.dataset.i}-back.svg`;
      front.alt = b.textContent + ', character card'; back.alt = 'About ' + b.textContent;
    };
    names.forEach(b => { b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(b); }); b.addEventListener('focus', () => show(b)); b.addEventListener('click', () => show(b)); });
    card.addEventListener('click', () => card.classList.toggle('over'));
  }

  // The process section stays closed until its band is pressed. It is a plain <details>, so it also works without this; here it slides.
  const bench = document.getElementById('process');
  if (bench) {
    const bar = bench.querySelector('summary');
    let slide = null;
    const turn = on => {
      const from = bench.offsetHeight, shut = bar.offsetHeight;
      slide?.cancel();
      bench.classList.toggle('on', on); bench.classList.toggle('dealing', on && !bench.open);
      bench.open = true;
      if (still) { bench.open = on; return; }
      // only the part on screen needs to move: everything past the bottom of the window can jump
      const shown = Math.min(bench.offsetHeight, Math.max(shut, innerHeight - bench.getBoundingClientRect().top));
      slide = bench.animate({ height: [Math.min(from, shown) + 'px', (on ? shown : shut) + 'px'] }, { duration: on ? 650 : 450, easing: 'cubic-bezier(.4, 0, .1, 1)' });
      slide.onfinish = () => { slide = null; bench.open = on; };
    };
    bar.addEventListener('click', e => { e.preventDefault(); turn(!bench.classList.contains('on')); });
    bench.addEventListener('toggle', () => { if (!slide) bench.classList.toggle('on', bench.open); });   // opened by the browser itself, to show a word searched for
    const asked = () => { if (location.hash === '#process') { bench.open = true; bench.classList.add('on'); bench.scrollIntoView(); } };   // old links lead straight here
    asked(); addEventListener('hashchange', asked);
    // its first pictures are fetched just before the band comes into view, so they are there when it opens
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); [...bench.querySelectorAll('img')].slice(0, 6).forEach(i => { i.loading = 'eager'; }); } }, { rootMargin: '600px 0px' }).observe(bar);
  }

  // Process bench: every scrap can be picked up and moved. A click without a drag enlarges it.
  let top = 10;
  document.querySelectorAll('.scrap').forEach(el => {
    const img = el.querySelector('img');
    let x = 0, y = 0, sx, sy, moved = false, live = false;
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      live = true; moved = false; sx = e.clientX - x; sy = e.clientY - y;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (!live) return;
      const nx = e.clientX - sx, ny = e.clientY - sy;
      if (!moved && Math.hypot(nx - x, ny - y) < 6) return;
      if (!moved) { moved = true; el.style.zIndex = ++top; el.classList.add('held'); }
      x = nx; y = ny;
      el.style.setProperty('--dx', x + 'px');
      el.style.setProperty('--dy', y + 'px');
    });
    const drop = e => {
      if (!live) return;
      live = false; el.classList.remove('held');
      if (!moved && e.type === 'pointerup' && img) open(img);
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    if (img) button(el, img);
  });
})();
