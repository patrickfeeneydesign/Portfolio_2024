/* Project pages: films, the picture viewer, the cast of characters and the draggable process bench. */
(() => {
  // Animated covers swap to a still frame when the visitor prefers less motion.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('img[data-still]').forEach(i => { i.src = i.dataset.still; });

  // Films: the cover is a link. Pressing it brings the player in here, except when the page has been opened straight
  // from a folder: YouTube refuses to play inside those, so the link simply opens the film there instead.
  document.querySelectorAll('[data-film]').forEach(a => {
    const cover = a.querySelector('img'), spare = () => { if (cover.dataset.back) { cover.src = cover.dataset.back; delete cover.dataset.back; } };
    cover.addEventListener('error', spare); if (cover.complete && !cover.naturalWidth) spare();
    a.addEventListener('click', e => {
      if (!location.protocol.startsWith('http') || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const f = document.createElement('iframe'), box = document.createElement('div');
      f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = a.dataset.title;
      f.src = `https://www.youtube.com/embed/${a.dataset.film}?autoplay=1&rel=0&playsinline=1`;
      box.className = 'film'; box.append(f); a.replaceWith(box); f.focus();
    });
  });

  // Picture viewer
  const view = document.createElement('dialog');
  view.className = 'viewer';
  view.innerHTML = '<img alt="">';
  view.addEventListener('click', () => view.close());
  document.body.append(view);
  const open = img => {
    const big = view.firstElementChild;
    big.src = img.src;
    big.alt = img.alt;
    // shown as large as the window allows, but never past 120% of the original
    const n = +img.getAttribute('width'), h = +img.getAttribute('height');
    big.style.cssText = `max-width: calc(${n * 1.2}px + 120px); max-height: calc(${h * 1.2}px + 120px); position: absolute; inset: 0; margin: auto`;
    view.showModal();
  };
  const button = (el, img) => {   // anything that opens a picture can also be reached and pressed from the keyboard
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Enlarge picture: ' + img.alt);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
  };
  document.querySelectorAll('[data-zoom]').forEach(img => { button(img, img); img.addEventListener('click', () => open(img)); });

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
