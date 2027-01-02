import { WHATSAPP, BOOKED_SOURCES, PRICES, EIDS, EID_PRICES, INSURANCE, MAX_DAYS, MONTHS_AHEAD } from './config.js';
import { $, copy, toast, reduced } from './util.js';

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ORD = ['أول', 'ثاني', 'ثالث', 'رابع', 'خامس'];
const FRESH = 90e3; // التحقق صالح 90 ثانية، وبعدها نعيده قبل فتح الواتساب

/* ===== التواريخ: كلها بتوقيت الرياض ===== */
const pad = n => String(n).padStart(2, '0');
const riyadhToday = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = k => new Date(k + 'T00:00:00Z').getUTCDay();
const pretty = k => { const p = k.split('-'); return `${DAYS[weekday(k)]} ${+p[2]} ${MONTHS[p[1] - 1]}`; };
const range = (a, b) => { const o = []; for (let k = a; k <= b; k = add(k, 1)) o.push(k); return o; };
const hijri = (y, m) => {
  try {
    const f = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    const a = f.format(new Date(Date.UTC(y, m, 1))), b = f.format(new Date(Date.UTC(y, m + 1, 0)));
    return a === b ? a : a.replace(/\s*\d+\s*هـ?$/, '').trim() + ' – ' + b;
  } catch { return ''; }
};

/* ===== الأسعار ===== */
const EID = {};
EIDS.forEach(e => EID_PRICES.forEach((price, i) => {
  EID[add(e.first, i)] = { price, label: `${ORD[i]} أيام عيد ${e.name}${e.confirmed ? '' : ' (تاريخ متوقع)'}` };
}));
const priceOf = k => EID[k]?.price ?? PRICES[weekday(k)] ?? PRICES.default;
const total = days => days.reduce((s, k) => s + priceOf(k), 0);
const money = n => n.toLocaleString('en-US').replace(/,/g, '');
const RIYAL = '<svg class="rs" viewBox="14 -710 502 796" role="img" aria-label="ريال"><use href="#i-riyal"/></svg>';

/* ===== الحالة ===== */
let today = riyadhToday();
let booked = null, checkedOn = '', verifiedAt = 0, from = null, to = null, busy = null;
let y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
const first = y * 12 + m, last = first + MONTHS_AHEAD;
const horizon = () => add(today, 390);
const stateOf = k => k < today ? 'past' : k > horizon() ? 'closed' : !booked ? 'unknown' : booked.has(k) ? 'booked' : 'free';

/* ===== قراءة الأيام المحجوزة ===== */
const read = async url => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(window.SAR_PREVIEW ? url : `${url}?t=${Date.now()}`, { cache: 'no-store', signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (!Array.isArray(j.booked) || !/^\d{4}-\d\d-\d\d$/.test(j.checked)) throw new Error('shape');
    // بيانات أقدم من يومين تعني أن التحديث التلقائي متوقف، فلا نعتمد عليها
    if (!window.SAR_PREVIEW && j.checked < add(riyadhToday(), -2)) throw new Error('stale');
    return j;
  } finally { clearTimeout(t); }
};
export const refresh = () => busy ??= (async () => {
  let data = null;
  for (const url of BOOKED_SOURCES) { try { data = await read(url); break; } catch { /* نجرب المصدر التالي */ } }
  busy = null; today = riyadhToday();
  if (!data) { booked = null; verifiedAt = 0; draw(); return false; }
  booked = new Set(data.booked); checkedOn = data.checked; verifiedAt = Date.now();
  if (from && range(from, to).some(k => stateOf(k) !== 'free')) {
    from = to = null; toast('اليوم المختار انحجز، اختر يومًا ثانيًا');
  }
  draw(); return true;
})();
const fresh = () => booked && Date.now() - verifiedAt < FRESH;

/* ===== الرسم ===== */
const WORD = { free: 'متاح', booked: 'محجوز', past: 'يوم سابق', closed: 'خارج فترة الحجز', unknown: 'لم نتأكد من توفره' };
const drawGrid = () => {
  $('calMonth').textContent = `${MONTHS[m]} ${y}`; $('calHijri').textContent = hijri(y, m);
  const ix = y * 12 + m; $('calPrev').disabled = ix <= first; $('calNext').disabled = ix >= last;
  const lead = new Date(Date.UTC(y, m, 1)).getUTCDay(), count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  let h = '<span></span>'.repeat(lead);
  for (let d = 1; d <= count; d++) {
    const k = `${y}-${pad(m + 1)}-${pad(d)}`, s = stateOf(k), sel = from && k >= from && k <= to, eid = EID[k] && s === 'free';
    const cls = ['day', s, sel && 'sel', k === today && 'today', eid && 'eid'].filter(Boolean).join(' ');
    const note = sel ? '' : k === today ? 'اليوم' : eid ? 'عيد' : s === 'booked' ? 'محجوز' : '';
    h += `<button type="button" class="${cls}" data-k="${k}"${s === 'free' ? '' : s === 'booked' ? ' aria-disabled="true"' : ' disabled'}${sel ? ' aria-pressed="true"' : ''} aria-label="${pretty(k)}، ${sel ? 'مختار' : WORD[s]}${k === today ? '، اليوم' : ''}${EID[k] ? '، ' + EID[k].label : ''}"><b>${d}</b>${note ? `<i>${note}</i>` : ''}</button>`;
  }
  $('calGrid').innerHTML = h;
};
const drawStatus = () => {
  const err = !booked && !busy, box = $('calBox');
  box.dataset.state = busy && !booked ? 'loading' : err ? 'error' : 'ok';
  $('calError').hidden = !err;
  $('calUpdated').textContent = !booked ? '' : window.SAR_PREVIEW
    ? `نسخة معاينة: الأيام من التقويم بتاريخ ${+checkedOn.slice(8)} ${MONTHS[checkedOn.slice(5, 7) - 1]}`
    : 'محدّث من جدول الحجوزات';
};
/* بعد 6 مساءً ما نقترح اليوم نفسه، لأن وقت الدخول راح */
const lateToday = () => new Date(Date.now() + 3 * 36e5).getUTCHours() >= 18;
const nextFree = n => { const o = []; if (booked) for (let k = lateToday() ? add(today, 1) : today; o.length < n && k <= horizon(); k = add(k, 1)) if (stateOf(k) === 'free') o.push(k); return o; };
const drawNearest = () => {
  const l = nextFree(3), h = l.map(k => `<button type="button" class="chip" data-pick="${k}">${pretty(k)}</button>`).join('');
  document.querySelectorAll('[data-nearest]').forEach(e => { e.innerHTML = h; e.parentElement.classList.toggle('none', !l.length); });
};
const message = () => {
  const s = range(from, to), eid = s.filter(k => EID[k]), name = $('fName').value.trim(), note = $('fNote').value.trim();
  return ['السلام عليكم، أبي أحجز شاليه سار', '', `الدخول: ${pretty(from)}، الساعة 1 ظهرًا`, `الخروج: ${pretty(add(to, 1))}، الساعة 2 فجرًا`,
    s.length > 1 ? `عدد الأيام: ${s.length}` : null, `السعر: ${money(total(s))} ريال`,
    ...eid.map(k => `• ${pretty(k)}: ${EID[k].label}، ${EID[k].price} ريال`),
    name ? `الاسم: ${name}` : null, note ? `ملاحظات: ${note}` : null].filter(x => x !== null).join('\n');
};
/* زر الواتساب في الشريط السفلي: استفسار عام، وإذا اختار الزائر يومًا يحمل الطلب نفسه */
const wa = $('dockWa'), waAsk = wa?.href;
/* متصفح انستقرام وتيك توك الداخلي: النوافذ الجديدة ما تفتح فيه دائمًا، فنفتح الروابط في نفس الصفحة */
const IN_APP = /Instagram|FBA[NV]|TikTok|musical_ly|trill|Bytedance|Snapchat/i.test(navigator.userAgent);
const drawSend = () => {
  if (!from) return;
  const a = $('send'), ok = fresh();
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message())}`;
  if (wa) wa.href = a.href;
  $('verify').dataset.state = busy ? 'busy' : ok ? 'ok' : 'wait';
  $('verify').textContent = busy ? 'نتأكد من التوفر…' : ok ? 'تأكدنا الآن: متاح' : 'نتأكد من التوفر عند الإرسال';
};
const drawBook = () => {
  $('bookEmpty').hidden = !!from; $('bookForm').hidden = !from; document.body.classList.toggle('picked', !!from);
  if (!from) { if (wa) wa.href = waAsk; return; }
  const s = range(from, to), eid = s.filter(k => EID[k]);
  $('bWhen').textContent = s.length > 1 ? `${pretty(from)} إلى ${pretty(to)}` : pretty(from);
  $('bTimes').innerHTML = `<div><dt>الدخول</dt><dd>${pretty(from)}، 1 ظهرًا</dd></div><div><dt>الخروج</dt><dd>${pretty(add(to, 1))}، 2 فجرًا</dd></div>${s.length > 1 ? `<div><dt>المدة</dt><dd>${s.length} أيام، وتشمل المبيت</dd></div>`.replace('2 أيام', 'يومان') : ''}${eid.length ? `<div><dt>العيد</dt><dd>${eid.map(k => EID[k].label).join('، ')}</dd></div>` : ''}<div><dt>التأمين</dt><dd>${INSURANCE} ريال، يُدفع قبل الدخول</dd></div>`;
  $('bTotal').innerHTML = money(total(s)) + RIYAL;
  $('dockDate').textContent = s.length > 1 ? `${+from.slice(8)} إلى ${+to.slice(8)} ${MONTHS[to.slice(5, 7) - 1]}` : pretty(from);
  $('dockPrice').innerHTML = money(total(s)) + RIYAL;
  drawSend();
};
const draw = () => { drawGrid(); drawStatus(); drawNearest(); drawBook(); };

/* ===== الاختيار ===== */
const pick = k => {
  const s = stateOf(k);
  if (s === 'booked') return toast('هذا اليوم محجوز');
  if (s !== 'free') return;
  if (from && from === to && k === from) from = to = null;
  else if (from && from === to && k > from) {
    const days = range(from, k), hit = days.find(d => stateOf(d) !== 'free');
    if (hit) { toast(`${pretty(hit)} محجوز، فبدأنا من ${pretty(k)}`); from = to = k; }
    else if (days.length > MAX_DAYS) return toast(`أقصى مدة ${MAX_DAYS} يومًا`);
    else to = k;
  } else from = to = k;
  const id = document.activeElement?.dataset?.k;
  draw();
  if (id) $('calGrid').querySelector(`[data-k="${id}"]`)?.focus({ preventScroll: true });
  if (from && !fresh()) { refresh(); drawSend(); }
};
const show = k => { y = +k.slice(0, 4); m = +k.slice(5, 7) - 1; };
const turn = n => { const ix = y * 12 + m + n; if (ix < first || ix > last) return; y = Math.floor(ix / 12); m = ix % 12; drawGrid(); };

export const initCalendar = () => {
  $('calDays').innerHTML = DAYS.map(d => `<span title="${d}">${d.replace('ال', '')}</span>`).join('');
  $('calPrev').onclick = () => turn(-1); $('calNext').onclick = () => turn(1);
  $('calGrid').addEventListener('click', e => { const b = e.target.closest('.day'); if (b) pick(b.dataset.k); });
  $('calGrid').addEventListener('keydown', e => {
    const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7 }[e.key], b = e.target.closest('.day');
    if (!step || !b) return; e.preventDefault();
    const k = add(b.dataset.k, step), ix = +k.slice(0, 4) * 12 + +k.slice(5, 7) - 1;
    if (k < today || ix > last) return;
    if (ix !== y * 12 + m) { show(k); drawGrid(); }
    $('calGrid').querySelector(`[data-k="${k}"]`)?.focus();
  });
  /* سحب بالإصبع بين الأشهر */
  let x0 = null, y0 = 0; const g = $('calGrid');
  g.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  g.addEventListener('touchend', e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 40) turn(dx > 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const k = b.dataset.pick; from = to = null; show(k); pick(k);
    $(matchMedia('(max-width:960px)').matches ? 'bookForm' : 'days').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  });
  $('calRetry').onclick = async () => { $('calBox').dataset.state = 'loading'; if (!await refresh()) toast('ما زال الاتصال متعذرًا'); };
  $('bClear').onclick = () => { from = to = null; draw(); $('calGrid').querySelector('.free')?.focus({ preventScroll: true }); };
  ['fName', 'fNote'].forEach(i => $(i).addEventListener('input', drawSend));

  /* قبل فتح الواتساب: إذا مر وقت على آخر تحقق، نتأكد من جديد */
  const send = async e => {
    if (!from || fresh()) return;
    e.preventDefault(); const p = refresh(); drawSend();
    const ok = await p;
    if (!ok) { toast('ما قدرنا نتأكد من التوفر، حاول مرة ثانية'); drawBook(); }
    else if (from && (IN_APP || !window.open($('send').href, '_blank'))) location.href = $('send').href;
  };
  $('send').addEventListener('click', send); wa?.addEventListener('click', send);
  if (IN_APP) {
    document.querySelectorAll('a[target="_blank"]').forEach(a => a.removeAttribute('target'));
    if ($('sendAlt')) $('sendAlt').hidden = false;
  }
  $('copyMsg')?.addEventListener('click', async () => toast(await copy(message()) ? 'تم نسخ الطلب' : 'ما قدرنا ننسخه'));
  /* نجدد التحقق بهدوء ما دام فيه يوم مختار والصفحة مفتوحة */
  setInterval(() => { if (from && !document.hidden && Date.now() - verifiedAt > 60e3) refresh(); }, 15e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - verifiedAt > 60e3) refresh(); });

  const p = refresh(); draw(); return p;
};
