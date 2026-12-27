// 把网站截图压成站内使用的 WebP，并生成 src/resource-shots.js。
// 用法：node scripts/shots.mjs <截图目录>（目录内为 r1.png、r2.png……需要安装 sharp）
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const source = process.argv[2];
const sharp = createRequire(join(process.env.SHARP_FROM || process.cwd(), 'package.json'))('sharp');
const root = new URL('../', import.meta.url);
const ids = (await readdir(source)).filter(name => /^r\d+\.png$/.test(name)).map(name => name.slice(0, -4)).sort((a, b) => a.slice(1) - b.slice(1));
let total = 0;
for (const id of ids) {
  const { size } = await sharp(join(source, `${id}.png`)).resize(960, 600, { fit: 'cover', position: 'top' }).webp({ quality: 66, effort: 5 }).toFile(new URL(`public/shots/${id}.webp`, root).pathname);
  total += size;
}
await writeFile(new URL('src/resource-shots.js', root), `// 由 scripts/shots.mjs 生成。没有列出的资源不展示截图（官网限制自动访问、暂不可用，或只有代码仓库）。\nexport const resourceShots = new Set(${JSON.stringify(ids)});\n`);
console.log(ids.length, 'shots', Math.round(total / 1024), 'KB');
