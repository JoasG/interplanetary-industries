import { facilities } from '../data/facilities.js';
import { researchDepartments } from '../data/research.js';
import { scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { capacity, efficiencyQuote, expansionQuote } from '../systems/facilities.js';
import { fleetCapacity } from '../systems/logistics.js';
import { flightCode, fuelAvailability, operationDays, padAvailability } from '../systems/missions.js';
import { rocketSerial } from '../systems/vehicle-identity.js';
import { researchAllocations } from '../systems/research.js';
import { factoryAllocations } from '../systems/production.js';
import { complexes } from '../worlds/earth-layout.js';
import { button, capitalize, card, hint, jump, numeric, section, stats, timeLeft, usd } from './panel-elements.js';

const complexNames = { works: 'Production', coast: 'Launch', range: 'Testing' };

export function facilitiesPanel(state, { highlighted, facilityComplex, canRenderWorld }) {
  const facility = facilities[highlighted];
  const complex = facility?.complex ?? facilityComplex;
  const breadcrumbs = `<div class="actions">${button('facility-complex', 'Gulf Range')}
    ${complex && facility ? button('facility-complex', complexNames[complex], complex) : ''}</div>`;
  if (!complex) return card('Gulf Range', `<div class="actions">${Object.keys(complexes).map(id =>
    button('facility-complex', complexNames[id], id)).join('')}</div>`);
  if (!facility) return breadcrumbs + section(complexNames[complex], Object.entries(facilities)
    .filter(([, item]) => item.complex === complex && item.kind !== 'department').map(([id, item]) =>
      card(item.name, jump('facilities', id, 'Open facility'), item.kind === 'research' ? 'Engine and Structures Development' : `${capacity(state, id)} ${item.unit}`)).join(''));

  const id = highlighted;
  const physical = expansionQuote(state, id);
  const internal = efficiencyQuote(state, id);
  const assembly = Object.values(vehicles).find(vehicle => vehicle.assembly.facility === id)?.assembly;
  const department = researchDepartments[id];
  const factory = Object.values(components).some(part => part.facility === id);
  const duration = assembly?.days ?? operationDays[id];
  const durationLabel = { assembly: 'Assembly duration', pad1: 'Turnaround', hif: 'Integration preparation', launch_tanks: 'Propellant resupply' }[id];
  const metric = factor => duration ? `${numeric.format(duration * factor)} days` :
    `${numeric.format(capacity(state, id) / factor)} ${department ? 'base research capacity' : 'base bays of throughput'}`;
  const capValue = value => id === 'warehouse' ? `${value * scenario.storagePerBay} storage units` :
    `${value} ${value === 1 && facility.unit === 'test positions' ? 'test position' : facility.unit}`;
  const factJobs = factoryAllocations(state).filter(job => job.facility === id);
  const assemblyJobs = state.orders.filter(order => order.endsAt !== undefined && vehicles[order.type].assembly.facility === id);
  const activity = factory ? factJobs.map(({ order, share }) => [
    `${capitalize(order.priority)} · ${Math.round(share * 100)}% of capacity`, jump('production', order.id, `Order #${order.id}`),
  ]) : assembly ? assemblyJobs.map(order => ['Assembling', jump('production', order.id, `Order #${order.id}`)]) :
    id === 'pad1' ? padAvailability(state).map(pad => [`Launch Pad ${pad.index + 1}`,
      pad.mission ? jump('missions', pad.mission.id, flightCode(pad.mission.id)) : timeLeft(state, pad.readyAt)]) :
    id === 'hif' ? state.fleet.filter(vehicle => ['ready', 'transport'].includes(vehicle.status)).map(vehicle =>
      [vehicle.status === 'ready' ? 'At integration' : 'En route', jump('fleet', vehicle.id, rocketSerial(vehicle.serial))]).concat(
      state.missions.filter(mission => mission.status === 'preparing').map(mission =>
        [`Preparing · ${timeLeft(state, mission.prepareUntil)}`, jump('missions', mission.id, flightCode(mission.id))])) :
    department ? researchAllocations(state).filter(job => job.department === id).map(job => [
      `${capitalize(job.priority)} · ${Math.round(job.share * 100)}% of capacity`, jump('research', job.id, 'View project'),
    ]) : id === 'launch_tanks' ? [['Resupply status', fuelAvailability(state).some(slot => slot.readyAt <= state.minutes) ?
      'Available for launch' : timeLeft(state, Math.min(...fuelAvailability(state).map(slot => slot.readyAt)))]] : [];

  if (facility.kind === 'research') return breadcrumbs + card(facility.name, stats(Object.entries(researchDepartments)
    .map(([key, item]) => [item.name, jump('facilities', key, 'Open department')])) +
    button('focus-site', 'View in 3D', id, canRenderWorld ? '' : '3D is unavailable.'), facility.code);

  return breadcrumbs + card(facility.name, stats([
    ['Capacity', capValue(physical.capacity)], ...(duration || factory || department ? [[durationLabel ?? 'Throughput', metric(efficiency(state, id))]] : []),
    ...(department ? [['Operating cost · idle', usd(department.fixedMonthly)], ['Operating cost · active', usd(department.activeMonthly)]] : []),
  ]) + button('focus-site', 'View in 3D', id, canRenderWorld ? '' : '3D is unavailable.'), `${facility.code ?? 'RD-01'} · ${facility.complex === 'range' ? 'Test Complex' : 'Operational'}`) +
    section('Upgrades', (internal ? card(internal.name, stats([
      [durationLabel ?? 'Throughput', `${metric(internal.current)} → ${metric(internal.next)}`],
      ['Additional monthly cost', usd(0)],
    ]) + button('efficiency', `Upgrade · ${usd(internal.cost)}`, id, internal.reason) + hint(internal.reason), 'Efficiency upgrade · Internal') : '') +
    (physical.site ? card(physical.name, stats([
      ['Capacity', `${capValue(physical.capacity)} → ${capValue(physical.capacity + physical.gain)}`],
      ...(id === 'launch_tanks' ? [['Launch cadence', '+1 launch before resupply is needed']] :
        id === 'hif' ? [['Fleet capacity', `${fleetCapacity(state)} → ${fleetCapacity(state) + physical.gain} rockets`]] : []),
      ['Additional monthly cost', usd(physical.monthly)],
    ]) + button('expand', `Build · ${usd(physical.cost)}`, id, physical.reason) + hint(physical.reason), physical.site.internal ? 'Capacity expansion · Internal lab' : 'Capacity expansion · Physical') : '') +
    (!physical.site && !internal ? '<p>No upgrades available.</p>' : '')) +
    (activity.length ? section('Activity', stats(activity)) : '');
}
