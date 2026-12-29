import { developerOptions } from '../systems/developer-options.js';
import { developerScenarios, testCapitalLimit } from '../systems/developer-tools.js';

export function createDeveloperPanel(actions) {
  const panel = document.createElement('details');
  panel.className = 'developer-panel';
  panel.innerHTML = `
    <summary>Developer Test World</summary>
    <div class="developer-controls">
      <div class="developer-scenario">
        <label for="developer-scenario">Scenario</label>
        <select id="developer-scenario">
          ${Object.entries(developerScenarios).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
        </select>
        <button type="button" data-dev-action="scenario">Start fresh scenario</button>
      </div>
      <fieldset><legend>Overrides</legend>
        ${Object.entries(developerOptions).map(([id, label]) =>
          `<label><input type="checkbox" name="${id}"> ${label}</label>`).join('')}
      </fieldset>
      <form>
        <label>Company capital (USD) <input name="capital" type="number" step="1" min="-${testCapitalLimit}" max="${testCapitalLimit}" required></label>
        <button>Set capital</button>
      </form>
      <div class="developer-actions">
        <button type="button" data-dev-action="production">Complete production</button>
        <button type="button" data-dev-action="transport">Complete transports</button>
        <button type="button" data-dev-action="offers">Generate contract offers</button>
        <button type="button" data-dev-action="mission">Reset active mission</button>
        <button type="button" data-dev-action="facilities">Maximize facilities</button>
        <button type="button" data-dev-action="reset">Reset test world</button>
        <button type="button" data-dev-action="exit">Exit Developer Mode</button>
      </div>
    </div>`;
  document.querySelector('.viewport').append(panel);
  const selector = panel.querySelector('select');
  const controls = panel.querySelector('fieldset');
  let busy = false;

  async function run(action, value) {
    if (busy) return;
    busy = true;
    try {
      await actions.run(action, value);
    } catch (error) {
      actions.error(error.message);
    } finally {
      busy = false;
    }
  }

  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-dev-action]')?.dataset.devAction;
    if (!action) return;
    if (['scenario', 'reset'].includes(action) && !window.confirm('Replace the current developer test world?')) return;
    void run(action, selector.value);
  });
  controls.addEventListener('change', event => {
    const { name, checked } = event.target;
    void run('override', { name, checked });
  });
  panel.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    void run('capital', event.target.elements.capital.valueAsNumber);
  });
  return {
    sync(options) {
      for (const input of controls.querySelectorAll('input')) input.checked = options[input.name] === true;
    },
  };
}
