import { facilities } from '../data/facilities.js';
import { generations, groundTests, researchDepartments, technologies, testStands } from '../data/research.js';
import { day } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { researchMonthlyRate } from '../systems/economy.js';
import { orderForecast, orderProgress, prototypeQuote } from '../systems/orders.js';
import { vehicleEstimate } from '../systems/reliability.js';
import { generationStatus, startDevelopmentPanel, developmentProjectsPanel, updateDevelopmentProjects } from './development-panel.js';
import { priorities } from '../systems/production.js';
import { capacity } from '../systems/facilities.js';
import { engineKit, partReady, standSchedule, testName, testPending, testProgress, testQuote, testSeconds } from '../systems/ground-testing.js';
import { partEligible, partReliability, partStatus, qualified, reliabilityRange, researchAllocations, researchRequirements, researchStatus } from '../systems/research.js';
import { bar, button, capitalize, card, date, hint, jump, section, stats, target, usd } from './panel-elements.js';

const art = {
  engine: '<path class="metal" d="M37 9h22v12l-4 7 11 22H30l11-22-4-7z"/><path d="M29 10h8m22 3h7v13h-8M38 43h20M40 23h16"/><circle cx="45" cy="15" r="3"/>',
  vacuum: '<path class="metal" d="M39 6h18v13l7 14 15 18H17l15-18 7-14z"/><path d="M19 48h58M27 40h42M39 20h18M57 9h8v13h-7"/><path class="light" d="M44 24l-9 19m17-19 9 19"/>',
  first: '<path class="metal" d="M12 20l5-4h62l6 4v16l-6 4H17l-5-4z"/><path d="M23 16v24m7-24v24m36-24v24m9-24v24M11 23H6v10h5"/><path class="light" d="M31 24h34m-34 7h34"/>',
  second: '<path class="metal" d="M25 21l8-5h32l7 5v14l-7 5H33l-8-5z"/><path d="M33 16v24m28-24v24m6-22v20M24 24l-8-4v16l8-4"/><path class="light" d="M36 24h23m-23 7h23"/>',
  fairing: '<path class="metal" d="M34 48V26c0-9 7-16 14-21 7 5 14 12 14 21v22z"/><path d="M48 9v38m-14-13h28m-28 9h28"/><path class="light" d="M39 28c0-7 3-11 6-14m12 14c0-7-3-11-6-14"/>',
  integration: '<path class="metal" d="M42 14l6-9 6 9v35H42z"/><path d="M42 22h12m-12 8h12M31 13v36h34V13M31 19h11m12 0h11m-34 8h11m12 0h11m-34 8h11m12 0h11M27 49h42"/><path class="light" d="M31 19l11 8-11 8 11 8m23-24-11 8 11 8-11 8"/>',
  vehicle: '<path class="metal" d="M43 14l5-10 5 10 2 7-2 6v20H43V27l-2-6z"/><path d="M43 29h10m-10 4h10m-10 14-2 4h14l-2-4"/><path class="light" d="M30 46V18m36 28V18M27 22l3-4 3 4m30 0 3-4 3 4"/>',
};
const statusTone = status => ({
  Qualified: 'qualified', Available: 'available', Locked: 'locked', Paused: 'paused', 'Ready for testing': 'waiting', 'Hardware available to order': 'waiting',
}[status] ?? 'working');
const drawing = id => `<svg class="rd-drawing" viewBox="0 0 96 56" aria-hidden="true">${art[id]}</svg>`;
const statusLabel = (label, key) => `<span class="rd-status ${statusTone(label)}" ${key ? `data-live="${key}"` : ''}>${label}</span>`;
export const prototypeName = part => `PT-${String(part.id).padStart(3, '0')} · ${technologies[part.technology].name}`;
export const prototypeStatus = (state, part) => [
  `Rev. ${part.revision}`, partEligible(state, part) ? 'Qualified hardware' : 'Development hardware',
  reliabilityRange(partReliability(state, part), state.research[part.technology]?.data, part.id), partStatus(part),
  ...(part.testDevelopment === undefined ? [] : ['Ground-test setup · ' + part.testDevelopment + '%']),
].join(' · ');
const techCard = (state, id, selected) => {
  const definition = technologies[id], status = researchStatus(state, id);
  return `<button type="button" class="rd-node" data-action="rd-tech" data-value="${id}" aria-pressed="${selected === id}">
    ${drawing(definition.art)}<strong>${definition.name}</strong>${statusLabel(status, `rd-status-${id}`)}</button>`;
};

function joinTree(count) {
  const points = Array.from({ length: count }, (_, i) => (i + .5) / count * 100);
  const links = points.map(x => `M${x},0 V12`).join(' ');
  return `<svg class="rd-tree-lines" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
    <path d="${links} M${points[0]},12 H${points.at(-1)} M50,12 V24"/></svg>`;
}

function prototypeAction(state, id) {
  const quote = prototypeQuote(state, id);
  return button('rd-prototype', `Order component${quote.cost ? ' · ' + usd(quote.cost) : ''}`, id, quote.reason, 'primary') + hint(quote.reason);
}

function technologyPanel(state, { generation, technology }) {
  const tree = generations[generation];
  const definition = technologies[technology];
  const status = researchStatus(state, technology);
  const archived = state.archived.includes(generation);
  const branches = tree.technologies.filter(id => id !== tree.integration);
  const requirements = researchRequirements(state, technology);
  const isDesignAvailable = status === 'Available';
  const actions = status === 'Available' ? button('rd-start', 'Start research', technology, '', 'primary') :
    status === 'Hardware available to order' ? prototypeAction(state, technology) :
    state.research[technology] && status !== 'Qualified' ? jump('research', technology, 'Open research project') : '';
  const options = entries => entries.map(([id, item]) =>
    `<option value="${id}" ${generation === id ? 'selected' : ''}>${item.name} · ${generationStatus(state, id)}</option>`).join('');
  const entries = Object.entries(generations);
  const selector = `<label class="field rd-generation">Rocket generation<select id="rd-generation">
    ${options(entries.filter(([id]) => !state.archived.includes(id)))}
    ${state.archived.length ? '<optgroup label="Archived generations">' + options(entries.filter(([id]) => state.archived.includes(id))) + '</optgroup>' : ''}
    </select></label>`;
  if (archived) return selector + card(tree.name, button('generation-archive', 'Reactivate generation', generation) +
    jump('research', 'projects', 'View existing projects'), 'Archived');
  return selector + `
    <div class="rd-layout"><div class="rd-tree">
      <div class="rd-branches" style="--rd-branches:${branches.length}">${branches.map(id => techCard(state, id, technology)).join('')}</div>
      ${joinTree(branches.length)}
      <div class="rd-root">${techCard(state, tree.integration, technology)}</div>
      <svg class="rd-tree-lines" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M50,0 V24"/></svg>
      <div class="rd-root"><div class="rd-node">${drawing('vehicle')}<strong>${tree.name}</strong>
        ${statusLabel(generationStatus(state, generation))}</div></div>
    </div><div class="rd-detail">` + card(definition.name, stats([
      ['Status', statusLabel(isDesignAvailable ? 'Not started' : status, 'rd-selected-status')],
      ...revisionDetails(state, technology),
      ...(technology === tree.integration && qualified(state, technology) ? [['Estimated vehicle reliability',
        vehicleEstimate(state, { type: generation, revision: state.revisions[technology].at(-1).number })]] : []),
      ...(definition.department ? [['Department', jump('facilities', definition.department, researchDepartments[definition.department].name)]] : []),
      ...requirements.map(({ technology: dependency, requirement, met }) =>
        [`${technologies[dependency].name} · ${requirement}`, met ? 'Complete' : 'Required', met ? 'positive' : '']),
    ]) + (actions ? `<div class="actions">${actions}</div>` : '') +
    (status === 'Available' ? hint(`${definition.engineeringDays} base engineering days. Monthly operating costs apply during active research.`) : '') +
    (definition.prototype ? qualificationChecklist(state, technology) : definition.evidence ?
      hint('Vehicle qualification requires completed successful static fires on both stages and their qualified prerequisites.') : '')) + '</div></div>' +
    startDevelopmentPanel(state, technology) + button('generation-archive', 'Archive ' + tree.name, generation);
}

function revisionDetails(state, id) {
  const revision = state.revisions[id]?.at(-1);
  if (!revision) return [];
  return [['Design revision', revision.number],
    ...(technologies[id].prototype ? [['Estimated design reliability',
      reliabilityRange(revision.reliability ?? technologies[id].reliability[0], state.research[id]?.data)]] : [])];
}

function qualificationChecklist(state, id) {
  const { done, required, percent, completed, requirements } = testProgress(state, id);
  const project = state.research[id];
  const latest = state.groundTests.findLast(test => !test.developmentId && test.technology === id && test.phase === 'complete');
  const initial = project ? project.phase === 'design' ?
    Math.floor(100 * (1 - project.remaining / (day * technologies[id].engineeringDays))) : 100 : 0;
  return `<p>Initial engineering · ${initial}%</p>
    <details id="rd-qual-${id}" open><summary>Qualification · ${percent}% · ${done}/${required} successful requirements</summary>
    ${latest ? '<p>Latest test · ' + groundTests[latest.type].name + ' · ' + testName[latest.result] + '</p>' : ''}
    <p>Completed ground tests · ${completed} / ${required} minimum</p>
    <ul>${requirements.map(({ type, passed, required }) =>
      `<li>${groundTests[type].name} · ${passed}/${required} passed</li>`).join('')}</ul>
    ${done === required && percent < 100 ? hint('Additional development data is required. Choose another ground test.') : ''}
    ${percent === 100 && done < required ? hint('Complete the outstanding successful test requirements above.') : ''}
    </details>`;
}

function testEstimates(quote) {
  return stats([
    ['Expected development gain', quote.gain.join('–') + ' percentage points after analysis'],
    ...Object.entries(quote.odds).map(([outcome, odds]) => [testName[outcome] + ' estimate', odds.toFixed(1) + '%']),
  ]);
}

function kitAction(state, id) {
  const kit = engineKit(state, id);
  if (!kit.technology) return '';
  const quote = prototypeQuote(state, kit.technology, id);
  const order = state.orders.find(item => item.kind === 'prototype' && item.technology === kit.technology);
  return `<div class="actions">${kit.ready.length < kit.count && order ? jump('production', order.id, 'View engine kit order') : ''}
    ${quote.count > 0 ? button('rd-kit', `Order ${quote.count} × ${kit.name} · ${usd(quote.cost)}`, id, quote.reason) : ''}
    ${quote.cost && quote.reason ? hint(quote.reason) : ''}</div>`;
}

function projectActions(state, id, status) {
  const project = state.research[id];
  const order = state.orders.find(item => item.kind === 'prototype' && item.technology === id);
  const parts = state.prototypes.filter(part => part.technology === id);
  const delivery = state.transports.find(move => parts.some(part => part.id === move.prototypeId));
  const tests = testQuote(state, id);
  const active = state.groundTests.find(test => test.technology === id && testPending(test));
  const ready = ['Ready for testing', 'Qualified'].includes(status) && technologies[id].prototype;
  return `<div class="actions">
    ${project.remaining ? button('rd-toggle', project.paused ? 'Resume engineering' : 'Pause engineering', id) : ''}
    ${status === 'Hardware available to order' ? prototypeAction(state, id) : ''}
    ${order ? jump('production', order.id, 'View production order') : ''}
    ${delivery ? jump('inventory', delivery.id, 'Track hardware delivery') : ''}
    ${active ? jump('research', 'testing', 'Open active test') : ''}
    ${ready ? button('rd-test', `Start ${groundTests[tests.type].name.toLowerCase()} · ${usd(tests.cost)}`, id, tests.reason, 'primary') : ''}
    ${ready ? testEstimates(tests) + hint(tests.reason) + jump('research', 'testing', 'Choose test type') : ''}</div>${kitAction(state, id)}`;
}

function projectsPanel(state) {
  const allocations = researchAllocations(state);
  const active = new Set(allocations.map(job => job.department));
  const projects = Object.entries(state.research);
  const running = id => !['Paused', 'Qualified'].includes(researchStatus(state, id));
  const rows = entries => entries.map(([id, project]) => {
    const definition = technologies[id];
    const status = researchStatus(state, id);
    const parts = state.prototypes.filter(part => part.technology === id);
    const ready = parts.filter(partReady).length;
    const reserved = parts.filter(part => part.reservedFor !== undefined).length;
    return target('research', id, `<article class="card rd-project">
      <h3>${definition.name}</h3><p>${researchDepartments[definition.department].name} · ${status}</p>
      ${bar('Phase progress', `rd-project-${id}`)}
      ${stats([['Estimated time', `<span data-live="rd-eta-${id}"></span>`],
        ['Bottleneck', `<span data-live="rd-bottleneck-${id}"></span>`],
        ...(definition.prototype ? [['Hardware', `${ready} available · ${reserved} reserved`]] : [])])}
      ${projectActions(state, id, status)}
      <details id="rd-project-detail-${id}"><summary>Project details · ${capitalize(project.priority)} priority</summary>
      ${jump('facilities', definition.department, 'View engineering department')}
      <label class="field">Priority <select id="rd-priority-${id}" data-rd-priority="${id}">${Object.keys(priorities).map(level =>
        `<option value="${level}" ${level === project.priority ? 'selected' : ''}>${capitalize(level)}</option>`).join('')}</select></label>
      ${parts.length ? jump('inventory', `prototype-${parts[0].id}`, 'View hardware inventory') : ''}
      ${definition.prototype ? qualificationChecklist(state, id) : ''}
      </details></article>`);
  }).join('');
  return card('Department operations', stats([
    ['Current R&D run rate', usd(researchMonthlyRate(state, active)) + ' / month'],
    ...Object.entries(researchDepartments).map(([id, department]) => [
      department.name, `${active.has(id) ? 'Active' : 'Inactive'} · ${usd(active.has(id) ? department.activeMonthly : department.fixedMonthly)} / month · ${capacity(state, id)} lab capacity`,
    ]),
  ]) + `<div class="actions">${jump('finances', '', 'View finances')}${jump('facilities', 'test_workshop', 'Research capacity and upgrades')}</div>`) +
    section('Active projects', rows(projects.filter(([id]) => running(id))) || '<p>No active projects.</p>') +
    developmentProjectsPanel(state) +
    (projects.some(([id]) => !running(id)) ? section('Paused and completed projects', rows(projects.filter(([id]) => !running(id)))) : '');
}

const testPhase = { preparing: 'Test preparation', running: 'Physical test', service: 'Inspection and service' };
const testProgressKey = test => `ground-${test.id}`;

function testingPanel(state, { canRenderWorld, following, groundSelection }) {
  const stands = Object.entries(testStands).map(([id]) => {
    const positions = standSchedule(state, id);
    return card(facilities[id].name, stats(positions.map(({ id: position, test }, index) => [
      `Position ${index + 1}`, test ? `Occupied · ${technologies[test.technology].name} · ${groundTests[test.type].name}
      <span data-live="slot-${position}"></span>` : 'Available',
    ])) + jump('facilities', id, 'Open facility details'));
  }).join('');
  const tests = state.groundTests.filter(testPending).map(test => {
    const part = state.prototypes.find(item => item.id === test.partId);
    return card(groundTests[test.type].name, bar(testPhase[test.phase], testProgressKey(test)) +
      `<p data-live="eta-${test.id}"></p>` +
      button('watch-test', following === test.id ? 'Stop watching' : 'Watch test', test.id,
        !canRenderWorld ? '3D is unavailable.' : test.phase !== 'running' ? 'Watch is available during execution.' : ''),
      prototypeName(part) + ` · Rev. ${part.revision}`);
  }).join('');
  const analysis = Object.entries(state.research).filter(([, project]) => project.phase === 'analysis').map(([id]) =>
    card(technologies[id].name, `<p>Engineering analysis</p>${bar('Analysis', `rd-project-${id}`)}
      <p data-live="rd-eta-${id}"></p>${jump('research', id, 'Open project')}`)).join('');
  const upcoming = Object.keys(state.research).filter(id => technologies[id].prototype &&
    !state.groundTests.some(test => test.technology === id && testPending(test))).map(id => {
    const quote = testQuote(state, id, groundSelection?.get(id));
    const test = groundTests[quote.type];
    const status = researchStatus(state, id);
    return card(`${test.name} · ${technologies[id].name}`, `<label class="field">Test type<select id="ground-type-${id}" data-ground-type="${id}">${quote.types.map(type =>
      `<option value="${type}" ${type === quote.type ? 'selected' : ''}>${groundTests[type].name}</option>`).join('')}</select></label><p>${test.purpose}</p>${stats([
      ['Article', quote.part ? prototypeName(quote.part) + ` · Rev. ${quote.part.revision}` : status],
      ['Preparation / execution', `${Math.ceil(quote.days)} game days / ${quote.seconds}s`],
      ['Test cost', usd(quote.cost)],
    ])}${testEstimates(quote)}<div class="actions">${button('rd-test', 'Start test', id, quote.reason, 'primary')}
      ${status === 'Hardware available to order' ? prototypeAction(state, id) : jump('research', id, 'Open project')}</div>
      ${hint(quote.reason)}${kitAction(state, id)}`);
  }).join('');
  const results = state.groundTests.filter(test => test.phase === 'complete').sort((a, b) => b.completedAt - a.completedAt).slice(0, 15).map(test => {
    const part = state.prototypes.find(item => item.id === test.partId);
    const result = testName[test.result];
    const action = test.developmentId ? 'Review the continuous development project for the next step.' : test.result === 'failure' ? (test.lostEngineId ? 'Replace the failed engine after inspection.' : 'Order replacement after analysis.') : 'Continue with the next test or review qualification after analysis.';
    return `<details class="record-row" id="rd-result-${test.id}">
      <summary><strong>${technologies[test.technology].name} · ${groundTests[test.type].name}</strong>
      <span>${date(test.completedAt)} · ${result}</span></summary>
      <p>${test.explanation}</p>${stats([
        ['Test article', prototypeName(part) + ` · Rev. ${test.articleRevision ?? part.revision}`],
        ...(test.developmentId ? [['Validation', testName[test.result]]] : [['Development knowledge', test.developmentGain === undefined ? 'Historical result' : '+' + test.developmentGain + ' percentage points'],
        ['Analysis', test.developmentApplied === undefined ? 'Pending or historical' : '+' + test.developmentApplied + ' percentage points applied'],
        ['Qualification', test.qualificationGain ? '+1 successful requirement' : 'No requirement passed']]),
        ['Hardware', test.result === 'failure' ? (test.lostEngineId ? 'Stage retained' : 'Replacement required') : test.repair ? `Repaired · ${usd(test.repair)}` : 'Retained'],
        ...(test.lostEngineId ? [['Integrated engines', `PT-${String(test.lostEngineId).padStart(3, '0')} unusable. Other engines released.`]] : []),
        ['Next action', action],
      ])}${jump('research', test.developmentId ? 'development-' + test.developmentId : test.technology, 'Open project')}</details>`;
  }).join('');
  return section('Test facility availability', `<div class="rd-test-grid">${stands}</div>`) +
    section('Active tests and analysis', tests + analysis || '<p>There are no tests or inspections in progress.</p>') +
    section('Upcoming tests', upcoming ? `<div class="rd-test-grid">${upcoming}</div>` : '<p>Start a development project to schedule a test.</p>') +
    section('Recent test results', results || '<p>No completed tests.</p>') +
    section('Flight testing', jump('missions', 'test-flight', 'Prepare a dedicated test flight'));
}

export function researchPanel(state, options) {
  const tabs = { technology: 'Technology', projects: 'Projects', testing: 'Testing' };
  const views = { technology: technologyPanel, projects: projectsPanel, testing: testingPanel };
  return `<nav class="rd-tabs" aria-label="Research & Development sections">${Object.entries(tabs).map(([id, label]) =>
    `<button type="button" data-action="rd-tab" data-value="${id}" aria-pressed="${options.researchView === id}">${label}</button>`).join('')}</nav>` +
    views[options.researchView](state, options);
}

export function updateResearchPanel(state, options, progress, write) {
  if (options.researchView === 'projects') updateDevelopmentProjects(state, researchAllocations(state), progress, write);
  if (options.researchView === 'testing') for (const test of state.groundTests.filter(testPending)) {
    const duration = testSeconds(test);
    const fraction = test.phase === 'running' ? test.elapsed / duration :
      1 - (test.until - state.minutes) / Math.max(1, test.until - (test.phase === 'service' ? test.serviceStartedAt : test.startedAt));
    const eta = test.phase === 'running' ? `${Math.ceil(duration - test.elapsed)}s remaining` :
      test.until <= state.minutes ? 'Awaiting test hardware' : `${Math.ceil((test.until - state.minutes) / day)} game days remaining`;
    progress(testProgressKey(test), Math.min(1, fraction), `${Math.floor(fraction * 100)}%`);
    write(`eta-${test.id}`, eta);
    write(`slot-${test.position}`, ' · ' + eta + (test.phase === 'service' ? ' until available' : ' · service follows execution'));
  }
  const allocations = researchAllocations(state);
  for (const [id, project] of Object.entries(state.research)) {
    const definition = technologies[id];
    const { department, engineeringDays } = definition;
    const job = allocations.find(item => item.id === id);
    const status = researchStatus(state, id);
    const order = state.orders.find(item => item.kind === 'prototype' && item.technology === id);
    const shipment = state.transports.find(move => move.prototypeId &&
      state.prototypes.some(part => part.id === move.prototypeId && part.technology === id));
    let fraction = 1 - project.remaining / (day * (project.analysisTotal ?? engineeringDays));
    let eta = '—', bottleneck = '—';
    if (job) {
      eta = `About ${Math.max(1, Math.ceil(project.remaining / job.rate / day))} game days`;
      bottleneck = `${researchDepartments[department].name} · ${Math.max(1, Math.round(job.share * 100))}% of capacity`;
    } else if (project.remaining) {
      bottleneck = project.paused ? 'Engineering paused' : 'Awaiting operating capital';
    } else if (order && status !== 'Qualified') {
      const forecast = orderForecast(state, order);
      fraction = orderProgress(state, order);
      eta = forecast.days === undefined ? 'Awaiting availability' : `About ${Math.max(1, Math.ceil(forecast.days))} game days`;
      bottleneck = `${facilities[forecast.facility ?? components[order.type].facility].name} · ${forecast.status}`;
    } else if (shipment && status !== 'Qualified') {
      fraction = shipment.elapsed / shipment.duration;
      eta = `About ${Math.ceil(shipment.duration - shipment.elapsed)}s of running time`;
      bottleneck = facilities[shipment.to].name;
    } else if (status === 'Awaiting qualification evidence') {
      bottleneck = 'Successful static fires on both qualified stages';
    } else if (status === 'Ready for testing' || status === 'Hardware available to order') {
      bottleneck = status === 'Ready for testing' ? (testQuote(state, id).reason || 'Test preparation available') : facilities[components[definition.prototype.component].facility].name;
    }
    const percent = Math.floor(fraction * 100) + '%';
    progress(`rd-project-${id}`, fraction, percent);
    write(`rd-eta-${id}`, eta);
    write(`rd-bottleneck-${id}`, bottleneck);
    const label = project.remaining ? `${status} · ${percent}` : status;
    write(`rd-status-${id}`, label);
    if (options.technology === id) write('rd-selected-status', label);
  }
}
