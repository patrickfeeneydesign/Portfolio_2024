/* Summer Fête stickers, anywhere on the page. The pointer is a random sticker: it unrolls into the hand until one corner is left
   folded, glides after the mouse, and a click presses it flat. Then another unrolls. Reset peels them all off.
   The artwork is one picture (kit.webp): six designs in three colours, each in a cell of 540 by 456. Each one is
   a plain element showing its cell, so all of them are equally crisp and cost next to nothing however many there are.
   For a mouse on a wide screen only: anywhere else nothing happens and nothing is downloaded. */
(() => {
  const fits = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
  if (!fits.matches) return;
  const make = (tag, name) => { const el = document.createElement(tag); el.className = name; el.setAttribute('aria-hidden', 'true'); document.body.append(el); return el; };
  const layer = make('div', 'stuck'), held = make('div', 'held'), tip = make('div', 'tip'), kit = new Image(); tip.textContent = 'Click to stick';
  const [front, flap] = [0, 0].map(() => held.appendChild(document.createElement('i')));   // the sticker, and the part folded over with its white underside showing
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const REACH = [.408, .395, .439, .398, .404, .31];   // how far each design stretches from its middle to its lower right, where it folds
  const POT = [...Array(18).keys()].flatMap(n => Array(n > 11 ? 1 : n > 6 && n < 11 ? 3 : 2).fill(n));   // what is drawn from: pink (7 to 10) half as often again as blue and red, green (12 to 17) half as often
  let now = null, lift = 0, mouse = null, spot = null, sway = 0, landing = null, frame = 0, glide = 0, last = 0, pause = 0;
  const rolled = () => REACH[now.n % 6] * 18 + .5;   // how far it is folded when rolled up out of sight; 1 leaves just the corner, 0 is flat

  const show = (el, { n, wide }) => { el.style.width = wide + 'px'; el.style.background = `url("${kit.src}") ${n % 6 * 20}% ${Math.floor(n / 6) * 50}% / 600% 300%`; };

  /* ---------- the ones stuck down: each remembers what it is on, so it stays there if the window changes ---------- */
  const done = [];
  const place = s => { const b = s.on.getBoundingClientRect(); s.el.style.left = b.left + scrollX + s.x * b.width + 'px'; s.el.style.top = b.top + scrollY + s.y * b.height + 'px'; };
  const print = s => { s.el = document.createElement('i'); show(s.el, s); s.el.style.rotate = s.tilt + 'rad'; layer.append(s.el); done.push(s); place(s); };
  new ResizeObserver(() => done.forEach(place)).observe(document.body);
  const peel = document.querySelector('.peel'), reset = peel.querySelector('button'); peel.hidden = false;
  reset.addEventListener('click', () => {
    settle(); reset.firstElementChild.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 450 * quick, easing: 'cubic-bezier(.3, .8, .2, 1)' });
    done.splice(0).forEach(({ el }) => {         // each comes away from its lower right, no two quite together
      el.animate({ clipPath: ['polygon(0 0, 200% 0, 0 200%)', 'polygon(0 0, 0 0, 0 0)'] }, { duration: 340 * quick, delay: Math.random() * 160 * quick, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }).onfinish = () => el.remove();
    });
  });

  /* ---------- the one in hand, folded over from the lower right by as much as lift says ---------- */
  const float = () => {
    const w = now.wide, fold = (REACH[now.n % 6] - lift * .115) * w;                    // how far from the middle the crease is
    const up = lift > .01, curl = up ? Math.min(1, .4 * (rolled() - lift) / lift) : 0;   // the more of it is rolled up, the tighter the curl
    const c = w * (.5 + 228 / 540) + fold * Math.SQRT2, crease = `${c + w}px ${-w}px, ${-w}px ${c + w}px`;   // it runs from the upper right to the lower left
    front.style.clipPath = up ? `polygon(${crease}, ${-w}px ${-w}px)` : 'none'; flap.style.clipPath = `polygon(${crease}, ${3 * w}px ${3 * w}px)`;
    flap.style.transform = `rotate(45deg) translateX(${fold}px) scaleX(${-curl}) translateX(${-fold}px) rotate(-45deg)`; held.style.scale = 1 + .012 * lift;
  };
  const move = (to, ms, then, ease = q => 1 - (1 - q) ** 4) => {
    const from = lift, begun = performance.now(); cancelAnimationFrame(frame);
    const step = t => { const q = ms ? Math.min(1, Math.max(0, (t - begun) / ms)) : 1; lift = from + (to - from) * ease(q); float(); if (q < 1) frame = requestAnimationFrame(step); else then?.(); };
    step(begun);
  };
  const put = () => {
    const { x, y } = spot; held.style.translate = `${x}px ${y}px`; held.style.rotate = now.tilt + sway + 'rad';
    const corner = (REACH[now.n % 6] - .1) * now.wide * Math.SQRT1_2 + 6, flip = x + corner > innerWidth - 120;   // the label tucks in where the corner folded away, or on the other side near the edge
    tip.style.transform = `translate(${x + (flip ? -corner : corner)}px, ${Math.min(y + corner, innerHeight - 30)}px)${flip ? ' translateX(-100%)' : ''}`;
  };
  const chase = t => {                           // it trails the mouse a little, and leans into the way it is going
    const dt = Math.min(40, Math.max(1, t - last)), near = 1 - Math.exp(-dt / 50), x = (mouse.x - spot.x) * near, y = (mouse.y - spot.y) * near; last = t; glide = 0;
    spot = { x: spot.x + x, y: spot.y + y }; sway += (Math.max(-.16, Math.min(.16, x / dt * .08)) - sway) * (1 - Math.exp(-dt / 110)); put();
    if (Math.abs(x) + Math.abs(y) > .1 || Math.abs(sway) > 1e-3) run();
  };
  const run = () => { if (!glide) glide = requestAnimationFrame(chase); };
  const arrive = () => { spot = { ...mouse }; sway = 0; put(); tip.classList.add('on'); move(1, 760 * quick); };
  const leave = () => { cancelAnimationFrame(glide); glide = 0; tip.classList.remove('on'); move(rolled(), 300 * quick, null, q => q * q * (3 - 2 * q)); };
  const next = () => {
    clearTimeout(pause); pause = 0;
    let n; do n = POT[Math.floor(Math.random() * POT.length)]; while (n % 6 === now?.n % 6);   // never one design twice running
    now = { n, wide: Math.round((.14 + .095 * Math.random()) * Math.min(900, Math.max(460, innerHeight - 130))), tilt: (Math.random() - .5) * .7 }; lift = rolled();
    show(front, now); show(flap, now); float(); held.hidden = false;
    if (mouse) arrive();
  };
  const settle = () => {                         // it is on the page now
    if (!landing) return;
    cancelAnimationFrame(frame); print(landing); landing = null; held.hidden = true; pause = setTimeout(next, 170);
  };

  /* ---------- the mouse. Links keep the ordinary pointer, with plenty of room round the menu, Previous, Next and Reset ---------- */
  const bar = document.querySelector('.bar'), hops = [...document.querySelectorAll('.hop a')];
  const free = (x, y, el) => fits.matches && el?.closest && !el.closest('a, button, dialog, .bar, .foot, .peel') && y > bar.getBoundingClientRect().bottom + 70
    && hops.every(a => { const b = a.getBoundingClientRect(); return Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) > 120; });
  const track = (x, y, el) => {
    const was = mouse; mouse = free(x, y, el) ? { x, y } : null;
    document.documentElement.classList.toggle('sticking', !!(now && mouse));
    if (!now || landing || pause) return;
    if (mouse && was) { if (!glide) last = performance.now(); run(); } else if (mouse) arrive(); else if (was) leave();
  };
  let at = null;                                 // where the mouse was last seen, for when the page moves under it
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { at = [e.clientX, e.clientY]; track(...at, e.target); } });
  document.documentElement.addEventListener('pointerleave', () => { at = null; track(0, 0, null); });
  addEventListener('scroll', () => {
    if (landing) { spot.y = landing.top - scrollY; put(); }   // it goes with the page once it is pressed
    if (at) track(...at, document.elementFromPoint(...at));
  }, { passive: true });
  addEventListener('mousedown', e => { if (now && mouse && !e.button) e.preventDefault(); });   // no words selected, no picture dragged
  addEventListener('click', e => {
    if (!now || !mouse || !e.detail) return;     // from the keyboard, pictures still open
    e.preventDefault(); e.stopPropagation(); settle(); if (pause) next();   // clicked again before the last one was done
    cancelAnimationFrame(glide); glide = 0; spot = { x: e.clientX, y: e.clientY };
    const on = e.target.closest('main > *') || document.body, b = on.getBoundingClientRect();
    landing = { ...now, tilt: now.tilt + sway, on, x: (spot.x - b.left) / b.width, y: (spot.y - b.top) / b.height, top: spot.y + scrollY };
    put(); tip.classList.remove('on'); move(0, 200 * quick, settle);
  }, true);

  kit.onload = () => { next(); if (at) track(...at, document.elementFromPoint(...at)); };
  addEventListener('load', () => { kit.src = document.body.dataset.stamps; });
})();
