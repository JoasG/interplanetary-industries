import { calendar } from '../core/clock.js';
import { facilities } from '../data/facilities.js';
import { cues, sequenceSeconds } from '../data/flight.js';
import { generations, groundTests } from '../data/research.js';
import { day, scenario } from '../data/scenario.js';
import { components, falcon, vehicles } from '../data/vehicles.js';
import { activeMission, padAvailability } from '../systems/missions.js';
import { factoryAllocations } from '../systems/production.js';
import { componentQuote, orderForecast, orderProgress } from '../systems/orders.js';
import { forecastText } from './production-panel.js';
import { updateResearchPanel } from './research-panel.js';
import { usd } from './panel-elements.js';
import { missionHistory, missionsPerPage, renderPanel, renderTelemetry, titles, visibleMissionPhase } from './panels.js';
import { complexes, region } from '../worlds/earth-layout.js';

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
  let facilityComplex = '', productionView = 'active', missionView = 'active', missionPage = 0, testVehicle;
  let researchView = 'technology', generation = 'falcon-9-v1-1', technology = generations[generation].technologies[0], researchWide = true;
  let markup, live = new Map(), toastTimer, following = false, canRenderWorld = true, busy = false;
  let component = Object.keys(components).find(id => !components[id].development), quantity = '1';
  const selection = new Map();
  const groundSelection = new Map();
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
    const test = following && state.groundTests.find(item => item.id === following);
    write(get('site-title'), test ? facilities[test.stand].name : following ? (vehicles[state.missions.find(mission => mission.id === following)?.type] ?? falcon).name : site.name);
    write(get('site-description'), test ? groundTests[test.type].name + ' · Orbit and zoom' : following ? 'Mission tracking · Orbit and zoom' : site.description);
    write(get('view-mode'), test ? 'TEST TRACKING' : following ? 'MISSION TRACKING' : 'SITE VIEW');
  }

  function moveCamera(id) {
    location = facilities[id]?.complex ?? id;
    if (location !== 'region') map.hidden = true;
    sites.value = location;
    actions.focus(facilities[id]?.location ?? id);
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
    if (tab !== next || facility !== highlighted) panel.scrollTop = 0;
    if (next === 'facilities' && !facility) facilityComplex = '';
    if (next === 'production' && tab !== next) productionView = 'active';
    tab = next;
    highlighted = facility;
    game.classList.toggle('research-wide', next === 'research' && researchWide);
    if (next === 'research' && facility) researchView = facility === 'testing' ? 'testing' : 'projects';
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
    const { cost, days, reason } = componentQuote(state, component, Number(quantity));
    form.disabled = Boolean(reason);
    write(form, cost === undefined ? 'Order component' : 'Order component · ' + usd(cost));
    const invalidQuantity = 'Enter 1–' + scenario.maxComponentQuantity + ' components.';
    write(get('component-quote'), reason || (cost === undefined ? invalidQuantity : Number(days.toFixed(2)) + ' base bay-days per component.'));
  }

  function showPanel(replace) {
    if (panelHidden || (tab === 'settings' && panel.dataset.activeTab === tab)) return;
    const sameTab = panel.dataset.activeTab === tab;
    // Native menus close when their select is detached. Live values are updated
    // independently, and structural changes wait until the user leaves the control.
    const focused = document.activeElement;
    if (!replace && sameTab && panel.contains(focused) && ['SELECT', 'INPUT'].includes(focused.tagName)) return;
    const next = renderPanel(tab, state, { highlighted, facilityComplex, productionView, researchView, generation, technology,
      researchWide, following, canRenderWorld, settings, selection, missionView, missionPage, testVehicle, groundSelection });
    panel.dataset.activeTab = tab;
    if (next === markup) return;
    markup = next;
    const focusId = panel.contains(focused) ? focused.id : '';
    const focusAction = panel.contains(focused) ? focused.dataset.action : '';
    const focusValue = focusAction ? focused.dataset.value : '';
    const details = new Map([...panel.querySelectorAll('details[id]')].map(item => [item.id, item.open]));
    const scrollTop = panel.scrollTop;
    const budgetInputs = new Map([...panel.querySelectorAll('input[id*="rd-budget"], input[id^="development-budget-"]')].map(input => [input.id, input.value]));
    panel.innerHTML = markup;
    for (const [id, value] of budgetInputs) if (get(id)) get(id).value = value;
    live = new Map([...panel.querySelectorAll('[data-live]')].map(element => [element.dataset.live, element]));
    if (get('component-type')) {
      const select = get('component-type');
      if (![...select.options].some(option => option.value === component)) component = select.options[0]?.value;
      select.value = component;
      get('component-quantity').value = quantity;
    }
    for (const [id, open] of details) if (get(id)) get(id).open = open;
    panel.scrollTop = scrollTop;
    if (focusId) get(focusId)?.focus({ preventScroll: true });
    else if (focusAction) [...panel.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === focusAction && element.dataset.value === focusValue)?.focus({ preventScroll: true });
  }

  function progress(key, value, text) {
    const indicator = live.get(key);
    if (indicator && indicator.value !== value) indicator.value = value;
    write(live.get(key + '-text'), text);
  }

  function render(next, replace = false) {
    state = next;
    showPanel(replace);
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
    const pads = location === 'coast' ? padAvailability(state) : [];
    const padStatus = pads.some(pad => pad.mission) ? 'Mission in progress' :
      pads.some(pad => pad.readyAt <= state.minutes) ? 'Pad available' : 'Pad turnaround';
    const status = location === 'coast' ? padStatus
      : location === 'works' ? (state.orders.length ? 'Production scheduled' : 'Production available')
        : location === 'range' ? 'Range operational' : '3 complexes operational';
    get('view-status').classList.toggle('busy', Boolean(mission && location === 'coast'));
    write(get('pad-status'), status);

    if (tab === 'production' && !panelHidden && productionView === 'active') {
      const allocations = factoryAllocations(state);
      for (const order of state.orders) {
        const fraction = orderProgress(state, order);
        progress(`order-${order.id}`, fraction, `${Math.floor(fraction * 100)}%`);
        write(live.get(`estimate-${order.id}`), forecastText(orderForecast(state, order, allocations)));
      }
    }
    if (tab === 'research' && !panelHidden) updateResearchPanel(state, { researchView, technology }, progress,
      (key, value) => write(live.get(key), value));
    if (tab === 'inventory' && !panelHidden) for (const move of state.transports) {
      progress(`cargo-${move.id}`, move.elapsed / move.duration, `${Math.ceil(move.duration - move.elapsed)}s`);
    }
    const followed = state.missions.find(item => item.id === following && item.status === 'active');
    const watched = following && state.groundTests.find(test => test.id === following && test.phase === 'running');
    hud.hidden = !followed && !watched;
    if (followed) hud.innerHTML = renderTelemetry(followed);
    if (watched) hud.textContent = groundTests[watched.type].name + ' · Test in progress';
    for (const preparing of state.missions.filter(item => item.status === 'preparing')) {
      write(live.get(`prepare-${preparing.id}`), `${Math.ceil((preparing.prepareUntil - state.minutes) / day)} game days remaining`);
    }
    for (const active of state.missions.filter(item => item.status === 'active')) {
      const key = `mission-${active.id}`;
      const total = active.testFlight ? cues.deployment : sequenceSeconds;
      progress(key, active.elapsed / total, `${Math.ceil(total - active.elapsed)}s`);
      const phase = visibleMissionPhase(active);
      write(live.get(key + '-phase'), phase.id === 'countdown' ?
        `T−${Math.ceil(phase.end - active.elapsed)} · ${phase.label}` : phase.label);
    }
  }

  function jumpTo(next, id = '') {
    if (next === 'missions' && id) {
      const index = missionHistory(state).findIndex(mission => mission.id === Number(id));
      missionView = index < 0 ? 'active' : 'history';
      missionPage = index < 0 ? 0 : Math.floor(index / missionsPerPage);
    }
    selectTab(next, id);
    if (next === 'production') {
      productionView = id === 'new' ? 'new' : 'active';
      render(state);
    }
    const item = get(`${next}-item-${id}`);
    if (item) {
      const group = item.closest('details');
      if (group) group.open = true;
      const details = item.querySelector('details');
      if (details && next === 'missions') details.open = true;
      item.scrollIntoView({ block: 'nearest' });
      item.focus({ preventScroll: true });
    }
  }

  function flash(message, error = false, target) {
    clearTimeout(toastTimer);
    notice.textContent = message;
    if (target) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'secondary';
      link.textContent = 'Open';
      link.dataset.action = 'jump';
      link.dataset.value = target;
      notice.append(' ', link);
    }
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
    if (action === 'home') { selectTab('overview'); return; }
    if (action === 'open') { selectTab(value); return; }
    if (action === 'jump') { jumpTo(...value.split(':')); return; }
    if (action === 'facility-complex') {
      highlighted = '';
      facilityComplex = value;
      panel.scrollTop = 0;
      render(state);
      return;
    }
    if (action === 'rd-width') {
      researchWide = !researchWide;
      game.classList.toggle('research-wide', researchWide);
      render(state, true);
      return;
    }
    if (action === 'rd-tab' || action === 'rd-tech') {
      if (action === 'rd-tab') { researchView = value; panel.scrollTop = 0; }
      else technology = value;
      render(state, true);
      return;
    }
    if (action === 'mission-view' || action === 'mission-page') {
      if (action === 'mission-view') { missionView = value; missionPage = 0; }
      else missionPage = Number(value);
      panel.scrollTop = 0;
      render(state, true);
      return;
    }
    if (action === 'watch-test') { actions.follow(following === Number(value) ? false : Number(value)); return; }
    if (action === 'production-view') { productionView = value; panel.scrollTop = 0; render(state); return; }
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
    if (action === 'follow') {
      const id = Number(value) || activeMission(state)?.id;
      actions.follow(following && (!value || id === following) ? false : id);
      return;
    }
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
      else if (action === 'launch') await actions.launch(value, Number(get('vehicle-' + value)?.value) || undefined);
      else if (action === 'development-start') await actions[action](value, get('new-rd-budget')?.value);
      else if (action === 'development-budget') await actions[action](value, get('development-budget-' + value)?.value);
      else if (action === 'rd-test') await actions[action](value, button.closest('.card')?.querySelector('[data-ground-type]')?.value);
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
    if (dataset.priority || dataset.reserve || dataset.rdPriority || dataset.developmentPriority) {
      try {
        if (dataset.priority) actions.priority(Number(dataset.priority), value);
        else if (dataset.developmentPriority) actions.developmentPriority(Number(dataset.developmentPriority), value);
        else if (dataset.rdPriority) actions.researchPriority(dataset.rdPriority, value);
        else actions.reserve(Number(dataset.reserve), Number(value) || undefined);
      } catch (error) {
        flash(error.message, true);
        render(state);
      }
    }
    if (id === 'rd-generation') {
      generation = value;
      technology = generations[generation].technologies[0];
      render(state, true);
    }
    if (dataset.groundType) { groundSelection.set(dataset.groundType, value); render(state, true); }
    if (dataset.contractVehicle) { selection.set(Number(dataset.contractVehicle), Number(value)); render(state, true); }
    if (id === 'test-vehicle') { testVehicle = Number(value); render(state, true); }
    if (id === 'component-type') { component = value; quoteComponent(); }
    if (id === 'component-quantity') { quantity = value; quoteComponent(); }
    if (id === 'quality') actions.preference(id, value);
    if (id === 'volume') actions.preference(id, Number(value));
    if (id === 'muted' || id === 'autoTrack') actions.preference(id, checked);
  });
  panel.addEventListener('focusout', event => {
    if (['SELECT', 'INPUT'].includes(event.target.tagName)) queueMicrotask(() => { if (state) render(state); });
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.defaultPrevented || document.querySelector('dialog[open]')) return;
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
    render, flash, selectTab, jumpTo, moveCamera,
    resetSelection() {
      selection.clear();
      groundSelection.clear();
      missionView = 'active';
      missionPage = 0;
      testVehicle = undefined;
      researchView = 'technology';
      generation = 'falcon-9-v1-1';
      technology = generations[generation].technologies[0];
    },
    setMap(points) {
      map.hidden = !points;
      if (!points) return;
      for (const [id, point] of Object.entries(points)) {
        const button = mapButtons[id];
        button.hidden = !point.visible || point.x < 3 || point.x > 97 || point.y < 8 || point.y > 88;
        button.style.left = `clamp(76px, ${point.x}%, calc(100% - 76px))`;
        button.style.top = `${point.y}%`;
      }
    },
    setFollow(value) {
      following = value;
      followButton.setAttribute('aria-pressed', Boolean(value));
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
