import { calendar } from '../core/clock.js';
import { components, day, falcon, scenario, vehicles } from '../data/scenario.js';
import { phaseAt, sequenceSeconds } from '../data/flight.js';
import { facilities } from '../data/facilities.js';
import { activeMission } from '../systems/operations.js';
import { complexes, region } from '../worlds/earth-layout.js';
import { renderPanel, renderTelemetry, titles, usd } from './panels.js';

const paths = {
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12 0h4v-4"/><circle cx="12" cy="12" r="2"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  cinematic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
};

function icon(name) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const get = id => document.getElementById(id);
const write = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

export function createDashboard(actions, settings) {
  const panel = get('panel'), notice = get('notice'), hud = get('flight-hud'), map = get('map-markers'), sites = get('site-view');
  const game = document.querySelector('.game');
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const speeds = [...document.querySelectorAll('[data-speed]')];
  const followButton = document.querySelector('.view-tools [data-action="follow"]');
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
  let tab = 'overview', location = 'region', cinematic = false, panelHidden = false, highlighted = '', state;
  let markup, live = new Map(), toastTimer, following = false, canRenderWorld = true, busy = false;
  let component = Object.keys(components)[0], quantity = '1';
  const selection = new Map();
  const mapButtons = Object.fromEntries(Object.entries(complexes).map(([id, complex], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = 'map-focus';
    button.dataset.value = id;
    button.textContent = `${i + 1}  ${complex.name}`;
    map.append(button);
    return [id, button];
  }));
  sites.add(new Option('Region overview', 'region'));
  for (const [id, complex] of Object.entries(complexes)) sites.add(new Option(complex.name, id));
  sites.addEventListener('change', () => moveCamera(sites.value));

  function updateViewLabel() {
    const site = location === 'region' ? region : complexes[location];
    write(get('site-title'), following ? (vehicles[activeMission(state)?.type] ?? falcon).name : site.name);
    write(get('site-description'), following ? 'Mission tracking · Orbit and zoom' : site.description);
    write(get('view-mode'), following ? 'MISSION TRACKING' : 'SITE VIEW');
  }

  function moveCamera(id) {
    location = facilities[id]?.complex ?? id;
    if (location !== 'region') map.hidden = true;
    sites.value = location;
    actions.focus(id);
    updateViewLabel();
    if (state) render(state);
  }

  function toggleCinematic() {
    cinematic = !cinematic;
    game.classList.toggle('cinematic', cinematic);
    if (cinematic) document.activeElement?.blur();
    else document.querySelector('[data-action="cinematic"]').focus({ preventScroll: true });
  }

  function selectTab(next, facility = '') {
    if (tab !== next) panel.scrollTop = 0;
    tab = next;
    highlighted = facility;
    for (const button of tabs) {
      if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    panel.setAttribute('aria-label', titles[tab]);
    if (state) render(state);
  }

  function quoteComponent() {
    const form = get('order-component');
    if (!form) return;
    const valid = Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= scenario.maxComponentQuantity;
    const cost = Number(quantity) * components[component].cost;
    form.disabled = !valid || cost > state.cash;
    write(form, valid ? `Order components · ${usd(cost)}` : 'Order components');
    write(get('component-quote'), !valid ? `Enter 1–${scenario.maxComponentQuantity} components.` :
      cost > state.cash ? 'Insufficient capital.' : `${components[component].days} days per component in a production bay.`);
  }

  function showPanel() {
    if (panelHidden || (tab === 'settings' && panel.dataset.activeTab === tab)) return;
    panel.dataset.activeTab = tab;
    const next = renderPanel(tab, state, { highlighted, following, canRenderWorld, settings, selection });
    if (next === markup) return;
    markup = next;
    const focused = document.activeElement;
    const focusId = panel.contains(focused) ? focused.id : '';
    const focusAction = panel.contains(focused) ? focused.dataset.action : '';
    const focusValue = focusAction ? focused.dataset.value : '';
    const details = new Map([...panel.querySelectorAll('details[id]')].map(item => [item.id, item.open]));
    panel.innerHTML = markup;
    live = new Map([...panel.querySelectorAll('[data-live]')].map(element => [element.dataset.live, element]));
    if (get('component-type')) {
      get('component-type').value = component;
      get('component-quantity').value = quantity;
    }
    for (const [id, open] of details) if (get(id)) get(id).open = open;
    if (focusId) get(focusId)?.focus({ preventScroll: true });
    else if (focusAction) [...panel.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === focusAction && element.dataset.value === focusValue)?.focus({ preventScroll: true });
  }

  function progress(key, value, text) {
    const indicator = live.get(key);
    if (indicator && indicator.value !== value) indicator.value = value;
    write(live.get(key + '-text'), text);
  }

  function render(next) {
    state = next;
    showPanel();
    if (tab === 'production' && !panelHidden) quoteComponent();
    const clock = calendar(state.minutes);
    write(get('date'), clock.date);
    write(get('time'), clock.time);
    write(get('capital'), usd(state.cash));
    const mission = activeMission(state);
    for (const speed of speeds) {
      speed.setAttribute('aria-pressed', Number(speed.dataset.speed) === state.speed);
      speed.disabled = following && Number(speed.dataset.speed) > 1;
    }
    followButton.disabled = !canRenderWorld || (!following && !mission);
    const status = location === 'coast' ? (mission ? 'Launch in progress' : 'Pad available')
      : location === 'works' ? (state.orders.length ? 'Production scheduled' : 'Production available')
        : location === 'range' ? 'Range operational' : '3 complexes operational';
    get('view-status').classList.toggle('busy', Boolean(mission && location === 'coast'));
    write(get('pad-status'), status);

    if (tab === 'production' && !panelHidden) for (const order of state.orders) {
      let fraction;
      if (order.endsAt !== undefined) {
        const length = vehicles[order.type].assembly.days * day;
        fraction = Math.max(0, 1 - (order.endsAt - state.minutes) / length);
      } else {
        const rocket = order.kind === 'rocket';
        const total = order.lines.reduce((sum, line) => sum + line.total, 0);
        const done = order.lines.reduce((sum, line) => sum + (rocket ? line.delivered : line.done), 0);
        const working = order.lines.reduce((sum, line) => sum + line.ends.reduce((progress, end) =>
          progress + Math.max(0, 1 - (end - state.minutes) / (components[line.type].days * day)), 0), 0);
        const moving = state.transports.filter(move => move.orderId === order.id).reduce((sum, move) =>
          sum + move.items.reduce((quantity, item) => quantity + item.count, 0), 0);
        fraction = total ? Math.min(1, (done + working + moving) / total) : 0;
      }
      progress(`order-${order.id}`, fraction, `${Math.floor(fraction * 100)}%`);
    }
    if (tab === 'inventory' && !panelHidden) for (const move of state.transports) {
      progress(`cargo-${move.id}`, move.elapsed / move.duration, `${Math.ceil(move.duration - move.elapsed)}s`);
    }
    hud.hidden = !following || !mission;
    if (mission) {
      if (!hud.hidden) hud.innerHTML = renderTelemetry(mission);
      progress('mission', mission.elapsed / sequenceSeconds, `${Math.ceil(sequenceSeconds - mission.elapsed)}s`);
      write(live.get('mission-phase'), phaseAt(mission.elapsed).label);
    }
  }

  function flash(message, error = false) {
    clearTimeout(toastTimer);
    notice.textContent = message;
    notice.hidden = false;
    notice.classList.toggle('error', error);
    toastTimer = setTimeout(() => { notice.hidden = true; }, 4800);
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest('button, a[data-action]');
    if (!button || button.closest('dialog')) return;
    if (button.dataset.tab) selectTab(button.dataset.tab);
    if (button.dataset.speed !== undefined) actions.speed(Number(button.dataset.speed));
    const { action, value } = button.dataset;
    if (!action || busy) return;
    event.preventDefault();
    if (action === 'home') { selectTab('overview'); moveCamera('region'); return; }
    if (action === 'open') { selectTab(value); return; }
    if (action === 'overview') { moveCamera('region'); return; }
    if (action === 'map-focus') { moveCamera(value); return; }
    if (action === 'panel') {
      panelHidden = !panelHidden;
      game.classList.toggle('panel-hidden', panelHidden);
      button.setAttribute('aria-pressed', !panelHidden);
      render(state);
      return;
    }
    if (action === 'cinematic') { toggleCinematic(); return; }
    if (action === 'follow') { actions.follow(!following); return; }
    if (action === 'focus-site') { selectTab('facilities', value); moveCamera(value); return; }
    if (action === 'confirm-reset') {
      const dialog = get('reset-dialog');
      dialog.returnValue = '';
      dialog.showModal();
      return;
    }
    if (action === 'import') { get('import-file').click(); return; }
    busy = true;
    try {
      if (action === 'component') await actions.component(component, Number(quantity));
      else if (action === 'launch') await actions.launch(value, selection.get(Number(value)));
      else await actions[action]?.(value);
    } catch (error) {
      flash(error.message, true);
    } finally {
      busy = false;
    }
  });

  get('reset-dialog').addEventListener('close', async event => {
    if (event.target.returnValue !== 'reset') return;
    try { await actions.reset(); } catch (error) { flash(error.message, true); }
  });
  get('import-file').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try { await actions.import(file); } catch (error) { flash(error.message, true); }
  });
  panel.addEventListener('input', event => {
    const { id, value, checked, dataset } = event.target;
    if (dataset.contractVehicle) selection.set(Number(dataset.contractVehicle), Number(value));
    if (id === 'component-type') { component = value; quoteComponent(); }
    if (id === 'component-quantity') { quantity = value; quoteComponent(); }
    if (id === 'quality') actions.preference(id, value);
    if (id === 'volume') actions.preference(id, Number(value));
    if (id === 'muted' || id === 'autoTrack') actions.preference(id, checked);
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || get('reset-dialog').open) return;
    const editing = event.target.closest?.('input, select, textarea');
    if ((cinematic && event.code === 'Escape') || (['KeyC', 'KeyH'].includes(event.code) && canRenderWorld &&
      !event.ctrlKey && !event.metaKey && !event.altKey && !editing)) {
      event.preventDefault();
      toggleCinematic();
      return;
    }
    if (following && event.code === 'Escape') { actions.follow(false); return; }
    const shortcuts = { Home: 'region', Digit1: 'works', Digit2: 'coast', Digit3: 'range' };
    if (canRenderWorld && shortcuts[event.code] && !editing) {
      event.preventDefault();
      moveCamera(shortcuts[event.code]);
      return;
    }
    if (event.code === 'Space' && !event.target.closest?.('button, a, input, select, textarea')) {
      event.preventDefault();
      actions.speed(state.speed ? 0 : 1);
    }
  });

  selectTab('overview');
  return {
    render, flash, selectTab, moveCamera,
    resetSelection() { selection.clear(); },
    setMap(points) {
      map.hidden = !points;
      if (!points) return;
      for (const [id, point] of Object.entries(points)) {
        const button = mapButtons[id];
        button.hidden = !point.visible || point.x < 3 || point.x > 97 || point.y < 8 || point.y > 88;
        button.style.left = `${point.x}%`;
        button.style.top = `${point.y}%`;
      }
    },
    setFollow(value) {
      following = value;
      followButton.setAttribute('aria-pressed', value);
      updateViewLabel();
    },
    setNoWorld() {
      canRenderWorld = false;
      get('webgl-message').hidden = false;
      document.querySelector('[data-action="overview"]').disabled = true;
      followButton.disabled = sites.disabled = true;
      document.querySelector('[data-action="cinematic"]').disabled = true;
      if (state) render(state);
    },
    storage(text, error = false) {
      write(get('storage-status'), text);
      get('storage-status').parentElement.classList.toggle('error', error);
    },
  };
}
