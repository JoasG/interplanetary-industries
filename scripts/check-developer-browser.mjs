import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { saveKey, testSaveKey } from '../src/saves/local.js';
import { complexes } from '../src/worlds/earth-layout.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const origin = 'http://127.0.0.1:' + (process.env.PORT || 5187);
const base = origin + '/interplanetary-industries/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
  args: process.env.CHROMIUM_ANGLE ? ['--use-angle=' + process.env.CHROMIUM_ANGLE] : [],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
  window.launchSound = { tones: [], peakRumble: 0 };
  const createOscillator = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () {
    const oscillator = createOscillator.call(this);
    const start = oscillator.start.bind(oscillator);
    oscillator.start = (...args) => {
      window.launchSound.tones.push(oscillator.frequency.value);
      return start(...args);
    };
    return oscillator;
  };
  const setTargetAtTime = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (value, start, timeConstant) {
    if (timeConstant === .16) window.launchSound.peakRumble = Math.max(window.launchSound.peakRumble, value);
    return setTargetAtTime.call(this, value, start, timeConstant);
  };
});
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.jpg': 'image/jpeg' };
const assets = new Set();
const errors = [];
await context.route(base + '**', async route => {
  const relative = new URL(route.request().url()).pathname.slice(new URL(base).pathname.length) || 'index.html';
  let body;
  try {
    body = await readFile(new URL('../dist/' + relative, import.meta.url));
  } catch (error) {
    errors.push(relative + ' · ' + error.message);
    await route.abort();
    return;
  }
  if (relative.startsWith('assets/')) assets.add(relative);
  if (relative === 'src/main.js') body = body + '\nwindow.readGame = () => structuredClone(state);';
  if (relative === 'src/rendering/earth-view.js') {
    body = body.toString().replace('  setQuality(initialQuality);',
      `  const firstRocket = () => launchView.visibleRockets()[0];
      window.probe = { camera, controls, atmosphere, ground, renderer,
        cameraMode: () => ({ follows, followId, returning: Boolean(returning) }),
        facilityModels: () => spaceport.sites.length,
        visibleRockets: () => launchView.visibleRockets().length,
        trackedY: () => controls.target.clone().sub(firstRocket().position).applyQuaternion(firstRocket().quaternion.clone().invert()).y,
        rocketPose: () => {
          const rocket = firstRocket();
          return { position: rocket.position.toArray(), upright: 1 - 2 * (rocket.quaternion.x ** 2 + rocket.quaternion.z ** 2) };
        } };
      setQuality(initialQuality);`);
  }
  await route.fulfill({ contentType: types[extname(relative)], body });
});

const page = await context.newPage();
page.setDefaultTimeout(25_000);
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
page.on('dialog', dialog => dialog.accept());
const wait = (fn, arg, timeout = 30_000) => page.waitForFunction(fn, arg, { timeout });
const ready = () => wait(() => window.readGame && window.probe);
const read = () => page.evaluate(() => window.readGame());
const stored = key => page.evaluate(key => localStorage.getItem(key), key);
const tab = name => page.locator('[data-tab="' + name + '"]').click();
const speed = value => page.locator('[data-speed="' + value + '"]').click();
const action = (name, value) => page.locator('#panel [data-action="' + name + '"][data-value="' + value + '"]').click();
const save = async () => { await tab('settings'); await page.getByRole('button', { name: 'Save now' }).click(); };
const devButton = action => page.locator('[data-dev-action="' + action + '"]');
const panel = page.locator('.developer-panel');
const togglePanel = () => panel.locator('summary').click();
const preset = label => page.getByLabel('Scene quality').selectOption(label);
const follow = () => page.getByRole('button', { name: 'Track vehicle' }).click();
const cameraAt = id => wait(expected => window.probe.camera.position.toArray().every((value, i) =>
  Math.abs(value - expected[i]) < .25), complexes[id].camera);
const pose = () => page.evaluate(() => [...window.probe.camera.position, ...window.probe.controls.target]);
const stage = elapsed => wait(n => window.readGame().missions.at(-1)?.elapsed >= n, elapsed, 40_000);
const offer = async () => (await read()).offers.find(offer => offer.massKg <= 10_450);
const screenshot = async name => {
  const prefix = process.env.BROWSER_SCREENSHOT_PREFIX;
  if (prefix) await page.screenshot({ path: prefix + '-' + name + '.png' });
};

try {
  const served = await page.request.get(origin + '/');
  assert.equal(served.status(), 200);
  assert.ok((await served.text()).includes('v' + version.replace('-', '')));
  await page.goto(base);
  await ready();
  await speed(0);
  assert.equal(await panel.count(), 0);
  assert.equal(await page.locator('.tabs button').count(), 8);
  assert.equal(await page.evaluate(() => window.probe.facilityModels()), 13);
  await tab('settings');
  for (const [quality, far] of [['medium', 6700], ['high', 9200], ['low', 4750]]) {
    await preset(quality);
    await wait(expected => window.probe.camera.far === expected, far);
  }
  await page.getByLabel('Mute launch audio').check();
  for (const name of ['overview', 'contracts', 'inventory', 'fleet', 'facilities', 'missions', 'finances']) await tab(name);
  await tab('facilities');
  await action('facility-complex', 'works');
  await action('jump', 'facilities:warehouse');
  await action('expand', 'warehouse');
  await wait(() => window.probe.facilityModels() === 14);
  await screenshot('expansion');
  await tab('production');
  await action('production-view', 'new');
  const quantity = page.locator('#component-quantity');
  await quantity.fill('0');
  assert.equal(await page.locator('#order-component').isDisabled(), true);
  await quantity.fill('2');
  assert.match(await page.locator('#order-component').innerText(), /\$2,000,000/);
  await action('rocket', 'falcon-9-v1');
  const normalOrder = (await read()).orders[0].id;
  await page.locator('#priority-' + normalOrder).selectOption('high');
  await page.getByText('Component details', { exact: true }).click();
  assert.ok(await page.locator('#parts-' + normalOrder).evaluate(details => details.open));
  await tab('overview');
  await action('jump', 'production:' + normalOrder);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'production-item-' + normalOrder);
  await action('jump', 'facilities:structures');
  assert.match(await page.locator('#panel').innerText(), /2 fabrication bays → 4 fabrication bays/);
  await action('jump', 'production:' + normalOrder);
  await save();
  const production = (await read()).orders;
  await page.reload();
  await ready();
  assert.deepEqual((await read()).orders, production);
  await speed(100);
  await wait(() => window.readGame().transports.some(move => move.from === 'engine' && move.elapsed > .15));
  await speed(0);
  const freight = (await read()).transports;
  await wait(({ key, freight }) => JSON.stringify(JSON.parse(localStorage.getItem(key)).state.transports) ===
    JSON.stringify(freight), { key: saveKey, freight });
  await page.reload();
  await ready();
  assert.deepEqual((await read()).transports, freight);
  assert.equal((await read()).speed, 0);
  const normalSave = await stored(saveKey);
  console.log('Normal world: upgrades, presets, manual production save and autosaved moving freight survived reload.');

  await page.keyboard.press('Control+Shift+KeyD');
  await page.waitForURL(base + '?dev=1');
  await ready();
  assert.equal((await read()).expansions.length, 0);
  await togglePanel();
  await panel.getByLabel('Scenario', { exact: true }).selectOption('stress');
  await devButton('scenario').click();
  assert.ok((await read()).expansions.some(site => site.road));
  await togglePanel();
  await page.getByLabel('Camera location').selectOption('range');
  await cameraAt('range');
  await togglePanel();
  await panel.getByLabel('Scenario', { exact: true }).selectOption('logistics');
  await devButton('scenario').click();
  await togglePanel();
  await tab('facilities');
  await action('facility-complex', 'coast');
  await action('jump', 'facilities:hif');
  await action('expand', 'hif');
  await tab('production');
  await action('production-view', 'new');
  await action('rocket', 'falcon-9-v1');
  assert.ok((await read()).transports.every(move => move.elapsed === 0 && move.duration === 4));
  await togglePanel();
  await panel.getByLabel('Auto-refill components').check();
  await devButton('transport').click();
  assert.equal((await read()).orders[0].status, 'assembling');
  await devButton('production').click();
  assert.ok((await read()).transports.some(move => move.vehicleId));
  await devButton('transport').click();
  await panel.getByLabel('Scenario', { exact: true }).selectOption('launch');
  await devButton('scenario').click();
  assert.ok(await panel.getByLabel('Auto-refill rockets').isChecked());
  assert.equal(await stored(saveKey), normalSave);
  await togglePanel();
  await tab('settings');
  await page.getByLabel('Mute launch audio').uncheck();
  await tab('contracts');
  const chosen = await offer();
  await action('accept', chosen.id);
  await action('launch', chosen.id);
  assert.equal((await read()).missions[0].status, 'preparing');
  await speed(100);
  await stage(2);
  await speed(0);
  await save();
  const inFlight = (await read()).missions[0];
  assert.ok(await stored(testSaveKey));
  await page.reload();
  await ready();
  assert.deepEqual((await read()).missions[0], inFlight);
  assert.equal((await read()).speed, 0);
  assert.equal(await stored(saveKey), normalSave);
  await page.getByLabel('Camera location').selectOption('coast');
  await cameraAt('coast');
  await speed(5);
  await follow();
  await wait(() => window.probe.cameraMode().follows);
  await stage(8);
  await follow();
  await wait(() => !window.probe.cameraMode().returning);
  assert.equal((await read()).speed, 5);
  await follow();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await read()).speed, 0);
  await follow();
  await wait(() => !window.probe.cameraMode().returning);
  assert.equal((await read()).speed, 0);
  await speed(5);
  const before = await pose();
  await follow();
  await stage(17);
  const sound = await page.evaluate(() => window.launchSound);
  assert.deepEqual(sound.tones, [475, 475, 660]);
  assert.ok(sound.peakRumble > .6);
  let ascent = await page.evaluate(() => window.probe.rocketPose());
  assert.ok(Math.abs(ascent.position[0] - 2232.5) < .001 && Math.abs(ascent.position[2] - 802.5) < .001 && ascent.upright > .99999);
  await stage(26);
  assert.ok(await page.evaluate(() => window.probe.rocketPose().upright) < .999);
  assert.equal(await page.evaluate(() => window.probe.camera.far), 24_000);
  assert.equal(await page.evaluate(() => window.probe.renderer.capabilities.logarithmicDepthBuffer), true);
  const canvas = await page.locator('#world canvas').boundingBox();
  await page.mouse.move(canvas.x + canvas.width * .55, canvas.y + canvas.height * .5);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width * .58, canvas.y + canvas.height * .65, { steps: 6 });
  await page.mouse.up();
  await page.mouse.wheel(0, -180);
  await wait(() => window.probe.atmosphere.space.value > .2 && window.probe.atmosphere.space.value < .95);
  await screenshot('coast');
  await stage(36);
  assert.ok(await page.evaluate(() => window.probe.trackedY()) > 35);
  await screenshot('upper-stage');
  await stage(45);
  assert.equal(await page.evaluate(() => window.probe.ground.visible), false);
  await wait(() => document.getElementById('flight-hud').textContent.includes('Payload deployment'));
  await wait(() => window.readGame().missions[0].status === 'complete');
  await wait(() => !window.probe.cameraMode().returning);
  const currentPose = await pose();
  assert.ok(before.every((value, i) => Math.abs(value - currentPose[i]) < 1e-6));
  assert.equal(await page.evaluate(() => window.probe.camera.far), 4750);
  await speed(0);
  const delivered = await read();
  assert.equal(delivered.contracts[0].status, 'delivered');
  assert.deepEqual(delivered.ledger.filter(entry => entry.label.includes('payload delivery')).map(entry => entry.amount),
    [chosen.award - Math.round(chosen.award * .2)]);
  await tab('settings');
  await page.getByLabel('Automatically track a new launch').uncheck();
  await tab('contracts');
  const second = await offer();
  await action('accept', second.id);
  await tab('facilities');
  await action('facility-complex', 'coast');
  await action('jump', 'facilities:pad1');
  await action('focus-site', 'pad1');
  await tab('missions');
  await action('launch', second.id);
  assert.equal((await read()).missions.at(-1).status, 'preparing');
  await speed(100);
  await wait(() => window.readGame().missions.at(-1).elapsed >= 17);
  await speed(0);
  assert.equal(await page.evaluate(() => window.probe.cameraMode().follows), false);
  ascent = await page.evaluate(() => window.probe.rocketPose());
  assert.ok(Math.abs(ascent.position[0] - 2232.5) < .001 && ascent.upright > .99999);
  await screenshot('ground');
  await togglePanel();
  await devButton('mission').click();
  assert.equal((await read()).missions.length, 1);
  await devButton('reset').click();
  assert.equal((await read()).missions.length, 0);
  assert.equal(await stored(saveKey), normalSave);
  await panel.getByLabel('Scenario', { exact: true }).selectOption('launch');
  await devButton('scenario').click();
  await togglePanel();
  await tab('facilities');
  await action('facility-complex', 'coast');
  await action('jump', 'facilities:pad1');
  await action('expand', 'pad1');
  await action('facility-complex', 'coast');
  await action('jump', 'facilities:hif');
  await action('expand', 'hif');
  await togglePanel();
  await devButton('transport').click();
  await togglePanel();
  await tab('contracts');
  const pair = [(await offer()).id];
  await action('accept', pair[0]);
  pair.push((await offer()).id);
  await action('accept', pair[1]);
  await tab('fleet');
  const vehicle = (await read()).fleet.find(vehicle => vehicle.status === 'ready');
  await page.locator('#reserve-' + vehicle.id).selectOption(String(pair[0]));
  assert.equal((await read()).fleet.find(item => item.id === vehicle.id).contractId, pair[0]);
  await tab('missions');
  await action('launch', pair[0]);
  await action('launch', pair[1]);
  const ids = (await read()).missions.map(mission => mission.id);
  await speed(100);
  await wait(() => window.probe.visibleRockets() === 2);
  await speed(5);
  await action('follow', ids[0]);
  await wait(id => window.probe.cameraMode().followId === id, ids[0]);
  await action('follow', ids[1]);
  await wait(id => window.probe.cameraMode().followId === id, ids[1]);
  await action('follow', ids[1]);
  await wait(() => !window.probe.cameraMode().returning);
  assert.equal((await read()).speed, 5);
  await speed(0);
  await togglePanel();
  await devButton('reset').click();
  await devButton('exit').click();
  await page.waitForURL(base);
  await ready();
  assert.equal(await panel.count(), 0);
  assert.equal(await stored(saveKey), normalSave);
  assert.deepEqual((await read()).transports, freight);
  await page.goto(base + '?dev=1');
  await ready();
  assert.equal((await read()).expansions.length, 0);
  await page.keyboard.press('Control+Alt+KeyD');
  await page.waitForURL(base);
  await ready();
  assert.equal(await panel.count(), 0);
  assert.deepEqual([...assets].sort(), ['assets/terrain/aerial-sand.jpg', 'assets/terrain/forest-floor.jpg']);
  assert.deepEqual(errors, []);
  console.log('Test world: isolated saves, freight, countdown and ignition signals, 60s flight, camera return, payout, both launch menus and concurrent mission tracking passed.');
} catch (error) {
  if (errors.length) console.error(errors);
  throw error;
} finally {
  await browser.close();
}
