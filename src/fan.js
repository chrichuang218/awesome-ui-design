// 首屏的色卡扇。每片扇叶是一个资源，按色相排列；指针经过时附近的扇叶会让出空间。
// 用一张 canvas 绘制，全部信息另有 DOM 版本（扇心文字、下方色卡墙），键盘可操作。
import { colors, inkOn, luminance, underLight } from './colors.js';

const RAD = Math.PI / 180;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeOut = t => 1 - (1 - t) ** 4;

export function createFan({ root, canvas, items, onFocus, onOpen }) {
  const context = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const blades = items.map(item => ({ ...item, on: 1, target: 1, angle: 0, width: 0, distance: 0 }));
  let palette = new Map();
  let box = { width: 0, height: 0, cx: 0, cy: 0, radius: 0, hub: 0, compact: false };
  let focus = 0;
  let goal = 0;
  let velocity = 0;
  let opened = 0;
  let openStart = 0;
  let current = -1;
  let frame = 0;
  let last = 0;
  let drag = null;

  const active = () => blades.filter(blade => blade.target === 1);

  function paint() {
    const light = document.documentElement.dataset.light;
    palette = new Map(items.map(({ id }) => { const fill = underLight(colors[id], light); return [id, { fill, ink: inkOn(fill), rim: light === 'off' && luminance(fill) < 0.03 }]; }));
    request();
  }
  function measure() {
    const width = root.clientWidth;
    const height = root.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const compact = width < 900;
    const radius = compact ? Math.min(height - 34, width * 1.34) : Math.min(width * 0.47, height * 0.8);
    const hub = compact ? Math.min(radius * 0.44, width * 0.47, 268) : radius * 0.41;
    box = { width, height, cx: width / 2, cy: height, radius, hub, compact, blade: compact ? clamp(radius * 0.18, 78, 122) : clamp(radius * 0.19, 96, 136) };
    root.style.setProperty('--fan-r', `${radius}px`);
    root.style.setProperty('--hub-r', `${hub}px`);
    request();
  }

  /** 按当前焦点计算每片扇叶的角度。返回焦点所在的角度。 */
  function layout(at) {
    const count = blades.reduce((sum, blade) => sum + blade.on, 0) || 1;
    const { compact } = box;
    const span = compact ? count * 2.7 : Math.min(180, count * 9.4);
    const base = span / count;
    const wide = compact ? 11.5 : 10.4;
    const gain = Math.max(0, wide / base - 1);
    const sigma = compact ? 1.5 : 2;
    let position = 0;
    let total = 0;
    for (const blade of blades) {
      blade.at = position + blade.on / 2;
      position += blade.on;
      blade.distance = blade.at - 0.5 - at;
      blade.width = blade.on * (1 + gain * Math.exp(-((blade.distance / sigma) ** 2)));
      total += blade.width;
    }
    const unit = compact ? base : span / total;
    let sum = 0;
    let centre = 0;
    let best = Infinity;
    for (const blade of blades) {
      blade.angle = (sum + blade.width / 2) * unit;
      blade.step = blade.width * unit;
      sum += blade.width;
      const gap = Math.abs(blade.distance);
      if (blade.on > 0.5 && gap < best) { best = gap; centre = blade.angle + blade.distance * -blade.step; }
    }
    const offset = compact ? 90 - centre : (180 - span) / 2;
    for (const blade of blades) blade.angle += offset;
    return centre + offset;
  }
  /** 反查：让焦点扇叶正好落在指针所在角度。 */
  function focusFor(angle) {
    let low = 0;
    let high = active().length - 1;
    for (let step = 0; step < 18; step++) {
      const middle = (low + high) / 2;
      if (layout(middle) < angle) low = middle; else high = middle;
    }
    return (low + high) / 2;
  }

  function drawBlade(blade, intro) {
    const { radius, hub, blade: full, compact } = box;
    const near = Math.exp(-((blade.distance / 0.62) ** 2));
    const angle = blade.angle * intro;
    if (compact && Math.abs(angle - 90) > 92) return;
    const { fill, ink, rim } = palette.get(blade.id);
    const length = hub * 0.7 + (radius + near * (compact ? 26 : 34) - hub * 0.7) * (0.35 + 0.65 * blade.on);
    const strip = blade.step * RAD * radius;
    const left = blade.distance < 0;
    // 只画露出来的那一段，其余部分会被更靠近焦点的扇叶盖住。
    const visible = clamp(strip * 1.7 + 16 + near * full, 20, full);
    const x = Math.abs(blade.distance) < 0.75 ? -full / 2 : left ? -full / 2 : full / 2 - visible;
    const width = Math.abs(blade.distance) < 0.75 ? full : visible;
    context.save();
    context.translate(box.cx, box.cy);
    context.rotate((angle - 90) * RAD);
    // 逐层放大的浅色块比 shadowBlur 便宜得多，扇叶多时也能保持流畅。
    for (let layer = 1; layer <= (near > 0.2 ? 4 : 1); layer++) {
      const grow = layer * (near > 0.2 ? 1 + near * 1.6 : 1.8);
      context.fillStyle = `rgba(0,0,0,${near > 0.2 ? 0.055 : 0.1})`;
      context.beginPath();
      context.roundRect(x - grow, -length - grow * 0.6, width + grow * 2, length - hub * 0.62, 8 + grow);
      context.fill();
    }
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, -length, width, length - hub * 0.62, 8);
    context.fill();
    if (rim) { context.strokeStyle = 'rgba(255,255,255,.22)'; context.stroke(); }

    const size = clamp(strip * 0.66, 8.5, compact ? 21 : 25) * (near > 0.4 ? 1 : 0.94);
    const alpha = clamp((intro - 0.72) * 4, 0, 1) * clamp((blade.on - 0.6) * 3, 0, 1) * clamp((strip - 9) / 5, 0, 1);
    if (alpha > 0.02) {
      const flip = compact ? false : angle > 90;
      const edge = clamp(Math.abs(blade.distance) / 0.7, 0, 1);
      const inset = Math.min(strip, full) / 2;
      const offset = edge * (left ? -1 : 1) * (full / 2 - inset);
      context.globalAlpha = alpha;
      context.fillStyle = ink;
      context.font = `${near > 0.4 ? 700 : 600} ${size.toFixed(1)}px "Swatch Grotesk", "PingFang SC", "Microsoft YaHei", sans-serif`;
      context.textBaseline = 'middle';
      context.textAlign = flip ? 'right' : 'left';
      context.translate(offset, -length + 14 + near * 6);
      context.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      const room = length - hub - 26;
      let label = blade.short;
      while (label.length > 3 && context.measureText(label).width > room) label = `${label.replace(/…$/, '').slice(0, -1)}…`;
      context.fillText(label, 0, 1);
    }
    context.restore();
  }

  function draw(now) {
    frame = 0;
    const elapsed = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const instant = reduced.matches;
    let moving = false;

    for (const blade of blades) {
      if (blade.on === blade.target) continue;
      blade.on = instant ? blade.target : blade.on + (blade.target - blade.on) * (1 - Math.exp(-elapsed * 11));
      if (Math.abs(blade.on - blade.target) < 0.004) blade.on = blade.target; else moving = true;
    }
    if (drag === null && Math.abs(velocity) > 0.05) {
      goal += velocity * elapsed;
      velocity *= Math.exp(-elapsed * 3.4);
      if (Math.abs(velocity) <= 1.2) { velocity = 0; goal = Math.round(goal); }
      moving = true;
    }
    const limit = Math.max(0, active().length - 1);
    goal = clamp(goal, 0, limit);
    focus = instant ? goal : focus + (goal - focus) * (1 - Math.exp(-elapsed * 15));
    if (Math.abs(goal - focus) < 0.002) focus = goal; else moving = true;

    if (opened < 1) {
      openStart ||= now;
      opened = instant ? 1 : clamp((now - openStart) / 1500, 0, 1);
      moving = moving || opened < 1;
    }
    layout(focus);
    context.clearRect(0, 0, box.width, box.height);
    const order = blades.filter(blade => blade.on > 0.02).sort((a, b) => Math.abs(b.distance) - Math.abs(a.distance));
    const intro = easeOut(opened);
    for (const blade of order) drawBlade(blade, intro);

    const list = active();
    const index = clamp(Math.round(goal), 0, limit);
    if (list[index] && list[index].id !== current) {
      current = list[index].id;
      root.style.setProperty('--c', colors[current]);
      onFocus(current, index, list.length);
    }
    if (moving) request();
  }
  function request() { if (!frame) frame = requestAnimationFrame(draw); }

  function polar(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left - box.cx;
    const y = box.cy - (event.clientY - bounds.top);
    return { angle: 180 - Math.atan2(Math.max(0, y), x) / RAD, distance: Math.hypot(x, y) };
  }
  const onRing = ({ distance }) => distance > box.hub && distance < box.radius + 40;
  function hit(event) {
    const point = polar(event);
    if (!onRing(point)) return -1;
    layout(focus);
    const list = active();
    let found = -1;
    let best = Infinity;
    list.forEach((blade, index) => { const gap = Math.abs(blade.angle - point.angle) / Math.max(blade.step, 1); if (gap < best) { best = gap; found = index; } });
    return best < 1.4 ? found : -1;
  }

  canvas.addEventListener('pointermove', event => {
    if (drag) {
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; canvas.setPointerCapture(event.pointerId); }
      if (!drag.moved) return;
      const next = clamp(drag.start - dx / (box.compact ? 26 : 34), -0.4, active().length - 0.6);
      const time = Math.max(8, event.timeStamp - drag.time);
      drag.velocity = drag.velocity * 0.6 + ((next - goal) / time) * 1000 * 0.4;
      drag.time = event.timeStamp;
      goal = next;
      request();
      return;
    }
    if (event.pointerType !== 'mouse' || box.compact) return;
    const point = polar(event);
    canvas.style.cursor = onRing(point) ? 'pointer' : '';
    if (!onRing(point)) return;
    velocity = 0;
    goal = focusFor(point.angle);
    layout(focus);
    request();
  });
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && !box.compact) return;
    velocity = 0;
    drag = { x: event.clientX, start: goal, time: event.timeStamp, velocity: 0, moved: false };
  });
  const release = event => {
    if (!drag) return;
    const { moved, velocity: speed } = drag;
    drag = null;
    if (moved) {
      velocity = reduced.matches ? 0 : clamp(speed, -60, 60);
      if (Math.abs(velocity) < 2) { velocity = 0; goal = Math.round(goal); }
      root.dataset.dragged = 'true';
      suppress = event.timeStamp;
    }
    request();
  };
  let suppress = -1000;
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!drag && !box.compact) { goal = Math.round(goal); request(); } });
  canvas.addEventListener('click', event => {
    if (event.timeStamp - suppress < 80) return;
    const index = hit(event);
    if (index < 0) return;
    const list = active();
    if (index === Math.round(goal)) onOpen(list[index].id);
    else { goal = index; request(); }
  });

  document.fonts?.load('600 12px "Swatch Grotesk"').then(request, () => {});
  document.fonts?.load('700 20px "Swatch Grotesk"').then(request, () => {});
  new ResizeObserver(measure).observe(root);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-light'] });
  paint();
  measure();

  return {
    move(step) { velocity = 0; goal = clamp(Math.round(goal) + step, 0, active().length - 1); request(); },
    to(index) { velocity = 0; goal = clamp(index, 0, active().length - 1); request(); },
    select(id) { const index = active().findIndex(blade => blade.id === id); if (index >= 0) { velocity = 0; goal = index; request(); } },
    open: () => onOpen(current),
    /** 收拢未命中的扇叶，尽量停在原来的资源上。 */
    filter(ids) {
      const wanted = new Set(ids);
      const previous = blades.findIndex(blade => blade.id === current);
      for (const blade of blades) blade.target = wanted.has(blade.id) ? 1 : 0;
      const list = active();
      let index = list.findIndex(blade => blade.id === current);
      if (index < 0) index = Math.max(0, list.findIndex(blade => blades.indexOf(blade) >= previous));
      goal = index;
      velocity = 0;
      if (blades.every(blade => blade.on === 1 || blade.on === 0) && reduced.matches) focus = goal;
      request();
    },
    get index() { return clamp(Math.round(goal), 0, Math.max(0, active().length - 1)); },
    get count() { return active().length; },
    get current() { return current; },
  };
}
