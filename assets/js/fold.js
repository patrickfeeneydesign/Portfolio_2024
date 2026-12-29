/* Newspapers to handle.
   The Daily Metaverse (spec.html) is one sheet printed on both sides. The right half folds over the left, then the half
   underneath swings round from behind, so the sheet ends up open on its other side. The same move brings it back again.
   The New Tenant (newtennant.html, marked "book") has four pages on two leaves: the cover opens to the middle spread, the
   spread closes on the back page, and the closed paper turns over to show the cover again.
   The paper is a small mesh drawn with WebGL, so it can bend. Where the browser will not allow that (Safari, when the
   page is opened straight from a folder) the same fold is made from strips of the page turned with CSS.
   Only visitors who prefer less motion get a plain swap. */
(() => {
  const box = document.querySelector('[data-fold]');
  if (!box) return;
  const press = box.querySelector('.sheet'), paper = box.querySelector('.paper'), imgs = [...paper.querySelectorAll('img')];
  const names = imgs.map(i => i.dataset.side);
  const book = box.classList.contains('book'), up = book ? [[0], [1, 2], [3]] : [[0], [1]];   // which pictures each stop shows
  const words = ['open', 'close', 'flip'], next = () => (side + 1) % up.length;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let side = 0, busy = false, turn = null, waiting = false, showTip = () => {};

  const label = () => {
    box.dataset.side = side;
    press.setAttribute('aria-label', book ? `The New Tenant, ${names[up[side][0]]}. Press to ${['open it', 'close it on the back page', 'turn it over to the front page'][side]}`
      : `The Daily Metaverse, ${names[side]} side up. Fold it over to see ${names[1 - side]}`);
    imgs.forEach((img, i) => img.classList.toggle('up', up[side].includes(i)));
    if (book) document.querySelectorAll('.fold .word, .tip .word').forEach(w => { w.textContent = words[side]; });
  };
  label();
  press.addEventListener('click', () => { if (busy) return; if (turn) turn(); else if (still) { side = next(); label(); } else { waiting = true; prepare(); } });   // pressed before the paper is ready: it folds as soon as it is
  box.querySelector('.enlarge button').addEventListener('click', () => imgs[up[side][0]].dispatchEvent(new CustomEvent('enlarge', { bubbles: true, detail: imgs[up[side][1]] })));

  // the same small label as on the home page follows the pointer over the paper, and steps aside while it folds
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.append(box.querySelector('.turn').cloneNode(true), 'Click to '); tip.insertAdjacentHTML('beforeend', '<span class="word">flip</span>'); tip.setAttribute('aria-hidden', 'true'); document.body.append(tip); label();
    let x = -1, y = -1;
    const place = () => {
      const flip = x > innerWidth - 150;
      tip.classList.toggle('on', x >= 0 && !busy && paper.contains(document.elementFromPoint(x, y)));
      tip.style.transform = `translate(${x + (flip ? -14 : 14)}px, ${y + 18}px)${flip ? ' translateX(-100%)' : ''}`;
    };
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; place(); }, { passive: true });
    addEventListener('scroll', place, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { x = -1; place(); });
    showTip = place;
  }
  if (still) return;

  /* ---------- shared by both ways of drawing ---------- */
  let W, H, peel = 0, t = 0, hover = false, seen = false, raf = 0, last = 0, draw = () => {}, fit = () => {};
  const clamp = v => Math.min(1, Math.max(0, v));
  const ease = v => v < .5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2;
  const soft = v => v * v * (3 - 2 * v);
  const LONG = book ? 1400 : 2100, HALF = .64;          // the whole move in milliseconds, and the share of it each half takes

  const tick = now => {
    const dt = Math.min(50, now - last); last = now; raf = 0;
    if (busy) {
      t += dt / LONG;
      if (t >= 1) { t = 0; busy = false; side = next(); peel = 0; box.classList.remove('moving'); label(); showTip(); }
    }
    const peelTo = busy ? 0 : seen ? hover ? .62 : .46 : 0;
    peel += (peelTo - peel) * (1 - Math.exp(-dt / (busy ? 160 : 210)));
    if (Math.abs(peelTo - peel) < .001) peel = peelTo;
    draw();
    if (busy || peel !== peelTo) wake(now);
  };
  const wake = now => { if (raf) return; last = now || performance.now(); raf = requestAnimationFrame(tick); };

  /* The four-page paper, at this moment. Each leaf hangs from the fold: at 0 it lies on the right, at PI on the left.
     Closed, the paper sits in the middle of its space (and larger, on phones); open, the fold does.
     Lying on its front, the closed paper is drawn as one thick leaf with the back page on top and the cover underneath,
     so that its right hand corner lifts to show the cover, and it can be turned over from there. */
  let zoom = 1;
  const size = p => { W = p.width; zoom = +getComputedStyle(paper).getPropertyValue('--zoom') || 1; H = book ? p.height / zoom : p.height; };
  const pose4 = () => {
    const go = v => ease(clamp((t - (1 - v) * .07) / .93)), g = go(.5), w = W / 2;       // the lower corner leads, as a hand would pull it
    const a = v => side === 1 ? 1 : go(v), b = v => side === 1 ? go(v) : 0;   // in half turns
    const mid = g * Math.PI, m = ease(clamp(t));
    return {
      a, b, k: side === 0 ? zoom + (1 - zoom) * m : side === 1 ? 1 + (zoom - 1) * m : zoom,
      x: side === 0 ? (m - 1) * w / 2 : side === 1 ? m * w / 2 : -Math.cos(mid) * w / 2,
      z: side === 2 ? Math.sin(mid) * -.38 * w : 0,        // turning over, it spins about its own middle
      lag: side === 2 ? .4 : .95, front: side === 0,      // is the cover the upper of the two leaves?
      peelA: side === 1 ? 0 : peel, peelB: side === 1 ? peel : 0, fall: side === 1 ? g : 0
    };
  };

  /* ---------- drawn with WebGL ---------- */
  const mesh = pics => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;

    const VS = `#version 300 es
      in vec3 pos; in vec3 nor; in vec2 st;
      uniform vec2 size, mid; uniform float eye, lift;
      out vec3 n; out vec2 uv; out float px;
      void main() {
        float w = (eye - pos.z) / eye;
        gl_Position = vec4((pos.xy + mid * w) * 2. / size, (w - 1.) * 1.4 - lift * w, w);
        n = nor; uv = st; px = pos.x;
      }`;
    const FS = `#version 300 es
      precision highp float;
      in vec3 n; in vec2 uv; in float px;
      uniform sampler2D top, under; uniform float hand; uniform vec3 shadow; uniform vec4 cut; uniform float spine;
      out vec4 colour;
      void main() {
        bool face = (gl_FrontFacing ? 1. : -1.) * hand > 0.;
        vec2 a = vec2(cut.x + cut.y * uv.x, uv.y), b = vec2(cut.z + cut.w * uv.x, uv.y);   // cut: where in each picture this half begins, and which way it runs
        vec3 c = face ? texture(top, a, -.7).rgb : texture(under, b, -.7).rgb;
        vec3 m = normalize(n); if (m.z < 0.) m = -m;
        float light = m.z - m.x * .42 + m.y * .16;                       // from the upper left; exactly 1 when flat
        float shade = clamp(1. + (light - 1.) * .34, .66, 1.03);
        shade *= 1. - shadow.z * smoothstep(shadow.x - shadow.y, shadow.x + shadow.y * .3, px); // the shadow of the half coming down
        shade *= 1. - .1 * exp(-abs(uv.x - spine) * 34.);                // separate pages meet in a soft crease; the other paper has its own in the picture
        colour = vec4(c * mix(vec3(shade), vec3(1.), vec3(.1, .02, .06)), 1.);   // shadows stay a little warm, never plain grey
      }`;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const u = Object.fromEntries(['size', 'mid', 'eye', 'lift', 'top', 'under', 'hand', 'shadow', 'cut', 'spine'].map(n => [n, gl.getUniformLocation(prog, n)]));

    // the mesh: columns run out from the crease, rows run from top to bottom
    const COLS = 44, ROWS = 40, N = (COLS + 1) * (ROWS + 1);
    const P = new Float32Array(N * 3), M = new Float32Array(N * 3), T = new Float32Array(N * 2), I = new Uint16Array(COLS * ROWS * 6);
    for (let r = 0, k = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) { T[k++] = c / COLS; T[k++] = r / ROWS; }
    for (let r = 0, k = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const a = r * (COLS + 1) + c, b = a + COLS + 1; I.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
    const buffer = (name, size) => { const b = gl.createBuffer(), at = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); return b; };
    const bp = buffer('pos', 3), bn = buffer('nor', 3); buffer('st', 2);
    gl.bufferData(gl.ARRAY_BUFFER, T, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);

    /* Lay out one half. start is its angle before the move (0 on the right, PI on the left), turned(v) how much of a half
       turn the row at height v has made. The free edge trails behind the crease. A negative curl rolls the corner the other way. */
    const shape = (start, turned, curl, { lag: bow = .95, k = 1, x = 0, z: up = 0 } = {}) => {
      const w = W / 2, ds = w / COLS, reach = Math.abs(curl) * w * .62, R = w * .085, q = Math.SQRT1_2, way = Math.sign(curl) || 1;
      for (let r = 0; r <= ROWS; r++) {
        const v = r / ROWS, go = turned(v);
        const base = start + go * Math.PI, lag = Math.sin(go * Math.PI) * bow;
        for (let c = 0; c <= COLS; c++) {
          // the corner rolls up around a slanted cylinder
          let s = c * ds, y = v * H, z = 0;
          const d = (s - w) * q + (y - H) * q + reach;
          if (d > 0) {
            const turn = d / R, k = turn < Math.PI ? R * Math.sin(turn) : Math.PI * R - d;
            z = turn < Math.PI ? R * (1 - Math.cos(turn)) : 2 * R;
            s += (k - d) * q; y += (k - d) * q;
          }
          // the bend along the page: a circular arc, so the paper never stretches
          const bend = -lag / w, a = base + bend * s, i = (r * (COLS + 1) + c) * 3;
          const x0 = Math.abs(bend) < 1e-7 ? Math.cos(base) * s : (Math.sin(a) - Math.sin(base)) / bend;
          const z0 = Math.abs(bend) < 1e-7 ? Math.sin(base) * s : (Math.cos(base) - Math.cos(a)) / bend;
          P[i] = (x0 - Math.sin(a) * z * way + x) * k; P[i + 1] = (H / 2 - y) * k; P[i + 2] = (z0 + Math.cos(a) * z * way + up) * k;
        }
      }
      for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
        const at = (rr, cc) => (rr * (COLS + 1) + cc) * 3, i = at(r, c);
        const l = at(r, Math.max(0, c - 1)), e = at(r, Math.min(COLS, c + 1)), o = at(Math.max(0, r - 1), c), d = at(Math.min(ROWS, r + 1), c);
        const ax = P[e] - P[l], ay = P[e + 1] - P[l + 1], az = P[e + 2] - P[l + 2], bx = P[o] - P[d], by = P[o + 1] - P[d + 1], bz = P[o + 2] - P[d + 2];
        M[i] = ay * bz - az * by; M[i + 1] = az * bx - ax * bz; M[i + 2] = ax * by - ay * bx;
      }
    };

    const paint = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const half = (start, turned, curl, hand, lift, cast, top, under, cut, how, spine = 9) => {   // spine: which edge is the fold, 0 or 1; 9 is neither
        shape(start, turned, curl, how);
        gl.uniform1i(u.top, top); gl.uniform1i(u.under, under); gl.uniform4fv(u.cut, cut); gl.uniform1f(u.spine, spine);
        gl.uniform1f(u.hand, hand); gl.uniform1f(u.lift, lift); gl.uniform3fv(u.shadow, cast);
        gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, M, gl.DYNAMIC_DRAW);
        gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
      };
      const falling = (over, k = 1) => [Math.cos(over * Math.PI) * W / 2 * k, (Math.sin(over * Math.PI) * W * .35 + 12) * k, .34 * soft(clamp((over - .5) * 4)) * soft(clamp((1 - over) * 5))];
      const none = [0, 1, 0];
      if (book) {                               // a page fills its own picture, and the page behind it reads from the other edge
        const p = pose4(), cut = [0, 1, 1, -1]; gl.uniform2f(u.mid, midX, midY);
        const turn = f => v => f(v) - base(f), base = f => Math.floor(f(0) + .001), leaf = (f, curl, lift, cast, top, under) => half(base(f) * Math.PI, turn(f), curl, 1, lift, cast, top, under, cut, p, side === 2 ? 1 : 0);
        if (side === 2) { leaf(p.a, p.peelA, 0, none, 3, 0); return; }
        leaf(p.a, p.peelA, p.front ? .002 : 0, falling(p.fall, p.k), 0, 1);
        leaf(p.b, p.peelB, p.front ? 0 : .002, none, 2, 3);
        return;
      }
      const over = ease(clamp(t / HALF)), out = ease(clamp((t - 1 + HALF) / HALF));
      gl.uniform2f(u.mid, midX + (over - out) * W / 4, midY);  // while it is folded in half, it stays in the middle
      const from = delay => v => ease(clamp((t - delay - (1 - v) * .055) / (HALF - .055)));   // the lower corner goes first, the way a hand would pull it
      // each half shows one page on top and, on its back, the page beside it on the other side of the sheet
      half(0, from(0), peel, 1, .002, none, side, 1 - side, [.5, .5, .5, -.5]);
      half(Math.PI, from(1 - HALF), 0, -1, 0, falling(over), side, 1 - side, [.5, -.5, .5, .5]);
    };

    let midX = 0, midY = 0;
    const measure = () => {
      const b = canvas.getBoundingClientRect(), p = paper.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      if (!b.width || !p.width) return;
      canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr);
      size(p);
      midX = p.left + W / 2 - b.left - b.width / 2; midY = b.top + b.height / 2 - p.top - p.height / 2;
      gl.uniform2f(u.size, b.width, b.height); gl.uniform1f(u.eye, W * 2.1);
      paint();
    };

    try {
      pics.forEach((img, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);   // refused for pages opened from a folder
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      });
    } catch { return false; }
    box.append(canvas);
    draw = paint; fit = measure;
    canvas.addEventListener('webglcontextlost', () => { canvas.remove(); strips(pics); fit(); });
    return true;
  };

  /* ---------- drawn with CSS ---------- */
  const strips = pics => {
    const COUNT = 14, stage = document.createElement('span'), sheet = document.createElement('span');
    stage.className = 'strips3d'; stage.setAttribute('aria-hidden', 'true'); stage.append(sheet);
    // each half is a chain of strips, every one hinged on the one before, printed on both faces
    const chain = () => {
      let on = sheet; const list = [];
      for (let i = 0; i < COUNT; i++) { const s = document.createElement('i'), a = document.createElement('b'), b = document.createElement('b'); b.className = 'back'; s.append(a, b); on.append(s); on = s; list.push([s, a, b]); }
      return list;
    };
    const A = chain(), B = chain();
    let ds = 1, shown = -1;
    const crease = way => `linear-gradient(${way}deg, #3a282e1c, #3a282e08 4%, transparent 8%)`;
    const print = () => {
      shown = side;
      if (book) {
        const over = side === 2;   // lying on its front: one leaf, the back page with the cover beneath
        [[A, over ? [3, 0] : [0, 1]], [B, [2, 3]]].forEach(([half, [n, m]]) => half.forEach(([, a, b], i) => {
          a.style.backgroundImage = `${crease(over ? 270 : 90)}, url("${pics[n].src}")`; b.style.backgroundImage = `${crease(over ? 90 : 270)}, url("${pics[m].src}")`;
          a.style.backgroundPosition = `${-i * ds}px 0`; b.style.backgroundPosition = `${-W / 2 + (i + 1) * ds}px 0`;
        }));
        B[0][0].style.visibility = over ? 'hidden' : ''; return;
      }
      // A: the page on the right, backed by the next left page. B: the next right page, backed by the page on the left
      [[A, side, 1 - side], [B, 1 - side, side]].forEach(([half, front, back]) => half.forEach(([, a, b], i) => {
        a.style.backgroundImage = `url("${pics[front].src}")`; b.style.backgroundImage = `url("${pics[back].src}")`;
        a.style.backgroundPosition = `${-W / 2 - i * ds}px 0`; b.style.backgroundPosition = `${-W / 2 + (i + 1) * ds}px 0`;
      }));
    };
    const pose = (half, from, go, curl, bow = .95, above = 0) => {
      const lag = Math.sin(go * Math.PI) * bow; let angle = from + go * Math.PI;
      half.forEach(([s, a, b], i) => {
        const more = i ? -lag / COUNT + curl * (i / COUNT) ** 3 * .34 : 0;
        angle += more;
        s.style.transform = `${!i && above ? `translateZ(${above}px) ` : ''}rotateY(${-(i ? more : angle)}rad)`;
        const face = Math.cos(angle) >= 0, nx = -Math.sin(angle) * (face ? 1 : -1), light = Math.abs(Math.cos(angle)) - nx * .42;
        (face ? a : b).style.filter = `brightness(${Math.min(1.02, Math.max(.7, 1 + (light - 1) * .34))})`;
      });
    };
    draw = () => {
      if (shown !== side) print();
      if (book) {
        const p = pose4(), part = f => { const n = f(.5), whole = Math.floor(f(0) + .001); return [whole * Math.PI, n - whole]; };
        sheet.style.transform = `scale(${p.k}) translate3d(${p.x}px, 0, ${p.z}px)`;
        pose(A, ...part(p.a), p.peelA, p.lag, p.front ? .7 : -.7); pose(B, ...part(p.b), p.peelB, p.lag, p.front ? -.7 : .7);
        return;
      }
      const over = ease(clamp(t / HALF)), out = ease(clamp((t - 1 + HALF) / HALF));
      sheet.style.transform = `translateX(${(over - out) * W / 4}px)`;
      pose(A, 0, over, peel); pose(B, Math.PI, out, 0);
    };
    fit = () => {
      const p = paper.getBoundingClientRect(); if (!p.width) return;
      size(p); ds = W / 2 / COUNT; shown = -1;
      stage.style.perspective = W * 2.1 + 'px'; stage.style.setProperty('--ds', ds + 'px'); stage.style.setProperty('--size', `${book ? W / 2 : W}px ${H}px`); stage.style.setProperty('--tall', H + 'px');
      draw();
    };
    paper.append(stage);
  };

  /* ---------- getting ready ---------- */
  const start = pics => {
    if (!mesh(pics)) strips(pics);
    fit();
    box.classList.add('live');
    new ResizeObserver(() => fit()).observe(box);   // `fit` can change, so it is looked up each time
    turn = () => { busy = true; t = 0; box.dataset.side = next(); box.classList.add('moving'); showTip(); wake(); };
    press.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; wake(); } });
    press.addEventListener('pointerleave', () => { hover = false; wake(); });
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { seen = true; wake(); o.disconnect(); } }, { threshold: .6 }).observe(paper);
    if (waiting) turn();
  };
  let ready = false;
  function prepare() {
    if (ready) return;
    ready = true;
    imgs.forEach(i => { i.loading = 'eager'; });
    Promise.all(imgs.map(async i => {
      if (!i.complete) await new Promise(done => { i.onload = i.onerror = done; });
      const full = new Image();            // read again on its own: a picture chosen from a srcset reports its shown size, not its real one
      full.src = i.currentSrc || i.src; await full.decode();
      return full;
    })).then(start, () => { ready = false; });
  }
  // the pictures are fetched, and the paper made, shortly before it scrolls into view
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); prepare(); } }, { rootMargin: '900px 0px' }).observe(box);
})();
