/* Home. Engravings slide off their colour blocks as they arrive; engravings, pictures and paper shapes can be picked up,
   thrown and tidied away; and the work can be seen as a cascade or as a grid (.grid on <html>), where each picture trails the pointer. */
(() => {
  const root = document.documentElement, one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const tidy = one('#tidy'), things = all('.print, .snap, .bit'), rows = all('.rows .row'), bits = all('.rows .bit'), views = all('.views button');
  const loose = all('.rows .slot, .rows .snap'), inGrid = () => root.classList.contains('grid');

  // ---------- a small label follows the pointer to say what can be moved ----------
  if (fine) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
    const hide = () => tip.classList.remove('on');
    addEventListener('pointermove', e => {
      const el = !inGrid() && !one('.held') && e.target.closest?.('.print, .snap, .bit'), flip = e.clientX > innerWidth - 210;
      if (el) tip.textContent = el.matches('a') ? 'Drag, or click to open' : 'Drag me';
      tip.classList.toggle('on', !!el);
      tip.style.transform = `translate(${e.clientX + (flip ? -14 : 14)}px, ${e.clientY + 18}px)${flip ? ' translateX(-100%)' : ''}`;
    }, { passive: true });
    addEventListener('scroll', hide, { passive: true });
    root.addEventListener('pointerleave', hide);
  }

  // ---------- arriving: .in starts the slide, .set marks it as finished ----------
  // wait until most of a block is on screen, so its slide is seen; the small pictures come sooner, while their title is still in view
  const most = innerWidth > 760 ? .55 : .45, some = .2;
  const seen = new IntersectionObserver(list => list.forEach(({ intersectionRatio: r, target: el }) => {
    if (r < (el.matches('.snap') ? some : most) - .01) return;
    seen.unobserve(el);
    const img = el.querySelector('img'), go = () => { el.classList.add('in'); el.timer = setTimeout(() => el.classList.add('set'), 3000); };
    // never show the colour before its print is there (but don't wait for ever)
    if (!img || img.complete) go(); else { img.addEventListener('load', go, { once: true }); setTimeout(go, 5000); }
  }), { threshold: [some, most] });
  all('.slot, .snap, .bit').forEach(el => still ? el.classList.add('in', 'set') : seen.observe(el));

  // ---------- picking things up ----------
  let top = 5;
  things.forEach(el => {
    const link = el.matches('a'), frame = el.closest('.slot, .snap');   // engravings and pictures also open their project
    let px = 0, py = 0;
    const put = (x, y) => { px = x; py = y; el.style.setProperty('--dx', x + 'px'); el.style.setProperty('--dy', y + 'px'); };
    el.home = () => { put(0, 0); el.style.setProperty('--turn', '0deg'); el.classList.remove('moved'); el.style.zIndex = ''; };
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      // nothing is loose in the grid; on touch, engravings and pictures scroll and tap, though shapes still move
      if (e.button || inGrid() || (link && e.pointerType === 'touch')) return;
      frame?.classList.add('in', 'set');
      const sx = e.clientX, sy = e.clientY + scrollY, ox = px, oy = py;
      let on = false, lx = sx, ly = e.clientY, vx = 0, vy = 0, last = e.timeStamp;
      const move = e => {
        const x = e.clientX - sx, y = e.clientY + scrollY - sy;
        if (!on) {
          if (Math.hypot(x, y) < 6) return;
          on = true; el.classList.add('held', 'moved'); el.style.zIndex = ++top; tidy.hidden = false;
          el.style.setProperty('--turn', (link ? 1.6 : 9) * (x < 0 ? -1 : 1) + 'deg');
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

  // ---------- in the grid, a project's picture trails the pointer, always to the side of its own title and byline ----------
  const snaps = all('.rows .snap'), narrow = matchMedia('(max-width: 760px)'), rest = () => { hideSnap(); snaps.forEach(s => { s.style.translate = ''; }); };
  let hideSnap = () => {};
  if (fine) {
    let snap = null, x = 0, y = 0, tx = 0, ty = 0, px = -1, py = -1, frame = 0;
    const step = () => {
      const dx = tx - x, dy = ty - y, pull = still ? 1 : .16;
      x += dx * pull; y += dy * pull;
      snap.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      snap.style.setProperty('--lean', still ? 0 : Math.max(-6, Math.min(6, dx * .05)).toFixed(2));   // it leans into the way it is going
      frame = Math.abs(dx) + Math.abs(dy) > .3 ? requestAnimationFrame(step) : 0;
    };
    hideSnap = () => { snap?.classList.remove('shown'); snap = null; cancelAnimationFrame(frame); frame = 0; };
    const show = (row, cx, cy) => {
      if (!row || !inGrid() || narrow.matches) return hideSnap();   // a narrow page has its pictures standing still
      const next = row.querySelector('.snap'), first = !snap, w = next.offsetWidth, h = next.offsetHeight;
      const words = [...row.querySelectorAll('h2 span, .what i')].map(n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); });
      const left = Math.min(...words.map(r => r.left)) - 22, right = Math.max(...words.map(r => r.right)) + 22;
      tx = Math.max(cx + 24, right); ty = cy - h / 2;
      if (tx + w > innerWidth - 14) tx = Math.min(cx - 24, left) - w;
      if (tx < 14) { tx = Math.max(14, Math.min(innerWidth - w - 14, cx - w / 2)); ty = words[0].top - h - 26; }   // no room at either side: over the title
      ty = Math.max(70, Math.min(innerHeight - h - 16, ty));
      if (next !== snap) { snap?.classList.remove('shown'); snap = next; if (first) { x = tx; y = ty; } snap.classList.add('shown'); }   // one picture takes over from where the last had got to
      if (!frame) step();
    };
    const under = el => el?.closest?.('.rows .row');
    addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; show(under(e.target), px, py); }, { passive: true });
    addEventListener('scroll', () => { if (inGrid() && px >= 0) show(under(document.elementFromPoint(px, py)), px, py); }, { passive: true });
    narrow.addEventListener('change', rest);
    root.addEventListener('pointerleave', () => { px = -1; hideSnap(); });
    // reached from the keyboard, it stands beside the title
    rows.forEach(r => { const a = r.querySelector('h2 a'); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) { const b = a.getBoundingClientRect(); show(r, b.left, b.top + b.height / 2); } }); a.addEventListener('blur', hideSnap); });
  }

  // ---------- two views; the choice is remembered, and shapes and titles fly from one to the other ----------
  const settle = () => {   // the switch shows the current view, and shapes know which column they are in
    const n = inGrid() ? getComputedStyle(rows[0].parentElement).gridTemplateColumns.split(' ').length : 1;
    rows.forEach((r, i) => r.style.setProperty('--at', i % n));
    views.forEach(b => b.setAttribute('aria-pressed', (b.dataset.view === 'grid') === inGrid()));
  };
  const lay = grid => {
    rest(); root.classList.toggle('grid', grid); settle(); tidyUp();
    if (still) return;
    // every engraving goes back over its colour, ready to slide off again where it lands
    loose.forEach(s => { seen.unobserve(s); clearTimeout(s.timer); s.classList.remove('in', 'set'); });
    // in the grid, shapes already on screen land finished and the rest wait to be scrolled to
    if (grid) bits.forEach(b => { seen.unobserve(b); clearTimeout(b.timer); b.classList.toggle('in', b.getBoundingClientRect().top < innerHeight); });
  };
  const watch = () => { if (!still) (inGrid() ? bits.filter(b => !b.matches('.in')) : loose).forEach(el => seen.observe(el)); };
  const name = on => {   // what flies, and as what
    const as = (el, n) => { el.style.viewTransitionName = on ? n : ''; };
    as(one('.hello .slot'), 'portrait'); bits.forEach((b, i) => as(b, 'shape-' + i));
    rows.forEach((r, i) => { const t = r.querySelector('h2'); as(t, 'title-' + i); t.style.viewTransitionClass = on ? 'name' : ''; });
  };
  let busy = false;
  views.forEach(b => b.addEventListener('click', async () => {
    const view = b.dataset.view, grid = view === 'grid';
    if (busy || grid === inGrid()) return;
    try { localStorage.setItem('view', view); if (location.hash) history.replaceState(null, '', location.pathname); } catch {}
    if (still || !document.startViewTransition) { lay(grid); watch(); return; }
    busy = true; root.classList.add('flying'); name(true);
    try { await document.startViewTransition(() => lay(grid)).finished; } catch {}
    name(false); root.classList.remove('flying'); busy = false; watch();
  }));
  // Work, in the menu: straight to the projects, always as the grid. It is not remembered as the visitor's choice
  one('.bar a[href$="#grid"]').addEventListener('click', () => { if (!busy && !inGrid()) { lay(true); watch(); } });
  settle(); addEventListener('resize', settle);
  // arriving straight into the grid, a row that is already peeking in at the bottom shows its shapes at once
  if (!still && inGrid()) setTimeout(() => bits.forEach(b => { if (b.parentElement.getBoundingClientRect().top < innerHeight - 24) { seen.unobserve(b); b.classList.add('in'); } }), 200);
})();
