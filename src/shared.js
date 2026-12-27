// 首页与静态详情页共用的浏览器行为。
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const themeColors = { day: '#d9dbdc', warm: '#e5d3b7', off: '#121315' };

export function bindLights() {
  const root = document.documentElement;
  const theme = document.querySelector('meta[name="theme-color"]');
  const inputs = document.querySelectorAll('input[name="light"]');
  for (const input of inputs) {
    input.checked = input.value === root.dataset.light;
    input.addEventListener('change', () => {
      root.dataset.light = input.value;
      theme.content = themeColors[input.value];
      try { localStorage.setItem('light', input.value); } catch { /* 隐私模式下只在本页生效 */ }
    });
  }
  theme.content = themeColors[root.dataset.light];
}

let toastTimer;
export function notify(message) {
  const toast = document.querySelector('#notification');
  clearTimeout(toastTimer);
  if (toast.matches(':popover-open')) toast.hidePopover();
  toast.textContent = message;
  // 使用 popover 进入顶层，弹窗打开时提示也不会被遮住。
  toast.showPopover();
  toastTimer = setTimeout(() => toast.hidePopover(), 2800);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** 让色卡从原位置放大到目标色块；不支持时直接更新。 */
export function morph(from, update) {
  if (!from || calm.matches || !document.startViewTransition) { update(); return; }
  from.style.viewTransitionName = 'picked';
  let target;
  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    target = update();
    target.style.viewTransitionName = 'picked';
  });
  // 切到后台或连续点击时过渡会被跳过，更新本身仍会完成。
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).then(() => { if (target) target.style.viewTransitionName = ''; });
}
