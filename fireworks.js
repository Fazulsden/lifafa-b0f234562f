/* The night over the sea: stars, a low skyline, fireworks, and their reflection on the water.
   Canvas only, no libraries, nothing is sent anywhere.
   window.Sky = { mode('far'|'finale'|'show'|'calm'), salvo(n), launchAt(x,y), write(lines,opts), pause(on) } */
(function () {
  'use strict';
  var G = window.Gajra;
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var sky = document.getElementById('sky'), fx = document.getElementById('fx'), land = document.getElementById('land'), refl = document.getElementById('refl');
  var fc = fx.getContext('2d'), rc = refl.getContext('2d');
  var W = 0, H = 0, DPR = 1, HOR = 0, SEA = 0, S = 1;

  /* her colours: gold, champagne, pink, purple, rose red, a little jade, amber */
  var COL = [[255, 214, 130], [255, 244, 216], [255, 150, 196], [196, 148, 255], [255, 88, 120], [140, 236, 200], [255, 180, 96]];
  var GOLD = 0, WHITE = 1, PINK = 2, PURPLE = 3, RED = 4, JADE = 5, AMBER = 6;
  var NB = 4;                                   /* alpha buckets */
  var STY = [];
  COL.forEach(function (c, i) { STY[i] = []; for (var b = 0; b < NB; b++) STY[i][b] = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + ((b + 1) / NB).toFixed(2) + ')'; });
  var sprites = [];
  function makeSprites() {
    sprites = COL.map(function (c) {
      var s = document.createElement('canvas'); s.width = s.height = 128; var x = s.getContext('2d');
      var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',.9)'); g.addColorStop(.25, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',.32)'); g.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128); return s;
    });
  }
  makeSprites();

  var rs = G.rand(2027);
  var stars = [], i;
  for (i = 0; i < 150; i++) stars.push({ x: rs(), y: Math.pow(rs(), 1.35) * .8, r: .35 + rs() * rs() * 1.3, a: .35 + rs() * .65, warm: rs() < .2 });
  var TOW = [{ x: .02, w: .1, h: .085, c: 5, r: 11 }, { x: .135, w: .15, h: .118, c: 8, r: 15 }, { x: .30, w: .085, h: .07, c: 4, r: 9 }, { x: .83, w: .07, h: .06, c: 4, r: 8 }, { x: .915, w: .075, h: .092, c: 4, r: 12 }];
  var winSeed = []; TOW.forEach(function (t) { var a = []; for (var k = 0; k < t.c * t.r; k++) a.push(rs()); winSeed.push(a); });
  var lowrise = []; for (i = 0; i < 22; i++) lowrise.push({ x: rs(), w: .03 + rs() * .06, h: .006 + rs() * .022, d: [rs(), rs(), rs()] });
  var waves = document.createElement('canvas');

  /* ---------- static layers ---------- */
  function layout() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    S = Math.min(W / 390, H / 844) * (W > 700 ? 1.25 : 1);
    HOR = Math.round(H * .868); SEA = H - HOR;
    [sky, fx, land].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.width = W + 'px'; c.style.height = H + 'px'; });
    refl.width = Math.round(W * DPR * .5); refl.height = Math.max(2, Math.round(SEA * DPR * .5)); refl.style.width = W + 'px'; refl.style.height = SEA + 'px'; refl.style.top = HOR + 'px';
    fc.setTransform(DPR, 0, 0, DPR, 0, 0); fc.lineCap = 'round';
    paintSky(); paintLand(); paintWaves();
  }
  function paintSky() {
    var c = sky.getContext('2d'), g, n; c.setTransform(DPR, 0, 0, DPR, 0, 0);
    g = c.createLinearGradient(0, 0, 0, HOR); g.addColorStop(0, '#040814'); g.addColorStop(.5, '#0a1324'); g.addColorStop(.86, '#142340'); g.addColorStop(1, '#1e3156');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(W * .2, HOR, 0, W * .2, HOR, W * .9); g.addColorStop(0, 'rgba(255,178,112,.20)'); g.addColorStop(.5, 'rgba(140,120,180,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, HOR + 2);
    for (n = 0; n < stars.length; n++) { var s = stars[n], y = s.y * HOR; c.globalAlpha = s.a * (s.y > .6 ? .5 : 1); c.fillStyle = s.warm ? '#ffe7c2' : '#eaf1ff'; c.beginPath(); c.arc(s.x * W, y, s.r, 0, 6.3); c.fill(); if (s.r > 1.25) { c.globalAlpha = s.a * .5; c.fillRect(s.x * W - 3.5, y - .35, 7, .7); c.fillRect(s.x * W - .35, y - 3.5, .7, 7); } }
    c.globalAlpha = 1;
  }
  function paintLand() {
    var c = land.getContext('2d'), g, j; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    lowrise.forEach(function (L) { var x = L.x * W, w = L.w * W, h = L.h * H; c.fillStyle = '#0a1222'; c.fillRect(x, HOR - h, w, h + 2); c.fillStyle = 'rgba(255,214,160,.55)'; L.d.forEach(function (d, n) { if (h > 7) c.fillRect(x + 2 + d * (w - 5), HOR - h + 2 + ((n * 37) % Math.max(1, h - 5)), 1.3, 1.3); }); });
    TOW.forEach(function (t, ti) {
      var x = t.x * W, w = t.w * W, h = t.h * H, y = HOR - h;
      g = c.createLinearGradient(0, y, 0, HOR); g.addColorStop(0, '#17243f'); g.addColorStop(1, '#0c1526'); c.fillStyle = g; c.fillRect(x, y, w, h + 2);
      c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(x, y, 1, h); c.fillRect(x, y, w, 1);
      c.fillStyle = '#17243f'; c.fillRect(x + w * .22, y - 3 * S, w * .56, 3 * S + 1);
      var cw = (w - 6) / t.c, ch = (h - 7) / t.r, k = 0;
      for (var r = 0; r < t.r; r++) for (var q = 0; q < t.c; q++, k++) { var v = winSeed[ti][k]; if (v > .36) continue; c.fillStyle = v < .27 ? 'rgba(255,214,150,' + (.45 + v * 1.6) + ')' : 'rgba(200,225,255,.6)'; c.fillRect(x + 3 + cw * q + cw * .22, y + 4 + ch * r + ch * .22, cw * .56, ch * .5); }
    });
    g = c.createLinearGradient(0, HOR, 0, H); g.addColorStop(0, '#0c1628'); g.addColorStop(.35, '#070d1a'); g.addColorStop(1, '#03060d'); c.fillStyle = g; c.fillRect(0, HOR, W, SEA);
    g = c.createLinearGradient(0, HOR, 0, HOR + SEA * .6); g.addColorStop(0, 'rgba(255,186,116,.20)'); g.addColorStop(1, 'rgba(255,186,116,0)'); c.fillStyle = g; c.fillRect(0, HOR, W, SEA * .6);
    c.fillStyle = 'rgba(255,196,128,.4)'; c.fillRect(0, HOR - .5, W, 1.6);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (j = 0; j < 22; j++) { var lx = (j + .5) / 22 * W + Math.sin(j * 5.3) * 4, ly = HOR - 2.5 * S; g = c.createRadialGradient(lx, ly, 0, lx, ly, 8 * S); g.addColorStop(0, 'rgba(255,208,146,.7)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(lx, ly, 8 * S, 0, 6.3); c.fill(); g = c.createLinearGradient(0, HOR, 0, HOR + SEA * .5); g.addColorStop(0, 'rgba(255,205,150,.16)'); g.addColorStop(1, 'rgba(255,205,150,0)'); c.fillStyle = g; c.fillRect(lx - 1.2, HOR, 2.4, SEA * (.3 + .2 * Math.sin(j * 3.1))); }
    c.restore();
  }
  function paintWaves() {      /* horizontal gaps that break the reflection into ripples */
    waves.width = refl.width; waves.height = refl.height; var c = waves.getContext('2d'), w = waves.width, h = waves.height, r = G.rand(77);
    c.clearRect(0, 0, w, h);
    for (var n = 0; n < h * 2.2; n++) { var y = Math.pow(r(), .8) * h, len = (10 + r() * 46) * (0.5 + y / h), x = r() * w; c.fillStyle = 'rgba(0,0,0,' + (.35 + .6 * (y / h)) * (0.5 + r() * .5) + ')'; c.fillRect(x, y, len, Math.max(1, 1 + (y / h) * 1.6)); c.fillRect(x - w, y, len, Math.max(1, 1 + (y / h) * 1.6)); }
  }

  /* ---------- sound (very soft, and only after she has tapped once) ---------- */
  var noise = null, master = null, vol = .5, lastBoom = 0;
  function audio() {
    var ac = G.ctx(); if (!ac || ac.state !== 'running' || G.muted()) return null;
    if (!noise) { var n = ac.sampleRate * 1.6 | 0; noise = ac.createBuffer(1, n, ac.sampleRate); var d = noise.getChannelData(0); for (var k = 0; k < n; k++) d[k] = Math.random() * 2 - 1; master = ac.createGain(); master.connect(ac.destination); }
    master.gain.value = vol; return ac;
  }
  function boom(size, xn, far) {
    var ac = audio(); if (!ac) return; var nowT = performance.now(); if (nowT - lastBoom < 90) return; lastBoom = nowT;
    try {
      var t = ac.currentTime + .12 + (far ? .35 : .12) * Math.random() + (far ? .3 : 0), dur = .7 + .6 * size;
      var src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = .6 + Math.random() * .5;
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime((far ? 420 : 900) + 500 * size, t); lp.frequency.exponentialRampToValueAtTime(70, t + dur);
      var g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime((far ? .10 : .2) * size, t + .018); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      var out = g; if (ac.createStereoPanner) { var p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, (xn - .5) * 1.4)); g.connect(p); out = p; }
      src.connect(lp); lp.connect(g); out.connect(master); src.start(t, Math.random() * .4); src.stop(t + dur + .05);
      var o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(36, t + .34); og.gain.setValueAtTime(.0001, t); og.gain.linearRampToValueAtTime((far ? .05 : .13) * size, t + .012); og.gain.exponentialRampToValueAtTime(.0001, t + .42); o.connect(og); og.connect(master); o.start(t); o.stop(t + .46);
    } catch (e) { }
  }
  function crackle(n) {
    var ac = audio(); if (!ac) return;
    try {
      var t0 = ac.currentTime + .35;
      for (var k = 0; k < n; k++) { var t = t0 + Math.random() * .7, src = ac.createBufferSource(); src.buffer = noise; var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600 + Math.random() * 2500; var g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.035, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .04); src.connect(hp); hp.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + .06); }
    } catch (e) { }
  }

  /* ---------- particles ---------- */
  var parts = [], pool = [], flashes = [], MAXP = 1700, quality = 1;
  function P() { return pool.pop() || {}; }
  function add(x, y, vx, vy, ttl, c, o) {
    if (parts.length > MAXP * quality) return null;
    var p = P(); p.x = p.px = x; p.y = p.py = y; p.vx = vx; p.vy = vy; p.age = 0; p.ttl = ttl; p.c = c; p.c2 = -1; p.w = 1.5; p.drag = 2.1; p.grav = 70; p.shed = 0; p.sa = 0; p.strobe = 0; p.split = 0; p.pop = 0; p.tw = 0; p.rocket = null; p.dim = 1; p.dead = false;
    if (o) for (var k in o) p[k] = o[k];
    parts.push(p); return p;
  }
  function flash(x, y, r, c, a) { flashes.push({ x: x, y: y, r: r, c: c, a: a || .6, age: 0, ttl: .32 }); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function sphere(v) { var u = Math.random() * 2 - 1, th = Math.random() * 6.2832, r = Math.sqrt(1 - u * u); return [Math.cos(th) * r * v, Math.sin(th) * r * v]; }

  var TYPES = ['peony', 'peony', 'chrys', 'willow', 'ring', 'pistil', 'crossette', 'strobe', 'palm', 'crackle'];
  function burst(x, y, type, k, c, dim) {
    var n, j, v, d, q = quality, c2;
    k = k || 1; dim = dim || 1;
    var R = 150 * S * k, V = R * 2.15;
    flash(x, y, R * 1.25, c, .55 * dim);
    boom(Math.min(1.2, k), x / W, dim < 1);
    switch (type) {
      case 'willow':
        n = Math.round(64 * q); for (j = 0; j < n; j++) { d = sphere(V * .62 * rnd(.72, 1)); add(x, y, d[0], d[1], rnd(2.6, 3.5), GOLD, { drag: 1.25, grav: 62, shed: 26, w: 1.3, dim: dim }); } break;
      case 'ring':
        n = Math.round(46 * q); var tilt = rnd(.35, 1), rot = rnd(0, 3.14), cr = Math.cos(rot), sr = Math.sin(rot);
        for (j = 0; j < n; j++) { var a = j / n * 6.2832, ex = Math.cos(a) * V * .8, ey = Math.sin(a) * V * .8 * tilt; add(x, y, ex * cr - ey * sr, ex * sr + ey * cr, rnd(1.5, 1.9), c, { dim: dim }); }
        n = Math.round(14 * q); for (j = 0; j < n; j++) { d = sphere(V * .22); add(x, y, d[0], d[1], rnd(.9, 1.3), WHITE, { dim: dim }); } break;
      case 'pistil':
        c2 = pick([WHITE, GOLD, PINK]); n = Math.round(88 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.9, 1)); add(x, y, d[0], d[1], rnd(1.6, 2.1), c, { dim: dim }); }
        n = Math.round(36 * q); for (j = 0; j < n; j++) { d = sphere(V * .42 * rnd(.85, 1)); add(x, y, d[0], d[1], rnd(1.3, 1.7), c2, { dim: dim }); } break;
      case 'crossette':
        n = Math.round(14 * q); for (j = 0; j < n; j++) { v = j / n * 6.2832 + rnd(-.1, .1); add(x, y, Math.cos(v) * V * .7, Math.sin(v) * V * .7, 1.6, c, { split: rnd(.5, .62), w: 2, dim: dim }); } break;
      case 'strobe':
        n = Math.round(70 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.3, 1)); add(x, y, d[0], d[1], rnd(2.0, 2.9), WHITE, { strobe: rnd(18, 30), drag: 2.6, grav: 38, dim: dim }); } break;
      case 'palm':
        n = Math.round(9 * q) + 3; for (j = 0; j < n; j++) { v = j / n * 6.2832 + rnd(-.18, .18); d = V * rnd(.72, .9); add(x, y, Math.cos(v) * d, Math.sin(v) * d - 30, rnd(2.0, 2.5), AMBER, { drag: 1.5, grav: 95, shed: 34, w: 2.4, dim: dim }); } break;
      case 'crackle':
        n = Math.round(70 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.55, 1)); add(x, y, d[0], d[1], rnd(1.2, 1.7), c, { pop: 1, dim: dim }); } crackle(14); break;
      case 'chrys':
        n = Math.round(96 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.88, 1)); add(x, y, d[0], d[1], rnd(1.9, 2.5), c, { shed: 7, drag: 1.9, dim: dim }); } break;
      default:
        c2 = Math.random() < .45 ? pick([GOLD, WHITE, PINK, PURPLE]) : -1;
        n = Math.round(104 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.9, 1)); add(x, y, d[0], d[1], rnd(1.5, 2.1), c, { c2: c2, dim: dim }); }
        n = Math.round(22 * q); for (j = 0; j < n; j++) { d = sphere(V * rnd(.2, .7)); add(x, y, d[0], d[1], rnd(1.1, 1.6), c, { dim: dim }); }
    }
  }
  function launch(tx, ty, type, k, c, dim) {
    var x0 = tx + rnd(-40, 40) * S;
    add(x0, HOR - 2, 0, 0, rnd(.85, 1.25), GOLD, { w: 1.6, drag: 0, grav: 0, shed: 20, dim: (dim || 1) * .8, rocket: { x0: x0, y0: HOR - 2, tx: tx, ty: ty, type: type, k: k, c: c, dim: dim || 1, wob: rnd(0, 6.28) } });
  }
  function shell(far) {
    var type = pick(far ? ['peony', 'peony', 'willow', 'ring', 'chrys', 'pistil'] : TYPES);
    var c = pick([GOLD, GOLD, PINK, PURPLE, PURPLE, RED, WHITE, JADE, PINK]);
    var tx, ty, k;
    if (far) { tx = W * (Math.random() < .5 ? rnd(.08, .34) : rnd(.66, .92)); ty = H * rnd(.12, .46); k = rnd(.42, .62); }
    else { tx = W * rnd(.1, .9); ty = H * rnd(.09, .44); k = rnd(.7, 1.12); }
    if (glPhase === 1 || glPhase === 2) { tx = W * rnd(.08, .92); ty = glBot + (HOR - glBot) * rnd(.25, .6); k = rnd(.36, .52); }
    launch(tx, ty, type, k, c, far ? .78 : 1);
  }

  function star() {
    var fromL = Math.random() < .5, x = W * (fromL ? rnd(-.05, .4) : rnd(.6, 1.05)), y = H * rnd(.02, .26), sp = rnd(520, 760) * S, an = fromL ? rnd(.2, .48) : Math.PI - rnd(.2, .48);
    add(x, y, Math.cos(an) * sp, Math.sin(an) * sp, rnd(.5, .85), WHITE, { drag: .3, grav: 0, shed: 42, w: 1.6, dim: .9 });
  }

  /* ---------- words written in sparks ---------- */
  var gl = [], glT = 0, glPhase = 0, glHold = 4, glThen = null, glBot = 0, glMid = 0, FALL = 2.9;   /* 0 nothing · 1 being written · 2 holding · 3 falling */
  function write(lines, o) {
    o = o || {};
    try {
      var cw = Math.max(120, Math.round(W)), chh = Math.max(120, Math.round(HOR)), cv = document.createElement('canvas'), x = cv.getContext('2d');
      cv.width = cw; cv.height = chh;
      var fam = '"Fraunces",Georgia,"Times New Roman",serif', maxW = Math.min(W * .88, 470), widest = 1, total = 0, n, y;
      var font = function (px) { return 'italic 600 ' + px.toFixed(1) + 'px ' + fam; };
      x.font = font(100);
      lines.forEach(function (l) { l.w = x.measureText(l.t).width * (l.k || 1); if (l.w > widest) widest = l.w; });
      var f = Math.min(100 * maxW / widest, H * .125);
      lines.forEach(function (l) { l.px = f * (l.k || 1); total += l.px * 1.04; });
      y = (o.mid == null ? .36 : o.mid) * H - total / 2; glMid = y + total / 2;
      x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
      lines.forEach(function (l) { x.font = font(l.px); x.lineWidth = Math.max(1, l.px * .02); y += l.px * .84; x.fillText(l.t, W / 2, y); x.strokeText(l.t, W / 2, y); y += l.px * .2; });
      glBot = Math.min(HOR - 40, y + 10);
      var data = x.getImageData(0, 0, cw, chh).data, st = Math.max(2.15, W / 180), pts = [], px, py, cap = 2300 * Math.max(.6, quality);
      for (n = 0; n < 5; n++) {
        pts = [];
        for (py = st / 2; py < chh; py += st) for (px = st / 2; px < cw; px += st) if (data[((py | 0) * cw + (px | 0)) * 4 + 3] > 110) pts.push(px, py);
        if (pts.length / 2 <= cap) break; st *= 1.16;
      }
      gl = [];
      for (n = 0; n < pts.length; n += 2) {
        var tx = pts[n] + rnd(-.3, .3), ty = pts[n + 1] + rnd(-.3, .3), r = Math.random();
        gl.push({ tx: tx, ty: ty, sx: tx + rnd(-70, 70) * S, sy: HOR - rnd(0, 6), x: 0, y: 0, px: 0, py: 0, here: false, d: tx / W * .8 + rnd(0, .32), c: r < .6 ? GOLD : r < .9 ? WHITE : PINK, ph: rnd(0, 6.28), sp: rnd(2.2, 5.2), vx: 0, vy: 0, life: 1 });
      }
      if (!gl.length) return false;
      glT = 0; glPhase = 1; glHold = o.hold || 4; glThen = o.then || null; return true;
    } catch (e) { gl = []; glPhase = 0; return false; }
  }
  var WCOL = [GOLD, WHITE, PINK];
  function drawWords(dt, fade) {
    var n, g, u, k, t, moving = false, dep = Math.min(1, fade * 1.25);
    glT += dt; t = glT;
    if (glPhase === 1) {                       /* every spark climbs from the waterline to its place, left to right, like handwriting */
      fc.globalAlpha = 1; fc.strokeStyle = STY[GOLD][1]; fc.lineWidth = 1.1; fc.beginPath();
      for (n = 0; n < gl.length; n++) {
        g = gl[n]; if (g.here) continue;
        u = (t - g.d) / .95; if (u <= 0) { moving = true; continue; }
        if (u >= 1) { g.here = true; g.x = g.tx; g.y = g.ty; continue; }
        moving = true; var e = 1 - Math.pow(1 - u, 3);
        g.px = g.x || g.sx; g.py = g.y || g.sy;
        g.x = g.sx + (g.tx - g.sx) * e + Math.sin(u * 7 + g.ph) * 4 * (1 - u); g.y = g.sy + (g.ty - g.sy) * e;
        fc.moveTo(g.px, g.py); fc.lineTo(g.x, g.y);
      }
      fc.stroke();
      if (!moving) { glPhase = 2; glT = 0; t = 0; }
    }
    if (glPhase === 1 || glPhase === 2) {      /* in place: steady, twinkling */
      for (k = 0; k < 3; k++) {
        fc.globalAlpha = dep; fc.fillStyle = STY[WCOL[k]][NB - 1]; fc.beginPath();
        for (n = 0; n < gl.length; n++) { g = gl[n]; if (!g.here || g.c !== WCOL[k]) continue; if (Math.sin(t * g.sp + g.ph) < -.62) continue; fc.rect(g.tx - .85, g.ty - .85, 1.7, 1.7); }
        fc.fill();
      }
      fc.globalAlpha = .5;
      for (k = 0; k < 5 && gl.length; k++) { g = gl[(Math.random() * gl.length) | 0]; if (g.here) fc.drawImage(sprites[Math.random() < .5 ? WHITE : GOLD], g.tx - 8, g.ty - 8, 16, 16); }
      fc.globalAlpha = 1;
      if (glPhase === 2 && glT > glHold) {     /* let go: it all comes down as glitter */
        for (n = 0; n < gl.length; n++) { g = gl[n]; g.x = g.tx; g.y = g.ty; g.vx = rnd(-26, 26) * S; g.vy = rnd(-40, 8) * S; g.life = rnd(1.2, FALL); }
        glPhase = 3; glT = 0; flash(W / 2, glMid, W * .7, GOLD, .5); boom(1, .5, false);
        var cb = glThen; glThen = null; if (cb) try { cb(); } catch (e) { }
      }
      return;
    }
    if (glPhase === 3) {
      var dr = Math.exp(-1.1 * dt);
      for (k = 0; k < 3; k++) {
        fc.strokeStyle = STY[WCOL[k]][NB - 2]; fc.lineWidth = 1.3; fc.beginPath();
        for (n = 0; n < gl.length; n++) {
          g = gl[n]; if (g.c !== WCOL[k]) continue;
          g.px = g.x; g.py = g.y; g.vx *= dr; g.vy = g.vy * dr + 74 * S * dt; g.x += g.vx * dt; g.y += g.vy * dt;
          if (t > g.life || g.y > HOR || Math.random() < .35) continue;
          fc.moveTo(g.px, g.py); fc.lineTo(g.x + .01, g.y + .01);
        }
        fc.stroke();
      }
      if (t > FALL) { glPhase = 0; gl = []; }
    }
  }

  /* ---------- the show ---------- */
  var mode = 'far', nextAt = 1.2, nextStar = 5, clock = 0, lastT = 0, running = true, held = false, raf = 0, idle = 0, slow = 0, frame = 0;
  var segs = [], NW = 2;
  for (i = 0; i < COL.length * NB * NW; i++) segs.push([]);
  function gap() {
    var g = mode === 'finale' ? rnd(.16, .5) : mode === 'show' ? rnd(.75, 1.8) : mode === 'calm' ? rnd(1.7, 3.6) : rnd(2.4, 5);
    return REDUCED ? g * 3 + 2 : g;
  }
  function tick(now) {
    if (!running) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    var dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now; clock += dt; frame++;
    if (dt > .042) slow++; else if (slow > 0) slow -= .25;      /* a steady 30 fps (low power mode) is not a struggling phone */
    if (slow > 50 && quality > .5) { quality -= .15; slow = 0; }
    if (clock >= nextAt) {
      nextAt = clock + gap();
      if (mode === 'far') shell(true);
      else { shell(false); if (mode === 'finale' && Math.random() < .3) shell(false); }
    }
    if (clock >= nextStar) { nextStar = clock + rnd(7, 15); if (mode !== 'finale' && !REDUCED && !glPhase) star(); }
    /* fade what is there, then draw the new light on top */
    var fade = 1 - Math.exp(-dt * 8.5);
    fc.globalAlpha = 1; fc.globalCompositeOperation = 'destination-out'; fc.fillStyle = 'rgba(0,0,0,' + fade.toFixed(3) + ')'; fc.fillRect(0, 0, W, H);
    if (!parts.length && !flashes.length && !glPhase) { idle += dt; if (idle > 1.2 && idle < 1.3) fc.clearRect(0, 0, W, H); } else idle = 0;
    fc.globalCompositeOperation = 'lighter';
    var n, p, u, a, b, k;
    for (n = flashes.length - 1; n >= 0; n--) { var f = flashes[n]; f.age += dt; u = f.age / f.ttl; if (u >= 1) { flashes.splice(n, 1); continue; } fc.globalAlpha = f.a * (1 - u) * (1 - u); var r = f.r * (.6 + .5 * u); fc.drawImage(sprites[f.c], f.x - r, f.y - r, r * 2, r * 2); }
    fc.globalAlpha = 1;
    if (glPhase) drawWords(dt, fade);
    for (n = parts.length - 1; n >= 0; n--) {
      p = parts[n]; p.age += dt; u = p.age / p.ttl;
      if (u >= 1 || p.dead) {
        if (p.rocket && !p.dead) { var q = p.rocket; burst(q.tx, q.ty, q.type, q.k, q.c, q.dim); }
        else if (p.pop && !p.dead) { for (k = 0; k < 4; k++) { var dd = sphere(rnd(40, 110) * S); add(p.x, p.y, dd[0], dd[1], rnd(.15, .32), WHITE, { drag: 4, w: 1.1, dim: p.dim }); } }
        parts[n] = parts[parts.length - 1]; parts.pop(); pool.push(p); continue;
      }
      p.px = p.x; p.py = p.y;
      if (p.rocket) { var e = 1 - (1 - u) * (1 - u), ro = p.rocket; p.x = ro.x0 + (ro.tx - ro.x0) * u + Math.sin(u * 9 + ro.wob) * 2.2 * S; p.y = ro.y0 + (ro.ty - ro.y0) * e; }
      else { var dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.grav * S * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.split && p.age > p.split) { for (k = 0; k < 4; k++) { var an = k * 1.5708 + .785; add(p.x, p.y, p.vx * .3 + Math.cos(an) * 120 * S, p.vy * .3 + Math.sin(an) * 120 * S, rnd(.7, 1), p.c, { dim: p.dim }); } p.dead = true; continue; }
      if (p.shed) { p.sa += p.shed * dt; while (p.sa > 1) { p.sa -= 1; add(p.x + rnd(-1, 1), p.y + rnd(-1, 1), rnd(-8, 8), rnd(-4, 10), rnd(.35, 1.0), Math.random() < .3 ? WHITE : GOLD, { drag: 3, grav: 26, w: 1.05, tw: 1, dim: p.dim * .8 }); } }
      a = (u < .62 ? 1 : (1 - u) / .38) * p.dim;
      if (p.strobe && u > .3) a *= Math.sin(p.age * p.strobe + p.ttl * 40) > .2 ? 1 : .05;
      if (p.tw) a *= .35 + Math.random() * .65;
      if (p.y > HOR) a = 0;
      b = Math.min(NB - 1, Math.max(0, Math.round(a * NB) - 1)); if (a < .06) continue;
      var ci = p.age < .09 && !p.rocket && !p.tw ? WHITE : (p.c2 >= 0 && u > .45 ? p.c2 : p.c);
      segs[(ci * NB + b) * NW + (p.w > 1.9 ? 1 : 0)].push(p.px, p.py, p.x, p.y);
    }
    for (n = 0; n < segs.length; n++) {
      var sg = segs[n]; if (!sg.length) continue;
      var wi = n % NW, cb = (n - wi) / NW; b = cb % NB; var cc = (cb - b) / NB;
      fc.strokeStyle = STY[cc][b]; fc.lineWidth = wi ? 2.5 : 1.5; fc.beginPath();
      for (k = 0; k < sg.length; k += 4) { fc.moveTo(sg[k], sg[k + 1]); fc.lineTo(sg[k + 2] + .01, sg[k + 3] + .01); }
      fc.stroke(); sg.length = 0;
    }
    /* the water */
    if (frame % 2 === 0 && SEA > 4) {
      var rw = refl.width, rh = refl.height, off = (clock * 9 * DPR) % rw;
      rc.globalCompositeOperation = 'source-over'; rc.clearRect(0, 0, rw, rh);
      rc.globalAlpha = .62; rc.setTransform(1, 0, 0, -1, 0, rh); rc.drawImage(fx, 0, 0, fx.width, Math.round(HOR * DPR), 0, 0, rw, rh); rc.setTransform(1, 0, 0, 1, 0, 0);
      rc.globalAlpha = 1; rc.globalCompositeOperation = 'destination-out'; rc.drawImage(waves, off, 0); rc.drawImage(waves, off - rw, 0);
    }
  }
  function sync() {                           /* one loop only, and none while the page is hidden or a keepsake covers it */
    var go = !document.hidden && !held;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    running = go; if (go) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', function (e) { if (e.persisted) sync(); });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (Math.abs(window.innerWidth - W) > 2 || Math.abs(window.innerHeight - H) > 120) layout(); }, 160); });

  layout();
  sync();

  window.Sky = {
    mode: function (m) { mode = m; nextAt = Math.min(nextAt, clock + (m === 'finale' ? .05 : .6)); vol = m === 'far' ? .35 : m === 'calm' ? .32 : m === 'finale' ? .8 : .55; },
    salvo: function (n, big) { for (var k = 0; k < n; k++) (function (k) { setTimeout(function () { var tx = W * (.14 + .72 * (n === 1 ? .5 : k / (n - 1))) + rnd(-18, 18), ty = H * rnd(.1, .3); launch(tx, ty, pick(big ? ['willow', 'pistil', 'chrys', 'peony'] : TYPES), big ? rnd(.95, 1.25) : rnd(.7, 1), pick([GOLD, PINK, PURPLE, WHITE, RED]), 1); }, k * 130); })(k); },
    burstAt: function (x, y, type, k, c) { burst(x, y, type || 'peony', k || 1, c == null ? GOLD : c, 1); },
    launchAt: function (x, y) { launch(x, Math.max(H * .06, Math.min(y, HOR - 70 * S)), pick(['peony', 'chrys', 'ring', 'pistil', 'willow', 'crackle']), rnd(.55, .85), pick([GOLD, PINK, PURPLE, WHITE, RED, JADE]), 1); },
    write: write, writing: function () { return glPhase; },
    pause: function (v) { held = !!v; sync(); },
    count: function () { return parts.length; }
  };
})();
