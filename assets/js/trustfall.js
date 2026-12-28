/* Trust Fall, playable. The whole game is drawn from code with WebGL: no 3D file, no library and nothing to download but this script.
   Four pillars hold the marbles up. Press one of the four buttons and every stick of that kind comes out; whatever it was holding falls.
   The model itself is only to look at: it turns as the page scrolls.
   In order below: the sizes, the nest of sticks, the physics, the shapes, the light, the drawing, and the buttons. */
(() => {
  const box = document.querySelector('[data-trustfall]');
  if (!box) return;
  const canvas = box.querySelector('canvas'), spot = box.querySelector('.spot');   // the drawing covers the whole block; the game stands in the spot
  const gl = canvas.getContext('webgl2');
  if (!gl) return;                          // the block stays hidden
  box.hidden = false;

  /* ---------- sizes, measured off the real thing: the cage is 1 from its middle to its wall, and the seat is at height 0 ---------- */
  const TURN = 2 * Math.PI, GOLDEN = 2.39996;
  const FLOOR = -2, LOW = .34, TOP = 4.1, SEAT = 1.09, POST = 1.1, BARS = 30, RINGS = 20, GAP = (TOP - LOW) / RINGS, MAT = 2.15;
  const BALL = .155, ROD = .021, SHAFT = 2.62, GRIP = .7, THICK = .066;
  const FIRST = 9, LAST = 13, HELD = LOW + GAP * (FIRST - 2);   // the rows of the cage the sticks go through; a marble above HELD is still held up
  const POSTS = [14, 166, 236, 304].map(d => d * Math.PI / 180);
  const KINDS = ['Ethics', 'Transparency', 'Data Protection', 'Inclusivity'], TINT = ['#00c985', '#8a45d6', '#8fe8d3', '#6f9df5'];
  // one arrangement, and one way of sharing its sticks among the four kinds, picked from hundreds for how evenly the marbles fall
  const ARRANGEMENT = 137, SHARE = '3213002332221113101030312002', TIPPED = 52;

  /* ---------- small vector help ---------- */
  const V = (x = 0, y = 0, z = 0) => ({ x, y, z }), add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k), times = (a, k) => V(a.x * k, a.y * k, a.z * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const len = a => Math.hypot(a.x, a.y, a.z), unit = a => { const l = len(a) || 1; return V(a.x / l, a.y / l, a.z / l); }, xyz = a => [a.x, a.y, a.z];
  const round = a => V(Math.cos(a), 0, Math.sin(a));   // the direction at angle a, seen from above
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let seed = ARRANGEMENT;                   // chance that comes out the same every time
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- the nest: every stick goes in through one gap in the wire and out through another ---------- */
  const apart = (p, u, q, v) => {           // the shortest distance between two straight pieces, p to p+u and q to q+v
    const w = add(p, q, -1), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), D = a * c - b * b;
    let s = D > 1e-6 ? clamp((b * e - c * d) / D) : 0, t = clamp((b * s + e) / c); s = clamp((b * t - d) / a);
    return len(add(add(w, u, s), v, -t));
  };
  const buildNest = () => {
    const nest = [], holes = [];
    for (let x = -.9; x < .95; x += .1) for (let z = -.9; z < .95; z += .1) if (x * x + z * z < .8) holes.push({ x, z, n: 0 });
    const cell = (i, j) => { const p = round((i + .5 + (rnd() - .5) * .55) / BARS * TURN); p.y = LOW + (j + .5 + (rnd() - .5) * .6) * GAP; return p; };
    const free = i => POSTS.every(p => { const a = (i + .5) / BARS * TURN - p; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > .17; });
    const shuts = (s, h) => Math.abs((h.x - s.home.x) * s.a.z - (h.z - s.home.z) * s.a.x) / Math.hypot(s.a.x, s.a.z) < BALL * .62;
    for (const kind of SHARE) {             // each new stick is the best of a handful: the one that closes most of the holes a marble could still slip through
      let best = null, most = -1;
      for (let tries = 0, good = 0; tries < 700 && good < 16; tries++) {
        const i = Math.floor(rnd() * BARS), o = (i + BARS / 2 + Math.round((rnd() - .5) * 13) + BARS) % BARS;
        if (!free(i) || !free(o)) continue;
        const j = FIRST + Math.floor(rnd() * (LAST - FIRST + 1)), inn = cell(i, j), out = cell(o, clamp(j + Math.round((rnd() - .5) * 2.4), FIRST, LAST));
        const across = add(inn, out, -1), a = unit(across), home = add(inn, a, .14 + rnd() * .16), tip = add(home, a, -SHAFT), shaft = times(a, SHAFT), grip = times(a, GRIP), whole = times(a, SHAFT + GRIP);
        if (nest.some(s => apart(tip, whole, s.tip, s.whole) < .043 || apart(home, grip, s.home, s.grip) < .138 || apart(home, grip, s.tip, s.shaft) < .09 || apart(tip, shaft, s.home, s.grip) < .09)) continue;
        good++;
        const s = { kind: +kind, a, home, join: home, tip, shaft, grip, whole, reach: len(across) + .3, out: 0, want: 0, move: 0, wait: 0, state: 'in', fade: 1, up: V(0, 1, 0) };
        const worth = holes.reduce((t, h) => t + (shuts(s, h) ? 1 / (1 + h.n * h.n * 3) : 0), 0);
        if (worth > most) { most = worth; best = s; }
      }
      if (!best) break;
      nest.push(best); for (const h of holes) if (shuts(best, h)) h.n++;
    }
    return nest;
  };

  /* ---------- physics: many tiny steps; anything overlapping is pushed apart, and speed is what the push leaves ---------- */
  const STEPS = 8, H = 1 / 60 / STEPS, PULL = 17, SPEED = 8;   // PULL is gravity, SPEED how fast a stick slides out
  let nest = [], sticks = [], mix = [], balls = [], clock = 0, calm = 0;
  const hits = [];
  const touch = (b, nx, ny, nz, deep, grip, bounce, mx = 0, my = 0, mz = 0) => {   // push b out along n, then hold it back by friction against a surface that moved by m
    const p = b.p, q = b.q; if (ny > .15) b.met = true;
    p.x += nx * deep; p.y += ny * deep; p.z += nz * deep;
    let tx = p.x - q.x - mx, ty = p.y - q.y - my, tz = p.z - q.z - mz; const n = tx * nx + ty * ny + tz * nz;
    tx -= nx * n; ty -= ny * n; tz -= nz * n;
    const t = Math.hypot(tx, ty, tz); if (t > 1e-9) { const k = Math.min(1, grip * deep / t); p.x -= tx * k; p.y -= ty * k; p.z -= tz * k; }
    const vn = b.v.x * nx + b.v.y * ny + b.v.z * nz; if (vn < -.7) hits.push([b, nx, ny, nz, -vn * bounce]);
  };
  const ringHit = (b, R, y, r, grip) => {   // against a hoop of radius R lying at height y
    const p = b.p, d = Math.hypot(p.x, p.z) || 1e-6, x = p.x - p.x / d * R, h = p.y - y, z = p.z - p.z / d * R, l = Math.hypot(x, h, z);
    if (l < r + BALL && l > 1e-6) touch(b, x / l, h / l, z / l, r + BALL - l, grip, .3);
  };
  const step = () => {                      // returns the speed of the fastest marble
    hits.length = 0;
    for (const s of sticks) {
      if (s.state === 'free') rod(s);
      if (s.state !== 'in') continue;
      if (s.wait > 0) { s.wait -= H; continue; }
      s.move = Math.min(s.want - s.out, SPEED * H); s.out += s.move;      // slide out along its own line
      s.join = add(s.home, s.a, s.out); s.tip = add(s.join, s.a, -SHAFT);
      if (s.out > s.reach) loosen(s);
    }
    const live = balls.filter(b => b.on);
    for (const b of live) {
      const { p, q, v } = b; v.y -= PULL * H; q.x = p.x; q.y = p.y; q.z = p.z; b.met = b.flat = false;
      p.x += v.x * H; p.y += v.y * H; p.z += v.z * H;
    }
    live.forEach((a, i) => { for (let j = i + 1; j < live.length; j++) {
      const b = live[j], x = b.p.x - a.p.x, y = b.p.y - a.p.y, z = b.p.z - a.p.z, d2 = x * x + y * y + z * z;
      if (d2 > 4 * BALL * BALL || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), deep = (2 * BALL - d) / 2;
      touch(b, x / d, y / d, z / d, deep, .05, .3); touch(a, -x / d, -y / d, -z / d, deep, .05, .3);
    } });
    for (const b of live) {
      const p = b.p;
      if (p.y >= HELD) for (const s of sticks) {
        if (s.state !== 'in') continue;
        const wx = p.x - s.tip.x, wy = p.y - s.tip.y, wz = p.z - s.tip.z, t = clamp(wx * s.a.x + wy * s.a.y + wz * s.a.z, 0, SHAFT + GRIP);
        const x = wx - s.a.x * t, y = wy - s.a.y * t, z = wz - s.a.z * t, d = Math.hypot(x, y, z);
        if (d < BALL + ROD && d > 1e-6) touch(b, x / d, y / d, z / d, BALL + ROD - d, .12, .28, s.a.x * s.move, s.a.y * s.move, s.a.z * s.move);
      }
      const r = Math.hypot(p.x, p.z) || 1e-6, nx = p.x / r, nz = p.z / r, wall = 1 - BALL - .012;
      if (p.y >= LOW && p.y < TOP + .9) { if (r > wall && Math.hypot(b.q.x, b.q.z) <= 1) touch(b, -nx, 0, -nz, r - wall, .08, .35); }
      else if (p.y < LOW && p.y > 0) ringHit(b, 1, LOW, .015, .1);
      for (const a of POSTS) { const x = p.x - Math.cos(a) * POST, z = p.z - Math.sin(a) * POST, d = Math.hypot(x, z); if (d < BALL + .08 && d > 1e-6) touch(b, x / d, 0, z / d, BALL + .08 - d, .1, .3); }
      if (p.y > -.06 && p.y < BALL && r < SEAT) { touch(b, 0, 1, 0, BALL - p.y, .03, .38); b.flat = true; }
      else if (r >= SEAT && p.y > -.3) ringHit(b, SEAT - .02, -.02, .02, .05);
      if (p.y < FLOOR + BALL * 2 && r > MAT - BALL) touch(b, -nx, 0, -nz, r - MAT + BALL, .05, .3);     // the mat keeps them in
      if (p.y < FLOOR + BALL) { touch(b, 0, 1, 0, FLOOR + BALL - p.y, .03, .42); b.flat = true; }
    }
    for (const { p, q, v, flat } of live) { const k = flat ? 1 - 2.6 * H : 1 - .12 * H; v.x = (p.x - q.x) / H * k; v.y = (p.y - q.y) / H; v.z = (p.z - q.z) / H * k; }
    for (const [{ v }, x, y, z, up] of hits) { const k = up - (v.x * x + v.y * y + v.z * z); if (k > 0) { v.x += x * k; v.y += y * k; v.z += z * k; } }
    let fastest = 0;
    for (const { p, q, v, met } of live) {
      const s = len(v); if (s > 9) { const k = 9 / s; v.x *= k; v.y *= k; v.z *= k; }
      if (met && s < .045) { p.x = q.x; p.y = q.y; p.z = q.z; v.x = v.y = v.z = 0; } else fastest = Math.max(fastest, s);   // a marble this slow, and with something under it, is at rest
    }
    return fastest;
  };

  /* a stick that has come out is two weights on a bar, dropping to the floor */
  const loosen = s => { s.state = 'free'; s.A = add(s.join, s.a, GRIP); s.B = s.tip; s.vA = times(add(s.a, V(0, .3)), 1.2); s.vB = times(s.a, 1.2); s.rest = 0; };
  const rod = s => {
    const a0 = { ...s.A }, b0 = { ...s.B };
    s.vA.y -= PULL * H; s.vB.y -= PULL * H; s.A = add(s.A, s.vA, H); s.B = add(s.B, s.vB, H);
    for (let i = 0; i < 3; i++) {
      const d = add(s.B, s.A, -1), l = len(d) || 1, k = (l - SHAFT - GRIP) / l / 2; s.A = add(s.A, d, k); s.B = add(s.B, d, -k);
      for (const [p, q, h] of [[s.A, a0, THICK], [s.B, b0, ROD]]) if (p.y < FLOOR + h) { p.y = FLOOR + h; p.x += (q.x - p.x) * .3; p.z += (q.z - p.z) * .3; }
      for (const p of [s.B, times(add(s.A, s.B), .5)]) {               // it slides off the frame, never through it
        const r = Math.hypot(p.x, p.z) || 1, k = Math.min(.0016, 1.44 - r) / r;
        if (k > 0) for (const q of [s.A, s.B, a0, b0]) { q.x += p.x * k; q.z += p.z * k; }
      }
    }
    for (const [v, p, q] of [['vA', s.A, a0], ['vB', s.B, b0]]) { const n = times(add(p, q, -1), 1 / H); s[v] = times(n, Math.min(1, 9 / len(n))); }
    s.a = unit(add(s.A, s.B, -1)); s.join = add(s.A, s.a, -GRIP);
    s.rest = len(s.vA) + len(s.vB) < .15 ? s.rest + 1 : 0; if (s.rest > 12) s.state = 'down';
  };

  /* ---------- shapes: [place 3, facing 3, position on the surface 2, kind of surface, piece] ---------- */
  const OAK = 0, METAL = 1, PRINT = 2, GLASS = 3, LABEL = 4, PLY = 5, SHADE = 6, PAINT = 7;
  const shape = fine => {                   // some are made twice: finely to be seen, simply to cast shadows
    const v = [], ix = []; let n = 0;
    return {
      v, ix, fine, piece: 0,
      get n() { return n; },
      put(p, facing, m, u = [0, 0]) { v.push(...p, ...facing, ...u, m, this.piece); return n++; },
      strip(k, w, h) { for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const q = k + i * (w + 1) + j; ix.push(q, q + 1, q + w + 1, q + 1, q + w + 2, q + w + 1); } }
    };
  };
  const quad = (g, corners, facing, m, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) => { const k = g.n; corners.forEach((p, i) => g.put(xyz(p), facing, m, uv[i])); g.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  // a bar from a to b with softly rounded edges: w wide along `side`, d deep
  const bar = (g, a, b, side, w, d, soft, cap = PLY) => {
    const along = add(b, a, -1), L = len(along), y = unit(along), z = cross(side, y), rim = [], k = g.n; g.piece++;
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => { for (let i = 0; i <= 3; i++) { const t = (q + i / 3) * Math.PI / 2, c = Math.cos(t), s = Math.sin(t); rim.push([sx * (w / 2 - soft) + c * soft, sz * (d / 2 - soft) + s * soft, c, s]); } }); rim.push(rim[0]);
    const at = (r, h) => xyz(add(add(add(a, y, h), side, r[0]), z, r[1]));
    for (const h of [0, L]) { let run = 0; rim.forEach((r, i) => { if (i) run += Math.hypot(r[0] - rim[i - 1][0], r[1] - rim[i - 1][1]); g.put(at(r, h), xyz(add(times(side, r[2]), z, r[3])), OAK, [h, run]); }); }
    g.strip(k, rim.length - 1, 1);
    for (const [h, f] of [[0, -1], [L, 1]]) { const facing = xyz(times(y, f)), c = g.put(at([0, 0], h), facing, cap); rim.forEach(r => g.put(at(r, h), facing, cap, [r[0], r[1]])); for (let i = 1; i < rim.length; i++) g.ix.push(c, c + i, c + i + 1); }
  };
  // anything turned on a lathe: a list of [radius, height] corners, each straight piece facing its own way
  const lathe = (g, line, m) => {
    const N = g.fine ? 120 : 40; g.piece++;
    for (let s = 1; s < line.length; s++) {
      const [r0, y0] = line[s - 1], [r1, y1] = line[s], l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = (r0 - r1) / l, k = g.n;
      for (const [r, y] of [line[s - 1], line[s]]) for (let i = 0; i <= N; i++) { const a = i / N * TURN, { x, z } = round(a); g.put([x * r, y, z * r], [x * nr, ny, z * nr], m, Math.abs(ny) > .7 ? [x * r, z * r] : [a * r, y]); }
      g.strip(k, N, 1);
    }
  };
  const wire = (g, foot, height, r) => {
    const D = g.fine ? 6 : 3, k = g.n;
    for (const h of [0, height]) for (let i = 0; i <= D; i++) { const n = round(i / D * TURN); g.put(xyz(add(add(foot, n, r), V(0, h))), xyz(n), METAL); }
    g.strip(k, D, 1);
  };
  const hoop = (g, y, r) => {
    const A = g.fine ? 80 : 40, D = g.fine ? 6 : 3, k = g.n;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= D; j++) { const o = round(i / A * TURN), b = j / D * TURN, n = times(o, Math.cos(b)); n.y = Math.sin(b); g.put([o.x + n.x * r, y + n.y * r, o.z + n.z * r], xyz(n), METAL); }
    g.strip(k, D, A);
  };

  const makeFrame = fine => {
    const g = shape(fine);
    lathe(g, [[MAT, FLOOR], [MAT - .008, FLOOR + .012], [0, FLOOR + .012]], PRINT);
    lathe(g, [[0, -.085], [SEAT - .014, -.085], [SEAT, -.071], [SEAT, -.014], [SEAT - .014, 0], [0, 0]], OAK);
    lathe(g, [[SEAT + .001, -.066], [SEAT + .012, -.062], [SEAT + .012, -.024], [SEAT + .001, -.02]], METAL);
    lathe(g, [[1, TOP - .01], [1.04, TOP - .02], [1.13, TOP - .02], [1.145, TOP - .008], [1.145, TOP + .06], [1.13, TOP + .075], [1.015, TOP + .075], [1, TOP + .06], [1, TOP - .01]], OAK);
    for (const a of POSTS) {
      const R = round(a), T = V(-R.z, 0, R.x), at = (r, y, t = 0) => add(add(times(R, r), V(0, y)), T, t * .05);
      bar(g, at(POST + .055, FLOOR), at(POST + .055, TOP + .07), T, .21, .1, .016);
      const y = -.09, i = POST - .24, o = POST + .004; g.piece++;        // the little brace under the seat
      quad(g, [at(i, y, -1), at(i, y, 1), at(o, y - .28, 1), at(o, y - .28, -1)], xyz(unit(add(V(0, -1), R, -1))), OAK, [[0, 0], [0, .1], [.36, .1], [.36, 0]]);
      for (const t of [-1, 1]) quad(g, [at(i, y, t), at(o, y, t), at(o, y - .28, t), at(o, y - .28, t)], xyz(times(T, t)), OAK, [[0, 0], [.25, 0], [.25, .28], [.25, .28]]);
    }
    for (let i = 0; i <= RINGS; i++) hoop(g, LOW + i * GAP, i % RINGS ? .0085 : .015);
    for (let i = 0; i < BARS; i++) wire(g, add(round(i / BARS * TURN), V(0, LOW)), TOP - LOW, .0085);
    return g;
  };
  const makeBall = fine => {
    const g = shape(fine), A = fine ? 24 : 8, B = fine ? 32 : 12;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * Math.PI, n = times(round(j / B * TURN), Math.sin(a)); n.y = Math.cos(a); g.put(xyz(times(n, BALL)), xyz(n), GLASS); }
    g.strip(0, B, A); return g;
  };
  const makeStick = () => {                 // along x: the shaft runs back from 0, the grip forward
    const g = shape(true), f = THICK + .0015, h = THICK - .011, m = .012, n = GRIP - .012;
    bar(g, V(-SHAFT), V(.01), V(0, 1), ROD * 2, ROD * 2, ROD * .98, OAK);
    bar(g, V(), V(GRIP), V(0, 1), THICK * 2, THICK * 2, .012);
    for (const s of [1, -1]) {              // as on the real ones: the name down both sides, the colour above and below
      const [l, r] = s > 0 ? [m, n] : [n, m];
      quad(g, [V(l, -h, f * s), V(r, -h, f * s), V(r, h, f * s), V(l, h, f * s)], [0, 0, s], LABEL);
      quad(g, [V(m, f * s, h * s), V(n, f * s, h * s), V(n, f * s, -h * s), V(m, f * s, -h * s)], [0, s, 0], PAINT);
    }
    return g;
  };
  const makeGround = () => { const g = shape(true), e = 14; quad(g, [V(-e, FLOOR, e), V(e, FLOOR, e), V(e, FLOOR, -e), V(-e, FLOOR, -e)], [0, 1, 0], SHADE); return g; };

  /* ---------- light ----------
     A broad lamp made of eight points and a sky made of sixteen, each with its own blurred shadows, so the shade is always soft.
     The lights never change. Once everything is still, the same picture is averaged over a few takes, only to smooth the grain and the edges. */
  const LAMPS = 8, SKIES = 16, LIGHTS = LAMPS + SKIES, SIZE = 768, HEART = V(0, 1.05);
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const gaze = (from, to) => { const z = unit(add(from, to, -1)), x = unit(cross(Math.abs(z.y) > .98 ? V(0, 0, -1) : V(0, 1), z)), y = cross(z, x); return [x.x, y.x, z.x, 0, x.y, y.y, z.y, 0, x.z, y.z, z.z, 0, -dot(x, from), -dot(y, from), -dot(z, from), 1]; };
  const LIGHTING = (() => {                 // the lamp's points are spread over a disc, the sky's over a dome
    const list = [], lamp = unit(V(-.62, 1, .58)), side = unit(cross(lamp, V(0, 1))), top = cross(side, lamp);
    for (let i = 0; i < LAMPS; i++) { const { x, z } = times(round(i * GOLDEN), Math.sqrt((i + .5) / LAMPS) * .15); list.push(unit(add(add(lamp, side, x), top, z))); }
    for (let i = 0; i < SKIES; i++) { const y = .2 + .8 * (i + .5) / SKIES; list.push(add(times(round(i * GOLDEN + .6), Math.sqrt(1 - y * y)), V(0, y))); }
    const lens = [1 / 4.7, 0, 0, 0, 0, 1 / 4.7, 0, 0, 0, 0, -1 / 6.5, 0, 0, 0, -9 / 6.5, 1];
    return list.map(dir => ({ dir, sun: mul(lens, gaze(add(HEART, dir, 9), HEART)) }));
  })();

  const HEAD = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2DArrayShadow;`;
  const PLACE = `
    layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 st; layout(location=3) in vec2 kind;
    layout(location=4) in vec3 iPos; layout(location=5) in vec3 iAxis; layout(location=6) in vec3 iUp; layout(location=7) in vec2 iKind;
    uniform mat4 view; uniform int placed;
    void put(out vec3 p, out vec3 n) {
      p = pos; n = nor;
      if (placed == 2) { mat3 b = mat3(iAxis, iUp, cross(iAxis, iUp)); p = b * p; n = b * n; }
      if (placed > 0) p += iPos;
    }`;
  const VS = HEAD + PLACE + `
    out vec3 P, N; out vec2 uv; flat out vec2 M, K;
    void main() { put(P, N); uv = st; M = kind; K = iKind; gl_Position = view * vec4(P, 1.); }`;
  const FS = HEAD + `
    in vec3 P, N; in vec2 uv; flat in vec2 M, K;      // M: kind of surface, piece. K: kind of stick, how far it has faded
    uniform sampler2D mat, labels; uniform sampler2DArrayShadow shade; uniform mat4 sun[${LIGHTS}];
    uniform vec3 dir[${LIGHTS}], tint[4], eye, lamp, oak, metal, rug, rugInk, sky, shadow; uniform bool raw; uniform float take;
    out vec4 colour;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float seen(int i, vec3 n) {
      vec3 q = (sun[i] * vec4(P + n * .016, 1.)).xyz * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.;
      // five looks around a disc. The disc is turned by an even weave instead of random noise, so there is no grain to see while things move
      float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy + take * 5.588, vec2(.06711056, .00583715))) + float(i) * .618) * 6.283, w = i < ${LAMPS} ? .012 : .02, sum = 0.;
      vec2 d = vec2(cos(a), sin(a)); mat2 five = mat2(.309, .951, -.951, .309);
      for (int k = 0; k < 5; k++) { sum += texture(shade, vec4(q.xy + d * w * (.45 + .14 * float(k)), float(i), q.z - .003)); d = five * d; }
      return sum / 5.;
    }
    float pane(vec3 d, vec3 to, float w, float h) {   // a bright window, mirrored in a marble
      to = normalize(to); float f = dot(d, to); if (f <= 0.) return 0.;
      vec3 x = normalize(cross(vec3(0, 1, 0), to)), y = cross(to, x); vec2 q = vec2(dot(d, x), dot(d, y)) / f;
      return smoothstep(w + .06, w - .06, abs(q.x)) * smoothstep(h + .06, h - .06, abs(q.y));
    }
    vec3 show(vec3 c) { return raw ? c : pow(c, vec3(1. / 2.2)); }
    void main() {
      if (hash(gl_FragCoord.xy * .71) < K.y) discard;
      vec3 n = normalize(N), v = normalize(eye - P); int m = int(M.x + .5);
      vec2 lit = vec2(0), full = vec2(0);             // from the lamp and from the sky: what arrives, and what would without shadows
      for (int i = 0; i < ${LIGHTS}; i++) { float l = dot(n, dir[i]); if (l > 0.) { int k = i < ${LAMPS} ? 0 : 1; full[k] += l; lit[k] += l * seen(i, n); } }
      const vec2 share = vec2(1. / ${LAMPS}., 2. / ${SKIES}.); lit *= share; full *= share;
      if (m == ${SHADE}) { const vec2 mixed = vec2(.5, .62); float gone = (1. - dot(lit, mixed) / max(dot(full, mixed), .001)) * smoothstep(6.5, 3.2, length(P.xz)); colour = vec4(show(shadow) * gone, gone); return; }
      vec3 c = oak, o; float shine = 0.;
      if (m == ${OAK}) {
        vec2 g = uv + M.y * vec2(3.7, 1.9); float streak = noise(vec2(g.x * .9, g.y * 34.)), fine = noise(vec2(g.x * 4., g.y * 210.)), ring = sin(g.y * 46. + noise(vec2(g.x * .7, g.y * 5.)) * 5.) * .5 + .5;
        c *= mix(.8, 1.08, streak * .5 + ring * .3 + fine * .2) * (.94 + .12 * hash(vec2(M.y, 3.))) * mix(vec3(1), vec3(1.02, .93, .82), ring * .5); shine = .04;
      }
      else if (m == ${METAL}) { c = metal; shine = .2; }
      else if (m == ${PRINT}) c = mix(rug, rugInk, n.y > .9 ? texture(mat, uv / ${MAT.toFixed(2)} * .5 + .5).r : 0.);
      else if (m == ${LABEL}) { c = texture(labels, vec2(uv.x, (K.x + clamp(uv.y, .01, .99)) / 4.)).rgb; shine = .06; }
      else if (m == ${PAINT}) { c = tint[int(K.x + .5)]; shine = .06; }
      else if (m == ${PLY}) c *= mix(.6, 1.05, smoothstep(-.4, .5, sin(uv.x * 260. + noise(uv * 40.) * 1.5)));
      if (m == ${GLASS}) {
        vec3 r = reflect(-v, n), room = mix(rug * .6, sky * .9, smoothstep(-.3, .7, r.y)) + 11. * pane(r, vec3(-.6, .8, .6), .3, .2) + 3. * pane(r, vec3(.8, .5, .35), .12, .45);
        o = vec3(.0085, .0075, .011) * (lit.y + lit.x * 1.2) + room * (.04 + .96 * pow(1. - max(dot(n, v), 0.), 5.)) * mix(.25, 1., clamp(lit.y / max(full.y, .001), 0., 1.));
      } else o = c * (sky * lit.y * .74 + lamp * lit.x + shadow * (1. - n.y) * .176 + .035) + shine * pow(max(dot(n, normalize(dir[0] + v)), 0.), 40.) * lit.x * 2.;
      o *= (1. + o * .12) / (1. + o * .42) * 1.27;    // rolls the brightest parts off gently, like film
      colour = vec4(show(o), 1.);
    }`;
  const build = (vs, fs) => {
    const p = gl.createProgram(), at = {};
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); return { use: () => gl.useProgram(p), at: name => at[name] ??= gl.getUniformLocation(p, name) };
  };
  const main = build(VS, FS), dark = build(HEAD + PLACE + 'void main() { vec3 p, n; put(p, n); gl_Position = view * vec4(p, 1.); }', HEAD + 'void main() {}');
  const flat = build(HEAD + 'out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(q * 2. - 1., 0., 1.); }',
    HEAD + 'in vec2 q; uniform sampler2D pic; uniform float many; out vec4 c; void main() { c = texture(pic, q); if (many > 0.) { c /= many; c.rgb = c.a > 0. ? pow(c.rgb / c.a, vec3(1. / 2.2)) * c.a : vec3(0); } }');

  const upload = (g, placed = 0) => {       // placed: 0 as it is, 1 moved into place many times over, 2 moved and turned
    const vao = gl.createVertexArray(), feed = (stride, step, parts) => { let o = 0; for (const [l, s] of parts) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(l, step); o += s; } };
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW); feed(10, 0, [[0, 3], [1, 3], [2, 2], [3, 2]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.ix), gl.STATIC_DRAW);
    const places = placed ? gl.createBuffer() : null; if (placed) { gl.bindBuffer(gl.ARRAY_BUFFER, places); feed(11, 1, [[4, 3], [5, 3], [6, 3], [7, 2]]); }
    gl.bindVertexArray(null); return { vao, n: g.ix.length, placed, places, many: 1 };
  };
  const frame = upload(makeFrame(true)), ball = upload(makeBall(true), 1), stick = upload(makeStick(), 2), ground = upload(makeGround());
  const frameDark = upload(makeFrame(false)), ballDark = upload(makeBall(false), 1);

  const settings = (target, list) => { for (const [k, v] of list) gl.texParameteri(target, gl['TEXTURE_' + k], gl[v]); }, CLAMPED = [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']];
  const under = gl.createFramebuffer(), maps = gl.createTexture();         // one shadow picture for every light
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, SIZE, SIZE, LIGHTS);
  settings(gl.TEXTURE_2D_ARRAY, [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['COMPARE_FUNC', 'LEQUAL'], ...CLAMPED]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, under); gl.drawBuffers([gl.NONE]);
  gl.enable(gl.DEPTH_TEST); gl.polygonOffset(1.5, 2);

  // what never changes is told to the graphics card once
  const linear = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  main.use(); LIGHTING.forEach(({ dir, sun }, i) => { gl.uniformMatrix4fv(main.at(`sun[${i}]`), false, sun); gl.uniform3fv(main.at(`dir[${i}]`), xyz(dir)); });
  Object.entries({ oak: '#edbd89', metal: '#b3179c', rug: '#2c1d4c', rugInk: '#ffffff', sky: '#f4ecff', shadow: '#4a1fa0' }).forEach(([k, v]) => gl.uniform3fv(main.at(k), linear(v)));
  gl.uniform3f(main.at('lamp'), 1.5, 1.3, 1.05); gl.uniform3fv(main.at('tint'), TINT.flatMap(linear)); gl.uniform1i(main.at('mat'), 1); gl.uniform1i(main.at('labels'), 2);
  flat.use(); gl.uniform1i(flat.at('pic'), 3);

  /* ---------- printed things: the floor mat and the four labels, set in the site's own type ---------- */
  const printAll = () => {
    const print = (w, h, slot, format, layout, draw) => {
      const c = document.createElement('canvas'), x = c.getContext('2d'), sharp = gl.getExtension('EXT_texture_filter_anisotropic'); c.width = w; c.height = h; draw(x, '"tt-commons-pro", "Helvetica Neue", Arial, sans-serif');
      gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, format, layout, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      settings(gl.TEXTURE_2D, [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ...CLAMPED]); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    };
    print(2048, 2048, 1, gl.R8, gl.RED, (c, face) => {                      // white is ink, black is bare
      c.fillRect(0, 0, 2048, 2048); c.fillStyle = c.strokeStyle = '#fff'; c.translate(1024, 1024); c.lineWidth = 5; for (const r of [985, 800]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
      c.font = `500 118px ${face}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const letters = [...'What does it mean for technology to deserve our trust?  What will it take to build it?  '], wide = letters.map(l => c.measureText(l).width), sum = wide.reduce((a, b) => a + b); c.rotate(2.2);
      letters.forEach((l, i) => { const half = wide[i] / sum * Math.PI; c.rotate(half); c.fillText(l, 0, -884); c.rotate(half); });
    });
    print(1024, 768, 2, gl.SRGB8_ALPHA8, gl.RGBA, (c, face) => KINDS.forEach((name, i) => {
      c.save(); c.translate(0, i * 192); c.beginPath(); c.rect(0, 0, 1024, 192); c.clip(); c.fillStyle = '#271a45'; c.fillRect(0, 0, 1024, 192);
      c.strokeStyle = TINT[i]; c.lineWidth = 34; c.stroke(new Path2D('M905-20 860 212M560 214 1044 110M-20 176 300 200'));
      c.fillStyle = '#fff'; c.font = `500 112px ${face}`; c.textBaseline = 'middle'; c.translate(50, 92); c.scale(Math.min(1, 770 / c.measureText(name).width), 1); c.fillText(name, 0, 0); c.restore();
    }));
    refresh();
  };

  /* ---------- drawing ---------- */
  const TAKES = 40, canPile = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  let W = 0, HT = 0, at = null, drift = 0, cam = null, view = null, piles = null, piled = 0, fade = 0;
  const aim = (dx = 0, dy = 0) => {         // the camera, looking so that the game stands in its spot. dx and dy nudge it by parts of a pixel
    const tan = Math.tan(9.5 * Math.PI / 180), wide = W / HT * tan, tall = (W > 900 ? 6.85 : 6.7) * HT / at.height, far = Math.max(tall / 2 / tan, 4.1 * W / at.width / 2 / wide);
    const turn = drift - .06, tilt = .13, mid = V(0, HEART.y - .04), near = far - 9, end = far + 18;
    cam = add(mid, V(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)), far);
    view = mul([1 / wide, 0, 0, 0, 0, 1 / tan, 0, 0, 1 - 2 * at.x / W + dx / canvas.width, 2 * at.y / HT - 1 + dy / canvas.height, -(end + near) / (end - near), -1, 0, 0, -2 * end * near / (end - near), 0], gaze(cam, mid));
  };
  const pass = (prog, meshes) => { for (const m of meshes) { gl.uniform1i(prog.at('placed'), m.placed); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.many); } };
  const placeAll = () => {
    const send = (rows, ...meshes) => { const d = new Float32Array(rows.flat()); for (const m of meshes) { m.many = rows.length; gl.bindBuffer(gl.ARRAY_BUFFER, m.places); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); } };
    send(balls.filter(b => ready && b.on).map(b => [...xyz(b.p), 0, 0, 0, 0, 0, 0, 0, 0]), ball, ballDark);
    send(sticks.filter(s => s.fade > 0).map(s => { s.up = unit(add(s.up, s.a, -dot(s.up, s.a))); return [...xyz(s.join), ...xyz(s.a), ...xyz(s.up), s.kind, 1 - s.fade]; }), stick);
  };
  const castShadows = () => {
    dark.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, under); gl.viewport(0, 0, SIZE, SIZE); gl.enable(gl.POLYGON_OFFSET_FILL);
    LIGHTING.forEach(({ sun }, i) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, maps, 0, i); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(dark.at('view'), false, sun); pass(dark, [frameDark, ballDark, stick]); });
    gl.disable(gl.POLYGON_OFFSET_FILL);
  };
  const onto = target => { gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, canvas.width, canvas.height); };
  const scene = (target, take = 0) => {
    main.use(); onto(target); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(main.at('view'), false, view); gl.uniform3fv(main.at('eye'), xyz(cam)); gl.uniform1i(main.at('raw'), !!target); gl.uniform1f(main.at('take'), take);
    pass(main, [frame, ball, stick, ground]);
  };
  const lay = (pic, many) => {              // one finished picture over another. `many` says how many takes it is the sum of; 0 adds it as it is
    flat.use(); gl.uniform1f(flat.at('many'), many); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, pic); gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  };
  const newPiles = () => {                  // one to draw each take on, one to add them up
    for (const p of piles || []) { gl.deleteTexture(p.pic); gl.deleteFramebuffer(p.to); gl.deleteRenderbuffer(p.depth); }
    piles = canPile && [true, false].map(deep => {
      const pic = gl.createTexture(), to = gl.createFramebuffer(), depth = deep ? gl.createRenderbuffer() : null, { width, height } = canvas;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, pic); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height); settings(gl.TEXTURE_2D, [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST']]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pic, 0);
      if (deep) { gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
      return { pic, to, depth };
    });
    if (piles && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) piles = null;
  };
  // draw what there is now; `rest` says nothing has moved since last time, so the finer picture can build up. Returns whether there is more to do
  const draw = rest => {
    if (!rest) { piled = fade = 0; placeAll(); castShadows(); }
    else if (piles) for (let i = 0; i < 2 && piled < TAKES; i++) {
      aim(Math.random() * 2 - 1, Math.random() * 2 - 1); scene(piles[0].to, Math.random() * 40);
      onto(piles[1].to); if (!piled++) gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE); lay(piles[0].pic, 0);
    }
    if (piled > 7) fade = Math.min(1, fade + .08);
    aim(); if (fade < 1) scene(null); else { onto(null); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (fade) { gl.blendColor(0, 0, 0, fade); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); lay(piles[1].pic, piled); }
    return piles && (piled < TAKES || fade < 1);
  };

  /* ---------- time: it only runs while something is moving and the game is on screen ---------- */
  const trust = box.querySelector('.trust b'), again = box.querySelector('.again'), pillars = [...box.querySelectorAll('.pillars li')];
  let gone = [], ready = false, visible = false, playing = false, busy = true, fresh = true, raf = 0, last = 0, spare = 0;
  const count = () => { const now = Math.round(balls.filter(b => !b.on || b.p.y > HELD).length / balls.length * 100) + '%'; if (trust.textContent !== now) trust.textContent = now; };
  const advance = () => {                   // a sixtieth of a second. Returns whether anything still moves
    let fastest = 0; clock += 1 / 60;
    for (const b of balls) if (clock > b.born) b.on = true;
    for (let i = 0; i < STEPS; i++) fastest = Math.max(fastest, step());
    calm = fastest > .08 || balls.some(b => !b.on) || sticks.some(s => s.state === 'free' || (s.state === 'in' && s.want > s.out)) ? 0 : calm + 1;
    return calm < 12;
  };
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); let moved = fresh; raf = 0; last = now; fresh = false;
    if (playing && busy) { moved = true; spare = Math.min(spare + dt, .05); for (; spare >= 1 / 60; spare -= 1 / 60) busy = advance(); count(); }
    for (const s of sticks) if (s.state === 'down' && s.fade > 0) { s.fade = Math.max(0, s.fade - dt * 2.4); moved = true; }
    if (draw(!moved) || moved) wake();
  };
  const wake = () => { if (raf || !visible) return; const now = performance.now(); if (now - last > 100) last = now; raf = requestAnimationFrame(loop); };
  const refresh = () => { fresh = true; wake(); };

  /* ---------- the buttons ---------- */
  const show = () => {
    pillars.forEach((p, i) => { const off = gone.includes(i); p.classList.toggle('gone', off); p.querySelector('button').disabled = off; p.querySelector('.without').ariaHidden = !off; });
    again.disabled = !gone.length;
  };
  const pull = kind => {
    if (!ready) return;
    const shake = [5.5, 3.3, .825, 0][gone.length], some = () => (Math.random() - .5) * shake;    // so many at once gives the cage a shake; less each time, so there is always something left for the last pillar to drop
    sticks.filter(s => s.kind === kind).sort((a, b) => b.home.y - a.home.y).forEach((s, i) => { s.want = s.reach + .2; s.wait = i * .045; });
    for (const { on, p, v } of balls) if (on && p.y > HELD) { v.x += some(); v.y += Math.random() * shake * .7; v.z += some(); }
    gone.push(kind); calm = 0; busy = true; show(); wake();
  };
  const pour = () => { balls = mix.map(m => ({ p: V(m.x, TOP + 1.1, m.z), q: V(), v: V(0, -1), born: m.born, on: false })); clock = calm = 0; };
  const reset = () => {
    sticks = nest.map(s => ({ ...s })); gone = []; pour();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) while (clock < mix.length * .032 + 2.6) advance();
    spare = 0; busy = true; show(); count(); refresh();
  };
  pillars.forEach((p, i) => p.querySelector('button').addEventListener('click', () => pull(i)));
  again.addEventListener('click', reset);
  addEventListener('scroll', () => {
    if (!visible) return;
    const b = box.getBoundingClientRect(), d = clamp((b.top + b.height / 2) / innerHeight - .5, -1, 1) * .4; if (Math.abs(d - drift) > .002) { drift = d; refresh(); }
  }, { passive: true });

  /* ---------- starting ---------- */
  // Rehearse the pour out of sight, leave out every marble that would drop straight through, and repeat until they all hold.
  // The physics is exact, so the pour the visitor sees goes the same way. It is done in short slices, so the page never stutters.
  const rehearse = async () => {
    nest = sticks = buildNest();
    mix = Array.from({ length: TIPPED }, () => { const a = rnd() * 6.283; return times(round(a), Math.sqrt(rnd()) * .62); });
    for (let go = 0, size = 0; go < 14 && size !== mix.length; go++) {
      size = mix.length; mix.forEach((m, i) => { m.born = .1 + i * .032; }); pour();
      while (clock < size * .032 + 2.4) { const t = performance.now(); while (clock < size * .032 + 2.4 && performance.now() - t < 9) advance(); await new Promise(go => setTimeout(go)); }
      mix = mix.filter((m, i) => balls[i].p.y > HELD);
    }
    ready = true; reset(); begin();
  };
  const fit = () => {
    const b = canvas.getBoundingClientRect(), s = spot.getBoundingClientRect(), top = s.top - b.top, dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (b.width * b.height))); if (!b.width) return;
    W = b.width; HT = b.height; at = { x: s.left - b.left + s.width / 2, y: top + s.height / 2, width: s.width, height: s.height };
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(HT * dpr); newPiles(); draw(false); wake();
    // where the back of the top rim comes, so the title can line up with it
    const y = TOP + .075, z = -1.145, up = (view[5] * y + view[9] * z + view[13]) / (view[7] * y + view[11] * z + view[15]);
    box.style.setProperty('--head', Math.round((.5 - up / 2) * HT - top) + 'px');
  };
  let near = false;
  const begin = () => { if (ready && near && !playing) { playing = true; refresh(); } };
  document.fonts.load('500 40px "tt-commons-pro"').catch(() => {}).then(printAll);
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); rehearse(); } }, { rootMargin: '1200px 0px' }).observe(box);
  new IntersectionObserver(es => { const e = es.at(-1); visible = e.isIntersecting; near = e.intersectionRatio > .4; begin(); wake(); }, { threshold: [0, .4] }).observe(box);
})();
