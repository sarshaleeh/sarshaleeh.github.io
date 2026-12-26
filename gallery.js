import { $, reduced } from './util.js';

const IMG = 'assets/img/', VID = 'assets/video/', SIZES = [480, 800, 1200, 1600];
const srcset = f => SIZES.map(w => `${IMG}${f}-${w}.webp ${w}w`).join(', ');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let data = { categories: [], photos: [], videos: [] }, current = 'all', open = false;
const FIRST = 9; // كم صورة تظهر قبل زر «كل الصور»

/* ===== الشبكة ===== */
const listOf = id => id === 'video' ? data.videos.map(v => ({ ...v, video: true })) : id === 'all' ? mixed() : data.photos.filter(p => p.category === id);
/* «الكل»: نأخذ صورة من كل مكان بالتناوب حتى يشوف الزائر تنوع المكان من أول صف */
const mixed = () => { const g = data.categories.map(c => data.photos.filter(p => p.category === c.id)), o = []; for (let i = 0; g.some(x => x[i]); i++) g.forEach(x => x[i] && o.push(x[i])); return o; };
const tile = (x, i) => x.video
  ? `<button type="button" class="tile vid" data-i="${i}" aria-label="شغّل مقطع ${esc(x.title)}"><img src="${VID}${x.file}.webp" alt="" width="1070" height="602" loading="lazy" decoding="async"><span class="play"><svg viewBox="0 0 24 24"><use href="#i-play"/></svg></span><span class="cap">${esc(x.title)}<small>${clock(x.seconds)}</small></span></button>`
  : `<button type="button" class="tile" data-i="${i}" aria-label="كبّر صورة ${esc(x.title)}"><img src="${IMG}${x.file}-480.webp" srcset="${srcset(x.file)}" sizes="(max-width:760px) 50vw, 25vw" alt="${esc(x.title)}" width="${x.w}" height="${x.h}" loading="lazy" decoding="async"></button>`;
const drawGrid = () => {
  const l = listOf(current), cut = current === 'all' && !open && l.length > FIRST;
  $('galGrid').className = 'gal-grid' + (current === 'video' ? ' videos' : '');
  $('galGrid').innerHTML = (cut ? l.slice(0, FIRST) : l).map(tile).join('');
  $('galMore').hidden = !cut; $('galMore').disabled = false; $('galMore').textContent = `كل الصور (${l.length})`;
};
const select = id => {
  current = id;
  $('galTabs').querySelectorAll('button').forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) $('galTabs').scrollTo({ left: b.offsetLeft - ($('galTabs').clientWidth - b.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' }); });
  if (document.startViewTransition && !reduced) document.startViewTransition(drawGrid); else drawGrid();
};

/* ===== العارض بملء الشاشة ===== */
const lb = $('lightbox'), rail = $('lbRail');
let items = [], at = 0, opener = null, zoom = { k: 1, x: 0, y: 0 }, pushed = false;
const img = () => rail.children[at]?.querySelector('img');
const applyZoom = (soft = true) => {
  const e = img(); if (!e) return; const { k } = zoom, mx = e.clientWidth * (k - 1) / 2, my = e.clientHeight * (k - 1) / 2;
  zoom.x = Math.max(-mx, Math.min(mx, zoom.x)); zoom.y = Math.max(-my, Math.min(my, zoom.y));
  e.style.transition = soft && !reduced ? 'transform .25s' : 'none'; e.style.transform = k > 1 ? `translate(${zoom.x}px,${zoom.y}px) scale(${k})` : '';
  rail.classList.toggle('zoomed', k > 1); $('lbOut').disabled = k <= 1; $('lbIn').disabled = k >= 4;
};
const setZoom = (k, soft) => { zoom.k = Math.max(1, Math.min(4, k)); if (zoom.k === 1) zoom.x = zoom.y = 0; applyZoom(soft); };
const label = () => {
  const x = items[at]; $('lbTitle').textContent = x.title; $('lbCount').textContent = `${at + 1} من ${items.length}`;
  $('lbZoom').hidden = !!x.video; $('lbPrev').disabled = at === 0; $('lbNext').disabled = at === items.length - 1;
  rail.querySelectorAll('video').forEach((v, i) => { if (+v.dataset.i !== at) v.pause(); });
  [at, at + 1, at - 1].forEach(n => rail.children[n]?.querySelector('img')?.setAttribute('loading', 'eager'));
};
const go = (n, soft = true) => { if (n < 0 || n >= items.length) return; setZoom(1, false); rail.scrollTo({ left: rail.children[n].offsetLeft, behavior: soft && !reduced ? 'smooth' : 'instant' }); };
export const openViewer = (list, i, from) => {
  items = list; at = i; opener = from || document.activeElement; zoom = { k: 1, x: 0, y: 0 };
  rail.innerHTML = items.map((x, n) => `<figure>${x.video
    ? `<video data-i="${n}" src="${VID}${x.file}.mp4" poster="${VID}${x.file}.webp" controls playsinline preload="none"></video>`
    : `<img src="${IMG}${x.file}-1200.webp" srcset="${srcset(x.file)}" sizes="100vw" alt="${esc(x.title)}" width="${x.w}" height="${x.h}" loading="lazy" draggable="false">`}</figure>`).join('');
  lb.showModal(); document.documentElement.classList.add('locked');
  rail.scrollTo({ left: rail.children[i].offsetLeft, behavior: 'instant' }); label(); applyZoom(false);
  if (items[i].video) rail.children[i].querySelector('video').play().catch(() => {});
  try { history.pushState({ viewer: 1 }, ''); pushed = true; } catch { pushed = false; }
};
const closed = () => {
  rail.innerHTML = ''; document.documentElement.classList.remove('locked');
  if (pushed) { pushed = false; try { history.back(); } catch { /* داخل إطار */ } }
  opener?.focus?.({ preventScroll: true });
};
const initViewer = () => {
  $('lbClose').onclick = () => lb.close(); lb.addEventListener('close', closed);
  addEventListener('popstate', () => { if (lb.open) { pushed = false; lb.close(); } });
  $('lbNext').onclick = () => go(at + 1); $('lbPrev').onclick = () => go(at - 1);
  $('lbIn').onclick = () => setZoom(zoom.k + .8); $('lbOut').onclick = () => setZoom(zoom.k - .8);
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(at + 1); if (e.key === 'ArrowRight') go(at - 1); if (e.key === '+') setZoom(zoom.k + .8); if (e.key === '-') setZoom(zoom.k - .8); });
  rail.addEventListener('scroll', () => { const n = Math.round(Math.abs(rail.scrollLeft) / rail.clientWidth); if (n !== at && items[n]) { setZoom(1, false); at = n; label(); } }, { passive: true });
  addEventListener('resize', () => { if (lb.open) rail.scrollTo({ left: rail.children[at].offsetLeft, behavior: 'instant' }); });
  rail.addEventListener('dblclick', e => { if (e.target.tagName === 'IMG') setZoom(zoom.k > 1 ? 1 : 2.4); });
  rail.addEventListener('wheel', e => { if (e.ctrlKey && !items[at].video) { e.preventDefault(); setZoom(zoom.k * (1 - e.deltaY * .01), false); } }, { passive: false });
  /* تكبير بإصبعين، وتحريك الصورة بإصبع بعد التكبير، وضغطتان للتكبير */
  let d0 = 0, k0 = 1, p0 = null, tap = 0;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  rail.addEventListener('touchstart', e => {
    if (items[at].video) return;
    if (e.touches.length === 2) { d0 = dist(e.touches); k0 = zoom.k; p0 = null; }
    else if (e.touches.length === 1) {
      const t = e.touches[0]; p0 = { x: t.clientX - zoom.x, y: t.clientY - zoom.y };
      if (Date.now() - tap < 280) { e.preventDefault(); setZoom(zoom.k > 1 ? 1 : 2.4); tap = 0; } else tap = Date.now();
    }
  }, { passive: false });
  rail.addEventListener('touchmove', e => {
    if (items[at].video) return;
    if (e.touches.length === 2 && d0) { e.preventDefault(); tap = 0; setZoom(k0 * dist(e.touches) / d0, false); }
    else if (zoom.k > 1 && p0) { e.preventDefault(); zoom.x = e.touches[0].clientX - p0.x; zoom.y = e.touches[0].clientY - p0.y; applyZoom(false); }
  }, { passive: false });
  rail.addEventListener('touchend', e => { if (!e.touches.length) d0 = 0; p0 = null; });
  /* تحريك بالفأرة بعد التكبير */
  let m0 = null;
  rail.addEventListener('mousedown', e => { if (zoom.k > 1) { e.preventDefault(); m0 = { x: e.clientX - zoom.x, y: e.clientY - zoom.y }; } });
  addEventListener('mousemove', e => { if (m0) { zoom.x = e.clientX - m0.x; zoom.y = e.clientY - m0.y; applyZoom(false); } });
  addEventListener('mouseup', () => { m0 = null; });
};

export const initGallery = async () => {
  initViewer();
  /* أزرار المقاطع والصور داخل أقسام الصفحة: data-video="pool" أو data-photo="11-pool" */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-video],[data-photo]'); if (!b || !data.photos.length) return;
    if (b.dataset.video) { const v = data.videos.find(x => x.file === b.dataset.video); if (v) openViewer([{ ...v, video: true }], 0, b); }
    else { const p = data.photos.find(x => x.file === b.dataset.photo), l = data.photos.filter(x => x.category === p?.category); if (p) openViewer(l, l.indexOf(p), b); }
  });
  try {
    const r = await fetch('data/gallery.json'); if (!r.ok) throw 0; data = await r.json();
  } catch { $('galGrid').innerHTML = '<p class="empty">تعذر تحميل الصور. حدّثوا الصفحة وجربوا مرة ثانية.</p>'; return; }
  const tabs = [['all', 'الكل', data.photos.length], ...data.categories.map(c => [c.id, c.name, data.photos.filter(p => p.category === c.id).length]), ['video', 'المقاطع', data.videos.length]];
  $('galTabs').innerHTML = tabs.map(([id, n, c]) => `<button type="button" role="tab" data-id="${id}" aria-controls="galGrid">${esc(n)}<small>${c}</small></button>`).join('');
  $('galTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) select(b.dataset.id); });
  $('galTabs').addEventListener('keydown', e => { const s = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!s) return; const l = [...$('galTabs').children], n = l[(l.findIndex(b => b.dataset.id === current) + s + l.length) % l.length]; select(n.dataset.id); n.focus(); });
  $('galGrid').addEventListener('click', e => { const b = e.target.closest('.tile'); if (b) openViewer(listOf(current), +b.dataset.i, b); });
  $('galMore').onclick = () => { open = true; const n = FIRST; drawGrid(); $('galGrid').children[n]?.focus({ preventScroll: true }); };
  select('all');
};
