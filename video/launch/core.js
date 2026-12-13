// 合成页公共工具：舞台尺寸、数据索引、缓动、确定性随机。
(() => {
  'use strict';
  const V = (window.V = {});
  const D = (V.D = window.DATA);
  V.TL = window.TL;

  // 逻辑舞台 1280×720；抓帧时 deviceScaleFactor = 1.5 → 1920×1080
  V.SW = 1280;
  V.SH = 720;
  V.W = D.meta.width; // 2046
  V.H = D.meta.height; // 1233
  V.FIT = Math.max(V.SW / V.W, V.SH / V.H); // 整张图铺满舞台的缩放
  V.byId = Object.fromEntries(D.places.map((p) => [p.id, p]));

  V.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  V.lerp = (a, b, u) => a + (b - a) * u;

  const E = (V.E = {});
  E.lin = (u) => u;
  E.io2 = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  E.io3 = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  E.io4 = (u) => (u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2);
  E.out2 = (u) => 1 - (1 - u) * (1 - u);
  E.out3 = (u) => 1 - Math.pow(1 - u, 3);
  E.out4 = (u) => 1 - Math.pow(1 - u, 4);
  E.outExpo = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u));
  E.in2 = (u) => u * u;
  E.in3 = (u) => u * u * u;
  E.back = (u, c1 = 1.70158) => {
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  };

  /** 0→1→0 的鼓包，u∈(0,1) */
  V.bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));
  /** t0 时刻触发的一次脉冲：up 秒升到 1，down 秒回落到 0 */
  V.pulse = (t, t0, up = 0.1, down = 0.45) => {
    if (t < t0) return 0;
    const u = t - t0;
    return u < up ? u / up : Math.max(0, 1 - (u - up) / down);
  };
  /** 窗口：tin→tout 之间为 1，带淡入淡出 */
  V.win = (t, tin, tout, fin = 0.2, fout = 0.2) => V.clamp((t - tin) / fin) * V.clamp((tout - t) / fout);
  /** 确定性伪随机，n 相同则结果相同 */
  V.rng = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  V.$ = (sel, root = document) => root.querySelector(sel);
  V.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  V.h = (html) => {
    const d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstElementChild;
  };
  V.icon = (name, size = 18, cls = '') => window.icon(name, size, cls);
  V.stamp = (id) => window.campusStamp(id);

  // 与产品一致的昵称→形象散列（src/game/client/GameApp.tsx 的 defaultAvatarOptions）
  V.hash = (str) => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  };
  V.avatarFor = (name) => {
    const h = V.hash(name);
    const L = ['ginkgo', 'runner', 'lens', 'maker'];
    const T = ['peach', 'honey', 'umber'];
    const I = ['none', 'book', 'camera', 'leaf'];
    return { look: L[h % 4], tone: T[(h >> 3) % 3], item: I[(h >> 6) % 4] };
  };
  V.avatar = (name, pose) => window.CampusLooks.sprite(name === '小喻' ? D.me : V.avatarFor(name), pose);

  /** 屏幕坐标：世界坐标 (wx, wy) 在相机 cam 下落在舞台的哪里 */
  V.toScreen = (wx, wy, cam) => ({ x: V.SW / 2 + (wx - cam.x) * cam.s, y: V.SH / 2 + (wy - cam.y) * cam.s });
})();
