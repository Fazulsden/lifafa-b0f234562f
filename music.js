/* The music: "Merry-Go-Round of Life" (Joe Hisaishi, Howl's Moving Castle), on repeat, from assets/waltz.mp3.
   It is asked to play the moment the page opens. A phone refuses sound until the first tap, so on a phone it starts
   with the first tap anywhere (the opening screen asks for exactly that). It keeps playing under the keepsakes and
   when the screen locks.
   window.Music = { play(), set(on), toggle(), playing(), ui(), hide(v), on(fn) }   ·   ?music=0 switches it off */
(function () {
  'use strict';
  var G = window.Gajra, SRC = 'assets/waltz.mp3', TITLE = '♪ Merry-Go-Round of Life · Joe Hisaishi';
  var box = document.getElementById('mus'), btn = document.getElementById('snd');
  var a = null, started = false, wanted = !G.muted(), credited = false, errs = 0, resume = false, subs = [];
  var ui = 'cue';             /* cue (waiting for a tap) · on · off (she turned it off) · none (the file could not be played) */

  function emit() { for (var i = 0; i < subs.length; i++) try { subs[i](ui); } catch (e) { } }
  function isOn() { return ui === 'on' || (ui !== 'off' && !G.muted()); }
  function paint() {
    if (box) box.setAttribute('data-ui', ui);
    if (!btn) return;
    btn.setAttribute('aria-pressed', isOn() ? 'true' : 'false');
    btn.setAttribute('aria-label', ui === 'on' ? 'Music is on' : isOn() ? 'Sound is on' : 'Sound is off');
  }
  function set(next) { if (ui === 'none' && next !== 'none') return; var ch = ui !== next; ui = next; paint(); if (ch) emit(); }

  function play() {                                           /* best called inside a tap */
    if (ui === 'none' || !a) return;
    wanted = true;
    var p; try { p = a.play(); } catch (e) { }
    if (p && p.then) p.then(null, function () { });           /* refused for now: the next tap asks again */
  }
  function setOn(v) {
    G.setMuted(!v); wanted = !!v; resume = false;
    if (v) { if (ui === 'off') set('cue'); play(); }
    else { try { if (a) a.pause(); } catch (e) { } set(ui === 'none' ? 'none' : 'off'); }
    paint();
  }
  if (btn) btn.addEventListener('click', function () { G.unlock(); var was = isOn(); setOn(!was); if (!was && ui === 'none') G.blip(G.note(7), .15, 'sine', .07); });

  /* any tap on the page is a chance to start it; an iPhone only counts the end of a tap, so that is what this listens for */
  function tap(e) {
    if (e.target && e.target.closest && e.target.closest('#mus,[data-quiet]')) return;
    if (ui !== 'cue' || !wanted) return;
    play();
  }
  document.addEventListener('click', tap, true);
  document.addEventListener('touchend', tap, { capture: true, passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && resume && wanted) { resume = false; play(); } });

  window.Music = {
    play: play, set: setOn, toggle: function () { if (btn) btn.click(); },
    playing: function () { return ui === 'on'; }, ui: function () { return ui; },
    hide: function (v) { if (box) box.classList.toggle('away', !!v); },
    on: function (fn) { subs.push(fn); },
    el: function () { return a; }
  };
  paint();

  var off = false; try { off = /[?&]music=0/.test(location.search); } catch (e) { }
  if (off || !window.Audio) { set('none'); return; }
  try {
    a = new Audio(); a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', '');
    a.addEventListener('playing', function () {
      started = true; errs = 0;
      if (!wanted) { if (G.muted()) { try { a.pause(); } catch (e) { } return; } wanted = true; }      /* the phone resumed it and she never turned it off: fine */
      set('on');
      if (!credited) { credited = true; G.toast(TITLE, 3600); }
    });
    a.addEventListener('pause', function () {
      if (a.ended || ui === 'none') return;
      if (!wanted) { set('off'); return; }
      resume = true; set('cue');                               /* not her doing through this page (a call, another app, the lock screen): if the phone resumes it, fine; otherwise it picks up on return or on the next tap */
    });
    a.addEventListener('ended', function () { try { a.currentTime = 0; } catch (e) { } if (wanted) play(); });      /* loop should make this unreachable */
    a.addEventListener('error', function () {
      if (++errs > 4) { if (!started) set('none'); return; }
      setTimeout(function () { try { var t = started ? a.currentTime : 0; a.load(); if (t) a.currentTime = t; } catch (e) { } if (started && wanted) play(); }, 1500 * errs);
    });
    a.src = SRC;
    if (navigator.mediaSession && window.MediaMetadata) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: 'Merry-Go-Round of Life', artist: 'Joe Hisaishi' }); } catch (e) { } }
  } catch (e) { a = null; set('none'); return; }
  if (wanted) play();                                         /* where the browser allows it, it simply starts */
})();
