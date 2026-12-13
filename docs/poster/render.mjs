import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

let chromium;
for (const candidate of [process.env.PLAYWRIGHT_MODULE, 'playwright', '/tmp/gametest/node_modules/playwright/index.mjs'].filter(Boolean)) {
  try { ({ chromium } = await import(candidate)); break; } catch { /* try the next local installation */ }
}
if (!chromium) throw new Error('需要 Playwright：pnpm add -D playwright，或设置 PLAYWRIGHT_MODULE');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const data = async (p, mime) => `data:${mime};base64,${(await fs.readFile(path.isAbsolute(p) ? p : path.join(ROOT, p))).toString('base64')}`;
const font = async (p, mime = 'font/ttf') => data(p, mime);
const [hero, qr, noto, pixel, smiley, mono] = await Promise.all([
  data('docs/poster/artwork.webp', 'image/webp'),
  data('docs/poster/qr.png', 'image/png'),
  font('video/launch/fonts/NotoSansSC-VF.ttf'),
  font('video/launch/fonts/fusion-pixel-12px-proportional-zh_hans.ttf'),
  font('video/launch/fonts/SmileySans-Oblique.ttf'),
  font('docs/poster/fonts/GeistMono-Regular.ttf'),
]);
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const text = (x, y, value, size, opts = {}) => `<text x="${x}" y="${y}" font-family="${opts.family || 'Noto Sans SC'}" font-size="${size}" font-weight="${opts.weight || 500}" fill="${opts.fill || '#403024'}" letter-spacing="${opts.spacing || 0}"${opts.anchor ? ` text-anchor="${opts.anchor}"` : ''}>${esc(value)}</text>`;
const q = [
  ['01', 'HUSTory 是什么？', '在真实校园里探索、盖章、写故事，把每一次到访变成自己的游戏记忆。'],
  ['02', '解决什么问题？', '校园很大、信息很多，却很少有理由走出去；日常路过也难以留下可分享的连接。'],
  ['03', '怎么解决？', '733 栋真实楼栋 + 3045 段真实路网，串起「走到 → 盖章 → 写故事 → 占领」。'],
];
let questions = '';
q.forEach(([n, title, body], i) => {
  const y = 2840 + i * 128;
  questions += `<circle cx="147" cy="${y - 10}" r="34" fill="${i === 1 ? '#fa747a' : '#4f7d6a'}"/>`;
  questions += text(147, y + 2, n, 27, { family: 'Geist Mono', fill: '#fff9ec', weight: 600, spacing: -1, anchor: 'middle' });
  questions += text(215, y - 10, title, 57, { weight: 800 });
  questions += text(215, y + 49, body, 42, { fill: '#6f5a43', weight: 450 });
  if (i < 2) questions += `<path d="M215 ${y + 86} H1900" stroke="#d5bb91" stroke-width="2"/>`;
});
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
@font-face{font-family:'Noto Sans SC';src:url('${noto}') format('truetype');font-weight:100 900;}
@font-face{font-family:'Fusion Pixel';src:url('${pixel}') format('truetype');}
@font-face{font-family:'Smiley Sans';src:url('${smiley}') format('truetype');}
@font-face{font-family:'Geist Mono';src:url('${mono}') format('truetype');}
html,body{margin:0;width:2480px;height:3508px;background:#fff5df;overflow:hidden;}
@page{size:210mm 297mm;margin:0;}
@media print{html,body{width:210mm;height:297mm;}svg{width:210mm;height:297mm;}}
svg{display:block;width:2480px;height:3508px;}
text{dominant-baseline:alphabetic;}
</style><body><svg xmlns="http://www.w3.org/2000/svg" width="2480" height="3508" viewBox="0 0 2480 3508" role="img" aria-label="HUSTory 产品海报：把校园走成你的故事">
<defs><clipPath id="page"><rect width="2480" height="3508"/></clipPath></defs>
<g clip-path="url(#page)">
<rect width="2480" height="3508" fill="#fff5df"/>
<image href="${hero}" x="92" y="50" width="2296" height="2651"/>
<path d="M112 2698 H2368" stroke="#795039" stroke-width="4"/>
${text(112, 2754, 'A CAMPUS TO EXPLORE. A STORY TO KEEP.', 27, { family: 'Geist Mono', fill: '#795039', spacing: 2 })}
<path d="M147 2830 V3090" stroke="#b6c89b" stroke-width="3" stroke-dasharray="3 11"/>
${questions}
<g aria-label="源码与部署指南二维码">
<rect x="1990" y="2825" width="350" height="350" fill="#795039" opacity=".16"/>
<rect x="1978" y="2813" width="350" height="350" fill="#fff9ec" stroke="#795039" stroke-width="4"/>
<image href="${qr}" x="1994" y="2829" width="318" height="318"/>
${text(2153, 3208, '扫码获取源码与部署指南', 36, { weight: 700, anchor: 'middle' })}
${text(2153, 3257, '开源可运行 · 浏览器体验', 31, { fill: '#806f5a', anchor: 'middle' })}
</g>
<rect y="3330" width="2480" height="178" fill="#403024"/>
${text(112, 3407, 'HUST + Story · 属于 HUSTer 的 Story', 51, { fill: '#fff5df', weight: 800 })}
${text(112, 3460, 'github.com/xiaoaojianghu6/HUSTory', 31, { family: 'Geist Mono', fill: '#e5cfaa', spacing: .4 })}
${text(2368, 3407, '冰岩黑客松', 45, { fill: '#edb74a', weight: 800, anchor: 'end' })}
${text(2368, 3460, 'MAKE CAMPUS YOUR HUSTORY.', 27, { family: 'Geist Mono', fill: '#fff5df', spacing: 1.2, anchor: 'end' })}
</g></svg></body></html>`;
await fs.writeFile(path.join(HERE, 'poster.html'), html);
const localChrome = '/Users/mac/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync(localChrome) ? localChrome : undefined),
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 2480, height: 3508 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = path.join(ROOT, 'docs/screenshots/poster.png');
  const pdf = path.join(ROOT, 'docs/poster/hustory-poster-a4.pdf');
  await page.screenshot({ path: png });
  execFileSync('python3', ['-c', `import fitz,sys\nout=fitz.open()\npage=out.new_page(width=210/25.4*72,height=297/25.4*72)\npage.insert_image(page.rect,filename=sys.argv[1])\nout.save(sys.argv[2],deflate=True)`, png, pdf]);
  console.log('Rendered A4 poster: 2480 × 3508 px and 210 × 297 mm PDF');
} finally { await browser.close(); }
