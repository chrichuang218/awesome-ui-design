import { resources } from './resources.js';
import { categories, intents, projectTypes, usesProjectType, getRoute, filterResources, makePrompt } from './catalog.js';
import { facets, resourceMeta, resourceStatus } from './portal-data.js';
import { resourceShots } from './resource-shots.js';
import { installCommands } from './install.js';
import { xHeat } from './x-heat.js';
import { colors } from './colors.js';
import { avatar, byId, chipStyle, count, esc, external, facts, heatReadout, hueOrder, labels, plain, priceLabel, routeSteps, shortDate } from './render.js';
import { createFan } from './fan.js';
import { bindLights, copyText, morph, notify } from './shared.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const base = import.meta.env.BASE_URL;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const sorts = ['color', 'newest', 'curated', 'name'];
const pick = (key, allowed, fallback) => (allowed.includes(params.get(key)) ? params.get(key) : fallback);
const state = {
  intent: pick('intent', intents.map(item => item.id), 'inspire'),
  project: pick('project', projectTypes.map(item => item.id), 'product'),
  category: pick('category', Object.keys(categories), 'all'),
  query: params.get('q') || '',
  sort: pick('sort', sorts, 'color'),
  view: pick('view', ['colors', 'shots'], 'colors'),
  ...Object.fromEntries(Object.entries(facets).map(([key, facet]) => [key, pick(key, Object.keys(facet.options), '')])),
  selected: []
};
const shortName = resource => resource.name.replace(/[（(].*?[)）]/g, '').trim();

function syncUrl() {
  const url = new URL(location.href);
  const values = {
    intent: state.intent === 'inspire' ? '' : state.intent,
    project: usesProjectType(state.intent) && state.project !== 'product' ? state.project : '',
    category: state.category === 'all' ? '' : state.category,
    q: state.query.trim(),
    sort: state.sort === 'color' ? '' : state.sort,
    view: state.view === 'colors' ? '' : state.view,
    use: state.use, stack: state.stack, price: state.price
  };
  for (const [key, value] of Object.entries(values)) value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
}

/* 色卡墙：卡片在构建时已写入 HTML，这里只负责显隐、排序和位移动画。 */
const wall = $('#resources');
const cards = new Map($$('#resources .chip').map(card => [card.dataset.id, card]));
const order = {
  color: hueOrder,
  curated: resources.map(resource => resource.id),
  newest: resources.map(resource => resource.id).reverse(),
  name: [...resources].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')).map(resource => resource.id)
};
const isFiltering = () => state.category !== 'all' || Boolean(state.query.trim()) || Object.keys(facets).some(key => state[key]);

function renderWall(animate = true) {
  const visible = new Set(filterResources(state.query, state.category, state).map(resource => resource.id));
  const animated = animate && !calm.matches;
  const limit = innerHeight + 260;
  const before = new Map();
  if (animated) for (const [id, card] of cards) {
    if (card.hidden) continue;
    const box = card.getBoundingClientRect();
    if (box.bottom > -260 && box.top < limit) before.set(id, box);
  }
  const focused = document.activeElement;
  const sequence = order[state.sort];
  if (sequence.some((id, index) => wall.children[index] !== cards.get(id))) wall.append(...sequence.map(id => cards.get(id)));
  for (const [id, card] of cards) card.hidden = !visible.has(id);
  if (focused !== document.activeElement && wall.contains(focused)) focused.focus({ preventScroll: true });
  if (animated) {
    const moves = [];
    for (const [id, card] of cards) {
      if (card.hidden) continue;
      const after = card.getBoundingClientRect();
      if (after.bottom < -260 || after.top > limit) continue;
      moves.push([card, before.get(id), after]);
    }
    for (const [card, from, to] of moves) {
      for (const running of card.getAnimations()) running.cancel();
      const frames = from
        ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }];
      if (from && Math.abs(from.left - to.left) + Math.abs(from.top - to.top) < 1) continue;
      card.animate(frames, { duration: from ? 520 : 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }
  const filtering = isFiltering();
  $('#category-title').textContent = categories[state.category];
  $('#result-count').textContent = filtering ? `找到 ${visible.size} 个资源` : `共 ${visible.size} 个资源`;
  $('#clear-filter').hidden = !filtering || visible.size === 0;
  $('#empty').hidden = visible.size > 0;
  for (const button of $$('[data-category]')) button.setAttribute('aria-pressed', String(button.dataset.category === state.category));
}
function renderView() {
  wall.dataset.view = state.view;
  for (const button of $$('[data-view-mode]')) button.setAttribute('aria-pressed', String(button.dataset.viewMode === state.view));
}

/* 色卡扇 */
const hub = $('#hub-dial');
const fan = createFan({
  root: $('#fan'),
  canvas: $('#fan canvas'),
  items: hueOrder.map(id => ({ id, short: shortName(byId.get(id)) })),
  onFocus(id, index, count) {
    const resource = byId.get(id);
    $('#hub-kind').textContent = `${categories[resource.category]} · ${resourceStatus[id]?.label || priceLabel(id)}`;
    $('#hub-name').textContent = shortName(resource);
    $('#hub-text').textContent = resource.description;
    $('#hub-visit').href = resource.url;
    $('#hub-visit').target = '_blank';
    $('#hub-visit').rel = 'noopener noreferrer';
    $('#hub-visit').textContent = '打开官网';
    hub.setAttribute('aria-valuemax', count);
    hub.setAttribute('aria-valuenow', index + 1);
    hub.setAttribute('aria-valuetext', `${resource.name}，${categories[resource.category]}`);
  },
  onOpen: id => showDetail(id)
});
$('#fan').classList.add('is-live');
Object.entries({ role: 'slider', tabindex: '0', 'aria-label': '转动色卡扇，用左右方向键切换资源，按回车查看', 'aria-valuemin': '1' }).forEach(([name, value]) => hub.setAttribute(name, value));
hub.addEventListener('keydown', event => {
  if (event.target !== hub) return;
  const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 8, PageDown: -8 };
  if (steps[event.key]) fan.move(steps[event.key]);
  else if (event.key === 'Home') fan.to(0);
  else if (event.key === 'End') fan.to(fan.count - 1);
  else if (event.key === 'Enter' || event.key === ' ') fan.open();
  else return;
  event.preventDefault();
});
const foldFan = () => fan.filter(resources.filter(resource => state.category === 'all' || resource.category === state.category).map(resource => resource.id));

/* 近期热门 */
let heatId = Object.keys(xHeat).reduce((best, id) => (xHeat[id].likes > xHeat[best].likes ? id : best));
function selectHeat(id) {
  if (id !== heatId) { heatId = id; $('#heat-readout').innerHTML = heatReadout(id); }
  for (const bar of $$('[data-heat]')) bar.dataset.heat === id ? bar.setAttribute('aria-current', 'true') : bar.removeAttribute('aria-current');
}
for (const [index, bar] of $$('[data-heat]').entries()) {
  bar.style.setProperty('--n', index);
  bar.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') selectHeat(bar.dataset.heat); });
  bar.addEventListener('focus', () => selectHeat(bar.dataset.heat));
}

/* 怎么选 */
function renderGuide(fresh = true) {
  for (const button of $$('[data-intent]')) button.setAttribute('aria-pressed', String(button.dataset.intent === state.intent));
  for (const button of $$('[data-project]')) button.setAttribute('aria-pressed', String(button.dataset.project === state.project));
  $('#project-options').hidden = !usesProjectType(state.intent);
  $('#project-question').textContent = state.intent === 'inspire' ? '你想参考哪类界面？' : '你想设计什么？';
  const route = getRoute(state.intent, state.project);
  $('#route-title').textContent = route.title;
  $('#route-description').textContent = route.description;
  const list = $('#route-items');
  list.innerHTML = routeSteps(state.intent, state.project, base);
  list.classList.remove('is-fresh');
  if (fresh) { void list.offsetWidth; list.classList.add('is-fresh'); }
}

/* 快速查看 */
function showDetail(id, from) {
  const resource = byId.get(id);
  if (!resource) return;
  const status = resourceStatus[id];
  const heat = xHeat[id];
  const install = installCommands[id];
  const selected = state.selected.includes(id);
  $('#detail-body').innerHTML = `<div class="pick-face" style="${chipStyle(id)}">${avatar(resource, base)}${resourceShots.has(id) ? `<img class="pick-shot" src="${base}shots/${id}.webp" alt="${esc(resource.name)} 网站截图" width="640" height="400">` : ''}<button class="hex" type="button" data-hex="${colors[id]}" aria-label="复制色值 ${colors[id].toUpperCase()}">${colors[id].toUpperCase()}</button></div>
<div class="pick-copy" tabindex="-1"><p class="pick-kind">${categories[resource.category]}</p><h2 id="detail-title">${esc(resource.name)}</h2><p class="pick-lead">${esc(resource.description)}</p>${status ? `<p class="pick-status">${esc(status.label)}</p>` : ''}${facts(resource)}
${install ? `<div class="command"><code translate="no">${esc(install)}</code><button type="button" data-copy-command="${id}" aria-label="复制安装命令">复制</button></div>` : ''}${resource.note ? `<p class="pick-note">${esc(plain(resource.note))}</p>` : ''}${heat ? `<p class="pick-note">${esc(heat.author)} 在 ${shortDate(heat.postedAt)}发布的帖子获得 ${count(heat.likes, '个赞')}、${count(heat.bookmarks, '次收藏')}。<a href="${esc(heat.url)}" target="_blank" rel="noopener noreferrer">查看原帖</a></p>` : ''}
<div class="pick-actions">${external(resource.url, resource.category === 'skills' ? '打开 Skill' : '打开官网', 'solid primary-link')}<a class="quiet" href="${base}resources/${id}.html">详情与替代</a></div>
<div class="pick-links"><button class="text-link" type="button" data-resource-copy="${id}">复制名称与链接</button><button class="text-link" type="button" data-compare="${id}" aria-pressed="${selected}">${selected ? '移出对比' : '加入对比'}</button>${resource.related.map(item => external(item.url, item.label, 'text-link')).join('')}</div></div>`;
  const dialog = $('#detail');
  morph(from, () => { dialog.showModal(); return dialog.querySelector('.pick-face'); });
}

/* 对比 */
function renderSelection() {
  for (const [id, card] of cards) {
    const chosen = state.selected.includes(id);
    const button = card.querySelector('.chip-compare');
    button.setAttribute('aria-pressed', String(chosen));
    button.setAttribute('aria-label', `${chosen ? '移出对比' : '加入对比'} ${byId.get(id).name}`);
  }
  $('#compare-tray').hidden = state.selected.length === 0;
  const open = $('#compare-open');
  open.disabled = state.selected.length < 2;
  open.textContent = state.selected.length < 2 ? '再选一个' : `对比 ${state.selected.length} 个`;
  const holder = $('#compare-names');
  for (const button of [...holder.children]) if (!state.selected.includes(button.dataset.remove)) button.remove();
  for (const id of state.selected) if (!holder.querySelector(`[data-remove="${id}"]`)) holder.insertAdjacentHTML('beforeend', `<button type="button" data-remove="${id}" style="${chipStyle(id)}" aria-label="移出对比 ${esc(byId.get(id).name)}"><span>${esc(shortName(byId.get(id)))}</span><span aria-hidden="true">×</span></button>`);
}
function toggleCompare(id) {
  if (state.selected.includes(id)) state.selected = state.selected.filter(item => item !== id);
  else if (state.selected.length < 3) state.selected.push(id);
  else { notify('最多对比 3 个资源，请先移除一个。'); return; }
  renderSelection();
}
function showComparison() {
  $('#comparison-body').innerHTML = state.selected.map(id => {
    const resource = byId.get(id);
    const meta = resourceMeta[id];
    const rows = [['分类', categories[resource.category]], ['用途', labels('use', meta.uses)], ['技术栈', labels('stack', meta.stacks)], ['费用', facets.price.options[meta.price] + (resourceStatus[id] ? `，${resourceStatus[id].label}` : '')]];
    return `<article class="versus" style="${chipStyle(id)}"><div class="versus-face">${avatar(resource, base)}</div><h3><a href="${base}resources/${id}.html">${esc(resource.name)}</a></h3><p>${esc(resource.description)}</p><dl>${rows.map(([term, value]) => `<div><dt>${term}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><div class="pick-actions">${external(resource.url, '打开官网', 'solid primary-link')}</div></article>`;
  }).join('');
  $('#comparison').showModal();
}

/* 事件 */
function applyFilters({ fold = false } = {}) {
  renderWall();
  syncUrl();
  if (fold) foldFan();
}
function resetFilters() {
  state.query = '';
  state.category = 'all';
  for (const key of Object.keys(facets)) { state[key] = ''; $(`#filter-${key}`).value = ''; }
  $('#search').value = '';
  applyFilters({ fold: true });
  $('#search').focus({ preventScroll: true });
}
const copy = async (text, message) => {
  if (await copyText(text)) { notify(message); return; }
  $('#prompt-text').value = text;
  $('#prompt-fallback').showModal();
  $('#prompt-text').select();
};

// 图标加载失败时露出名称字标。
document.addEventListener('error', event => { if (event.target instanceof HTMLImageElement && event.target.hasAttribute('data-resource-icon')) event.target.remove(); }, true);
for (const image of $$('img[data-resource-icon]')) if (image.complete && image.src && image.naturalWidth === 0 && image.loading !== 'lazy') image.remove();

// 进入详情页时，让被点的那张色卡展开成详情页的色块。
let leaving;
const settle = () => { if (leaving) leaving.style.viewTransitionName = ''; leaving = null; };
addEventListener('pageshow', settle);
document.addEventListener('click', event => {
  const link = event.target.closest('.chip a, #detail a, .step a');
  if (link?.pathname.includes('/resources/') && link.origin === location.origin) {
    settle();
    leaving = link.closest('.chip')?.querySelector('.chip-face') || link.closest('.step')?.querySelector('.step-face') || $('#detail .pick-face');
    leaving.style.viewTransitionName = 'page-face';
  }
  if (event.target.closest('[data-search]')) {
    event.preventDefault();
    focusSearch();
    return;
  }
  const button = event.target.closest('button');
  if (!button) return;
  const { dataset: data } = button;
  if (data.intent) { state.intent = data.intent; renderGuide(); syncUrl(); }
  if (data.project) { state.project = data.project; renderGuide(); syncUrl(); }
  if (data.category) { state.category = data.category; applyFilters({ fold: true }); }
  if (data.viewMode) { state.view = data.viewMode; renderView(); syncUrl(); }
  if (data.detail) showDetail(data.detail, button.matches('.chip-face, .step-face') ? button : null);
  if (button.hasAttribute('data-close')) button.closest('dialog').close();
  if (data.hex) void copy(data.hex, `已复制 ${data.hex.toUpperCase()}`);
  if (data.copyCommand) void copy(installCommands[data.copyCommand], '已复制安装命令');
  if (data.resourceCopy) { const resource = byId.get(data.resourceCopy); void copy(`${resource.name}\n${resource.url}\n${resource.description}`, '已复制名称与链接'); }
  if (data.compare) {
    toggleCompare(data.compare);
    if (button.closest('#detail')) { const chosen = state.selected.includes(data.compare); button.textContent = chosen ? '移出对比' : '加入对比'; button.setAttribute('aria-pressed', String(chosen)); if (chosen) notify(state.selected.length > 1 ? '已加入对比，滚动到资源列表即可打开' : '已加入对比，再选一个就能并排看'); }
  }
  if (data.remove) {
    const index = state.selected.indexOf(data.remove);
    toggleCompare(data.remove);
    const next = state.selected[Math.min(index, state.selected.length - 1)];
    (next ? $(`[data-remove="${next}"]`) : $('#search')).focus({ preventScroll: true });
  }
});
let typing;
$('#search').addEventListener('input', event => {
  state.query = event.target.value;
  clearTimeout(typing);
  typing = setTimeout(applyFilters, 60);
});
$('#sort').addEventListener('change', event => { state.sort = event.target.value; applyFilters(); });
$('#facets').addEventListener('change', event => {
  const key = event.target.dataset.facet;
  if (!Object.hasOwn(facets, key)) return;
  state[key] = event.target.value;
  applyFilters();
});
$('#reset').addEventListener('click', resetFilters);
$('#clear-filter').addEventListener('click', resetFilters);
$('#hub-open').addEventListener('click', () => fan.open());
$('#copy-prompt').addEventListener('click', () => void copy(makePrompt(state.intent, state.project), '已复制提示词，可以粘贴到 AI 对话中'));
$('#compare-clear').addEventListener('click', () => { state.selected = []; renderSelection(); $('#search').focus({ preventScroll: true }); });
$('#compare-open').addEventListener('click', showComparison);

for (const dialog of $$('dialog')) {
  let outside = false;
  const beyond = event => { const box = dialog.getBoundingClientRect(); return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom; };
  dialog.addEventListener('pointerdown', event => { outside = event.target === dialog && beyond(event); });
  dialog.addEventListener('click', event => { if (outside && event.target === dialog && beyond(event)) dialog.close(); outside = false; });
}
function focusSearch() {
  $('#library').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
  $('#search').focus({ preventScroll: true });
}
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input, textarea, select') || $('dialog[open]')) return;
  event.preventDefault();
  focusSearch();
});
for (const item of $$('#site-menu a')) item.addEventListener('click', () => $('#site-menu').hidePopover());

const heatChart = $('#heat-chart');
if (!calm.matches && 'IntersectionObserver' in window && heatChart.getBoundingClientRect().top > innerHeight) {
  heatChart.style.visibility = 'hidden';
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    heatChart.style.visibility = '';
    heatChart.classList.add('reveal');
  }, { rootMargin: '0px 0px -18% 0px' }).observe(heatChart);
}

// 扇心按钮在屏幕上时收起对比栏，避免互相遮挡。
new IntersectionObserver(([entry]) => $('#compare-tray').classList.toggle('is-away', entry.isIntersecting)).observe($('.hub-actions'));

bindLights();
$('#search').value = state.query;
$('#sort').value = state.sort;
for (const key of Object.keys(facets)) $(`#filter-${key}`).value = state[key];
selectHeat(heatId);
renderGuide(false);
renderView();
renderWall(false);
if (state.category !== 'all') foldFan(); else fan.select('r85');
syncUrl();
if (location.hash === '#search') focusSearch();
