// 视频层：动感大字、探索层级 HUD、印章托盘、冲击环、点赞飘字、收尾画面。
(() => {
  'use strict';
  const V = window.V, TL = V.TL, E = V.E, D = V.D;
  const X = (V.vfx = {});

  // ---- 动感大字：每段同屏最多一块 ----
  const CAPS = [
    { a: 0.4, b: 2.9, x: 640, y: 310, size: 116, slam: true, lines: ['你的校园', '有<em>多大</em>？'] },
    { a: 3.0, b: 5.9, x: 640, y: 300, size: 96, slam: true, count: true, lines: ['<em>733</em> 栋楼', '<em>3045</em> 段路'] },
    { a: 6.0, b: 7.9, x: 640, y: 310, size: 104, lines: ['放大一点', '楼就<em>长出来</em>'] },
    { a: 8.0, b: 9.9, x: 1024, y: 646, size: 52, lines: ['先长出 <em>学院</em>和<em>教学楼</em>'] },
    { a: 10.0, b: 11.9, x: 1024, y: 646, size: 56, lines: ['再长出 <em>宿舍</em>'] },
    { a: 12.0, b: 13.9, x: 1024, y: 646, size: 56, lines: ['<em>食堂</em> · <em>运动场</em>'] },
    { a: 14.0, b: 15.9, x: 1024, y: 646, size: 60, lines: ['<em>每一栋</em>，都是真的'] },
    { a: 16.6, b: 21.6, x: 640, y: 84, size: 82, lines: ['走到哪，<em>盖到哪</em>'] },
    { a: 22.0, b: 23.8, x: 640, y: 330, size: 78, lines: ['<em>24</em> 个地标，等你收集'] },
    { a: 24.4, b: 27.9, x: 640, y: 88, size: 80, lines: ['跟着松鼠，<em>走过去</em>'] },
    { a: 28.0, b: 29.8, x: 640, y: 88, size: 80, lines: ['走到，<em>才算数</em>'] },
    { a: 30.0, b: 31.7, x: 640, y: 470, size: 96, slam: true, lines: ['足迹 <em>+1</em>'] },
    { a: 32.1, b: 32.95, x: 430, y: 330, size: 78, lines: ['到了，<em>南大门</em>'] },
    { a: 33.2, b: 35.9, x: 544, y: 36, size: 46, lines: ['写下你的<em>故事</em>'] },
    { a: 36.1, b: 37.9, x: 430, y: 330, size: 68, lines: ['故事，<em>留在这里</em>'] },
    { a: 38.0, b: 39.8, x: 430, y: 330, size: 78, slam: true, lines: ['这地方，<em>是你的了</em>'] },
    { a: 40.3, b: 43.9, x: 946, y: 100, size: 58, lines: ['你的故事', '会有人<em>看见</em>'] },
    { a: 44.1, b: 47.7, x: 946, y: 100, size: 58, lines: ['有人路过', '有人<em>点赞</em>'] },
    { a: 48.3, b: 51.6, x: 214, y: 330, size: 68, lines: ['把校园', '收进<em>手账</em>'] },
  ];

  const HUD_ROWS = [
    ['学院 · 教学楼', 103, '#d0906c'],
    ['宿舍', 79, '#d2a184'],
    ['食堂 · 运动', 62, '#a6bd91'],
    ['其余', 346, '#cfc5b8'],
  ];
  const STAMP_SHOTS = TL.shots.filter((s) => s.stamp);

  X.build = () => {
    const root = (X.el = V.$('#vfx'));
    root.innerHTML = '';

    // 大字
    X.caps = CAPS.map((c) => {
      const el = V.h(`<div class="cap${c.slam ? ' slam' : ''}" style="font-size:${c.size}px">${c.lines.map((l) => `<span>${l}</span>`).join('')}<i class="tick tick-a"></i><i class="tick tick-b"></i></div>`);
      const nums = [...el.querySelectorAll('em')].filter((e) => /^\d+$/.test(e.textContent));
      c.nums = nums.map((e) => ({ e, n: +e.textContent, txt: e.textContent }));
      c.spans = [...el.querySelectorAll('span')];
      c.ticks = [...el.querySelectorAll('.tick')];
      el.style.display = 'none';
      root.append(el);
      return { ...c, el };
    });

    // 探索层级 HUD
    X.hud = V.h(`
      <div class="v-hud">
        <h4>探索层级</h4>
        <ul>${HUD_ROWS.map(([n, , col]) => `<li><i style="--c:${col}"></i>${n}<b>0</b></li>`).join('')}</ul>
        <div class="total"><span>已长出楼栋</span><b id="vCount">0</b></div>
      </div>`);
    X.hudRows = V.$$('li', X.hud);
    X.hudNums = V.$$('li b', X.hud);
    X.count = V.$('#vCount', X.hud);

    // 印章托盘（P3）
    X.tray = V.h(`<div class="v-tray">${STAMP_SHOTS.map((s) => `<div class="slot"><div class="st">${V.stamp(V.byId[s.id].stampArt)}</div><span>${V.byId[s.id].name}</span></div>`).join('')}</div>`);
    X.slots = V.$$('.slot', X.tray);

    // P4 盖章：一枚大印章砸下
    X.big = V.h(`<div class="v-big" style="position:absolute;left:640px;top:280px;width:190px;height:190px;margin:-95px 0 0 -95px">${V.stamp('southgate')}</div>`);
    X.big.firstElementChild.setAttribute('style', 'width:190px;height:190px;display:block');

    // 冲击环
    X.rings = [];
    for (let i = 0; i < 6; i++) {
      const r = V.h('<div class="v-ring"></div>');
      root.append(r);
      X.rings.push(r);
    }

    // 点赞飘字
    X.plus = [];
    for (let i = 0; i < 4; i++) {
      const p = V.h(`<div class="v-plus" style="position:absolute;left:0;top:0;display:flex;align-items:center;gap:2px;font-size:26px;font-weight:900;color:#e2575f;-webkit-text-stroke:5px #fff9ec;paint-order:stroke fill">${V.icon('heart', 26)}<span>+1</span></div>`);
      p.firstElementChild.setAttribute('style', 'width:26px;height:26px;fill:#f3737d;stroke:#8d3944');
      root.append(p);
      X.plus.push(p);
    }

    X.vig = V.h('<div class="vignette"></div>');
    X.flash = V.h('<div class="flash"></div>');

    // 收尾画面
    const st8 = ['southgate', 'ribbon', 'museum', 'park', 'library', 'field', 'east9', 'lake'];
    X.logo = V.h(`
      <div class="v-logo">
        <div class="grid"></div>
        <div class="left">
          <div class="word">HUST<b>o</b>ry</div>
          <div class="tag">把校园走成你的故事</div>
          <div class="sub">属于 <b>HUSTer</b> 的 Story</div>
          <div class="en">Make campus your HUSTory.</div>
          <div class="chip">走到 · 盖章 · 写故事</div>
        </div>
        <div class="v-card">
          <div class="hd"><span>足迹卡</span><small>HUSTory</small></div>
          <div class="who"><span class="av">${V.avatar('小喻', 'wave')}</span><span><strong>小喻</strong><br><small>校园开荒者</small></span></div>
          <div class="stats"><div><b>5</b><span>到过</span></div><div><b>2</b><span>故事</span></div><div><b>1</b><span>称号</span></div><div><b>132</b><span>获赞</span></div></div>
          <div class="stamps">${st8.map((s) => `<div>${V.stamp(s)}</div>`).join('')}</div>
          <div class="ft"><span>华中科技大学</span><span>2026 · 冰岩黑客松</span></div>
        </div>
        <img class="v-mascot" src="/game/assets/mascot.png" alt="">
      </div>`);
    X.logoParts = {
      word: V.$('.word', X.logo),
      tag: V.$('.tag', X.logo),
      sub: V.$('.sub', X.logo),
      en: V.$('.en', X.logo),
      chip: V.$('.chip', X.logo),
      card: V.$('.v-card', X.logo),
      mascot: V.$('.v-mascot', X.logo),
      stamps: V.$$('.v-card .stamps div', X.logo),
    };

    root.append(X.vig, X.hud, X.tray, X.big, X.logo, X.flash);
  };

  const FLASHES = [16.0, 22.0, 24.0, TL.walk.stamp, TL.story.own, TL.logo];

  X.update = (t, cam) => {
    // ---- 大字 ----
    for (const c of X.caps) {
      if (t < c.a || t >= c.b) {
        if (c.el.style.display !== 'none') c.el.style.display = 'none';
        continue;
      }
      c.el.style.display = '';
      const u = (t - c.a) / (c.slam ? 0.34 : 0.42);
      const out = V.clamp((c.b - t) / 0.28);
      const enter = E.out4(V.clamp(u));
      const dir = c.x < 600 ? -1 : 1;
      const rest = c.slam ? 1.06 : 1;
      const k = c.slam ? V.lerp(2.35, rest, enter) : V.lerp(0.9, rest, enter);
      const shake = c.slam ? V.pulse(t, c.a, 0.04, 0.32) : 0;
      const sx = shake * (V.rng(Math.floor(t * 60) + 3) * 2 - 1) * 9;
      const sy = shake * (V.rng(Math.floor(t * 60) + 11) * 2 - 1) * 7;
      const rise = (1 - enter) * (c.slam ? 0 : 42) + (1 - out) * 10;
      const travel = (1 - E.out3(out)) * 74 * dir;
      const rotate = c.slam ? V.lerp(-5, 0, enter) + (1 - out) * dir * 2 : V.lerp(2, 0, enter);
      const skew = (1 - enter) * -6 + (1 - out) * -9 * dir;
      c.el.style.transform = `translate(${(c.x + sx + travel).toFixed(2)}px, ${(c.y + sy + rise).toFixed(2)}px) translate(-50%, -50%) rotate(${rotate.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg) scale(${k.toFixed(4)})`;
      c.el.style.opacity = (V.clamp(u / 0.55) * V.clamp(out * 1.5)).toFixed(3);
      const wipe = (1 - E.out3(out)) * 100;
      c.el.style.clipPath = out < 1 ? `inset(0 ${(dir > 0 ? 0 : wipe).toFixed(2)}% 0 ${(dir > 0 ? wipe : 0).toFixed(2)}%)` : '';
      // 入场逐行擦出，出场整块切走；不再使用静止的红色下划线。
      c.spans.forEach((span, i) => {
        const line = E.out4(V.clamp((t - c.a - i * 0.065) / 0.34));
        const lx = (1 - line) * -46 + (1 - out) * dir * (18 + i * 12);
        span.style.transform = `translateX(${lx.toFixed(2)}px)`;
        span.style.clipPath = `inset(0 ${((1 - line) * 100).toFixed(2)}% 0 0)`;
        span.style.opacity = (line * out).toFixed(3);
      });
      const tick = E.out3(V.clamp((t - c.a - 0.16) / 0.26));
      c.ticks.forEach((el, i) => {
        el.style.opacity = (tick * out).toFixed(3);
        el.style.transform = `rotate(${45 + (1 - tick) * 90 + (1 - out) * 70}deg) scale(${(tick * (i ? 0.8 : 1)).toFixed(3)})`;
      });
      if (c.count) {
        const cu = E.out3(V.clamp((t - c.a - 0.1) / 0.7));
        for (const n of c.nums) {
          const v = String(Math.round(n.n * cu));
          if (n.e.textContent !== v) n.e.textContent = v;
        }
      }
    }

    // ---- P2 HUD ----
    const hv = V.win(t, 7.5, 15.9, 0.35, 0.35);
    X.hud.style.display = hv > 0 ? '' : 'none';
    if (hv > 0) {
      X.hud.style.opacity = hv.toFixed(3);
      X.hud.style.transform = `translateY(${((1 - E.out4(V.clamp((t - 7.5) / 0.4))) * 60).toFixed(2)}px)`;
      HUD_ROWS.forEach(([, n], i) => {
        const t0 = TL.grow.layers[i];
        const on = t >= t0;
        const row = X.hudRows[i];
        row.classList.toggle('on', on);
        const lit = on ? Math.round(n * E.out3(V.clamp((t - t0) / 0.9))) : 0;
        const txt = on ? `+${lit}` : '';
        if (X.hudNums[i].textContent !== txt) X.hudNums[i].textContent = txt;
        const i2 = row.firstElementChild;
        const p = on ? V.pulse(t, t0, 0.06, 0.5) : 0;
        i2.style.background = on ? `var(--c)` : '';
        i2.style.borderColor = on ? '#403024' : '';
        i2.style.transform = p > 0 ? `scale(${(1 + 0.6 * p).toFixed(3)})` : '';
      });
      const total = String(V.world.count || 0);
      if (X.count.textContent !== total) X.count.textContent = total;
    }

    // ---- P3 印章托盘 ----
    const tv = V.win(t, 17.2, 23.85, 0.3, 0.3);
    X.tray.style.display = tv > 0 ? '' : 'none';
    if (tv > 0) {
      X.tray.style.opacity = tv.toFixed(3);
      X.tray.style.transform = `translateX(-50%) translateY(${((1 - E.out4(V.clamp((t - 17.2) / 0.4))) * 80).toFixed(2)}px)`;
      STAMP_SHOTS.forEach((s, i) => {
        const u = (t - s.stamp) / 0.34;
        const st = X.slots[i].firstElementChild;
        if (u <= 0) {
          st.style.opacity = 0;
          return;
        }
        st.style.opacity = V.clamp(u / 0.3).toFixed(3);
        st.style.transform = u >= 1 ? '' : `scale(${V.lerp(2.4, 1, E.out4(u)).toFixed(4)}) rotate(${V.lerp(-18, 0, E.out4(u)).toFixed(2)}deg)`;
      });
    }

    // ---- P4 大印章 ----
    const bu = (t - TL.walk.stamp) / 0.36;
    const bv = V.win(t, TL.walk.stamp, TL.walk.stamp + 1.75, 0.01, 0.3);
    X.big.style.display = bv > 0 ? '' : 'none';
    if (bv > 0) {
      const k = bu >= 1 ? 1 : V.lerp(3.2, 1, E.out4(V.clamp(bu)));
      X.big.style.opacity = bv.toFixed(3);
      X.big.style.transform = `scale(${k.toFixed(4)}) rotate(${bu >= 1 ? -7 : V.lerp(-26, -7, E.out4(V.clamp(bu))).toFixed(2)}deg)`;
    }

    // ---- 冲击环：盖章那一刻在地图上扩散 ----
    const ringAt = [];
    for (const s of STAMP_SHOTS) ringAt.push([s.stamp, s.id, 1]);
    ringAt.push([TL.walk.stamp, 'south-gate', 1.5]);
    X.rings.forEach((r, i) => {
      const ev = ringAt[i];
      if (!ev) {
        r.style.opacity = 0;
        return;
      }
      const [t0, id, k] = ev;
      const u = (t - t0) / 0.5;
      if (u <= 0 || u >= 1) {
        r.style.opacity = 0;
        return;
      }
      const p = V.byId[id];
      const sc = V.toScreen(p.x, p.y, cam);
      const rad = (14 + 78 * E.out3(u)) * k;
      r.style.left = `${(sc.x - rad).toFixed(1)}px`;
      r.style.top = `${(sc.y - rad).toFixed(1)}px`;
      r.style.width = r.style.height = `${(rad * 2).toFixed(1)}px`;
      r.style.opacity = (1 - u * u).toFixed(3);
    });

    // ---- 点赞飘字 ----
    const lp = V.ui.likePos;
    X.plus.forEach((p, i) => {
      const t0 = i < 3 ? TL.story.likes[i] : TL.story.own;
      const u = (t - t0) / 0.7;
      if (!lp || u <= 0 || u >= 1) {
        p.style.display = 'none';
        return;
      }
      p.style.display = '';
      const x = lp.x + 18 + i * 5, y = lp.y - 8 - E.out3(u) * 54;
      p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.7 + 0.5 * E.back(V.clamp(u / 0.3), 2.4)).toFixed(4)})`;
      p.style.opacity = (1 - Math.pow(u, 3)).toFixed(3);
    });

    // ---- 闪白 ----
    let f = 0;
    for (const t0 of FLASHES) f = Math.max(f, V.pulse(t, t0 - 0.02, 0.03, 0.2));
    X.flash.style.opacity = (f * 0.34).toFixed(3);
    X.vig.style.display = t >= TL.logo ? 'none' : '';

    // ---- 收尾画面 ----
    const lv = t >= TL.logo;
    X.logo.style.display = lv ? '' : 'none';
    if (lv) {
      const u = (a, d = 0.34) => E.out4(V.clamp((t - TL.logo - a) / d));
      const P = X.logoParts;
      const w = u(0, 0.4);
      P.word.style.transform = `scale(${V.lerp(1.9, 1, w).toFixed(4)})`;
      P.word.style.opacity = V.clamp((t - TL.logo) / 0.12).toFixed(3);
      const line = (el, a) => {
        const k = u(a);
        el.style.opacity = V.clamp((t - TL.logo - a) / 0.2).toFixed(3);
        el.style.transform = `translateY(${((1 - k) * 30).toFixed(2)}px)`;
      };
      line(P.tag, 0.45);
      line(P.sub, 0.8);
      line(P.en, 1.15);
      line(P.chip, 1.5);
      const cu = u(0.3, 0.55);
      P.card.style.opacity = V.clamp((t - TL.logo - 0.3) / 0.15).toFixed(3);
      P.card.style.transform = `translateY(${((1 - cu) * 520).toFixed(2)}px) rotate(${V.lerp(-9, 3, cu).toFixed(2)}deg)`;
      P.stamps.forEach((el, i) => {
        const k = (t - TL.logo - 0.8 - i * 0.09) / 0.3;
        el.style.opacity = V.clamp(k / 0.3).toFixed(3);
        el.style.transform = k <= 0 ? 'scale(0.4)' : k >= 1 ? '' : `scale(${(0.4 + 0.6 * E.back(k, 2.4)).toFixed(4)})`;
      });
      const mu = (t - TL.logo - 1.75) / 0.4;
      if (mu <= 0) {
        P.mascot.style.opacity = 0;
      } else {
        const hop = Math.abs(Math.sin((t - TL.logo - 1.75) * Math.PI * 2)) * 8 * V.clamp(1 - (t - TL.logo - 2.15) / 0.8);
        P.mascot.style.opacity = V.clamp(mu / 0.3).toFixed(3);
        P.mascot.style.transform = `translateY(${(-hop).toFixed(2)}px) scale(${V.lerp(0.3, 1, E.back(V.clamp(mu), 2.6)).toFixed(4)})`;
      }
    }
  };
})();
