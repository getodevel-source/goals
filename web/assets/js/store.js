import { todayISO, addDaysISO, weekDaysISO, monthKeyNow, parseISO, isoOf, pad2 } from './util.js';

export const state = {
  data: null,
  system: null,
  pin: localStorage.getItem('goals.pin') || '',
  saving: false,
  ui: {
    calMonth: null,      // 'YYYY-MM' of the visible month
    calSelected: null,   // 'YYYY-MM-DD'
    resetMonth: null,    // 'YYYY-MM'
    goalFilter: 'Todas',
    healthMood: '',
    pinError: '',
    view: 'auto',
    update: null,
  },
};

export async function api(path, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.pin) headers['x-goals-pin'] = state.pin;
  const res = await fetch(path, body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  if (res.status === 401) { const e = new Error('pin'); e.code = 401; throw e; }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error((json && json.error) || ('Error ' + res.status));
  return json;
}

export async function loadAll() {
  state.data = await api('/api/state');
  state.system = await api('/api/system');
  applyAccent();
}

export async function refreshState() {
  state.data = await api('/api/state');
}

export function applyAccent() {
  const accent = state.data?.settings?.accent || 'summit';
  document.documentElement.setAttribute('data-accent', accent);
}

// ---------- derived ----------
export function settings() { return state.data.settings; }

export function habitDone(habitId, date) {
  return state.data.habit_logs.some((l) => l.habit_id === habitId && l.date === date && l.done);
}

export function habitStreak(habitId) {
  const set = new Set(state.data.habit_logs.filter((l) => l.habit_id === habitId && l.done).map((l) => l.date));
  let day = todayISO();
  if (!set.has(day)) day = addDaysISO(day, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDaysISO(day, -1); }
  return n;
}

export function dayStreak() {
  const set = new Set(state.data.habit_logs.filter((l) => l.done).map((l) => l.date));
  let day = todayISO();
  if (!set.has(day)) day = addDaysISO(day, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDaysISO(day, -1); }
  return n;
}

export function points() {
  const d = state.data;
  let p = 0;
  p += d.habit_logs.filter((l) => l.done).length * 10;
  for (const g of d.goals) p += g.milestones.filter((m) => m.done).length * 10;
  p += d.focus.filter((f) => f.done).length * 5;
  p += d.resets.filter((r) => (r.worked + r.letting_go + r.intention + r.diary).trim().length > 0).length * 15;
  return p;
}
export function level() { return 1 + Math.floor(points() / 150); }

export function monthProgress() {
  const d = state.data;
  if (d.habits.length === 0) return { pct: 0, done: 0, possible: 0 };
  const now = new Date();
  const mk = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const elapsed = now.getDate();
  const habitIds = new Set(d.habits.map((h) => h.id));
  const done = d.habit_logs.filter((l) => l.done && habitIds.has(l.habit_id) && l.date.startsWith(mk) && Number(l.date.slice(8, 10)) <= elapsed).length;
  const possible = d.habits.length * elapsed;
  return { pct: possible ? Math.min(100, Math.round((done / possible) * 100)) : 0, done, possible };
}

export function weekMissing() {
  const d = state.data;
  if (d.habits.length === 0) return 0;
  const today = todayISO();
  const week = weekDaysISO(today).filter((x) => x <= today);
  let missing = 0;
  for (const h of d.habits) for (const day of week) if (!habitDone(h.id, day)) missing++;
  return missing;
}

export function todayFocus() {
  const today = todayISO();
  const all = state.data.focus.filter((f) => f.date === today);
  const priority = all.find((f) => f.priority) || null;
  const tasks = all.filter((f) => !f.priority);
  return { priority, tasks };
}

export function focusDoneCount() {
  const today = todayISO();
  const all = state.data.focus.filter((f) => f.date === today);
  const done = all.filter((f) => f.done).length;
  return { done, total: all.length };
}

export function monthTransactions(mk) {
  return state.data.transactions.filter((t) => t.date.startsWith(mk)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
}

export function moneySummary(mk) {
  const txs = monthTransactions(mk);
  let income = 0, expense = 0;
  for (const t of txs) { if (t.flow === 'income') income += t.amount; else expense += t.amount; }
  return { income, expense, saved: income - expense, txs };
}

export function expenseByCategory(mk) {
  const map = new Map();
  for (const t of monthTransactions(mk)) if (t.flow !== 'income') map.set(t.category, (map.get(t.category) || 0) + t.amount);
  const max = Math.max(1, ...map.values());
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, amount]) => ({ name, amount, pct: amount / max }));
}

export function healthToday() {
  const today = todayISO();
  return state.data.health.find((h) => h.date === today) || { date: today, water: 0, sleep: 0, mood: '', weight: 0, note: '' };
}

export function lastDays(n) {
  const out = [];
  let day = todayISO();
  for (let i = 0; i < n; i++) { out.push(day); day = addDaysISO(day, -1); }
  return out.reverse();
}

export function latestWeight() {
  const rows = state.data.health.filter((h) => h.weight > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!rows.length) return { weight: 0, delta: 0 };
  const last = rows[rows.length - 1];
  const prev = rows.length > 1 ? rows[rows.length - 2] : null;
  return { weight: last.weight, delta: prev ? +(last.weight - prev.weight).toFixed(1) : 0 };
}

export function avgSleep7() {
  const days = new Set(lastDays(7));
  const rows = state.data.health.filter((h) => days.has(h.date) && h.sleep > 0);
  if (!rows.length) return 0;
  return rows.reduce((a, h) => a + h.sleep, 0) / rows.length;
}

export function resetFor(mk) {
  return state.data.resets.find((r) => r.month === mk) || { month: mk, worked: '', letting_go: '', intention: '', mood: '', diary: '' };
}

export function goalPct(g) {
  if (g.milestones.length) return Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100);
  return Math.min(100, Math.max(0, g.progress || 0));
}
export function goalNext(g) {
  const m = g.milestones.find((x) => !x.done);
  return m ? m.title : (g.note || 'Definí el próximo paso');
}
export function goalCategories() {
  const set = new Set(state.data.goals.map((g) => g.category).filter(Boolean));
  return ['Todas', ...set];
}

export function streakLabel(n) { return n === 1 ? '1 día' : `${n} días`; }

export function monthShift(mk, delta) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
