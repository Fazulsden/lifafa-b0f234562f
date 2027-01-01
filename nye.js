/* Naya saal — the envelope. It floats, it turns over, and it does not open before midnight.
   Debug:  ?preview=1 (unsealed)  ·  ?now=2026-12-31T23:59:50+05:00 (pretend clock)
           ?state=open (break the seal by itself)  ·  ?state=read  ·  ?in=1 (straight to the letter)
           ?noveil=1 (no "tap to begin" screen)  ·  ?hny=0 (no sky-writing)  ·  ?music=0 */
(function () {
  'use strict';
  var G = window.Gajra, L = window.NYE_LETTER || {}, Music = window.Music || null;
  var nop = function () { return 0; };                      /* the countdown and the letter must never depend on the decorations */
  var Sky = window.Sky || { mode: nop, salvo: nop, launchAt: nop, burstAt: nop, write: nop, writing: nop, pause: nop, count: nop };
  var qs = new URLSearchParams(location.search);
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, body = document.body, stage = $('stage'), env = $('env'), tilt = $('tilt'), flip = $('flip'), seal = $('seal'), mini = $('mini'),
    hint = $('hint'), top = document.querySelector('.top'), eyebrow = $('eyebrow'), title = $('title'), dh = $('dh'), dm = $('dm'), ds = $('ds'),
    read = $('read'), letter = $('letter'), lBody = $('lBody'), more = $('more'), skip = $('skip'), again = $('again'),
    veil = $('veil'), vSlot = $('vSlot'), vGo = $('vGo'), vCap = $('vCap'), vSong = $('vSong'), vSkip = $('vSkip');

  var OPEN_AT = G.OPENS_AT, skew = 0;
  if (qs.get('now')) { var t0 = Date.parse(qs.get('now')); if (!isNaN(t0)) skew = t0 - Date.now(); }
  else if (G.preview()) skew = Math.max(0, OPEN_AT - Date.now()) + 1000;
  function now() { return Date.now() + skew; }

  var state = 'locked', turned = false, lastSec = -1, taps = 0, nopes = 0, timers = [], words = [], delays = [], revealRaf = 0;
  var veilUp = false, pending = 0, celebrated = false, quiet = qs.get('state') === 'open', sub = null, subY = 0, wake = null;
  function musicOn() { return !!(Music && Music.playing()); }
  function later(fn, ms) { var h = setTimeout(fn, ms); timers.push(h); return h; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function say(el, text, cls) { el.textContent = text; el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }

  /* ---------- the letter, built from letter.js ---------- */
  function addWords(el, text, gap) {
    String(text).split(/\s+/).forEach(function (w, i) {
      if (!w) return;
      if (i) el.appendChild(document.createTextNode(' '));
      var s = document.createElement('span'); s.className = 'w'; s.textContent = w; el.appendChild(s);
      words.push(s); delays.push(i === 0 ? gap : 0);
    });
  }
  function para(cls, text, gap, tag) { var p = document.createElement(tag || 'p'); p.className = cls; addWords(p, text, gap == null ? 320 : gap); lBody.appendChild(p); return p; }
  (function build() {
    $('lDate').textContent = L.date || '';
    if (L.hello) para('l-hello hand', L.hello, 0);
    if (L.head) para('l-head', L.head, 420, 'h2');
    (L.body || []).forEach(function (t) { para('l-p', t); });
    if (L.dua) {
      var d = document.createElement('div'); d.className = 'l-dua';
      var e = document.createElement('span'); e.className = 'eyebrow w'; e.textContent = L.duaLabel || 'dua'; d.appendChild(e); words.push(e); delays.push(420);
      var p = document.createElement('p'); addWords(p, L.dua, 200); d.appendChild(p); lBody.appendChild(d);
    }
    (L.after || []).forEach(function (t) { para('l-p', t, 420); });
    if (L.close) para('l-close', L.close, 520);
    if (L.sign) para('l-sign hand', L.sign, 520);
    $('ps').textContent = L.ps || '';
  })();
  function allWords() { cancelAnimationFrame(revealRaf); revealRaf = 0; words.forEach(function (w) { w.classList.add('on'); }); more.classList.add('on'); }
  function reveal() {
    var i = 0, at = 0, start = performance.now() + 250;
    var sched = delays.map(function (d) { at += d + 50; return at; });
    (function step(t) {
      var el = t - start;
      while (i < words.length && el >= sched[i]) words[i++].classList.add('on');
      if (i < words.length) revealRaf = requestAnimationFrame(step); else { revealRaf = 0; later(function () { more.classList.add('on'); }, 500); }
    })(performance.now());
  }
  letter.addEventListener('click', function () { if (revealRaf) allWords(); });

  /* ---------- the countdown ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function tick() {
    if (state !== 'locked') return;
    var ms = OPEN_AT - now();
    if (ms <= 0) { unseal(true); return; }
    var s = Math.ceil(ms / 1000); if (s === lastSec) return; lastSec = s;
    dh.textContent = pad(Math.min(99, Math.floor(s / 3600))); dm.textContent = pad(Math.floor(s % 3600 / 60)); ds.textContent = s <= 10 ? s : pad(s % 60);
    if (s <= 10) {
      body.classList.add('is-final'); if (turned) turn(false);
      ds.classList.remove('tick'); void ds.offsetWidth; ds.classList.add('tick');
      G.blip(G.note(s === 1 ? 7 : 0), .14, 'sine', .07); G.haptic(8);
    }
  }
  var HINTS = ['tap it. it will not open. not yet.', 'to you. obviously.', 'sealed with wax. and sabr.', 'yes, that is my handwriting.', 'psst. the sky is tappable too.', 'still sealed. it knows what time it is.', 'you can keep turning it. I would too.'];
  var NOPE = ['Not yet. It opens at midnight.', 'Sabr. Bas thori der.', 'Seal sahab says no. 🦭', 'Still sealed. Nice try though.'];
  function turn(v) {
    turned = v; flip.classList.toggle('turned', v);
    G.blip(G.note(v ? -5 : -9), .16, 'triangle', .05); G.haptic(8);
  }
  function readyCopy() {
    eyebrow.textContent = '1 January 2027'; title.textContent = 'Happy New Year, Fabeha.';
    hint.textContent = 'it is time. break the seal.';
    env.setAttribute('aria-label', 'The envelope. Tap to break the seal.');
  }
  function unseal(live) {
    state = 'ready'; body.classList.remove('is-locked', 'is-final'); body.classList.add('is-ready');
    if (turned) turn(false);
    readyCopy();
    top.classList.remove('swap'); void top.offsetWidth; top.classList.add('swap');
    say(hint, 'it is time. break the seal.');
    var tst = document.querySelector('.gj-toast'); if (tst) tst.classList.remove('on');
    if (G.get('opened', 0)) skip.hidden = false;
    if (veilUp || document.hidden) { Sky.mode('show'); pending = live ? 1 : 2; return; }      /* she is not looking yet (no play pressed, or the phone is asleep): it waits for her */
    if (quiet) { Sky.mode('show'); return; }
    celebrate(live);
  }

  /* ---------- the first seconds of the year: the sky writes it out ---------- */
  function celebrate(live) {
    celebrated = true;
    var quick = !live && !!G.get('opened', 0);
    if (live) G.haptic([20, 60, 20, 60, 40]);
    if (!musicOn()) G.chime();
    if (REDUCED || qs.get('hny') === '0') {
      Sky.mode(live ? 'finale' : 'show'); if (live) { Sky.salvo(5, true); later(function () { if (state === 'ready') Sky.mode('show'); }, 26000); }
      return;
    }
    body.classList.add('is-hny');
    Sky.mode('show'); Sky.salvo(live ? 5 : 3, true);
    later(function () {
      var ok = Sky.write([{ t: 'Happy' }, { t: 'New Year' }, { t: '2027', k: 1.18 }], {
        hold: quick ? 2.6 : live ? 4.4 : 3.6,
        then: function () { if (state !== 'ready' && state !== 'opening') return; Sky.mode('finale'); later(function () { if (state === 'ready') Sky.mode('show'); }, live ? 24000 : 9000); }
      });
      later(endHny, ok ? (quick ? 5200 : live ? 7000 : 6200) : 300);
    }, 700);
  }
  function endHny() {
    if (!body.classList.contains('is-hny')) return;
    body.classList.remove('is-hny'); top.classList.remove('swap'); void top.offsetWidth; top.classList.add('swap');
  }

  /* ---------- touching it ---------- */
  function setTilt(rx, ry) { tilt.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)'; }
  var held = false;
  stage.addEventListener('pointerdown', function () { held = true; });
  stage.addEventListener('pointermove', function (e) {
    if (state === 'opening' || REDUCED) return;
    if (e.pointerType !== 'mouse' && !held) return;
    var r = env.getBoundingClientRect();
    setTilt(clamp(-(e.clientY - (r.top + r.height / 2)) / r.height * 9, -13, 13), clamp((e.clientX - (r.left + r.width / 2)) / r.width * 12, -15, 15));
  });
  function letGo() { held = false; setTilt(0, 0); }
  stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo); stage.addEventListener('pointerleave', letGo);
  if (window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function' && !REDUCED) {
    window.addEventListener('deviceorientation', function (e) {
      if (e.gamma == null || e.beta == null || held || state === 'opening' || state === 'read') return;
      setTilt(clamp((e.beta - 50) * .22, -9, 9), clamp(e.gamma * .3, -11, 11));
    });
  }
  function press(e) {
    G.unlock();
    if (body.classList.contains('is-hny') || (veil && !veil.hidden && !veilUp)) return;      /* the first screen is still fading: that tap was meant for it */
    if (state === 'locked') {
      if (e && e.target && e.target.closest && e.target.closest('.e-seal') && !turned) {
        seal.classList.remove('nope'); void seal.offsetWidth; seal.classList.add('nope');
        G.toast(NOPE[nopes++ % NOPE.length], 2400); G.blip(G.note(-14), .12, 'triangle', .06); G.haptic([10, 40, 10]); return;
      }
      turn(!turned); taps++;
      say(hint, HINTS[1 + (taps - 1) % (HINTS.length - 1)]);
      return;
    }
    if (state === 'ready') openUp();
  }
  env.addEventListener('click', press);
  env.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(e); } });
  /* the sky answers too: a tap anywhere else sends a rocket there */
  stage.addEventListener('click', function (e) {
    if (body.classList.contains('is-hny')) { endHny(); return; }
    if (state === 'opening' || state === 'read') return;
    if (e.target && e.target.closest && e.target.closest('.env,button,a')) return;
    Sky.launchAt(e.clientX, e.clientY); G.haptic(6);
  });

  /* ---------- breaking the seal ---------- */
  function openUp() {
    if (state !== 'ready') return;
    state = 'opening'; G.unlock(); G.haptic([14, 40, 24]);
    body.classList.add('is-opening'); setTilt(0, 0); skip.hidden = true;
    seal.classList.add('crack');
    G.blip(170, .07, 'square', .05); G.blip(92, .16, 'triangle', .08);
    var r = seal.getBoundingClientRect();
    if (!REDUCED) G.petals(r.left + r.width / 2, r.top + r.height / 2, 9, ['#8a2145', '#b8375d', '#5a1630']);
    if (REDUCED) { later(function () { showLetter(false); }, 500); return; }
    later(function () { env.classList.add('open'); G.blip(G.note(-12), .3, 'triangle', .05); }, 430);
    later(function () { env.classList.add('flap-back'); }, 800);
    later(function () { env.classList.add('rise'); Sky.mode('show'); Sky.salvo(5, true); if (!musicOn()) G.chime(); }, 1220);
    later(unfold, 2150);
  }
  function unfold() {
    read.hidden = false; window.scrollTo(0, 0);
    var a = mini.getBoundingClientRect(), b = letter.getBoundingClientRect(), s = a.width / b.width;
    var cut = Math.max(0, 100 - (a.height / (b.height * s)) * 100);
    letter.style.transition = 'none';
    letter.style.transform = 'translate(' + (a.left - b.left).toFixed(1) + 'px,' + (a.top - b.top).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    letter.style.clipPath = letter.style.webkitClipPath = 'inset(0 0 ' + cut.toFixed(1) + '% 0)';
    void letter.offsetWidth;
    letter.style.transition = 'transform 1s cubic-bezier(.2,.8,.2,1),clip-path 1.1s cubic-bezier(.3,.6,.2,1),-webkit-clip-path 1.1s cubic-bezier(.3,.6,.2,1)';
    letter.style.transform = 'none';
    letter.style.clipPath = letter.style.webkitClipPath = 'inset(0 0 0% 0)';
    body.classList.add('is-read');
    later(function () { settle(); reveal(); }, 1050);
  }
  function settle() {
    stage.hidden = true; state = 'read';
    letter.style.transition = ''; letter.style.transform = ''; letter.style.clipPath = letter.style.webkitClipPath = '';
    body.classList.remove('is-opening', 'is-ready', 'is-locked'); body.classList.add('is-read');
    root.classList.remove('lock');
    G.set('opened', 1); Sky.mode('calm');
  }
  function showLetter(instant) {
    read.hidden = false; settle();
    if (instant) allWords(); else reveal();
  }
  function reseal() {
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(revealRaf); revealRaf = 0;
    words.forEach(function (w) { w.classList.remove('on'); }); more.classList.remove('on');
    env.classList.remove('open', 'flap-back', 'rise'); seal.classList.remove('crack');
    read.hidden = true; stage.hidden = false; root.classList.add('lock'); window.scrollTo(0, 0);
    body.classList.remove('is-read', 'is-opening', 'is-hny'); body.classList.add('is-ready');
    state = 'ready'; skip.hidden = false; readyCopy(); Sky.mode('show');
  }
  skip.addEventListener('click', function () { G.unlock(); if (state === 'ready') showLetter(true); });
  again.addEventListener('click', function () { G.unlock(); reseal(); });

  /* ---------- the keepsakes open on top of the letter, so the music underneath never stops ---------- */
  function openSub(href) {
    if (sub) return;
    var f = document.createElement('iframe'); f.className = 'sub'; f.setAttribute('title', 'A keepsake'); f.src = href;
    subY = window.pageYOffset || 0; sub = f; document.body.appendChild(f);
    Sky.pause(true); if (Music) Music.hide(true);
    try { history.pushState({ sub: 1 }, ''); } catch (e) { }
  }
  function closeSub() {
    if (!sub) return;
    var f = sub; sub = null; f.classList.add('off');
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 340);
    Sky.pause(false); if (Music) Music.hide(false);
    if (Math.abs((window.pageYOffset || 0) - subY) > 4) window.scrollTo(0, subY);
  }
  function leaveSub() {                         /* the back pill inside the keepsake, or the phone's own back button */
    if (!sub) return;
    var s = null; try { s = history.state; } catch (e) { }
    if (s && s.sub) { var f = sub; try { history.back(); } catch (e) { closeSub(); } setTimeout(function () { if (sub === f) closeSub(); }, 500); } else closeSub();
  }
  window.addEventListener('popstate', closeSub);
  window.addEventListener('message', function (e) { if (sub && e.source === sub.contentWindow && e.data && e.data.nye === 'close') leaveSub(); });
  Array.prototype.forEach.call(document.querySelectorAll('a.keep'), function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); G.unlock(); openSub(a.getAttribute('href')); });
  });

  /* ---------- sound, and a screen that stays awake for the countdown ---------- */
  document.addEventListener('pointerdown', function () { G.unlock(); awake(); }, { passive: true });
  document.addEventListener('click', function () { G.unlock(); awake(); }, true);      /* an iPhone only counts the end of a tap */
  function awake() {
    try {
      if (wake || document.hidden || !navigator.wakeLock) return;
      navigator.wakeLock.request('screen').then(function (l) { wake = l; l.addEventListener('release', function () { wake = null; }); }, function () { });
    } catch (e) { }
  }

  /* ---------- the first screen: one tap to begin, and the music starts with it ---------- */
  function veilPaint() {
    if (!veilUp) return;
    var none = !Music || Music.ui() === 'none';
    vSong.hidden = none; vSkip.hidden = none;
  }
  function begin() {
    if (!veilUp) return;
    veilUp = false; veil.classList.add('gone'); body.classList.remove('has-veil');
    stage.style.pointerEvents = 'none';                       /* a double tap on "tap to begin" must not land on the envelope, or end the sky-writing */
    setTimeout(function () { stage.style.pointerEvents = ''; veil.hidden = true; }, 900);
    awake();
    if (state === 'ready' && !celebrated && !quiet) { var live = pending === 1; pending = 0; later(function () { if (state === 'ready' && !celebrated) celebrate(live); }, 400); }
  }
  var hasVeil = !!(veil && vSlot && vGo && vCap && vSong && vSkip);
  if (hasVeil) {
    veil.addEventListener('click', function (e) {             /* anywhere on it will do */
      if (e.target && e.target.closest && e.target.closest('#vSkip')) return;
      G.unlock(); if (Music && Music.ui() !== 'none') Music.set(true); begin();
    });
    vSkip.addEventListener('click', function () { if (Music) Music.set(false); begin(); });
    if (Music) Music.on(function (u) { if (!veilUp) return; if (u === 'on') setTimeout(begin, 400); else veilPaint(); });      /* it started by itself: straight in */
  }
  if (hasVeil && !(qs.get('noveil') === '1' || qs.get('in') === '1' || qs.has('state') || qs.get('turn') === '1')) {
    veilUp = true; veil.hidden = false; body.classList.add('has-veil'); veilPaint();
    if (Music && Music.playing()) begin();
  }

  /* ---------- go ---------- */
  root.classList.add('lock');
  setInterval(tick, 200);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    tick(); awake();
    if (pending && !veilUp && state === 'ready' && !celebrated && !quiet) { var live = pending === 1; pending = 0; celebrate(live); }     /* midnight came while the phone was asleep */
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) tick(); });
  awake();
  if (OPEN_AT - now() <= 0) {
    if (qs.get('in') === '1' || qs.get('state') === 'read') {
      body.classList.remove('is-locked'); showLetter(true);
      if (location.hash === '#more') later(function () { more.scrollIntoView({ block: 'start' }); }, 60);
    } else {
      unseal(false);
      if (qs.get('state') === 'open') later(openUp, 500);
    }
  } else {
    Sky.mode('far'); tick();
    if (qs.get('turn') === '1') later(function () { press(null); }, 300);
  }
})();
