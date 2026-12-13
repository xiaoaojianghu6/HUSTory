// 发布视频抓帧脚本：静态服务 + Playwright 逐帧截图 + ffmpeg 编码。
// 用法（在仓库根目录跑，playwright 从 /tmp/gametest 取）：
//   node video/render.mjs --stills 1.0,8.5,17.5 --out /tmp/vshots            # 抽帧检查（默认 1280×720）
//   node video/render.mjs --video /tmp/hustory.mp4 --fps 60 --scale 1.5      # 整片（1920×1080）
//   node video/render.mjs --video /tmp/seg.mp4 --from 8 --to 16              # 片段
//   node video/render.mjs --frames /tmp/vrender/frames --resume 1            # 帧落盘（渲染时不编码，避免抢 CPU）
// 可选：--timeout 10000（单帧超时毫秒）、--retries 3、--maxage 25（页面存活秒数）、--noblur、--port 3199
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, mkdir, writeFile, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || '/tmp/gametest/node_modules/playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']);
    return acc;
  }, []),
);
const FPS = +(args.fps || 60);
const SCALE = +(args.scale || 1.5);
const SHUTTER = +(args.shutter || 0.5);
const STILLS = args.stills ? args.stills.split(',').map(Number) : null;
const FROM = +(args.from || 0);
const TO = +(args.to || 56);
const OUT = args.out || args.video;
const PORT = +(args.port || 3199);
const FRAMES_DIR = args.frames || null; // 帧落盘模式：每帧写 f%05d.jpg，可断点续跑
const RESUME = !!args.resume;
const MAXAGE = +(args.maxage || 25); // 页面最长存活秒数，到点主动重开
const FRAME_TIMEOUT = +(args.timeout || 20000);
const RETRIES = +(args.retries || 3);
const URL_ = `http://127.0.0.1:${PORT}/video/launch/index.html`;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    let rel = decodeURIComponent(u.pathname);
    // 与 Next 运行时保持一致的路径：/game/styles → src/app/game/styles，/game 其余 → public/game
    if (rel.startsWith('/game/styles/')) rel = '/src/app/game/' + rel.slice('/game/'.length);
    else if (rel.startsWith('/game/')) rel = '/public' + rel;
    const p = path.normalize(path.join(ROOT, rel));
    if (!p.startsWith(ROOT)) throw new Error('forbidden');
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch({ executablePath: existsSync(EXE) ? EXE : undefined });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: STILLS ? +(args.scale || 1) : SCALE });
const errors = [];
let page = null;

function watch(p) {
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
}

// 单帧超时保护：headless Chromium 偶发截图不返回（等字体 / 等合成帧），超时后重开页面重试
function race(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`TIMEOUT ${what} after ${ms}ms`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

let openedAt = 0;
async function openPage() {
  page = await ctx.newPage();
  watch(page);
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
  openedAt = Date.now();
}

async function reopen(why) {
  console.log(`reopen page: ${why}`);
  const old = page;
  page = null;
  if (old) await Promise.race([old.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
  await openPage();
}

async function shot(t, type = 'png', quality) {
  await race(page.evaluate((x) => window.render(x), t), FRAME_TIMEOUT, `render(${t.toFixed(4)})`);
  return race(page.screenshot(type === 'png' ? { type: 'png' } : { type: 'jpeg', quality }), FRAME_TIMEOUT, `screenshot(${t.toFixed(4)})`);
}

let py = null;
let pyBuf = '';
const pyLines = [];
function startBlend() {
  // 子采样混合：python 读一行 JSON（输入列表 + 输出），平均后写回
  py = spawn('python3', [path.join(ROOT, 'video/blend.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  py.stdout.on('data', (d) => {
    pyBuf += d;
    let i;
    while ((i = pyBuf.indexOf('\n')) >= 0) {
      pyLines.push(pyBuf.slice(0, i));
      pyBuf = pyBuf.slice(i + 1);
    }
  });
}
const blend = (ins, out) =>
  new Promise((resolve, reject) => {
    const wait = () => (pyLines.length ? resolve(pyLines.shift()) : setTimeout(wait, 5));
    py.stdin.write(JSON.stringify({ ins, out }) + '\n', (e) => e && reject(e));
    wait();
  });

let tmp = null;
async function frameBuffer(t) {
  const k = args.noblur ? 1 : await race(page.evaluate(([x, s]) => window.__blur(x, s), [t, SHUTTER]), FRAME_TIMEOUT, `blur(${t.toFixed(4)})`);
  if (k <= 1) return { buf: await shot(t, 'jpeg', 97), blurred: false };
  const ins = [];
  for (let j = 0; j < k; j++) {
    const ts = Math.max(0, t + ((j + 0.5) / k - 0.5) * (SHUTTER / FPS));
    const f = path.join(tmp, `s${j}.jpg`);
    await writeFile(f, await shot(ts, 'jpeg', 97));
    ins.push(f);
  }
  const out = path.join(tmp, 'o.jpg');
  await blend(ins, out);
  return { buf: await readFile(out), blurred: true };
}

try {
  await openPage();
  if (errors.length) console.log('BOOT ERRORS', errors);

  if (STILLS) {
    await mkdir(OUT, { recursive: true });
    for (const t of STILLS) {
      const buf = await shot(t);
      const f = path.join(OUT, `t${t.toFixed(2).padStart(5, '0')}.png`);
      await writeFile(f, buf);
      console.log('still', f);
    }
  } else {
    const n0 = Math.round(FROM * FPS), n1 = Math.round(TO * FPS);
    const t0 = Date.now();
    let blurred = 0, reopened = 0, skipped = 0;
    tmp = path.join(FRAMES_DIR || path.dirname(OUT), 'blur-tmp');
    await mkdir(tmp, { recursive: true });
    startBlend();

    // 输出端：--frames 写文件；--video 管道给 ffmpeg
    let ff = null, ffDone = null;
    if (FRAMES_DIR) {
      await mkdir(FRAMES_DIR, { recursive: true });
    } else {
      await mkdir(path.dirname(OUT), { recursive: true });
      ff = spawn(
        'ffmpeg',
        ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      );
      ffDone = new Promise((r) => ff.on('close', r));
    }

    for (let n = n0; n < n1; n++) {
      const t = n / FPS;
      const file = FRAMES_DIR ? path.join(FRAMES_DIR, `f${String(n).padStart(5, '0')}.jpg`) : null;
      if (file && RESUME && existsSync(file)) {
        const st = await stat(file);
        if (st.size > 1000) {
          skipped++;
          continue;
        }
      }
      // 实测：页面开满约 45–55 秒后截图会偶发不再返回，定时重开页面规避（boot 约 3 秒）
      if (Date.now() - openedAt > MAXAGE * 1000) {
        reopened++;
        await reopen(`age>${MAXAGE}s before frame ${n}`);
      }
      let res = null, tries = 0;
      while (!res) {
        try {
          res = await frameBuffer(t);
        } catch (e) {
          tries++;
          if (tries > RETRIES) throw e;
          reopened++;
          await reopen(`frame ${n} t=${t.toFixed(4)} try ${tries}: ${e.message}`);
        }
      }
      if (res.blurred) blurred++;
      if (file) await writeFile(file, res.buf);
      else if (!ff.stdin.write(res.buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if ((n - n0) % 60 === 0) {
        const el = (Date.now() - t0) / 1000;
        const done = n - n0 + 1 - skipped;
        const eta = done > 0 ? (el / done) * (n1 - n - 1) : 0;
        console.log(`frame ${n - n0}/${n1 - n0} t=${t.toFixed(2)} elapsed=${el.toFixed(0)}s eta=${eta.toFixed(0)}s blurred=${blurred} reopened=${reopened} skipped=${skipped}`);
      }
    }
    if (ff) {
      ff.stdin.end();
      await ffDone;
    }
    if (py) py.kill();
    await rm(tmp, { recursive: true, force: true });
    console.log(`done ${FRAMES_DIR || OUT} frames=${n1 - n0} blurred=${blurred} reopened=${reopened} skipped=${skipped} elapsed=${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  if (errors.length) console.log('ERRORS', errors);
} catch (e) {
  console.log('RENDER FAILED', e && e.message ? e.message : e);
  process.exitCode = 1;
} finally {
  if (py) py.kill();
  await browser.close().catch(() => {});
  server.close();
}
