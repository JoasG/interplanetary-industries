import { calendar, duration } from '../core/clock.js';
import { contracts, defaultContractId, preparationPlans, scenario } from '../data/scenario.js';
import { facilities } from '../data/facilities.js';
import { expansionQuote } from '../worlds/expansion.js';
import { defaultGraphicsPreset, graphicsPresets } from '../data/graphics.js';
import { complexes, region } from '../worlds/earth-layout.js';
import { canAccept, canManufacture, falcon, flightCode, isFinished, isLaunchSequence, missionPlan,
  preparationProgress, preparationStage } from '../systems/operations.js';

const paths = {
  operations: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 16v-3m5 3V7m5 9v-6"/>',
  rocket: '<path d="M12 16c-2.4 0-4-1.6-4-4 0-4 2-7.4 4-9 2 1.6 4 5 4 9 0 2.4-1.6 4-4 4Zm-4-5-3 3v4l4-2m7-5 3 3v4l-4-2m-5 3-1 2m4-2 1 2"/><circle cx="12" cy="10" r="1"/>',
  facility: '<path d="M3 20V9l9-5 9 5v11H3Zm4 0v-7h10v7m-10-4h10"/>',
  save: '<path d="M5 3h12l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Zm2 0v6h10V3m-9 18v-7h8v7"/>',
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="2"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  cinematic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18"/>',
  activity: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
};

function icon(name) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const titles = { operations: 'Operations', fleet: 'Fleet', facilities: 'Facilities', saves: 'Saves' };
const cashFormat = new Intl.NumberFormat('en-US', { currency: 'USD', style: 'currency', maximumFractionDigits: 0 });
const massFormat = new Intl.NumberFormat('en-US');
const usd = value => cashFormat.format(value);
const tag = (text, tone = '') => `<span class="tag ${tone}">${text}</span>`;
const heading = (title, subtitle) => `<header class="panel-heading"><h2>${title}</h2><p>${subtitle}</p></header>`;
const primary = (action, text, disabled = false) => `<button type="button" class="primary" data-action="${action}"
  ${disabled ? 'disabled' : ''}>${text}</button>`;
const secondary = (action, text) => `<button type="button" class="secondary" data-action="${action}">${text}</button>`;

function stats(rows) {
  return `<dl class="stats">${rows.map(([key, value, style = '']) =>
    `<div><dt>${key}</dt><dd class="${style}">${value}</dd></div>`).join('')}</dl>`;
}

function progress(label, id) {
  return `<div class="metric-progress"><header><span class="eyebrow">${label}</span>
    <span data-live="${id}-time"></span></header>
    <progress aria-label="${label}" data-live="${id}-progress" max="1" value="0"></progress></div>`;
}

function contractCard(state, offer, checks) {
  const plan = missionPlan(offer.id, checks);
  const reason = canAccept(state, checks, offer.id);
  return `<div class="contract-list" role="group" aria-label="Available contracts">
    ${Object.values(contracts).map(contract => `<button type="button" data-action="select-contract" data-contract="${contract.id}"
      aria-pressed="${offer.id === contract.id}"><strong>${contract.name}</strong><span>${usd(contract.award)}</span></button>`).join('')}
    </div><article class="card">
    <h3>${offer.name}</h3>
    <p>${offer.client}</p>
    ${stats([
      ['Target orbit', offer.orbit],
      ['Payload', `${massFormat.format(offer.massKg)} kg`],
      ['Launch window', `${duration(offer.deadlineMinutes)} from acceptance`],
      ['Payout on delivery', usd(offer.award), 'positive'],
    ])}
    <p class="requirement">${offer.requirement}</p>
    <label class="field">Preparation plan
      <select id="checks">${offer.plans.map(id =>
        `<option value="${id}" ${checks === id ? 'selected' : ''}>${preparationPlans[id].label} · ${duration(missionPlan(offer.id, id).minutes)}</option>`).join('')}</select>
    </label>
    ${primary('accept', `Accept contract · ${usd(plan.cost)}`, Boolean(reason))}
    <p class="action-detail">${reason || 'On-time launches deliver their payload.'}</p>
  </article>`;
}

function manufactureButton(state) {
  const reason = canManufacture(state);
  return primary('manufacture', `Manufacture Falcon 9 · ${usd(falcon.manufacturingCost)}`, Boolean(reason)) +
    `<p class="action-detail">${reason || `${duration(falcon.manufacturingMinutes)} in-house production at Bayline Works.`}</p>`;
}

function missionCard(state) {
  const { mission } = state;
  const offer = contracts[mission.contractId];
  const phase = {
    preparing: ['Preparation', 'busy'],
    ready: ['Cleared', 'ready'],
    countdown: ['Countdown', 'busy'],
    flight: ['In flight', 'busy'],
    success: ['Delivered', 'success'],
    failed: ['Failed', 'failed'],
  }[mission.phase];
  let content = '';
  if (mission.phase === 'preparing') {
    content = `<p class="stage" data-live="prep-stage"></p>${progress('Pad preparation', 'prep')}
      <p class="action-detail">The clock pauses at launch readiness.</p>`;
  } else if (mission.phase === 'ready') {
    const tooLate = state.minutes + scenario.countdownMinutes > mission.deadlineAt;
    content = `${stats([['Launch window ends in', '<span data-live="window"></span>']])}
      ${primary('launch', 'Start countdown', tooLate)}
      <p class="action-detail">${tooLate ? 'The window is too short to start the countdown.' : 'The countdown resumes the clock at normal speed.'}</p>`;
  } else if (mission.phase === 'countdown') {
    content = `<p class="countdown" data-live="countdown"></p>${progress('Terminal countdown', 'terminal')}`;
  } else if (mission.phase === 'flight') {
    content = `${progress('Ascent', 'flight')}<p class="action-detail">Orbit and zoom while tracking. Use Track vehicle to detach.</p>`;
  } else {
    content = stats([['Contract payment', usd(mission.phase === 'success' ? offer.award : 0), mission.phase === 'success' ? 'positive' : '']]);
    if (state.vehicle?.status === 'manufacturing') content += progress('Vehicle production', 'production');
    else if (!state.vehicle) content += manufactureButton(state);
    else content += primary('next-offer', 'View contracts');
  }
  return `<article class="card">
    <div class="card-kicker"><span class="eyebrow">${flightCode(mission.id)} · LC-01</span>${tag(...phase)}</div>
    <h3>${offer.name}</h3>
    <p ${isFinished(mission) ? 'data-mission-result' : ''}>${isFinished(mission) ? '' : preparationPlans[mission.checks].label}</p>
    ${content}
  </article>`;
}

function fleetCard(state) {
  const vehicle = state.vehicle;
  const [label, tone] = {
    ready: ['Flight-ready', 'ready'], assigned: ['Assigned', 'busy'],
    manufacturing: ['In production', 'busy'], empty: ['Fleet empty', ''],
  }[vehicle?.status || 'empty'];
  return `<article class="card">
    <div class="card-kicker"><span class="eyebrow">${vehicle ? `Vehicle F9-${String(vehicle.id).padStart(3, '0')}` : 'Manufacturing line available'}</span>${tag(label, tone)}</div>
    <h3>${falcon.name}</h3><p>${falcon.description}</p>
    ${stats([['Vehicle height', `${falcon.heightM} m`], ['Core diameter', `${falcon.coreDiameterM} m`],
      ['LEO payload capacity', `${massFormat.format(falcon.maxPayloadKg)} kg`]])}
    ${vehicle?.status === 'manufacturing' ? progress('Vehicle production', 'production') : ''}
    ${!vehicle ? manufactureButton(state) : ''}
  </article>`;
}

function facilityStatus(state, id) {
  const phase = state.mission?.phase;
  if (id === 'pad1' && phase === 'flight') return ['Launch in progress', 'busy'];
  if (id === 'pad1' && phase === 'countdown') return ['Terminal countdown', 'busy'];
  if (id === 'pad1' && phase === 'ready') return ['Cleared for countdown', 'ready'];
  if (id === 'pad1' && phase === 'preparing') return [preparationStage(state), 'busy'];
  if (id === 'pad1') return ['Pad available', 'ready'];
  if (id === 'assembly' && state.vehicle?.status === 'manufacturing') return ['Production in progress', 'busy'];
  if (id === 'launch_tanks' && phase === 'preparing') return ['Supporting preparation', 'busy'];
  return ['Available', 'ready'];
}

export function createDashboard(actions) {
  const get = id => document.getElementById(id);
  const panel = get('panel');
  const log = get('activity-log');
  const notice = get('notice');
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const speeds = [...document.querySelectorAll('[data-speed]')];
  const followButton = document.querySelector('[data-action="follow"]');
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
  let tab = 'operations';
  let contractId = defaultContractId;
  let checks = contracts[contractId].plans[0];
  let location = 'region';
  let cinematic = false;
  let highlighted = '';
  let dismissed = 0;
  let previousState;
  let panelKey = '';
  let latestActivity;
  let liveFields = new Map();
  let toastTimer;
  let following = false;
  let canRenderWorld = true;
  let quality = defaultGraphicsPreset;
  let busy = false;
  const map = get('map-markers');
  const mapButtons = Object.fromEntries(Object.entries(complexes).map(([id, complex], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = 'map-focus';
    button.dataset.facility = id;
    button.textContent = `${i + 1}  ${complex.name}`;
    map.append(button);
    return [id, button];
  }));
  const sites = get('site-view');
  sites.add(new Option('Region overview', 'region'));
  for (const [id, complex] of Object.entries(complexes)) sites.add(new Option(complex.name, id));
  sites.value = location;
  sites.addEventListener('change', () => moveCamera(sites.value));

  function moveCamera(id) {
    location = facilities[id]?.complex ?? id;
    const site = location === 'region' ? region : complexes[location];
    if (location !== 'region') map.hidden = true;
    sites.value = location;
    write(get('site-title'), site.name);
    write(get('site-description'), site.description);
    actions.focus(id);
    if (previousState) render(previousState);
  }

  function toggleCinematic() {
    cinematic = !cinematic;
    document.querySelector('.game').classList.toggle('cinematic', cinematic);
    if (cinematic) document.activeElement?.blur();
    else document.querySelector('[data-action="cinematic"]').focus({ preventScroll: true });
  }

  function selectTab(next, facility = '') {
    if (tab !== next) panel.scrollTop = 0;
    tab = next;
    highlighted = facility;
    if (previousState) render(previousState);
  }

  function showPanel(state) {
    const active = state.mission;
    const stage = active?.phase === 'preparing' && tab === 'facilities' ? preparationStage(state) : '';
    const shortWindow = active?.phase === 'ready' && state.minutes + scenario.countdownMinutes > active.deadlineAt;
    const key = [tab, contractId, checks, highlighted, dismissed, active?.id, active?.phase, stage, shortWindow, state.cash,
      state.vehicle?.id, state.vehicle?.status, state.expansions.map(site => site.id).join(','), quality, canRenderWorld].join('|');
    if (panelKey === key) return;
    panelKey = key;
    for (const button of tabs) {
      if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    const focus = panel.contains(document.activeElement) ? document.activeElement : null;
    const focusId = focus?.id;
    const focusAction = focus?.dataset.action;
    const focusFacility = focus?.dataset.facility;
    const focusContract = focus?.dataset.contract;
    panel.setAttribute('aria-label', titles[tab]);

    if (tab === 'operations') {
      const replacementReady = active && state.vehicle?.status === 'ready' && state.vehicle.id !== active.vehicleId;
      const showMission = active && (!isFinished(active) || (dismissed !== active.id && !replacementReady));
      panel.innerHTML = heading('Mission control', 'Commercial launch operations') +
        (showMission ? missionCard(state) : contractCard(state, contracts[contractId], checks));
      const result = panel.querySelector('[data-mission-result]');
      if (result) result.textContent = active.result;
    } else if (tab === 'fleet') {
      panel.innerHTML = heading('Vehicle fleet', 'Fleet readiness and in-house production') + fleetCard(state);
    } else if (tab === 'facilities') {
      const cards = ([id, facility]) => {
        const [text, tone] = facilityStatus(state, id);
        const quote = expansionQuote(state, id);
        return `<article class="card facility-card" data-facility-card="${id}" ${highlighted === id ? 'data-highlight' : ''}>
          <div><span class="eyebrow">${facility.code}</span><h3>${facility.name}</h3>
          <p>${quote.capacity} ${facility.unit}</p><p>${tag(text, tone)}</p></div>
          <button type="button" class="secondary" data-action="focus-site" data-facility="${id}"
            aria-label="View ${facility.name}" ${canRenderWorld ? '' : 'disabled'}>View</button>
          ${quote.name ? `<div class="expansion-offer"><div><strong>${quote.name}</strong>
            <small>${quote.reason || `+${quote.gain} ${facility.unit}`}</small></div>
            <button type="button" class="secondary" data-action="expand" data-facility="${id}" ${quote.reason ? 'disabled' : ''}>
              Build · ${usd(quote.cost)}</button></div>` : ''}
          </article>`;
      };
      panel.innerHTML = heading('Ground facilities', 'Gulf Range · infrastructure and expansion') +
        Object.entries(complexes).map(([id, complex]) => `<section class="facility-section">
          <h3>${complex.name}</h3>${Object.entries(facilities).filter(([, facility]) => facility.complex === id).map(cards).join('')}</section>`).join('');
    } else {
      panel.innerHTML = heading('Save & settings', 'Manage local game progress') + `<article class="card">
        <h3>Local save</h3><p>Autosave and Save now update the same slot.</p>
        <div class="actions">${secondary('save', 'Save now')}${secondary('load', 'Load')}
          ${secondary('export', 'Export JSON')}${secondary('import', 'Import JSON')}</div>
        </article><article class="card"><h3>Graphics</h3>
        <label class="field">Scene quality<select id="quality">
          ${Object.entries(graphicsPresets).map(([id, preset]) =>
            `<option value="${id}" ${quality === id ? 'selected' : ''}>${preset.label}</option>`).join('')}</select></label>
        </article><article class="card"><h3>New game</h3><div class="actions">
          <button type="button" class="danger" data-action="confirm-reset">Reset game</button></div></article>`;
    }
    liveFields = new Map([...panel.querySelectorAll('[data-live]')].map(element => [element.dataset.live, element]));
    if (focusId) get(focusId)?.focus({ preventScroll: true });
    else if (focusAction) [...panel.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === focusAction && element.dataset.facility === focusFacility && element.dataset.contract === focusContract)?.focus({ preventScroll: true });
  }

  const write = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

  function liveProgress(id, text, value) {
    write(liveFields.get(id + '-time'), text);
    const indicator = liveFields.get(id + '-progress');
    if (indicator) indicator.value = Math.max(0, Math.min(1, value));
  }

  function render(state) {
    previousState = state;
    showPanel(state);
    const { date, time } = calendar(state.minutes);
    write(get('date'), date);
    write(get('time'), time);
    write(get('capital'), usd(state.cash));
    const mission = state.mission;
    const inFlight = mission?.phase === 'flight';
    for (const speed of speeds) {
      speed.setAttribute('aria-pressed', Number(speed.dataset.speed) === state.speed);
      speed.disabled = isLaunchSequence(mission) && Number(speed.dataset.speed) > 1;
    }
    followButton.disabled = !canRenderWorld || (!following && !['ready', 'assigned'].includes(state.vehicle?.status));
    const [status, tone] = location === 'coast' ? facilityStatus(state, 'pad1')
      : location === 'works' ? facilityStatus(state, 'assembly')
        : location === 'range' ? ['Range operational', 'ready'] : ['3 complexes operational', 'ready'];
    get('view-status').classList.toggle('busy', tone === 'busy');
    write(get('pad-status'), status);

    if (mission?.phase === 'preparing') {
      const remaining = mission.readyAt - state.minutes;
      write(liveFields.get('prep-stage'), preparationStage(state));
      liveProgress('prep', duration(remaining), preparationProgress(state));
    }
    if (mission?.phase === 'ready') write(liveFields.get('window'), duration(mission.deadlineAt - state.minutes));
    if (mission?.phase === 'countdown') {
      const remaining = Math.ceil(scenario.countdownSeconds - mission.countdownSeconds);
      write(liveFields.get('countdown'), `T−${String(remaining).padStart(2, '0')}`);
      liveProgress('terminal', `${remaining}s`, mission.countdownSeconds / scenario.countdownSeconds);
    }
    if (inFlight) {
      const percent = mission.flightSeconds / scenario.flightSeconds;
      liveProgress('flight', `${Math.floor(percent * 100)}% · T+${Math.floor(percent * scenario.flightMinutes * 60)}s`, percent);
    }
    if (state.vehicle?.status === 'manufacturing') {
      const remaining = state.vehicle.readyAt - state.minutes;
      liveProgress('production', duration(remaining), 1 - remaining / falcon.manufacturingMinutes);
    }

    if (latestActivity === state.activities[0]) return;
    latestActivity = state.activities[0];
    log.replaceChildren(...state.activities.slice(0, 4).map(entry => {
      const item = document.createElement('li');
      const timestamp = document.createElement('time');
      const message = document.createElement('span');
      const amount = document.createElement('strong');
      const marker = document.createElement('i');
      marker.setAttribute('aria-hidden', 'true');
      item.dataset.kind = entry.kind;
      const occurred = calendar(entry.minutes);
      timestamp.textContent = occurred.time;
      timestamp.title = occurred.date + ' · UTC';
      message.textContent = entry.message;
      if (entry.amount) {
        amount.textContent = (entry.amount > 0 ? '+' : '−') + usd(Math.abs(entry.amount));
        amount.className = entry.amount > 0 ? 'positive' : 'negative';
      }
      item.append(timestamp, marker, message, amount);
      return item;
    }));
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
    const { action, facility } = button.dataset;
    if (!action || busy) return;
    event.preventDefault();
    if (action === 'home') { selectTab('operations'); moveCamera('region'); return; }
    if (action === 'overview') { moveCamera('region'); return; }
    if (action === 'map-focus') { moveCamera(facility); return; }
    if (action === 'expand') {
      try { actions.expand(facility); } catch (error) { flash(error.message, true); }
      return;
    }
    if (action === 'cinematic') { toggleCinematic(); return; }
    if (action === 'follow') { actions.follow(!following); return; }
    if (action === 'focus-site') { selectTab('facilities', facility); moveCamera(facility); return; }
    if (action === 'select-contract') {
      contractId = button.dataset.contract;
      if (!contracts[contractId].plans.includes(checks)) checks = contracts[contractId].plans[0];
      render(previousState);
      return;
    }
    if (action === 'next-offer') { dismissed = previousState.mission?.id; render(previousState); return; }
    if (action === 'confirm-reset') {
      const dialog = get('reset-dialog');
      dialog.returnValue = '';
      dialog.showModal();
      return;
    }
    if (action === 'import') { get('import-file').click(); return; }
    busy = true;
    try {
      await actions[action]?.(checks, contractId);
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
  panel.addEventListener('change', event => {
    if (event.target.id === 'checks') {
      checks = event.target.value;
      render(previousState);
    }
    if (event.target.id === 'quality') {
      quality = event.target.value;
      actions.quality(quality);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || get('reset-dialog').open) return;
    if ((cinematic && event.code === 'Escape') || (['KeyC', 'KeyH'].includes(event.code) && canRenderWorld &&
      !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.('input, select, textarea'))) {
      event.preventDefault();
      toggleCinematic();
      return;
    }
    if (!cinematic && following && event.code === 'Escape') {
      actions.follow(false);
      return;
    }
    const shortcuts = { Home: 'region', Digit1: 'works', Digit2: 'coast', Digit3: 'range' };
    if (canRenderWorld && shortcuts[event.code] && !event.target.closest?.('input, select, textarea')) {
      event.preventDefault();
      moveCamera(shortcuts[event.code]);
      return;
    }
    if (event.code !== 'Space' ||
      event.target.closest?.('button, a, input, select, textarea')) return;
    event.preventDefault();
    actions.speed(previousState.speed ? 0 : 1);
  });

  return {
    render, flash, selectTab, moveCamera,
    resetSelection() { dismissed = 0; contractId = defaultContractId; checks = contracts[contractId].plans[0]; highlighted = ''; },
    setQuality(value) { quality = value; },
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
      const site = location === 'region' ? region : complexes[location];
      write(get('site-title'), value ? falcon.name : site.name);
      write(get('site-description'), value ? 'Vehicle tracking · Orbit and zoom' : site.description);
      write(get('view-mode'), value ? 'VEHICLE TRACKING' : 'SITE VIEW');
    },
    setNoWorld() {
      canRenderWorld = false;
      get('webgl-message').hidden = false;
      document.querySelector('[data-action="overview"]').disabled = true;
      followButton.disabled = sites.disabled = true;
      document.querySelector('[data-action="cinematic"]').disabled = true;
      if (previousState) render(previousState);
    },
    storage(text, error = false) {
      get('storage-status').textContent = text;
      get('storage-status').parentElement.classList.toggle('error', error);
    },
  };
}
