import { technologies } from '../data/research.js';
import { missionFailures } from '../systems/reliability.js';
import { developerOptions } from '../systems/developer-options.js';
import { developerScenarios, testCapitalLimit } from '../systems/developer-tools.js';

const control = (id, label) => `<button type="button" data-dev-action="${id}">${label}</button>`;
const overrides = (...ids) => ids.map(id =>
  `<label><input type="checkbox" name="${id}"> ${developerOptions[id]}</label>`).join('');
const group = (name, body) => `<fieldset><legend>${name}</legend>${body}</fieldset>`;

export function createDeveloperPanel(actions) {
  const panel = document.createElement('details');
  panel.className = 'developer-panel';
  panel.innerHTML = `
    <summary>Developer Test World</summary>
    <div class="developer-controls">
      ${group('World', `<div class="developer-scenario">
        <label for="developer-scenario">Scenario</label>
        <select id="developer-scenario">
          ${Object.entries(developerScenarios).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
        </select>
        ${control('scenario', 'Start fresh scenario')}
      </div><div class="developer-actions">${control('facilities', 'Maximize facilities')}
        ${control('reset', 'Reset test world')}${control('exit', 'Exit Developer Mode')}</div>`)}
      ${group('Economy', `${overrides('unlimitedFunds', 'renewContracts')}
        <form><label>Company capital (USD)
          <input name="capital" type="number" step="1" min="-${testCapitalLimit}" max="${testCapitalLimit}" required>
        </label><button>Set capital</button></form>
        <div class="developer-actions">${control('offers', 'Generate contract offers')}</div>
        <form><label>Company reputation <input name="reputation" type="number" step="1" min="0" max="100" required></label><button>Set reputation</button></form>`)}
      ${group('Production', `${overrides('refillComponents', 'instantProduction', 'instantTransport')}
        <div class="developer-actions">${control('production', 'Complete production')}${control('transport', 'Complete transports')}</div>`)}
      ${group('R&D', `${overrides('instantResearch', 'instantPrototypes')}
        <div class="developer-actions">${control('research-advance', 'Advance engineering by 25%')}
          ${control('research-complete', 'Complete engineering')}${control('prototypes', 'Complete prototype orders')}</div>
        <div class="developer-scenario"><label for="developer-technology">Technology</label>
          <select id="developer-technology">${Object.entries(technologies).filter(([, tech]) => tech.department)
            .map(([id, tech]) => `<option value="${id}">${tech.name}</option>`).join('')}</select>
          ${control('research-qualify', 'Simulate qualification')}</div>
        <div class="developer-actions"><button type="button" data-action="jump" data-value="facilities:test_workshop">Open research upgrades</button></div>`)}
      ${group('Continuous development', `<div class="developer-scenario">
        <label for="developer-development">Project</label><select id="developer-development"></select></div>
        <div class="developer-actions">${control('unlock-v11', 'Unlock Falcon 9 v1.1')}
          ${control('development-engineering', 'Complete current engineering')}
          ${control('development-exhaust-budget', 'Exhaust budget')}
          ${control('development-exhaust-potential', 'Exhaust technical potential')}</div>`)}
      ${group('Testing', `${overrides('instantPreparation')}
        <label>Next ground test only<select name="force-ground"><option value="">Use simulation odds</option><option value="success">Force success</option>
          <option value="partial">Force partial success</option><option value="failure">Force failure</option></select></label>`)}
      ${group('Missions', `${overrides('refillRockets', 'ignoreLaunchCooldown')}
        <label>Next launch attempt only<select name="force-mission"><option value="">Use simulation odds</option><option value="success">Force success</option>
          <option value="abort">Force launch abort</option>${Object.entries(missionFailures).map(([id, cause]) =>
            `<option value="${id}">Force ${cause.name.toLowerCase()}</option>`).join('')}</select></label>
        <div class="developer-actions">${control('mission', 'Reset active mission')}</div>`)}
    </div>`;
  document.querySelector('.game').append(panel);
  const selector = panel.querySelector('#developer-scenario'), technology = panel.querySelector('#developer-technology');
  const development = panel.querySelector('#developer-development');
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
    void run(action, action === 'research-qualify' ? technology.value : action.startsWith('development-') ? development.value : selector.value);
  });
  panel.addEventListener('change', event => {
    const { name, value, checked, type } = event.target;
    if (name.startsWith('force-')) void run(name, value);
    if (type === 'checkbox') void run('override', { name, checked });
  });
  panel.querySelectorAll('form').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault();
    const input = form.querySelector('input');
    void run(input.name, input.valueAsNumber);
  }));
  return {
    projects(projects, label) {
      const current = development.value;
      const options = projects.map(project => [String(project.id), label(project)]);
      if (options.length === development.options.length && options.every(([id, name], i) =>
        development.options[i].value === id && development.options[i].text === name)) return;
      development.replaceChildren(...options.map(([id, name]) => new Option(name, id)));
      if (options.some(([id]) => id === current)) development.value = current;
    },
    outcomes(ground, mission) {
      for (const [kind, value] of [['ground', ground], ['mission', mission]]) {
        const select = panel.querySelector(`select[name="force-${kind}"]`);
        if (select.value !== (value ?? '')) select.value = value ?? '';
      }
    },
    sync(options) {
      for (const input of panel.querySelectorAll('input[type="checkbox"]')) input.checked = options[input.name] === true;
    },
  };
}
