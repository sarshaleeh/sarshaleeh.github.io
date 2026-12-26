export const $ = id => document.getElementById(id);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let t;
export const toast = text => {
  const e = $('toast'); e.textContent = text; e.classList.add('on');
  clearTimeout(t); t = setTimeout(() => e.classList.remove('on'), 3200);
};
export const copy = async text => {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* متصفح قديم */ }
  const a = document.createElement('textarea'); a.value = text; a.readOnly = true; a.style.cssText = 'position:fixed;opacity:0';
  document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* غير مدعوم */ } a.remove(); return ok;
};
