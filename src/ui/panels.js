import { monthKey } from '../core/clock.js';
import { facilities } from '../data/facilities.js';
import { cues, phaseAt, sequenceSeconds, telemetry } from '../data/flight.js';
import { graphicsPresets } from '../data/graphics.js';
import { day, scenario } from '../data/scenario.js';
import { technologies } from '../data/research.js';
import { components, vehicles } from '../data/vehicles.js';
import { acceptanceReason, availableVehicles, contractDeposit, fits, installedPayload } from '../systems/contracts.js';
import { cashWarning, finances, fixedCosts, researchSurcharge } from '../systems/economy.js';
import { capacity } from '../systems/facilities.js';
import { inventory } from '../systems/inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied } from '../systems/logistics.js';
import { attemptCode, commercialWarning, flightCode, launchCost, launchReason, missionPending, missionResult, padAvailability, selectVehicles, testFlightReason, testVehicles, vehicleReady } from '../systems/missions.js';
import { orderForecast, rocketQuote } from '../systems/orders.js';
import { installedParts } from '../systems/hardware.js';
import { retrofitQuote } from '../systems/retrofits.js';
import { missionFailures, vehicleEstimate } from '../systems/reliability.js';
import { contractMultiplier } from '../systems/reputation.js';
import { researchAllocations } from '../systems/research.js';
import { rocketSerial } from '../systems/vehicle-identity.js';
import { prototypeName, prototypeStatus, researchPanel } from './research-panel.js';
import { facilitiesPanel } from './facilities-panel.js';
import { bar, button, capitalize, card, date, escape, hint, jump, numeric, section, stats, target, timeLeft, title, usd } from './panel-elements.js';
import { orderName, productionPanel } from './production-panel.js';

export const titles = {
  overview: 'Overview', contracts: 'Contracts', production: 'Production', inventory: 'Inventory', research: 'Research & Development',
  fleet: 'Fleet', facilities: 'Facilities', missions: 'Missions', finances: 'Finances', settings: 'Settings',
};
const advanceLabel = `${scenario.advanceRate * 100}% advance`;
const activeContracts = state => state.contracts.filter(item => ['accepted', 'assigned'].includes(item.status));

const readyCount = state => state.fleet.filter(vehicle => vehicleReady(state, vehicle)).length;

function overview(state) {
  const contracts = activeContracts(state);
  const next = contracts.filter(contract => contract.status === 'accepted').sort((a, b) => a.deadline - b.deadline)[0];
  const pending = state.missions.filter(missionPending);
  const orders = state.orders.filter(order => order.status !== 'cancelled');
  const warning = cashWarning(state);
  return card('Gulf Range', stats([
    ['Available capital', usd(state.cash)], ['Monthly fixed costs', usd(fixedCosts(state).reduce((sum, [, cost]) => sum + cost, 0))],
    ['Company reputation', `${state.reputation} / 100`], ['New contract values', `${(contractMultiplier(state) * 100).toFixed(1)}% of base`],
    ['Launch-ready rockets', readyCount(state)], ['Active contracts', contracts.length],
    ['Production orders', orders.length], ['Road shipments', state.transports.length],
    ['Launch pads available', padAvailability(state).filter(pad => !pad.mission && pad.readyAt <= state.minutes).length],
  ]) + (warning ? `<p class="warning">${warning}</p>${jump('finances', '', 'View finances')}` : '')) +
  section('Operations', (next ? card(escape(next.name), hint(launchReason(state, next)) +
    jump('contracts', next.id, 'Open contract'), `Launch by ${date(next.deadline)}`) : '') +
    pending.map(mission => card(flightCode(mission), jump('missions', mission.id, 'Open mission'),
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
      ${rocketSerial(vehicle.serial)} · ${vehicles[vehicle.type].name}</option>`).join('')}</select></label>` : '';
  const warning = commercialWarning(state, selected);
  return choose + (warning ? '<p class="warning">' + warning.replace(' Launch commercially anyway?', '') + '</p>' : '') + (selected ? stats([['Rocket', rocketSerial(selected.serial)], ['Estimated mission reliability', vehicleEstimate(state, selected)]]) : '') + button('launch', `Start launch · ${usd(launchCost)}`, contract.id, reason, 'primary') + hint(reason);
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
    const mission = state.missions.findLast(item => item.contractId === contract.id);
    const assigned = state.fleet.find(item => item.contractId === contract.id);
    const candidates = availableVehicles(state).map(type => ({ type, quote: rocketQuote(state, type.id) })).filter(({ type, quote }) =>
      fits({ ...type, maxPayloadKg: quote.payloadKg }, contract));
    return target('contracts', contract.id, card(escape(contract.name), stats([
      ['Status', mission && missionPending(mission) ? capitalize(mission.status) : capitalize(contract.status)],
      ['Payload', `${numeric.format(contract.massKg)} kg`], ['Launch by', date(contract.deadline)],
      ['Contract value', usd(contract.award)], ['Due on delivery', usd(contract.award - contract.deposit)],
      ['Compatible rockets ready', selectVehicles(state, contract).length],
    ]) + (contract.status === 'accepted' ? contractLaunch(state, contract, options) : '') +
    `<div class="actions">${order ? jump('production', order.id, `Order #${order.id}`) : ''}
      ${assigned ? jump('fleet', assigned.id, rocketSerial(assigned.serial)) : ''}
      ${mission ? jump('missions', mission.id, flightCode(mission) + (mission.outcome === 'abort' && !missionPending(mission) ? ' · Launch Abort' : '')) : ''}</div>` +
    (contract.status === 'accepted' && !order && !assigned ? candidates.map(({ type, quote }) =>
      `<div class="actions">${button('contract-rocket', 'Order and reserve ' + type.name, type.id + ':' + contract.id, quote.reason)}
      ${button('rocket', 'Order without reservation', type.id, quote.reason)}</div>${hint(quote.reason || usd(quote.cost))}`).join('') : ''),
    escape(contract.client)));
  }).join('') || '<p>No active contracts.</p>') + section('Available offers', offers);
}

function retrofitAction(state, kind, id) {
  const running = state.retrofits.find(job => job.kind === kind && job.target === id);
  if (running) return hint(running.endsAt ? 'Retrofit in assembly · ' + timeLeft(state, running.endsAt) :
    kind === 'vehicle' ? 'Retrofit waiting for transport or assembly' : 'Retrofit using factory capacity');
  const quote = retrofitQuote(state, kind, id);
  if (!quote.changes) return '';
  return button('retrofit', 'Upgrade to latest revision', kind + ':' + id, quote.reason) + hint(quote.reason);
}

function inventoryPanel(state) {
  const storage = inventory(state);
  return card('Component storage', stats([
    ['Occupied', `${storage.used} / ${storage.limit} units`], ['Booked for production', `${storage.booked} units`],
    ['Included prototype hardware', `${storage.prototypeUnits} units`],
    ['Free', `${storage.limit - storage.used - storage.booked} units`],
  ])) + Object.entries(components).filter(([id]) => storage.available[id] || storage.reserved[id] || !components[id].development).map(([id, part]) => card(part.name, stats([
    ['Available', storage.available[id] ?? 0], ['Reserved or in transit', storage.reserved[id] ?? 0],
    ['Space per component', `${part.units} units`],
  ]))).join('') + section('Tracked hardware', Object.keys(technologies).map(id => {
    const parts = state.prototypes.filter(part => part.technology === id && !['allocated', 'installed', 'expended'].includes(part.status));
    if (!parts.length) return '';
    const usable = parts.filter(part => part.status === 'delivered').length;
    return `<details class="record-row" id="inventory-group-${id}"><summary>${technologies[id].name} · ${usable} usable / ${parts.length} built</summary>
      ${parts.map(part => target('inventory', `prototype-${part.id}`, `<p><strong>${prototypeName(part)}</strong><br>
        ${prototypeStatus(state, part)} · ${part.location ? facilities[part.location].name : 'En route'}
        ${part.testedWith ? '<br>Stage fire configuration: ' + part.testedWith.map(id => 'PT-' + String(id).padStart(3, '0')).join(', ') : ''}</p>${retrofitAction(state, 'part', part.id)}`)).join('')}
      ${jump('research', id, 'Open research project')}</details>`;
  }).join('') || '<p>No tracked hardware in storage.</p>') +

    section('Road shipments', state.transports.map(move => {
    const vehicle = state.fleet.find(item => item.id === move.vehicleId);
    const prototype = state.prototypes.find(item => item.id === move.prototypeId);
    const testArticle = move.testId && state.prototypes.find(item => move.partIds[0] === item.id);
    const name = vehicle ? `${rocketSerial(vehicle.serial)} · ${vehicles[vehicle.type].name}` : prototype ? prototypeName(prototype) :
      testArticle ? `${move.partIds.length} × ${technologies[testArticle.technology].name} · Test transfer` :
      move.items.map(item => `${item.count} × ${components[item.type].name}`).join(', ');
    return target('inventory', move.id, card(name, bar('Delivery', `cargo-${move.id}`), `${facilities[move.from].name} → ${facilities[move.to].name}`));
  }).join('') || '<p>No cargo in transit.</p>');
}

function fleetPanel(state) {
  const names = { assembled: 'Waiting at assembly', transport: 'En route to integration', ready: 'Available at integration', assigned: 'Assigned to mission', retrofit: 'Unavailable during retrofit' };
  return card('Rocket capacity', stats([
    ['Storage and assembly bookings', `${fleetOccupied(state)} / ${fleetCapacity(state)}`],
    ['Integration bays booked', `${integrationOccupied(state)} / ${capacity(state, 'hif')}`],
  ])) + state.fleet.map(vehicle => {
    const mission = state.missions.find(item => item.vehicleId === vehicle.id && missionPending(item));
    const choices = activeContracts(state).filter(item => item.status === 'accepted' && fits({ ...vehicles[vehicle.type], maxPayloadKg: installedPayload(state, vehicle) }, item) &&
      !state.fleet.some(other => other !== vehicle && other.contractId === item.id));
    const assign = !['assigned', 'retrofit'].includes(vehicle.status) && (choices.length || vehicle.contractId) ?
      `<label class="field">Mission reservation<select id="reserve-${vehicle.id}" data-reserve="${vehicle.id}">
        <option value="">Unreserved</option>${choices.map(contract =>
          `<option value="${contract.id}" ${vehicle.contractId === contract.id ? 'selected' : ''}>${escape(contract.name)} · #${contract.id}</option>`).join('')}
      </select></label>` : '';
    return target('fleet', vehicle.id, card(`${rocketSerial(vehicle.serial)} · ${vehicles[vehicle.type].name}`, stats([
      ['Payload capacity', `${numeric.format(installedPayload(state, vehicle))} kg`],
      ['Integration revision', vehicle.revision],
      ['Estimated mission reliability', vehicleEstimate(state, vehicle)],
      ...(vehicle.readyAt > state.minutes ? [['Post-abort inspection', timeLeft(state, vehicle.readyAt)]] : []),
    ]) + assign + `<details id="configuration-${vehicle.id}"><summary>Installed components</summary>${stats(
      Object.entries(installedParts(state, vehicle).reduce((groups, part) => {
        const name = components[part.component].name + ' · Rev. ' + part.revision;
        groups[name] = (groups[name] ?? 0) + 1;
        return groups;
      }, {})).map(([name, count]) => [name, count]))}</details>${retrofitAction(state, 'vehicle', vehicle.id)}
      <div class="actions">${mission ? jump('missions', mission.id, flightCode(mission)) : ''}
      ${vehicle.contractId ? jump('contracts', vehicle.contractId, 'Reserved contract') : ''}</div>`, vehicle.status === 'ready' && vehicle.contractId ? 'Reserved at integration' : names[vehicle.status]));
  }).join('') + state.orders.filter(order => order.kind === 'rocket' && order.status !== 'cancelled').map(order =>
    card(`Order #${order.id} · ${orderName(order)}`, jump('production', order.id, 'View production'), orderForecast(state, order).status)).join('');
}

export const missionsPerPage = 25;
export const missionHistory = state => state.missions.filter(mission => !missionPending(mission)).sort((a, b) => b.completedAt - a.completedAt || b.id - a.id);

function testFlightPanel(state, options) {
  const ready = testVehicles(state);
  const selected = ready.find(vehicle => vehicle.id === options.testVehicle) ?? ready[0];
  const reason = testFlightReason(state, selected?.id);
  return target('missions', 'test-flight', card('Dedicated flight test',
    (ready.length > 1 ? `<label class="field">Test vehicle<select id="test-vehicle">${ready.map(vehicle =>
      `<option value="${vehicle.id}" ${vehicle === selected ? 'selected' : ''}>${rocketSerial(vehicle.serial)} · ${vehicles[vehicle.type].name}</option>`).join('')}</select></label>` : '') +
    stats([
      ['Vehicle', selected ? `${rocketSerial(selected.serial)} · ${vehicles[selected.type].name}` : 'None ready and uncommitted'],
      ['Estimated mission reliability', selected ? vehicleEstimate(state, selected) : '—'],
      ['Launch cost', usd(launchCost)],
      ['Infrastructure', `${padAvailability(state).filter(pad => !pad.mission && pad.readyAt <= state.minutes).length} pads ready`],
      ['Preparation', 'Integration, rollout and automatic propellant supply'],
      ['Engineering benefit', selected && state.flightTested[selected.type] ? 'Flight data for future reliability revisions.' : 'The first successful test improves future reliability revisions.'],
      ['Flight economics', 'The test consumes the rocket and earns no contract revenue.'],
    ]) + button('test-flight', 'Prepare test flight', selected?.id ?? '', reason, 'primary') + hint(reason)));
}

function missionsPanel(state, options) {
  const { missionView, missionPage } = options;
  const tabs = `<nav class="rd-tabs" aria-label="Missions sections">${Object.entries({ active: 'Active & scheduling', history: 'Flight history' }).map(([id, label]) =>
    `<button type="button" data-action="mission-view" data-value="${id}" aria-pressed="${missionView === id}">${label}</button>`).join('')}</nav>`;
  if (missionView === 'history') {
    const entries = missionHistory(state);
    const page = Math.min(missionPage, Math.max(0, Math.ceil(entries.length / missionsPerPage) - 1));
    const offset = page * missionsPerPage;
    const controls = entries.length > missionsPerPage ? `<div class="actions">
      ${button('mission-page', 'Newer', page - 1, page === 0 ? 'First page' : '')}
      <span>${offset + 1}–${Math.min(offset + missionsPerPage, entries.length)} of ${entries.length}</span>
      ${button('mission-page', 'Older', page + 1, offset + missionsPerPage >= entries.length ? 'Last page' : '')}</div>` : '';
    return tabs + section('Flight history', controls + (entries.slice(offset, offset + missionsPerPage).map(mission => {
      const contract = state.contracts.find(item => item.id === mission.contractId);
      const label = mission.testFlight ? 'Dedicated flight test' : escape(contract.name);
      const result = missionResult(mission);
      return target('missions', mission.id, `<details class="record-row" id="flight-${mission.id}"><summary>
        <strong>${flightCode(mission)} · ${label}</strong>
        <span>${date(mission.completedAt)} · ${rocketSerial(mission.vehicleSerial)} · ${vehicles[mission.type].name} · ${result}</span></summary>
        ${stats([
          ['Attempt', attemptCode(mission.attempt)], ['Result', mission.cause ? missionFailures[mission.cause].name : result],
          ...(mission.outcome === 'abort' ? [['Vehicle and payload', mission.testFlight ? 'Vehicle retained' : 'Both retained for retry']] : []),
          ['Engineering benefit', mission.outcome === 'abort' ? 'No flight data' : !mission.experience?.reduction ? 'Historical record' :
            (100 * mission.experience.reduction).toFixed(0) + '% reduction parameter · ' + mission.experience.improved.length + ' technology revisions'],
          ['Payment on delivery', usd(contract && mission.outcome === 'success' ? contract.award - contract.deposit : 0)],
          ...(contract ? [['Customer', escape(contract.client)]] : []),
        ])}</details>`);
    }).join('') || '<p>No completed attempts.</p>'));
  }
  const queue = state.contracts.filter(contract => contract.status === 'accepted');
  return tabs + section('Active missions', state.missions.filter(missionPending).map(mission => {
    const contract = state.contracts.find(item => item.id === mission.contractId);
    return target('missions', mission.id, card(`${flightCode(mission)}${mission.testFlight ? ' · Flight test' : ''}`, stats([
      ['Rocket', jump('fleet', mission.vehicleId, `${rocketSerial(mission.vehicleSerial)} · ${vehicles[mission.type].name}`)],
      ['Estimated mission reliability', vehicleEstimate(state, { ...mission, revision: mission.vehicleRevision })],
      ['Assignment', contract ? jump('contracts', contract.id, escape(contract.name)) : 'Dedicated flight test'],
    ]) + (mission.status === 'preparing' ?
      '<p>Integration in progress · <span data-live="prepare-' + mission.id + '"></span></p>' :
      bar('Launch sequence', `mission-${mission.id}`) + `<p data-live="mission-${mission.id}-phase"></p>` +
      button('follow', options.following === mission.id ? 'Stop tracking' : 'Track mission', mission.id, options.canRenderWorld ? '' : '3D is unavailable.')),
    mission.status === 'preparing' ? 'Preparing' : 'Launch sequence'));
  }).join('') || '<p>No mission in progress.</p>') +
    section('Schedule launch', queue.map(contract => target('missions', `contract-${contract.id}`, card(escape(contract.name),
      contractLaunch(state, contract, options) + `<div class="actions">${jump('contracts', contract.id, 'Open contract')}</div>`))).join('') ||
      jump('contracts', '', 'View contracts')) + testFlightPanel(state, options);
}

export function visibleMissionPhase(mission) {
  if (mission.cause && mission.elapsed >= missionFailures[mission.cause].time) return { label: missionFailures[mission.cause].name };
  if (mission.outcome === 'abort' && mission.elapsed >= cues.liftoff - 1) return { label: 'Launch abort · shutdown' };
  return phaseAt(mission.elapsed);
}

function financesPanel(state) {
  const [current, ...past] = finances(state);
  const month = entry => stats([
    ['Income', usd(entry.income), 'positive'], ['Expenses', usd(entry.expenses)], ['Net', usd(entry.income - entry.expenses)],
  ]);
  const categories = { Contracts: 0, Production: 0, Launches: 0, Investments: 0, 'Fixed costs': 0, 'R&D operations': 0, 'R&D prototypes': 0, 'Ground test operations': 0 };
  const names = Object.values(facilities).flatMap(({ name, legacyName }) =>
    legacyName ? [name + ' ·', legacyName + ' ·'] : [name + ' ·']);
  for (const entry of state.ledger) {
    if (monthKey(entry.minutes) !== current.date) continue;
    if (entry.label.startsWith('Contract ')) categories.Contracts += entry.amount;
    else if (/^R&D · (test|repair|inspection) #/.test(entry.label)) categories['Ground test operations'] += entry.amount;
    else if (entry.label.startsWith('R&D ·')) categories['R&D operations'] += entry.amount;
    else if (entry.label.startsWith('Order #') && entry.label.includes(' · R&D · ')) categories['R&D prototypes'] += entry.amount;
    else if (entry.label.startsWith('Order #')) categories.Production += entry.amount;
    else if (/^(ATT|II)-/.test(entry.label)) categories.Launches += entry.amount;
    else if (entry.label === 'Personnel' || entry.label === 'Maintenance') categories['Fixed costs'] += entry.amount;
    else if (names.some(name => entry.label.startsWith(name))) categories.Investments += entry.amount;
  }
  const researchActive = new Set(researchAllocations(state).map(job => job.department));
  const expansionCosts = state.expansions.reduce((sum, site) => sum + site.monthly, 0);
  return card(`Current month · ${current.date}`, month(current) +
    stats(Object.entries(categories).filter(([, amount]) => amount).map(([label, amount]) => [label, usd(amount)])) +
    (cashWarning(state) ? `<p class="warning">${cashWarning(state)}</p>` : '')) +
    card('Next monthly bill', stats([
      ...fixedCosts(state).map(([label, amount]) => [label, usd(amount)]),
      ...researchSurcharge(state, researchActive).map(([name, amount]) => [`${name} · active cost estimate`, usd(amount)]),
      ['Included expansion costs', usd(expansionCosts)],
    ]) + jump('research', '', 'View R&D')) +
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
  fleet: fleetPanel, facilities: facilitiesPanel, research: researchPanel, missions: missionsPanel, finances: financesPanel, settings: settingsPanel };
export const renderPanel = (tab, state, options) => (tab === 'research' ?
  `<header class="panel-heading rd-heading"><h2>${titles[tab]}</h2>${button('rd-width', options.researchWide ? 'Compact view' : 'Expand view')}</header>` :
  title(titles[tab])) + panels[tab](state, options);

export function renderTelemetry(mission) {
  const failure = missionFailures[mission.cause];
  let trackTime = failure ? Math.min(failure.time, mission.elapsed) : mission.elapsed;
  if (mission.cause === 'insertion' && mission.elapsed > cues.orbit) {
    trackTime = cues.orbit + (trackTime - cues.orbit) * .63;
  }
  const data = telemetry(trackTime);
  const remaining = Math.max(0, (mission.testFlight ? cues.deployment : sequenceSeconds) - mission.elapsed);
  const phase = visibleMissionPhase(mission);
  const next = mission.testFlight && phase.id === 'seco' ? 'Flight test completion' : phase.end ? phaseAt(phase.end).label : 'Result';
  const clockSeconds = telemetry(mission.elapsed).clock;
  const sign = clockSeconds < 0 ? '−' : '+';
  const clock = Math.floor(Math.abs(clockSeconds));
  return `<p class="eyebrow">${flightCode(mission) + (mission.testFlight ? ' · Flight test' : '')} · T${sign}${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}</p>
    <strong>${phase.label}</strong>${stats([['Altitude', `${data.altitude.toFixed(1)} km`], ['Speed', `${numeric.format(Math.round(data.speed))} m/s`],
      ['Next', next]])}
    <progress max="${mission.testFlight ? cues.deployment : sequenceSeconds}" value="${mission.elapsed}" aria-label="Mission progress"></progress>
    <p class="eyebrow">${Math.ceil(remaining)} s remaining</p>`;
}
