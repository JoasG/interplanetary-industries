import { monthKey } from '../core/clock.js';
import { facilities } from '../data/facilities.js';
import { phaseAt, sequenceSeconds, telemetry } from '../data/flight.js';
import { graphicsPresets } from '../data/graphics.js';
import { day, scenario } from '../data/scenario.js';
import { components, vehicles } from '../data/vehicles.js';
import { acceptanceReason, availableVehicles, contractDeposit, fits } from '../systems/contracts.js';
import { cashWarning, finances, fixedCosts } from '../systems/economy.js';
import { capacity } from '../systems/facilities.js';
import { inventory } from '../systems/inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied } from '../systems/logistics.js';
import { flightCode, launchCost, launchReason, missionPending, padAvailability, selectVehicles } from '../systems/missions.js';
import { orderForecast, rocketQuote } from '../systems/orders.js';
import { facilitiesPanel } from './facilities-panel.js';
import { bar, button, capitalize, card, date, escape, hint, jump, numeric, section, stats, target, timeLeft, title, usd } from './panel-elements.js';
import { orderName, productionPanel } from './production-panel.js';

export const titles = {
  overview: 'Overview', contracts: 'Contracts', production: 'Production', inventory: 'Inventory',
  fleet: 'Fleet', facilities: 'Facilities', missions: 'Missions', finances: 'Finances', settings: 'Settings',
};
const advanceLabel = `${scenario.advanceRate * 100}% advance`;
const activeContracts = state => state.contracts.filter(item => ['accepted', 'assigned'].includes(item.status));

const readyCount = state => state.fleet.filter(vehicle => vehicle.status === 'ready').length;

function overview(state) {
  const contracts = activeContracts(state);
  const next = contracts.filter(contract => contract.status === 'accepted').sort((a, b) => a.deadline - b.deadline)[0];
  const pending = state.missions.filter(missionPending);
  const orders = state.orders.filter(order => order.status !== 'cancelled');
  const warning = cashWarning(state);
  return card('Gulf Range', stats([
    ['Available capital', usd(state.cash)], ['Monthly fixed costs', usd(fixedCosts(state).reduce((sum, [, cost]) => sum + cost, 0))],
    ['Launch-ready rockets', readyCount(state)], ['Active contracts', contracts.length],
    ['Production orders', orders.length], ['Road shipments', state.transports.length],
    ['Launch pads available', padAvailability(state).filter(pad => !pad.mission && pad.readyAt <= state.minutes).length],
  ]) + (warning ? `<p class="warning">${warning}</p>${jump('finances', '', 'View finances')}` : '')) +
  section('Operations', (next ? card(escape(next.name), hint(launchReason(state, next)) +
    jump('contracts', next.id, 'Open contract'), `Launch by ${date(next.deadline)}`) : '') +
    pending.map(mission => card(flightCode(mission.id), jump('missions', mission.id, 'Open mission'),
      mission.status === 'preparing' ? `Integration · ${timeLeft(state, mission.prepareUntil)}` : phaseAt(mission.elapsed).label)).join('') +
    orders.slice(0, 3).map(order => card(orderName(order), jump('production', order.id, 'Open order'),
      orderForecast(state, order).status)).join('') +
    (!contracts.length ? jump('contracts', '', 'View contract offers') : '') +
    (!orders.length ? jump('production', 'new', 'Create production order') : ''));
}

function contractLaunch(state, contract, { selection }) {
  const ready = selectVehicles(state, contract);
  const selected = ready.find(vehicle => vehicle.id === selection.get(contract.id)) ?? ready[0];
  const reason = launchReason(state, contract, selected?.id);
  const choose = ready.length > 1 ? `<label class="field">Launch vehicle<select id="vehicle-${contract.id}" data-contract-vehicle="${contract.id}">
    ${ready.map(vehicle => `<option value="${vehicle.id}" ${vehicle === selected ? 'selected' : ''}>
      #${vehicle.id} · ${vehicles[vehicle.type].name}</option>`).join('')}</select></label>` : '';
  return choose + button('launch', `Start launch · ${usd(launchCost)}`, contract.id, reason, 'primary') + hint(reason);
}

function contractsPanel(state, options) {
  const accepted = activeContracts(state);
  const offers = state.offers.map(offer => {
    const reason = acceptanceReason(state, offer);
    return card(escape(offer.name), stats([
      ['Payload', `${numeric.format(offer.massKg)} kg`], ['Orbit', escape(offer.orbit)],
      ['Contract value', usd(offer.award), 'positive'], [advanceLabel, usd(contractDeposit(offer.award))],
      ['Offer expires', date(offer.expires)], ['Time to launch', `${offer.window / day} days`],
    ]) + button('accept', 'Accept contract', offer.id, reason, 'primary') + hint(reason), escape(offer.client));
  }).join('');
  return section('Active contracts', accepted.map(contract => {
    const order = state.orders.find(item => item.contractId === contract.id && item.status !== 'cancelled');
    const mission = state.missions.find(item => item.contractId === contract.id);
    const assigned = state.fleet.find(item => item.contractId === contract.id);
    const type = availableVehicles(state).find(item => fits(item, contract));
    const quote = type && rocketQuote(state, type.id);
    return target('contracts', contract.id, card(escape(contract.name), stats([
      ['Status', capitalize(mission?.status ?? contract.status)],
      ['Payload', `${numeric.format(contract.massKg)} kg`], ['Launch by', date(contract.deadline)],
      ['Contract value', usd(contract.award)], ['Due on delivery', usd(contract.award - contract.deposit)],
      ['Compatible rockets ready', selectVehicles(state, contract).length],
    ]) + (contract.status === 'accepted' ? contractLaunch(state, contract, options) : '') +
    `<div class="actions">${order ? jump('production', order.id, `Order #${order.id}`) : ''}
      ${assigned ? jump('fleet', assigned.id, `Rocket #${assigned.id}`) : ''}
      ${mission ? jump('missions', mission.id, flightCode(mission.id)) : ''}</div>` +
    (contract.status === 'accepted' && !order && !assigned && quote ?
      `<div class="actions">${button('contract-rocket', 'Order and reserve rocket', `${type.id}:${contract.id}`, quote.reason)}
      ${button('rocket', 'Order without reservation', type.id, quote.reason)}</div>${hint(quote.reason || usd(quote.cost))}` : ''),
    escape(contract.client)));
  }).join('') || '<p>No active contracts.</p>') + section('Available offers', offers) +
    (state.contracts.some(contract => ['delivered', 'expired'].includes(contract.status)) ?
      section('Past contracts', state.contracts.filter(contract => ['delivered', 'expired'].includes(contract.status))
        .slice().reverse().map(contract => target('contracts', contract.id, card(escape(contract.name),
          stats([['Status', capitalize(contract.status)], ['Contract value', usd(contract.award)]]), escape(contract.client)))).join('')) : '');
}

function inventoryPanel(state) {
  const storage = inventory(state);
  return card('Component storage', stats([
    ['Occupied', `${storage.used} / ${storage.limit} units`], ['Booked for production', `${storage.booked} units`],
    ['Free', `${storage.limit - storage.used - storage.booked} units`],
  ])) + Object.entries(components).map(([id, part]) => card(part.name, stats([
    ['Available', storage.available[id] ?? 0], ['Reserved or in transit', storage.reserved[id] ?? 0],
    ['Space per component', `${part.units} units`],
  ]))).join('') + section('Road shipments', state.transports.map(move => {
    const vehicle = state.fleet.find(item => item.id === move.vehicleId);
    const name = vehicle ? vehicles[vehicle.type].name :
      move.items.map(item => `${item.count} × ${components[item.type].name}`).join(', ');
    return target('inventory', move.id, card(name, bar('Delivery', `cargo-${move.id}`), `${facilities[move.from].name} → ${facilities[move.to].name}`));
  }).join('') || '<p>No cargo in transit.</p>');
}

function fleetPanel(state) {
  const names = { assembled: 'Waiting at assembly', transport: 'En route to integration', ready: 'Available at integration', assigned: 'Assigned to mission' };
  return card('Rocket capacity', stats([
    ['Storage and assembly bookings', `${fleetOccupied(state)} / ${fleetCapacity(state)}`],
    ['Integration bays booked', `${integrationOccupied(state)} / ${capacity(state, 'hif')}`],
  ])) + state.fleet.map(vehicle => {
    const mission = state.missions.find(item => item.vehicleId === vehicle.id && missionPending(item));
    const choices = activeContracts(state).filter(item => item.status === 'accepted' && fits(vehicles[vehicle.type], item) &&
      !state.fleet.some(other => other !== vehicle && other.contractId === item.id));
    const assign = vehicle.status !== 'assigned' && (choices.length || vehicle.contractId) ?
      `<label class="field">Mission reservation<select id="reserve-${vehicle.id}" data-reserve="${vehicle.id}">
        <option value="">Unreserved</option>${choices.map(contract =>
          `<option value="${contract.id}" ${vehicle.contractId === contract.id ? 'selected' : ''}>${escape(contract.name)} · #${contract.id}</option>`).join('')}
      </select></label>` : '';
    return target('fleet', vehicle.id, card(`#${vehicle.id} · ${vehicles[vehicle.type].name}`, stats([
      ['Payload capacity', `${numeric.format(vehicles[vehicle.type].maxPayloadKg)} kg`],
    ]) + assign + `<div class="actions">${mission ? jump('missions', mission.id, flightCode(mission.id)) : ''}
      ${vehicle.contractId ? jump('contracts', vehicle.contractId, 'Reserved contract') : ''}</div>`, vehicle.status === 'ready' && vehicle.contractId ? 'Reserved at integration' : names[vehicle.status]));
  }).join('') + state.orders.filter(order => order.kind === 'rocket' && order.status !== 'cancelled').map(order =>
    card(`Order #${order.id} · ${orderName(order)}`, jump('production', order.id, 'View production'), orderForecast(state, order).status)).join('');
}

function missionsPanel(state, options) {
  const pending = state.missions.filter(missionPending);
  const queue = state.contracts.filter(contract => contract.status === 'accepted');
  const completed = state.missions.filter(mission => mission.status === 'complete').reverse();
  return section('Active missions', pending.map(mission => {
    const contract = state.contracts.find(item => item.id === mission.contractId);
    return target('missions', mission.id, card(flightCode(mission.id), stats([
      ['Rocket', jump('fleet', mission.vehicleId, `#${mission.vehicleId} · ${vehicles[mission.type].name}`)],
      ['Contract', jump('contracts', contract.id, escape(contract.name))],
    ]) + (mission.status === 'preparing' ?
      hint(`Integration in progress · visual sequence starts in ${Math.ceil((mission.prepareUntil - state.minutes) / day)} game days.`) :
      bar('Launch sequence', `mission-${mission.id}`) + `<p data-live="mission-${mission.id}-phase"></p>` +
      button('follow', options.following === mission.id ? 'Stop tracking' : 'Track mission', mission.id, options.canRenderWorld ? '' : '3D is unavailable.')),
    mission.status === 'preparing' ? 'Preparing' : 'Launch sequence'));
  }).join('') || '<p>No mission in progress.</p>') +
    section('Schedule launch', queue.map(contract => target('missions', `contract-${contract.id}`, card(escape(contract.name),
      contractLaunch(state, contract, options) + `<div class="actions">${jump('contracts', contract.id, 'Open contract')}</div>`))).join('') ||
      jump('contracts', '', 'View contracts')) +
    section('Mission history', completed.map(mission => {
      const contract = state.contracts.find(item => item.id === mission.contractId);
      return target('missions', mission.id, card(`${flightCode(mission.id)} · ${escape(contract.name)}`, stats([
        ['Completed', date(mission.completedAt)], ['Rocket', `#${mission.vehicleId} · ${vehicles[mission.type].name}`],
        ['Result', 'Payload delivered'], ['Payment on delivery', usd(contract.award - contract.deposit), 'positive'],
      ]) + jump('contracts', contract.id, 'View contract'), escape(contract.client)));
    }).join('') || '<p>No completed missions.</p>');
}

function financesPanel(state) {
  const [current, ...past] = finances(state);
  const month = entry => stats([
    ['Income', usd(entry.income), 'positive'], ['Expenses', usd(entry.expenses)], ['Net', usd(entry.income - entry.expenses)],
  ]);
  const categories = { Contracts: 0, Production: 0, Launches: 0, Investments: 0, 'Fixed costs': 0 };
  const names = Object.values(facilities).map(facility => facility.name + ' ·');
  for (const entry of state.ledger) {
    if (monthKey(entry.minutes) !== current.date) continue;
    if (entry.label.startsWith('Contract ')) categories.Contracts += entry.amount;
    else if (entry.label.startsWith('Order #')) categories.Production += entry.amount;
    else if (entry.label.startsWith('II-')) categories.Launches += entry.amount;
    else if (entry.label === 'Personnel' || entry.label === 'Maintenance') categories['Fixed costs'] += entry.amount;
    else if (names.some(name => entry.label.startsWith(name))) categories.Investments += entry.amount;
  }
  const expansionCosts = state.expansions.reduce((sum, site) => sum + site.monthly, 0);
  return card(`Current month · ${current.date}`, month(current) +
    stats(Object.entries(categories).filter(([, amount]) => amount).map(([label, amount]) => [label, usd(amount)])) +
    (cashWarning(state) ? `<p class="warning">${cashWarning(state)}</p>` : '')) +
    card('Next monthly bill', stats([
      ...fixedCosts(state).map(([label, amount]) => [label, usd(amount)]),
      ['Included expansion costs', usd(expansionCosts)],
    ])) +
    `<details class="history" id="month-history"><summary>Past months</summary>${past.map(entry => card(entry.date, month(entry))).join('') ||
      '<p>No past months with transactions.</p>'}</details>` +
    section('Transactions', state.ledger.length ? `<details class="history" id="ledger-history" open><summary>${state.ledger.length} transactions</summary>` +
      stats(state.ledger.slice().reverse().map(entry => [`${date(entry.minutes)} · ${escape(entry.label)}`, usd(entry.amount),
        entry.amount > 0 ? 'positive' : 'negative'])) + '</details>' : '<p>No transactions yet.</p>');
}

function settingsPanel(state, { settings }) {
  return card('Local save', `<p>Autosave and Save now update the same slot.</p><div class="actions">
    ${button('save', 'Save now')}${button('load', 'Load')}${button('export', 'Export JSON')}${button('import', 'Import JSON')}</div>`) +
    card('Graphics', `<label class="field">Scene quality<select id="quality">${Object.entries(graphicsPresets).map(([id, preset]) =>
      `<option value="${id}" ${id === settings.quality ? 'selected' : ''}>${preset.label}</option>`).join('')}</select></label>`) +
    card('Sound', `<label class="field">Launch volume<input id="volume" type="range" min="0" max="1" step=".05" value="${settings.volume}"></label>
      <label><input id="muted" type="checkbox" ${settings.muted ? 'checked' : ''}> Mute launch audio</label>`) +
    card('Camera', `<label><input id="autoTrack" type="checkbox" ${settings.autoTrack ? 'checked' : ''}> Automatically track a new launch</label>`) +
    card('New game', `<div class="actions">${button('confirm-reset', 'Reset game', '', '', 'danger')}</div>`);
}

const panels = { overview, contracts: contractsPanel, production: productionPanel, inventory: inventoryPanel,
  fleet: fleetPanel, facilities: facilitiesPanel, missions: missionsPanel, finances: financesPanel, settings: settingsPanel };
export const renderPanel = (tab, state, options) => title(titles[tab]) + panels[tab](state, options);

export function renderTelemetry(mission) {
  const data = telemetry(mission.elapsed);
  const remaining = Math.max(0, sequenceSeconds - mission.elapsed);
  const phase = phaseAt(mission.elapsed);
  const next = phaseAt(phase.end);
  const sign = data.clock < 0 ? '−' : '+';
  const clock = Math.floor(Math.abs(data.clock));
  return `<p class="eyebrow">${flightCode(mission.id)} · T${sign}${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}</p>
    <strong>${phase.label}</strong>${stats([['Altitude', `${data.altitude.toFixed(1)} km`], ['Speed', `${numeric.format(Math.round(data.speed))} m/s`],
      ['Next', next.label]])}
    <progress max="${sequenceSeconds}" value="${mission.elapsed}" aria-label="Mission progress"></progress>
    <p class="eyebrow">${Math.ceil(remaining)} s remaining</p>`;
}
