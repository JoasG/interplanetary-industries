import { facilities } from '../data/facilities.js';
import { technologies } from '../data/research.js';
import { scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { availableVehicles } from '../systems/contracts.js';
import { cancellationReason, manufacturingAvailable, orderForecast, productionBottleneck, rocketQuote } from '../systems/orders.js';
import { generationStatus } from './development-panel.js';
import { factoryAllocations, priorities } from '../systems/production.js';
import { bar, button, capitalize, card, hint, jump, section, stats, target, usd } from './panel-elements.js';

export const orderName = order => order.kind === 'rocket' ? vehicles[order.type].name :
  `${order.lines[0].total} × ${order.kind === 'prototype' ? technologies[order.technology].name : components[order.type].name}`;

export function forecastText(forecast) {
  if (forecast.seconds !== undefined) return `Parts arrive in about ${Math.ceil(forecast.seconds)}s · ${forecast.assemblyDays} game days of assembly once a bay is free`;
  return forecast.days === undefined ? 'Awaiting availability' : `About ${Math.max(1, Math.ceil(forecast.days))} game days`;
}

export function productionPanel(state, { productionView }) {
  const views = `<div class="actions">${button('production-view', 'Active Orders', 'active', '', productionView === 'active' ? 'primary' : 'secondary')}
    ${button('production-view', 'New Order', 'new', '', productionView === 'new' ? 'primary' : 'secondary')}</div>`;
  if (productionView === 'new') {
    const rocketCards = availableVehicles(state).map(vehicle => {
      const quote = rocketQuote(state, vehicle.id);
      const bottleneck = productionBottleneck(state, vehicle);
      return card(vehicle.name, stats([
        ['Generation', generationStatus(state, vehicle.id)],
        ['Estimated payload', quote.payloadKg.toLocaleString('en-US') + ' kg to LEO'],
        ['Components from stock', quote.lines.reduce((sum, line) => sum + line.stock, 0)],
        ['Final assembly', `${vehicle.assembly.days * efficiency(state, vehicle.assembly.facility)} days`],
        ['Steady production bottleneck', facilities[bottleneck.facility].name],
      ]) + button('rocket', `Order rocket · ${usd(quote.cost)}`, vehicle.id, quote.reason, 'primary') + hint(quote.reason));
    }).join('');
    return views + section('Complete rocket', rocketCards || '<p>No active qualified generation.</p>') + section('Individual components', `<div class="order-form">
      <label class="field">Component<select id="component-type">${Object.entries(components).filter(([id]) => manufacturingAvailable(state, id)).map(([id, part]) =>
      `<option value="${id}">${part.name}</option>`).join('')}</select></label>
      <label class="field">Units<input id="component-quantity" type="number" min="1" max="${scenario.maxComponentQuantity}" value="1"></label>
      <button id="order-component" class="primary" data-action="component" type="button">Order component</button></div>
      <p id="component-quote" class="action-detail"></p>`);
  }

  const allocations = factoryAllocations(state);
  const cards = state.orders.map(order => {
    const forecast = orderForecast(state, order, allocations);
    const moves = state.transports.filter(move => move.orderId === order.id);
    const prototype = order.kind === 'prototype';
    const lines = order.lines.map(line => {
      const moving = moves.reduce((sum, move) => sum + (move.items.find(item => item.type === line.type)?.count ?? 0), 0);
      return [order.kind === 'prototype' ? technologies[order.technology].name : components[line.type].name, `${line.total} needed · ${line.done} made${order.kind === 'rocket' ?
        ` · ${line.delivered} reserved on site · ${moving} in transit` : ''} · ${line.work.length} fabricating`];
    });
    const priority = order.status === 'cancelled' ? '' : `<label class="field">Priority
      <select id="priority-${order.id}" data-priority="${order.id}">${Object.keys(priorities).map(id =>
        `<option value="${id}" ${id === order.priority ? 'selected' : ''}>${capitalize(id)}</option>`).join('')}</select></label>`;
    return target('production', order.id, card(`#${order.id} · ${orderName(order)}`, priority +
      bar(order.endsAt !== undefined ? 'Assembly progress' : order.kind === 'rocket' ? 'Kit preparation' : 'Fabrication progress', `order-${order.id}`) +
      stats([['Estimated completion', `<span data-live="estimate-${order.id}"></span>`],
        ...(prototype ? [['Design revision', order.revision], ['Design status', state.revisions[order.technology][order.revision - 1].maturity], ['Manufacturing cost per article', usd(order.unitCost)]] : [])]) +
      hint(forecast.note || (forecast.fabrication && order.kind === 'rocket' ? 'At current workloads, before transport and assembly queues.' : '')) +
      (lines.length ? `<details id="parts-${order.id}"><summary>Component details</summary>${stats(lines)}</details>` : '') +
      `<div class="actions">${forecast.facility ? jump('facilities', forecast.facility, facilities[forecast.facility].name) : ''}
        ${forecast.panel ? jump(forecast.panel, moves[0]?.id, 'View transport') : ''}
        ${order.kind === 'prototype' ? jump('research', order.developmentId ? 'development-' + order.developmentId : order.technology, 'Open research project') : ''}
        ${order.contractId ? jump('contracts', order.contractId, 'Linked contract') : ''}
        ${!cancellationReason(order) ? button('cancel-order', 'Cancel order', order.id) : ''}</div>`,
      `${order.kind === 'rocket' ? 'Rocket order' : order.kind === 'prototype' ? 'Development component order' : 'Component order'} · ${forecast.status}`));
  }).join('');
  return views + section('Active Orders', cards || '<p>No active orders.</p>');
}
