import { defaultGraphicsPreset, graphicsPresets } from './data/graphics.js';
import { scenario } from './data/scenario.js';
import { advance, acceptContract, createGame, expandFacility, launch, manufactureVehicle, setSpeed } from './systems/operations.js';
import { localSaves, saveFiles } from './saves/local.js';
import { createDashboard } from './ui/dashboard.js';
import { createEarthView } from './rendering/earth-view.js';

const storage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};
const saves = localSaves(storage);
const files = saveFiles();
const graphicsKey = 'interplanetary-industries.graphics';
let state = createGame();
let view;
let quality = defaultGraphicsPreset;
let dirty = false;
let allowAutosave = true;
let lastSaved = performance.now();

async function autosave() {
  if (!allowAutosave || !dirty) return;
  dirty = false;
  lastSaved = performance.now();
  try {
    await saves.save(state);
    dashboard.storage('Autosaved locally');
  } catch {
    dashboard.storage('Autosave unavailable', true);
  }
}

async function switchGame(next, reset = false) {
  next.speed = 0;
  if (reset) await saves.reset(next);
  else await saves.save(next);
  state = next;
  allowAutosave = true;
  dirty = false;
  lastSaved = performance.now();
  dashboard.resetSelection();
  dashboard.render(state);
  dashboard.selectTab('operations');
  dashboard.moveCamera('region');
  dashboard.storage('Autosaved locally');
}

function operate(action, message) {
  const error = action();
  if (error) throw new Error(error);
  dirty = true;
  dashboard.render(state);
  if (message) dashboard.flash(message);
  void autosave();
}

const dashboard = createDashboard({
  speed(speed) {
    setSpeed(state, speed);
    dirty = true;
    dashboard.render(state);
  },
  follow(value) { view?.setFollow(value); },
  focus(id) { view?.focus(id); },
  accept(checks, contractId) {
    operate(() => acceptContract(state, checks, contractId), state.speed ? 'Launch preparation started.' : 'Contract accepted. Resume time to prepare the vehicle.');
  },
  launch() { operate(() => launch(state)); },
  expand(id) { operate(() => expandFacility(state, id), 'Facility expanded.'); },
  manufacture() {
    operate(() => manufactureVehicle(state), state.speed ? 'Vehicle production started.' : 'Production scheduled. Resume time to begin manufacturing.');
  },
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
    anchor.download = 'interplanetary-industries-save.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    dashboard.flash('Save exported.');
  },
  async import(file) {
    await switchGame(await files.import(file));
    dashboard.flash('Save imported. Time is paused.');
  },
  async reset() {
    await switchGame(createGame(), true);
    dashboard.flash('New game started. Time is paused.');
  },
  quality(value) {
    quality = value;
    view?.setQuality(value);
    try { storage.setItem(graphicsKey, value); } catch { /* The preference still applies for this session. */ }
  },
});

try {
  const saved = await saves.load();
  if (saved) {
    saved.speed = 0;
    state = saved;
    dashboard.storage('Local save loaded');
  }
  const savedQuality = storage.getItem(graphicsKey);
  if (Object.hasOwn(graphicsPresets, savedQuality)) {
    quality = savedQuality;
    dashboard.setQuality(quality);
  }
} catch (error) {
  allowAutosave = false;
  dashboard.storage('Local save unavailable', true);
  dashboard.flash(error.message, true);
}

try {
  view = createEarthView(document.getElementById('world'),
    id => dashboard.selectTab('facilities', id), active => dashboard.setFollow(active), quality, points => dashboard.setMap(points));
} catch (error) {
  console.error('Unable to initialize the Gulf Range 3D view.', error);
  dashboard.setNoWorld();
}
dashboard.render(state);

let previousFrame = performance.now();
let lastUi = 0;
function frame(now) {
  const seconds = Math.max(0, Math.min(.25, (now - previousFrame) / 1000));
  previousFrame = now;
  const lastActivity = state.activities[0];
  const lastMinutes = state.minutes;
  if (!document.hidden) advance(state, seconds);
  if (lastMinutes !== state.minutes) dirty = true;
  const changed = lastActivity !== state.activities[0];
  if (changed || now - lastUi > 95) {
    dashboard.render(state);
    lastUi = now;
  }
  if (changed || now - lastSaved > scenario.autosaveSeconds * 1_000) void autosave();
  view?.render(state, seconds);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  previousFrame = performance.now();
  if (document.hidden) {
    setSpeed(state, 0);
    dirty = true;
    void autosave();
  }
});
window.addEventListener('pagehide', () => { void autosave(); });
requestAnimationFrame(frame);
