// 发布视频的地标美术修订：只替换青年园石雕与爱因斯坦胸像，其余地标保持原样。
// 在 GAME_VIDEO_DIR=video/launch/assets node scripts/game/build-map.mjs 之后执行。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'launch/assets/labels.svg');
let svg = fs.readFileSync(file, 'utf8');
const imageMark = (id, asset, cx, cy, height, width) => `<g class="bd-mark" data-id="${id}" data-cx="${cx}" data-cy="${cy}"><ellipse cx="${cx}" cy="${cy}" rx="11" ry="3.2" fill="#3a2c1e" fill-opacity="0.17"/><image href="/game/assets/landmarks/${asset}.png" x="${(cx - width / 2).toFixed(2)}" y="${(cy - height).toFixed(2)}" width="${width.toFixed(2)}" height="${height}" preserveAspectRatio="xMidYMid meet"/></g>`;
const replacements = [
  ['youth-park', imageMark('youth-park', 'ball', 635.2, 626.5, 20, 20 * 151 / 192)],
  ['einstein', imageMark('einstein', 'einstein', 1654.8, 577.4, 16.2, 16.2 * 131 / 192)],
];
for (const [id, replacement] of replacements) {
  const pattern = new RegExp(`<g class="bd-mark" data-id="${id}"[^>]*>[\\s\\S]*?</g>`);
  if (!pattern.test(svg)) throw new Error(`missing landmark group: ${id}`);
  svg = svg.replace(pattern, replacement);
}
// 视频不展示这个地标；从地图、文字标签和命中区三处一起移除。
svg = svg
  .replace(/<g class="bd-mark" data-id="mao-statue"[^>]*>[\s\S]*?<\/g>\n?/, '')
  .replace(/<text class="lbl"[^>]*data-pid="mao-statue"[^>]*>[\s\S]*?<\/text>\n?/, '')
  .replace(/<ellipse data-footprint="mao-statue"[^>]*\/>\n?/, '');
fs.writeFileSync(file, svg);
console.log('video landmarks: refined youth-park + einstein; removed mao-statue from labels.svg');
