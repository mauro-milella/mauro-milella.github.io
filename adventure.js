// The landing page and the signpost are the two ends of the same path.
// Walking moves a camera along it; the signpost is the menu.

const $ = id => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const names = Object.keys(PLACES);
// On tiny screens and at high zoom the road keeps a minimum height, and the page scrolls (see #road in style.css)
const roadHeight = () => Math.max(innerHeight, 360);
let journey = 0; // bumped on every navigation, so that stale walks and fetches give up

/* ---------- The path ---------- */

// Distances are in eye-heights. The camera goes from 0 to ARRIVE; the sign stands at END.
const END = 22, HORIZON = .64, FOCAL = .9, FOOT = .95;
const ARRIVE = END - FOCAL / (FOOT - HORIZON);
const bendAt = z => Math.sin(Math.min(z / ARRIVE, 1) * Math.PI * 3) * .55;

// [distance, offset from the path, height, what, seed, colour]. Nothing before 11: the landing page stays bare
const LAND = [
  [11, 2.4, 2.6, 'pine', 9], [11.6, -1.3, .26, 'flowers', 5, VIOLET], [13, -2.4, 2.4, 'oak', 23, OCHRE],
  [14, 1.4, .3, 'stone'], [16, 2.6, 2.3, 'cypress', 31, GREEN], [17, -1.3, .25, 'mushrooms', 2, RED],
  [18.4, -2.9, 2.6, 'pine', 14], [19, 2.4, .4, 'bush', 3],
  [23.2, 3.3, 2.3, 'oak', 19, RED], [23.6, -3.4, 2.4, 'oak', 4], [25, -2.3, 2.3, 'pine', 41], [25.4, 2.35, 2, 'cypress', 8, GREEN],
  [23.6, 6, 2.3, 'cypress', 7, GREEN], [24.6, 7.6, 2.5, 'pine', 5], [22.9, 5.6, .3, 'bush', 8], [26, 5.2, 2.2, 'oak', 23, OCHRE],
  [23.6, -6, 2.3, 'cypress', 2, GREEN], [24.4, -7.8, 2.2, 'oak', 19, RED], [22.9, -5.7, .3, 'stone'], [26, -5.3, 2.5, 'pine', 9],
  [22.6, 2.1, .24, 'flowers', 11, VIOLET], [22.7, -2, .26, 'mushrooms', 1, RED],
].map(([z, x, size, kind, seed = 1, fill]) => ({ z, x, size, layers: grow(kind, seed, fill).map(l => ({ ...l, path: new Path2D(l.d) })) }))
  .sort((a, b) => b.z - a.z);
const litter = (() => {
  const rnd = dice(9);
  return Array.from({ length: 70 }, (_, i) => ({
    z: 11 + rnd() * 16, side: (rnd() < .5 ? -1 : 1) * (i % 5 ? .68 + rnd() ** 2 * 2.5 : rnd() * .4), grass: i % 5 > 0, s: .6 + rnd() * .7, t: rnd(),
  })).sort((a, b) => b.z - a.z);
})();

let cam = 0, farRest = 0;
let aside = 0, turn = 0; // leaving the signpost: steps to the side, and how far the eyes turn (in screen widths)
const canvas = $('scene'), ctx = canvas.getContext('2d');

function paint(bob = 0) {
  const W = innerWidth, H = roadHeight(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const narrow = Math.min(1, W / H / 1.45), small = Math.max(.5, narrow);
  const eye = bendAt(cam);
  const project = (x, z) => {
    const s = FOCAL * H / (z - cam);
    return [W / 2 - turn * W + (x + bendAt(z) - eye - aside) * s * (.12 + .88 * narrow), H * HORIZON + s + bob * s * .02, s];
  };
  const mist = z => Math.max(0, Math.min(1, (10.8 - (z - cam)) / 3));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = ctx.fillStyle = '#111';
  ctx.lineCap = ctx.lineJoin = 'round';

  // the two edges of the path, thinner with distance
  for (const side of [-.5, .5]) {
    let last = null;
    for (let z = Math.max(cam + .7, .1); z < END; z += .04 + (z - cam) * .045) {
      const wob = Math.sin(z * 5.1 + side * 7) * .025 + Math.sin(z * 11.7) * .012;
      const p = project(side + wob, z);
      if (last && (z - cam < 3 || Math.sin(z * 3.3 + side * 20) < .9)) {
        ctx.lineWidth = Math.max(.7, p[2] * .009);
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      }
      last = p;
    }
  }
  // at the sign, the path splits
  ctx.globalAlpha = Math.min(1, cam / 8);
  for (const dir of [-1, 1]) for (const e of [0, 1]) {
    ctx.beginPath();
    for (let t = 0; t <= 1; t += .1) {
      const p = project(dir * (.5 + t * 7), END + (e ? .9 : -.1) + t * t * (e ? 2.2 : 1.6));
      t ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.lineWidth = Math.max(.6, FOCAL * H / (END - cam) * .007); ctx.stroke();
  }
  for (const l of litter) {
    if (l.z - cam < .6) continue;
    const [x, y, s] = project(l.side, l.z), u = s * .09 * l.s;
    ctx.globalAlpha = mist(l.z + 1); ctx.lineWidth = Math.max(.6, s * .006);
    ctx.beginPath();
    if (l.grass) for (const k of [-1, -.3, .4, 1.1]) { ctx.moveTo(x + k * u * .3, y); ctx.quadraticCurveTo(x + k * u * .3, y - u * .6, x + k * u, y - u * (1.2 - Math.abs(k) * .3)); }
    else ctx.ellipse(x, y, u * .5, u * .22, 0, Math.PI * .9, Math.PI * 2.3);
    ctx.stroke();
  }
  for (const { z, x: off, size, layers } of LAND) {
    if (z - cam < .5) continue;
    const [x, y, s] = project(off, z), k = s * size * small;
    ctx.save();
    ctx.globalAlpha = mist(z) * Math.min(1, (z - cam - .5) * 2);
    ctx.translate(x, y); ctx.scale(k, k);
    for (const { path, fill, w } of layers) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
      if (w) { ctx.lineWidth = w; ctx.stroke(path); }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // On the landing page the hills stand behind the name; walking brings them down to the horizon
  const t = Math.min(1, cam / ARRIVE), far = $('far');
  far.style.transform = `translate(calc(-50% - ${turn * W}px), ${farRest * (1 - t) + H * (HORIZON + .035) * t}px) translateY(-100%) scale(${1 + t * .5})`;

  const [sx, sy, ss] = project(0, END), sign = $('sign');
  sign.style.opacity = Math.min(1, cam / 5);
  sign.style.transform = `translate(${sx - W / 2}px, ${sy - H * FOOT}px) scale(${ss / ((FOOT - HORIZON) * H)})`;
}

// Upright screens get a taller, narrower realm
function buildFar() {
  const shape = innerWidth / roadHeight() < .8 ? 'tall' : 'wide', far = $('far');
  if (far.className === shape) return;
  far.className = shape;
  far.innerHTML = drawFar(shape);
}

function buildSign() {
  buildFar();
  if (root.dataset.view === 'landing') farRest = $('intro').offsetTop + 6;
  const sign = $('sign'), W = sign.clientWidth, H = sign.clientHeight, n = names.length;
  const h = H * .118, bw = W * .74;
  const rows = names.map((_, i) => ({ left: i % 2 === 0, x: i % 2 ? W - bw : 0, y: H * .035 + i * H * .133, w: bw, h }));
  const wood = drawSign(W, H, rows);
  $('wood').innerHTML = wood.post;
  $('boards').innerHTML = names.map((name, i) => {
    const p = PLACES[name], r = rows[i];
    return `<li class="${r.left ? 'left' : 'right'}" style="--c:${p.color};--n:${i};left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px">` +
      `<a href="#/${name}" data-place="${name}" aria-label="${p.title}, ${p.name}"><span class="board">${wood.boards[i]}</span>` +
      `<span class="t" aria-hidden="true">${p.title}</span><small aria-hidden="true">${p.name}</small></a></li>`;
  }).join('');
}

function walk(from, to, ms, trip) {
  return new Promise(done => {
    let start;
    requestAnimationFrame(function frame(now) {
      if (trip !== journey) return done(false);
      start ??= now;
      const t = Math.min(1, (now - start) / ms);
      const e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      cam = from + (to - from) * e;
      paint(Math.abs(Math.sin(t * Math.PI * 7)) * 2.2 * Math.sin(t * Math.PI));
      t < 1 ? requestAnimationFrame(frame) : done(true);
    });
  });
}

/* ---------- Scenes ---------- */

function show(view) {
  root.dataset.view = view;
  $('road').hidden = view === 'reading';
  $('reading').hidden = view !== 'reading';
  $('intro').inert = view !== 'landing';
  $('sign').inert = view !== 'crossroads';
  names.forEach(n => $(`to-${n}`).removeAttribute('aria-current'));
}

function resetRoad() {
  aside = turn = 0;
  $('road').style.opacity = '';
  $('road').classList.remove('leaving');
  document.querySelectorAll('#boards .chosen').forEach(li => li.classList.remove('chosen'));
}

function landing() {
  resetRoad(); show('landing');
  cam = 0; buildSign(); paint();
  document.title = 'Mauro Milella';
  if (journey > 1) $('name').focus({ preventScroll: true });
}

async function crossroads() {
  const trip = journey, walking = root.dataset.view === 'landing' && !calm.matches;
  resetRoad(); show('crossroads');
  document.title = 'Which way? · Mauro Milella';
  if (walking) await walk(cam, ARRIVE, 2600, trip);
  if (trip !== journey) return;
  cam = ARRIVE;
  if (!walking) buildSign();
  paint();
  $('which').focus({ preventScroll: true });
}

// The viewer turns towards the chosen side and follows that branch of the road
async function depart(name) {
  const trip = ++journey, li = document.querySelector(`#boards a[data-place="${name}"]`).parentNode;
  const dir = li.classList.contains('left') ? -1 : 1, ms = 1300;
  li.classList.add('chosen');
  $('road').classList.add('leaving');
  let ready = false, start, fade;
  preload(PLACES[name].page).catch(() => {}).then(() => { ready = true; }); // a failure is told by the page itself
  requestAnimationFrame(function frame(now) {
    if (trip !== journey) return;
    start ??= now;
    const t = Math.min(1, (now - start) / ms), e = t * t * (3 - 2 * t);
    if (t < 1) {
      turn = dir * .35 * e;
      aside = dir * 3 * e;
      cam = ARRIVE + e;
      paint();
    }
    // The road stays in sight until the page is ready, so that nobody waits in front of a blank sheet
    if (ready && t > .7) fade ??= now;
    const gone = fade ? Math.min(1, (now - fade) / 380) : 0;
    $('road').style.opacity = 1 - gone;
    if (t < 1 || gone < 1) requestAnimationFrame(frame); else location.hash = `#/${name}`;
  });
}

// Each step of the browser history remembers how far you had read and what was unfolded
history.scrollRestoration = 'manual';
let shown = '', saving;
function remember() {
  clearTimeout(saving);
  if (root.dataset.view !== 'reading' || shown !== location.hash) return;
  const open = [...document.querySelectorAll('.entry details')].flatMap((d, i) => d.open ? [i] : []);
  history.replaceState({ y: scrollY, open }, '');
}
const rememberSoon = () => { clearTimeout(saving); saving = setTimeout(remember, 120); };

const retry = '<p><button type="button" class="retry">Try again</button></p>';

async function openPage(name, kind, slug) {
  const trip = journey, place = PLACES[name], past = history.state;
  let title = place?.title, line = place?.line, html;
  const lost = () => {
    title = 'No such place'; line = 'The road ends here.';
    html = '<p>There is no page at this address. <a href="#/crossroads">Back to the signpost</a></p>';
  };
  const slow = setTimeout(() => { if (trip === journey) root.classList.add('waiting'); }, 250);
  if (place) names.forEach(n => $(`to-${n}`).classList.toggle('next', n === name));
  if (!place) lost();
  else try {
    let src = await read(slug ? `res/${kind}/${slug}.md` : `res/content/${place.page}.md`);
    if (slug) {
      title = JSON.parse(await read(`res/${kind}/index.json`)).find(i => i.slug === slug)?.title || slug;
      line = '';
      src = src.replace(/^---\n[\s\S]*?\n---/, '');
    } else src = src.replace(/^#\s.*$/m, '');
    html = markdown(src) + (slug ? `<p><a href="#/${name}">All of ${place.title}</a></p>` : '');
  } catch (e) {
    console.error(e);
    if (location.protocol === 'file:') html = '<p>Browsers do not let a page read the files next to it. Run <code>make run</code> and open <code>localhost:8000</code>.</p>';
    else if (e.missing) lost();
    else html = '<p>This page could not be loaded. The connection may be down.</p>' + retry;
  }
  const box = document.createElement('div');
  box.innerHTML = html;
  await fillLists(box).catch(e => { console.error(e); box.insertAdjacentHTML('beforeend', '<p>The lists could not be loaded.</p>' + retry); });
  clearTimeout(slow);
  if (trip !== journey) return;
  root.classList.remove('waiting');
  mendLinks(box);
  foldAll(box);

  show('reading');
  if (place) $(`to-${name}`).setAttribute('aria-current', 'page');
  const reading = $('reading');
  reading.style.setProperty('--c', place?.color || '#c92a1c');
  reading.dataset.place = name || '';
  $('art').innerHTML = ART[place?.art || 'dragon']();
  $('title').textContent = title;
  $('line').textContent = line;
  $('text').replaceChildren(...box.childNodes);
  const article = reading.querySelector('article'); // replay its entrance
  article.style.animation = 'none'; void article.offsetWidth; article.style.animation = '';
  document.title = `${title} · Mauro Milella`;
  const folds = [...document.querySelectorAll('.entry details')];
  past?.open?.forEach(i => { if (folds[i]) folds[i].open = true; });
  shown = location.hash;
  scrollTo(0, past?.y || 0);
  $('title').focus({ preventScroll: true });
}

function open() {
  journey++;
  clearTimeout(saving);
  root.classList.remove('waiting');
  names.forEach(n => $(`to-${n}`).classList.remove('next'));
  const [, first = '', slug] = location.hash.split('/');
  if (SHELVES[first] && slug) return openPage(SHELVES[first], first, decodeURIComponent(slug));
  if (Object.hasOwn(PLACES, first)) return openPage(first);
  if (first === 'crossroads') return crossroads();
  return first ? openPage() : landing();
}

/* ---------- Start ---------- */

$('pages').innerHTML = names.map(n =>
  `<li><a id="to-${n}" href="#/${n}" style="--c:${PLACES[n].color}">${PLACES[n].title}</a></li>`).join('');

$('boards').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || calm.matches) return;
  e.preventDefault();
  if (!$('road').classList.contains('leaving')) depart(a.dataset.place);
});
$('text').addEventListener('click', e => { if (e.target.closest('.retry')) open(); });
$('text').addEventListener('toggle', rememberSoon, true);
addEventListener('scroll', rememberSoon, { passive: true });
addEventListener('click', remember, true); // before a link takes you elsewhere
let resizing;
addEventListener('resize', () => {
  if (root.dataset.view === 'reading') return;
  clearTimeout(resizing);
  resizing = setTimeout(() => { buildSign(); paint(); }, 100);
});
addEventListener('hashchange', open);
// The title font changes the height of the name, and the hills rest on it
document.fonts.ready.then(() => { if (root.dataset.view === 'landing') { buildSign(); paint(); } });
open();
