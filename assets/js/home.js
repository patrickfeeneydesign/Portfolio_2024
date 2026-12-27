/* Home. Engravings slide off their colour blocks as they arrive; engravings and paper shapes can be picked up, thrown and
   tidied away; and the work can be seen as a cascade or as a grid (.grid on <html>). */
(() => {
  const root = document.documentElement, one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const tidy = one('#tidy'), things = all('.print, .bit'), rows = all('.rows .row'), bits = all('.rows .bit'), views = all('.views button');
  const slot = row => row.querySelector('.slot'), inGrid = () => root.classList.contains('grid');

  // ---------- a small label follows the pointer to say what can be moved ----------
  if (fine) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
    const hide = () => tip.classList.remove('on');
    addEventListener('pointermove', e => {
      const el = !inGrid() && !one('.held') && e.target.closest?.('.print, .bit'), flip = e.clientX > innerWidth - 210;
      if (el) tip.textContent = el.matches('a') ? 'Drag, or click to open' : 'Drag me';
      tip.classList.toggle('on', !!el);
      tip.style.transform = `translate(${e.clientX + (flip ? -14 : 14)}px, ${e.clientY + 18}px)${flip ? ' translateX(-100%)' : ''}`;
    }, { passive: true });
    addEventListener('scroll', hide, { passive: true });
    root.addEventListener('pointerleave', hide);
  }

  // ---------- arriving: .in starts the slide, .set marks it as finished ----------
  const seen = new IntersectionObserver(list => list.forEach(({ isIntersecting, target: el }) => {
    if (!isIntersecting) return;
    seen.unobserve(el);
    const img = el.querySelector('img'), go = () => { el.classList.add('in'); el.timer = setTimeout(() => el.classList.add('set'), 3000); };
    // never show the colour before its print is there (but don't wait for ever)
    if (!img || img.complete) go(); else { img.addEventListener('load', go, { once: true }); setTimeout(go, 5000); }
  }), { threshold: innerWidth > 760 ? .55 : .45 });   // wait until most of the block is on screen, so the slide is seen
  all('.slot, .bit').forEach(el => still ? el.classList.add('in', 'set') : seen.observe(el));

  // ---------- picking things up ----------
  let top = 5;
  things.forEach(el => {
    const print = el.matches('.print');
    let px = 0, py = 0;
    const put = (x, y) => { px = x; py = y; el.style.setProperty('--dx', x + 'px'); el.style.setProperty('--dy', y + 'px'); };
    el.home = () => { put(0, 0); el.style.setProperty('--turn', '0deg'); el.classList.remove('moved'); el.style.zIndex = ''; };
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      // nothing is loose in the grid; on touch a print scrolls and taps, though shapes still move
      if (e.button || inGrid() || (print && e.pointerType === 'touch')) return;
      if (print) el.parentElement.classList.add('in', 'set');
      const sx = e.clientX, sy = e.clientY + scrollY, ox = px, oy = py;
      let on = false, lx = sx, ly = e.clientY, vx = 0, vy = 0, last = e.timeStamp;
      const move = e => {
        const x = e.clientX - sx, y = e.clientY + scrollY - sy;
        if (!on) {
          if (Math.hypot(x, y) < 6) return;
          on = true; el.classList.add('held', 'moved'); el.style.zIndex = ++top; tidy.hidden = false;
          el.style.setProperty('--turn', (print ? 1.6 : 9) * (x < 0 ? -1 : 1) + 'deg');
        }
        const dt = Math.max(8, e.timeStamp - last); last = e.timeStamp;
        vx = vx * .5 + (e.clientX - lx) / dt * .5; vy = vy * .5 + (e.clientY - ly) / dt * .5; lx = e.clientX; ly = e.clientY;
        put(ox + x, oy + y);
      };
      const end = e => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        if (!on) return;
        el.classList.remove('held');
        const eat = e => { e.preventDefault(); e.stopPropagation(); };   // the click that ends a drag must not open the project
        addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => removeEventListener('click', eat, { capture: true }), 60);
        if (still || e.timeStamp - last > 60) return;
        // let go while moving and it carries on a little, never off the page
        const carry = v => Math.max(-160, Math.min(160, v * 130)), b = el.getBoundingClientRect();
        put(px + Math.max(40 - b.right, Math.min(innerWidth - 40 - b.left, carry(vx))), py + carry(vy));
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
  });
  const tidyUp = () => { things.forEach(t => t.home()); tidy.hidden = true; };
  tidy.addEventListener('click', tidyUp);

  // ---------- two views; the choice is remembered, and shapes and titles fly from one to the other ----------
  const settle = () => {   // the switch shows the current view, and shapes know which column they are in
    const n = inGrid() ? getComputedStyle(rows[0].parentElement).gridTemplateColumns.split(' ').length : 1;
    rows.forEach((r, i) => r.style.setProperty('--at', i % n));
    views.forEach(b => b.setAttribute('aria-pressed', (b.dataset.view === 'grid') === inGrid()));
  };
  const lay = grid => {
    root.classList.toggle('grid', grid); settle(); tidyUp();
    if (still) return;
    // every print goes back over its colour, ready to slide off again where it lands
    rows.map(slot).forEach(s => { seen.unobserve(s); clearTimeout(s.timer); s.classList.remove('in', 'set'); });
    // in the grid, shapes already on screen land finished and the rest wait to be scrolled to
    if (grid) bits.forEach(b => { seen.unobserve(b); clearTimeout(b.timer); b.classList.toggle('in', b.getBoundingClientRect().top < innerHeight); });
  };
  const watch = () => { if (!still) (inGrid() ? bits.filter(b => !b.matches('.in')) : rows.map(slot)).forEach(el => seen.observe(el)); };
  const name = on => {   // what flies, and as what
    const as = (el, n) => { el.style.viewTransitionName = on ? n : ''; };
    as(one('.hello .slot'), 'portrait'); bits.forEach((b, i) => as(b, 'shape-' + i));
    rows.forEach((r, i) => { const t = r.querySelector('h2'); as(t, 'title-' + i); t.style.viewTransitionClass = on ? 'name' : ''; });
  };
  let busy = false;
  views.forEach(b => b.addEventListener('click', async () => {
    const view = b.dataset.view, grid = view === 'grid';
    if (busy || grid === inGrid()) return;
    try { localStorage.setItem('view', view); } catch {}
    if (still || !document.startViewTransition) { lay(grid); watch(); return; }
    busy = true; root.classList.add('flying'); name(true);
    try { await document.startViewTransition(() => lay(grid)).finished; } catch {}
    name(false); root.classList.remove('flying'); busy = false; watch();
  }));
  settle(); addEventListener('resize', settle);
  // arriving straight into the grid, a row that is already peeking in at the bottom shows its shapes at once
  if (!still && inGrid()) setTimeout(() => bits.forEach(b => { if (b.parentElement.getBoundingClientRect().top < innerHeight - 24) { seen.unobserve(b); b.classList.add('in'); } }), 200);
})();
