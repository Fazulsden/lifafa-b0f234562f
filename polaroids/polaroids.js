/* Polaroids — 2026 as a pile on a table (a copy of the Gajra page, with the whole year in it).
   Drag (pointer events, momentum), tap to pick one up, tap again to turn it over.
   Debug: ?open=us-emaar&flip=1 · ?flipped=4 · ?state=end */
(function () {
  'use strict';
  var G = window.Gajra;
  G.gate();
  G.back();

  var ID = 'polaroids';
  var P = '../assets/photos/';
  var DATA = [
    ['us-emaar', 'Us. My leg had its own plans.', 'Us, at Emaar'],
    ['sunflower-19', '7 Feb. Hamara wala 14th Feb.', 'You in the sunflower field'],
    ['sunflower-15', 'I took twelve photos that day. Not enough.', 'You, laughing in the sunflower field'],
    ['bouquet', 'Sunflowers, roses, and the purple ones.', 'A bouquet of sunflowers, roses and purple flowers'],
    ['door', 'The cover of the Why BS Mathematics playlist.', 'You by the green door'],
    ['cafe-laugh-a', 'I said something. I forget what. I remember this.', 'You, laughing at the café'],
    ['cafe-laugh-b', 'Round two of the same joke.', 'You, still laughing'],
    ['cafe-smile', 'Looking at your phone. Me, looking at you.', 'You, smiling at the café'],
    ['selfie', 'This face. I have questions.', 'You, making a face'],
    ['blur-laugh', 'You were laughing too fast for the camera.', 'You, a happy blur'],
    ['emaar-wall-d', 'I took this one four times.', 'You at the sea wall, the towers lit'],
    ['emaar-walk', 'You walked ahead. I was happy to follow.', 'You, walking ahead at Emaar']
  ];
  var N = DATA.length;
  var HEART = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17.5C4.5 13.4 2 10.6 2 7.4 2 5 3.9 3.2 6.1 3.2c1.6 0 3 .9 3.9 2.3.9-1.4 2.3-2.3 3.9-2.3C16.1 3.2 18 5 18 7.4c0 3.2-2.5 6-8 10.1Z" fill="#c8375a"/></svg>';

  var table = document.getElementById('table');
  var scrim = document.getElementById('scrim');
  var hint = document.getElementById('hint');
  var tip = document.getElementById('tip');
  var nEl = document.getElementById('n');
  var endEl = document.getElementById('end');
  var shuffleBtn = document.getElementById('shuffle');
  var q = new URLSearchParams(location.search);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var rnd = Math.random;
  /* debug only: ?w=390 pins the table width (headless Chrome on Windows will not go narrower than ~500) */
  if (q.get('w')) { table.style.right = 'auto'; table.style.width = (parseInt(q.get('w'), 10) || 390) + 'px'; }

  var vw = 390, vh = 844, col = 390, ox = 0, W = 300, H = 426, pileS = 0.42;
  var openedAt = 0;
  var cards = [], zTop = 20, open = null, nRead = 0, ended = false, touched = false;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = (rnd() * (i + 1)) | 0, t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  function measure() {
    vw = table.clientWidth; vh = table.clientHeight;
    col = Math.min(vw, 520); ox = (vw - col) / 2;
    W = Math.round(Math.max(200, Math.min(col - 56, 320, (vh - 200) / 1.42)));
    H = Math.round(W * 1.42);
    table.style.setProperty('--W', W + 'px');
    table.style.setProperty('--H', H + 'px');
    pileS = clamp(Math.min(col * 0.33, vh * 0.172), 100, 150) / W;
  }
  function region() {
    var top = vh < 700 ? 104 : 112, bottom = vh - 116;
    return { top: top, bottom: bottom, cx: vw / 2, cy: (top + bottom) / 2 };
  }
  function put(c, x, y, r, s) {
    c.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + r.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')';
  }
  function openY() { return Math.max(58 + H / 2, vh / 2 - 22); }
  function rest(c) { put(c, c.x, c.y, c.r, c.s); }
  function raise(c) { c.z = ++zTop; c.el.style.zIndex = c.z; }
  function limits(c) {
    var pw = W * c.s / 2, ph = H * c.s / 2;
    return { x0: pw * 0.55, x1: vw - pw * 0.55, y0: 52 + ph * 0.45, y1: vh - 96 };
  }

  /* ---------- build ---------- */
  DATA.forEach(function (d, i) {
    var el = document.createElement('div');
    el.className = 'pol drag';
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.setAttribute('aria-label', 'Polaroid ' + (i + 1) + ' of ' + N + ': ' + d[2]);
    var words = d[1].split(' ').map(function (w, k) { return '<span style="--i:' + k + '">' + w + '</span>'; }).join(' ');
    el.innerHTML = '<div class="lift"><div class="flip">' +
      '<div class="face front"><div class="ph"><img src="' + P + d[0] + '-s.jpg" alt="' + d[2] + '" draggable="false"></div><i class="seen">' + HEART + '</i></div>' +
      '<div class="face back"><span class="num">' + (i + 1) + ' / ' + N + '</span><p class="note">' + words + '</p><span class="sig">— F.</span></div>' +
      '</div></div>';
    table.insertBefore(el, scrim);
    var c = { i: i, id: d[0], el: el, img: el.querySelector('img'), x: 0, y: 0, r: 0, s: 1, z: 0, vx: 0, vy: 0, drag: null, tap: null, raf: 0, read: false, isFlipped: false, full: false };
    cards.push(c);
    bind(c);
  });

  /* ---------- layouts ---------- */
  function scatter(first) {
    var R = region();
    var pw = W * pileS / 2, ph = H * pileS / 2;
    var x0 = ox + pw + 6, x1 = ox + col - pw - 6, y0 = R.top + ph - 8, y1 = R.bottom - ph + 8;
    var slots = [];
    [3, 3, 3, 3].forEach(function (n, ri) {
      for (var k = 0; k < n; k++) slots.push({ fx: n === 3 ? k / 2 : (k ? 0.74 : 0.26), fy: ri / 3 });
    });
    var order = mix(cards.slice());
    var zs = mix(cards.slice());
    if (first) {             // the two of us start in the middle, on top
      order.splice(order.indexOf(cards[0]), 1); order.splice(4, 0, cards[0]);
      zs.splice(zs.indexOf(cards[0]), 1); zs.push(cards[0]);
    }
    zs.forEach(raise);
    order.forEach(function (c, k) {
      var s = slots[k];
      c.s = pileS;
      c.x = lerp(x0, x1, 0.5 + (s.fx - 0.5) * 0.9) + (rnd() - 0.5) * pw * 0.5;
      c.y = lerp(y0, y1, 0.5 + (s.fy - 0.5) * 0.94) + (rnd() - 0.5) * ph * 0.34;
      var r = (rnd() - 0.5) * 30; c.r = Math.abs(r) < 3 ? (r < 0 ? -4 : 4) : r;
      if (first && c === cards[0]) { c.r = -5; c.y -= ph * 0.1; }
      delayed(c, k * 55);
      rest(c);
    });
  }
  function ring() {
    var R = region();
    var s = pileS * 0.76, pw = W * s / 2, ph = H * s / 2;
    var rx = Math.max(70, col / 2 - pw - 9), ry = Math.max(90, (R.bottom - R.top) / 2 - ph + 8);
    cards.forEach(function (c, k) {
      var a = -Math.PI / 2 + (k / N) * Math.PI * 2;
      c.s = s;
      c.x = R.cx + Math.cos(a) * rx;
      c.y = R.cy + Math.sin(a) * ry;
      c.r = Math.cos(a) * 10 + (rnd() - 0.5) * 6;
      raise(c);
      delayed(c, k * 60);
      rest(c);
    });
    endEl.style.left = R.cx + 'px';
    endEl.style.top = R.cy + 'px';
    raise(cards[0]);
    endEl.style.width = clamp(2 * (rx - pw) - 24, 168, 230) + 'px';
  }
  function delayed(c, ms) {
    cancelAnimationFrame(c.raf); c.raf = 0;
    c.el.classList.remove('drag', 'lift');
    c.el.style.transitionDelay = ms + 'ms';
    clearTimeout(c.dt);
    c.dt = setTimeout(function () { c.el.style.transitionDelay = ''; }, ms + 700);
  }

  /* ---------- drag, throw, tap ---------- */
  function bind(c) {
    var el = c.el;
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      G.unlock();
      if (open) { if (open === c) c.tap = { id: e.pointerId, sx: e.clientX, sy: e.clientY }; return; }
      if (c.drag) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      cancelAnimationFrame(c.raf); c.raf = 0;
      clearTimeout(c.dt); el.style.transitionDelay = '';
      c.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: c.x, oy: c.y, moved: false, t: e.timeStamp, hist: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] };
      raise(c);
      el.classList.add('lift', 'drag');
      G.haptic(6);
      if (!touched) { touched = true; }
    });
    el.addEventListener('pointermove', function (e) {
      var d = c.drag; if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (!d.moved && dx * dx + dy * dy > 64) d.moved = true;
      if (!d.moved) return;
      var L = limits(c);
      c.x = clamp(d.ox + dx, L.x0, L.x1);
      c.y = clamp(d.oy + dy, L.y0, L.y1);
      d.hist.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (d.hist.length > 6) d.hist.shift();
      rest(c);
    });
    function up(e) {
      if (c.tap && e.pointerId === c.tap.id) {
        var t = c.tap; c.tap = null;
        if (e.type === 'pointerup' && open === c && Math.abs(e.clientX - t.sx) + Math.abs(e.clientY - t.sy) < 24) flip(c);
        return;
      }
      var d = c.drag; if (!d || e.pointerId !== d.id) return;
      c.drag = null;
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      if (!d.moved && e.type === 'pointerup') { openCard(c); return; }
      // velocity from the last ~90 ms of movement
      var h = d.hist, last = h[h.length - 1], first = h[0];
      for (var k = h.length - 1; k >= 0; k--) { if (last.t - h[k].t > 90) break; first = h[k]; }
      var dtm = Math.max(16, last.t - first.t);
      var stale = e.timeStamp - last.t > 80;
      c.vx = stale ? 0 : clamp((last.x - first.x) / dtm, -2.4, 2.4);
      c.vy = stale ? 0 : clamp((last.y - first.y) / dtm, -2.4, 2.4);
      if (reduce || Math.abs(c.vx) + Math.abs(c.vy) < 0.08) { settle(c); return; }
      glide(c);
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); G.unlock();
      if (open === c) flip(c); else if (!open) { raise(c); openCard(c); }
    });
  }
  function glide(c) {
    var last = performance.now();
    function step(now) {
      var dt = Math.min(34, now - last); last = now;
      var f = Math.pow(0.9935, dt);
      c.vx *= f; c.vy *= f;
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.r = clamp(c.r + c.vx * dt * 0.04, -30, 30);
      var L = limits(c);
      if (c.x < L.x0) { c.x = L.x0; c.vx = Math.abs(c.vx) * 0.35; } else if (c.x > L.x1) { c.x = L.x1; c.vx = -Math.abs(c.vx) * 0.35; }
      if (c.y < L.y0) { c.y = L.y0; c.vy = Math.abs(c.vy) * 0.35; } else if (c.y > L.y1) { c.y = L.y1; c.vy = -Math.abs(c.vy) * 0.35; }
      rest(c);
      if (Math.abs(c.vx) + Math.abs(c.vy) > 0.03 && !c.drag && open !== c) c.raf = requestAnimationFrame(step);
      else if (!c.drag && open !== c) settle(c);
    }
    c.raf = requestAnimationFrame(step);
  }
  function settle(c) {
    cancelAnimationFrame(c.raf); c.raf = 0;
    c.el.classList.remove('lift');
    // let the lift ease down before transitions come back on
    setTimeout(function () { if (!c.drag && !c.raf) c.el.classList.remove('drag'); }, 30);
  }

  /* ---------- pick up, turn over, put down ---------- */
  function say(t) { if (!t) { hint.classList.remove('on'); return; } hint.textContent = t; hint.classList.add('on'); }
  function openCard(c) {
    if (open) return;
    open = c;
    cancelAnimationFrame(c.raf); c.raf = 0;
    clearTimeout(c.dt); c.el.style.transitionDelay = '';
    c.el.classList.remove('lift', 'drag');
    c.el.classList.add('open');
    c.el.style.zIndex = 9500;
    scrim.classList.add('on');
    tip.style.opacity = '0';
    put(c, vw / 2, openY(), c.r > 0 ? 1.6 : -1.6, 1);
    hint.style.top = Math.round(openY() + H / 2 + 12) + 'px';
    openedAt = performance.now();
    if (!c.full) {                       // swap in the full photo once it has loaded
      c.full = true;
      var big = new Image();
      big.decoding = 'async';
      big.onload = function () { c.img.src = big.src; };
      big.src = P + c.id + '.jpg';
    }
    say(c.read ? 'tap it to turn it over again' : 'tap it. there is something on the back.');
    G.blip(G.note(-7), 0.12, 'triangle', 0.05);
    G.haptic(8);
  }
  function flip(c) {
    c.isFlipped = !c.isFlipped;
    c.el.classList.toggle('flipped', c.isFlipped);
    G.haptic(10);
    if (c.isFlipped && !c.read) {
      c.read = true; nRead++;
      count(true);
      G.blip(G.note(nRead - 2), 0.22, 'sine', 0.08);
      if (!reduce && nRead < N) setTimeout(function () { if (open === c) G.petals(vw / 2 + W * 0.3, openY() + H * 0.36, nRead === 5 ? 18 : 10, ['#fffaf0', '#f4b8c4', '#f3cf8f']); }, 380);
      if (nRead === 5) G.bloom(ID);
      if (nRead === N) {
        G.bloom(ID);
        setTimeout(function () { G.petals(vw / 2, vh * 0.4, 26); G.chime(); }, 520);
        say('that is all twelve. tap the table.');
        return;
      }
    } else {
      G.blip(G.note(c.isFlipped ? 0 : -5), 0.12, 'triangle', 0.05);
    }
    say(c.isFlipped ? 'tap the table to put it down' : 'tap it to turn it over again');
  }
  function closeCard() {
    var c = open; if (!c) return;
    open = null;
    c.isFlipped = false;
    c.el.classList.remove('flipped');
    if (c.read) c.el.classList.add('read');
    scrim.classList.remove('on');
    say('');
    c.z = ++zTop;
    rest(c);
    setTimeout(function () { if (open !== c) { c.el.classList.remove('open'); c.el.style.zIndex = c.z; } }, 600);
    G.blip(G.note(-12), 0.1, 'triangle', 0.04);
    if (nRead === N && !ended) setTimeout(finale, 560);
  }
  function count(pop) {
    nEl.textContent = nRead;
    if (pop) { nEl.classList.remove('pop'); void nEl.offsetWidth; nEl.classList.add('pop'); }
  }
  function finale() {
    if (ended) return;
    ended = true;
    if (open) { var c = open; open = null; c.isFlipped = false; c.el.classList.remove('flipped', 'open'); scrim.classList.remove('on'); say(''); }
    cards.forEach(function (c) { c.el.classList.add('read'); });
    ring();
    endEl.classList.add('on');
    tip.textContent = 'a whole year, on one table.';
    tip.style.opacity = '1';
    G.bloom(ID);
    G.haptic([14, 50, 14]);
    var R = region();
    setTimeout(function () { G.chime(); G.petals(R.cx, R.cy, 28); }, 800);
    setTimeout(function () { G.petals(vw * 0.22, R.top + 60, 16); G.petals(vw * 0.78, R.top + 90, 16); }, 1150);
  }

  /* ---------- controls ---------- */
  scrim.addEventListener('click', function () { if (performance.now() - openedAt > 320) closeCard(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCard(); });
  table.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  shuffleBtn.addEventListener('click', function () {
    G.unlock();
    if (open) closeCard();
    endEl.classList.remove('on');
    if (ended) { tip.textContent = 'still bohot funnn. pick any.'; }
    tip.style.opacity = '1';
    scatter(false);
    cards.forEach(function (c, k) {
      c.el.classList.remove('toss'); void c.el.offsetWidth;
      c.el.querySelector('.lift').style.animationDelay = (k * 40) + 'ms';
      c.el.classList.add('toss');
      setTimeout(function () { G.blip(G.note(-9 + (k % 5) * 2), 0.07, 'triangle', 0.035); }, k * 45);
    });
    G.haptic([8, 30, 8]);
  });
  var pen = document.getElementById('pen'), penN = 0;
  var PEN = ['Yes, this pen. Turn them over.', 'It wrote twelve backs. It is tired.', 'Bas, let it rest.'];
  pen.addEventListener('click', function () {
    G.unlock();
    pen.classList.remove('roll'); void pen.getBoundingClientRect(); pen.classList.add('roll');
    G.toast(PEN[Math.min(penN++, PEN.length - 1)]);
    G.blip(G.note(-14), 0.08, 'triangle', 0.05);
  });
  var motia = document.getElementById('motia');
  motia.addEventListener('click', function () {
    G.unlock();
    var b = motia.getBoundingClientRect();
    motia.classList.toggle('spin');
    G.petals(b.left + b.width / 2, b.top + b.height / 2, 12, ['#fffaf0', '#fffdf5', '#e9f0c9']);
    G.toast('Do not taste it. Kharwa hai!');
    G.blip(G.note(7), 0.2, 'sine', 0.07);
  });

  /* ---------- start ---------- */
  function relayout() {
    measure();
    if (open) { put(open, vw / 2, openY(), -1.6, 1); hint.style.top = Math.round(openY() + H / 2 + 12) + 'px'; }
    if (ended && endEl.classList.contains('on')) { ring(); return; }
    cards.forEach(function (c) {
      if (c === open) return;
      var L = limits(c);
      c.s = pileS; c.x = clamp(c.x, L.x0, L.x1); c.y = clamp(c.y, L.y0, L.y1);
      rest(c);
    });
  }
  function byId(id) { for (var i = 0; i < N; i++) if (cards[i].id === id) return cards[i]; return null; }

  measure();
  cards.forEach(function (c, k) {      // held above the table, then dealt
    c.s = pileS;
    put(c, vw / 2 + (rnd() - 0.5) * 80, -H * pileS, (rnd() - 0.5) * 60, pileS * 1.12);
  });
  void table.offsetWidth;
  setTimeout(function () {
    scatter(true);
    var pre = Math.min(N, parseInt(q.get('flipped') || '0', 10) || 0);
    if (q.get('state') === 'end') pre = N;
    for (var i = 0; i < pre; i++) { cards[N - 1 - i].read = true; cards[N - 1 - i].el.classList.add('read'); }
    nRead = pre; count(false);
    if (pre >= 5) G.bloom(ID);
    if (q.get('state') === 'end') { setTimeout(finale, 900); return; }
    var want = q.get('open') && byId(q.get('open'));
    if (want) setTimeout(function () {
      openCard(want);
      if (q.get('flip') === '1') setTimeout(function () { flip(want); }, 700);
    }, 900);
  }, 60);

  var rz;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(relayout, 120); });
})();
