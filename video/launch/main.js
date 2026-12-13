// 入口：相机路径 + window.render(t)。画面只由 t 决定，不读系统时钟。
(() => {
  'use strict';
  const V = window.V, TL = V.TL, E = V.E;
  const FIT = V.FIT;

  // 相机关键帧。s 为缩放；e 为到达该关键帧所用缓动（'lin' 表示匀速衔接）。
  function buildKeys() {
    const wk = TL.walk;
    const rs = V.world.routeSmooth;
    const a = rs.at(0), b = rs.at(1);
    const P = (id) => V.byId[id];
    const shots = TL.shots;
    const K = [
      { t: 0, x: 1023, y: 616.5, s: FIT },
      { t: 8, x: 1012, y: 612, s: FIT * 1.1, e: 'lin' },
      { t: 10, x: 960, y: 650, s: FIT * 1.3, e: 'lin' },
      { t: 12, x: 900, y: 695, s: FIT * 1.55, e: 'lin' },
      { t: 14, x: 840, y: 735, s: FIT * 1.85, e: 'lin' },
      { t: 15.62, x: 806, y: 762, s: FIT * 2.1, e: 'lin' },
    ];
    // P3：地标巡礼。每拍落在一个地标上，停留时缓慢推近，再用 0.32 秒甩到下一个
    shots.forEach((sh, i) => {
      const p = P(sh.id);
      const s = i === 0 ? 2.0 : 2.3;
      K.push({ t: sh.arrive, x: p.x, y: p.y - 6, s, e: 'out4' });
      K.push({ t: sh.arrive + 0.68, x: p.x, y: p.y - 8, s: s * 1.045, e: 'lin' });
    });
    K.push(
      { t: TL.wide, x: 1100, y: 720, s: 1.0, e: 'io3' },
      { t: TL.wide + 1.68, x: 1100, y: 720, s: 0.98, e: 'lin' },
      // P4：甩回中心操场，路线画出，松鼠出发
      { t: wk.whip, x: a[0], y: a[1] - 16, s: 1.9, e: 'out4' },
      { t: wk.go, x: a[0], y: a[1] - 16, s: 1.95, e: 'lin' },
      { t: wk.arrive, x: b[0], y: b[1] - 16, s: 2.2, e: 'walk' },
      { t: wk.stamp, x: b[0], y: b[1] - 6, s: 2.42, e: 'io2' },
      { t: 31.7, x: b[0], y: b[1] - 8, s: 2.5, e: 'lin' },
      // P5：地点卡在右侧，把南大门让到画面左三分之一
      { t: 32.4, x: b[0] + 88, y: b[1] - 12, s: 2.4, e: 'io2' },
      { t: 40.0, x: b[0] + 88, y: b[1] - 14, s: 2.52, e: 'lin' },
      // P6：拉远，看整片校园
      { t: 41.5, x: 930, y: 700, s: 1.0, e: 'io3' },
      { t: 44.0, x: 935, y: 703, s: 0.96, e: 'lin' },
      { t: 47.9, x: 940, y: 705, s: 0.9, e: 'lin' },
      { t: 52.0, x: 945, y: 706, s: 0.88, e: 'lin' },
      { t: TL.DUR + 1, x: 948, y: 706, s: 0.87, e: 'lin' },
    );
    return K;
  }

  let KEYS = null;
  const walkU = (t) => E.io2(V.clamp((t - TL.walk.go) / (TL.walk.arrive - TL.walk.go)));

  function camAt(t) {
    if (!KEYS) KEYS = buildKeys();
    const K = KEYS;
    if (t <= K[0].t) return { x: K[0].x, y: K[0].y, s: K[0].s };
    for (let i = 0; i < K.length - 1; i++) {
      const A = K[i], B = K[i + 1];
      if (t < A.t || t >= B.t) continue;
      const raw = (t - A.t) / (B.t - A.t);
      if (B.e === 'walk') {
        // 跟着松鼠沿平滑轨迹走
        const p = V.world.routeSmooth.at(walkU(t));
        return { x: p[0], y: p[1] - 16, s: Math.exp(V.lerp(Math.log(A.s), Math.log(B.s), raw)) };
      }
      const e = (E[B.e] || E.io2)(raw);
      return { x: V.lerp(A.x, B.x, e), y: V.lerp(A.y, B.y, e), s: Math.exp(V.lerp(Math.log(A.s), Math.log(B.s), e)) };
    }
    const L = K[K.length - 1];
    return { x: L.x, y: L.y, s: L.s };
  }
  V.camAt = camAt;

  // 冲击抖动：盖章、占领的那一下
  const SHAKES = [...TL.shots.filter((s) => s.stamp).map((s) => [s.stamp, 7]), [TL.walk.stamp, 12], [TL.story.own, 9], [TL.logo, 8]];
  function shakeAt(t) {
    let amp = 0;
    for (const [t0, a] of SHAKES) amp = Math.max(amp, a * V.pulse(t, t0, 0.03, 0.3));
    if (amp <= 0) return { shx: 0, shy: 0 };
    const f = Math.floor(t * 60);
    return { shx: amp * (V.rng(f * 2 + 1) * 2 - 1), shy: amp * (V.rng(f * 2 + 2) * 2 - 1) };
  }

  // 给抓帧脚本：这一帧需要多少个子采样（快速甩镜时做运动模糊）
  window.__blur = (t, shutter = 0.5) => {
    const a = camAt(t - 1 / 120), b = camAt(t + 1 / 120), c = camAt(t);
    const d = (p) => ({ x: (p.x - c.x) * c.s, y: (p.y - c.y) * c.s });
    const pa = d(a), pb = d(b);
    const px = Math.hypot(pa.x - pb.x, pa.y - pb.y) / 2; // 每 1/120 秒的屏幕位移
    const smear = px * shutter * 2;
    const zoom = Math.abs(Math.log(b.s / a.s)) / 2 * 640 * shutter * 2;
    const m = Math.max(smear, zoom);
    return m < 5 ? 1 : Math.min(10, Math.max(2, Math.round(m / 4)));
  };

  window.render = (t) => {
    const cam = { ...camAt(t), ...shakeAt(t) };
    V.world.update(t, cam);
    V.ui.update(t);
    V.vfx.update(t, cam);
    return true;
  };

  window.boot = async () => {
    await V.world.build();
    V.ui.build();
    V.vfx.build();
    try {
      await document.fonts.load('900 40px "VNoto"', '你的校园');
      await document.fonts.load('40px "VPixel"', 'HUSTory');
      await document.fonts.load('40px "VSmiley"', 'Make');
    } catch (e) {
      /* 字体加载失败不阻塞 */
    }
    await document.fonts.ready;
    await Promise.all(
      [...document.images].filter((im) => !im.complete).map((im) => new Promise((res) => { im.onload = im.onerror = res; })),
    );
    V.ui.measure();
    window.render(0);
    window.__ready = true;
  };

  if (document.readyState === 'complete') window.boot();
  else window.addEventListener('load', window.boot);
})();
