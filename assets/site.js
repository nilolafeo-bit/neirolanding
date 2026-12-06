/* Эврика: фон из нитей и подсветка оглавления. Без зависимостей. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* иллюстрации карточек: прорисовка при появлении на экране */
{
  const cards = document.querySelectorAll('.offer');
  if (cards.length && 'IntersectionObserver' in window && !reduce) {
    document.documentElement.classList.add('js-art');
    const artIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); artIO.unobserve(e.target); } }), {rootMargin: '0px 0px -15% 0px'});
    cards.forEach(c => artIO.observe(c));
  }
  if (reduce) document.querySelectorAll('.art svg').forEach(s => s.pauseAnimations && s.pauseAnimations());
}
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const smooth = t => t*t*(3-2*t);

// оглавление: подсвечиваем раздел, который сейчас на экране
const toc = document.getElementById('toc');
if(toc){
  const links = [...toc.querySelectorAll('a')];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if(e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
  }), {rootMargin:'-40% 0px -55% 0px'});
  document.querySelectorAll('main .sec[id]').forEach(el => io.observe(el));
}

// «Кто вы?»: подходящие разделы поднимаются наверх, выбор запоминается
const pick = document.getElementById('who-pick');
if(pick){
  pick.hidden = false;
  const secs = [...document.querySelectorAll('main .sec[data-for]')];
  const tocLinks = toc ? [...toc.querySelectorAll('a')] : [];
  const apply = aud => {
    pick.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.aud === aud)));
    const rank = el => aud && !(el.dataset.for || '').split(' ').includes(aud) ? 1 : 0;
    secs.forEach((el,i) => el.style.order = rank(el)*50 + i);
    tocLinks.forEach((a,i) => a.style.order = rank(a)*50 + i);
    try{ aud ? localStorage.setItem('aud', aud) : localStorage.removeItem('aud'); }catch(e){}
  };
  pick.addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    apply(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.aud);
  });
  let saved = null; try{ saved = localStorage.getItem('aud'); }catch(e){}
  if(saved && pick.querySelector(`[data-aud="${saved}"]`)) apply(saved);
}

// у каждого раздела своя фигура на фоне
let secFig = null;
const figIO = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting) secFig = Number(e.target.dataset.fig); }), {rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main .sec[data-fig]').forEach(el => figIO.observe(el));

/* ---------- background: hero sculpture -> clear 2D string figures behind the list ---------- */
const cv = document.getElementById('threads'), cx = cv.getContext('2d');
const stage = document.getElementById('stage');
const N = 200;
let VW, VH, d;
function size(){ d = Math.min(devicePixelRatio,1.5); VW = innerWidth; VH = innerHeight; cv.width = VW*d; cv.height = VH*d; cx.setTransform(d,0,0,d,0,0); }
size(); addEventListener('resize', size);

// colours from the channel banner: pink -> orange -> yellow -> teal -> sky
const stops = [[255,79,163],[255,169,77],[247,228,90],[63,224,197],[79,182,255]];
const pal = Array.from({length:64},(_,i)=>{ const f=i/63*(stops.length-1), a=Math.floor(f), b=Math.min(a+1,stops.length-1), u=f-a;
  return `rgb(${stops[a].map((c,j)=>Math.round(c+(stops[b][j]-c)*u)).join(',')})`; });
const col = u => pal[Math.min(63, Math.floor(u*63.99))];

// pointer
const ptr = {x:-9999, y:-9999, tx:-9999, ty:-9999, power:0, target:0};
function setPtr(e){ ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.target = 1; if(ptr.x < -1000){ptr.x=ptr.tx;ptr.y=ptr.ty;} }
addEventListener('pointermove', setPtr);
addEventListener('pointerdown', setPtr);
addEventListener('pointerup', e => { if(e.pointerType !== 'mouse') ptr.target = 0; });
document.addEventListener('pointerleave', () => ptr.target = 0);

/* figures: every one is exactly N strings in unit space, so any figure can melt into any other */
const L = 160, TAU = Math.PI*2;
const circ = a => [Math.cos(a - Math.PI/2), Math.sin(a - Math.PI/2)];
const timesTable = m => Array.from({length:L}, (_,k) => [...circ(k/L*TAU), ...circ(((k*m)%L+L)%L/L*TAU)]);
const FIGS = [
  {name:'кардиоида',      lines: timesTable(2)},
  {name:'нефроида',       lines: timesTable(3)},
  {name:'звезда из парабол',       lines: Array.from({length:L}, (_,k) => { const q = k%4, u = (Math.floor(k/4)+.5)/(L/4), sx = q&1?-1:1, sy = q&2?-1:1; return [0, sy*(1-u), sx*u, 0]; })},
  {name:'эпициклоида',    lines: timesTable(4)},
  {name:'фигура Лиссажу', lines: Array.from({length:L}, (_,k) => { const t = k/L*TAU, P = s => [Math.sin(3*s)*.95, Math.sin(2*s)*.95]; return [...P(t), ...P(t+.42)]; })},
  {name:'четыре лепестка',lines: timesTable(5)},
];
const cur = FIGS[0].lines.map(l => l.slice());
let figIdx = 0;

let t = 0, n = 2, built = 0;
function proj(a, R, tilt, spin, X, Y){
  let x = Math.cos(a)*R, y = Math.sin(a)*R, z;
  const x1 = x*Math.cos(spin); z = -x*Math.sin(spin); x = x1;
  const y1 = y*Math.cos(tilt) - z*Math.sin(tilt); z = y*Math.sin(tilt) + z*Math.cos(tilt); y = y1;
  const p = 2.6/(2.6 + z/R*0.9);
  return [X + x*p, Y + y*p, p];
}
// draw one string, bending it away from the finger/cursor
function str(x1,y1,x2,y2,PR){
  cx.beginPath(); cx.moveTo(x1,y1);
  if(ptr.power > .01){
    const vx = x2-x1, vy = y2-y1, L2 = vx*vx+vy*vy || 1;
    const u = clamp(((ptr.x-x1)*vx + (ptr.y-y1)*vy)/L2, .05, .95);
    const qx = x1+vx*u, qy = y1+vy*u, dx = qx-ptr.x, dy = qy-ptr.y, dist = Math.hypot(dx,dy) || 1;
    if(dist < PR){
      const push = (PR - dist) * 1.5 * ptr.power, ox = qx + dx/dist*push, oy = qy + dy/dist*push;
      cx.quadraticCurveTo(2*ox - (x1+x2)/2, 2*oy - (y1+y2)/2, x2, y2); cx.stroke(); return;
    }
  }
  cx.lineTo(x2,y2); cx.stroke();
}

function sculpture(X, Y, R, fade){
  if(fade < .01) return;
  cx.globalCompositeOperation = 'lighter'; cx.lineWidth = .7;
  const PR = Math.min(VW,VH)*0.2, count = Math.min(N, built);
  const rings = [[0.35 + Math.sin(t*.002)*.2, t*.0016, 1], [1.25, -t*.0012 + 1.2, .55]].slice(0, quality > 1 ? 2 : 1);
  for(const [tilt, spin, alpha] of rings){
    for(let j=0;j<count;j+=(quality > 1 ? 1 : 2)){
      const a1 = j/N*TAU, a2 = (j*n % N)/N*TAU;
      const [x1,y1,p1] = proj(a1,R,tilt,spin,X,Y), [x2,y2,p2] = proj(a2,R,tilt,spin,X,Y);
      cx.strokeStyle = col(j/N); cx.globalAlpha = fade*alpha*.5*((p1+p2)/2)**3;
      str(x1,y1,x2,y2,PR);
    }
  }
}

function figure(X, Y, R, fade){
  if(fade < .01) return;
  const target = FIGS[figIdx].lines;
  for(let i=0;i<L;i++) for(let j=0;j<4;j++) cur[i][j] += (target[i][j] - cur[i][j]) * (reduce ? 1 : 0.035);
  cx.globalCompositeOperation = 'source-over'; cx.lineWidth = 1;
  const PR = Math.min(VW,VH)*0.18;
  for(let i=0;i<L;i++){
    const [a,b,c,e] = cur[i];
    cx.strokeStyle = col(i/L); cx.globalAlpha = fade*.42;
    str(X+a*R, Y+b*R, X+c*R, Y+e*R, PR);
  }
}

const hud = document.querySelector('.hud') || {set innerHTML(v){}};

// экономия: фон перерисовывается, только когда что-то меняется; на слабых устройствах упрощается
let lastSy = -1, lastFig = -1, quality = 2, slowFrames = 0, prevTs = 0, frames = 0;
function converged(){ const tg = FIGS[figIdx].lines; for(let i=0;i<L;i+=7) for(let j=0;j<4;j++) if(Math.abs(tg[i][j]-cur[i][j]) > .002) return false; return true; }

function frame(ts){
  const sy = scrollY, r = stage ? stage.getBoundingClientRect() : {left:0,top:-9999,width:0,height:0,bottom:-9999};
  const k = stage ? smooth(clamp(sy / (r.height*0.9), 0, 1)) : 1;   // 0 = hero, 1 = catalogue
  if(secFig !== null && k >= 1) figIdx = secFig;
  else figIdx = Math.max(0, Math.floor((sy - r.height*0.6) / (VH*0.55))) % FIGS.length;
  if(stage && sy < r.height*0.6) figIdx = 0;
  ptr.x += (ptr.tx - ptr.x)*0.18; ptr.y += (ptr.ty - ptr.y)*0.18;
  ptr.power += (ptr.target - ptr.power)*0.08;

  const still = k >= 1 && sy === lastSy && figIdx === lastFig && ptr.power < .01 && built >= N && converged();
  lastSy = sy; lastFig = figIdx;
  if(still && !reduce){ prevTs = 0; requestAnimationFrame(frame); return; }

  // замер скорости: если кадры долгие, упрощаем картинку, а затем совсем останавливаем анимацию
  if(prevTs && ts){ const dt = ts - prevTs; frames++; if(dt > 34) slowFrames++;
    if(frames >= 90){ if(slowFrames > 45 && quality > 0) quality--; frames = slowFrames = 0; } }
  prevTs = ts || 0;

  if(!reduce && quality > 0) t++;
  n += ([2,3,4,5][Math.floor(t/240) % 4] - n) * 0.02;
  cx.globalAlpha = 1; cx.clearRect(0,0,VW,VH);
  const X = r.left + r.width/2, Y = r.top + r.height/2;
  if(k < 1){
    const glow = cx.createRadialGradient(X,Y,0,X,Y,r.width*.45);
    glow.addColorStop(0,`rgba(247,214,90,${.2*(1-k)})`); glow.addColorStop(1,'rgba(247,214,90,0)');
    cx.fillStyle = glow; cx.fillRect(0,0,VW,VH);
    sculpture(X, Y, r.width*.40, 1-k);
  }
  figure(VW/2, VH/2, Math.min(VW*.62, VH*.42), k);
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  if(built < N) built += reduce ? N : 12;

  hud.innerHTML = k < .5
    ? `k → k·<b>${n.toFixed(2)}</b> mod 200`
    : `фон · <b>${FIGS[figIdx].name}</b> · ${L} нитей`;
  if(reduce || quality === 0) return;            // статичный режим: рисуем только по прокрутке
  requestAnimationFrame(frame);
}
frame(0);
const redraw = () => { if(reduce || quality === 0) requestAnimationFrame(t2 => { for(let i=0;i<(reduce?1:40);i++) frame(t2); }); };
addEventListener('scroll', redraw, {passive:true});
addEventListener('resize', redraw);
