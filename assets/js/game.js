/* Playing the 'Port. Five pictures and five riddles are scattered over the board; drag each picture onto the riddle it answers.
   Tap or keyboard works too: pick a picture, then pick a riddle. */
(() => {
  const board = document.getElementById('board'), say = document.getElementById('say'), score = document.getElementById('score');
  const intro = document.getElementById('intro'), win = document.getElementById('win'), next = document.getElementById('next');
  const pips = [...document.querySelectorAll('.pips i')];
  const slots = [...board.querySelectorAll('.riddle')], pics = [...board.querySelectorAll('.pic')], all = [...slots, ...pics];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let live = false, hand = null, picked = null, done = 0, top = 10, grid = null, winTimer = 0;

  const put = (el, x, y) => { el.x = x; el.y = y; el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); };
  const lift = el => { el.style.zIndex = ++top; };

  // Everything gets a cell of its own and a random spot inside it, so nothing can ever start on top of anything else
  function measure() {
    const W = board.clientWidth, H = board.clientHeight, p = W < 700 || H < 420 ? 6 : 16; let best = null;
    for (let c = 2; c <= 6; c++) for (let r = 2; r <= 6; r++) {
      if (c * r < all.length || c * r > all.length + 2) continue;
      const cw = Math.min(W / c - 2 * p, 470), h = Math.min(H / r - 2 * p, cw / 1.45), w = Math.min(cw, h * 1.75), fit = Math.min(w, h * 1.5) ** 2 * (c * r > all.length ? 1.15 : 1);
      if (!best || fit > best.fit) best = { c, r, w, h, p, fit, W, H };
    }
    return best;
  }
  function deal() {   // who sits where
    grid = measure();
    const cells = mix([...Array(grid.c * grid.r).keys()]);
    all.forEach((el, i) => { el.cell = cells[i]; el.jx = Math.random(); el.jy = Math.random(); el.free = null; if (el.classList.contains('pic')) el.style.setProperty('--tilt', rnd(-3, 3).toFixed(1) + 'deg'); });
  }
  function arrange() {
    const g = measure();
    if (!g || !g.W || !g.H) return;
    if (!grid || g.c * g.r !== grid.c * grid.r) { const cells = mix([...Array(g.c * g.r).keys()]); all.forEach((el, i) => { el.cell = cells[i]; }); }
    grid = g; board.style.setProperty('--f', clamp(g.w * .074, 15, 34) + 'px');
    const cw = g.W / g.c, ch = g.H / g.r;
    all.forEach(el => {
      let w = g.w, h = g.h;
      if (el.classList.contains('pic')) { const q = +el.dataset.ratio; w = Math.min(g.w * .94, g.h * .94 * q); h = w / q; }
      el.w = w; el.h = h; el.style.width = w + 'px'; el.style.height = h + 'px';
      if (el.home) return;
      if (el.free) put(el, el.free[0] * (g.W - w), el.free[1] * (g.H - h));
      else put(el, (el.cell % g.c) * cw + g.p + el.jx * (cw - w - 2 * g.p), Math.floor(el.cell / g.c) * ch + g.p + el.jy * (ch - h - 2 * g.p));
    });
    setType();
    pics.forEach(el => { if (el.home) seat(el); });
  }
  // All five riddles share one size: the largest that the longest of them can take
  function setType() {
    const g = grid, pad = clamp(g.w * .062, 9, 26);
    board.style.setProperty('--pad', pad + 'px');
    for (let f = Math.min(g.w * .135, 54); ; f -= 1) {
      board.style.setProperty('--t', f + 'px');
      if (f < 12 || slots.every(s => { const t = s.firstElementChild; return t.offsetHeight <= s.h - pad * 2 && t.scrollWidth <= t.clientWidth + 1; })) return;
    }
  }
  const seat = el => { const s = el.home; put(el, s.x + (s.w - el.w) / 2, s.y + (s.h - el.h) / 2); fit(el); };
  function fit(el) {   // long names shrink to the width of their picture
    const n = el.querySelector('.name'); if (!n) return;
    n.style.fontSize = ''; let s = parseFloat(getComputedStyle(n).fontSize);
    while (n.scrollWidth > n.clientWidth && s > 9) n.style.fontSize = (s -= .5) + 'px';
  }

  function tell(t) { say.textContent = t; }
  function count() { score.textContent = `${done} of ${slots.length}`; }
  function pick(el) {
    if (picked) picked.setAttribute('aria-pressed', 'false');
    picked = picked === el ? null : el;
    if (picked) { picked.setAttribute('aria-pressed', 'true'); lift(picked); tell('Now choose the riddle it answers.'); } else tell('');
    board.classList.toggle('choosing', !!picked);
  }
  function drop() { if (picked) pick(picked); }

  // One picture meets one riddle
  function answer(el, slot, back) {
    if (!live || el.home || slot.solved) return;
    if (el.dataset.k !== slot.dataset.k) {
      slot.classList.remove('no'); void slot.offsetWidth; slot.classList.add('no');
      if (back) put(el, ...back);
      tell('Not that one. Try another.'); return;
    }
    if (picked) drop();
    el.home = slot; slot.solved = true; slot.classList.add('solved'); el.classList.add('solved');
    slot.setAttribute('aria-disabled', 'true'); slot.setAttribute('aria-label', `${slot.firstElementChild.textContent.trim()} Solved: ${el.dataset.name}`);
    slot.tabIndex = -1; el.tabIndex = -1; el.setAttribute('aria-disabled', 'true'); el.style.zIndex = 5; seat(el);
    const name = document.createElement('span'); name.className = 'name'; name.setAttribute('aria-hidden', 'true');
    [...el.dataset.name].forEach((c, n) => { const i = document.createElement('i'); i.textContent = c; i.style.setProperty('--n', n); name.append(i); });
    el.append(name); fit(el);
    const mark = slot.querySelector('.clue'), won = mark.cloneNode(true); won.className = 'ico'; pips[done].classList.add('won-it'); pips[done].append(won);
    burst(slot, mark);
    done++; count(); tell(done === slots.length ? 'All five matched.' : `That’s it: ${el.dataset.name}.`);
    if (done === slots.length) { live = false; next.hidden = false; winTimer = setTimeout(() => { if (win.showModal && !win.open) win.showModal(); }, still ? 900 : 2100); }
  }

  // A handful of the project's own shape flies out from behind a right answer
  function burst(slot, mark) {
    if (still || !board.animate) return;
    const n = 9, cx = slot.x + slot.w / 2, cy = slot.y + slot.h / 2, from = Math.random() * 6.3;
    for (let i = 0; i < n; i++) {
      const s = mark.cloneNode(true), w = slot.w * rnd(.11, .26), a = from + i / n * 6.283, far = slot.w * rnd(.62, .98);
      s.className = 'ico spark'; s.style.width = w + 'px'; board.append(s);
      const at = (k, y = 0) => `translate(${cx - w / 2 + Math.cos(a) * far * k}px, ${cy - w / 2 + Math.sin(a) * far * .78 * k + y}px)`;
      s.animate([{ transform: at(.3) + ' rotate(0deg) scale(.3)', opacity: 1 }, { transform: at(1) + ` rotate(${rnd(-160, 160)}deg) scale(1)`, opacity: 1, offset: .72 }, { transform: at(1.06, slot.h * .22) + ` rotate(${rnd(-260, 260)}deg) scale(.2)`, opacity: 0 }],
        { duration: rnd(900, 1250), easing: 'cubic-bezier(.15, .75, .4, 1)', fill: 'both' }).finished.catch(() => {}).then(() => s.remove());
    }
  }

  // The riddle under a picture: its middle first, then the pointer, then whichever it covers most
  function under(el, px, py) {
    const open = slots.filter(s => !s.solved), on = (s, x, y) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h;
    const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
    let hit = open.find(s => on(s, cx, cy)) || open.find(s => on(s, px, py));
    if (!hit) {
      let most = .4;
      open.forEach(s => {
        const a = Math.max(0, Math.min(el.x + el.w, s.x + s.w) - Math.max(el.x, s.x)) * Math.max(0, Math.min(el.y + el.h, s.y + s.h) - Math.max(el.y, s.y)) / (el.w * el.h);
        if (a > most) { most = a; hit = s; }
      });
    }
    return hit || null;
  }
  const mark = s => slots.forEach(o => o.classList.toggle('near', o === s));

  pics.forEach(el => {
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      if (!live || hand || el.home || e.button || !e.isPrimary) return;
      const b = board.getBoundingClientRect();
      hand = { el, id: e.pointerId, dx: e.clientX - b.left - el.x, dy: e.clientY - b.top - el.y, sx: e.clientX, sy: e.clientY, from: [el.x, el.y], moved: false };
      try { el.setPointerCapture(e.pointerId); } catch {} lift(el);
    });
    el.addEventListener('pointermove', e => {
      if (!hand || hand.el !== el || hand.id !== e.pointerId) return;
      if (!hand.moved) {
        if (Math.hypot(e.clientX - hand.sx, e.clientY - hand.sy) < (e.pointerType === 'mouse' ? 4 : 8)) return;
        hand.moved = true; if (picked) drop(); el.classList.add('held'); tell('');
      }
      const b = board.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
      put(el, clamp(px - hand.dx, 0, grid.W - el.w), clamp(py - hand.dy, 0, grid.H - el.h)); mark(under(el, px, py));
    });
    el.addEventListener('pointerup', e => {
      if (!hand || hand.el !== el || hand.id !== e.pointerId) return;
      const h = hand; hand = null; el.classList.remove('held'); mark(null);
      if (!h.moved) return pick(el);
      const b = board.getBoundingClientRect(), s = under(el, e.clientX - b.left, e.clientY - b.top);
      if (s) answer(el, s, h.from);
      if (!s) el.free = [el.x / Math.max(1, grid.W - el.w), el.y / Math.max(1, grid.H - el.h)];
    });
    // an interrupted drag (a phone call, a second app, a lost pointer) puts the picture back
    const lost = e => { if (!hand || hand.el !== el || hand.id !== e.pointerId) return; const h = hand; hand = null; el.classList.remove('held'); mark(null); put(el, ...h.from); };
    el.addEventListener('pointercancel', lost); el.addEventListener('lostpointercapture', lost);
    el.addEventListener('click', e => { if (e.detail === 0 && live && !el.home) pick(el); });   // keyboard and screen readers
  });
  slots.forEach(s => s.addEventListener('click', () => {
    if (!live || s.solved) return;
    if (picked) answer(picked, s); else tell('Pick up a picture first.');
  }));
  addEventListener('keydown', () => document.body.classList.add('keys'), { once: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && picked) drop(); });
  board.addEventListener('pointerdown', e => { if (e.target === board && picked) drop(); });

  function start() {
    clearTimeout(winTimer); if (picked) drop(); hand = null; done = 0; top = 10; next.hidden = true; count(); tell('');
    all.forEach(el => { el.home = null; el.solved = false; el.className = el.className.replace(/ (solved|near|no|held)\b/g, ''); el.removeAttribute('aria-disabled'); el.tabIndex = 0; el.style.zIndex = ''; });
    slots.forEach(s => s.removeAttribute('aria-label')); board.querySelectorAll('.name, .spark').forEach(n => n.remove()); pips.forEach(p => { p.className = ''; p.replaceChildren(); });
    mix(pics.slice()).forEach(p => board.append(p));   // so the order in the page never gives an answer away
    board.classList.remove('dealt'); board.classList.add('quick');
    deal(); arrange();
    all.forEach((el, i) => el.style.setProperty('--wait', i * 45 + 'ms'));
    void board.offsetWidth; board.classList.remove('quick'); board.classList.add('dealt'); live = true;
  }
  document.getElementById('restart').addEventListener('click', () => { if (win.open) win.close(); if (intro.open) intro.close(); else start(); });
  // The opening page lifts away and the board is dealt as it goes; Escape skips straight there
  let begun = false;
  intro.querySelector('form').addEventListener('submit', e => {
    if (still) return;
    e.preventDefault(); if (begun) return;
    begun = true; intro.classList.add('leaving'); setTimeout(start, 180); setTimeout(() => intro.close(), 620);
  });
  intro.addEventListener('close', () => { intro.classList.remove('leaving'); if (!begun) { begun = true; start(); } });
  let size = '';
  new ResizeObserver(() => {
    const s = board.clientWidth + 'x' + board.clientHeight; if (s === size) return; size = s;
    if (hand) { const h = hand; hand = null; h.el.classList.remove('held'); mark(null); }
    if (!board.classList.contains('dealt')) return;
    board.classList.add('quick'); arrange(); void board.offsetWidth; board.classList.remove('quick');
  }).observe(board);
  if (intro.showModal) intro.showModal(); else { intro.remove(); begun = true; start(); }
})();
