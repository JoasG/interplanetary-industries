import { directions } from '../data/development.js';
import { generations, groundTests, technologies } from '../data/research.js';
import { day } from '../data/scenario.js';
import { developmentChargeRates, developmentName, developmentOptions, potential, potentialLabel, proposedChanges, remainingBudget,
  validationType } from '../systems/development.js';
import { testName, validationQuote } from '../systems/ground-testing.js';
import { orderForecast } from '../systems/orders.js';
import { priorities } from '../systems/production.js';
import { componentTerms } from '../systems/revisions.js';
import { bar, button, capitalize, card, hint, jump, section, stats, target, usd } from './panel-elements.js';

const phases = { next: 'Next cycle', engineering: 'Engineering', hardware: 'Preparing hardware', validation: 'Awaiting validation',
  testing: 'Physical validation and service', analysis: 'Analyzing validation', refinement: 'Refining the design', complete: 'Technical limit reached' };
const percent = value => (value * 100).toFixed(2) + '%';
const millionInput = (id, label) => `<label class="field">${label}<input type="number" id="${id}" min="0" step="0.01" inputmode="decimal"></label>`;
const money = amount => amount === Infinity ? 'Unlimited' : usd(amount);

export const generationStatus = (state, id) => state.archived.includes(id) ? 'Archived' :
  state.flightTested[id] ? 'Successfully flight-tested' :
    state.revisions[generations[id].integration]?.some(revision => revision.maturity === 'qualified') ? 'Qualified' : 'Under development';

export function startDevelopmentPanel(state, type) {
  const options = developmentOptions(state, type);
  const projects = state.development.filter(project => project.technology === type);
  if (!options.length && !projects.length) return '';
  return section('Continuous development', projects.map(project => jump('research', 'development-' + project.id,
    developmentName(project) + ' · ' + phases[project.phase])).join('') +
    (options.length ? millionInput('new-rd-budget', 'Authorized budget ($M, optional)') + '<div class="actions">' +
      options.map(direction => button('development-start', 'Start ' + directions[direction].name, type + ':' + direction)).join('') + '</div>' : ''));
}

function improvement(state, project) {
  const before = componentTerms(state, project.technology);
  const after = proposedChanges(state, project);
  if (project.direction === 'reliability') {
    return percent(before.reliability) + (after.reliability ? ' → ' + percent(after.reliability) : '');
  }
  if (project.direction === 'performance') {
    return '+' + percent(before.performance) + (after.performance ? ' → +' + percent(after.performance) : '') + ' component performance';
  }
  return usd(before.unitCost) + (after.unitCost ? ' → ' + usd(after.unitCost) : '') +
    ' · ' + before.bayDays.toFixed(1) + (after.bayDays ? ' → ' + after.bayDays.toFixed(1) : '') + ' bay-days';
}

export function developmentProjectsPanel(state) {
  if (!state.development.length) return '';
  return section('Continuous development', state.development.map(project => {
    const { id } = project;
    const complete = project.phase === 'complete';
    const physical = project.direction !== 'manufacturing';
    const quote = physical ? validationQuote(state, project) : {};
    const test = physical ? groundTests[validationType(project)] : null;
    const last = state.groundTests.findLast(item => item.developmentId === id && item.phase === 'complete');
    const budget = remainingBudget(project);
    const low = budget !== Infinity && !complete && budget <= Math.max(100_000, project.budget * .15, quote.totalReserved ?? 0);
    return target('research', 'development-' + id, card(technologies[project.technology].name + ' · ' + developmentName(project),
      stats([
        ['Development potential', potentialLabel(potential(state, project.technology, project.direction))],
        [complete ? 'Current revision values' : 'Current → expected after cycle', improvement(state, project)],
        ['Cycle', complete ? project.cycles + ' released' : Math.max(project.cycle, project.cycles + 1) + ' · ' + project.cycles + ' released'],
        ['Phase estimate', `<span data-live="dev-eta-${id}"></span>`],
        ...(last ? [['Latest validation', testName[last.result]]] : []),
      ]) + (project.totalWork && project.remaining > 0 ? bar('Engineering progress', 'dev-progress-' + id) : '') +
      (project.paused ? `<p class="warning">${project.paused}</p>` : hint(project.blocked)) +
      (complete ? hint('Development has reached its current technical limit.') :
        `<label class="field">Priority <select id="dev-priority-${id}" data-development-priority="${id}">${Object.keys(priorities).map(level =>
          `<option value="${level}" ${level === project.priority ? 'selected' : ''}>${capitalize(level)}</option>`).join('')}</select></label>`) +
      (physical && project.phase === 'validation' ?
        stats([['Required validation', test.name], ['Purpose', test.purpose + ' A successful test releases this improvement after analysis.'],
          ['Available hardware', (quote.hardware?.length ?? 0) + (quote.part ? ' · PT-' + String(quote.part.id).padStart(3, '0') : '')],
          ['Test cost', usd(quote.cost ?? 0) + (quote.reserve ? ' · up to ' + usd(quote.reserve) + ' reserved for service' : '')],
          ...Object.entries(quote.odds).map(([outcome, odds]) => [testName[outcome] + ' estimate', odds.toFixed(1) + '%'])]) +
        button('development-test', 'Start validation test', id, quote.reason, 'primary') + hint(quote.reason) : '') +
      (project.phase === 'testing' ? jump('research', 'testing', 'View active validation') : '') +
      stats([
        ['Authorized budget', money(project.budget ?? Infinity)],
        ['Spent / remaining', `<span data-live="dev-budget-${id}"></span>`],
        ['Estimated engineering spend', `<span data-live="dev-rate-${id}"></span>`],
        ['Estimated engineering funded', `<span data-live="dev-funded-${id}"></span>`],
      ]) + (low ? '<p class="warning">Remaining budget is low.</p>' : '') +
      (!complete ? `<div class="actions">${button('development-toggle', project.paused ? 'Resume project' : 'Pause project', id)}
        ${[1, 5, 10].map(amount => button('development-budget', '+$' + amount + 'M', id + ':' + amount)).join('')}</div>
        <div class="actions">${millionInput('development-budget-' + id, 'Add budget ($M)')}
        ${button('development-budget', 'Add custom amount', id)}
        ${project.budget === null ? '' : button('development-unlimited', 'Run without limit', id)}</div>
        <p class="footnote">Engineering estimates depend on shared capacity. Hardware, tests and repairs vary by cycle.</p>` : ''),
      phases[project.phase]));
  }).join(''));
}

export function updateDevelopmentProjects(state, allocations, progress, write) {
  const rates = new Map(developmentChargeRates(state, allocations).map(({ project, perMinute }) => [project.id, perMinute]));
  const jobs = new Map(allocations.filter(job => job.continuous).map(job => [job.project.id, job]));
  for (const project of state.development) {
    const { id } = project;
    const rate = rates.get(id);
    const job = jobs.get(id);
    const budget = remainingBudget(project);
    const test = state.groundTests.find(item => item.developmentId === id && item.phase !== 'complete');
    const order = project.phase === 'hardware' ? state.orders.find(item => item.developmentId === id) : undefined;
    const delivery = project.phase === 'hardware' ? state.transports.find(move => state.prototypes.some(part =>
      part.id === move.prototypeId && part.component === project.technology)) : undefined;
    const forecast = order ? orderForecast(state, order) : undefined;
    const eta = job ? 'About ' + Math.max(1, Math.ceil(project.remaining / job.rate / day)) + ' game days' :
      test?.until > state.minutes ? 'About ' + Math.ceil((test.until - state.minutes) / day) + ' game days' :
      forecast?.days !== undefined ? 'About ' + Math.ceil(forecast.days) + ' game days to fabricate' :
      delivery ? 'Hardware arrives in about ' + Math.ceil(delivery.duration - delivery.elapsed) + 's' :
      project.phase === 'validation' ? 'Start validation when ready' : phases[project.phase];
    write('dev-eta-' + id, project.paused || eta);
    write('dev-budget-' + id, usd(project.spent) + ' spent · ' + money(budget) + ' remaining' +
      (test?.serviceReserve ? ' · ' + usd(test.serviceReserve) + ' reserved' : ''));
    write('dev-rate-' + id, rate ? usd(rate * day * 30) + ' per 30 days' : '—');
    write('dev-funded-' + id, budget === Infinity ? 'Unlimited' : rate ? Math.floor(budget / rate / day) + ' game days at current allocation' : '—');
    if (project.remaining && project.totalWork) {
      const fraction = Math.max(0, 1 - project.remaining / project.totalWork);
      progress('dev-progress-' + id, fraction, Math.floor(fraction * 100) + '%');
    }
  }
}
