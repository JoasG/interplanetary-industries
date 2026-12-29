import { calendar } from '../core/clock.js';
import { day } from '../data/scenario.js';

const cashFormat = new Intl.NumberFormat('en-US', { currency: 'USD', style: 'currency', maximumFractionDigits: 0 });
export const numeric = new Intl.NumberFormat('en-US');
export const usd = value => cashFormat.format(value);
export const date = minutes => calendar(minutes).date;
export const escape = value => String(value).replace(/[&<>"']/g, symbol => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[symbol]));

export const stats = rows => `<dl class="stats">${rows.map(([key, value, tone = '']) =>
  `<div><dt>${key}</dt><dd class="${tone}">${value}</dd></div>`).join('')}</dl>`;
export const title = text => `<header class="panel-heading"><h2>${text}</h2></header>`;
export const section = (name, content) => `<section class="facility-section"><h3>${name}</h3>${content}</section>`;
export const card = (name, content, subtitle = '') =>
  `<article class="card"><h3>${name}</h3>${subtitle ? `<p>${subtitle}</p>` : ''}${content}</article>`;
export const button = (action, text, value = '', reason = '', tone = 'secondary') =>
  `<button type="button" class="${tone}" data-action="${action}" data-value="${value}" ${reason ? 'disabled' : ''}>${text}</button>`;
export const hint = reason => reason ? `<p class="action-detail">${reason}</p>` : '';
export const bar = (label, key) =>
  `<div class="metric-progress"><header><span>${label}</span><span data-live="${key}-text"></span></header>
   <progress aria-label="${label}" data-live="${key}" max="1"></progress></div>`;

export const jump = (tab, id, label) => button('jump', label, `${tab}:${id ?? ''}`);
export const target = (tab, id, content) => `<div id="${tab}-item-${id}" class="panel-item" tabindex="-1">${content}</div>`;
export const capitalize = text => text[0].toUpperCase() + text.slice(1);
export const timeLeft = (state, time) => time <= state.minutes ? 'Available' : `In ${Math.ceil((time - state.minutes) / day)} game days`;
