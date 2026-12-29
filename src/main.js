import { defaultGraphicsPreset, graphicsPresets } from './data/graphics.js';
import { scenario } from './data/scenario.js';
import { activeMission, advance, acceptContract, createGame, expandFacility, flightCode, launch, setSpeed, settle } from './systems/operations.js';
import { cancelOrder, orderComponent, orderRocket } from './systems/production.js';
import { cashWarning } from './systems/economy.js';
import { localSaves, saveFiles } from './saves/local.js';
import { createDashboard } from './ui/dashboard.js';
import { createEarthView } from './rendering/earth-view.js';
import { flightAudio } from './rendering/flight-audio.js';

const storage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};
const saves = localSaves(storage), files = saveFiles(), audio = flightAudio();
const preferenceKey = 'interplanetary-industries.preferences';
const settings = { quality: defaultGraphicsPreset, muted: false, volume: .55, autoTrack: true };
let state = createGame(), view, previousSpeed;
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

async function switchGame(next, reset = false) {
  next.speed = 0;
  if (reset) await saves.reset(next);
  else await saves.save(next);
  view?.setFollow(false);
  state = next;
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
  if (value && !activeMission(state)) return;
  if (view?.setFollow(value)) dashboard.render(state);
}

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
    operate(() => launch(state, Number(id), vehicleId), 'Launch preparation started.');
    dashboard.selectTab('missions');
    if (settings.autoTrack && view) {
      view.render(state, 0);
      follow(true);
    }
  },
  expand(id) { operate(() => expandFacility(state, id), 'Facility expanded.'); },
  rocket(type) { operate(() => orderRocket(state, type), 'Rocket production ordered.'); },
  component(type, quantity) { operate(() => orderComponent(state, type, quantity), 'Component production ordered.'); },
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
    dashboard.storage('Local save loaded');
  }
} catch (error) {
  allowAutosave = false;
  dashboard.storage('Local save unavailable', true);
  dashboard.flash(error.message, true);
}

try {
  view = createEarthView(document.getElementById('world'), id => dashboard.selectTab('facilities', id), following => {
    if (following) {
      previousSpeed = state.speed;
      setSpeed(state, 1);
    } else {
      setSpeed(state, previousSpeed ?? state.speed);
      previousSpeed = undefined;
    }
    dirty = true;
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
  const mission = activeMission(state);
  const oldWarning = cashWarning(state);
  const lastMoneyEntry = state.ledger.at(-1);
  if (!document.hidden) advance(state, seconds);
  if (lastMinutes !== state.minutes) dirty = true;
  if (mission?.status === 'complete') dashboard.flash(`${flightCode(mission.id)} · Payload delivered. Final payment received.`);
  else if (cashWarning(state) && !oldWarning) dashboard.flash(cashWarning(state), true);
  const changed = lastMoneyEntry !== state.ledger.at(-1);
  if (changed || now - lastUi > 145) {
    dashboard.render(state);
    lastUi = now;
  }
  view?.render(state, document.hidden ? 0 : seconds);
  if (changed || now - lastSaved > scenario.autosaveSeconds * 1_000) void autosave();
  audio.update(!document.hidden && state.speed && previousSpeed !== undefined ? activeMission(state) : null);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  previousFrame = performance.now();
  if (document.hidden) {
    setSpeed(state, 0);
    audio.update(null);
    dirty = true;
    void autosave();
  }
});
window.addEventListener('pagehide', () => { void autosave(); });
requestAnimationFrame(frame);
