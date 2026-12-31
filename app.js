const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const wait = ms => new Promise(r => setTimeout(r, ms));
/* sheets are unpacked ahead of time, so the first scroll does not stutter */
const load = (src, late) => { const i = new Image(), go = () => { i.src = src; i.decode().then(() => createImageBitmap(i)).then(b => { i.ready = b; }).catch(() => {}); }; late ? addEventListener('load', go, { once: true }) : go(); return i; };

/* ---------- sprite sheets: the batsman's swing and the bowler's run-up, both taken from King of Cricket ---------- */
const swingVR = load('img/swing-vr.webp'), swing = load('img/swing.webp', true), runup = load('img/runup.webp');
const POSE = [0, 9, 11, 12, 13, 14, 16, 19, 22, 24, 26, 28, 30, 33]; // time of each swing frame in the game
const draw = (cv, sheet, cols, i) => {
  if (!sheet.complete || !sheet.naturalWidth || cv._i === i) return;
  const g = cv.getContext('2d'), w = cv.width, h = cv.height; cv._i = i;
  g.clearRect(0, 0, w, h); g.drawImage(sheet.ready || sheet, (i % cols) * w, (i / cols | 0) * h, w, h, 0, 0, w, h);
};
const drawSwing = (cv, i) => draw(cv, cv === bat ? swingVR : swing, 7, i); // the hero batsman wears the headset
/* plays frames against the clock, so the swing takes the same time on every screen */
const run = (ms, step) => new Promise(done => { const t0 = performance.now(); const f = now => { const t = Math.max(0, now - t0); step(Math.min(t, ms)); t < ms ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
const swingAt = (cv, t, ms = 26) => { let i = 0; while (i < 13 && POSE[i + 1] * ms <= t) i++; drawSwing(cv, i); };
const playSwing = async cv => {
  if (cv._busy) return; cv._busy = 1;
  if (cv._i > 0) await run(260, t => drawSwing(cv, Math.round(13 * (1 - t / 260))));
  await run(33 * 26, t => swingAt(cv, t)); cv._busy = 0;
};

/* ---------- hero ---------- */
const stage = $('#stage'), bat = $('#bat canvas'), ball = $('#ball'), pizzas = $$('.pz'), crew = $('.crew'), tip = $('.tip');
let lean = 0, leanV = 0, target = 0, unit = 1;
const measure = () => { unit = stage.offsetWidth / 640; };
const at = (x, y, s = 1, r = 0) => { ball.style.transform = `translate(${(x - 23) * unit}px,${(y - 23) * unit}px) scale(${s}) rotate(${r}deg)`; };
let playing = false;
async function hit() {
  if (playing) return; playing = true; tip.classList.add('off');
  if (CALM) { drawSwing(bat, bat._i === 13 ? 0 : 13); playing = false; return; }
  if (bat._i > 0) await run(280, t => drawSwing(bat, Math.round(13 * (1 - t / 280))));
  ball.style.opacity = 1; let struck = false;
  const small = innerWidth < 901, x0 = small ? 716 : 800;
  await run(1750, t => {
    swingAt(bat, t);
    if (t < 494) { const k = t / 494, b = k < .7 ? k / .7 : (k - .7) / .3; at(lerp(x0, 414, k), k < .7 ? lerp(210, 408, b * b) : lerp(408, 366, Math.sin(b * Math.PI / 2)), .9, -k * 500); }
    else { if (!struck) { struck = true; leanV += 5.2; wake(); } const k = (t - 494) / 1256; at(414 + k * (small ? 420 : 640), 366 - k * 900 + k * k * 420, 1 + k * .7, k * 900); ball.style.opacity = k > .85 ? (1 - k) / .15 : 1; }
  });
  ball.style.opacity = 0; playing = false;
}
$('#bat').addEventListener('click', hit);
async function opening() {
  measure();
  await Promise.race([Promise.all([swingVR.decode(), ...$$('#stage img').map(i => i.decode())]).catch(() => {}), wait(2500)]);
  if (CALM) { drawSwing(bat, 13); ball.style.opacity = 1; at(580, 74, 1.25); return; }
  drawSwing(bat, 0); document.documentElement.classList.add('go');
  const spring = 'cubic-bezier(.3,0,.5,1)', out = 'cubic-bezier(.2,.75,.15,1)';
  $$('.ln>span').forEach((e, i) => e.animate([{ transform: 'translateY(115%)' }, { transform: 'none' }], { duration: 950, delay: i * 110, easing: out, fill: 'backwards' }));
  $$('.say p,.acts').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: 380 + i * 110, easing: out, fill: 'backwards' }));
  $('.disc').animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 1000, delay: 120, easing: out, fill: 'backwards' });
  const drop = (e, d, h) => e.animate([{ transform: `translateY(${-h * unit}px) rotate(7deg)`, opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' }, { opacity: 1, offset: .2 }, { transform: 'translateY(0) rotate(0) scale(1.03,.93)', offset: .62, easing: spring }, { transform: `translateY(${-9 * unit}px)`, offset: .8, easing: 'ease-in' }, { transform: 'none' }], { duration: 560, delay: d, fill: 'backwards' });
  pizzas.forEach((p, i) => { drop(p, 420 + i * 150, 620); setTimeout(() => { leanV += (i % 2 ? 1 : -1) * 1.1; wake(); }, 770 + i * 150); });
  drop($('.hero .wkt'), 1250, 480); const last = drop($('#bat'), 1400, 520);
  tip.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 3300, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' });
  await last.finished.catch(() => {}); await wait(350);
  if (scrollY < innerHeight * .6) { await hit(); await wait(500); tip.classList.remove('off'); }
}

/* ---------- King of Cricket: scrolling runs the bowler in ---------- */
const crick = $('#crick'), runner = $('#run'), ball2 = $('#ball2'), wkt = $('#wkt'), shade = $('#bshade');
const smooth = new Map(); let sizes = {};
const readSizes = () => { const c = getComputedStyle(crick); sizes = { H: +c.getPropertyValue('--H'), B: +c.getPropertyValue('--B'), w: crick.clientWidth / 100, small: innerWidth <= 640 }; };
let bowled = false;
function bowl(p) {
  const { H, B, w, small } = sizes, fw = H * 320 / 501, step = H * 230 / 501, stop = small ? 36 : 40, start = 104;
  const a = clamp(p / .6), b = clamp((p - .6) / .22), c = clamp((p - .775) / .165);
  const x = a < 1 ? lerp(start, stop + step * .9, a) : lerp(stop + step * .9, stop, Math.min(1, b * 1.8));
  let i;
  if (a < 1) { const k = ((start - x) / step + .5) % 2, j = Math.round((k < 1 ? k : 2 - k) * 10); i = clamp(j, 0, 10); }
  else i = 11 + Math.min(8, Math.floor(b * 9));
  draw(runner, runup, 10, i);
  runner.style.transform = `translate3d(${x * w}px,0,0)`; shade.style.transform = `translate3d(${(x + fw * .1) * w}px,0,0)`;
  const hx = stop + fw * .05, hy = B - H * .975 + H * .335, tx = small ? 8 : 9, ty = B - (small ? 17 : 11), g = B - (small ? 3 : 1.6), bx = lerp(hx, tx, .6), d = small ? 2.7 : 1.5;
  const px = lerp(hx, tx, c), py = c < .6 ? lerp(hy, g, (c / .6) ** 1.6) : lerp(g, ty, Math.sin((c - .6) / .4 * Math.PI / 2));
  ball2.style.opacity = c > 0 && c < 1 ? 1 : 0; ball2.style.transform = `translate3d(${(px - d) * w}px,${(py - d) * w}px,0) rotate(${-c * 900}deg)`;
  if ((c >= 1) !== bowled) { bowled = c >= 1; scatter(bowled); }
}
const mess = [[-9, 4, -24], [-5, -7, -12], [2, 0, 7], [-46, -120, -210], [38, -150, 260]];
const scatter = on => $$('img', wkt).forEach((e, i) => { const [x, y, r] = mess[i]; e.style.transition = `transform ${on ? .7 : .35}s cubic-bezier(.15,.8,.3,1)`; e.style.transformOrigin = '50% 100%'; e.style.transform = on ? `translate(${x * sizes.w * (i > 2 ? .13 : .1)}px,${y * sizes.w * (i > 2 ? .13 : .06)}px) rotate(${r}deg)` : 'none'; });

/* ---------- one loop for everything that moves; it sleeps when nothing changes ---------- */
let awake = 0, looping = false, lastY = scrollY, last = 0;
const drift = $$('[data-d]'), deep = $$('.big,.tall');
const near = e => { const r = e.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200 ? r : null; };
function frame(now) {
  const dt = Math.min(.032, (now - last) / 1000 || .016); last = now; const y = scrollY, vy = y - lastY; lastY = y;
  if (!CALM) {
    leanV += clamp(vy, -60, 60) * .035;
    leanV += (-(lean - target) * 70 - leanV * 4.2) * dt; lean += leanV * dt; lean = clamp(lean, -1.4, 1.4);
    if (y < innerHeight * 1.3) {
      pizzas.forEach((p, i) => { const k = (i / 4) ** 1.7; p.style.translate = `${lean * k * 34 * unit}px ${Math.abs(lean) * k * 5 * unit}px`; p.style.rotate = `${lean * i * 1.5}deg`; });
      crew.style.translate = `${lean * 40 * unit}px ${Math.abs(lean) * 6 * unit}px`; crew.style.rotate = `${lean * 7}deg`;
    }
    drift.forEach(e => { const r = near(e.parentElement); if (r) e.style.translate = `0 ${((r.top + r.height / 2) - innerHeight / 2) * -e.dataset.d}px`; });
  }
  deep.forEach(e => { const r = near(e); if (r) e.style.setProperty('--p', CALM ? .5 : clamp(1 - (r.top + r.height) / (innerHeight + r.height)).toFixed(3)); });
  const r = near(crick);
  if (r) { const goal = CALM ? .74 : clamp((innerHeight * .74 - r.top) / (r.height * .55 + innerHeight * .3)); const was = smooth.get(crick) ?? goal, p = CALM ? goal : lerp(was, goal, 1 - Math.exp(-dt * 9)); smooth.set(crick, p); bowl(p); if (Math.abs(p - goal) > .0008) awake = now + 200; }
  if (Math.abs(leanV) > .01 || Math.abs(lean - target) > .004) awake = Math.max(awake, now + 60);
  if (now < awake) requestAnimationFrame(frame); else looping = false;
}
function wake(ms = 250) { awake = Math.max(awake, performance.now() + ms); if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); } }

/* ---------- pieces arrive as you reach them ---------- */
$$('.big,.tall,.pts .ph').forEach(e => { const w = e; w.classList.add('cut'); });
$$('.pie>:not(.tall),.ump,.chart,.hs,.ct,.pal,.doll,.mix,.tile>:not(i)').forEach(e => e.classList.add('stick'));
$$('h2,.l,.r,.pts li,.txt>*,.lead,.jobs h3,.jobs p,.edu,.does li,.sk div,.fx>p,.mail').forEach(e => e.classList.add('rv'));
let hidden = $$('.cut,.stick,.rv'); const onArrive = new Map();
if (CALM) { hidden.forEach(e => e.classList.add('in')); hidden = []; }
function arrive() {
  let n = 0; const end = scrollY + innerHeight > document.documentElement.scrollHeight - 8; // the last pieces cannot scroll any higher
  hidden = hidden.filter(e => { const b = (e.closest('.pie,.art,.crick,.tile') || e).getBoundingClientRect(); if (b.top > innerHeight * .86 && !end) return true; const s = e.classList.contains('stick') && b.bottom > 0; setTimeout(() => { e.classList.add('in'); onArrive.get(e)?.(); }, s ? 160 + n++ * 90 : 0); return false; });
  if (!caught) { const c = $('#catch').getBoundingClientRect(); if (c.top < innerHeight * .74 || end) { caught = true; $('.kp').decode().catch(() => {}).then(() => { $('#catch').classList.add('in'); if (!CALM) $('.ball3').animate([{ transform: `translate(${-innerWidth * .6}px,${-innerHeight * .8}px) scale(1.5) rotate(-700deg)` }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.4,.2,.7,1)' }).finished.then(() => $('.kp').animate([{ transform: 'none' }, { transform: 'translate(2%,2%) rotate(2deg)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })); }); } }
  const s = scrollY > 50 && end ? 'contact' : ['contact', 'skills', 'experience', 'games'].find(i => $('#' + i).getBoundingClientRect().top < innerHeight * .45);
  $$('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + s));
}
let caught = false;

/* ---------- Altrova: swap a head, a body or a pair of legs ---------- */
const doll = { head: 1, body: 0, legs: 2 };
$$('.slot').forEach(s => { const p = s.dataset.part; s.innerHTML = [0, 1, 2].map(i => `<img src="img/${p}-${i}.webp" alt=""${i === doll[p] ? ' class="on"' : ''}>`).join(''); });
function swap(part, dir = 1) {
  const s = $(`.slot[data-part=${part}]`), im = $$('img', s), a = im[doll[part]], n = doll[part] = (doll[part] + (dir > 0 ? 1 : 2)) % 3, b = im[n];
  im.forEach(i => i.getAnimations().forEach(x => x.cancel())); im.forEach(i => i.classList.toggle('on', i === b)); if (CALM) return;
  a.animate([{ visibility: 'visible', transform: 'none', opacity: 1 }, { visibility: 'visible', transform: `translateX(${-70 * dir}%) rotate(${-14 * dir}deg)`, opacity: 0 }], { duration: 300, easing: 'ease-in' });
  b.animate([{ transform: `translateX(${80 * dir}%) rotate(${14 * dir}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,1.35,.4,1)' });
}
const mixAll = () => ['head', 'body', 'legs'].forEach((p, i) => setTimeout(() => { swap(p, i % 2 ? -1 : 1); if (Math.random() < .4) setTimeout(() => swap(p, i % 2 ? -1 : 1), 260); }, i * 130));
$('.hit.h').onclick = () => swap('head'); $('.hit.b').onclick = () => swap('body', -1); $('.hit.g').onclick = () => swap('legs'); $('#mix').onclick = mixAll;
onArrive.set($('.doll'), () => setTimeout(mixAll, 900));

/* ---------- small things ---------- */
const tbat = $('#tbat'); tbat.closest('li').addEventListener('pointerenter', () => CALM || playSwing(tbat)); onArrive.set(tbat, () => setTimeout(() => playSwing(tbat), 700));
const firstFrames = () => { drawSwing(tbat, CALM ? 13 : 0); runner._i = -1; wake(); };
swing.addEventListener('load', firstFrames); runup.addEventListener('load', firstFrames);
$('#copy').addEventListener('click', async e => { const m = 'avinashsingh790320@gmail.com'; try { await navigator.clipboard.writeText(m); e.target.textContent = 'Email copied'; } catch { e.target.textContent = m; } setTimeout(() => { e.target.textContent = 'Copy email'; }, 2600); });
if (matchMedia('(pointer:fine)').matches && !CALM) $('.hero').addEventListener('pointermove', e => { target = (e.clientX / innerWidth - .5) * .5; wake(); });
addEventListener('scroll', () => { arrive(); wake(); }, { passive: true });
addEventListener('resize', () => { measure(); readSizes(); arrive(); wake(); });
readSizes(); measure(); arrive(); firstFrames(); opening(); addEventListener('load', () => { $$('img[loading=lazy]').forEach(i => { i.loading = 'eager'; }); measure(); readSizes(); arrive(); wake(); });
