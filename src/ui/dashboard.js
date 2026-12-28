import { calendar, duration } from '../core/clock.js';
import { contract, facilities, scenario } from '../data/scenario.js';
import { canAccept, canOrder, falcon, flightCode, isFinished } from '../systems/operations.js';

const paths = {
  operations: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 16v-3m5 3V7m5 9v-6"/>',
  rocket: '<path d="M12 16c-2.4 0-4-1.6-4-4 0-4 2-7.4 4-9 2 1.6 4 5 4 9 0 2.4-1.6 4-4 4Zm-4-5-3 3v4l4-2m7-5 3 3v4l-4-2m-5 3-1 2m4-2 1 2"/><circle cx="12" cy="10" r="1"/>',
  facility: '<path d="M3 20V9l9-5 9 5v11H3Zm4 0v-7h10v7m-10-4h10"/>',
  save: '<path d="M5 3h12l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Zm2 0v6h10V3m-9 18v-7h8v7"/>',
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="2"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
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

function contractCard(state, checks) {
  const plan = contract.checks[checks];
  const reason = canAccept(state, checks);
  return `<article class="card">
    <div class="card-kicker"><span class="eyebrow">Available contract</span>${tag('LEO')}</div>
    <h3>${contract.name}</h3>
    <p>${contract.client}</p>
    ${stats([
      ['Target orbit', contract.orbit],
      ['Payload', `${massFormat.format(contract.massKg)} kg`],
      ['Launch window', `${duration(contract.deadlineMinutes)} from acceptance`],
      ['Payout on delivery', usd(contract.award), 'positive'],
    ])}
    <label class="field">Preparation plan
      <select id="checks">${Object.entries(contract.checks).map(([id, option]) =>
        `<option value="${id}" ${checks === id ? 'selected' : ''}>${option.label} · ${duration(option.minutes)}</option>`).join('')}</select>
    </label>
    ${primary('accept', `Accept contract · ${usd(plan.cost)}`, Boolean(reason))}
    <p class="action-detail">${reason || (state.nextFlight === 1 ? 'First on-time launch is guaranteed to deliver.' :
    `${Math.round(plan.reliability * 100)}% delivery probability after these checks.`)}</p>
  </article>`;
}

function orderButton(state) {
  const reason = canOrder(state);
  return primary('order', `Order Falcon 9 · ${usd(falcon.replacementCost)}`, Boolean(reason)) +
    `<p class="action-detail">${reason || `${duration(falcon.assemblyMinutes)} assembly at HIF-01.`}</p>`;
}

function missionCard(state) {
  const { mission } = state;
  const phase = {
    preparing: ['Preparation', 'busy'],
    ready: ['Cleared', 'ready'],
    flight: ['In flight', 'busy'],
    success: ['Delivered', 'success'],
    failed: ['Failed', 'failed'],
  }[mission.phase];
  let content = '';
  if (mission.phase === 'preparing') {
    content = `${progress('Pad preparation', 'prep')}<p class="action-detail">The clock pauses at launch readiness.</p>`;
  } else if (mission.phase === 'ready') {
    content = `${stats([['Launch window ends in', '<span data-live="window"></span>']])}${primary('launch', 'Launch Falcon 9')}
      <p class="action-detail">Launch resumes the clock at normal speed.</p>`;
  } else if (mission.phase === 'flight') {
    content = `${progress('Ascent', 'flight')}<p class="action-detail">Camera tracks the vehicle. Drag to take control.</p>`;
  } else {
    content = stats([['Contract payment', usd(mission.phase === 'success' ? contract.award : 0), mission.phase === 'success' ? 'positive' : '']]);
    if (state.vehicle?.status === 'assembly') content += progress('Vehicle assembly', 'assembly');
    else if (!state.vehicle) content += orderButton(state);
    else content += primary('next-offer', 'View next contract');
  }
  return `<article class="card">
    <div class="card-kicker"><span class="eyebrow">${flightCode(mission.id)} · LC-01</span>${tag(...phase)}</div>
    <h3>${contract.name}</h3>
    <p ${isFinished(mission) ? 'data-mission-result' : ''}>${isFinished(mission) ? '' : contract.checks[mission.checks].label}</p>
    ${content}
  </article>`;
}

function fleetCard(state) {
  const vehicle = state.vehicle;
  const [label, tone] = {
    ready: ['Flight-ready', 'ready'], assigned: ['Assigned', 'busy'],
    assembly: ['In assembly', 'busy'], empty: ['Fleet empty', ''],
  }[vehicle?.status || 'empty'];
  return `<article class="card">
    <div class="card-kicker"><span class="eyebrow">${vehicle ? `Vehicle F9-${String(vehicle.id).padStart(3, '0')}` : 'Available for order'}</span>${tag(label, tone)}</div>
    <h3>${falcon.name}</h3><p>${falcon.description}</p>
    ${stats([['Vehicle height', `${falcon.heightM} m`], ['Core diameter', `${falcon.coreDiameterM} m`],
      ['LEO payload capacity', `${massFormat.format(falcon.maxPayloadKg)} kg`]])}
    ${vehicle?.status === 'assembly' ? progress('Vehicle assembly', 'assembly') : ''}
    ${!vehicle ? orderButton(state) : ''}
  </article>`;
}

function facilityStatus(state, id) {
  const phase = state.mission?.phase;
  if (id === 'pad' && phase === 'flight') return ['Launch in progress', 'busy'];
  if (id === 'pad' && phase === 'ready') return ['Cleared for launch', 'ready'];
  if (id === 'pad' && phase === 'preparing') return ['Preparing vehicle', 'busy'];
  if (id === 'pad') return ['Pad available', 'ready'];
  if (id === 'assembly' && state.vehicle?.status === 'assembly') return ['Assembly in progress', 'busy'];
  if (id === 'propellant' && phase === 'preparing') return ['Supporting preparation', 'busy'];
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
  let checks = 'standard';
  let highlighted = '';
  let dismissed = 0;
  let previousState;
  let panelKey = '';
  let latestActivity;
  let liveFields = new Map();
  let toastTimer;
  let following = false;
  let canRenderWorld = true;
  let quality = 'high';
  let busy = false;

  function selectTab(next, facility = '') {
    if (tab !== next) panel.scrollTop = 0;
    tab = next;
    highlighted = facility;
    if (previousState) render(previousState);
  }

  function showPanel(state) {
    const active = state.mission;
    const key = [tab, checks, highlighted, dismissed, active?.id, active?.phase, state.cash,
      state.vehicle?.id, state.vehicle?.status, quality, canRenderWorld].join('|');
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
    panel.setAttribute('aria-label', titles[tab]);

    if (tab === 'operations') {
      const replacementReady = active && state.vehicle?.status === 'ready' && state.vehicle.id !== active.vehicleId;
      const showMission = active && (!isFinished(active) || (dismissed !== active.id && !replacementReady));
      panel.innerHTML = heading('Mission control', 'Commercial launch operations') +
        (showMission ? missionCard(state) : contractCard(state, checks));
      const result = panel.querySelector('[data-mission-result]');
      if (result) result.textContent = active.result;
    } else if (tab === 'fleet') {
      panel.innerHTML = heading('Vehicle fleet', 'Fleet readiness and replacement orders') + fleetCard(state);
    } else if (tab === 'facilities') {
      panel.innerHTML = heading('Ground facilities', 'Starbase · Texas') +
        Object.entries(facilities).map(([id, facility]) => {
          const [text, tone] = facilityStatus(state, id);
          return `<article class="card facility-card" ${highlighted === id ? 'data-highlight' : ''}>
            <div><span class="eyebrow">${facility.code}</span><h3>${facility.name}</h3>
            <p>${facility.role}</p><p>${tag(text, tone)}</p></div>
            <button type="button" class="secondary" data-action="focus-site" data-facility="${id}"
              aria-label="View ${facility.name}" ${canRenderWorld ? '' : 'disabled'}>View</button></article>`;
        }).join('');
    } else {
      panel.innerHTML = heading('Save & settings', 'Manage local game progress') + `<article class="card">
        <h3>Local checkpoint</h3><p>Autosave is kept separately from your manual checkpoint.</p>
        <div class="actions">${secondary('save', 'Save')}${secondary('load', 'Load')}
          ${secondary('export', 'Export JSON')}${secondary('import', 'Import JSON')}</div>
        </article><article class="card"><h3>Graphics</h3>
        <label class="field">Scene quality<select id="quality">
          <option value="high" ${quality === 'high' ? 'selected' : ''}>High</option>
          <option value="low" ${quality === 'low' ? 'selected' : ''}>Low</option></select></label>
        </article><article class="card"><h3>New game</h3><div class="actions">
          <button type="button" class="danger" data-action="confirm-reset">Reset game</button></div></article>`;
    }
    liveFields = new Map([...panel.querySelectorAll('[data-live]')].map(element => [element.dataset.live, element]));
    if (focusId) get(focusId)?.focus({ preventScroll: true });
    else if (focusAction) [...panel.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === focusAction && element.dataset.facility === focusFacility)?.focus({ preventScroll: true });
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
      speed.disabled = inFlight && Number(speed.dataset.speed) > 1;
    }
    followButton.disabled = !inFlight || !canRenderWorld;
    const [status, tone] = facilityStatus(state, 'pad');
    get('view-status').classList.toggle('busy', tone === 'busy');
    write(get('pad-status'), status);

    if (mission?.phase === 'preparing') {
      const remaining = mission.readyAt - state.minutes;
      liveProgress('prep', duration(remaining), 1 - remaining / contract.checks[mission.checks].minutes);
    }
    if (mission?.phase === 'ready') write(liveFields.get('window'), duration(mission.deadlineAt - state.minutes));
    if (inFlight) {
      const percent = mission.flightSeconds / scenario.flightSeconds;
      liveProgress('flight', `${Math.floor(percent * 100)}% · T+${Math.floor(percent * scenario.flightMinutes * 60)}s`, percent);
    }
    if (state.vehicle?.status === 'assembly') {
      const remaining = state.vehicle.readyAt - state.minutes;
      liveProgress('assembly', duration(remaining), 1 - remaining / falcon.assemblyMinutes);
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
    if (action === 'home') { selectTab('operations'); actions.focus(); return; }
    if (action === 'overview') { actions.focus(); return; }
    if (action === 'follow') { actions.follow(!following); return; }
    if (action === 'focus-site') { selectTab('facilities', facility); actions.focus(facility); return; }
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
      await actions[action]?.(checks);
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
    if (event.code !== 'Space' || event.repeat || get('reset-dialog').open ||
      event.target.closest?.('button, a, input, select, textarea')) return;
    event.preventDefault();
    actions.speed(previousState.speed ? 0 : 1);
  });

  return {
    render, flash, selectTab,
    resetSelection() { dismissed = 0; checks = 'standard'; highlighted = ''; },
    setQuality(value) { quality = value; },
    setFollow(value) {
      following = value;
      followButton.setAttribute('aria-pressed', value);
      write(get('view-mode'), value ? 'LAUNCH TRACKING' : 'SITE VIEW');
    },
    setNoWorld() {
      canRenderWorld = false;
      get('webgl-message').hidden = false;
      document.querySelector('[data-action="overview"]').disabled = true;
      followButton.disabled = true;
      if (previousState) render(previousState);
    },
    storage(text, error = false) {
      get('storage-status').textContent = text;
      get('storage-status').parentElement.classList.toggle('error', error);
    },
  };
}
