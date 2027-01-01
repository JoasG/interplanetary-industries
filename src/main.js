import { createGame } from './core/game-state.js';
import { advance, setSpeed, settle } from './core/simulation.js';
import { groundTests, technologies } from './data/research.js';
import { defaultGraphicsPreset, graphicsPresets } from './data/graphics.js';
import { scenario } from './data/scenario.js';
import { createEarthView } from './rendering/earth-view.js';
import { flightAudio } from './rendering/flight-audio.js';
import { localSaves, saveFiles, testSaveKey } from './saves/local.js';
import { components, vehicles } from './data/vehicles.js';
import { acceptContract } from './systems/contracts.js';
import { developerOptions, developerSettings, forceNext, forcedOutcome, setDeveloperOptions } from './systems/developer-options.js';
import { completeTestPrototypes, completeTestWork } from './systems/developer-production.js';
import { addDevelopmentBudget, developmentName, fastForwardDevelopment, setDevelopmentPriority, startDevelopment, toggleDevelopment } from './systems/development.js';
import { createTestWorld, generateTestOffers, maximizeTestFacilities, resetTestMission, setTestCapital } from './systems/developer-tools.js';
import { cashWarning } from './systems/economy.js';
import { expandFacility, improveFacility } from './systems/facilities.js';
import { startGroundTest, startValidation, testName } from './systems/ground-testing.js';
import { commercialWarning, flightCode, launch, launchReason, launchTestFlight, missionResult, reserveVehicle, selectVehicles } from './systems/missions.js';
import { cancelOrder, orderComponent, orderPrototype, orderRocket, setOrderPriority } from './systems/orders.js';
import { setArchived } from './systems/revisions.js';
import { retrofitQuote, startRetrofit } from './systems/retrofits.js';
import { rocketSerial } from './systems/vehicle-identity.js';
import { setTestReputation } from './systems/reputation.js';
import { fastForwardResearch, qualifyTestTechnology, setResearchPriority, startResearch, toggleResearch } from './systems/research.js';
import { createDashboard } from './ui/dashboard.js';
import { createDeveloperPanel } from './ui/developer-panel.js';

const storage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};
const developer = new URLSearchParams(location.search).get('dev') === '1';
const saves = localSaves(storage, developer ? testSaveKey : undefined), files = saveFiles(developer ? 'developer' : 'normal'), audio = flightAudio();
const overrideKey = 'interplanetary-industries.developer-overrides';
let developerPanel;
let modeChanging = false;
const preferenceKey = 'interplanetary-industries.preferences';
const settings = { quality: defaultGraphicsPreset, muted: false, volume: .55, autoTrack: true };
let state = createGame(), view, previousSpeed, trackedId, autoFollowId;
let completedDevelopment = new Set();
let dirty = false, allowAutosave = true, lastSaved = performance.now();

try {
  const prefs = JSON.parse(storage.getItem(preferenceKey)) ?? {};
  const quality = prefs.quality ?? storage.getItem('interplanetary-industries.graphics');
  if (Object.hasOwn(graphicsPresets, quality)) settings.quality = quality;
  if (typeof prefs.muted === 'boolean') settings.muted = prefs.muted;
  if (typeof prefs.autoTrack === 'boolean') settings.autoTrack = prefs.autoTrack;
  if (Number.isFinite(prefs.volume) && prefs.volume >= 0 && prefs.volume <= 1) settings.volume = prefs.volume;
} catch { /* Defaults also work when preference storage is unavailable. */ }
audio.settings(settings.volume, settings.muted);
window.addEventListener('pointerdown', () => audio.enable(), { once: true });
window.addEventListener('keydown', () => audio.enable(), { once: true });

async function autosave() {
  if (!allowAutosave || !dirty) return;
  lastSaved = performance.now();
  try {
    await saves.save(state);
    dirty = false;
    dashboard.storage('Autosaved locally');
  } catch {
    dashboard.storage('Autosave unavailable', true);
  }
}

async function switchGame(next, reset = false, overrides = developerSettings(state)) {
  next.speed = 0;
  if (developer) {
    setDeveloperOptions(next, overrides);
    settle(next);
  }
  if (reset) await saves.reset(next);
  else await saves.save(next);
  view?.setFollow(false);
  state = next;
  completedDevelopment = new Set(next.development.filter(project => project.phase === 'complete').map(project => project.id));
  syncDeveloperProjects();
  autoFollowId = undefined;
  if (developer) configureDeveloper(overrides);
  allowAutosave = true;
  dirty = false;
  lastSaved = performance.now();
  dashboard.resetSelection();
  dashboard.selectTab('overview');
  dashboard.moveCamera('region');
  dashboard.render(state);
  dashboard.storage('Saved locally');
}

function operate(action, message) {
  const error = action();
  if (error) throw new Error(error);
  settle(state);
  dirty = true;
  dashboard.render(state);
  if (message) dashboard.flash(message);
  void autosave();
}

function follow(value) {
  if (value && !state.missions.some(mission => mission.id === value && mission.status === 'active') &&
      !state.groundTests.some(test => test.id === value && test.phase === 'running')) return;
  if (view?.setFollow(value)) dashboard.render(state);
}

function millions(value, optional = false) {
  if (optional && !value?.trim()) return null;
  const amount = Math.round(Number(value) * 1_000_000);
  if (!value?.trim() || !Number.isSafeInteger(amount) || amount < 0) throw new Error('Enter a valid budget in millions.');
  return amount;
}

const findDevelopment = id => state.development.find(project => project.id === Number(id));

const dashboard = createDashboard({
  speed(speed) {
    if (previousSpeed !== undefined && speed > 1) return;
    setSpeed(state, speed);
    dirty = true;
    dashboard.render(state);
  },
  follow,
  focus(id) { view?.focus(id); },
  accept(id) { operate(() => acceptContract(state, Number(id)), 'Contract accepted. Advance received.'); },
  launch(id, vehicleId) {
    const contract = state.contracts.find(item => item.id === Number(id));
    const reason = launchReason(state, contract, vehicleId);
    if (reason) throw new Error(reason);
    const vehicle = selectVehicles(state, contract).find(item => !vehicleId || item.id === vehicleId);
    const warning = commercialWarning(state, vehicle);
    if (warning && !window.confirm(warning)) return;
    operate(() => launch(state, Number(id), vehicleId, Boolean(warning)), 'Launch preparation started.');
    const mission = state.missions.at(-1);
    dashboard.jumpTo('missions', mission.id);
    if (settings.autoTrack && !trackedId) autoFollowId = mission.id;
  },
  'test-flight'(vehicleId) {
    operate(() => launchTestFlight(state, Number(vehicleId) || undefined), 'Flight test preparation started.');
    const mission = state.missions.at(-1);
    dashboard.jumpTo('missions', mission.id);
    if (settings.autoTrack && !trackedId) autoFollowId = mission.id;
  },
  expand(id) { operate(() => expandFacility(state, id), 'Facility expanded.'); },
  efficiency(id) { operate(() => improveFacility(state, id), 'Efficiency upgraded.'); },
  'rd-start'(id) { operate(() => startResearch(state, id), 'Research started.'); },
  'rd-toggle'(id) { operate(() => toggleResearch(state, id)); },
  'rd-prototype'(id) { operate(() => orderPrototype(state, id), 'Component manufacturing ordered.'); },
  'rd-kit'(stage) { operate(() => orderPrototype(state, technologies[stage].engines.technology, stage), 'Stage engine kit ordered.'); },
  'rd-test'(id, selected) { operate(() => startGroundTest(state, id, selected), 'Test preparation started.'); },
  'generation-archive'(id) {
    const archive = !state.archived.includes(id);
    operate(() => setArchived(state, id, archive), archive ? 'Generation archived.' : 'Generation reactivated.');
  },
  'development-start'(value, budget) {
    const [type, direction] = value.split(':');
    operate(() => startDevelopment(state, type, direction, millions(budget, true)), 'Continuous development started.');
    dashboard.jumpTo('research', 'development-' + state.development.at(-1).id);
  },
  'development-toggle'(id) { operate(() => toggleDevelopment(findDevelopment(id))); },
  'development-test'(id) {
    operate(() => startValidation(state, findDevelopment(id)), 'Validation preparation started.');
    dashboard.jumpTo('research', 'testing');
  },
  'development-budget'(value, custom) {
    const [id, increment] = value.split(':');
    operate(() => addDevelopmentBudget(findDevelopment(id), millions(increment ?? custom)), 'Budget increased.');
  },
  'development-unlimited'(id) { operate(() => addDevelopmentBudget(findDevelopment(id), null), 'Budget limit removed.'); },
  developmentPriority(id, level) { operate(() => setDevelopmentPriority(findDevelopment(id), level)); },
  retrofit(value) {
    const [kind, key] = value.split(':');
    const id = Number(key);
    const quote = retrofitQuote(state, kind, id);
    if (quote.reason) throw new Error(quote.reason);
    const hardware = kind === 'vehicle' ? state.fleet.find(item => item.id === id) : state.prototypes.find(item => item.id === id);
    const percentage = value => (value * 100).toFixed(2) + '%';
    const name = kind === 'vehicle' ? rocketSerial(hardware.serial) + ' · ' + vehicles[hardware.type].name :
      components[hardware.component].name + ' · Rev. ' + hardware.revision;
    const revisions = kind === 'vehicle' ? 'Integration rev. ' + hardware.revision +
      (quote.integration ? ' → ' + quote.integration : '') + '\n' +
      quote.changes.map(change => {
        const part = hardware.parts.find(item => item.id === change.id);
        return components[part.component].name + ' #' + part.id + ' · Rev. ' + part.revision + ' → ' + change.revision;
      }).join('\n') : 'Target revision ' + quote.changes[0].revision;
    const performance = quote.beforePerformance === quote.afterPerformance ? '' : '\n' + (kind === 'vehicle' ?
      'Payload capacity ' + quote.beforePerformance + ' → ' + quote.afterPerformance + ' kg' :
      'Performance +' + percentage(quote.beforePerformance) + ' → +' + percentage(quote.afterPerformance));
    const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    if (!window.confirm(name + '\n' + revisions + '\nReliability ' + percentage(quote.beforeReliability) + ' → ' +
        percentage(quote.afterReliability) + performance + '\nCost ' + dollars.format(quote.cost) +
        ' · estimated ' + Math.ceil(quote.days) + ' game days\nUpgrade to latest revision?')) return;
    operate(() => startRetrofit(state, kind, id), 'Retrofit scheduled.');
  },
  researchPriority(id, level) { operate(() => setResearchPriority(state, id, level)); },
  priority(id, level) { operate(() => setOrderPriority(state, id, level)); },
  reserve(vehicle, contract) { operate(() => reserveVehicle(state, vehicle, contract)); },
  rocket(type) {
    operate(() => orderRocket(state, type), 'Rocket production ordered.');
    dashboard.jumpTo('production', state.orders.at(-1)?.id);
  },
  'contract-rocket'(value) {
    const [type, contract] = value.split(':');
    operate(() => orderRocket(state, type, Number(contract)), 'Rocket ordered and reserved for the contract.');
    dashboard.jumpTo('production', state.orders.at(-1)?.id);
  },
  component(type, quantity) {
    operate(() => orderComponent(state, type, quantity), 'Component production ordered.');
    dashboard.jumpTo('production', state.orders.at(-1)?.id);
  },
  'cancel-order'(id) { operate(() => cancelOrder(state, Number(id)), 'Order cancelled. Unstarted work refunded.'); },
  async save() {
    await saves.save(state);
    allowAutosave = true;
    dirty = false;
    lastSaved = performance.now();
    dashboard.storage('Saved locally');
    dashboard.flash('Game saved.');
  },
  async load() {
    const checkpoint = await saves.load();
    if (!checkpoint) throw new Error('No local save yet.');
    await switchGame(checkpoint);
    dashboard.flash('Local save loaded. Time is paused.');
  },
  export() {
    const url = URL.createObjectURL(new Blob([files.export(state)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = developer ? 'interplanetary-industries-test-save.json' : 'interplanetary-industries-save.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    dashboard.flash('Save exported.');
  },
  async import(file) {
    await switchGame(await files.import(file));
    dashboard.flash('Save imported. Time is paused.');
  },
  async reset() {
    await switchGame(developer ? createTestWorld() : createGame(), true, {});
    dashboard.flash('New game started. Time is paused.');
  },
  preference(key, value) {
    settings[key] = value;
    if (key === 'quality') view?.setQuality(value);
    audio.settings(settings.volume, settings.muted);
    try { storage.setItem(preferenceKey, JSON.stringify(settings)); } catch { /* Preferences still apply for this session. */ }
  },
}, settings);

try {
  const saved = await saves.load();
  if (saved) {
    saved.speed = 0;
    state = saved;
    completedDevelopment = new Set(state.development.filter(project => project.phase === 'complete').map(project => project.id));
    dashboard.storage('Local save loaded');
  }
} catch (error) {
  allowAutosave = false;
  dashboard.storage('Local save unavailable', true);
  dashboard.flash(error.message, true);
}

function syncDeveloperProjects() {
  developerPanel?.projects(state.development, project => technologies[project.technology].name + ' · ' + developmentName(project));
}

function configureDeveloper(options) {
  setDeveloperOptions(state, options);
  const settings = developerSettings(state);
  try { sessionStorage.setItem(overrideKey, JSON.stringify(settings)); } catch { /* Overrides still apply in this tab. */ }
  developerPanel?.sync(settings);
  developerPanel?.outcomes(forcedOutcome(state, 'ground'), forcedOutcome(state, 'mission'));
}

async function changeDeveloperMode() {
  if (modeChanging) return;
  modeChanging = true;
  await autosave();
  const url = new URL(location.href);
  if (developer) url.searchParams.delete('dev');
  else url.searchParams.set('dev', '1');
  location.assign(url);
}

document.addEventListener('keydown', event => {
  if (event.repeat || event.code !== 'KeyD' || !event.ctrlKey || event.metaKey ||
      event.shiftKey === event.altKey || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  void changeDeveloperMode();
}, { capture: true });

if (developer) {
  state.speed = 0;
  let options;
  try { options = JSON.parse(sessionStorage.getItem(overrideKey)); } catch { /* Use default overrides. */ }
  configureDeveloper(options);
  const testActions = {
    capital: amount => setTestCapital(state, amount),
    reputation: amount => setTestReputation(state, amount),
    'force-ground'(value) { forceNext(state, 'ground', value || undefined); },
    'force-mission'(value) { forceNext(state, 'mission', value || undefined); },
    production() { completeTestWork(state, true, false); },
    prototypes() { completeTestPrototypes(state); },
    'research-advance'() { fastForwardResearch(state, .25); },
    'research-complete'() { fastForwardResearch(state, 1); },
    'research-qualify': id => qualifyTestTechnology(state, id),
    'unlock-v11'() {
      for (const id of ['merlin_1d', 'merlin_1d_vac', 'first_stage_11', 'second_stage_11', 'falcon_11_integration']) {
        qualifyTestTechnology(state, id);
      }
    },
    'development-engineering': id => fastForwardDevelopment(state, findDevelopment(id), 'engineering'),
    'development-exhaust-budget': id => fastForwardDevelopment(state, findDevelopment(id), 'budget'),
    'development-exhaust-potential': id => fastForwardDevelopment(state, findDevelopment(id), 'limit'),
    transport() { completeTestWork(state, false, true); },
    offers: () => generateTestOffers(state),
    mission: () => resetTestMission(state),
    facilities() {
      const count = maximizeTestFacilities(state);
      dashboard.flash(count ? count + ' facility upgrades purchased.' : 'No authored upgrade can be purchased with current capital and space.');
    },
    override({ name, checked }) {
      if (Object.hasOwn(developerOptions, name)) configureDeveloper({ ...developerSettings(state), [name]: checked });
    },
  };
  developerPanel = createDeveloperPanel({
    async run(action, value) {
      if (action === 'exit') { await changeDeveloperMode(); return; }
      if (action === 'scenario' || action === 'reset') {
        const next = createTestWorld(action === 'reset' ? 'normal' : value);
        await switchGame(next, true, developerSettings(next));
        dashboard.flash('Fresh test world loaded. Time is paused.');
        return;
      }
      operate(() => testActions[action](value));
      syncDeveloperProjects();
      developerPanel.outcomes(forcedOutcome(state, 'ground'), forcedOutcome(state, 'mission'));
      if (action === 'mission') {
        view?.setFollow(false);
        dashboard.flash('Test mission reset. Launch costs refunded.');
      }
    },
    error: message => dashboard.flash(message, true),
  });
  developerPanel.sync(developerSettings(state));
  settle(state);
  document.querySelector('#reset-dialog p').textContent =
    'This replaces only your local developer test world and clears its overrides.';
  if (allowAutosave) dashboard.storage('Developer test storage');
}

try {
  view = createEarthView(document.getElementById('world'), id => dashboard.selectTab('facilities', id), following => {
    if (following && !trackedId) {
      previousSpeed = state.speed;
      setSpeed(state, 1);
    } else if (!following) {
      setSpeed(state, previousSpeed ?? state.speed);
      previousSpeed = undefined;
    }
    dirty = true;
    trackedId = following || undefined;
    dashboard.setFollow(following);
    dashboard.render(state);
  }, settings.quality, points => dashboard.setMap(points));
} catch (error) {
  console.error('Unable to initialize the Gulf Range 3D view.', error);
  dashboard.setNoWorld();
}
dashboard.render(state);

let previousFrame = performance.now(), lastUi = 0;
function frame(now) {
  const seconds = Math.max(0, Math.min(.25, (now - previousFrame) / 1000));
  previousFrame = now;
  const lastMinutes = state.minutes;
  const active = state.missions.filter(mission => mission.status === 'active');
  const tests = state.groundTests.filter(test => test.phase === 'running');
  const oldReputation = state.reputationEvents.at(-1);
  const oldWarning = cashWarning(state);
  const lastMoneyEntry = state.ledger.at(-1);
  if (!document.hidden) advance(state, seconds);
  if (lastMinutes !== state.minutes) dirty = true;
  const completed = active.filter(mission => mission.status === 'complete');
  const reputation = state.reputationEvents.at(-1);
  const reputationChange = reputation && reputation !== oldReputation ?
    `${reputation.delta > 0 ? '+' : ''}${reputation.delta} reputation · ${reputation.value}/100` : '';
  const ended = tests.find(test => test.phase !== 'running');
  const exhausted = state.development.find(project => project.phase === 'complete' && !completedDevelopment.has(project.id));
  if (completed.length) dashboard.flash(completed.map(mission => `${flightCode(mission)} · ${missionResult(mission)}`).join(', ') +
    (reputationChange ? ' · ' + reputationChange : ''), false, `missions:${completed[0].id}`);
  else if (reputationChange) dashboard.flash(`${reputation.reason} · ${reputationChange}`, false, 'finances:');
  else if (ended) dashboard.flash(`${groundTests[ended.type].name} · ${testName[ended.result]}`, false, 'research:testing');
  else if (exhausted) {
    completedDevelopment.add(exhausted.id);
    dashboard.flash(technologies[exhausted.technology].name + ' · ' + developmentName(exhausted) + ' reached its technical limit.', false, 'research:development-' + exhausted.id);
  }
  else if (cashWarning(state) && !oldWarning) dashboard.flash(cashWarning(state), true, 'finances:');
  developerPanel?.outcomes(forcedOutcome(state, 'ground'), forcedOutcome(state, 'mission'));
  const changed = lastMoneyEntry !== state.ledger.at(-1);
  if (changed || now - lastUi > 145) {
    syncDeveloperProjects();
    dashboard.render(state);
    lastUi = now;
  }
  view?.render(state, document.hidden ? 0 : seconds);
  if (autoFollowId && state.missions.some(mission => mission.id === autoFollowId && mission.status === 'active')) {
    if (!trackedId && settings.autoTrack) follow(autoFollowId);
    autoFollowId = undefined;
  }
  if (changed || now - lastSaved > scenario.autosaveSeconds * 1_000) void autosave();
  const audible = !document.hidden && state.speed && !settings.muted;
  audio.update(audible && trackedId ? state.missions.find(mission => mission.id === trackedId && mission.status === 'active') : null,
    audible ? view?.testAudio() : 0);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  previousFrame = performance.now();
  if (document.hidden) {
    if (previousSpeed !== undefined) previousSpeed = 0;
    setSpeed(state, 0);
    audio.update(null);
    dirty = true;
    void autosave();
  }
});
window.addEventListener('pagehide', () => { void autosave(); });
requestAnimationFrame(frame);
