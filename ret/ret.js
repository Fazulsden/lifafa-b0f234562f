/* Ret ki tasveer — a sand painting. 2026 falls as sand, and the pile it makes is a picture.
   Falling-sand cells: a grain drops straight down, or slides diagonally, and rests when it cannot move.
   A grain that comes to rest takes the colour the photo has at that spot. Nothing is sent anywhere.
   Debug: ?auto=1 (start pouring) · ?instant=1 (finished) · ?p=0.45 (stop part way) · ?photo=us|sunflower|cafe */
(function () {
  'use strict';
  var G = window.Gajra; G.gate(); G.back();
  var PH = window.RET_PHOTOS || {}, qs = new URLSearchParams(location.search);
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), box = $('box'), frameEl = $('frame'), note = $('note'), cap = $('cap'), btn = $('pour'), dayEl = $('day'), dateEl = $('date'), monthEls = $('months').children;
  var W = 300, H = 400, N = W * H, MAXA = 60000;
  var ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), px = new Uint32Array(img.data.buffer);
  var grid = new Uint8Array(N), ax = new Int16Array(MAXA), ay = new Int16Array(MAXA), na = 0, settled = 0;
  var target = new Uint32Array(N), hi = new Uint32Array(N), bg = new Uint32Array(N), FALL = [], photoC = null;
  var rnd = Math.random;

  var ORDER = ['us', 'sunflower', 'cafe'];
  var END = { us: '365 days. This is what they made.', sunflower: '7 Feb. Hamara wala 14th Feb.', cafe: 'That laugh. That exact one.' };
  var MOMENTS = [[20, '20 Jan · the first phone call'], [38, '7 Feb · the sunflower field'], [100, '10 Apr · your birthday'], [179, '28 Jun · “bachu ki maa”'], [205, '24 Jul · your last exam'], [217, '5 Aug · you got the job'], [345, 'December · Emaar, bohot funnn']];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MLEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  var saved = G.get('ret', null) || {};
  var pi = Math.max(0, ORDER.indexOf(qs.get('photo')));
  var state = 'idle', held = false, hurry = false, ptrX = 150, ptrY = 0, simT = 0, raf = 0, lastT = 0, stall = 0, lastSettled = 0, shownDay = -1, queue = [], mi = 0, capAt = 0;

  function pack(r, g, b) { r = r < 0 ? 0 : r > 255 ? 255 : r | 0; g = g < 0 ? 0 : g > 255 ? 255 : g | 0; b = b < 0 ? 0 : b > 255 ? 255 : b | 0; return (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
  (function () {
    var r = G.rand(31);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var v = r() * 5, k = y / H; bg[y * W + x] = pack(13 + v - k * 3, 22 + v - k * 5, 38 + v - k * 9); }
    [[246, 220, 166], [240, 205, 140], [255, 236, 196], [226, 186, 120]].forEach(function (c) { FALL.push(pack(c[0], c[1], c[2])); });
  })();
  function clearTray() { grid.fill(0); na = 0; settled = 0; px.set(bg); ctx.putImageData(img, 0, 0); }

  /* the photo, turned into sand: a little warm, every grain slightly its own shade, a few that glint */
  function prepare(id) {
    return new Promise(function (res, rej) {
      if (!PH[id]) { rej(new Error('no photo')); return; }
      var im = new Image();
      im.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H);
          var d = x.getImageData(0, 0, W, H).data, r = G.rand(id.length * 977 + 5);
          for (var i = 0, j = 0; i < N; i++, j += 4) {
            var n = .83 + r() * .32, R = (d[j] * .9 + 21) * n, Gc = (d[j + 1] * .9 + 17) * n, B = (d[j + 2] * .9 + 12) * n;
            if (r() < .02) { R *= 1.32; Gc *= 1.3; B *= 1.25; }
            target[i] = pack(R, Gc, B); hi[i] = pack(R * 1.2 + 14, Gc * 1.2 + 12, B * 1.16 + 8);
          }
          photoC = c; res();
        } catch (e) { rej(e); }
      };
      im.onerror = rej; im.src = PH[id];
    });
  }

  /* ---------- the sand ---------- */
  function spawn(x, y) { var i = y * W + x; if (na >= MAXA || grid[i] !== 0) return; grid[i] = 2; px[i] = FALL[(rnd() * 4) | 0]; ax[na] = x; ay[na] = y; na++; }
  function emit() {
    var k, dx, x;
    for (k = 0; k < 3; k++) {
      var cx = W * (.5 + .485 * Math.sin(simT * (.0021 + k * .0009) + k * 2.2));
      for (dx = -3; dx <= 3; dx++) { if (rnd() > .8) continue; x = (cx + dx) | 0; if (x >= 0 && x < W) spawn(x, 0); }
    }
    if (held) for (dx = -6; dx <= 6; dx++) { if (rnd() > .85) continue; x = ptrX + dx; if (x < 0 || x >= W) continue; spawn(x, grid[ptrY * W + x] === 0 ? ptrY : 0); }
    if (settled > N * .86) for (x = 0; x < W; x++) if (grid[x] === 0 && rnd() < .3) spawn(x, 0);
  }
  function step() {
    for (var n = na - 1; n >= 0; n--) {
      var x = ax[n], y = ay[n], i = y * W + x, j = -1;
      if (y < H - 1) {
        var d = i + W, gd = grid[d];
        if (gd === 0) j = d;
        else {
          var l = x > 0 ? grid[d - 1] : 1, r = x < W - 1 ? grid[d + 1] : 1;
          if (rnd() < .5) { if (l === 0) j = d - 1; else if (r === 0) j = d + 1; } else { if (r === 0) j = d + 1; else if (l === 0) j = d - 1; }
          if (j < 0 && !(gd === 1 && l === 1 && r === 1)) continue;      /* something under it is still moving: wait */
        }
      }
      if (j >= 0) { grid[i] = 0; px[i] = bg[i]; grid[j] = 2; px[j] = FALL[n & 3]; ax[n] = j % W; ay[n] = y + 1; }
      else { grid[i] = 1; px[i] = hi[i]; if (y < H - 1) px[i + W] = target[i + W]; settled++; na--; ax[n] = ax[na]; ay[n] = ay[na]; }
    }
  }
  function fillRest() { for (var i = 0; i < N; i++) if (grid[i] !== 1) { grid[i] = 1; } settled = N; na = 0; }
  function sim(steps) { for (var s = 0; s < steps && settled < N; s++) { simT++; emit(); step(); } }

  /* ---------- the year ticking by ---------- */
  function setCap(text, status) { cap.classList.toggle('status', !!status); cap.innerHTML = ''; var s = document.createElement('span'); s.textContent = text; cap.appendChild(s); }
  function year(now) {
    var day = Math.min(365, Math.max(state === 'idle' ? 0 : 1, Math.round(settled / N * 365)));
    if (day !== shownDay) {
      shownDay = day; dayEl.textContent = 'day ' + day;
      var m = 0, dd = Math.max(1, day); while (m < 11 && dd > MLEN[m]) { dd -= MLEN[m]; m++; }
      dateEl.textContent = day ? dd + ' ' + MONTHS[m] + ' 2026' : '2026';
      for (var k = 0; k < 12; k++) monthEls[k].classList.toggle('on', day > 0 && k <= m);
      while (mi < MOMENTS.length && day >= MOMENTS[mi][0]) queue.push(MOMENTS[mi++][1]);
    }
    if (queue.length && now - capAt > (hurry || held ? 520 : 1350)) { setCap(queue.shift(), false); capAt = now; G.blip(G.note(-5 + mi * 2), .18, 'sine', .04); }
  }

  /* ---------- pouring ---------- */
  function pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function ui() { btn.textContent = state === 'pouring' ? (hurry ? 'Pouring fast…' : 'Pour faster') : state === 'done' ? 'Pour another' : state === 'busy' ? '…' : 'Pour'; }
  function start() {
    if (state !== 'idle') return;
    state = 'busy'; ui(); note.classList.add('off');
    prepare(ORDER[pi]).then(function () {
      clearTray(); simT = (rnd() * 4000) | 0; mi = 0; queue = []; shownDay = -1; capAt = 0; hurry = false; stall = 0; lastSettled = 0;
      state = 'pouring'; ui(); setCap('Hold anywhere to pour faster.', true); capAt = performance.now() + 500;
      if (REDUCED) { sim(60000); fillRest(); finish(true); return; }
      lastT = performance.now(); raf = requestAnimationFrame(frame);
    }).catch(function () { state = 'idle'; ui(); note.classList.remove('off'); G.toast('The sand would not pour. Open this from the envelope again.'); });
  }
  function frame(now) {
    if (state !== 'pouring') return;
    var dt = Math.min(50, now - lastT); lastT = now;
    sim(Math.max(3, Math.min(60, Math.round((hurry || held ? 34 : 11) * dt / 16.7))));
    if (settled === lastSettled && na === 0) { if (++stall > 20) fillRest(); } else { stall = 0; lastSettled = settled; }
    ctx.putImageData(img, 0, 0); year(now);
    if (settled >= N) finish(false); else raf = requestAnimationFrame(frame);
  }
  function finish(instant) {
    state = 'busy'; ui();
    px.set(target); ctx.putImageData(img, 0, 0); shownDay = -1; settled = N; year(performance.now()); queue = [];
    var base = ctx.getImageData(0, 0, W, H), t0 = 0, D = 1500;
    function comp(u) {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.putImageData(base, 0, 0);
      var a = 1 - Math.pow(1 - Math.min(1, u / .7), 3);
      ctx.globalAlpha = .26 * a; ctx.drawImage(photoC, 0, 0);
      ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .22 * a; ctx.drawImage(photoC, 0, 0);
      if (u < 1) {            /* a band of light crossing the sand */
        var x = -160 + u * (W + 320), g = ctx.createLinearGradient(x - 90, 0, x + 90, 120);
        g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(.5, 'rgba(255,240,200,.34)'); g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    function done() {
      state = 'done'; ui(); setCap(END[ORDER[pi]], false);
      frameEl.classList.remove('done'); void frameEl.offsetWidth; frameEl.classList.add('done');
      var r = frameEl.getBoundingClientRect(); G.chime(); G.haptic([14, 40, 14]);
      if (!REDUCED) G.petals(r.left + r.width / 2, r.top + r.height * .4, 22, ['#f3cf8f', '#e0a458', '#fff3d0', '#c9954f']);
      var s = G.get('ret', null) || {}; s.seen = s.seen || {}; var before = Object.keys(s.seen).length; s.seen[ORDER[pi]] = 1; G.set('ret', s);
      if (before < ORDER.length && Object.keys(s.seen).length === ORDER.length) setTimeout(function () { G.toast('All three. The sand for 2027 is still all up there.', 4200); }, 1500);
    }
    if (instant) { comp(1); done(); return; }
    (function tick(now) { if (!t0) t0 = now; var u = Math.max(0, Math.min(1, (now - t0) / D)); comp(u); if (u < 1) requestAnimationFrame(tick); else done(); })(performance.now());
  }
  /* the floor opens and the old picture falls away, column by column */
  function drain(then) {
    state = 'busy'; ui(); setCap('Turning it over…', true);
    frameEl.classList.remove('turn', 'done'); void frameEl.offsetWidth; frameEl.classList.add('turn');
    var snap = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer.slice(0)), off = new Float32Array(W), vel = new Float32Array(W), del = new Float32Array(W), t = 0, last = 0, c;
    for (c = 0; c < W; c++) del[c] = .12 + Math.abs(Math.sin(c * .045) * .2) + rnd() * .1;
    dayEl.textContent = 'day 0'; dateEl.textContent = '2026'; for (c = 0; c < 12; c++) monthEls[c].classList.remove('on');
    if (REDUCED) { then(); return; }
    (function tick(now) {
      if (!last) last = now; var dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; var alive = false;
      for (var x = 0; x < W; x++) {
        if (t > del[x]) { vel[x] += 1500 * dt; off[x] += vel[x] * dt; }
        var o = off[x] | 0; if (o < H) alive = true; else o = H;
        for (var y = H - 1; y >= 0; y--) { var sy = y - o; px[y * W + x] = sy >= 0 ? snap[sy * W + x] : bg[y * W + x]; }
      }
      ctx.putImageData(img, 0, 0);
      if (alive) requestAnimationFrame(tick); else then();
    })(performance.now());
  }
  function another() {
    if (state !== 'done') return;
    pi = (pi + 1) % ORDER.length;
    drain(function () { state = 'idle'; start(); });
  }

  /* ---------- touch ---------- */
  function where(e) { var r = cv.getBoundingClientRect(); ptrX = Math.max(0, Math.min(W - 1, ((e.clientX - r.left) / r.width * W) | 0)); ptrY = Math.max(0, Math.min(H - 1, ((e.clientY - r.top) / r.height * H) | 0)); }
  box.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return; G.unlock(); G.haptic(8);
    if (state === 'idle') { start(); return; }
    if (state === 'pouring') { held = true; where(e); try { box.setPointerCapture(e.pointerId); } catch (err) { } }
  });
  box.addEventListener('pointermove', function (e) { if (held) where(e); });
  function up() { held = false; }
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  btn.addEventListener('click', function () {
    G.unlock(); G.haptic(12); pop(btn);
    if (state === 'idle') start(); else if (state === 'pouring') { hurry = !hurry; ui(); } else if (state === 'done') another();
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && state === 'pouring') { lastT = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } });

  /* ---------- go ---------- */
  try { if (document.fonts && document.fonts.load) document.fonts.load('700 30px Caveat'); } catch (e) { }
  clearTray(); ui();
  var P = parseFloat(qs.get('p') || '0');
  if (qs.get('instant') === '1' || P > 0) {
    note.classList.add('off'); state = 'busy';
    prepare(ORDER[pi]).then(function () {
      clearTray(); state = 'pouring';
      if (P > 0) { while (settled < N * P) sim(50); ctx.putImageData(img, 0, 0); year(performance.now()); ui(); }
      else { sim(60000); fillRest(); finish(true); }
    });
  } else if (qs.get('auto') === '1') start();
})();
