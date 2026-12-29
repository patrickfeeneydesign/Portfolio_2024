/* A Summer Fête patchwork to cover in stickers. Over it the pointer is a random sticker with one corner folded back; a click presses
   it flat and another takes its place. Reset lays new blocks.
   The artwork is one picture (kit.webp) and what is stuck down is a single canvas, so it stays quick however full it gets.
   Places and sizes are shares of the section's height, sideways from its middle, so a wider window just shows more of it.
   For a mouse on a wide screen only: anywhere else it stays hidden and nothing is downloaded. */
(() => {
  const box = document.querySelector('[data-stamps]');
  if (!box || !matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)').matches) return;
  box.hidden = false;
  const wall = box.querySelector('.wall'), [stuck, held, tip] = wall.children, reset = box.querySelector('.reset'), kit = new Image();
  const page = stuck.getContext('2d'), air = held.getContext('2d'), back = document.createElement('canvas'), under = back.getContext('2d');
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const any = n => Math.floor(Math.random() * n), shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
  let W = 0, H = 0, dpr = 1;

  /* ---------- the blocks ---------- */
  // where each is in the picture; the two checks are only squares of two colours, so they are drawn
  const LONG = [[2160, 1440], [2520, 1440], [2880, 1440], [3240, 0]], FLOWERS = [[3240, 720], [3240, 1080], [3240, 1440], [3240, 1800]];
  const BOLD = [[0, 1440], [720, 1440], [1440, 1440], ['#ffc7f7', '#f83d24'], ['#acc7e0', '#004da6']];
  let blocks = [];                               // [block, column, row, width, height] on a grid four squares high, column 0 in the middle
  const patchwork = () => {
    const uses = new Map(), used = b => uses.get(b) || 0; blocks = [];
    const add = (kind, x, y, w, h) => {          // the least used so far, as long as it does not touch its own twin
      const touches = b => blocks.some(o => o[0] === b && x <= o[1] + o[3] && o[1] <= x + w && y <= o[2] + o[4] && o[2] <= y + h);
      const list = shuffle(kind).sort((a, b) => used(a) - used(b)), block = list.find(b => !touches(b)) || list[0];
      uses.set(block, used(block) + 1); blocks.push([block, x, y, w, h]);
    };
    for (const y of [0, 2]) {                    // each row starts and ends well out of sight, on both sides
      for (let x = -8 - any(6), kinds = []; x < 8;) {
        if (!kinds.length) kinds = shuffle([LONG, BOLD, BOLD, FLOWERS]);
        const kind = kinds.pop(), w = kind === BOLD ? 2 : 1;
        if (kind === FLOWERS) { add(kind, x, y, 1, 1); add(kind, x, y + 1, 1, 1); } else add(kind, x, y, w, 2);
        x += w;
      }
    }
  };
  const lay = ([block, x, y, w, h]) => {
    const X = v => Math.round(W / 2 + v * H / 4), Y = v => Math.round(v * H / 4);   // whole dots, so neighbours meet without a seam
    if (X(x + w) < 0 || X(x) > W) return;
    if (block[0].length) for (let i = 0; i < 16; i++) { const c = x + i % 4 / 2, r = y + (i >> 2) / 2; page.fillStyle = block[(i % 4 + (i >> 2)) % 2]; page.fillRect(X(c), Y(r), X(c + .5) - X(c), Y(r + .5) - Y(r)); }
    else page.drawImage(kit, block[0] + 1, block[1] + 1, w * 360 - 2, h * 360 - 2, X(x), Y(y), X(x + w) - X(x), Y(y + h) - Y(y));
  };

  /* ---------- stickers: six designs in three colours, each in a cell of 540 by 456 ---------- */
  const REACH = [.408, .395, .439, .398, .404, .31];   // how far each design stretches from its middle to its lower right, where it folds
  const SIZES = [.32, .32, .32, .32, .32, .4, .4, .4, .48, .48];   // mostly small, then medium, now and then large
  const done = [];
  let now = null, lift = 0, mouse = null, landing = null, frame = 0, pause = 0;
  const paste = (pen, { n }) => pen.drawImage(kit, n % 6 * 540 + 1, Math.floor(n / 6) * 456 + 1, 538, 454, -270, -228, 540, 456);
  const print = s => { const k = s.size * H / 540; page.setTransform(k, 0, 0, k, W / 2 + s.x * H, s.y * H); page.rotate(s.tilt); paste(page, s); };
  const redraw = () => { page.setTransform(1, 0, 0, 1, 0, 0); page.imageSmoothingQuality = 'high'; blocks.forEach(lay); done.forEach(print); };

  // the one in hand. lift goes from 0, flat, to 1, with its lower right corner folded back to its plain white underside
  const float = () => {
    const S = held.width, k = now.size * H / 540 * (1 + .012 * lift), fold = REACH[now.n % 6] * 540 - lift * 62;
    const half = far => {                        // the sticker up to the fold, or the far side of it turned over along the fold
      air.setTransform(k, 0, 0, k, S / 2, S / 2); air.rotate(now.tilt); air.save();
      if (far) air.transform(0, -1, -1, 0, fold * Math.SQRT2, fold * Math.SQRT2);
      air.beginPath(); air.rotate(Math.PI / 4); air.rect(far ? fold : fold - 2e3, -1e3, 2e3, 2e3); air.rotate(-Math.PI / 4); air.clip();
      far ? air.drawImage(back, -270, -228) : paste(air, now); air.restore();
    };
    air.setTransform(1, 0, 0, 1, 0, 0); air.clearRect(0, 0, S, S); air.imageSmoothingQuality = 'high';
    if (lift > .01) { half(false); half(true); } else { air.setTransform(k, 0, 0, k, S / 2, S / 2); air.rotate(now.tilt); paste(air, now); }
  };
  const move = (to, ms, then) => {
    const from = lift, begun = performance.now(); cancelAnimationFrame(frame);
    const step = t => { const q = ms ? Math.min(1, Math.max(0, (t - begun) / ms)) : 1; lift = from + (to - from) * (1 - (1 - q) ** 3); float(); if (q < 1) frame = requestAnimationFrame(step); else then?.(); };
    step(begun);
  };
  const show = at => {
    held.classList.toggle('on', !!at); tip.classList.toggle('on', !!at && !landing); if (!at) return;
    const s = held.width / dpr / 2, x = (W / 2 + at.x * H) / dpr, y = at.y * H / dpr; held.style.transform = `translate(${x - s}px, ${y - s}px)`;
    const corner = (REACH[now.n % 6] - .1) * now.size * H / dpr * Math.SQRT1_2 + 6, flip = x + corner > W / dpr - 120;   // the label tucks in where the corner folded away, or on the other side near the edge
    tip.style.transform = `translate(${x + (flip ? -corner : corner)}px, ${Math.min(y + corner, H / dpr - 30)}px)${flip ? ' translateX(-100%)' : ''}`;
  };
  const next = () => {
    clearTimeout(pause); pause = lift = 0;
    let n; do n = any(18); while (n % 6 === now?.n % 6);   // never one design twice running
    now = { n, size: SIZES[any(SIZES.length)], tilt: (Math.random() - .5) * .7 };
    back.width = 540; back.height = 456; under.translate(270, 228); paste(under, now); under.globalCompositeOperation = 'source-in'; under.fillStyle = '#fff'; under.fillRect(-270, -228, 540, 456);   // its underside
    held.width = held.height = Math.ceil(.66 * now.size * H + 2) * 2; held.style.width = held.style.height = held.width / dpr + 'px';
    show(mouse); move(1, 260 * quick);
  };
  const settle = () => {                         // it is on the page now
    if (!landing) return;
    cancelAnimationFrame(frame); done.push(landing); print(landing); landing = null; show(null); pause = setTimeout(next, 150);
  };

  /* ---------- the mouse ---------- */
  const follow = e => {
    const b = wall.getBoundingClientRect(); mouse = { x: (e.clientX - b.left - b.width / 2) / b.height, y: (e.clientY - b.top) / b.height };
    if (now && !landing && !pause) show(mouse);
  };
  wall.addEventListener('pointermove', follow);
  wall.addEventListener('pointerleave', () => { mouse = null; if (!landing) show(null); });
  wall.addEventListener('click', e => {
    if (!now) return;                            // the picture is not here yet
    settle(); if (pause) next();                 // clicked again before the last one was done
    if (e.detail) follow(e);
    landing = { ...now, ...(e.detail ? mouse : { x: (Math.random() - .5) * (W / H - .2), y: .1 + Math.random() * .8 }) };   // from the keyboard, it chooses its own spot
    show(landing); move(0, 170 * quick, settle);
  });
  reset.addEventListener('click', () => {
    if (!now) return;
    settle(); done.length = 0; patchwork(); redraw();
    reset.firstElementChild.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 450 * quick, easing: 'cubic-bezier(.3, .8, .2, 1)' });
  });

  new ResizeObserver(() => {
    dpr = Math.min(devicePixelRatio || 1, 2); const w = Math.round(wall.clientWidth * dpr), h = Math.round(wall.clientHeight * dpr);
    if (!w || w === W && h === H) return;
    W = stuck.width = w; H = stuck.height = h; redraw(); if (now && !landing) next();
  }).observe(wall);
  new IntersectionObserver((es, o) => {          // the picture is only fetched as the section comes near
    if (es[0].isIntersecting) { o.disconnect(); kit.onload = () => { patchwork(); redraw(); next(); }; kit.src = box.dataset.stamps; }
  }, { rootMargin: '900px 0px' }).observe(box);
})();
