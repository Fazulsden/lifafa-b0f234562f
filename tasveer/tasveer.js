/* Tasveer — her portrait, painted live. Everything happens in this browser; nothing is sent anywhere. */
(function(){
'use strict';
var G=window.Gajra, PH=window.GAJRA_PHOTOS||{};
var qs=new URLSearchParams(location.search);
var ORDER=['sunflower','door','cafe-laugh-a','cafe-smile','emaar-wall-d','us-emaar'];
var META={
  'door':{label:'By the green door',cap:'The cover of my favourite playlist.'},
  'cafe-laugh-a':{label:'Laughing at the café',cap:'That laugh. That exact one.'},
  'cafe-smile':{label:'A smile at the café',cap:'Jaisi ho, waisi.'},
  'emaar-wall-d':{label:'At the sea wall',cap:'You, the sea, and me taking too many photos.'},
  'us-emaar':{label:'The two of us at Emaar',cap:'Us. Bohot fun.'},
  'sunflower':{label:'In the sunflower field',cap:'7 Feb. Hamara wala 14th Feb.'}
};
var STAGES={
  oil:['First, the big colours…','Then the light…','Now the shapes I know by heart…','The little things…','And the details only I notice.'],
  pointillist:['First, the big dots…','Then the light…','Now the shapes I know by heart…','Smaller, smaller…','And the details only I notice.'],
  pencil:['A light sketch first…','Then the shadows…','Now the shapes I know by heart…','The little things…','And the lines only I notice.']
};
/* coarse to fine. R = brush radius in photo pixels, f = how blurred the reference is, thr = error needed to paint */
var LAYERS={
  oil:[
    {R:24,f:8,thr:14,maxSteps:6,coarse:1,jit:10,dur:1.0},
    {R:12,f:4,thr:38,maxSteps:9,coarse:1,jit:10,dur:1.4},
    {R:6,f:2,thr:30,maxSteps:12,jit:8,dur:1.8},
    {R:3,f:2,thr:24,maxSteps:14,jit:6,dur:1.8},
    {R:1.6,f:1,thr:22,maxSteps:10,jit:4,detailOnly:1,dur:1.0}
  ],
  pointillist:[
    {R:10,f:8,grid:1.5,thr:10,jit:38,sat:1.3,skip:.05,dur:1.0},
    {R:6,f:4,grid:1.5,thr:26,jit:32,sat:1.3,dur:1.4},
    {R:3.6,f:2,grid:1.5,thr:24,jit:26,sat:1.25,dur:1.8},
    {R:2.3,f:2,grid:1.45,thr:22,jit:20,sat:1.2,dur:2.0},
    {R:1.5,f:1,grid:1.5,thr:22,jit:12,sat:1.1,detailOnly:1,dur:1.0}
  ],
  pencil:[
    {step:8,len:44,sl:6,w:1.8,a:.14,f:8,thr:.10,gain:4,ang:-.95,coarse:1,minMag:.2,dur:1.2},
    {step:5,len:26,sl:4,w:1.3,a:.20,f:4,thr:.08,gain:4,ang:-.95,coarse:1,minMag:.15,dur:1.5},
    {step:3,len:16,sl:3,w:1.0,a:.26,f:2,thr:.06,gain:5,ang:-.95,minMag:.12,dur:1.8},
    {step:2,len:9,sl:2,w:.9,a:.34,f:2,thr:.06,gain:5,ang:-.95,minMag:.10,dur:1.6},
    {edge:1,step:2,len:12,sl:2,w:.8,a:.40,f:1,ang:0,minMag:.04,dur:1.0}
  ]
};

var saved=G.get('tasveer',null)||{};
function pick(list){for(var i=1;i<arguments.length;i++)if(list.indexOf(arguments[i])>=0)return arguments[i];return list[0]}
var state={
  photo:pick(ORDER,qs.get('photo'),saved.photo,'cafe-laugh-a'),
  style:pick(['oil','pointillist','pencil'],qs.get('style'),saved.style,'oil'),
  started:false,painting:false,done:false
};
var DBG_INSTANT=qs.get('instant')==='1', DBG_AUTO=qs.get('auto')==='1', DBG_LAYERS=parseInt(qs.get('layers')||'0',10)||0;
var REDUCED=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);

var $=function(id){return document.getElementById(id)};
var cv=$('cv'),ctx=cv.getContext('2d'),box=$('box'),frame=$('frame'),note=$('note'),brush=$('brush'),cap=$('cap'),
    thumbs=$('thumbs'),chips=$('chips'),btnPaint=$('paint'),btnSave=$('save'),thread=$('thread');
var runToken=0,rush=false,rnd=G.rand(7),prep={},grains={},curP=null,firstDone=!!saved.done;

function mk(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

/* ---------- preparing a photo: blurred references, gradient fields, a detail map ---------- */
function blurCanvas(src,f){
  var cur=src,w=src.width,h=src.height,steps=Math.max(0,Math.round(Math.log(f)/Math.LN2));
  for(var i=0;i<steps;i++){var nw=Math.max(2,w>>1),nh=Math.max(2,h>>1),c=mk(nw,nh),x=c.getContext('2d');x.imageSmoothingEnabled=true;x.drawImage(cur,0,0,w,h,0,0,nw,nh);cur=c;w=nw;h=nh}
  var out=mk(src.width,src.height),o=out.getContext('2d');o.imageSmoothingEnabled=true;o.imageSmoothingQuality='high';o.drawImage(cur,0,0,w,h,0,0,src.width,src.height);return out;
}
function refData(P,f){
  if(!P.refD[f]){var c=P.refC[f]||(P.refC[f]=blurCanvas(P.srcC,f));P.refD[f]=c.getContext('2d').getImageData(0,0,P.W,P.H).data}
  return P.refD[f];
}
function lumOf(P,f){
  if(!P.lum[f]){var d=refData(P,f),n=P.W*P.H,l=new Float32Array(n);for(var i=0,j=0;i<n;i++,j+=4)l[i]=(0.299*d[j]+0.587*d[j+1]+0.114*d[j+2])/255;P.lum[f]=l}
  return P.lum[f];
}
function field(P,f){
  var l=lumOf(P,f),W=P.W,H=P.H,n=W*H,gx=new Float32Array(n),gy=new Float32Array(n),mg=new Float32Array(n),sum=0;
  for(var y=1;y<H-1;y++)for(var x=1;x<W-1;x++){
    var i=y*W+x,a=l[i-W-1],b=l[i-W],c=l[i-W+1],d=l[i-1],e=l[i+1],p=l[i+W-1],q=l[i+W],r=l[i+W+1];
    var sx=(c+2*e+r)-(a+2*d+p),sy=(p+2*q+r)-(a+2*b+c),m=Math.sqrt(sx*sx+sy*sy);gx[i]=sx;gy[i]=sy;mg[i]=m;sum+=m;
  }
  return {gx:gx,gy:gy,mg:mg,mean:sum/n||1e-6};
}
function detailMap(F,W,H){
  var dw=Math.ceil(W/8),dh=Math.ceil(H/8),d=new Float32Array(dw*dh),cnt=new Uint16Array(dw*dh),x,y,k;
  for(y=0;y<H;y++)for(x=0;x<W;x++){k=(y>>3)*dw+(x>>3);d[k]+=F.mg[y*W+x];cnt[k]++}
  for(k=0;k<d.length;k++)d[k]=Math.min(1,d[k]/(cnt[k]||1)/(2.4*F.mean));
  var o=new Float32Array(dw*dh);
  for(y=0;y<dh;y++)for(x=0;x<dw;x++){var s=0,n=0;for(var yy=y-1;yy<=y+1;yy++)for(var xx=x-1;xx<=x+1;xx++){if(xx<0||yy<0||xx>=dw||yy>=dh)continue;s+=d[yy*dw+xx];n++}o[y*dw+x]=s/n}
  return {d:o,dw:dw};
}
function detAt(P,x,y){return P.detail.d[(y>>3)*P.detail.dw+(x>>3)]||0}
function makeGrain(W,H){
  var key=W+'x'+H;if(grains[key])return grains[key];
  var c=mk(W,H),x=c.getContext('2d'),im=x.createImageData(W,H),d=im.data,r=G.rand(77);
  for(var y=0;y<H;y++)for(var xx=0;xx<W;xx++){
    var i=(y*W+xx)*4,weave=(Math.sin(xx*1.05+y*.06)+Math.sin(y*1.25+xx*.05))*5+10,v=255-r()*r()*64-weave;
    d[i]=v;d[i+1]=v-1;d[i+2]=v-5;d[i+3]=255;
  }
  x.putImageData(im,0,0);return grains[key]=c;
}
function build(id,im){
  var W=im.naturalWidth,H=im.naturalHeight,s=Math.min(1,640/Math.max(W,H));W=Math.round(W*s);H=Math.round(H*s);
  var srcC=mk(W,H);srcC.getContext('2d').drawImage(im,0,0,W,H);
  var P={id:id,W:W,H:H,srcC:srcC,refC:{1:srcC},refD:{},lum:{},tone:{}};
  P.fine=field(P,2);P.coarse=field(P,8);P.detail=detailMap(P.fine,W,H);P.grain=makeGrain(W,H);
  /* levels for the pencil: stretch the photo's own darkest and lightest tones, lift night photos a little */
  var l=lumOf(P,1),hist=new Uint32Array(256),n=W*H,i,acc=0,lo=0,hi=255,med=128;
  for(i=0;i<n;i++)hist[(l[i]*255)|0]++;
  for(i=0;i<256;i++){acc+=hist[i];if(acc<n*.02)lo=i;if(acc<n*.5)med=i;if(acc<n*.985)hi=i}
  P.lo=lo/255;P.hi=Math.max(P.lo+.2,hi/255);var m=(med/255-P.lo)/(P.hi-P.lo);P.gamma=m<.3?.62:m<.45?.78:.92;
  return P;
}
function loadPhoto(id){
  if(prep[id])return prep[id];
  return prep[id]=new Promise(function(res,rej){var im=new Image();im.onload=function(){try{res(build(id,im))}catch(e){rej(e)}};im.onerror=rej;im.src=PH[id]});
}
function toneOf(P,f){
  if(!P.tone[f]){var l=lumOf(P,f),n=l.length,t=new Float32Array(n),k=1/(P.hi-P.lo);for(var i=0;i<n;i++)t[i]=Math.pow(clamp((l[i]-P.lo)*k,0,1),P.gamma);P.tone[f]=t}
  return P.tone[f];
}
function grayOf(P){
  if(!P.grayC){var t=toneOf(P,1),c=mk(P.W,P.H),x=c.getContext('2d'),im=x.createImageData(P.W,P.H),d=im.data;
    for(var i=0,j=0;i<t.length;i++,j+=4){var v=38+t[i]*217;d[j]=v+3;d[j+1]=v;d[j+2]=v-6;d[j+3]=255}
    x.putImageData(im,0,0);P.grayC=c}
  return P.grayC;
}

/* ---------- planning strokes for one layer (the canvas is read once per layer) ---------- */
function planOil(P,L,cur){
  var W=P.W,H=P.H,ref=refData(P,L.f),F=L.coarse?P.coarse:P.fine,step=Math.max(2,Math.round(L.R)),sub=step>=12?3:step>=6?2:1,out=[];
  for(var cy=0;cy<H;cy+=step)for(var cx=0;cx<W;cx+=step){
    var sum=0,n=0,best=-1,bx=cx,by=cy,ye=Math.min(H,cy+step),xe=Math.min(W,cx+step);
    for(var y=cy;y<ye;y+=sub)for(var x=cx;x<xe;x+=sub){
      var i=(y*W+x)*4,dr=cur[i]-ref[i],dg=cur[i+1]-ref[i+1],db=cur[i+2]-ref[i+2],e=Math.sqrt(dr*dr+dg*dg+db*db);
      sum+=e;n++;if(e>best){best=e;bx=x;by=y}
    }
    var det=detAt(P,bx,by),T=L.detailOnly?L.thr*(1.7-1.3*det):L.thr*(1.15-.7*det);
    if(sum/n>T)out.push(oilStroke(P,L,F,ref,cur,bx,by));
  }
  return out;
}
function oilStroke(P,L,F,ref,cur,x0,y0){
  var W=P.W,H=P.H,i=(y0*W+x0)*4,j=(rnd()-.5)*L.jit;
  var r=clamp(ref[i]+j+(rnd()-.5)*L.jit*.6,0,255),g=clamp(ref[i+1]+j+(rnd()-.5)*L.jit*.6,0,255),b=clamp(ref[i+2]+j+(rnd()-.5)*L.jit*.6,0,255);
  var pts=[x0,y0],x=x0,y=y0,ldx=0,ldy=0,sl=L.R*.9,minMag=L.coarse?.02:.035;
  for(var k=0;k<L.maxSteps;k++){
    var p=(y|0)*W+(x|0),q=p*4;
    if(k>=2){
      var a1=ref[q]-cur[q],a2=ref[q+1]-cur[q+1],a3=ref[q+2]-cur[q+2],b1=ref[q]-r,b2=ref[q+1]-g,b3=ref[q+2]-b;
      if(a1*a1+a2*a2+a3*a3<b1*b1+b2*b2+b3*b3)break;
    }
    var gx=F.gx[p],gy=F.gy[p],mg=F.mg[p],dx,dy;
    if(mg<minMag){
      if(k===0){var a=.7+(rnd()-.5)*1.4;dx=Math.cos(a);dy=Math.sin(a)}else{dx=ldx;dy=ldy}
    }else{
      dx=-gy/mg;dy=gx/mg;
      if(k===0){if(rnd()<.5){dx=-dx;dy=-dy}}
      else{if(dx*ldx+dy*ldy<0){dx=-dx;dy=-dy}dx=.6*dx+.4*ldx;dy=.6*dy+.4*ldy;var m=Math.sqrt(dx*dx+dy*dy)||1;dx/=m;dy/=m}
    }
    x+=dx*sl;y+=dy*sl;if(x<0||y<0||x>=W||y>=H)break;
    pts.push(x,y);ldx=dx;ldy=dy;
  }
  return {t:0,p:pts,r:r|0,g:g|0,b:b|0,R:L.R};
}
function planDots(P,L,cur){
  var W=P.W,H=P.H,ref=refData(P,L.f),step=L.R*L.grid,out=[];
  for(var cy=0;cy<H;cy+=step)for(var cx=0;cx<W;cx+=step){
    var x=clamp((cx+rnd()*step)|0,0,W-1),y=clamp((cy+rnd()*step)|0,0,H-1),i=(y*W+x)*4;
    var dr=cur[i]-ref[i],dg=cur[i+1]-ref[i+1],db=cur[i+2]-ref[i+2],e=Math.sqrt(dr*dr+dg*dg+db*db);
    var det=detAt(P,x,y),T=L.detailOnly?L.thr*(1.7-1.3*det):L.thr*(1.15-.7*det);
    if(e<=T)continue;if(L.skip&&rnd()<L.skip)continue;
    var r=ref[i],g=ref[i+1],b=ref[i+2],m=(r+g+b)/3;
    r=clamp(m+(r-m)*L.sat+(rnd()-.5)*L.jit,0,255);g=clamp(m+(g-m)*L.sat+(rnd()-.5)*L.jit,0,255);b=clamp(m+(b-m)*L.sat+(rnd()-.5)*L.jit,0,255);
    out.push({t:1,p:[x+.5,y+.5],rad:L.R*(.8+rnd()*.4),r:r|0,g:g|0,b:b|0});
  }
  return out;
}
function planPencil(P,L,cur){
  var W=P.W,H=P.H,tone=toneOf(P,L.f),F=L.coarse?P.coarse:P.fine,step=L.step,out=[],edgeMin=P.fine.mean*2.6;
  for(var cy=0;cy<H;cy+=step)for(var cx=0;cx<W;cx+=step){
    var x=clamp((cx+rnd()*step)|0,1,W-2),y=clamp((cy+rnd()*step)|0,1,H-2),k=y*W+x,i=k*4;
    var c=(0.299*cur[i]+0.587*cur[i+1]+0.114*cur[i+2])/255,def=c-tone[k]*.94;
    if(L.edge){if(F.mg[k]<edgeMin||rnd()>.55||def<.02)continue;def=Math.max(def,.25)}
    else{var det=detAt(P,x,y);if(def<L.thr*(1.1-.5*det))continue;if(rnd()>def*L.gain)continue}
    out.push(pencilStroke(P,L,F,tone,x,y,def,false));
    if(def>.42&&!L.edge)out.push(pencilStroke(P,L,F,tone,x,y,def,true));
  }
  return out;
}
function pencilStroke(P,L,F,tone,x0,y0,def,cross){
  var W=P.W,H=P.H,pts=[x0,y0],x=x0,y=y0,ldx=0,ldy=0,t0=tone[y0*W+x0],n=Math.max(2,Math.round(L.len/L.sl*(.6+rnd()*.8)));
  var base=(cross?L.ang+1.45:L.ang)+(rnd()-.5)*.3,cb=Math.cos(base),sb=Math.sin(base);
  /* start a little behind the point so the hatch is centred on it */
  if(!L.edge){x=clamp(x0-cb*L.len*.4,0,W-1);y=clamp(y0-sb*L.len*.4,0,H-1);pts=[x,y]}
  for(var s=0;s<n;s++){
    var k=(y|0)*W+(x|0),gx=F.gx[k],gy=F.gy[k],mg=F.mg[k],dx,dy;
    if(mg>L.minMag&&!cross){
      dx=-gy/mg;dy=gx/mg;
      if(s===0){if(dx*cb+dy*sb<0){dx=-dx;dy=-dy}}
      else{if(dx*ldx+dy*ldy<0){dx=-dx;dy=-dy}dx=.6*dx+.4*ldx;dy=.6*dy+.4*ldy;var m=Math.sqrt(dx*dx+dy*dy)||1;dx/=m;dy/=m}
    }else if(s===0){dx=cb;dy=sb}else{dx=ldx;dy=ldy}
    x+=dx*L.sl;y+=dy*L.sl;if(x<0||y<0||x>=W||y>=H)break;
    if(tone[(y|0)*W+(x|0)]>t0+.2)break;
    pts.push(x,y);ldx=dx;ldy=dy;
  }
  return {t:2,p:pts,w:L.w*(.8+rnd()*.4),a:Math.min(.8,L.a*(.7+def*1.2))};
}
/* paint from where the eye goes first, outward, loosely */
function order(list,P){
  var fx=P.W*.5,fy=P.H*.42,md=Math.sqrt(P.W*P.W+P.H*P.H)*.6;
  for(var i=0;i<list.length;i++){var s=list[i],dx=s.p[0]-fx,dy=s.p[1]-fy;s.k=Math.sqrt(dx*dx+dy*dy)/md*.55+rnd()}
  list.sort(function(a,b){return a.k-b.k});return list;
}

/* ---------- drawing ---------- */
function trace(p,ox,oy){
  var n=p.length;ctx.beginPath();ctx.moveTo(p[0]+ox,p[1]+oy);
  if(n===2){ctx.lineTo(p[0]+ox+.01,p[1]+oy+.01);return}
  for(var i=2;i<n-2;i+=2)ctx.quadraticCurveTo(p[i]+ox,p[i+1]+oy,(p[i]+p[i+2])/2+ox,(p[i+1]+p[i+3])/2+oy);
  ctx.lineTo(p[n-2]+ox,p[n-1]+oy);
}
function drawStroke(s){
  if(s.t===0){
    ctx.lineWidth=s.R*1.85;ctx.strokeStyle='rgba('+s.r+','+s.g+','+s.b+',.93)';trace(s.p,0,0);ctx.stroke();
    if(s.R>=3){ /* a little impasto: a lit edge and a shadowed edge */
      ctx.lineWidth=Math.max(1,s.R*.42);
      ctx.strokeStyle='rgba(255,248,230,.11)';trace(s.p,-s.R*.38,-s.R*.38);ctx.stroke();
      ctx.strokeStyle='rgba(30,12,0,.10)';trace(s.p,s.R*.42,s.R*.42);ctx.stroke();
    }
  }else if(s.t===1){
    ctx.fillStyle='rgba('+s.r+','+s.g+','+s.b+',.94)';ctx.beginPath();ctx.arc(s.p[0],s.p[1],s.rad,0,6.2832);ctx.fill();
  }else{
    ctx.lineWidth=s.w;ctx.strokeStyle='rgba(44,40,52,'+s.a.toFixed(3)+')';trace(s.p,0,0);ctx.stroke();
  }
}
function blank(P){
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle='#f6efdf';ctx.fillRect(0,0,P.W,P.H);
  ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.55;ctx.drawImage(P.grain,0,0);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}
function setCanvas(P){
  if(cv.width!==P.W||cv.height!==P.H){cv.width=P.W;cv.height=P.H}
  ctx.lineCap='round';ctx.lineJoin='round';curP=P;
}
function easeOut(t){return 1-(1-t)*(1-t)}
function easeOutCubic(t){return 1-Math.pow(1-t,3)}

/* ---------- the finish: the photo breathed softly back in, paper grain, and a signature ---------- */
function finish(P,token,instant){
  var style=state.style,W=P.W,H=P.H,snap=mk(W,H),sx=snap.getContext('2d');sx.drawImage(cv,0,0);
  var fs=Math.round(W*.062),sgx=W-Math.round(W*.05),sgy=H-Math.round(W*.045),sw=fs*2.6,dark=true;
  try{var d=sx.getImageData(Math.max(0,sgx-sw)|0,Math.max(0,sgy-fs)|0,sw|0,fs|0).data,s=0,n=0;for(var i=0;i<d.length;i+=16){s+=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];n++}dark=s/n<140}catch(e){}
  function comp(t){
    var a=easeOutCubic(Math.min(1,t/.65));
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.drawImage(snap,0,0);
    if(style==='pencil'){ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.34*a;ctx.drawImage(grayOf(P),0,0)}
    else{
      ctx.globalAlpha=(style==='oil'?.24:.15)*a;ctx.drawImage(P.srcC,0,0);
      ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.2*a;ctx.drawImage(P.srcC,0,0);
    }
    ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.2*a;ctx.drawImage(P.grain,0,0);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    var st=clamp((t-.5)/.5,0,1);
    if(st>0){
      ctx.save();ctx.font='700 '+fs+'px Caveat,"Segoe Print","Bradley Hand",cursive';ctx.textAlign='right';ctx.textBaseline='alphabetic';
      var tw=ctx.measureText('Fazul').width+8;
      ctx.beginPath();ctx.rect(sgx-tw,sgy-fs*1.2,tw*easeOut(st)+2,fs*1.7);ctx.clip();
      ctx.fillStyle=dark?'rgba(255,250,240,.9)':(style==='pencil'?'rgba(44,40,52,.85)':'rgba(122,31,61,.9)');
      ctx.shadowColor=dark?'rgba(0,0,0,.45)':'rgba(255,250,240,.5)';ctx.shadowBlur=3;
      ctx.fillText('Fazul',sgx,sgy);ctx.restore();
    }
  }
  if(instant){comp(1);done(P,token);return}
  var t0=0,D=1200;
  (function tick(now){
    if(token!==runToken)return;
    if(!t0)t0=now;var t=Math.max(0,Math.min(1,(now-t0)/D));comp(t);
    if(t<1)requestAnimationFrame(tick);else done(P,token);
  })(performance.now());
}
function done(P,token){
  if(token!==runToken)return;
  state.painting=false;state.done=true;setProgress(1);ui();
  setCap(META[state.photo].cap,false);
  frame.classList.remove('done');void frame.offsetWidth;frame.classList.add('done');
  var r=frame.getBoundingClientRect(),first=!firstDone;
  G.bloom('tasveer');G.chime();G.haptic(first?[14,40,14]:12);
  if(!REDUCED)G.petals(r.left+r.width/2,r.top+r.height*.45,first?26:14);
  var s=G.get('tasveer',null)||{};s.photo=state.photo;s.style=state.style;s.done=1;s.seen=s.seen||{};
  var before=Object.keys(s.seen).length;s.seen[state.photo]=1;var after=Object.keys(s.seen).length;G.set('tasveer',s);firstDone=true;
  if(before<ORDER.length&&after===ORDER.length)setTimeout(function(){G.toast('All six. I would hang every one of them.',3600)},1300);
  else if(first)setTimeout(function(){G.toast('Try another photo, or another style.',2800)},1600);
}

/* ---------- the run ---------- */
function plan(P,L){
  var cur=ctx.getImageData(0,0,P.W,P.H).data;
  var list=state.style==='oil'?planOil(P,L,cur):state.style==='pointillist'?planDots(P,L,cur):planPencil(P,L,cur);
  return order(list,P);
}
function start(instant){
  if(!PH[state.photo]){G.toast('The photos did not load. Open this from the gajra folder.');return}
  var token=++runToken;rush=false;state.started=true;state.painting=true;state.done=false;
  note.classList.add('off');setProgress(0);ui();
  loadPhoto(state.photo).then(function(P){
    if(token!==runToken)return;
    setCanvas(P);blank(P);rnd=G.rand(hash(state.photo+'/'+state.style)||1);
    var layers=LAYERS[state.style],li=0,list=null,si=0,t0=0,bx=P.W*.5,by=P.H*.4;
    var nStrokes=0;function drawTo(n){nStrokes+=Math.max(0,n-si);for(;si<n;si++)drawStroke(list[si])}
    function rest(maxL){if(list){drawTo(list.length);li++;list=null}for(;li<maxL;li++){list=plan(P,layers[li]);si=0;drawTo(list.length)}list=null}
    if(instant||REDUCED){
      var maxL=DBG_LAYERS?Math.min(DBG_LAYERS,layers.length):layers.length,tm=performance.now();rest(maxL);if(DBG_INSTANT||DBG_LAYERS)console.log('tasveer instant '+state.style+' '+Math.round(performance.now()-tm)+'ms strokes='+nStrokes);
      if(maxL<layers.length){state.painting=false;setCap(STAGES[state.style][maxL-1],true);setProgress(maxL/layers.length);ui();return}
      finish(P,token,!REDUCED);return;
    }
    brush.classList.add('on');
    function frameStep(now){
      if(token!==runToken)return;
      if(rush){rest(layers.length);brush.classList.remove('on');setProgress(1);finish(P,token,false);return}
      if(!list){list=plan(P,layers[li]);si=0;t0=now;setCap(STAGES[state.style][li],true);G.blip(G.note([-9,-5,-2,0,3][li]),.4,'sine',.045)}
      var L=layers[li],t=Math.min(1,(now-t0)/(L.dur*1000)),n=Math.ceil(list.length*easeOut(t));
      drawTo(n);
      if(si>0){
        var s=list[si-1],k=cv.clientWidth/P.W;bx+=(s.p[0]-bx)*.3;by+=(s.p[1]-by)*.3;
        brush.style.transform='translate3d('+(bx*k).toFixed(1)+'px,'+(by*k).toFixed(1)+'px,0) rotate('+(Math.sin(now/95)*9).toFixed(1)+'deg)';
        if(s.t===2)brush.style.setProperty('--tip','#3a3644');else brush.style.setProperty('--tip','rgb('+s.r+','+s.g+','+s.b+')');
      }
      setProgress((li+t)/layers.length*.94);
      if(t>=1){li++;list=null;if(li>=layers.length){brush.classList.remove('on');finish(P,token,false);return}}
      requestAnimationFrame(frameStep);
    }
    requestAnimationFrame(frameStep);
  }).catch(function(){state.painting=false;ui();G.toast('That photo would not open. Try another one.')});
}
/* show the bare paper for the chosen photo (before the first Paint) */
function showBlank(){
  var token=++runToken;state.painting=false;state.done=false;setProgress(0);ui();
  if(!PH[state.photo])return;
  loadPhoto(state.photo).then(function(P){if(token!==runToken)return;setCanvas(P);blank(P)}).catch(function(){});
}

/* ---------- ui ---------- */
function setProgress(p){thread.style.setProperty('--p',p.toFixed(3))}
function setCap(text,status){cap.classList.toggle('status',!!status);cap.innerHTML='';var s=document.createElement('span');s.textContent=text;cap.appendChild(s)}
function pop(el){el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')}
function ui(){
  Array.prototype.forEach.call(thumbs.children,function(b){b.setAttribute('aria-pressed',b.dataset.photo===state.photo?'true':'false')});
  Array.prototype.forEach.call(chips.children,function(b){b.setAttribute('aria-pressed',b.dataset.style===state.style?'true':'false')});
  btnPaint.textContent=state.painting?'Painting…':state.done?'Paint again':'Paint';
  btnSave.disabled=!state.done;
}
function remember(){var s=G.get('tasveer',null)||{};s.photo=state.photo;s.style=state.style;G.set('tasveer',s)}
function choose(){remember();if(state.started)start(false);else{showBlank();setCap('Pick a photo. Pick a style.',true)}}
ORDER.forEach(function(id){
  if(!PH[id])return;
  var b=document.createElement('button');b.type='button';b.dataset.photo=id;b.setAttribute('aria-label',META[id].label);
  var im=document.createElement('img');im.alt='';im.src=PH[id];im.decoding='async';b.appendChild(im);
  b.addEventListener('click',function(){G.unlock();G.haptic(8);pop(b);if(state.photo===id&&state.painting)return;state.photo=id;G.blip(G.note(5),.12,'sine',.05);choose()});
  thumbs.appendChild(b);
});
Array.prototype.forEach.call(chips.children,function(b){
  b.addEventListener('click',function(){G.unlock();G.haptic(8);pop(b);if(state.style===b.dataset.style&&state.painting)return;state.style=b.dataset.style;G.blip(G.note(7),.12,'sine',.05);choose()});
});
function tapPaint(){G.unlock();G.haptic(12);if(state.painting){rush=true;return}start(false)}
btnPaint.addEventListener('click',function(){pop(btnPaint);tapPaint()});
box.addEventListener('click',function(){if(!state.started)tapPaint();else if(state.painting){G.unlock();rush=true}});

/* ---------- save: the painting on a cream mount with its caption, as a PNG ---------- */
function save(){
  if(!state.done||!curP)return;
  var P=curP,s=2,m=56,bot=150,c=mk(P.W*s+m*2,P.H*s+m+bot),x=c.getContext('2d');
  x.fillStyle='#f6efdf';x.fillRect(0,0,c.width,c.height);
  x.globalCompositeOperation='multiply';x.globalAlpha=.4;
  for(var gy=0;gy<c.height;gy+=P.H)for(var gx=0;gx<c.width;gx+=P.W)x.drawImage(P.grain,gx,gy);
  x.globalCompositeOperation='source-over';x.globalAlpha=1;
  x.save();x.shadowColor='rgba(40,25,5,.35)';x.shadowBlur=22;x.shadowOffsetY=8;x.fillStyle='#fff';x.fillRect(m,m,P.W*s,P.H*s);x.restore();
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(cv,m,m,P.W*s,P.H*s);
  x.strokeStyle='#c8924a';x.lineWidth=3;x.strokeRect(m-12,m-12,P.W*s+24,P.H*s+24);
  x.fillStyle='#22302b';x.textAlign='center';x.font='700 60px Caveat,"Segoe Print","Bradley Hand",cursive';
  x.fillText(META[state.photo].cap,c.width/2,P.H*s+m+96,c.width-90);
  var name='tasveer-'+state.photo+'-'+state.style+'.png';
  function deliver(url,revoke){
    if('download' in HTMLAnchorElement.prototype){var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();G.toast('Saved. It is yours.')}
    else{window.open(url,'_blank');G.toast('Press and hold the picture to save it.',3200)}
    if(revoke)setTimeout(function(){URL.revokeObjectURL(url)},8000);
  }
  try{
    if(c.toBlob)c.toBlob(function(b){if(b)deliver(URL.createObjectURL(b),true);else deliver(c.toDataURL('image/png'),false)},'image/png');
    else deliver(c.toDataURL('image/png'),false);
  }catch(e){G.toast('Could not save here. A screenshot works too.')}
}
btnSave.addEventListener('click',function(){G.unlock();G.haptic(10);pop(btnSave);save()});

/* ---------- go ---------- */
G.gate();G.back();
try{if(document.fonts&&document.fonts.load)document.fonts.load('700 30px Caveat')}catch(e){}
ui();
if(DBG_INSTANT||DBG_LAYERS)start(true);
else if(DBG_AUTO)start(false);
else showBlank();
})();
