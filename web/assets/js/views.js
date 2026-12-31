import { icon, esc, fmtLong, fmtShort, fmtMonthYear, todayISO, weekDaysISO, monthKeyNow, monthKeyOf, daysInMonth, DOW, MONTHS, DAYS, money, num, greetWord, parseISO, isoOf } from './util.js';
import * as S from './store.js';

const HABIT_COLORS = {
  info: { bg: 'rgba(94,143,203,0.20)', c: '#5e8fcb', label: 'Azul' },
  lilac: { bg: 'rgba(157,117,255,0.18)', c: '#8b63f5', label: 'Lila' },
  emerald: { bg: 'rgba(52,168,83,0.16)', c: '#34a853', label: 'Verde' },
  gold: { bg: 'rgba(255,184,84,0.25)', c: '#f0a53a', label: 'Dorado' },
  rose: { bg: 'rgba(244,199,215,0.55)', c: '#e58fae', label: 'Rosa' },
  summit: { bg: 'rgba(91,66,217,0.14)', c: '#5b42d9', label: 'Violeta' },
};
const hc = (key) => HABIT_COLORS[key] || HABIT_COLORS.summit;

const CAT_PILL = ['lav', 'green', 'gold', 'rose', 'blue'];
function catPill(category) {
  let h = 0; for (const ch of String(category)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CAT_PILL[h % CAT_PILL.length];
}
function catColor(category) {
  const p = catPill(category);
  return p === 'green' ? '#34a853' : p === 'gold' ? '#f0a53a' : p === 'rose' ? '#e58fae' : p === 'blue' ? '#5e8fcb' : '#5b42d9';
}

const VISION_THEMES = ['summit', 'gold', 'emerald', 'lilac', 'rose', 'deep'];
export const VISION_THEME_LABELS = { summit: 'Violeta', gold: 'Dorado', emerald: 'Verde', lilac: 'Lila', rose: 'Rosa', deep: 'Profundo' };

function head(kicker, title, sub, actions = '') {
  return `<div class="page-head">
    <div class="head-left">
      <div class="kicker">${esc(kicker)}</div>
      <h1 class="page-title">${esc(title)}</h1>
      ${sub ? `<p class="page-sub">${sub}</p>` : ''}
    </div>
    ${actions ? `<div class="actions">${actions}</div>` : ''}
  </div>`;
}

function emptyState(ico, title, text, cta = '') {
  return `<div class="empty">${icon(ico)}<b>${esc(title)}</b><p>${esc(text)}</p>${cta}</div>`;
}

// ============================================================ TODAY
export function todayView(s) {
  const d = s.data;
  const st = d.settings;
  const today = todayISO();
  const now = new Date();
  const greet = `${greetWord(now.getHours())}, ${st.name || 'hola'}`;
  const mk = monthKeyNow();
  const mp = S.monthProgress();
  const missing = S.weekMissing();
  const { priority, tasks } = S.todayFocus();
  const fc = S.focusDoneCount();
  const pctDone = fc.total ? Math.round((fc.done / fc.total) * 100) : 0;
  const pts = S.points();
  const lvl = S.level();
  const doneHabits = d.habits.filter((h) => S.habitDone(h.id, today)).length;

  const journeySub = d.habits.length === 0
    ? 'Creá tu primer hábito para empezar el camino.'
    : missing === 0 ? '¡Completaste todos tus hábitos de la semana!' : `Te faltan ${missing} marcas para completar tu semana.`;

  return `
  <div class="page-head">
    <div class="head-left">
      <div class="kicker">${esc(fmtMonthYear(mk))}</div>
      <h1 class="greeting">${esc(greet)}</h1>
      <div class="word-line">${icon('sparkles')}<span>Tu palabra para ${st.year} es <b>${esc(st.word || '—')}</b></span>
        <a class="icon-btn" href="#/config" title="Editar en Configuración" aria-label="Editar palabra">${icon('pencil')}</a>
      </div>
      <div class="date-line">Hoy, ${esc(fmtLong(today))}</div>
    </div>
    <div class="head-right">
      <div class="chips-row">
        <span class="chip" title="Días seguidos con al menos un hábito"><i class="dot bg-gold"></i>${S.streakLabel(S.dayStreak())} de racha</span>
        <span class="chip" title="Puntos por hábitos, hitos y tareas"><i class="dot bg-summit"></i>${pts} puntos</span>
        <span class="chip" title="Nivel según tus puntos"><i class="dot bg-emerald"></i>Nivel ${lvl}</span>
      </div>
    </div>
  </div>

  <div class="grid g-12">
    <section class="card journey span-12">
      <div class="journey-main">
        <div class="kcard-kicker">Tu camino este mes</div>
        <div class="journey-pct"><span class="serif">${mp.pct}%</span> del camino recorrido</div>
        <div class="journey-sub">${esc(journeySub)}</div>
        <div class="journey-bar">
          <div class="progress grad"><i style="width:${mp.pct}%"></i></div>
          <b>${mp.pct}%</b>
        </div>
      </div>
      <img class="journey-art" src="/assets/icons/logo.svg" alt="Goals">
    </section>

    <section class="card span-5">
      <div class="kcard-kicker">Prioridad de hoy</div>
      <div class="priority-text">${priority ? esc(priority.text) : '¿Cuál es la única cosa que más importa hoy?'}</div>
      <div class="priority-status">
        <span class="status-label ${priority ? '' : 'todo'}">${priority ? (priority.done ? 'Completada' : 'En curso') : 'Sin definir'}</span>
        <div class="priority-actions">
          ${priority ? `<button type="button" class="icon-btn" data-action="focus-toggle" data-id="${priority.id}" title="Marcar como completada" aria-label="Completar prioridad">${icon('check')}</button>` : ''}
          <button type="button" class="btn ghost sm" data-action="priority-edit">${priority ? 'Cambiar' : 'Definir'}</button>
        </div>
      </div>
      <div class="progress green"><i style="width:${pctDone}%"></i></div>
      <div class="tiny muted" style="margin-top:8px;font-weight:500">${fc.total ? `${fc.done} de ${fc.total} tareas de hoy` : 'Agregá tareas para armar tu día'}</div>
    </section>

    <section class="card span-7">
      <div class="card-title">Agregar rápido</div>
      <div class="card-sub">Una idea, una tarea o un pendiente en un segundo</div>
      <form class="inline-form" data-form="quick-add" style="margin-top:14px">
        <input class="input" name="text" placeholder="Ej. Caminar 20 minutos" autocomplete="off" maxlength="120" required aria-label="Nueva tarea rápida">
        <button class="btn" type="submit">Agregar</button>
      </form>
      ${tasks.length ? `<div class="quick-list">${tasks.map((t) => `
        <div class="quick-item ${t.done ? 'done' : ''}">
          <button type="button" class="check-circle ${t.done ? 'done' : ''}" data-action="focus-toggle" data-id="${t.id}" aria-label="Completar">${icon('check')}</button>
          <span>${esc(t.text)}</span>
          <button type="button" class="icon-btn danger" data-action="focus-delete" data-id="${t.id}" aria-label="Eliminar">${icon('x')}</button>
        </div>`).join('')}</div>` : ''}
    </section>

    <section class="card span-12">
      <div class="card-head">
        <div class="card-title">Hábitos de hoy</div>
        <span class="tiny muted" style="font-weight:600">${doneHabits} de ${d.habits.length} completados</span>
      </div>
      ${d.habits.length ? `<div class="habit-list">${d.habits.map((h) => {
        const done = S.habitDone(h.id, today);
        return `<div class="habit-row ${done ? 'done' : ''}">
          <button type="button" class="check-circle ${done ? 'done' : ''}" data-action="habit-toggle" data-id="${h.id}" data-date="${today}" aria-label="Marcar ${esc(h.title)}">${icon('check')}</button>
          <span class="habit-name">${esc(h.title)}</span>
          <span class="habit-tag">${esc(h.category)}</span>
        </div>`;
      }).join('')}</div>` : emptyState('circle-check', 'Todavía no tenés hábitos', 'Los hábitos son los pasos chicos que te llevan a la cima.', `<a class="btn sm" href="#/habitos">${icon('plus')} Crear hábito</a>`)}
      <div class="habit-foot"><a class="link-btn" href="#/habitos">${icon('plus')} Agregar un hábito</a></div>
    </section>
  </div>`;
}

// ============================================================ CALENDAR
export function calendarView(s) {
  const d = s.data;
  const today = todayISO();
  const mk = s.ui.calMonth || monthKeyNow();
  const selected = s.ui.calSelected || today;
  const [y, m] = mk.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const total = daysInMonth(y, m - 1);
  const eventsByDay = new Map();
  for (const ev of d.events) {
    if (!ev.date.startsWith(mk)) continue;
    if (!eventsByDay.has(ev.date)) eventsByDay.set(ev.date, []);
    eventsByDay.get(ev.date).push(ev);
  }
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<div class="cal-cell blank" aria-hidden="true"></div>');
  for (let day = 1; day <= total; day++) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const evs = eventsByDay.get(iso) || [];
    const dots = [...new Set(evs.map((e) => e.color || 'summit'))].slice(0, 4).map((c) => `<i class="bg-${c}"></i>`).join('');
    const cls = ['cal-cell', iso === today ? 'today' : '', iso === selected ? 'selected' : ''].join(' ');
    cells.push(`<button type="button" class="${cls}" data-action="cal-select" data-date="${iso}" aria-label="${esc(fmtLong(iso))}">
      <span class="num">${day}</span>${iso === today ? '<span class="hoy">Hoy</span>' : ''}<span class="dots">${dots}</span>
    </button>`);
  }
  const selectedEvents = (eventsByDay.get(selected) || []).slice().sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const upcoming = d.events.filter((e) => e.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 3);

  return `
  ${head(fmtMonthYear(mk), 'Calendario', 'Tus metas, hábitos y momentos en un solo lugar', `
    <button type="button" class="chip btn-like" data-action="cal-today">Hoy</button>
    <button type="button" class="icon-btn" data-action="cal-prev" aria-label="Mes anterior">${icon('chevron-left')}</button>
    <button type="button" class="icon-btn" data-action="cal-next" aria-label="Mes siguiente">${icon('chevron-right')}</button>
  `)}
  <div class="cal-layout">
    <section class="card">
      <div class="cal-head">
        <h2>${esc(fmtMonthYear(mk))}</h2>
        <button type="button" class="link-btn" data-action="event-new">${icon('plus')} Nuevo evento</button>
      </div>
      <div class="cal-grid">
        ${DOW.map((x) => `<div class="cal-dow">${x}</div>`).join('')}
        ${cells.join('')}
      </div>
      <div class="cal-legend">
        <span><i class="dot bg-summit"></i>Metas</span>
        <span><i class="dot bg-gold"></i>Eventos</span>
        <span><i class="dot bg-emerald"></i>Hábitos</span>
        <span><i class="dot bg-rose"></i>Fechas especiales</span>
      </div>
    </section>

    <aside class="stack">
      <section class="card">
        <div class="kicker">${esc(DAYS[parseISO(selected).getDay()])}</div>
        <div class="day-title">${esc(fmtLong(selected))}</div>
        ${selectedEvents.length ? `<div class="event-list">${selectedEvents.map((ev) => `
          <div class="event-item c-${esc(ev.color || 'summit')}">
            <div class="ev-body"><div class="ev-time">${esc(ev.time || 'Todo el día')}</div><div class="ev-title">${esc(ev.title)}</div></div>
            <button type="button" class="icon-btn danger" data-action="event-delete" data-id="${ev.id}" aria-label="Eliminar evento">${icon('trash-2')}</button>
          </div>`).join('')}</div>` : `<p class="tiny muted" style="margin-top:14px">No hay eventos este día.</p>`}
        <div class="upcoming">
          <h4>Próximos</h4>
          ${upcoming.length ? upcoming.map((ev) => `
            <div class="up-item"><div class="up-day">${parseISO(ev.date).getDate()}</div><span>${esc(ev.title)}</span></div>`).join('') : `<p class="tiny muted">Sin eventos próximos.</p>`}
        </div>
      </section>
      <button type="button" class="btn" data-action="event-new">${icon('plus')} Nuevo evento</button>
    </aside>
  </div>`;
}

// ============================================================ GOALS
export function goalsView(s) {
  const d = s.data;
  const filter = s.ui.goalFilter || 'Todas';
  const cats = S.goalCategories();
  const goals = d.goals.filter((g) => filter === 'Todas' || g.category === filter);
  const allMilestones = [];
  for (const g of d.goals) for (const m of g.milestones) allMilestones.push({ ...m, goal: g });

  return `
  ${head('Objetivos ' + d.settings.year, 'Metas', `${d.goals.length} ${d.goals.length === 1 ? 'meta activa' : 'metas activas'} · ${allMilestones.filter((m) => m.done).length} hitos completados`, `
    <button type="button" class="btn" data-action="goal-new">${icon('plus')} Nueva meta</button>
  `)}
  <div class="row" style="margin-bottom:18px">
    ${cats.map((c) => `<button type="button" class="chip btn-like ${c === filter ? 'active' : ''}" data-action="goal-filter" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}
  </div>
  ${goals.length ? `<div class="grid cols-3" style="margin-bottom:20px">${goals.map((g) => {
    const pct = S.goalPct(g);
    const col = catColor(g.category);
    const doneMs = g.milestones.filter((m) => m.done).length;
    return `<article class="card card-hover goal-card">
      <div class="goal-top">
        <span class="pill ${catPill(g.category)}">${esc(g.category)}${g.due ? ' · ' + esc(g.due) : ''}</span>
        <div class="row" style="gap:4px">
          <button type="button" class="icon-btn" data-action="goal-edit" data-id="${g.id}" aria-label="Editar meta">${icon('pencil')}</button>
          <button type="button" class="icon-btn danger" data-action="goal-delete" data-id="${g.id}" aria-label="Eliminar meta">${icon('trash-2')}</button>
        </div>
      </div>
      <h3 class="goal-title">${esc(g.title)}</h3>
      <div class="goal-pct" style="color:${col === '#f0a53a' ? '#c2811c' : col}">${pct}%</div>
      <div class="goal-sub">${g.milestones.length ? `${doneMs} de ${g.milestones.length} hitos` : esc(g.note || 'Sin hitos todavía')}</div>
      <div class="progress"><i style="width:${pct}%;background:${col}"></i></div>
      <div class="goal-next"><div class="kcard-kicker">Próximo paso</div><p>${esc(S.goalNext(g))}</p></div>
      ${g.milestones.length ? `<div class="goal-ms">${g.milestones.map((m) => `
        <div class="ms-row ${m.done ? 'done' : ''}">
          <button type="button" class="check-circle ${m.done ? 'done col-accent' : ''}" data-action="milestone-toggle" data-goal="${g.id}" data-id="${m.id}" aria-label="Hito">${icon('check')}</button>
          <span>${esc(m.title)}</span>
          <button type="button" class="icon-btn danger" data-action="milestone-delete" data-goal="${g.id}" data-id="${m.id}" aria-label="Eliminar hito">${icon('x')}</button>
        </div>`).join('')}</div>` : ''}
      <form class="inline-form ms-add" data-form="milestone-add" data-goal="${g.id}">
        <input class="input" name="title" placeholder="Agregar hito…" maxlength="90" autocomplete="off" required aria-label="Nuevo hito">
        <button class="btn sm" type="submit">${icon('plus')}</button>
      </form>
    </article>`;
  }).join('')}</div>` : `<div class="card" style="margin-bottom:20px">${emptyState('target', filter === 'Todas' ? 'Todavía no tenés metas' : 'No hay metas en ' + filter, 'Escribí qué querés lograr y dividilo en hitos chicos: cada uno suma 10 puntos.', `<button type="button" class="btn sm" data-action="goal-new">${icon('plus')} Crear mi primera meta</button>`)}</div>`}

  <section class="card">
    <div class="card-head">
      <div><div class="card-title">Hitos de la semana</div><div class="card-sub">Marcá cada paso: cada hito suma 10 puntos a tu racha</div></div>
    </div>
    ${allMilestones.length ? `<div class="milestones-grid" style="margin-top:14px">${allMilestones.map((m) => `
      <div class="milestone-item ${m.done ? 'done' : ''}">
        <button type="button" class="check-circle ${m.done ? 'done' : ''}" data-action="milestone-toggle" data-goal="${m.goal.id}" data-id="${m.id}" aria-label="Hito">${icon('check')}</button>
        <span>${esc(m.title)}</span>
        <span class="pill plain">${esc(m.goal.category)}</span>
      </div>`).join('')}</div>` : `<p class="tiny muted" style="margin-top:14px">Agregá hitos a tus metas para verlos acá.</p>`}
  </section>`;
}

// ============================================================ HABITS
export function habitsView(s) {
  const d = s.data;
  const today = todayISO();
  const week = weekDaysISO(today);
  const doneToday = d.habits.filter((h) => S.habitDone(h.id, today)).length;
  return `
  ${head('Rutinas', 'Hábitos', `${doneToday} de ${d.habits.length} completados hoy`, `
    <button type="button" class="btn" data-action="habit-new">${icon('plus')} Nuevo hábito</button>
  `)}
  <section class="card">
    ${d.habits.length ? `<div class="habit-table-wrap"><table class="habit-table">
      <thead><tr>
        <th class="h-name">Hábito</th>
        ${week.map((iso, i) => `<th class="${iso === today ? 'today-col' : ''}">${DOW[i]}</th>`).join('')}
        <th style="text-align:right;padding-right:10px">Racha</th>
        <th></th>
      </tr></thead>
      <tbody>
        ${d.habits.map((h) => {
          const c = hc(h.color);
          const streak = S.habitStreak(h.id);
          return `<tr>
            <td class="h-info"><div class="habit-info">
              <span class="habit-ico" style="background:${c.bg}"><i style="background:${c.c}"></i></span>
              <div><b>${esc(h.title)}</b><small>${esc(h.category)}</small></div>
            </div></td>
            ${week.map((iso) => {
              const done = S.habitDone(h.id, iso);
              return `<td style="text-align:center"><button type="button" class="habit-cell ${done ? 'done' : ''} ${iso === today ? 'today' : ''}" style="${done ? `background:${c.c}` : ''}" data-action="habit-toggle" data-id="${h.id}" data-date="${iso}" aria-label="${esc(h.title)} ${iso}">${icon('check')}</button></td>`;
            }).join('')}
            <td class="habit-streak" style="color:${streak > 0 ? (c.c === '#f0a53a' ? '#c2811c' : c.c) : 'var(--ink-4)'}">${streak} ${streak === 1 ? 'día' : 'días'}</td>
            <td class="habit-del"><button type="button" class="icon-btn danger" data-action="habit-delete" data-id="${h.id}" aria-label="Eliminar hábito">${icon('trash-2')}</button></td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div>
    <div class="habit-cards">${d.habits.map((h) => {
      const c = hc(h.color);
      const streak = S.habitStreak(h.id);
      return `<div class="hcard">
        <div class="hcard-top">
          <div class="habit-info">
            <span class="habit-ico" style="background:${c.bg}"><i style="background:${c.c}"></i></span>
            <div><b>${esc(h.title)}</b><small>${esc(h.category)} · ${streak} ${streak === 1 ? 'día' : 'días'} de racha</small></div>
          </div>
          <button type="button" class="icon-btn danger" data-action="habit-delete" data-id="${h.id}" aria-label="Eliminar hábito">${icon('trash-2')}</button>
        </div>
        <div class="hcard-days">${week.map((iso, i) => {
          const done = S.habitDone(h.id, iso);
          return `<div class="hcard-day ${iso === today ? 'today' : ''}"><em>${DOW[i]}</em><button type="button" class="habit-cell ${done ? 'done' : ''} ${iso === today ? 'today' : ''}" style="${done ? `background:${c.c}` : ''}" data-action="habit-toggle" data-id="${h.id}" data-date="${iso}" aria-label="${esc(h.title)} ${iso}">${icon('check')}</button></div>`;
        }).join('')}</div>
      </div>`;
    }).join('')}</div>` : emptyState('circle-check', 'Todavía no tenés hábitos', 'Empezá con uno chico y fácil de cumplir. Beber agua o caminar 10 minutos son buenos primeros pasos.', `<button type="button" class="btn sm" data-action="habit-new">${icon('plus')} Crear mi primer hábito</button>`)}
  </section>`;
}

// ============================================================ RESET
export function resetView(s) {
  const d = s.data;
  const mk = s.ui.resetMonth || monthKeyNow();
  const entry = S.resetFor(mk);
  const monthEvents = d.events.filter((e) => e.date.startsWith(mk)).length;
  const monthDone = d.habit_logs.filter((l) => l.done && l.date.startsWith(mk)).length;
  const moods = [
    ['En paz', '#34a853'], ['Agradecida', '#ffb854'], ['Expectante', '#5b42d9'], ['Cansada', '#f4c7d7'], ['Con ganas', '#9d75ff'],
  ];
  return `
  ${head('Cierre de mes', `Reset de ${MONTHS[Number(mk.slice(5, 7)) - 1]}`, 'Mirá atrás con cariño y abrí espacio para el mes que viene', `
    <button type="button" class="icon-btn" data-action="reset-prev" aria-label="Mes anterior">${icon('chevron-left')}</button>
    <span class="chip"><i class="dot bg-rose"></i>${esc(fmtMonthYear(mk))}</span>
    <button type="button" class="icon-btn" data-action="reset-next" aria-label="Mes siguiente">${icon('chevron-right')}</button>
  `)}
  <form data-form="reset-save" data-month="${esc(mk)}">
    <input type="hidden" name="month" value="${esc(mk)}">
    <div class="reset-grid" style="margin-bottom:20px">
      <section class="card prompt-card">
        <div class="prompt-ico" style="background:rgba(91,66,217,0.14);color:#5b42d9">${icon('rotate-ccw')}</div>
        <h3>Lo que funcionó</h3>
        <p>Tres cosas que te hicieron bien este mes.</p>
        <textarea class="textarea" name="worked" placeholder="1. …&#10;2. …&#10;3. …" maxlength="1200">${esc(entry.worked)}</textarea>
      </section>
      <section class="card prompt-card">
        <div class="prompt-ico" style="background:rgba(52,168,83,0.16);color:#34a853">${icon('leaf')}</div>
        <h3>Lo que suelto</h3>
        <p>Algo que ya no querés cargar el año que viene.</p>
        <textarea class="textarea" name="letting_go" placeholder="Escribí acá…" maxlength="1200">${esc(entry.letting_go)}</textarea>
      </section>
      <section class="card prompt-card">
        <div class="prompt-ico" style="background:rgba(255,184,84,0.28);color:#b07000">${icon('sunrise')}</div>
        <h3>Mi intención</h3>
        <p>Una palabra o frase para el mes que empieza.</p>
        <textarea class="textarea" name="intention" placeholder="Empezar por mí…" maxlength="1200">${esc(entry.intention)}</textarea>
      </section>
    </div>

    <div class="reset-bottom" style="margin-bottom:20px">
      <section class="card">
        <div class="kcard-kicker">¿Cómo cerrás el mes?</div>
        <div class="card-title" style="margin-top:6px">Tu ánimo</div>
        <input type="hidden" name="mood" id="reset-mood" value="${esc(entry.mood)}">
        <div class="mood-list">
          ${moods.map(([label, color]) => `
            <button type="button" class="mood-opt ${entry.mood === label ? 'active' : ''}" data-action="pick-mood" data-mood="${esc(label)}" data-target="reset-mood">
              <i class="dot" style="background:${color}"></i><span>${esc(label)}</span>
            </button>`).join('')}
        </div>
      </section>

      <section class="card">
        <div class="kcard-kicker">Diario</div>
        <div class="card-title" style="margin-top:6px">Lo mejor de ${MONTHS[Number(mk.slice(5, 7)) - 1]}</div>
        <textarea class="textarea" name="diary" style="margin-top:14px;min-height:150px" placeholder="Contá ese momento que querés recordar…" maxlength="2000">${esc(entry.diary)}</textarea>
        <div class="diary-stats">
          <div class="diary-stat"><i class="dot bg-rose"></i><b>Días especiales</b><span>${monthEvents} ${monthEvents === 1 ? 'evento guardado' : 'eventos guardados'}</span></div>
          <div class="diary-stat"><i class="dot bg-summit"></i><b>Hábitos completados</b><span>${monthDone} marcas este mes</span></div>
          <div class="diary-stat"><i class="dot bg-emerald"></i><b>Metas activas</b><span>${d.goals.length} ${d.goals.length === 1 ? 'meta en camino' : 'metas en camino'}</span></div>
        </div>
      </section>
    </div>
    <div class="row" style="justify-content:flex-end">
      <button type="submit" class="btn">${icon('save')} Guardar reset</button>
    </div>
  </form>`;
}

// ============================================================ VISION
export function visionView(s) {
  const d = s.data;
  return `
  ${head('Lo que imagino', `Vision board ${d.settings.year}`, 'Un collage de lo que querés atraer este año', `
    <span class="chip"><i class="dot bg-summit"></i>${d.settings.year}</span>
    <button type="button" class="btn" data-action="vision-new">${icon('plus')} Agregar</button>
  `)}
  <section class="card">
    ${d.vision.length ? `<div class="vision-grid">${d.vision.map((v) => {
      const theme = VISION_THEMES[v.theme % VISION_THEMES.length] || 'summit';
      return `<div class="vtile vt-${theme}">
        <span class="vtag">${esc(v.tag || 'Sueño')}</span>
        <button type="button" class="icon-btn vdel" data-action="vision-delete" data-id="${v.id}" aria-label="Eliminar">${icon('trash-2')}</button>
        <h3>${esc(v.title)}</h3>
      </div>`;
    }).join('')}</div>` : emptyState('image', 'Tu vision board está vacío', 'Agregá imágenes, frases o deseos para tener presente hacia dónde vas.', `<button type="button" class="btn sm" data-action="vision-new">${icon('plus')} Crear mi primera pieza</button>`)}
  </section>`;
}

// ============================================================ MONEY
export function moneyView(s) {
  const d = s.data;
  const mk = monthKeyNow();
  const sum = S.moneySummary(mk);
  const cats = S.expenseByCategory(mk);
  const goal = d.savings;
  const saved = Math.max(0, sum.saved);
  const pct = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0;
  const catColorMap = { Hogar: '#e58fae', Comida: '#f0a53a', Salidas: '#5b42d9', Aprendizaje: '#9d75ff', Otros: '#7fa88a', Salud: '#34a853', Transporte: '#5e8fcb' };
  const colOf = (name) => catColorMap[name] || catColor(name);
  return `
  ${head('Finanzas de ' + MONTHS[Number(mk.slice(5, 7)) - 1], 'Money', 'Tu plata, clara y sin culpa', `
    <span class="chip"><i class="dot bg-gold"></i>${esc(fmtMonthYear(mk))}</span>
    <button type="button" class="btn" data-action="tx-new">${icon('plus')} Movimiento</button>
  `)}
  <div class="grid cols-3" style="margin-bottom:20px">
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(52,168,83,0.15)"><i class="bg-emerald"></i></span><span class="stat-title">Ingresos</span></div>
      <div class="stat-value">${esc(money(sum.income))}</div>
      <div class="stat-sub">${sum.txs.filter((t) => t.flow === 'income').length} movimientos este mes</div>
    </section>
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(244,199,215,0.55)"><i class="bg-rose"></i></span><span class="stat-title">Gastos</span></div>
      <div class="stat-value">${esc(money(sum.expense))}</div>
      <div class="stat-sub">${sum.income > 0 ? Math.round((sum.expense / sum.income) * 100) + '% de tus ingresos' : 'Sin ingresos este mes'}</div>
    </section>
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(91,66,217,0.12)"><i class="bg-summit"></i></span><span class="stat-title">Ahorro</span></div>
      <div class="stat-value">${esc(money(sum.saved))}</div>
      <div class="stat-sub">${sum.income > 0 ? Math.max(0, Math.round((sum.saved / sum.income) * 100)) + '% de tus ingresos' : 'Empezá registrando ingresos'}</div>
    </section>
  </div>

  <div class="grid g-12">
    <section class="card span-8">
      <div class="card-head"><div class="card-title">Movimientos recientes</div><span class="tiny muted">${sum.txs.length} en ${MONTHS[Number(mk.slice(5, 7)) - 1]}</span></div>
      ${sum.txs.length ? `<div class="tx-list">${sum.txs.map((t) => {
        const inc = t.flow === 'income';
        const c = colOf(t.category);
        return `<div class="tx-row">
          <span class="tx-ico" style="background:${inc ? 'rgba(52,168,83,0.15)' : 'rgba(244,199,215,0.5)'}"><i style="background:${inc ? '#34a853' : c}"></i></span>
          <div class="tx-body"><b>${esc(t.title)}</b><small>${esc(t.category)} · ${esc(fmtShort(t.date))}</small></div>
          <span class="tx-amount ${inc ? 'in' : ''}">${inc ? '+ ' : '− '}${esc(money(t.amount))}</span>
          <button type="button" class="icon-btn danger" data-action="tx-delete" data-id="${t.id}" aria-label="Eliminar movimiento">${icon('trash-2')}</button>
        </div>`;
      }).join('')}</div>` : emptyState('wallet', 'Sin movimientos este mes', 'Registrá tus ingresos y gastos para ver en qué se va la plata.', `<button type="button" class="btn sm" data-action="tx-new">${icon('plus')} Agregar movimiento</button>`)}
    </section>

    <div class="stack span-4">
      <section class="card">
        <div class="card-title">Por categoría</div>
        ${cats.length ? cats.map((c) => `
          <div class="cat-row">
            <div class="cat-top"><span class="cat-name"><i class="dot" style="background:${colOf(c.name)}"></i>${esc(c.name)}</span><span class="cat-val">${esc(money(c.amount))}</span></div>
            <div class="progress"><i style="width:${Math.round(c.pct * 100)}%;background:${colOf(c.name)}"></i></div>
          </div>`).join('') : `<p class="tiny muted" style="margin-top:12px">Sin gastos registrados.</p>`}
      </section>
      <section class="card">
        <div class="card-head"><div><div class="kcard-kicker">Meta de ahorro</div><div class="card-title" style="margin-top:4px">${esc(goal.name)}</div></div>
          <button type="button" class="icon-btn" data-action="savings-edit" aria-label="Editar meta de ahorro">${icon('pencil')}</button></div>
        <div class="savings-amt">${esc(money(saved))}<small>de ${esc(money(goal.target))}</small></div>
        <div class="progress grad" style="margin-top:10px"><i style="width:${pct}%"></i></div>
        <div class="tiny muted" style="margin-top:8px">${pct}% · ${saved >= goal.target && goal.target > 0 ? '¡Meta cumplida!' : `faltan ${esc(money(Math.max(0, goal.target - saved)))}`}</div>
      </section>
    </div>
  </div>`;
}

// ============================================================ HEALTH
export function healthView(s) {
  const d = s.data;
  const today = S.healthToday();
  const avg = S.avgSleep7();
  const wt = S.latestWeight();
  const days = S.lastDays(7);
  const byDay = new Map(d.health.map((h) => [h.date, h]));
  const maxSleep = Math.max(9, ...days.map((x) => byDay.get(x)?.sleep || 0));
  const moods = ['Con energía', 'Tranquila', 'Un poco cansada', 'Con dolor de cabeza'];
  const mood = s.ui.healthMood || today.mood || '';
  const hh = Math.floor(avg), mm = Math.round((avg - hh) * 60);
  const dayNames = ['D', 'L', 'M', 'M', 'J', 'V', 'S', 'D'];

  return `
  ${head('Registros de la semana', 'Health', 'Cómo viene tu cuerpo y tu energía', `
    <span class="chip"><i class="dot bg-emerald"></i>Esta semana</span>
  `)}
  <div class="grid cols-4" style="margin-bottom:20px">
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(94,143,203,0.18)"><i class="bg-info"></i></span><span class="stat-title">Agua</span></div>
      <div class="metric-value">${today.water} / 8</div>
      <div class="stat-sub">vasos hoy</div>
      <div class="progress blue" style="margin-top:10px"><i style="width:${Math.min(100, Math.round((today.water / 8) * 100))}%"></i></div>
    </section>
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(157,117,255,0.18)"><i class="bg-lilac"></i></span><span class="stat-title">Sueño</span></div>
      <div class="metric-value">${avg > 0 ? `${hh}h ${mm}m` : '—'}</div>
      <div class="stat-sub">promedio 7 días</div>
      <div class="progress grad" style="margin-top:10px"><i style="width:${Math.min(100, Math.round((avg / 9) * 100))}%"></i></div>
    </section>
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(244,199,215,0.55)"><i class="bg-rose"></i></span><span class="stat-title">Ánimo</span></div>
      <div class="metric-value" style="font-size:${mood.length > 10 ? '21px' : '29px'}">${esc(mood || '—')}</div>
      <div class="stat-sub">hoy</div>
      <div class="progress rose" style="margin-top:10px"><i style="width:${mood ? 66 : 0}%"></i></div>
    </section>
    <section class="card stat-card">
      <div class="stat-top"><span class="stat-ico" style="background:rgba(52,168,83,0.15)"><i class="bg-emerald"></i></span><span class="stat-title">Peso</span></div>
      <div class="metric-value">${wt.weight > 0 ? `${String(wt.weight).replace('.', ',')} kg` : '—'}</div>
      <div class="stat-sub">${wt.weight > 0 ? (wt.delta === 0 ? 'sin cambios' : `${wt.delta > 0 ? '+' : ''}${String(wt.delta).replace('.', ',')} kg vs. registro anterior`) : 'sin registros'}</div>
      <div class="progress green" style="margin-top:10px"><i style="width:${wt.weight > 0 ? 55 : 0}%"></i></div>
    </section>
  </div>

  <form data-form="health-save" class="grid g-12">
    <section class="card span-5">
      <div class="card-title">Registro de hoy</div>
      <div class="card-sub">Tocá los vasos para sumar agua: cada uno cuenta</div>
      <div class="water-grid">
        ${Array.from({ length: 8 }, (_, i) => `<button type="button" class="water-glass ${i < today.water ? 'full' : ''}" data-action="water-set" data-n="${i + 1}" aria-label="Vaso ${i + 1}">${'<i></i>'}</button>`).join('')}
      </div>
      <div class="form-row-inline" style="margin-top:18px">
        <label class="field"><span>Horas de sueño</span><input class="input" name="sleep" type="number" inputmode="decimal" min="0" max="24" step="0.5" placeholder="7,5" value="${today.sleep > 0 ? today.sleep : ''}"></label>
        <label class="field"><span>Peso (kg)</span><input class="input" name="weight" type="number" inputmode="decimal" min="20" max="300" step="0.1" placeholder="62,4" value="${today.weight > 0 ? today.weight : ''}"></label>
      </div>
      <div class="kcard-kicker" style="margin-top:22px">Cómo me siento</div>
      <input type="hidden" name="mood" id="health-mood" value="${esc(mood)}">
      <div class="mood-chips">
        ${moods.map((m) => `<button type="button" class="mood-chip ${mood === m ? 'active' : ''}" data-action="pick-mood" data-mood="${esc(m)}" data-target="health-mood">${esc(m)}</button>`).join('')}
      </div>
      <label class="field" style="margin-top:18px"><span>Nota rápida</span><textarea class="textarea" name="note" style="min-height:90px" placeholder="¿Cómo dormiste? ¿Algo para recordar?" maxlength="800">${esc(today.note)}</textarea></label>
      <div class="form-actions"><button type="submit" class="btn">${icon('save')} Guardar registro</button></div>
    </section>

    <section class="card span-7">
      <div class="card-title">Horas de sueño</div>
      <div class="card-sub">Últimos 7 días · promedio ${avg > 0 ? `${hh}h ${mm}m` : 'sin datos'}</div>
      <div class="sleep-bars">
        ${days.map((iso) => {
          const h = byDay.get(iso)?.sleep || 0;
          const height = Math.max(5, Math.round((h / maxSleep) * 100));
          return `<div class="sleep-col"><div class="bar ${iso === today ? 'hi' : ''}" style="height:${height}%">${h > 0 ? `<span>${String(h).replace('.', ',')}h</span>` : ''}</div><em>${dayNames[parseISO(iso).getDay()]}</em></div>`;
        }).join('')}
      </div>
      <p class="tiny muted" style="margin-top:14px">El sueño se guarda en el registro de hoy: completalo arriba y se refleja en el gráfico.</p>
    </section>
  </form>`;
}

// ============================================================ SETTINGS
export function configView(s) {
  const d = s.data;
  const st = d.settings;
  const sys = s.system || { autostart: st.autostart, version: '0.1.0', public_url: '', port: 8787 };
  const initial = (st.name || 'K').trim().charAt(0).toUpperCase() || 'K';
  const accents = [['summit', '#5b42d9'], ['lilac', '#9d75ff'], ['gold', '#ffb854'], ['emerald', '#34a853'], ['rose', '#f4c7d7']];
  return `
  ${head('Ajustes', 'Configuración', 'Hacé que Goals se sienta tuyo', '')}
  <div class="settings-grid">
    <section class="card">
      <div class="card-title">Tu perfil</div>
      <form data-form="settings-save" style="margin-top:14px">
        <input type="hidden" name="autostart" value="${st.autostart ? '1' : '0'}">
        <input type="hidden" name="pin_enabled" value="${st.pin_enabled ? '1' : '0'}">
        <input type="hidden" name="pin" value="${esc(st.pin)}">
        <input type="hidden" name="language" value="${esc(st.language || 'es-LA')}">
        <div class="profile-row">
          <div class="avatar">${esc(initial)}</div>
          <label class="field grow"><span>Nombre</span><input class="input" name="name" value="${esc(st.name)}" maxlength="40" required></label>
        </div>
        <div class="form-grid" style="margin-top:16px">
          <label class="field"><span>Mi palabra para el año</span><input class="input" name="word" value="${esc(st.word)}" maxlength="40" placeholder="Ej. Optimista"></label>
          <div class="form-grid two">
            <label class="field"><span>Año</span><input class="input" name="year" type="number" min="2020" max="2100" value="${st.year}" required></label>
            <div class="field"><span>Color de acento</span>
              <input type="hidden" name="accent" id="accent-input" value="${esc(st.accent || 'summit')}">
              <div class="accent-pick">
                ${accents.map(([key, col]) => `<button type="button" class="${(st.accent || 'summit') === key ? 'active' : ''}" style="background:${col}" data-action="accent-pick" data-accent="${key}" aria-label="Acento ${key}"></button>`).join('')}
              </div>
            </div>
          </div>
          <div class="field"><span>Vista de la app</span>
            <div class="row" style="gap:8px">
              ${[['auto', 'Automática'], ['desktop', 'Escritorio'], ['mobile', 'Móvil']].map(([k, l]) => `<button type="button" class="chip btn-like ${(s.ui.view || 'auto') === k ? 'active' : ''}" data-action="view-pick" data-view="${k}">${l}</button>`).join('')}
            </div>
            <small class="tiny muted" style="font-weight:500">Automática elige escritorio o móvil según el ancho de la ventana; podés forzarla acá.</small>
          </div>
        </div>
        <div class="form-actions" style="justify-content:flex-start"><button type="submit" class="btn">${icon('save')} Guardar perfil</button></div>
      </form>
    </section>

    <section class="card">
      <div class="card-title">Acceso desde el celular</div>
      <div class="card-sub">La misma app en tu compu y en tu teléfono, por Tailscale</div>
      <div class="url-box"><i class="dot"></i><span>${esc(sys.public_url || location.origin)}</span></div>
      <div class="row" style="margin-top:14px">
        <button type="button" class="btn sm" data-action="copy-url">${icon('copy')} Copiar link</button>
        <a class="btn ghost sm" href="${esc(sys.public_url || location.origin)}" target="_blank" rel="noopener">${icon('external-link')} Abrir</a>
      </div>
      <div class="setting-row" style="margin-top:16px">
        <div><b>Estado de Tailscale</b><small>Conectado · visible solo en tu tailnet</small></div>
        <span class="chip"><i class="dot bg-emerald"></i>Conectado</span>
      </div>
      <p class="tiny muted" style="margin-top:10px">Consejo: agregá esta URL a la pantalla de inicio de tu celular para abrirla como una app.</p>
    </section>

    <section class="card">
      <div class="card-title">Inicio y segundo plano</div>
      <div class="setting-row">
        <div><b>Iniciar con Windows</b><small>Que Goals corra en segundo plano al encender la compu</small></div>
        <label class="switch"><input type="checkbox" data-change="autostart" ${st.autostart ? 'checked' : ''} aria-label="Iniciar con Windows"><i></i></label>
      </div>
      <div class="setting-row">
        <div><b>PIN de acceso</b><small>Pedir un PIN al abrir desde otro dispositivo</small></div>
        <label class="switch"><input type="checkbox" data-change="pin-toggle" ${st.pin_enabled ? 'checked' : ''} aria-label="PIN de acceso"><i></i></label>
      </div>
      <p class="tiny muted" style="margin-top:10px">Los cambios se aplican al instante y se guardan solos.</p>
    </section>

    <section class="card">
      <div class="card-title">Datos y respaldo</div>
      <div class="card-sub">Tus datos viven solo en esta compu. Exportalos cuando quieras.</div>
      <div class="data-btns">
        <button type="button" class="btn sm" data-action="export">${icon('download')} Exportar respaldo</button>
        <button type="button" class="btn ghost sm" data-action="import">${icon('upload')} Importar respaldo</button>
        <input type="file" id="import-file" accept="application/json,.json" class="sr-only">
      </div>
      <div class="setting-row" style="margin-top:16px">
        <div><b>Idioma</b><small>Español (Latinoamérica)</small></div>
        <span class="pill plain">es-LA</span>
      </div>
      <div class="setting-row">
        <div><b>Goals</b><small>Versión ${esc(sys.version)} · hecha con Blood</small></div>
        <img src="/assets/icons/logo.svg" alt="" style="width:38px;height:38px;border-radius:10px">
      </div>
    </section>

    <section class="card" style="grid-column:1/-1">
      ${notifyCard(s)}
    </section>

    <section class="card">
      ${updateCard(s)}
    </section>
  </div>`;
}

function updateCard(s) {
  const sys = s.system || { version: '0.3.2' };
  const u = s.ui.update;
  let state = '';
  if (u) {
    if (u.error) state = `<p class="tiny" style="color:#b23a55;margin-top:10px;font-weight:600">${esc(u.error)}</p>`;
    else if (u.available) state = `<div style="margin-top:12px"><span class="pill lav">Nueva versión ${esc(u.latest)} disponible</span>${u.notes ? `<p class="tiny muted" style="margin-top:8px;white-space:pre-wrap;max-height:120px;overflow:auto">${esc(u.notes)}</p>` : ''}<div class="notif-actions"><button type="button" class="btn sm" data-action="update-install">${icon('download')} Instalar ${esc(u.latest)}</button></div></div>`;
    else state = `<p class="tiny muted" style="margin-top:10px">Estás en la última versión (${esc(u.latest || sys.version)}).</p>`;
  }
  return `<div class="card-head"><div><div class="card-title">Actualizaciones</div><div class="card-sub">Estás en la versión ${esc(sys.version)} · releases de ${esc('getodevel-source/goals')}</div></div><span class="pill green">v${esc(sys.version)}</span></div>
    <div class="setting-row" style="margin-top:6px">
      <div><b>Buscar una versión nueva</b><small>Consulta la última release publicada, la descarga, verifica su SHA-256 y la instala reiniciando el servidor.</small></div>
      <button type="button" class="btn sm ghost" data-action="update-check">${icon('rotate-ccw')} Buscar actualización</button>
    </div>
    ${state}`;
}

function notifyCard(s) {
  const n = s.data.notify || {};
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  const permPill = perm === 'granted'
    ? `<span class="pill green">Avisos del navegador activos</span>`
    : perm === 'denied' ? `<span class="pill rose">Bloqueados por el navegador</span>` : `<span class="pill plain">Sin permiso del navegador</span>`;
  return `
    <div class="card-head">
      <div><div class="card-title">Notificaciones</div><div class="card-sub">Recordatorios, logros y avisos del sistema</div></div>
      ${permPill}
    </div>
    <form data-form="notify-save">
      <div class="notify-grid">
        <div>
          <h4>Recordatorios</h4>
          <div class="check-row">
            <div><b>Recordatorio diario</b><small>Un aviso por día para revisar tu prioridad y marcar tus hábitos</small></div>
            <label class="switch"><input type="checkbox" name="daily_enabled" ${n.daily_enabled ? 'checked' : ''} aria-label="Recordatorio diario"><i></i></label>
          </div>
          <div class="notify-mini"><label class="field"><span>Hora del recordatorio</span><input class="input" type="time" name="daily_time" value="${esc(n.daily_time || '09:00')}" required></label></div>
          <div class="check-row">
            <div><b>Eventos del calendario</b><small>Te avisa antes de cada evento que tengas agendado</small></div>
            <label class="switch"><input type="checkbox" name="events_enabled" ${n.events_enabled ? 'checked' : ''} aria-label="Eventos"><i></i></label>
          </div>
          <div class="notify-mini"><label class="field"><span>Anticipación</span><select class="select" name="events_lead">${[15, 30, 60, 120].map((v) => `<option value="${v}" ${Number(n.events_lead) === v ? 'selected' : ''}>${v} minutos antes</option>`).join('')}</select></label></div>
          <div class="check-row">
            <div><b>Cierre de mes</b><small>El último día del mes a las 18:00 para hacer tu Reset</small></div>
            <label class="switch"><input type="checkbox" name="reset_enabled" ${n.reset_enabled ? 'checked' : ''} aria-label="Cierre de mes"><i></i></label>
          </div>
        </div>
        <div>
          <h4>Canales y logros</h4>
          <div class="check-row">
            <div><b>Notificaciones de Windows</b><small>Toasts nativos del sistema, aunque el navegador esté cerrado (los envía Goals en segundo plano)</small></div>
            <label class="switch"><input type="checkbox" name="system_toasts" ${n.system_toasts ? 'checked' : ''} aria-label="Notificaciones de Windows"><i></i></label>
          </div>
          <div class="check-row">
            <div><b>Logros y festejos</b><small>Avisos al completar todos los hábitos del día y al marcar hitos</small></div>
            <label class="switch"><input type="checkbox" name="achievements_enabled" ${n.achievements_enabled ? 'checked' : ''} aria-label="Logros"><i></i></label>
          </div>
          <div class="check-row">
            <div><b>Avisos en este navegador</b><small>${perm === 'granted' ? 'Activados en este dispositivo: vas a ver las notificaciones aunque estés en otra pestaña.' : perm === 'denied' ? 'El navegador los bloqueó; habilitalos desde el candado de la barra de direcciones.' : perm === 'unsupported' ? 'Este navegador no soporta notificaciones del sistema.' : 'Permití las notificaciones para verlas como aviso del sistema en este dispositivo.'}</small></div>
            ${perm === 'granted' ? `<span class="pill green">Activas</span>` : perm === 'unsupported' || perm === 'denied' ? '' : `<button type="button" class="btn sm ghost" data-action="notif-permission">Activar</button>`}
          </div>
          <div class="notif-actions">
            <button type="submit" class="btn">${icon('save')} Guardar notificaciones</button>
            <button type="button" class="btn ghost" data-action="notif-test">${icon('bell')} Probar notificación</button>
          </div>
          <p class="tiny muted" style="margin-top:12px">El servidor revisa los recordatorios cada 15 segundos y guarda todo en tu bandeja (la campanita de arriba).</p>
        </div>
      </div>
    </form>`;
}
