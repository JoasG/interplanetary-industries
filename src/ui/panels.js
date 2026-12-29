import { calendar } from '../core/clock.js';
import { components, day, scenario, vehicles } from '../data/scenario.js';
import { phaseAt, sequenceSeconds, telemetry } from '../data/flight.js';
import { facilities } from '../data/facilities.js';
import { graphicsPresets } from '../data/graphics.js';
import { acceptanceReason, availableVehicles, fits } from '../systems/contracts.js';
import { cashWarning, finances, fixedCosts } from '../systems/economy.js';
import { activeMission, flightCode, launchCost, launchReason } from '../systems/operations.js';
import { cancellationReason, capacity, fleetCapacity, inventory, orderStatus, productionBottleneck, rocketQuote } from '../systems/production.js';
import { complexes } from '../worlds/earth-layout.js';
import { expansionQuote } from '../worlds/expansion.js';

export const titles = {
  overview: 'Overview', contracts: 'Contracts', production: 'Production', inventory: 'Inventory',
  fleet: 'Fleet', facilities: 'Facilities', missions: 'Missions', finances: 'Finances', settings: 'Settings',
};
const cashFormat = new Intl.NumberFormat('en-US', { currency: 'USD', style: 'currency', maximumFractionDigits: 0 });
const numeric = new Intl.NumberFormat('en-US');
export const usd = value => cashFormat.format(value);
const date = minutes => calendar(minutes).date;
const escape = value => String(value).replace(/[&<>"']/g, symbol => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[symbol]));

const stats = rows => `<dl class="stats">${rows.map(([key, value, tone = '']) =>
  `<div><dt>${key}</dt><dd class="${tone}">${value}</dd></div>`).join('')}</dl>`;
const title = text => `<header class="panel-heading"><h2>${text}</h2></header>`;
const section = (name, content) => `<section class="facility-section"><h3>${name}</h3>${content}</section>`;
const card = (name, content, subtitle = '') =>
  `<article class="card"><h3>${name}</h3>${subtitle ? `<p>${subtitle}</p>` : ''}${content}</article>`;
const button = (action, text, value = '', reason = '', tone = 'secondary') =>
  `<button type="button" class="${tone}" data-action="${action}" data-value="${value}" ${reason ? 'disabled' : ''}>${text}</button>`;
const hint = reason => reason ? `<p class="action-detail">${reason}</p>` : '';
const bar = (label, key) =>
  `<div class="metric-progress"><header><span>${label}</span><span data-live="${key}-text"></span></header>
   <progress aria-label="${label}" data-live="${key}" max="1"></progress></div>`;

const readyCount = state => state.fleet.filter(vehicle => vehicle.status === 'ready').length;

function overview(state) {
  const active = activeMission(state);
  return card('Gulf Range', stats([
    ['Launch-ready rockets', readyCount(state)], ['Accepted contracts', state.contracts.filter(item => item.status === 'accepted').length],
    ['Production orders', state.orders.length], ['Road shipments', state.transports.length],
    ['Launch pad', active ? flightCode(active.id) : 'Available'],
  ]) + (cashWarning(state) ? `<p class="warning">${cashWarning(state)}</p>` : '')) +
  card('Operations', `<div class="actions">${button('open', 'View contracts', 'contracts')}
    ${button('open', 'Order production', 'production')}${button('open', 'View missions', 'missions')}</div>`);
}

function contractsPanel(state, { selection }) {
  const accepted = state.contracts.filter(item => item.status === 'accepted' || item.status === 'assigned');
  const offers = state.offers.map(offer => {
    const reason = acceptanceReason(state, offer);
    return card(escape(offer.name), stats([
      ['Payload', `${numeric.format(offer.massKg)} kg`], ['Orbit', escape(offer.orbit)],
      ['Contract value', usd(offer.award), 'positive'], ['20% advance', usd(Math.round(offer.award * scenario.advanceRate))],
      ['Offer expires', date(offer.expires)], ['Time to launch', `${offer.window / day} days`],
    ]) + button('accept', 'Accept contract', offer.id, reason, 'primary') + hint(reason), escape(offer.client));
  }).join('');
  return section('Available offers', offers) + section('Active contracts', accepted.map(contract => {
    const ready = state.fleet.filter(vehicle => vehicle.status === 'ready' && fits(vehicles[vehicle.type], contract));
    const selected = ready.find(vehicle => vehicle.id === selection.get(contract.id)) ?? ready[0];
    const reason = launchReason(state, contract, selected?.id);
    const choose = ready.length > 1 ? `<label class="field">Launch vehicle<select id="vehicle-${contract.id}" data-contract-vehicle="${contract.id}">
      ${ready.map(vehicle => `<option value="${vehicle.id}" ${vehicle === selected ? 'selected' : ''}>
        #${vehicle.id} · ${vehicles[vehicle.type].name}</option>`).join('')}</select></label>` : '';
    return card(escape(contract.name), stats([
      ['Payload', `${numeric.format(contract.massKg)} kg`], ['Launch by', date(contract.deadline)],
      ['Paid in advance', usd(contract.deposit)], ['Due on delivery', usd(contract.award - contract.deposit)],
    ]) + (contract.status === 'assigned' ? hint('Launch in progress.') :
      choose + button('launch', `Start launch · ${usd(launchCost)}`, contract.id, reason, 'primary') + hint(reason)), escape(contract.client));
  }).join('') || '<p>No active contracts.</p>');
}

function productionPanel(state) {
  const rocketCards = availableVehicles(state).map(vehicle => {
    const quote = rocketQuote(state, vehicle.id);
    const bottleneck = productionBottleneck(state, vehicle);
    return card(vehicle.name, stats([
      ['Components from stock', quote.lines.reduce((sum, line) => sum + line.stock, 0)],
      ['Final assembly', `${vehicle.assembly.days} days`],
      ['Nominal bottleneck', facilities[bottleneck.facility].name],
    ]) + button('rocket', `Order rocket · ${usd(quote.cost)}`, vehicle.id, quote.reason, 'primary') + hint(quote.reason || `About ${Math.round(bottleneck.days)} days per rocket at steady production, before deliveries.`));
  }).join('');
  const running = Object.fromEntries([...new Set(Object.values(components).map(component => component.facility))].map(id => [id, 0]));
  for (const order of state.orders) for (const line of order.lines) running[components[line.type].facility] += line.ends.length;
  const orderCards = state.orders.map(order => {
    const name = order.kind === 'rocket' ? vehicles[order.type].name : components[order.type].name;
    const cancellable = !cancellationReason(order);
    const lines = order.lines.map(line => {
      const covered = order.kind === 'rocket' ? line.delivered : line.done;
      return [components[line.type].name, `${covered}/${line.total}`];
    });
    return card(`#${order.id} · ${name}`, (lines.length && order.status !== 'assembling' ? stats(lines) : '') +
      bar(order.endsAt !== undefined ? 'Assembly progress' : order.kind === 'rocket' ? 'Kit preparation' : 'Fabrication progress', `order-${order.id}`) +
      (cancellable ? `<div class="actions">${button('cancel-order', 'Cancel order', order.id)}</div>` : ''), orderStatus(state, order));
  }).join('');
  const assemblers = [...new Set(Object.values(vehicles).map(vehicle => vehicle.assembly.facility))];
  const bayRows = Object.entries(running).map(([id, n]) => [facilities[id].name, `${n}/${capacity(state, id)} bays`]);
  for (const id of assemblers) {
    bayRows.push([facilities[id].name, `${state.orders.filter(order => order.endsAt !== undefined &&
      vehicles[order.type].assembly.facility === id).length}/${capacity(state, id)} bays`]);
  }
  return rocketCards + card('Component order', `<div class="order-form">
    <label class="field">Component<select id="component-type">${Object.entries(components).map(([id, part]) =>
    `<option value="${id}">${part.name}</option>`).join('')}</select></label>
    <label class="field">Units<input id="component-quantity" type="number" min="1" max="${scenario.maxComponentQuantity}" value="1"></label>
    <button id="order-component" class="primary" data-action="component" type="button">Order components</button></div>
    <p id="component-quote" class="action-detail"></p>`) + card('Production bays', stats(bayRows)) +
    section('Order queue', orderCards || '<p>No queued orders.</p>');
}

function inventoryPanel(state) {
  const storage = inventory(state);
  return card('Component storage', stats([
    ['Occupied', `${storage.used} / ${storage.limit} units`], ['Booked for production', `${storage.booked} units`],
    ['Free', `${storage.limit - storage.used - storage.booked} units`],
  ])) + Object.entries(components).map(([id, part]) => card(part.name, stats([
    ['Available', storage.available[id] ?? 0], ['Reserved or in production', storage.reserved[id] ?? 0],
    ['Space per component', `${part.units} units`],
  ]))).join('') + section('Road shipments', state.transports.map(move => {
    const vehicle = state.fleet.find(item => item.id === move.vehicleId);
    const name = vehicle ? vehicles[vehicle.type].name :
      move.items.map(item => `${item.count} × ${components[item.type].name}`).join(', ');
    return card(name, bar('Delivery', `cargo-${move.id}`), `${facilities[move.from].name} → ${facilities[move.to].name}`);
  }).join('') || '<p>No cargo in transit.</p>');
}

function fleetPanel(state) {
  const names = { assembled: 'Waiting at assembly', transport: 'En route to integration', ready: 'Flight-ready at integration', assigned: 'Assigned to launch' };
  return card('Rocket capacity', stats([
    ['Storage and assembly bookings', `${state.fleet.filter(item => item.status !== 'assigned').length +
      state.orders.filter(order => order.endsAt !== undefined).length} / ${fleetCapacity(state)}`],
    ['Integration bays booked', `${state.fleet.filter(item => ['ready', 'transport'].includes(item.status)).length} / ${capacity(state, 'hif')}`],
  ])) + state.fleet.map(vehicle => card(`#${vehicle.id} · ${vehicles[vehicle.type].name}`, stats([
    ['Payload capacity', `${numeric.format(vehicles[vehicle.type].maxPayloadKg)} kg`],
  ]), names[vehicle.status])).join('') + (!state.fleet.length ? '<p>No assembled vehicles.</p>' : '') +
  `<div class="actions">${button('open', 'Open production', 'production')}</div>`;
}

function facilitiesPanel(state, options) {
  return Object.entries(complexes).map(([id, complex]) => section(complex.name, Object.entries(facilities)
    .filter(([, facility]) => facility.complex === id).map(([id, facility]) => {
      const quote = expansionQuote(state, id);
      return `<article class="card facility-card" data-facility-card="${id}" ${options.highlighted === id ? 'data-highlight' : ''}>
        <div><span class="eyebrow">${facility.code}</span><h3>${facility.name}</h3><p>${quote.capacity} ${facility.unit}</p></div>
        ${button('focus-site', 'View', id, options.canRenderWorld ? '' : '3D is unavailable.')}
        ${quote.name ? `<div class="expansion-offer"><div><strong>${quote.name}</strong>
          <small>${quote.reason || `+${quote.gain} ${facility.unit}`}</small></div>
          ${button('expand', `Build · ${usd(quote.cost)}`, id, quote.reason)}</div>` : ''}
      </article>`;
    }).join(''))).join('');
}

function missionsPanel(state, options) {
  const active = activeMission(state);
  const completed = state.missions.filter(mission => mission.status === 'complete').reverse();
  return section('Active launch', active ? card(flightCode(active.id), bar('Launch sequence', 'mission') +
    '<p data-live="mission-phase"></p>' + button('follow', options.following ? 'Stop tracking' : 'Track mission',
      '', options.canRenderWorld ? '' : '3D is unavailable.'), escape(vehicles[active.type].name)) : '<p>No mission in progress.</p>') +
    section('Mission history', completed.map(mission => {
      const contract = state.contracts.find(item => item.id === mission.contractId);
      return card(`${flightCode(mission.id)} · ${escape(contract.name)}`, stats([
        ['Completed', date(mission.completedAt)], ['Result', 'Payload delivered'],
        ['Payment on delivery', usd(contract.award - contract.deposit), 'positive'],
      ]), escape(contract.client));
    }).join('') || '<p>No completed missions.</p>');
}

function financesPanel(state) {
  const [current, ...past] = finances(state);
  const month = entry => stats([
    ['Income', usd(entry.income), 'positive'], ['Expenses', usd(entry.expenses)], ['Net', usd(entry.income - entry.expenses)],
  ]);
  return card(`Current month · ${current.date}`, month(current) +
    (cashWarning(state) ? `<p class="warning">${cashWarning(state)}</p>` : '')) +
    card('Next monthly bill', stats(fixedCosts(state).map(([label, amount]) => [label, usd(amount)]))) +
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
