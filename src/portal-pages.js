// 构建插件：把色卡墙等内容预渲染进首页，并生成资源详情页、专题页、站点地图与 404。
import { resources } from './resources.js';
import { categories, getRoute } from './catalog.js';
import { facets, resourceMeta, resourceStatus, collections } from './portal-data.js';
import { resourceShots } from './resource-shots.js';
import { installCommands } from './install.js';
import { xHeat, heatCapturedAt } from './x-heat.js';
import { colors } from './colors.js';
import { icon } from './icons.js';
import {
  SITE, avatar, byId, categoryTabs, chip, chipStyle, compact, esc, external, facetSelects, fanFallback, footer, header,
  heatBars, heatOrder, heatReadout, hueOrder, intentTabs, labels, lightBoot, plain, priceLabel, projectTabs, routeSteps, shortDate, strip, transitionStyle
} from './render.js';

const base = '../';
const longDate = value => { const [year, month, day] = value.split('-').map(Number); return `${year} 年 ${month} 月 ${day} 日`; };
const devAssets = { styles: ['../src/style.css', '../src/guide.css', '../src/portal.css'], script: '../src/page.js' };
// 复制按钮需要的专题清单以 JSON 形式放进页面，不阻塞正文阅读。
const jsonBlock = (id, value) => `<script type="application/json" id="${id}">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`;

function page({ title, description, path, content, assets, fonts = true }) {
  return `<!doctype html>
<html lang="zh-CN" data-light="day">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  ${transitionStyle}
  <title>${esc(title)} · 界面设计指南</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#d9dbdc">
  <link rel="canonical" href="${SITE}/${path}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="界面设计指南">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}/${path}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">${fonts ? `
  <link rel="preload" href="../fonts/swatch-grotesk.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../fonts/swatch-hei.woff2" as="font" type="font/woff2" crossorigin>` : ''}
  <script>${lightBoot}</script>
  ${assets.styles.map(href => `<link rel="stylesheet" href="${esc(href)}">`).join('\n  ')}
</head>
<body>
  <a class="skip" href="#main">跳到正文</a>
  ${header(base)}
  <main id="main">${content}</main>
  ${footer(base)}
  <dialog id="prompt-fallback" aria-labelledby="prompt-title"><button class="close" data-close type="button" aria-label="关闭手动复制">${icon('close')}</button><div class="sheet-head"><h2 id="prompt-title">手动复制</h2></div><div><p>浏览器没有允许自动复制，请选中下方文字后复制。</p><textarea id="prompt-text" readonly aria-label="待复制的文字"></textarea></div></dialog>
  <div id="notification" class="toast" role="status" popover="manual"></div>
  <script type="module" src="${esc(assets.script)}"></script>
</body>
</html>`;
}

const miniChip = (id, reason) => {
  const resource = byId.get(id);
  return `<li><a class="mini" href="../resources/${id}.html" style="${chipStyle(id)}"><span class="mini-face"></span><span class="mini-copy"><strong>${esc(resource.name)}</strong><span>${esc(reason || resource.description)}</span></span></a></li>`;
};
const related = (id, title, ids) => (ids.length ? `<section class="page-block" aria-labelledby="${id}"><h2 id="${id}">${title}</h2><ul class="minis">${ids.map(item => miniChip(item)).join('')}</ul></section>` : '');

export function renderResourcePage(resource, assets = devAssets) {
  const { id } = resource;
  const meta = resourceMeta[id];
  const heat = xHeat[id];
  const status = resourceStatus[id];
  const install = installCommands[id];
  const memberships = collections.filter(collection => collection.items.some(item => item.id === id));
  const place = hueOrder.indexOf(id);
  const neighbours = [hueOrder.at(place - 1), hueOrder[(place + 1) % hueOrder.length]];
  const rows = [
    ['用途', esc(labels('use', meta.uses))],
    ['技术栈', esc(labels('stack', meta.stacks))],
    ['费用', `${esc(facets.price.options[meta.price])}${meta.checkedAt ? `<small>${longDate(meta.checkedAt)}核验，<a href="${esc(meta.priceSource)}" target="_blank" rel="noopener noreferrer">查看依据</a></small>` : '<small>官网没有找到明确说明，使用前请自行确认</small>'}`]
  ];
  if (meta.licenseNote) rows.push(['许可', `${esc(meta.licenseNote)}<small><a href="${esc(meta.licenseSource)}" target="_blank" rel="noopener noreferrer">查看许可原文</a></small>`]);
  const content = `
    <article>
      <header class="page-face" style="${chipStyle(id)}">
        <nav class="crumbs" aria-label="面包屑"><a href="../index.html#library">全部资源</a><span aria-hidden="true">/</span><a href="../index.html?category=${resource.category}#library">${categories[resource.category]}</a></nav>
        <h1 class="page-title">${esc(resource.name)}</h1>
        <div class="page-foot">${avatar(resource, base)}<button class="hex" type="button" data-hex="${colors[id]}" aria-label="复制色值 ${colors[id].toUpperCase()}">${colors[id].toUpperCase()}</button></div>
      </header>
      <div class="page-main${resourceShots.has(id) ? ' has-shot' : ''}">
        ${resourceShots.has(id) ? `<a class="page-shot" href="${esc(resource.url)}" target="_blank" rel="noopener noreferrer" aria-label="打开 ${esc(resource.name)}"><img src="../shots/${id}.webp" alt="${esc(resource.name)} 网站截图" width="640" height="400"></a>` : ''}
        <div class="page-copy">
          ${status ? `<p class="pick-status">${esc(status.label)}</p>` : ''}
          <p class="page-lead">${esc(resource.description)}</p>
          <div class="pick-actions">${external(resource.url, resource.category === 'skills' ? '打开 Skill' : '打开官网', 'solid primary-link')}<button class="quiet" type="button" data-copy="link">复制页面链接</button></div>
          ${resource.related.length ? `<div class="pick-links">${resource.related.map(item => external(item.url, item.label, 'text-link')).join('')}</div>` : ''}
          ${install ? `<div class="command"><code id="install-command" translate="no">${esc(install)}</code><button type="button" data-copy="install" aria-label="复制安装命令">复制</button></div>` : ''}
          <dl class="facts">${rows.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>
          ${resource.note ? `<h2 class="page-sub">使用前了解</h2><p>${esc(plain(resource.note))}</p>` : ''}
          ${heat ? `<h2 class="page-sub">X 上的反响</h2><dl class="heat-stats"><div><dt>点赞</dt><dd>${compact(heat.likes)}</dd></div><div><dt>收藏</dt><dd>${compact(heat.bookmarks)}</dd></div><div><dt>转发</dt><dd>${compact(heat.reposts)}</dd></div><div><dt>浏览</dt><dd>${compact(heat.views)}</dd></div></dl><p>${esc(heat.author)} 于 ${longDate(heat.postedAt)}发布，数字采集于 ${longDate(heatCapturedAt)}。<a href="${esc(heat.url)}" target="_blank" rel="noopener noreferrer">查看原帖</a></p>` : ''}
        </div>
      </div>
      ${related('alternatives', '用途相近，可以替代', meta.alternatives)}
      ${related('companions', '搭配着用', meta.companions)}
      ${memberships.length ? `<section class="page-block" aria-labelledby="in-collections"><h2 id="in-collections">收录在这些专题里</h2><div class="strips is-few">${memberships.map(collection => strip(collection, base)).join('')}</div></section>` : ''}
    </article>
    <nav class="neighbours" aria-label="色相相邻的资源">${neighbours.map((item, index) => `<a href="../resources/${item}.html" rel="${index ? 'next' : 'prev'}" style="${chipStyle(item)}"><small>${index ? '下一张色卡' : '上一张色卡'}</small><strong>${esc(byId.get(item).name)}</strong></a>`).join('')}</nav>`;
  return page({ title: resource.name, description: resource.description, path: `resources/${id}.html`, content, assets });
}

export function renderCollectionPage(collection, assets = devAssets) {
  const markdown = `# ${collection.title}\n\n${collection.description}\n\n${collection.items.map((item, index) => { const resource = byId.get(item.id); return `${index + 1}. [${resource.name}](${resource.url})\n   ${item.reason}`; }).join('\n\n')}`;
  const content = `
    <header class="set-head">
      <nav class="crumbs" aria-label="面包屑"><a href="../index.html#collections">专题</a></nav>
      <h1 class="page-title">${esc(collection.title)}</h1>
      <p class="page-lead">${esc(collection.description)}</p>
      <div class="pick-actions"><button class="solid" type="button" data-copy="markdown">复制 Markdown 清单</button><button class="quiet" type="button" data-copy="link">复制专题链接</button></div>
    </header>
    <ol class="set">${collection.items.map(item => {
      const resource = byId.get(item.id);
      return `<li class="set-item" style="${chipStyle(item.id)}"><div class="set-face">${avatar(resource, base)}<h2><a href="../resources/${item.id}.html">${esc(resource.name)}</a></h2><p>${categories[resource.category]}，${priceLabel(item.id)}</p></div><div class="set-copy"><p>${esc(item.reason)}</p><p class="set-desc">${esc(resource.description)}</p>${external(resource.url, '打开官网', 'text-link')}</div></li>`;
    }).join('')}</ol>
    ${jsonBlock('collection-markdown', markdown)}
    <section class="page-block" aria-labelledby="other-collections"><h2 id="other-collections">其他专题</h2><div class="strips is-few">${collections.filter(item => item.id !== collection.id).map(item => strip(item, base)).join('')}</div></section>`;
  return page({ title: collection.title, description: collection.description, path: `collections/${collection.id}.html`, content, assets });
}

function renderHome(html) {
  const route = getRoute('inspire', 'product');
  const top = heatOrder.reduce((best, id) => (xHeat[id].likes > xHeat[best].likes ? id : best));
  const parts = {
    header: header('./', true), footer: footer('./', true), categories: categoryTabs(), facets: facetSelects(),
    heat: heatBars(), 'heat-readout': heatReadout(top), intents: intentTabs(), projects: projectTabs(), steps: routeSteps('inspire', 'product'),
    strips: collections.map(collection => strip(collection)).join(''), wall: hueOrder.map(id => chip(byId.get(id))).join('\n'),
    'search-icon': icon('search'), 'close-icon': icon('close')
  };
  const values = { COUNT: resources.length, SITE, LIGHT_BOOT: lightBoot, TRANSITION: transitionStyle, FAN: `background:${fanFallback()}`, HEAT_DATE: longDate(heatCapturedAt), ROUTE_TITLE: route.title, ROUTE_TEXT: route.description };
  return html
    .replace(/<!-- @([\w-]+) -->/g, (_, name) => parts[name])
    .replace(/%([A-Z_]+)%/g, (match, name) => (name in values ? String(values[name]) : match));
}

const notFound = `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>这张色卡不在本子里 · 界面设计指南</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;align-content:center;justify-items:start;gap:14px;padding:8vw;background:light-dark(#d9dbdc,#121315);color:light-dark(#111214,#f1f2f3);font:16px/1.6 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;box-sizing:border-box}i{width:132px;height:168px;border-radius:8px;box-shadow:inset 0 0 0 2px currentColor}h1{margin:10px 0 0;font-size:clamp(28px,5vw,52px);line-height:1.2}p{margin:0}a{display:inline-block;margin-top:8px;padding:11px 18px;border-radius:6px;background:light-dark(#111214,#f1f2f3);color:light-dark(#fff,#111214);font-weight:700;text-decoration:none}</style></head><body><i aria-hidden="true"></i><h1>这张色卡不在本子里</h1><p>链接可能写错了，或者页面已经移动。</p><a href="/">回到全部资源</a></body></html>`;

export function portalPages() {
  const pages = new Map([
    ...resources.map(resource => [`resources/${resource.id}.html`, assets => renderResourcePage(resource, assets)]),
    ...collections.map(collection => [`collections/${collection.id}.html`, assets => renderCollectionPage(collection, assets)])
  ]);
  return {
    name: 'portal-pages',
    enforce: 'post',
    transformIndexHtml: { order: 'pre', handler: renderHome },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url, 'http://localhost').pathname.slice(1);
        const render = pages.get(path);
        if (!render && !/^(resources|collections)\//.test(path)) return next();
        response.statusCode = render ? 200 : 404;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(render ? render(devAssets) : notFound);
      });
    },
    generateBundle(_options, bundle) {
      const files = Object.values(bundle);
      const styles = files.filter(file => file.type === 'asset' && file.fileName.endsWith('.css')).map(file => `../${file.fileName}`);
      const script = files.find(file => file.type === 'chunk' && file.isEntry && file.name === 'page');
      if (!styles.length || !script) this.error('详情页未找到构建后的 CSS 或脚本。');
      const assets = { styles, script: `../${script.fileName}` };
      for (const [fileName, render] of pages) this.emitFile({ type: 'asset', fileName, source: render(assets) });
      const urls = ['', ...pages.keys()].map(path => `  <url><loc>${SITE}/${path}</loc></url>`).join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n` });
      this.emitFile({ type: 'asset', fileName: '404.html', source: notFound });
    }
  };
}
