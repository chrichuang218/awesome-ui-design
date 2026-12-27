// 静态详情页与专题页：光源切换、复制和窄屏导航。正文不依赖此脚本。
import { bindLights, copyText, notify } from './shared.js';

const $ = selector => document.querySelector(selector);
const sources = {
  link: () => [location.href, '已复制页面链接'],
  install: () => [$('#install-command').textContent, '已复制安装命令'],
  markdown: () => [`${JSON.parse($('#collection-markdown').textContent)}\n\n专题链接：${location.href}`, '已复制 Markdown 清单']
};

document.addEventListener('error', event => { if (event.target instanceof HTMLImageElement && event.target.hasAttribute('data-resource-icon')) event.target.remove(); }, true);
document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) { button.closest('dialog').close(); return; }
  const [text, message] = button.dataset.hex ? [button.dataset.hex, `已复制 ${button.dataset.hex.toUpperCase()}`] : sources[button.dataset.copy]?.() ?? [];
  if (!text) return;
  if (await copyText(text)) { notify(message); return; }
  $('#prompt-text').value = text;
  $('#prompt-fallback').showModal();
  $('#prompt-text').select();
});
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input, textarea') || $('dialog[open]')) return;
  event.preventDefault();
  location.href = '../index.html#search';
});
for (const link of document.querySelectorAll('[data-search]')) link.href = '../index.html#search';
bindLights();
