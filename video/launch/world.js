// 地图世界：地形 / 植被 / 矢量楼栋（逐栋弹出）/ 标签与地标 / 路线 / 松鼠 / 故事气泡。
// 全部由 t 驱动：同一个 t 永远得到同一帧。
(() => {
  'use strict';
  const V = window.V, TL = V.TL, E = V.E, D = V.D;
  const W = V.W, H = V.H;
  const R = (V.world = {});

  const THR = [1.12, 1.3, 1.55, 1.85]; // 四批楼的缩放阈值（与产品一致）
  const LTH = [0, 1.12, 1.45, 1.85]; // 标签层级阈值
  const WAVE = 640; // 楼栋波纹扩散速度：世界像素/秒
  const POP = 0.55; // 单栋弹出时长

  const SHOT = Object.fromEntries(TL.shots.map((s) => [s.id, s]));
  const TOKENS = {
    library: ['M2 3h11v1h2v9H4v-1H2z', 'M3 4h9v6H3z M4 11h9v1H4z', 'M9 4h2v6l-1-1-1 1z'],
    museum: ['M2 5h3V3h5v2h4v1h1v7H1V6h1z', 'M2 7h12v4H2z M6 4h3v1H6z', 'M7 7h3v1h1v2h-1v1H7v-1H6V8h1z M12 6h1v1h-1z'],
    field: ['M1 11h2V9h2V5h3v2h2V6h2v3h1v1h2v4H1z', 'M3 11h3V8h2v1h3v1h2v2H3z', 'M2 12h12v1H2z M7 8h1v1H7z M9 9h1v1H9z'],
    west12: ['M3 5h8v1h3v1h1v3h-1v1h-3v1h-1v1H5v-1H4v-1H3z M2 14h11v1H2z', 'M4 6h6v4H9v1H5v-1H4z M11 7h2v2h-2z', 'M5 1h1v2H5z M8 2h1v2H8z M5 7h1v2H5z'],
    'youth-park': ['M2 12V8h2V6h2V4h4V3h4v5h-1v2h-2v2H8v1H4v2H2v-2H1v-1z', 'M4 10V8h2V6h3V5h3v2h-2v2H7v2H4z', 'M6 9h2V8h2V7h1v2H9v1H7v1H6z'],
  };

  function inject(layer, text) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = document.importNode(doc.documentElement, true);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    layer.appendChild(svg);
    return svg;
  }

  function makePath(pts) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(d);
      total += d;
    }
    const at = (u) => {
      let d = V.clamp(u) * total;
      for (let i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) {
          const k = seg[i] ? V.clamp(d / seg[i]) : 0;
          return [V.lerp(pts[i][0], pts[i + 1][0], k), V.lerp(pts[i][1], pts[i + 1][1], k)];
        }
        d -= seg[i];
      }
      return pts[pts.length - 1];
    };
    const slice = (u) => {
      const out = [pts[0]];
      let d = V.clamp(u) * total;
      for (let i = 0; i < seg.length; i++) {
        if (d >= seg[i]) {
          out.push(pts[i + 1]);
          d -= seg[i];
        } else {
          const k = d / seg[i];
          out.push([V.lerp(pts[i][0], pts[i + 1][0], k), V.lerp(pts[i][1], pts[i + 1][1], k)]);
          break;
        }
      }
      return out;
    };
    return { pts, total, at, slice };
  }
  V.makePath = makePath;

  R.build = async () => {
    const world = (R.el = V.$('#world'));
    world.style.width = W + 'px';
    world.style.height = H + 'px';
    world.innerHTML = `
      <img class="campus-map" src="/video/launch/assets/terrain@2x.png" width="${W}" height="${H}" alt="">
      <img class="veg-layer veg-back" src="/video/launch/assets/veg-back@2x.png" width="${W}" height="${H}" alt="">
      <div class="bd-layer" id="bdLayer"></div>
      <div class="bd-layer" id="labelLayer"></div>
      <img class="veg-layer veg-front" id="vegFront" src="/video/launch/assets/veg-front@2x.png" width="${W}" height="${H}" alt="">
      <svg class="route-layer" id="routeLayer" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <polyline class="route-line-shadow" vector-effect="non-scaling-stroke" points=""/>
        <polyline class="route-line" vector-effect="non-scaling-stroke" points=""/>
      </svg>
      <div class="map-pins" id="pins"></div>`;
    const [bdText, lbText] = await Promise.all(
      ['/video/launch/assets/buildings-vector.svg', '/video/launch/assets/labels.svg'].map((u) => fetch(u).then((r) => r.text())),
    );
    R.svgBd = inject(V.$('#bdLayer'), bdText);
    R.svgLb = inject(V.$('#labelLayer'), lbText);
    R.vegFront = V.$('#vegFront');

    // 楼栋 + 阴影
    const shadowById = new Map(V.$$('#bdLayer path.bds').map((el) => [el.dataset.i, el]));
    R.bd = V.$$('#bdLayer g.bd').map((el) => ({
      el,
      sh: shadowById.get(el.dataset.i) || null,
      b: +el.dataset.b,
      cx: +el.dataset.cx,
      cy: +el.dataset.cy,
      on: false,
    }));
    R.labels = V.$$('#labelLayer text.lbl').map((el) => ({
      el,
      pid: el.dataset.pid,
      lvl: el.dataset.lvl ? +el.dataset.lvl : 0,
      feat: el.classList.contains('feat'),
      o: -1,
    }));
    R.labelByPid = new Map(R.labels.map((l) => [l.pid, l]));
    R.marks = V.$$('#labelLayer .bd-mark').map((el) => ({ el, id: el.dataset.id, cx: +el.dataset.cx, cy: +el.dataset.cy }));
    R.foot = new Map(V.$$('#labelLayer [data-footprint]').map((el) => [el.dataset.footprint, el]));

    // 真实路线：中心操场 → 南大门
    const o = D.meta.origin;
    const pts = D.route.coords.map(([lng, lat]) => [(lng - o.lng) * D.meta.kx, (o.lat - lat) * D.meta.ky]);
    R.route = makePath(pts);
    // 给镜头用：把折线抹平成一条平滑轨迹
    const sm = [];
    const N = 90;
    for (let i = 0; i <= N; i++) sm.push(R.route.at(i / N));
    const avg = sm.map((_, i) => {
      let x = 0, y = 0, n = 0;
      for (let k = -6; k <= 6; k++) {
        const p = sm[V.clamp(i + k, 0, N)];
        x += p[0];
        y += p[1];
        n++;
      }
      return [x / n, y / n];
    });
    R.routeSmooth = makePath(avg);
    R.rShadow = V.$('#routeLayer .route-line-shadow');
    R.rLine = V.$('#routeLayer .route-line');

    // 图钉层：定位点、松鼠、故事气泡
    const pins = V.$('#pins');
    pins.innerHTML = '';
    R.dot = V.h('<div class="location-anchor"><span class="location-dot"></span></div>');
    R.walker = V.h(
      '<div class="walker-anchor"><div class="walker-body"><span class="walker-shadow"></span><img class="walker-sprite" src="/game/assets/mascot.png" alt=""></div></div>',
    );
    pins.append(R.dot, R.walker);

    const story = (pid) => D.stories[pid] && D.stories[pid].top;
    const defs = [
      { pid: 'south-gate', mine: true, title: '南大门的第一天', author: '小喻', likes: 4 },
      { pid: 'east9' },
      { pid: 'library' },
      { pid: 'field' },
      { pid: 'west12' },
      { pid: 'youth-park' },
    ];
    const placed = [];
    R.bubbles = defs.map((d, i) => {
      const p = V.byId[d.pid];
      const st = story(d.pid) || { title: '', author: '', likes: 0 };
      const b = { ...d, title: d.title || st.title, author: d.author || st.author, likes: d.likes ?? st.likes, x: p.x, y: p.y, i };
      // 与产品相同的竖向避让：同一横带里上下错开
      let sy = p.y;
      while (placed.some((q) => Math.abs(q.x - b.x) < 236 && Math.abs(q.sy - sy) < 104)) sy += 104;
      b.sy = sy;
      placed.push(b);
      const tk = TOKENS[d.pid];
      const el = V.h(`
        <div class="story-anchor" style="left:${b.x}px;top:${b.sy}px">
          <div class="story-bubble${b.mine ? ' mine' : ''}">
            <span class="bubble-avatar">${V.avatar(b.author)}</span>
            <button class="bubble-main">
              ${tk ? `<svg class="note-token" viewBox="0 0 16 16" shape-rendering="crispEdges"><path class="token-ink" d="${tk[0]}"/><path class="token-fill" d="${tk[1]}"/><path class="token-detail" d="${tk[2]}"/></svg>` : ''}
              <span class="bubble-title">${b.title}</span>
            </button>
            <div class="bubble-bottom">
              <button class="bubble-like">${V.icon('heart', 19)}<span>${b.likes}</span></button>
              <span class="bubble-author">@${b.author}</span>
            </div>
          </div>
        </div>`);
      b.el = el;
      b.bubble = el.querySelector('.story-bubble');
      b.like = el.querySelector('.bubble-like');
      b.num = el.querySelector('.bubble-like span');
      pins.append(el);
      return b;
    });

    // P6 的「足迹」：从南大门向外亮起的一批地点
    const gate = V.byId['south-gate'];
    const cand = D.places
      .filter((p) => p.tier <= 2 && p.x > 240 && p.x < 1640 && p.y > 310 && p.y < 1080 && p.id !== 'south-gate')
      .map((p) => ({ p, d: Math.hypot(p.x - gate.x, p.y - gate.y) }))
      .sort((a, b) => a.d - b.d);
    const picked = [];
    for (const c of cand) {
      if (picked.every((q) => Math.hypot(q.p.x - c.p.x, q.p.y - c.p.y) > 92)) picked.push(c);
      if (picked.length >= 26) break;
    }
    R.trail = picked.map((c) => ({ pid: c.p.id, d: c.d, t0: TL.seen.trails + c.d / 900 }));
  };

  // 楼栋出现状态：批次波纹 + 缩放回收
  function bdState(it, t, rel, origin) {
    const o = origin[it.b];
    const u = (t - TL.grow.layers[it.b] - Math.hypot(it.cx - o.x, it.cy - o.y) / WAVE) / POP;
    if (u <= 0) return null;
    const hide = V.clamp((rel - (THR[it.b] - 0.05)) / 0.04);
    if (hide <= 0) return null;
    return { k: u >= 1 ? 1 : E.back(u, 2.2), op: V.clamp(u / 0.3) * hide };
  }

  let origin = null;

  R.update = (t, cam) => {
    const s = cam.s, rel = s / V.FIT;
    if (!origin) origin = TL.grow.layers.map((tb) => V.camAt(tb));
    const shx = cam.shx || 0, shy = cam.shy || 0;
    R.el.style.transform = `translate(${(V.SW / 2 - cam.x * s + shx).toFixed(2)}px, ${(V.SH / 2 - cam.y * s + shy).toFixed(2)}px) scale(${s.toFixed(5)})`;
    R.el.style.setProperty('--inverse-scale', (1 / s).toFixed(5));
    const zoom = rel >= 1.85 ? 3 : rel >= 1.45 ? 2 : rel >= 1.12 ? 1 : 0;
    R.el.dataset.zoom = zoom;
    R.svgBd.setAttribute('data-zoom', zoom);
    R.svgLb.setAttribute('data-zoom', zoom);
    R.vegFront.style.opacity = V.clamp((rel - 1.02) / 0.12).toFixed(3);

    // 楼栋
    let count = 0;
    for (const it of R.bd) {
      const st = bdState(it, t, rel, origin);
      if (!st) {
        if (it.on) {
          it.el.style.opacity = 0;
          if (it.sh) it.sh.style.opacity = 0;
          it.on = false;
        }
        continue;
      }
      it.el.style.opacity = st.op.toFixed(3);
      it.el.style.transform = st.k >= 1 ? '' : `translate(0px, ${((1 - st.k) * 9).toFixed(2)}px) scale(${(0.8 + 0.2 * st.k).toFixed(4)})`;
      if (it.sh) it.sh.style.opacity = st.op.toFixed(3);
      it.on = true;
      if (st.op > 0.5) count++;
    }
    R.count = count;

    // 地标：随第一批楼出现，巡礼时在镜头到达的那一拍弹一下
    const o0 = origin[0];
    for (const m of R.marks) {
      const u = (t - TL.grow.layers[0] - Math.hypot(m.cx - o0.x, m.cy - o0.y) / WAVE) / 0.6;
      if (u <= 0) {
        m.el.style.opacity = 0;
        continue;
      }
      let k = u >= 1 ? 1 : E.back(u, 2.4);
      const shot = SHOT[m.id];
      if (shot) k *= 1 + 0.34 * V.bump((t - shot.arrive) / 0.55);
      m.el.style.opacity = V.clamp(u / 0.3).toFixed(3);
      m.el.style.transform = k === 1 ? '' : `scale(${k.toFixed(4)})`;
    }

    // 标签：放大到层级才显示；巡礼时当前地标的名字变红
    for (const l of R.labels) {
      let o = l.feat ? 1 : l.lvl ? V.clamp((rel - LTH[l.lvl]) / 0.08) : 0;
      const shot = SHOT[l.pid];
      const hot = shot && t >= shot.arrive && t < shot.arrive + 1.0;
      if (hot) o = 1;
      if (o !== l.o || hot !== l.hot) {
        l.el.style.opacity = o.toFixed(3);
        l.el.style.fill = hot ? '#b3402a' : '';
        l.o = o;
        l.hot = hot;
      }
      if (l.feat) {
        // 五个主要地名的字号在屏幕上保持恒定：全景时放大，放大后回到原始大小
        const k = V.clamp(1.7 / rel, 1, 1.7);
        l.el.style.transformBox = 'fill-box';
        l.el.style.transformOrigin = 'center';
        l.el.style.transform = k > 1.001 ? `scale(${k.toFixed(4)})` : '';
      }
    }

    // 足迹：命中区发光
    const lit = (pid) => {
      let g = 0, pop = 0;
      const shot = SHOT[pid];
      if (shot && shot.stamp && t >= shot.stamp) {
        g = 0.55 + 0.45 * V.pulse(t, shot.stamp, 0.08, 0.9);
        pop = V.pulse(t, shot.stamp, 0.08, 0.5);
      }
      if (pid === 'south-gate' && t >= TL.walk.stamp) {
        g = Math.max(g, 0.6 + 0.4 * V.pulse(t, TL.walk.stamp, 0.08, 0.9));
        pop = Math.max(pop, V.pulse(t, TL.walk.stamp, 0.08, 0.5));
      }
      const tr = R.trailByPid && R.trailByPid[pid];
      if (tr && t >= tr.t0) {
        g = Math.max(g, 0.5 + 0.5 * V.pulse(t, tr.t0, 0.08, 0.8));
        pop = Math.max(pop, V.pulse(t, tr.t0, 0.08, 0.45));
      }
      return g > 0 ? { g, pop } : null;
    };
    if (!R.trailByPid) {
      R.trailByPid = {};
      for (const q of R.trail) R.trailByPid[q.pid] = q;
    }
    for (const [pid, el] of R.foot) {
      const st = lit(pid);
      if (!st) {
        if (el._on) {
          el.style.fill = '';
          el.style.strokeOpacity = 0;
          el.style.transform = '';
          el._on = false;
        }
        continue;
      }
      el._on = true;
      el.style.fill = `rgba(255,232,150,${(0.34 * st.g).toFixed(3)})`;
      el.style.stroke = '#fff3c4';
      el.style.strokeWidth = '2.4px';
      el.style.strokeOpacity = st.g.toFixed(3);
      el.style.transformBox = 'fill-box';
      el.style.transformOrigin = 'center';
      el.style.transform = st.pop > 0 ? `scale(${(1 + 0.7 * st.pop).toFixed(3)})` : '';
    }

    // 路线 + 松鼠
    const wk = TL.walk;
    let routeU = 0;
    if (t >= wk.draw0) routeU = E.io2(V.clamp((t - wk.draw0) / (wk.go - wk.draw0)));
    const hideRoute = V.win(t, wk.draw0, wk.stamp + 0.6, 0.01, 0.5);
    if (routeU > 0 && hideRoute > 0) {
      const pts = R.route.slice(routeU).map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      R.rShadow.setAttribute('points', pts);
      R.rLine.setAttribute('points', pts);
      R.rShadow.style.opacity = R.rLine.style.opacity = hideRoute.toFixed(3);
    } else {
      R.rShadow.style.opacity = R.rLine.style.opacity = 0;
    }
    const walkU = E.io2(V.clamp((t - wk.go) / (wk.arrive - wk.go)));
    const showWalker = t >= wk.draw0 && t < TL.story.sheet + 0.4;
    if (showWalker) {
      const p = R.route.at(walkU);
      const a = R.route.at(walkU - 0.02), b = R.route.at(walkU + 0.02);
      const dir = b[0] - a[0];
      const walking = t >= wk.go && t < wk.arrive;
      const phase = (t - wk.go) * Math.PI * 4; // 每秒 2 步
      const hop = walking ? Math.abs(Math.sin(phase)) : 0;
      const appear = V.clamp((t - wk.draw0) / 0.3) * V.clamp((TL.story.sheet + 0.4 - t) / 0.3);
      R.walker.style.display = '';
      R.walker.style.opacity = appear.toFixed(3);
      R.walker.style.left = p[0].toFixed(1) + 'px';
      R.walker.style.top = p[1].toFixed(1) + 'px';
      const body = R.walker.firstElementChild;
      body.style.transform = `translate(-50%, ${(-hop * 7).toFixed(2)}px) rotate(${(walking ? Math.sin(phase) * 5 : 0).toFixed(2)}deg) scale(${(1 / s).toFixed(5)})`;
      R.walker.querySelector('.walker-shadow').style.transform = `scale(${(1 - hop * 0.22).toFixed(3)}, 1)`;
      R.walker.querySelector('.walker-sprite').style.transform = dir > 0.5 ? 'scaleX(-1)' : '';
    } else {
      R.walker.style.display = 'none';
    }

    // 定位点：玩家所在位置（走路前在中心操场，走到后跟着松鼠）
    const showDot = t >= wk.whip + 0.3 && t < TL.story.sheet + 0.4;
    if (showDot) {
      const p = R.route.at(walkU);
      R.dot.style.display = '';
      R.dot.style.opacity = (V.clamp((t - wk.whip - 0.3) / 0.3) * V.clamp((TL.story.sheet + 0.4 - t) / 0.3)).toFixed(3);
      R.dot.style.left = (p[0] + 16).toFixed(1) + 'px';
      R.dot.style.top = (p[1] - 4).toFixed(1) + 'px';
    } else {
      R.dot.style.display = 'none';
    }

    // 故事气泡：P6 拉远时依次冒出；我的故事被人点赞
    for (const b of R.bubbles) {
      const t0 = TL.seen.bubbles + b.i * 0.14;
      const u = (t - t0) / 0.4;
      if (u <= 0 || t >= TL.logo + 0.2) {
        b.el.style.display = 'none';
        continue;
      }
      b.el.style.display = '';
      b.el.style.opacity = V.clamp(u / 0.4).toFixed(3);
      b.bubble.style.transform = `translateX(-50%) scale(var(--inverse-scale, 1)) translateY(${((1 - E.back(V.clamp(u), 2)) * 14).toFixed(2)}px)`;
      if (b.mine) {
        let likes = b.likes, beat = 0;
        for (const lt of TL.seen.likes) {
          if (t >= lt) {
            likes++;
            beat = Math.max(beat, V.pulse(t, lt, 0.06, 0.4));
          }
        }
        const txt = String(likes);
        if (b.num.textContent !== txt) b.num.textContent = txt;
        b.like.style.transform = beat > 0 ? `scale(${(1 + 0.5 * beat).toFixed(3)})` : '';
        b.like.classList.toggle('liked', likes > b.likes);
      }
    }
  };
})();
