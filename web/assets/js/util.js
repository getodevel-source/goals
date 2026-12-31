import { ICONS } from './icons.js';

export function icon(name, cls = '') {
  const inner = ICONS[name] || ICONS.circle;
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function pad2(n) { return String(n).padStart(2, '0'); }
export function isoOf(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
export function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
export function todayISO() { return isoOf(new Date()); }
export function addDaysISO(iso, n) { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); }
export function monthKeyOf(iso) { return String(iso).slice(0, 7); }
export function monthKeyNow() { return todayISO().slice(0, 7); }

export function weekDaysISO(baseISO) {
  const d = parseISO(baseISO);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  const monday = new Date(d); monday.setDate(d.getDate() - dow);
  const out = [];
  for (let i = 0; i < 7; i++) { const x = new Date(monday); x.setDate(monday.getDate() + i); out.push(isoOf(x)); }
  return out;
}

export function fmtLong(iso) {
  const d = parseISO(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}
export function fmtMonthYear(key) {
  const [y, m] = String(key).split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} de ${y}`;
}
export function fmtShort(iso) {
  const d = parseISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
export function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); } // m 0-based

const nf = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
export function money(n) { return '$ ' + nf.format(Math.round(Number(n) || 0)); }
export function num(n) { return nf.format(Number(n) || 0); }

export function toast(msg, kind = 'ok') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'err' ? ' err' : '');
  el.innerHTML = `${icon(kind === 'err' ? 'circle-alert' : 'check', '')}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .25s ease, transform .25s ease'; el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; setTimeout(() => el.remove(), 260); }, 2600);
}

export function openModal(html) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `<div class="overlay" data-overlay="1"><div class="modal-wrap"><div class="modal" role="dialog" aria-modal="true">${html}</div></div></div>`;
  const first = root.querySelector('[data-autofocus], input:not([type=hidden]), textarea, select');
  if (first) setTimeout(() => { try { first.focus(); } catch (e) {} }, 40);
}
export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}
export function modalHead(title, sub) {
  return `<div class="card-head"><div><h3>${esc(title)}</h3>${sub ? `<p class="modal-sub">${esc(sub)}</p>` : ''}</div><button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Cerrar">${icon('x')}</button></div>`;
}

export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export function fmtNotifTime(at) {
  const s = String(at || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec(s);
  if (!m) return s || 'Reciente';
  const [, y, mo, d, hh, mm] = m;
  const iso = `${y}-${mo}-${d}`;
  const time = hh ? ` · ${hh}:${mm}` : '';
  if (iso === todayISO()) return `Hoy${time}`;
  if (iso === addDaysISO(todayISO(), -1)) return `Ayer${time}`;
  return `${Number(d)} ${MONTHS_SHORT[Number(mo) - 1]}${time}`;
}

export function greetWord(hour) {
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
