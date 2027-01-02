import { $, toast, copy, reduced } from './util.js';
import { initCalendar } from './calendar.js';
import { initGallery } from './gallery.js';

document.documentElement.classList.add('js');

/* القائمة على الجوال */
const menu = $('menu'), btn = $('menuBtn');
const setMenu = on => { menu.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); btn.setAttribute('aria-label', on ? 'أغلق القائمة' : 'افتح القائمة'); document.documentElement.classList.toggle('locked', on); };
btn.onclick = () => setMenu(!menu.classList.contains('open'));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); btn.focus(); } });
matchMedia('(min-width:961px)').addEventListener('change', () => setMenu(false));

/* الشريط السفلي: يظهر بعد الواجهة، ويختفي عند التقويم وعند زر الإرسال. وإذا اختار الزائر يومًا يبقى معه السعر حتى يوصل لزر الإرسال */
const seen = { hero: true };
const dock = () => {
  const picked = document.body.classList.contains('picked');
  $('dock').classList.toggle('on', !seen.hero && !seen.foot && !seen.send && (picked || !seen.book));
  $('dockBtn').hash = picked ? '#bookForm' : '#days';
};
/* إذا كان الملخص ظاهرًا والزر تحته، «متابعة الحجز» توصل لزر الإرسال نفسه */
$('dockBtn').addEventListener('click', e => {
  if (!document.body.classList.contains('picked') || $('bTotal').getBoundingClientRect().top > innerHeight * .6 || $('bTotal').getBoundingClientRect().top < 0) return;
  e.preventDefault(); $('send').scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
});
const watch = (id, key, opt) => new IntersectionObserver(e => { seen[key] = e.at(-1).isIntersecting; dock(); }, opt).observe($(id));
watch('heroCta', 'hero'); watch('bookZone', 'book', { rootMargin: '-25% 0px -25%' }); watch('send', 'send', { rootMargin: '0px 0px -76px' }); watch('foot', 'foot', { rootMargin: '0px 0px -120px' });
new MutationObserver(dock).observe(document.body, { attributes: true, attributeFilter: ['class'] });

/* القسم الحالي في القائمة */
const links = [...menu.querySelectorAll('a[href^="#"]')], spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.toggleAttribute('data-on', a.hash === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50%' });
links.forEach(a => { const s = document.querySelector(a.hash); if (s) spy.observe(s); });

/* ظهور تدريجي خفيف للصور */
if (!reduced) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8%' });
  document.querySelectorAll('.rv').forEach(e => { if (e.getBoundingClientRect().top < innerHeight) e.classList.add('in'); io.observe(e); });
}

/* نسخ بيانات التحويل ورابط الموقع */
document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  toast(await copy(b.dataset.copy) ? 'تم النسخ' : 'ما قدرنا ننسخه، انسخه يدويًا');
}));

initCalendar();
/* قائمة الصور تُحمّل بعد اكتمال الصفحة، والصور نفسها عند الاقتراب منها، أو فورًا إذا فُتح مقطع */
let ready = null, loaded = false;
const start = () => ready ??= initGallery().then(() => { loaded = true; });
const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
if (document.readyState === 'complete') idle(start); else addEventListener('load', () => idle(start));
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-video],[data-photo]');
  if (b && !loaded) { await start(); if (loaded) b.click(); }
});
