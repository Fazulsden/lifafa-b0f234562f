/* Naya saal kit (a copy of the Gajra kit) — tiny shared helpers. No dependencies. Works from file:// and from a web host.
   Nothing here sends anything anywhere: all state stays in this browser (localStorage). */
(function(){
  const KEY='nayasaal.v1';
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}};
  const write=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
  let ac=null;
  const G={
    /* per-thing saved state */
    get(k,def){const o=read();return k in o?o[k]:def},
    set(k,v){const o=read();o[k]=v;write(o)},
    /* mark a thing as opened/finished so its bud blooms on the hub */
    bloom(id){const o=read();o.bloomed=o.bloomed||{};if(!o.bloomed[id]){o.bloomed[id]=1;write(o)}},
    bloomed(){return read().bloomed||{}},
    /* back-to-hub pill; call once per page: Gajra.back() */
    back(href,label){const a=document.createElement('a');a.className='gj-back';a.href=href||'../index.html?in=1#more';a.setAttribute('aria-label','Back to the envelope');a.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5"/></svg>'+(label||'lifafa');if(G.embedded())a.addEventListener('click',function(e){e.preventDefault();G.close()});document.body.appendChild(a);return a},
    toast(msg,ms){let t=document.querySelector('.gj-toast');if(!t){t=document.createElement('div');t.className='gj-toast';document.body.appendChild(t)}t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),ms||2200)},
    haptic(p){try{navigator.vibrate&&navigator.vibrate(p||12)}catch(e){}},
    /* audio: call Gajra.unlock() inside the first tap handler, then Gajra.blip(...) anywhere */
    unlock(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac},
    ctx(){return ac},
    muted(){return !!read().muted},
    setMuted(m){G.set('muted',!!m)},
    /* blip(freqHz, durSec, type, gain) — soft synth note. semitone helper: Gajra.note(n) = 440*2^(n/12) */
    note(n){return 440*Math.pow(2,n/12)},
    blip(f,d,type,g){if(G.muted()||!ac)return;try{const t=ac.currentTime,o=ac.createOscillator(),v=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f||660,t);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g||0.12,t+0.012);v.gain.exponentialRampToValueAtTime(0.0001,t+(d||0.25));o.connect(v);v.connect(ac.destination);o.start(t);o.stop(t+(d||0.25)+0.05)}catch(e){}},
    chime(){[0,4,7,12].forEach((n,i)=>setTimeout(()=>G.blip(G.note(n+3),0.5,'sine',0.1),i*90))},
    /* petals(x,y,n,colors) — a burst of falling petals from a point (DOM, self-cleaning) */
    petals(x,y,n,cols){n=n||18;cols=cols||['#fffaf0','#f4b8c4','#e9f0c9','#f3cf8f'];for(let i=0;i<n;i++){const p=document.createElement('i');const s=6+Math.random()*9;p.style.cssText='position:fixed;z-index:70;pointer-events:none;left:'+x+'px;top:'+y+'px;width:'+s+'px;height:'+(s*1.5)+'px;border-radius:60% 60% 60% 60%/80% 80% 40% 40%;background:'+cols[i%cols.length]+';will-change:transform,opacity';document.body.appendChild(p);const a=Math.random()*Math.PI*2,v=60+Math.random()*150,dx=Math.cos(a)*v,dy=Math.sin(a)*v-80,rot=(Math.random()*720-360);p.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:'translate('+dx+'px,'+(dy+260)+'px) rotate('+rot+'deg)',opacity:0}],{duration:1100+Math.random()*900,easing:'cubic-bezier(.2,.6,.3,1)'}).onfinish=()=>p.remove()}},
    /* fit a canvas to its CSS box with devicePixelRatio (capped at 2). returns {ctx,w,h,dpr} in CSS pixels */
    fit(canvas){const dpr=Math.min(window.devicePixelRatio||1,2);const r=canvas.getBoundingClientRect();canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w:r.width,h:r.height,dpr}},
    rand(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}},
    todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
    /* open WhatsApp's share sheet with a prefilled text (she chooses whom to send it to; nothing is sent automatically) */
    whatsapp(text){location.href='https://wa.me/?text='+encodeURIComponent(text)}
  };
  /* the keepsake pages stay shut until the envelope may be opened (1 Jan 2027, 00:00 in Pakistan); ?preview=1 is for Fazul */
  G.OPENS_AT=Date.parse('2027-01-01T00:00:00+05:00');
  G.preview=function(){try{if(/[?&]preview=1/.test(location.search))sessionStorage.setItem('nye.preview','1');return sessionStorage.getItem('nye.preview')==='1'}catch(e){return /[?&]preview=1/.test(location.search)}};
  /* a keepsake opened from the letter sits in a frame on top of it (so the music keeps playing): going back just closes that frame */
  G.embedded=function(){try{return window.parent!==window}catch(e){return true}};
  G.close=function(){try{window.parent.postMessage({nye:'close'},'*')}catch(e){}};
  G.gate=function(){if(Date.now()<G.OPENS_AT&&!G.preview()){if(G.embedded())G.close();else location.replace('../index.html')}};
  /* an iPhone only lets sound start at the end of a tap, so that is when the audio is woken */
  try{['click','touchend'].forEach(function(ev){document.addEventListener(ev,function(){if(!ac||ac.state==='suspended')G.unlock()},{capture:true,passive:true})})}catch(e){}
  window.Gajra=G;
})();
