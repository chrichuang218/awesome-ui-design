// 首页预渲染、浏览器端和静态详情页共用的 HTML 片段。
import { resources } from './resources.js';
import { categories, getRoute, intents, projectTypes } from './catalog.js';
import { facets, resourceMeta, resourceStatus, collections } from './portal-data.js';
import { resourceIcons } from './resource-icons.js';
import { resourceShots } from './resource-shots.js';
import { resourceIdentity } from './resource-identity.js';
import { installCommands } from './install.js';
import { xHeat } from './x-heat.js';
import { colors, inkOn, underLight, byHue } from './colors.js';
import { icon } from './icons.js';

export const SITE = 'https://design.chricai.com';
export const REPO = 'https://github.com/chrichuang218/awesome-ui-design';
export const byId = new Map(resources.map(resource => [resource.id, resource]));
export const hueOrder = byHue(resources).map(resource => resource.id);

export const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
export const plain = value => value.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
export const chipStyle = id => `--c:${colors[id]};--day:${inkOn(colors[id])};--warm:${inkOn(underLight(colors[id], 'warm'))}`;
export const labels = (facet, values) => values.map(value => facets[facet].options[value]).filter(Boolean).join('、');
export const priceLabel = id => { const { price } = resourceMeta[id]; return price === 'unknown' ? '费用待核实' : facets.price.options[price]; };
export const compact = value => (value >= 10000 ? `${(value / 10000).toFixed(value >= 1000000 ? 0 : 1).replace(/\.0$/, '')} 万` : value.toLocaleString('en-US'));
/** 数字和量词的间距：1.2 万个赞 / 2,297 个赞。 */
export const count = (value, unit) => `${compact(value)}${value >= 10000 ? '' : ' '}${unit}`;
export const shortDate = value => { const [, month, day] = value.split('-').map(Number); return `${month} 月 ${day} 日`; };
export const external = (url, label, className = '') => `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('arrow')}</a>`;

export function avatar(resource, base = './') {
  const { monogram } = resourceIdentity(resource);
  const visual = resourceIcons[resource.id];
  return `<span class="avatar" aria-hidden="true"><b>${esc(monogram)}</b>${visual ? `<img data-resource-icon src="${esc(base + visual.file)}" alt="" width="32" height="32" loading="lazy" decoding="async">` : ''}</span>`;
}

const plusMinus = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/><path class="bar" d="M8 3v10"/></svg>';

export function chip(resource, base = './') {
  const { id, name } = resource;
  const shot = resourceShots.has(id);
  const install = installCommands[id];
  const status = resourceStatus[id];
  const under = shot
    ? `<img class="chip-shot" src="${base}shots/${id}.webp" alt="" width="640" height="400" loading="lazy" decoding="async">`
    : install ? `<code class="chip-install" translate="no">${esc(install)}</code>` : '';
  return `<article class="chip" data-id="${id}" style="${chipStyle(id)}">
  <button class="chip-face${under ? ' can-peel' : ''}" type="button" data-detail="${id}" aria-label="快速查看 ${esc(name)}">${under}<span class="chip-cover">${avatar(resource, base)}</span></button>
  <div class="chip-label">
    <h3><a href="${base}resources/${id}.html">${esc(name)}</a></h3>
    <p>${esc(resource.description)}</p>
    <div class="chip-foot"><span>${categories[resource.category]}</span><span class="${status ? 'is-status' : ''}">${status ? esc(status.label) : priceLabel(id)}</span></div>
  </div>
  <button class="chip-compare" type="button" data-compare="${id}" aria-pressed="false" aria-label="加入对比 ${esc(name)}">${plusMinus}</button>
</article>`;
}

export function strip(collection, base = './', heading = 'h3') {
  return `<a class="strip" href="${base}collections/${collection.id}.html">
  <span class="strip-label"><${heading}>${esc(collection.title)}</${heading}><small>${collection.items.length} 个资源</small></span>
  ${collection.items.map(({ id }) => `<span class="strip-band" style="${chipStyle(id)}"><span>${esc(byId.get(id).name.replace(/（.*?）/g, ''))}</span></span>`).join('')}
</a>`;
}

/** 热门色柱：高度与单条帖子的点赞数成正比，按发布日期排列。 */
export const heatOrder = Object.keys(xHeat).sort((a, b) => xHeat[a].postedAt.localeCompare(xHeat[b].postedAt) || a.localeCompare(b));
export function heatBars() {
  const top = Math.max(...heatOrder.map(id => xHeat[id].likes));
  return heatOrder.map(id => {
    const heat = xHeat[id];
    const { name } = byId.get(id);
    return `<li><button type="button" class="heat-bar" data-detail="${id}" data-heat="${id}" style="${chipStyle(id)};--h:${(heat.likes / top).toFixed(4)}" aria-label="${esc(name)}，${shortDate(heat.postedAt)}发布，${heat.likes.toLocaleString('en-US')} 个赞"><span class="heat-count">${compact(heat.likes)}</span><span class="heat-fill"></span><span class="heat-name">${esc(name)}</span><span class="heat-date">${heat.postedAt.slice(5).replace('-', '.')}</span></button></li>`;
  }).join('');
}
export function heatReadout(id) {
  const heat = xHeat[id];
  const resource = byId.get(id);
  return `<p class="heat-title"><i style="${chipStyle(id)}"></i>${esc(resource.name)}</p><p>${esc(resource.description)}</p><dl><div><dt>点赞</dt><dd>${compact(heat.likes)}</dd></div><div><dt>收藏</dt><dd>${compact(heat.bookmarks)}</dd></div><div><dt>浏览</dt><dd>${compact(heat.views)}</dd></div></dl>${external(heat.url, `看 @${heat.handle} 的原帖`, 'text-link')}`;
}

export function facts(resource) {
  const meta = resourceMeta[resource.id];
  return `<dl class="facts"><div><dt>用途</dt><dd>${esc(labels('use', meta.uses))}</dd></div><div><dt>技术栈</dt><dd>${esc(labels('stack', meta.stacks))}</dd></div><div><dt>费用</dt><dd>${esc(facets.price.options[meta.price])}</dd></div></dl>`;
}

export const intentTabs = () => intents.map(item => `<button type="button" data-intent="${item.id}" aria-pressed="false"><span>${item.title}</span><small>${item.short}</small></button>`).join('');
export const projectTabs = () => projectTypes.map(item => `<button type="button" data-project="${item.id}" aria-pressed="false">${item.label}</button>`).join('');
export function routeSteps(intent, project, base = './') {
  const route = getRoute(intent, project);
  return route.ids.map((id, index) => {
    const resource = byId.get(id);
    return `<li class="step" style="${chipStyle(id)}"><button type="button" class="step-face" data-detail="${id}" aria-label="快速查看 ${esc(resource.name)}"><span class="step-num">${index + 1}</span><span class="step-label">${esc(route.steps[index])}</span></button><div class="step-copy"><h4><a href="${base}resources/${id}.html">${esc(resource.name)}</a></h4><p>${esc(route.reasons[index])}</p>${external(resource.url, '打开资源', 'text-link')}</div></li>`;
  }).join('');
}

export function categoryTabs() {
  return Object.entries(categories).map(([key, label]) => `<button type="button" data-category="${key}" aria-pressed="${key === 'all'}"><span>${label}</span><small>${key === 'all' ? resources.length : resources.filter(resource => resource.category === key).length}</small></button>`).join('');
}
export function facetSelects() {
  return Object.entries(facets).map(([key, facet]) => `<label class="select"><span class="sr-only">${esc(facet.label)}</span><select id="filter-${key}" data-facet="${key}"><option value="">${esc(facet.label)}：全部</option>${Object.entries(facet.options).map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label>`).join('');
}

/** 没有 JavaScript 时也能看到的扇面底图，角度顺序与画布一致。 */
export function fanFallback() {
  const step = 180 / hueOrder.length;
  return `conic-gradient(from -90deg at 50% 100%, ${hueOrder.map((id, index) => `${colors[id]} ${(index * step).toFixed(2)}deg ${((index + 1) * step).toFixed(2)}deg`).join(', ')}, transparent 180deg)`;
}
export const spectrum = () => `linear-gradient(90deg, ${hueOrder.map((id, index) => `${colors[id]} ${((index / hueOrder.length) * 100).toFixed(2)}% ${(((index + 1) / hueOrder.length) * 100).toFixed(2)}%`).join(', ')})`;

export function header(base = './', home = false) {
  const to = hash => `${home ? '' : `${base}index.html`}${hash}`;
  const items = [['#featured', '近期热门'], ['#guide', '怎么选'], ['#collections', '专题'], ['#library', '全部资源']];
  return `<header class="bar">
  <a class="brand" href="${home ? '#top' : `${base}index.html`}" aria-label="界面设计指南首页"><svg viewBox="0 0 40 32" aria-hidden="true"><g><rect x="15" y="1" width="10" height="29" rx="2" fill="#e3342f" transform="rotate(-52)"/><rect x="15" y="1" width="10" height="29" rx="2" fill="#ffb900" transform="rotate(-26)"/><rect x="15" y="1" width="10" height="29" rx="2" fill="#1a73e8" transform="rotate(52)"/><rect x="15" y="1" width="10" height="29" rx="2" fill="#17a673" transform="rotate(26)"/><rect x="15" y="1" width="10" height="29" rx="2" fill="currentColor"/></g></svg><span>界面设计指南</span></a>
  <nav class="bar-nav" aria-label="主导航">${items.map(([hash, label]) => `<a href="${to(hash)}">${label}</a>`).join('')}</nav>
  <div class="bar-tools">
    <fieldset class="lights"><legend class="sr-only">看色光源</legend>${[['day', '日光', 'sun'], ['warm', '暖灯', 'bulb'], ['off', '关灯', 'moon']].map(([value, label, glyph]) => `<label title="${label}"><input type="radio" name="light" value="${value}"><span>${icon(glyph)}<b>${label}</b></span></label>`).join('')}</fieldset>
    <a class="round" id="search-open" href="${to('#library')}" data-search aria-label="搜索资源">${icon('search')}</a>
    <button class="round menu-button" type="button" popovertarget="site-menu" aria-label="打开导航菜单">${icon('menu')}</button>
  </div>
</header>
<nav id="site-menu" popover aria-label="快捷导航">${items.map(([hash, label]) => `<a href="${to(hash)}">${label}</a>`).join('')}<a href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a></nav>`;
}
export function footer(base = './', home = false) {
  const to = hash => `${home ? '' : `${base}index.html`}${hash}`;
  return `<footer class="foot"><div class="foot-spectrum" aria-hidden="true" style="background:${spectrum()}"></div><div class="foot-inner"><p class="foot-lead">挑好了，就动手做吧。</p><nav aria-label="页脚导航"><a href="${to('#library')}">全部资源</a><a href="${to('#featured')}">近期热门</a><a href="${to('#collections')}">专题</a><a href="${REPO}/issues" target="_blank" rel="noopener noreferrer">推荐资源</a><a href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a></nav><p class="foot-note">色卡颜色用来帮你记住资源，部分取自品牌色，不代表官方色值。费用与许可以各资源官网为准。</p></div></footer>`;
}

/** 必须先于外部样式表出现，否则浏览器会在样式加载完之前判定“未启用”并中止过渡。 */
export const transitionStyle = '<style>@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>';
/** 首屏前执行：确定光源以免闪白，并接住被浏览器中止的跨页过渡。 */
export const lightBoot = "(()=>{for(const t of['pageswap','pagereveal'])addEventListener(t,e=>{const v=e.viewTransition;if(v)for(const p of[v.ready,v.finished,v.updateCallbackDone])p?.catch(()=>{})});let l;try{l=localStorage.getItem('light')}catch{}if(!['day','warm','off'].includes(l))l=matchMedia('(prefers-color-scheme: dark)').matches?'off':'day';document.documentElement.dataset.light=l})()";
export { collections };
