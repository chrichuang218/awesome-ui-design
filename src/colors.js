// 每个资源对应一张色卡。颜色用来帮助辨认，部分取自品牌色，不代表官方色值。
export const colors = {
  r1: '#ff8f6b', r2: '#ea4c89', r3: '#8e5be8', r4: '#fa5d29', r5: '#2da84d', r6: '#4a1c36', r7: '#e93656', r8: '#0b0c0e',
  r9: '#cde9f5', r10: '#d9c7f2', r11: '#0470fc', r12: '#de0789', r13: '#395993', r14: '#5a58c7', r15: '#c8102e', r16: '#4fa9d8',
  r17: '#47cf73', r18: '#0e94e0', r19: '#00b8d9', r20: '#1d2b53', r21: '#8a7f78', r22: '#73dbb9', r23: '#c3de51', r24: '#f97316',
  r25: '#ffb900', r26: '#3f7c9b', r27: '#6b6e75', r28: '#7c43ed', r29: '#9fa8c9', r30: '#f56565', r31: '#4b1fd1', r32: '#42b883',
  r33: '#06a0fd', r34: '#feed30', r35: '#1a73e8', r36: '#0c6066', r37: '#b7e98d', r38: '#ede6d3', r39: '#a3a8ae', r40: '#0fe08a',
  r41: '#f9450d', r42: '#c4c9ce', r43: '#1c2536', r44: '#e67236', r45: '#a9b7a0', r46: '#c8a2f7', r47: '#7a1f2b', r48: '#f4c7c3',
  r49: '#5d7a3a', r50: '#966953', r51: '#635bff', r52: '#2e8c8c', r53: '#d97757', r54: '#bf2986', r55: '#b5532f', r56: '#f3d9b7',
  r57: '#d8a83a', r58: '#6b8e23', r59: '#3b1e54', r60: '#a472c4', r61: '#e5a98a', r62: '#17181b', r63: '#9edaf7', r64: '#0ad544',
  r65: '#e3b297', r66: '#d9c49a', r67: '#5a67d8', r68: '#0f3d3e', r69: '#f7d046', r70: '#8e2a2a', r71: '#ff6fa8', r72: '#4c5058',
  r73: '#a63df0', r74: '#6796f7', r75: '#1fcfb0', r76: '#f2f0ea', r77: '#ffa94d', r78: '#3b5bdb', r79: '#1497a8', r80: '#17a673',
  r81: '#1652e1', r82: '#ff7a1a', r83: '#7a5c3e', r84: '#29bcf9', r85: '#247dfe', r86: '#ff4b4b', r87: '#1e5a4a', r88: '#d81e5b',
  r89: '#5badfa', r90: '#7db33d', r91: '#a78bfa', r92: '#f78fb3', r93: '#00796b', r94: '#cdbb7a', r95: '#e3342f', r96: '#3c3f8f',
};

const DARK = '#000000';
const LIGHT = '#ffffff';
const WARM = '#ffb45e';
export const WARM_MIX = 0.14;

const rgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
const toHex = values => `#${values.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
const linear = value => { const s = value / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };

export function luminance(hex) {
  const [r, g, b] = rgb(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}
/** 色卡上的文字颜色：取黑白中对比更高的一个，任何底色都不低于 4.58:1。 */
export const inkOn = hex => (contrast(hex, LIGHT) >= contrast(hex, DARK) ? LIGHT : DARK);

/** 暖灯下整张色卡会偏黄；CSS 中的 color-mix 使用同样的比例。 */
export function underLight(hex, light) {
  if (light !== 'warm') return hex;
  const warm = rgb(WARM);
  return toHex(rgb(hex).map((value, index) => value * (1 - WARM_MIX) + warm[index] * WARM_MIX));
}

export function oklch(hex) {
  const [r, g, b] = rgb(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

/** 从玫红开始绕色相一圈，灰阶收在最后，由浅到深。 */
export function hueRank(id) {
  const { l, c, h } = oklch(colors[id]);
  return c < 0.036 ? 1000 - l * 100 : (h + 10) % 360;
}
export const byHue = list => [...list].sort((a, b) => hueRank(a.id) - hueRank(b.id));
