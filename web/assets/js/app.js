import { icon, esc, toast, openModal, closeModal, modalHead, todayISO, monthKeyNow, monthKeyOf, fmtLong, fmtNotifTime, money } from './util.js';
import { state, api, loadAll, applyAccent, points, level, todayFocus, healthToday, goalCategories } from './store.js';
import * as V from './views.js';

const app = document.getElementById('app');

// abstraction over notifications (overridable in tests): in-app toast or the browser Notification API
const I = {
  toast: (msg) => toast(msg),
  notify: (title, body) => {
    const notif = new Notification(title, { body, icon: '/assets/icons/icon-192.png', badge: '/assets/icons/icon-32.png' });
    notif.onclick = () => { window.focus(); if (notif.close) notif.close(); };
  },
};

// ---------------- layout (desktop vs mobile) ----------------
function viewPref() { return localStorage.getItem('goals.view') || 'auto'; }
function applyLayout() {
  const pref = viewPref();
  const mobile = pref === 'mobile' || (pref === 'auto' && window.innerWidth <= 900);
  document.documentElement.setAttribute('data-layout', mobile ? 'mobile' : 'desktop');
}
applyLayout();
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(applyLayout, 120); });

// ---------------- notifications (bell, browser notifications, polling) ----------------
let seen = new Set();
try { seen = new Set(JSON.parse(localStorage.getItem('goals.seen') || '[]')); } catch (e) { seen = new Set(); }
function saveSeen() { try { localStorage.setItem('goals.seen', JSON.stringify([...seen].slice(-300))); } catch (e) {} }
function unreadCount() { return (state.data?.notifications || []).filter((n) => !n.read).length; }
function bellHtml() {
  const n = unreadCount();
  return `${icon('bell')}${n > 0 ? `<span class="badge">${n > 9 ? '9+' : n}</span>` : ''}`;
}
function updateBell() {
  document.querySelectorAll('[data-action="open-notifications"]').forEach((b) => { b.innerHTML = bellHtml(); });
}
function deliverNew(list) {
  let changed = false;
  for (const n of list || []) {
    if (n.read || seen.has(n.id)) continue;
    seen.add(n.id); changed = true;
    if ('Notification' in window && Notification.permission === 'granted') {
      try { I.notify(n.title, n.body); }
      catch (e) { I.toast(`${n.title} · ${n.body}`.slice(0, 90)); }
    } else if (document.hasFocus()) {
      I.toast(`${n.title} · ${n.body}`.slice(0, 90));
    }
  }
  if (changed) saveSeen();
}
async function pollState() {
  if (!state.data) return;
  try {
    const data = await api('/api/state');
    const notifChanged = JSON.stringify(data.notifications) !== JSON.stringify(state.data.notifications);
    state.data = data;
    if (notifChanged) deliverNew(data.notifications);
    updateBell();
  } catch (e) { /* server might be restarting; try next tick */ }
}

const NAV = [
  ['hoy', 'Hoy', 'house'], ['calendario', 'Calendario', 'calendar-days'], ['metas', 'Metas', 'flag'],
  ['habitos', 'Hábitos', 'circle-check'], ['reset', 'Reset', 'moon'], ['vision', 'Vision board', 'image'],
  ['money', 'Money', 'circle-dollar-sign'], ['health', 'Health', 'heart-pulse'], ['config', 'Configuración', 'settings'],
];
const TITLES = { hoy: 'Hoy', calendario: 'Calendario', metas: 'Metas', habitos: 'Hábitos', reset: 'Reset', vision: 'Vision board', money: 'Money', health: 'Health', config: 'Configuración' };
const VIEWS = { hoy: V.todayView, calendario: V.calendarView, metas: V.goalsView, habitos: V.habitsView, reset: V.resetView, vision: V.visionView, money: V.moneyView, health: V.healthView, config: V.configView };

function currentRoute() {
  const h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
  return VIEWS[h] ? h : 'hoy';
}

function shell(content, route) {
  const st = state.data.settings;
  const initial = (st.name || 'K').trim().charAt(0).toUpperCase() || 'K';
  const nav = NAV.map(([key, label, ico]) => `<a href="#/${key}" class="${route === key ? 'active' : ''}">${icon(ico)}<span>${label}</span></a>`).join('');
  const tabs = [['hoy', 'Hoy', 'house'], ['calendario', 'Agenda', 'calendar-days'], ['metas', 'Metas', 'flag'], ['habitos', 'Hábitos', 'circle-check']]
    .map(([key, label, ico]) => `<a href="#/${key}" class="${route === key ? 'active' : ''}">${icon(ico)}<span>${label}</span></a>`).join('');
  const moreActive = ['reset', 'vision', 'money', 'health', 'config'].includes(route) ? 'active' : '';
  return `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><a href="#/hoy" style="display:flex;align-items:center;gap:12px"><img src="/assets/icons/logo.svg" alt="Goals"><b>Goals</b></a><button type="button" class="icon-btn bell" data-action="open-notifications" aria-label="Notificaciones" title="Notificaciones">${bellHtml()}</button></div>
      <nav class="nav" aria-label="Navegación principal">${nav}</nav>
      <div class="sidebar-foot">
        <div class="user">
          <div class="avatar">${esc(initial)}</div>
          <div><div class="user-name">${esc(st.name || 'Kanna')}</div><div class="user-sub">Nivel ${level()} · ${points()} puntos</div></div>
        </div>
        <div class="saved" id="saved-indicator"><i></i>Guardado</div>
      </div>
    </aside>
    <div class="main">
      <div class="mobile-top">
        <a class="brand" href="#/hoy"><img src="/assets/icons/logo.svg" alt="Goals"><b>Goals</b></a>
        <div class="row" style="gap:8px;flex-wrap:nowrap">
          <button type="button" class="icon-btn bell" data-action="open-notifications" aria-label="Notificaciones" title="Notificaciones">${bellHtml()}</button>
          <div class="avatar" title="${esc(st.name)}">${esc(initial)}</div>
        </div>
      </div>
      <div id="view" class="view-enter">${content}</div>
    </div>
  </div>
  <nav class="tabbar" aria-label="Navegación">
    ${tabs}
    <button type="button" class="${moreActive}" data-action="open-more">${icon('ellipsis')}<span>Más</span></button>
  </nav>`;
}

function render() {
  if (!state.data) return;
  const route = currentRoute();
  const view = VIEWS[route] || VIEWS.hoy;
  app.innerHTML = shell(view(state), route);
  document.title = `${TITLES[route]} · Goals`;
}

function navigate() {
  closeModal();
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(() => render());
  } else render();
}

function setSaving(on) {
  state.saving = on;
  const el = document.getElementById('saved-indicator');
  if (el) { el.classList.toggle('saving', on); el.lastChild.textContent = on ? 'Guardando…' : 'Guardado'; }
}

async function doMutate(path, body, okMsg) {
  if (state.saving) return;
  try {
    setSaving(true);
    const data = await api(path, body);
    state.data = data;
    applyAccent();
    closeModal();
    setSaving(false);
    deliverNew(data.notifications);
    render();
    if (okMsg) toast(okMsg);
  } catch (e) {
    setSaving(false);
    if (e.code === 401) { state.pin = ''; localStorage.removeItem('goals.pin'); renderPin(); return; }
    toast(e.message || 'Algo salió mal', 'err');
  }
}

// ---------------- modals ----------------
function openPriorityModal() {
  const cur = todayFocus().priority;
  openModal(`${modalHead('Prioridad de hoy', 'La única cosa que más importa hoy')}
    <form data-form="priority-set" class="modal-body">
      <label class="field"><span>Tu prioridad</span><input class="input" name="text" value="${esc(cur?.text || '')}" maxlength="120" required autocomplete="off" placeholder="Ej. Terminar la presentación"></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Guardar</button></div>
    </form>`);
}

function openEventModal(date) {
  const dflt = date || state.ui.calSelected || todayISO();
  openModal(`${modalHead('Nuevo evento', 'Un momento para recordar')}
    <form data-form="event-add" class="modal-body form-grid">
      <label class="field"><span>Título</span><input class="input" name="title" maxlength="90" required autocomplete="off" placeholder="Ej. Cena con amigas"></label>
      <div class="form-grid two">
        <label class="field"><span>Fecha</span><input class="input" name="date" type="date" value="${esc(dflt)}" required></label>
        <label class="field"><span>Hora</span><input class="input" name="time" type="time" value="19:00"></label>
      </div>
      <label class="field"><span>Color</span><select class="select" name="color">
        <option value="summit">Violeta</option><option value="gold">Dorado</option><option value="emerald">Verde</option><option value="rose">Rosa</option>
      </select></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Agregar evento</button></div>
    </form>`);
}

function openGoalModal(goal) {
  const cats = ['Salud', 'Trabajo', 'Aprendizaje', 'Dinero', 'Relaciones', 'Personal'];
  const cur = goal?.category || 'Personal';
  const dues = ['Anual', 'Trimestral', 'Mensual', 'Sin fecha'];
  const curDue = goal?.due || 'Anual';
  const allCats = [...new Set([...cats, ...goalCategories().filter((c) => c !== 'Todas')])];
  openModal(`${modalHead(goal ? 'Editar meta' : 'Nueva meta', 'Dividila en hitos chicos y celebrá cada paso')}
    <form data-form="${goal ? 'goal-edit' : 'goal-add'}" class="modal-body form-grid" ${goal ? `data-id="${goal.id}"` : ''}>
      <label class="field"><span>Título</span><input class="input" name="title" value="${esc(goal?.title || '')}" maxlength="90" required autocomplete="off" placeholder="Ej. Correr una media maratón"></label>
      <div class="form-grid two">
        <label class="field"><span>Categoría</span><select class="select" name="category">${allCats.map((c) => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>Horizonte</span><select class="select" name="due">${dues.map((x) => `<option ${x === curDue ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Próximo paso / nota</span><input class="input" name="note" value="${esc(goal?.note || '')}" maxlength="140" placeholder="Ej. Entrenar 4 veces por semana"></label>
      ${goal ? `<input type="hidden" name="progress" value="${goal.progress || 0}">` : ''}
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">${goal ? 'Guardar cambios' : 'Crear meta'}</button></div>
    </form>`);
}

function openHabitModal() {
  openModal(`${modalHead('Nuevo hábito', 'Empezá con uno chico y fácil de cumplir')}
    <form data-form="habit-add" class="modal-body form-grid">
      <label class="field"><span>Nombre</span><input class="input" name="title" maxlength="70" required autocomplete="off" placeholder="Ej. Beber 2L de agua"></label>
      <div class="form-grid two">
        <label class="field"><span>Categoría</span><select class="select" name="category">
          <option>Salud</option><option>Mente</option><option>Movimiento</option><option>Aprendizaje</option><option>Descanso</option><option>Bienestar</option>
        </select></label>
        <label class="field"><span>Color</span><select class="select" name="color">
          <option value="info">Azul</option><option value="lilac">Lila</option><option value="emerald">Verde</option><option value="gold">Dorado</option><option value="rose">Rosa</option><option value="summit">Violeta</option>
        </select></label>
      </div>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Crear hábito</button></div>
    </form>`);
}

function openVisionModal() {
  const themes = [['summit', 'linear-gradient(140deg,#5b42d9,#9d75ff)'], ['gold', 'linear-gradient(140deg,#ffb854,#f4c7d7)'], ['emerald', 'linear-gradient(140deg,#34a853,#b7e4c7)'], ['lilac', 'linear-gradient(140deg,#9d75ff,#f4c7d7)'], ['rose', 'linear-gradient(140deg,#f4c7d7,#fbf6ec)'], ['deep', 'linear-gradient(140deg,#5b42d9,#34a853)']];
  openModal(`${modalHead('Nueva pieza', '¿Qué querés atraer este año?')}
    <form data-form="vision-add" class="modal-body form-grid">
      <label class="field"><span>Título</span><input class="input" name="title" maxlength="70" required autocomplete="off" placeholder="Ej. Viajar a la montaña"></label>
      <label class="field"><span>Etiqueta</span><input class="input" name="tag" maxlength="24" placeholder="Ej. Aventura"></label>
      <div class="field"><span>Estilo</span>
        <div class="theme-pick">
          ${themes.map(([key, bg], i) => `<label><input type="radio" name="theme" value="${i}" ${i === 0 ? 'checked' : ''}><i style="background:${bg}"></i></label>`).join('')}
        </div>
      </div>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Agregar al tablero</button></div>
    </form>`);
}

function openTxModal() {
  openModal(`${modalHead('Nuevo movimiento', 'Registrá un ingreso o un gasto')}
    <form data-form="tx-add" class="modal-body form-grid">
      <label class="field"><span>Descripción</span><input class="input" name="title" maxlength="70" required autocomplete="off" placeholder="Ej. Supermercado"></label>
      <div class="form-grid two">
        <label class="field"><span>Tipo</span><select class="select" name="flow"><option value="expense">Gasto</option><option value="income">Ingreso</option></select></label>
        <label class="field"><span>Monto</span><input class="input" name="amount" type="number" inputmode="numeric" min="1" step="1" required placeholder="Ej. 64300"></label>
      </div>
      <div class="form-grid two">
        <label class="field"><span>Categoría</span><select class="select" name="category">
          <option>Comida</option><option>Hogar</option><option>Transporte</option><option>Salidas</option><option>Salud</option><option>Aprendizaje</option><option>Otros</option><option>Ingreso</option>
        </select></label>
        <label class="field"><span>Fecha</span><input class="input" name="date" type="date" value="${todayISO()}" required></label>
      </div>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Agregar movimiento</button></div>
    </form>`);
}

function openSavingsModal() {
  const g = state.data.savings;
  openModal(`${modalHead('Meta de ahorro', '¿Para qué estás ahorrando?')}
    <form data-form="savings-set" class="modal-body form-grid">
      <label class="field"><span>Nombre</span><input class="input" name="name" value="${esc(g.name)}" maxlength="60" required autocomplete="off"></label>
      <label class="field"><span>Objetivo</span><input class="input" name="target" type="number" inputmode="numeric" min="1" step="1" value="${g.target}" required></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Guardar meta</button></div>
    </form>`);
}

function openPinSetupModal() {
  openModal(`${modalHead('Activar PIN', 'Elegí un PIN de 4 a 6 números')}
    <form data-form="pin-set" class="modal-body form-grid">
      <label class="field"><span>Nuevo PIN</span><input class="input" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off" placeholder="••••"></label>
      <p class="tiny muted">Se va a pedir al abrir Goals desde otro dispositivo o navegador.</p>
      <div class="form-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Activar PIN</button></div>
    </form>`);
}

function openMoreSheet() {
  const links = [['reset', 'Reset', 'moon'], ['vision', 'Vision board', 'image'], ['money', 'Money', 'circle-dollar-sign'], ['health', 'Health', 'heart-pulse'], ['config', 'Configuración', 'settings']];
  openModal(`${modalHead('Más secciones', '')}
    <div class="stack" style="gap:8px;margin-top:16px">
      ${links.map(([key, label, ico]) => `<a class="mood-opt" href="#/${key}" data-action="close-modal" style="text-decoration:none"><span class="dot" style="background:var(--accent)"></span><span style="font-weight:600">${label}</span>${icon(ico)}</a>`).join('')}
    </div>`);
}

function openNotifications() {
  const list = [...(state.data.notifications || [])].sort((a, b) => b.id - a.id);
  const unread = list.filter((n) => !n.read).length;
  const kindIcon = { daily: 'sunrise', event: 'calendar-days', reset: 'rotate-ccw', achievement: 'trophy', test: 'bell' };
  const items = list.length ? list.map((n) => `
    <button type="button" class="notif-item k-${esc(n.kind)} ${n.read ? '' : 'unread'}" data-action="notif-open" data-id="${n.id}" data-route="${esc(n.route || 'hoy')}">
      <span class="n-ico">${icon(kindIcon[n.kind] || 'bell')}</span>
      <span class="n-body">
        <span class="n-title">${n.read ? '' : '<i></i>'}${esc(n.title)}</span>
        <span class="n-text">${esc(n.body)}</span>
        <span class="n-time">${esc(fmtNotifTime(n.at))}${n.read ? '' : ' · sin leer'}</span>
      </span>
    </button>`).join('') : `<div class="notif-empty">No tenés notificaciones. Cuando llegue un recordatorio o un logro, aparece acá.</div>`;
  openModal(`${modalHead('Notificaciones', unread ? `${unread} sin leer` : 'Todo al día')}
    <div class="notif-list">${items}</div>
    <div class="notif-actions">
      ${unread ? `<button type="button" class="btn sm ghost" data-action="notif-read-all">${icon('check-check')} Marcar todas leídas</button>` : ''}
      ${list.length ? `<button type="button" class="btn sm ghost" data-action="notif-clear">${icon('trash-2')} Vaciar</button>` : ''}
      <button type="button" class="btn sm" data-action="notif-test">${icon('bell')} Probar notificación</button>
    </div>`);
}

// ---------------- actions ----------------
const actions = {
  'close-modal': () => closeModal(),
  'open-more': () => openMoreSheet(),
  'open-notifications': () => openNotifications(),
  'notif-open': async (el) => {
    const id = Number(el.dataset.id), route = el.dataset.route || 'hoy';
    try {
      state.data = await api('/api/notifications/read', { id });
    } catch (e) {}
    closeModal();
    if (currentRoute() === route) render(); else location.hash = '#/' + route;
  },
  'notif-read-all': async () => {
    try {
      state.data = await api('/api/notifications/read', { id: 0 });
      render(); openNotifications();
    } catch (e) { toast(e.message || 'No se pudo marcar', 'err'); }
  },
  'notif-clear': async () => {
    try {
      state.data = await api('/api/notifications/clear', {});
      render(); openNotifications(); toast('Notificaciones vaciadas');
    } catch (e) { toast(e.message || 'No se pudo vaciar', 'err'); }
  },
  'notif-test': async () => {
    try {
      state.data = await api('/api/notifications/test', {});
      const list = state.data.notifications || [];
      const last = list[list.length - 1];
      render(); openNotifications();
      if (last) {
        seen.add(last.id); saveSeen();
        if ('Notification' in window && Notification.permission === 'granted') {
          try { I.notify(last.title, last.body); } catch (e) { I.toast('Notificación de prueba enviada'); }
        } else I.toast('Notificación de prueba enviada');
      }
    } catch (e) { toast(e.message || 'No se pudo probar', 'err'); }
  },
  'notif-permission': async () => {
    if (!('Notification' in window)) { toast('Este navegador no soporta notificaciones', 'err'); return; }
    try {
      const p = await Notification.requestPermission();
      toast(p === 'granted' ? 'Avisos del navegador activados' : p === 'denied' ? 'El navegador bloqueó los avisos' : 'No se dio permiso');
      render();
    } catch (e) { toast('No se pudo pedir el permiso', 'err'); }
  },
  'view-pick': (el) => {
    const v = el.dataset.view || 'auto';
    try { localStorage.setItem('goals.view', v); } catch (e) {}
    state.ui.view = v;
    applyLayout();
    render();
    toast(v === 'auto' ? 'Vista automática' : v === 'desktop' ? 'Vista escritorio forzada' : 'Vista móvil forzada');
  },
  'update-check': async () => {
    try {
      state.ui.update = null;
      const info = await api('/api/update/check');
      state.ui.update = info;
      render();
      if (info.error) toast(info.error, 'err');
      else if (info.available) toast(`Hay una versión nueva: ${info.latest}`);
      else toast(`Estás en la última versión (${info.latest || info.current})`);
    } catch (e) { state.ui.update = { error: e.message || 'No se pudo buscar la actualización' }; render(); toast(state.ui.update.error, 'err'); }
  },
  'update-install': async () => {
    // el servidor se detiene, se aplica la actualización y se reinicia: esperar a que vuelva y recargar
    const waitAndReload = async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      let down = false;
      for (let i = 0; i < 40; i++) {
        await sleep(1500);
        try {
          const r = await fetch('/api/health', { cache: 'no-store' });
          if (r.ok && (down || i >= 2)) { location.reload(); return; }
        } catch (e) { down = true; }
      }
      location.reload();
    };
    try {
      toast('Instalando actualización… la app se va a reiniciar');
      const info = await api('/api/update/install', {});
      if (info && info.error) { toast(info.error, 'err'); state.ui.update = info; render(); return; }
      await waitAndReload();
    } catch (e) {
      // si se cortó la conexión es porque el servidor se está reiniciando: esperar y recargar igual
      await waitAndReload();
    }
  },
  'priority-edit': () => openPriorityModal(),
  'focus-toggle': (el) => doMutate('/api/focus/toggle', { id: Number(el.dataset.id) }),
  'focus-delete': (el) => doMutate('/api/focus/delete', { id: Number(el.dataset.id) }, 'Tarea eliminada'),
  'habit-toggle': (el) => doMutate('/api/habits/toggle', { habit_id: Number(el.dataset.id), date: el.dataset.date }),
  'habit-new': () => openHabitModal(),
  'habit-delete': (el) => doMutate('/api/habits/delete', { id: Number(el.dataset.id) }, 'Hábito eliminado'),
  'cal-prev': () => { state.ui.calMonth = monthShift(state.ui.calMonth || monthKeyNow(), -1); navigate(); },
  'cal-next': () => { state.ui.calMonth = monthShift(state.ui.calMonth || monthKeyNow(), 1); navigate(); },
  'cal-today': () => { state.ui.calMonth = monthKeyNow(); state.ui.calSelected = todayISO(); navigate(); },
  'cal-select': (el) => { state.ui.calSelected = el.dataset.date; render(); },
  'event-new': () => openEventModal(),
  'event-delete': (el) => doMutate('/api/events/delete', { id: Number(el.dataset.id) }, 'Evento eliminado'),
  'goal-new': () => openGoalModal(),
  'goal-edit': (el) => { const g = state.data.goals.find((x) => x.id === Number(el.dataset.id)); if (g) openGoalModal(g); },
  'goal-delete': (el) => doMutate('/api/goals/delete', { id: Number(el.dataset.id) }, 'Meta eliminada'),
  'goal-filter': (el) => { state.ui.goalFilter = el.dataset.filter; render(); },
  'milestone-toggle': (el) => doMutate('/api/goals/milestone/toggle', { goal_id: Number(el.dataset.goal), milestone_id: Number(el.dataset.id) }),
  'milestone-delete': (el) => doMutate('/api/goals/milestone/delete', { goal_id: Number(el.dataset.goal), milestone_id: Number(el.dataset.id) }, 'Hito eliminado'),
  'reset-prev': () => { state.ui.resetMonth = monthShift(state.ui.resetMonth || monthKeyNow(), -1); navigate(); },
  'reset-next': () => { state.ui.resetMonth = monthShift(state.ui.resetMonth || monthKeyNow(), 1); navigate(); },
  'pick-mood': (el) => {
    const target = document.getElementById(el.dataset.target);
    if (target) target.value = el.dataset.mood;
    if (el.dataset.target === 'health-mood') state.ui.healthMood = el.dataset.mood;
    el.parentElement.querySelectorAll(`[data-action="pick-mood"][data-target="${el.dataset.target}"]`).forEach((b) => b.classList.toggle('active', b === el));
  },
  'vision-new': () => openVisionModal(),
  'vision-delete': (el) => doMutate('/api/vision/delete', { id: Number(el.dataset.id) }, 'Pieza eliminada'),
  'tx-new': () => openTxModal(),
  'tx-delete': (el) => doMutate('/api/money/delete', { id: Number(el.dataset.id) }, 'Movimiento eliminado'),
  'savings-edit': () => openSavingsModal(),
  'water-set': (el) => {
    const n = Number(el.dataset.n);
    const h = healthToday();
    const water = h.water === n ? n - 1 : n;
    doMutate('/api/health/save', { date: todayISO(), water, sleep: h.sleep || 0, mood: h.mood || '', weight: h.weight || 0, note: h.note || '' });
  },
  'accent-pick': (el) => {
    const input = document.getElementById('accent-input');
    if (input) input.value = el.dataset.accent;
    el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === el));
    document.documentElement.setAttribute('data-accent', el.dataset.accent);
  },
  'copy-url': async () => {
    const url = (state.system && state.system.public_url) || location.origin;
    try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch (e) { toast(url); }
  },
  'export': async () => {
    try {
      const headers = {}; if (state.pin) headers['x-goals-pin'] = state.pin;
      const res = await fetch('/api/export', { headers });
      if (!res.ok) throw new Error('No se pudo exportar');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `goals-backup-${todayISO()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Respaldo exportado');
    } catch (e) { toast(e.message || 'No se pudo exportar', 'err'); }
  },
  'import': () => { const f = document.getElementById('import-file'); if (f) f.click(); },
};

// ---------------- forms ----------------
const forms = {
  'quick-add': (fd) => doMutate('/api/focus/add', { date: todayISO(), text: fd.text.trim(), priority: false }),
  'priority-set': (fd) => doMutate('/api/focus/set', { date: todayISO(), text: fd.text.trim() }, 'Prioridad guardada'),
  'event-add': (fd) => {
    const date = fd.date;
    state.ui.calMonth = monthKeyOf(date); state.ui.calSelected = date;
    return doMutate('/api/events/add', { date, time: fd.time || '', title: fd.title.trim(), color: fd.color }, 'Evento agregado');
  },
  'goal-add': (fd) => doMutate('/api/goals/add', { title: fd.title.trim(), category: fd.category, due: fd.due, note: (fd.note || '').trim() }, 'Meta creada'),
  'goal-edit': (fd, form) => doMutate('/api/goals/update', { id: Number(form.dataset.id), title: fd.title.trim(), category: fd.category, due: fd.due, note: (fd.note || '').trim(), progress: Number(fd.progress || 0) }, 'Meta actualizada'),
  'milestone-add': (fd, form) => doMutate('/api/goals/milestone/add', { goal_id: Number(form.dataset.goal), title: fd.title.trim() }, 'Hito agregado'),
  'habit-add': (fd) => doMutate('/api/habits/add', { title: fd.title.trim(), category: fd.category, color: fd.color }, 'Hábito creado'),
  'vision-add': (fd) => doMutate('/api/vision/add', { title: fd.title.trim(), tag: (fd.tag || '').trim() || 'Sueño', theme: Number(fd.theme || 0) }, 'Pieza agregada'),
  'tx-add': (fd) => doMutate('/api/money/add', { date: fd.date, title: fd.title.trim(), category: fd.category, flow: fd.flow, amount: Math.round(Number(fd.amount)) }, 'Movimiento agregado'),
  'savings-set': (fd) => doMutate('/api/money/goal', { name: fd.name.trim(), target: Math.round(Number(fd.target)) }, 'Meta de ahorro guardada'),
  'reset-save': (fd) => doMutate('/api/reset/save', { month: fd.month, worked: fd.worked || '', letting_go: fd.letting_go || '', intention: fd.intention || '', mood: fd.mood || '', diary: fd.diary || '' }, 'Reset guardado'),
  'health-save': (fd) => {
    const h = healthToday();
    const toNum = (v) => { const x = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
    return doMutate('/api/health/save', { date: todayISO(), water: h.water || 0, sleep: toNum(fd.sleep), mood: fd.mood || '', weight: toNum(fd.weight), note: fd.note || '' }, 'Registro guardado');
  },
  'settings-save': (fd) => {
    const st = state.data.settings;
    return doMutate('/api/settings', {
      name: fd.name.trim() || 'Kanna', word: (fd.word || '').trim(), year: Math.round(Number(fd.year) || st.year),
      accent: fd.accent || st.accent, autostart: fd.autostart === '1', pin_enabled: fd.pin_enabled === '1', pin: fd.pin || '', language: fd.language || 'es-LA',
    }, 'Perfil guardado');
  },
  'pin-set': (fd) => {
    const st = state.data.settings;
    state.pin = fd.pin;
    localStorage.setItem('goals.pin', fd.pin);
    return doMutate('/api/settings', { name: st.name, word: st.word, year: st.year, accent: st.accent, autostart: st.autostart, pin_enabled: true, pin: fd.pin, language: st.language }, 'PIN activado');
  },
  'notify-save': (fd) => {
    const on = (v) => v === 'on' || v === 'true' || v === '1';
    return doMutate('/api/notify/settings', {
      daily_enabled: on(fd.daily_enabled),
      daily_time: fd.daily_time || '09:00',
      events_enabled: on(fd.events_enabled),
      events_lead: Number(fd.events_lead || 30),
      reset_enabled: on(fd.reset_enabled),
      achievements_enabled: on(fd.achievements_enabled),
      system_toasts: on(fd.system_toasts),
    }, 'Notificaciones guardadas');
  },
};

function monthShift(mk, delta) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ---------------- event delegation ----------------
document.addEventListener('click', (e) => {
  const overlay = e.target.closest('[data-overlay]');
  if (overlay && e.target === overlay) { closeModal(); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  if (el.tagName !== 'A') e.preventDefault();
  fn(el, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const fn = forms[form.dataset.form];
  if (!fn) return;
  const fd = Object.fromEntries(new FormData(form).entries());
  fn(fd, form);
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.matches('[data-change="autostart"]')) {
    await doMutate('/api/system/autostart', { enabled: el.checked }, el.checked ? 'Inicio automático activado' : 'Inicio automático desactivado');
  } else if (el.matches('[data-change="pin-toggle"]')) {
    if (el.checked) { el.checked = false; openPinSetupModal(); }
    else {
      const st = state.data.settings;
      await doMutate('/api/settings', { name: st.name, word: st.word, year: st.year, accent: st.accent, autostart: st.autostart, pin_enabled: false, pin: st.pin, language: st.language }, 'PIN desactivado');
      state.pin = ''; localStorage.removeItem('goals.pin');
    }
  } else if (el.id === 'import-file' && el.files && el.files[0]) {
    const file = el.files[0];
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || !data.settings || !Array.isArray(data.habits)) throw new Error('El archivo no parece un respaldo de Goals');
      await doMutate('/api/import', data, 'Respaldo importado');
    } catch (err) { toast(err.message || 'No se pudo importar', 'err'); }
    el.value = '';
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

window.addEventListener('hashchange', () => navigate());

// ---------------- PIN screen ----------------
function renderPin(message = '') {
  app.innerHTML = `<div class="pin-screen"><div class="card strong pin-card">
    <img src="/assets/icons/logo.svg" alt="Goals">
    <h1>Goals está protegido</h1>
    <p>Ingresá tu PIN para continuar</p>
    <form id="pin-form">
      <input class="input pin-input" id="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="••••" aria-label="PIN">
      <div class="pin-error" id="pin-error">${esc(message)}</div>
      <button class="btn" type="submit" style="width:100%">Entrar</button>
    </form>
  </div></div>`;
  const form = document.getElementById('pin-form');
  const input = document.getElementById('pin-input');
  setTimeout(() => input.focus(), 50);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.pin = input.value.trim();
    try {
      await loadAll();
      localStorage.setItem('goals.pin', state.pin);
      afterLoad();
    } catch (err) {
      state.pin = '';
      document.getElementById('pin-error').textContent = err.code === 401 ? 'PIN incorrecto. Probá de nuevo.' : 'No se pudo conectar con el servidor.';
      input.value = ''; input.focus();
    }
  });
}

// ---------------- boot ----------------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => reg.update().catch(() => {})).catch(() => {});
  });
}

function afterLoad() {
  state.ui.view = viewPref();
  applyLayout();
  // lo que ya estaba en la bandeja no se dispara como aviso nuevo al abrir
  for (const n of state.data.notifications || []) seen.add(n.id);
  saveSeen();
  render();
}

async function boot() {
  app.innerHTML = `<div class="boot"><div class="spinner"></div></div>`;
  try {
    await loadAll();
    afterLoad();
    setInterval(pollState, 20000);
  } catch (e) {
    if (e.code === 401) renderPin();
    else {
      app.innerHTML = `<div class="pin-screen"><div class="card strong pin-card"><img src="/assets/icons/logo.svg" alt="Goals"><h1>No se pudo conectar</h1><p>Verificá que el servidor de Goals esté corriendo e intentá de nuevo.</p><button class="btn" style="margin-top:18px" onclick="location.reload()">Reintentar</button></div></div>`;
    }
  }
}

boot();
