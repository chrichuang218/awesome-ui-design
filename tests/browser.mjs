// 真实浏览器验收：对生产构建逐项操作。单浏览器顺序执行，避免占用过多内存。
// 用法：npm run build && npm run test:browser
// 可选环境变量：SITE_BASE=/awesome-ui-design/（子路径部署）、SITE_URL=https://…（直接验证线上站点）、
//               PW_BROWSER=chromium、ONLY=名称片段、NO_SHOTS=1（跳过留存截图）
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
import { resources } from '../src/resources.js';
import { collections, resourceMeta } from '../src/portal-data.js';
import { categories, filterResources, getRoute } from '../src/catalog.js';
import { xHeat } from '../src/x-heat.js';
import { hueOrder } from '../src/render.js';

const root = resolve('dist');
const prefix = process.env.SITE_BASE || '/';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
let server;
let base = process.env.SITE_URL;
if (!base) {
  server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = resolve(root, `./${decodeURIComponent(pathname.slice(prefix.length)) || 'index.html'}`);
    if (!pathname.startsWith(prefix) || !file.startsWith(root + sep)) { response.writeHead(404).end(); return; }
    try { response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(await readFile(file)); } catch { response.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}${prefix}`;
}
if (!base.endsWith('/')) base += '/';
await mkdir('test-results', { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_BROWSER === 'chromium' ? undefined : 'chrome', headless: true });
const problems = [];
const desktop = { viewport: { width: 1440, height: 900 } };
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
async function visit(path = '', options = desktop) {
  const context = await browser.newContext({ locale: 'zh-CN', colorScheme: 'light', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'], ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(30000);
  page.on('pageerror', error => problems.push(`${path} ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') problems.push(`${path} ${message.text()}`); });
  page.on('response', response => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
  await page.goto(base + path);
  return page;
}
const close = page => page.context().close();
const visibleIds = page => page.locator('#resources .chip:not([hidden])').evaluateAll(cards => cards.map(card => card.dataset.id));
const clipboard = page => page.evaluate(() => navigator.clipboard.readText());
const noOverflow = async (page, label) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label} 不应横向溢出`);
const results = [];
async function check(name, run) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  const started = Date.now();
  try {
    await run();
    assert.deepEqual(problems, [], name);
  } catch (error) {
    console.error(`✗ ${name}\n${problems.join('\n')}`);
    throw error;
  }
  results.push(name);
  console.log(`✓ ${name} (${Date.now() - started}ms)`);
}

try {
  await check('首页预渲染完整目录，默认按颜色排列', async () => {
    const page = await visit();
    assert.deepEqual(await visibleIds(page), hueOrder);
    assert.equal(await page.locator('#total-count').textContent(), String(resources.length));
    assert.equal(await page.locator('a[href*="resource-research"], a[href*="linux.do"]').count(), 0, '页面不展示内部研究文档');
    await noOverflow(page, '桌面首页');
    await close(page);
  });
  await check('搜索、分类、筛选、排序与 URL 恢复', async () => {
    const page = await visit();
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'search');
    await page.locator('#search').fill('react 动效');
    await page.waitForFunction(count => document.querySelectorAll('#resources .chip:not([hidden])').length === count, filterResources('react 动效', 'all').length);
    await page.locator('#categories [data-category="assets"]').click();
    await page.locator('#filter-price').selectOption('free');
    await page.locator('#sort').selectOption('newest');
    const expected = filterResources('react 动效', 'assets', { price: 'free' }).map(resource => resource.id).reverse();
    assert.ok(expected.length > 0);
    assert.deepEqual(await visibleIds(page), expected);
    assert.equal(await page.locator('#result-count').textContent(), `找到 ${expected.length} 个资源`);
    await page.reload();
    assert.deepEqual(await visibleIds(page), expected, '刷新后条件保留');
    assert.equal(await page.locator('#search').inputValue(), 'react 动效');
    await page.locator('#clear-filter').click();
    assert.equal((await visibleIds(page)).length, resources.length);
    await page.locator('#search').fill('没有这种资源');
    await page.locator('#empty').waitFor();
    await page.locator('#reset').click();
    assert.equal((await visibleIds(page)).length, resources.length);
    await close(page);
  });
  await check('旧版分享链接仍然有效', async () => {
    const page = await visit('?intent=create&project=marketing&category=skills&q=gsap&sort=name&use=motion&stack=gsap#library');
    assert.deepEqual(await visibleIds(page), ['r64']);
    assert.equal(await page.locator('#route-title').textContent(), getRoute('create', 'marketing').title);
    assert.equal(await page.locator('#sort').inputValue(), 'name');
    for (const id of ['top', 'featured', 'collections', 'library', 'guide']) assert.equal(await page.locator(`#${id}`).count(), 1);
    await page.goto(`${base}?category=nope&sort=bad&price=x`);
    assert.equal((await visibleIds(page)).length, resources.length, '无效参数回到默认状态');
    await close(page);
  });
  await check('色卡扇：键盘、指针、分类收拢', async () => {
    const page = await visit();
    const dial = page.locator('#hub-dial');
    const name = () => page.locator('#hub-name').textContent();
    await dial.focus();
    await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('#hub-dial').getAttribute('aria-valuenow') === '1');
    const first = await name();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#hub-dial').getAttribute('aria-valuenow') === '2');
    assert.notEqual(await name(), first);
    await page.mouse.move(400, 640);
    await page.waitForFunction(() => Number(document.querySelector('#hub-dial').getAttribute('aria-valuenow')) > 5);
    const target = await name();
    await page.mouse.click(400, 640);
    await page.locator('#detail[open]').waitFor();
    assert.ok((await page.locator('#detail-title').textContent()).startsWith(target), '点击扇叶打开对应资源');
    await page.keyboard.press('Escape');
    await page.locator('.hero-cats [data-category="examples"]').click();
    const count = resources.filter(resource => resource.category === 'examples').length;
    await page.waitForFunction(value => document.querySelector('#hub-dial').getAttribute('aria-valuemax') === String(value), count);
    assert.equal((await visibleIds(page)).length, count, '扇面与色卡墙使用同一分类');
    await close(page);
  });
  await check('快速查看：信息、复制与返回焦点', async () => {
    const page = await visit('?q=Slop');
    const face = page.locator('[data-id="r95"] .chip-face');
    await face.click();
    await page.locator('#detail[open]').waitFor();
    assert.equal(await page.locator('#detail-title').textContent(), 'Slop Sans');
    assert.equal(await page.locator('#detail .primary-link').getAttribute('href'), resources.find(resource => resource.id === 'r95').url);
    assert.equal(await page.locator(`#detail a[href="${xHeat.r95.url}"]`).count(), 1);
    await page.locator('#detail [data-resource-copy]').click();
    await page.locator('#notification').waitFor();
    assert.match(await clipboard(page), /slopsans\.context\.dev/);
    await page.locator('#detail [data-hex]').click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText()).startsWith('#'));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#detail').evaluate(dialog => dialog.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.detail), 'r95');
    await close(page);
  });
  await check('对比：最多三项、移除与并排内容', async () => {
    const page = await visit('#library');
    for (const id of ['r33', 'r81', 'r34', 'r2']) await page.locator(`[data-id="${id}"] .chip-compare`).click();
    assert.equal(await page.locator('#compare-names button').count(), 3);
    assert.match(await page.locator('#notification').textContent(), /最多对比 3 个/);
    await page.locator('#compare-open').click();
    assert.equal(await page.locator('#comparison .versus').count(), 3);
    assert.match(await page.locator('#comparison').textContent(), /部分免费/);
    await page.locator('#comparison .close').click();
    await page.locator('[data-remove="r34"]').click();
    await page.locator('[data-remove="r33"]').click();
    assert.equal(await page.locator('#compare-open').isDisabled(), true);
    await page.locator('#compare-clear').click();
    assert.equal(await page.locator('#compare-tray').isVisible(), false);
    await close(page);
  });
  await check('怎么选：任务、项目类型与提示词', async () => {
    const page = await visit('#guide');
    await page.locator('[data-intent="create"]').click();
    await page.locator('[data-project="portfolio"]').click();
    assert.equal(await page.locator('#route-title').textContent(), getRoute('create', 'portfolio').title);
    await page.locator('#copy-prompt').click();
    await page.locator('#notification').waitFor();
    assert.match(await clipboard(page), /博客 \/ 作品集/);
    await page.locator('[data-intent="motion"]').click();
    assert.equal(await page.locator('#project-options').isVisible(), false);
    assert.equal(await page.locator('#route-items .step').count(), 3);
    await close(page);
  });
  await check('复制受限时提供手动复制', async () => {
    const page = await visit('#guide');
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } }));
    await page.locator('#copy-prompt').click();
    await page.locator('#prompt-fallback[open]').waitFor();
    assert.match(await page.locator('#prompt-text').inputValue(), /建议路线/);
    await close(page);
  });
  await check('近期热门：柱高与点赞成比例，悬停显示来源', async () => {
    const page = await visit('#featured');
    const bars = await page.locator('[data-heat]').evaluateAll(list => list.map(bar => [bar.dataset.heat, bar.querySelector('.heat-fill').offsetHeight]));
    const tallest = Math.max(...bars.map(([, height]) => height));
    const most = Math.max(...Object.values(xHeat).map(heat => heat.likes));
    for (const [id, height] of bars) assert.ok(Math.abs(height / tallest - xHeat[id].likes / most) < 0.01, `${id} 柱高`);
    await page.locator('[data-heat="r87"]').hover();
    assert.equal(await page.locator('#heat-readout a').getAttribute('href'), xHeat.r87.url);
    await close(page);
  });
  await check('光源切换会记住，并跟随系统深色偏好', async () => {
    const page = await visit('', { ...desktop, colorScheme: 'dark' });
    assert.equal(await page.locator('html').getAttribute('data-light'), 'off');
    await page.locator('input[value="warm"]').check();
    await page.goto(`${base}resources/r1.html`);
    assert.equal(await page.locator('html').getAttribute('data-light'), 'warm');
    await close(page);
  });
  await check('截图模式、图标与截图全部可解码', async () => {
    const page = await visit('?view=shots#library');
    assert.equal(await page.locator('#resources').getAttribute('data-view'), 'shots');
    const broken = await page.evaluate(async () => {
      const urls = [...new Set([...document.querySelectorAll('#resources img')].map(image => image.src))];
      const checks = urls.map(url => new Promise(done => { const image = new Image(); image.onload = () => done(image.naturalWidth ? '' : url); image.onerror = () => done(url); image.src = url; }));
      return (await Promise.all(checks)).filter(Boolean);
    });
    assert.deepEqual(broken, []);
    await close(page);
  });
  await check(`全部 ${resources.length} 个详情页与 ${collections.length} 个专题页可直接打开，站内链接有效`, async () => {
    const page = await visit();
    const paths = [...resources.map(resource => `resources/${resource.id}.html`), ...collections.map(collection => `collections/${collection.id}.html`)];
    const report = await page.evaluate(async ({ origin, paths }) => {
      const missing = [];
      const linked = new Set();
      // 限制并发，避免一次发出数百个请求造成误报。
      const pool = async (list, task) => { const queue = [...list]; await Promise.all(Array.from({ length: 16 }, async () => { while (queue.length) await task(queue.shift()); })); };
      await pool(paths, async path => {
        const response = await fetch(origin + path);
        const html = await response.text();
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        if (!response.ok || !parsed.querySelector('h1') || !parsed.querySelector('link[rel="canonical"]')) missing.push(path);
        for (const node of parsed.querySelectorAll('a[href], link[rel="stylesheet"], script[src], img[src]')) { const url = new URL(node.getAttribute('href') || node.getAttribute('src'), origin + path); if (url.origin === location.origin) linked.add(url.origin + url.pathname); }
      });
      await pool(linked, async url => { if (!(await fetch(url, { method: 'HEAD' })).ok) missing.push(url); });
      return { missing, linked: linked.size };
    }, { origin: base, paths });
    assert.deepEqual(report.missing, []);
    assert.ok(report.linked > resources.length);
    await close(page);
  });
  await check('详情页：依据、安装命令、相邻色卡', async () => {
    const page = await visit('resources/r63.html');
    assert.equal(await page.locator('h1').textContent(), resources.find(resource => resource.id === 'r63').name);
    await page.locator('[data-copy="install"]').click();
    await page.locator('#notification').waitFor();
    assert.match(await clipboard(page), /npx skills/);
    assert.equal(await page.locator('.neighbours a').count(), 2);
    await page.goto(`${base}resources/r81.html`);
    assert.equal(await page.locator(`.facts a[href="${resourceMeta.r81.priceSource}"]`).count(), 1);
    await page.goto(`${base}collections/x-hot-2026-12.html`);
    await page.locator('[data-copy="markdown"]').click();
    await page.locator('#notification').waitFor();
    assert.match(await clipboard(page), /^# 近两个月 X 上的热门设计资源[\s\S]+专题链接：/);
    await page.locator('#search-open').click();
    await page.waitForFunction(() => document.activeElement?.id === 'search');
    await close(page);
  });
  await check('页面过渡开启时，连续跳转与快速开关弹层不报错', async () => {
    const page = await visit('#library', { ...desktop, reducedMotion: 'no-preference' });
    for (let round = 0; round < 3; round++) {
      await page.locator('[data-id="r12"] .chip-face').click();
      await page.locator('#detail[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('[data-id="r12"] h3 a').click();
      await page.waitForURL(/r12\.html$/);
      await page.locator('.neighbours a').last().click();
      await page.waitForURL(url => !url.pathname.endsWith('r12.html'));
      await page.locator('#search-open').click();
      await page.waitForFunction(() => document.activeElement?.id === 'search');
    }
    await close(page);
  });
  await check('手机端：扇面拖动、弹层、菜单与触控尺寸', async () => {
    const page = await visit('', phone);
    await noOverflow(page, '手机首页');
    const before = await page.locator('#hub-dial').getAttribute('aria-valuenow');
    const box = await page.locator('#fan canvas').boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const point = (x, y) => [{ x, y }];
    const y = box.y + box.height * 0.3;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(300, y) });
    for (let x = 290; x >= 80; x -= 15) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x, y) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(value => document.querySelector('#hub-dial').getAttribute('aria-valuenow') !== value, before);
    await page.waitForTimeout(400); // 等触摸手势识别结束，紧接着的点按会被浏览器当成手势的一部分
    await page.locator('.menu-button').tap();
    await page.locator('#site-menu a[href="#library"]').tap();
    assert.equal(await page.locator('#site-menu').evaluate(menu => menu.matches(':popover-open')), false);
    await page.locator('[data-id="r12"] .chip-face').tap();
    await page.locator('#detail[open]').waitFor();
    await noOverflow(page, '手机弹层');
    await page.locator('#detail .close').tap();
    const small = await page.evaluate(() => [...document.querySelectorAll('button, .solid, .quiet, select, .round')].filter(node => { const area = node.getBoundingClientRect(); return area.width && (area.width < 40 || area.height < 36); }).map(node => `${node.className}#${node.id} ${node.textContent.trim().slice(0, 12)}`));
    assert.deepEqual(small, [], '触控目标过小');
    await close(page);
  });
  await check('窄屏 320px 与平板不溢出', async () => {
    for (const [width, height] of [[320, 640], [820, 1180], [1024, 768]]) for (const path of ['', 'resources/r63.html', 'collections/design-skills.html']) {
      const page = await visit(path, { viewport: { width, height } });
      await noOverflow(page, `${width}px ${path || '首页'}`);
      await close(page);
    }
  });
  await check('没有 JavaScript 时仍可浏览全部资源', async () => {
    const page = await visit('', { ...desktop, javaScriptEnabled: false });
    assert.equal(await page.locator('#resources .chip h3 a').count(), resources.length);
    assert.equal(await page.locator('.fan-fallback').isVisible(), true);
    await close(page);
  });
  if (!process.env.NO_SHOTS) await check('留存最终截图', async () => {
    const shots = [
      ['desktop-home', '', desktop], ['desktop-hot', '#featured', desktop], ['desktop-guide', '#guide', desktop], ['desktop-collections', '#collections', desktop],
      ['desktop-wall', '#library', desktop], ['desktop-shots', '?view=shots#library', desktop], ['desktop-dark', '', { ...desktop, colorScheme: 'dark' }],
      ['desktop-detail', 'resources/r87.html', desktop], ['desktop-collection', 'collections/x-hot-2026-12.html', desktop],
      ['mobile-home', '', phone], ['mobile-hot', '#featured', phone], ['mobile-wall', '#library', phone], ['mobile-detail', 'resources/r96.html', phone]
    ];
    for (const [name, path, options] of shots) {
      const page = await visit(path, options);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(350);
      await page.screenshot({ path: `test-results/${name}.png` });
      await close(page);
    }
  });
  console.log(`\n${results.length} 项通过：${Object.keys(categories).length - 1} 个分类、${resources.length} 个资源、${collections.length} 个专题。站点：${base}`);
} finally {
  await browser.close();
  server?.close();
}
