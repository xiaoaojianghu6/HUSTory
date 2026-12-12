// 产品界面层：顶栏/底栏、地点卡、发布弹窗、提示、手账。全部用产品自己的类名重建。
(() => {
  'use strict';
  const V = window.V, TL = V.TL, E = V.E, D = V.D;
  const U = (V.ui = {});
  const S = TL.story;
  const gate = D.details['south-gate'];
  const storyA = gate.stories[0];
  const MINE = { title: '南大门的第一天', body: '开学那天拖着箱子走进来，觉得学校好大。今天才走了一小半。' };

  const heart = (n, id) => `<button class="like-button"${id ? ` id="${id}"` : ''}>${V.icon('heart', 15)}<span>${n}</span></button>`;
  const banner = (name, likes, id) =>
    `<div class="owner-banner" id="${id}"><span class="owner-avatar">${V.avatar(name)}</span><span class="owner-info"><small>👑 当前占领者</small><strong>@${name}</strong><span class="heart-inline">♥ ${likes}</span></span><span class="pennant">校园开荒者</span></div>`;
  const stampItem = (p, earned) =>
    `<button class="journal-stamp ${earned ? 'earned' : 'locked'}"><span class="stamp-picture${earned ? '' : ' locked'}">${p.sprite ? `<img src="/game/assets/landmarks/${p.sprite}-sm.png" alt="">` : V.stamp(p.stampArt)}</span><span class="stamp-label"><strong>${p.name}</strong><small>${earned ? p.achievement : '尚未解锁'}</small></span></button>`;

  U.build = () => {
    const root = V.$('#ui');
    root.innerHTML = '';

    // ---- 常驻界面：顶栏、底栏、地图工具、发布浮钮 ----
    U.chrome = V.h(`
      <div class="v-chrome">
        <header class="topbar pixel-panel">
          <div class="brand"><span class="brand-avatar">${V.avatar('小喻', 'wave')}</span><span><strong>华科探索</strong><small>小喻 · <i id="brandTitle" style="font-style:normal">校园探索者</i></small></span></div>
          <div class="header-right">
            <span class="weather">${V.icon('cloud', 27)}<b>阴 7°</b></span>
            <button class="dev-toggle">${V.icon('info', 18)}<b>开发</b></button>
            <button class="icon-button"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z"/></svg></button>
          </div>
        </header>
        <nav class="bottom-nav pixel-panel">
          <button class="nav-item active" data-nav="explore"><span class="nav-icon" data-icon="explore"></span><span class="nav-text">探索</span></button>
          <button class="nav-item" data-nav="footprints"><span class="nav-icon" data-icon="footprints"></span><span class="nav-text">足迹</span></button>
          <button class="nav-item" data-nav="publish"><span class="publish-nav-icon" data-icon="publish"></span><span class="nav-text">发布</span></button>
          <button class="nav-item" data-nav="profile"><span class="nav-icon" data-icon="profile"></span><span class="nav-text">我的</span></button>
        </nav>
        <div class="map-tools">
          <button class="map-tool pixel-panel">${V.icon('plus', 22)}</button>
          <button class="map-tool pixel-panel">${V.icon('minus', 22)}</button>
          <button class="map-tool pixel-panel">${V.icon('fit', 22)}</button>
        </div>
        <button class="floating-publish">${V.icon('upload', 32)}<small>发布</small></button>
      </div>`);
    if (window.installCampusKeys) window.installCampusKeys(U.chrome);
    U.brandTitle = V.$('#brandTitle', U.chrome);
    U.pub = V.$('.floating-publish', U.chrome);

    // ---- 路线提示 ----
    U.banner = V.h(`
      <div class="route-banner pixel-panel">
        <span class="route-line-icon"></span>
        <span>从中心操场出发 · 步行 ${D.route.meters} 米 · 约 ${D.route.minutes} 分钟 · 松鼠在前面带路</span>
        <button class="icon-button">${V.icon('close', 16)}</button>
      </div>`);

    // ---- 地点卡 ----
    U.sheet = V.h(`
      <section class="place-sheet pixel-panel" id="sheet">
        <div class="sheet-hero"><img class="sheet-hero-img" src="/game/assets/landmarks/gate.png" alt=""><button class="icon-btn sheet-close">${V.icon('close', 17)}</button><span class="sheet-category">风景</span></div>
        <div class="sheet-scroll" id="sheetScroll">
          <div class="place-heading"><div><h1>南大门</h1><p class="ps-dist">${V.icon('footsteps', 16)} 距你 0m</p></div><button class="mini-button">${V.icon('compass', 16)} 去这里</button></div>
          <p class="place-description">${gate.place.blurb}</p>
          <div id="ownerBox">${banner(storyA.author, storyA.likes, 'ownerA')}${banner('小喻', 4, 'ownerB')}</div>
          <div class="story-section-title"><span>这里发生的故事</span><small id="storyCount">1 条 · 按获赞排序</small></div>
          <div id="storyList">
            <article class="story-card" id="storyA">
              <div class="story-card-head"><span class="mini-avatar">${V.avatar(storyA.author)}</span><span class="author-name">@${storyA.author}</span><time>9月3日</time></div>
              <h2>${storyA.title}</h2>
              <img class="story-photo" src="${storyA.image}" alt="">
              <p>${storyA.body}</p>
              <div class="story-card-footer">${heart(storyA.likes)}<span class="claim-hint" id="hintA"></span></div>
            </article>
            <article class="story-card mine" id="storyB">
              <div class="story-card-head"><span class="mini-avatar">${V.avatar('小喻')}</span><span class="author-name">@小喻</span><time>刚刚</time></div>
              <h2>${MINE.title}</h2>
              <p>${MINE.body}</p>
              <div class="story-card-footer">${heart(0, 'likeB')}<span class="claim-hint" id="hintB">再获 3 赞即可占领</span></div>
            </article>
          </div>
        </div>
        <footer class="sheet-footer"><button class="primary-button" id="sheetBtn">${V.icon('crown', 18)}<span>发布故事，挑战占领</span></button></footer>
      </section>`);
    U.scroll = V.$('#sheetScroll', U.sheet);
    U.ownerA = V.$('#ownerA', U.sheet);
    U.ownerB = V.$('#ownerB', U.sheet);
    U.storyA = V.$('#storyA', U.sheet);
    U.storyB = V.$('#storyB', U.sheet);
    U.likeB = V.$('#likeB', U.sheet);
    U.likeNum = V.$('#likeB span', U.sheet);
    U.hintB = V.$('#hintB', U.sheet);
    U.hintA = V.$('#hintA', U.sheet);
    U.storyCount = V.$('#storyCount', U.sheet);
    U.sheetBtn = V.$('#sheetBtn', U.sheet);

    // ---- 发布弹窗 ----
    U.compose = V.h(`
      <div class="modal-layer" id="compose"><div class="modal-card pixel-panel compose-card">
        <header class="modal-header"><button class="icon-btn compact">${V.icon('back', 17)}</button><h2>发布故事</h2></header>
        <div class="modal-body">
          <div class="location-confirm">${V.icon('check', 26)}<div class="location-text"><strong class="arrived">定位成功 · 已到达 南大门</strong><small>只有亲自到场，才能在这里留下故事</small></div></div>
          <div class="form-row"><label>标题</label><input type="text" id="cTitle" maxlength="32" readonly><p class="field-count" id="cTitleN">0/32</p></div>
          <div class="form-row"><label>正文</label><textarea id="cBody" rows="5" maxlength="500" readonly></textarea><p class="field-count" id="cBodyN">0/500</p></div>
          <div class="form-row"><label>留下一张照片（可选）</label><div class="upload-row"><div class="upload-tile">${V.icon('plus', 27)}<span>添加图片</span></div></div></div>
          <p class="form-hint">${V.icon('crown', 17)}<span>单条故事获赞超过当前第一名，即可占领地点。每个人对同一条故事可点赞一次，也可取消。</span></p>
        </div>
        <footer class="modal-footer"><button class="primary-button" id="cPublish">${V.icon('upload', 18)} 发布故事</button></footer>
      </div></div>`);
    U.cTitle = V.$('#cTitle', U.compose);
    U.cBody = V.$('#cBody', U.compose);
    U.cTitleN = V.$('#cTitleN', U.compose);
    U.cBodyN = V.$('#cBodyN', U.compose);
    U.cPublish = V.$('#cPublish', U.compose);
    U.composeCard = V.$('.compose-card', U.compose);

    // ---- 轻提示 ----
    U.toasts = V.h('<div class="toast-stack"><div class="toast success" id="toastA">故事已经留在这里了</div><div class="toast gold" id="toastB">解锁称号 · 校园开荒者</div></div>');
    U.toastA = V.$('#toastA', U.toasts);
    U.toastB = V.$('#toastB', U.toasts);

    // ---- 手账 ----
    const P = (id) => V.byId[id];
    const earned = ['south-gate', 'mao-statue', 'museum', 'youth-park', 'einstein'].map((id) => ({ ...P(id), achievement: D.details[id].place.achievement }));
    const locked = ['yujia-hill', 'yujia-lake', 'zuiwan'].map((id) => P(id));
    const lib = D.stories.library.top;
    U.journal = V.h(`
      <div class="modal-layer" id="journal"><div class="modal-card journal-card">
        <header class="modal-header"><h1>探索手账 · 华科校园</h1><button class="icon-btn">${V.icon('close', 17)}</button></header>
        <div class="journal-scroll">
          <div class="journal-cover"><div class="journal-id">
            <button class="journal-portrait">${V.avatar('小喻', 'idle')}</button>
            <div class="journal-identity"><h2>小喻</h2><button class="journal-title-button"><span>${V.stamp('southgate')}</span><span><small>佩戴称号</small><strong>校园开荒者</strong></span><b>▾</b></button></div>
          </div></div>
          <div class="journal-stats"><div><b id="jS1">5</b><span>到过</span></div><div><b id="jS2">2</b><span>故事</span></div><div><b id="jS3">1</b><span>称号</span></div></div>
          <div class="journal-pages">
            <div class="journal-col">
              <div class="journal-block">
                <h2>成就图鉴 <small>占领地点解锁</small></h2>
                <div class="journal-tabs"><button>学习</button><button aria-pressed="true">风景</button><button>运动</button><button>生活</button></div>
                <div class="journal-stamps" id="jStamps">${[...earned, ...locked].map((p, i) => stampItem(p, i < earned.length)).join('')}</div>
              </div>
            </div>
            <div class="journal-side">
              <div class="journal-block mascot-block"><img src="/game/assets/mascot.png" width="64" height="100" alt=""><p>走一走，<br>把校园收进你的手账。</p></div>
              <div class="journal-block journal-stories"><h2>我的故事 <small>2 条</small></h2>
                <button class="my-story-row" id="jMy1"><span><strong>${MINE.title}</strong><small>南大门 · 4 赞</small></span><span>›</span></button>
                <button class="my-story-row" id="jMy2"><span><strong>${lib.title}</strong><small>主校区图书馆 · ${lib.likes} 赞</small></span><span>›</span></button>
              </div>
            </div>
          </div>
        </div>
        <footer class="journal-footer"><button class="journal-link">怎么玩</button><button class="journal-link">生成足迹卡</button></footer>
      </div></div>`);
    U.jCard = V.$('.journal-card', U.journal);
    U.jStamps = V.$$('#jStamps .journal-stamp', U.journal);
    U.jS = [V.$('#jS1', U.journal), V.$('#jS2', U.journal), V.$('#jS3', U.journal)];
    U.jMy = [V.$('#jMy1', U.journal), V.$('#jMy2', U.journal)];
    U.jTitle = V.$('.journal-title-button', U.journal);

    root.append(U.chrome, U.banner, U.sheet, U.compose, U.journal, U.toasts);
  };

  /** 布局稳定后量一次：滚动目标、点赞按钮位置 */
  U.measure = () => {
    const shown = U.sheet.style.display;
    U.sheet.style.display = '';
    U.sheet.style.transform = '';
    U.storyB.style.display = '';
    U.scroll.scrollTop = 0;
    const sr = U.scroll.getBoundingClientRect();
    const or = U.ownerA.getBoundingClientRect();
    U.scrollToOwner = Math.max(0, or.top - sr.top - 8);
    const r = U.likeB.getBoundingClientRect();
    U.likePos = { x: r.left + r.width / 2, y: r.top + r.height / 2 - U.scrollToOwner };
    U.ownerPos = (() => {
      const q = U.ownerA.getBoundingClientRect();
      return { x: q.left + q.width / 2, y: q.top + q.height / 2 - U.scrollToOwner };
    })();
    U.sheet.style.display = shown;
  };

  const likesAt = (t) => S.likes.filter((x) => t >= x).length + (t >= S.own ? 1 : 0);

  U.update = (t) => {
    // ---- 常驻界面：P5–P6 在场，手账打开时让位 ----
    const c = V.win(t, S.sheet, TL.book.open + 0.15, 0.45, 0.35);
    U.chrome.style.display = c > 0 ? '' : 'none';
    U.chrome.style.opacity = c.toFixed(3);
    U.chrome.style.transform = `translateY(${((1 - E.out3(V.clamp((t - S.sheet) / 0.45))) * -26).toFixed(2)}px)`;
    const title = t >= S.own ? '校园开荒者' : '校园探索者';
    if (U.brandTitle.textContent !== title) U.brandTitle.textContent = title;

    // ---- 路线提示 ----
    const b = V.win(t, TL.walk.draw0, TL.walk.stamp + 0.1, 0.3, 0.35);
    U.banner.style.display = b > 0 ? '' : 'none';
    U.banner.style.opacity = b.toFixed(3);
    U.banner.style.transform = `translateX(${((1 - E.out3(V.clamp((t - TL.walk.draw0) / 0.35))) * -46).toFixed(2)}px)`;

    // ---- 地点卡 ----
    const sIn = E.out4(V.clamp((t - S.sheet) / 0.5));
    const sOut = E.in2(V.clamp((t - TL.seen.pull) / 0.4));
    const sVis = t >= S.sheet && t < TL.seen.pull + 0.4;
    U.sheet.style.display = sVis ? '' : 'none';
    if (sVis) {
      U.sheet.style.transform = `translateX(${((1 - sIn) * 470 + sOut * 470).toFixed(2)}px)`;
      const published = t >= S.publish;
      const owned = t >= S.own;
      const n = likesAt(t);
      U.ownerA.style.display = owned ? 'none' : '';
      U.ownerB.style.display = owned ? '' : 'none';
      if (owned) {
        const k = 1 + 0.1 * V.pulse(t, S.own, 0.1, 0.5);
        U.ownerB.style.transform = `scale(${k.toFixed(4)})`;
        U.ownerB.style.boxShadow = `0 0 0 ${(6 * V.pulse(t, S.own, 0.1, 0.9)).toFixed(1)}px rgba(237,183,74,.55)`;
      }
      U.storyB.style.display = published ? '' : 'none';
      U.storyB.style.order = owned ? 1 : 2;
      U.storyA.style.order = owned ? 2 : 1;
      U.storyCount.textContent = published ? '2 条 · 按获赞排序' : '1 条 · 按获赞排序';
      const txt = String(n);
      if (U.likeNum.textContent !== txt) U.likeNum.textContent = txt;
      let beat = 0;
      for (const lt of [...S.likes, S.own]) beat = Math.max(beat, V.pulse(t, lt, 0.06, 0.32));
      U.likeB.style.transform = beat > 0 ? `scale(${(1 + 0.32 * beat).toFixed(3)})` : '';
      U.likeB.style.borderColor = beat > 0 ? '#e98b8f' : '';
      U.hintB.textContent = owned ? '👑 已占领' : `再获 ${Math.max(1, 3 - n)} 赞即可占领`;
      U.hintB.className = 'claim-hint' + (owned ? ' current' : '');
      U.hintA.textContent = owned ? '被超越了' : '';
      // 发布后把占领者横幅滚到顶部，露出新故事
      const sc = published ? E.io2(V.clamp((t - S.publish) / 0.35)) * U.scrollToOwner : 0;
      U.scroll.scrollTop = sc;
      const press = V.bump((t - (S.compose - 0.12)) / 0.2);
      U.sheetBtn.style.transform = press > 0 ? `translateY(${(press * 2).toFixed(2)}px) scale(${(1 - 0.03 * press).toFixed(4)})` : '';
    }
    U.pub.style.opacity = sVis ? 0 : 1;

    // ---- 发布弹窗 ----
    const cIn = E.out4(V.clamp((t - S.compose) / 0.32));
    const cOut = E.in2(V.clamp((t - S.publish) / 0.22));
    const cVis = t >= S.compose && t < S.publish + 0.22;
    U.compose.style.display = cVis ? '' : 'none';
    if (cVis) {
      U.compose.style.opacity = (V.clamp((t - S.compose) / 0.2) * (1 - cOut)).toFixed(3);
      U.composeCard.style.transform = `translateX(-96px) translateY(${((1 - cIn) * 26 - cOut * 14).toFixed(2)}px) scale(${(0.93 + 0.07 * cIn + 0.03 * cOut).toFixed(4)})`;
      const tu = V.clamp((t - S.type0) / (S.titleEnd - S.type0));
      const bu = V.clamp((t - S.body0) / (S.type1 - S.body0));
      const title = MINE.title.slice(0, Math.round(tu * MINE.title.length));
      const body = MINE.body.slice(0, Math.round(bu * MINE.body.length));
      if (U.cTitle.value !== title) U.cTitle.value = title;
      if (U.cBody.value !== body) U.cBody.value = body;
      U.cTitleN.textContent = `${title.length}/32`;
      U.cBodyN.textContent = `${body.length}/500`;
      const press = V.bump((t - (S.publish - 0.16)) / 0.22);
      U.cPublish.style.transform = press > 0 ? `translateY(${(press * 3).toFixed(2)}px) scale(${(1 - 0.03 * press).toFixed(4)})` : '';
      U.cPublish.style.filter = press > 0 ? `brightness(${(1 + 0.18 * press).toFixed(3)})` : '';
    }

    // ---- 轻提示 ----
    const toast = (el, t0, t1) => {
      const w = V.win(t, t0, t1, 0.18, 0.25);
      el.style.display = w > 0 ? '' : 'none';
      el.style.opacity = w.toFixed(3);
      el.style.transform = `translateY(${((1 - E.back(V.clamp((t - t0) / 0.3), 2.2)) * -18).toFixed(2)}px) scale(${(0.9 + 0.1 * E.out3(V.clamp((t - t0) / 0.3))).toFixed(4)})`;
    };
    toast(U.toastA, S.publish + 0.05, S.publish + 1.75);
    toast(U.toastB, S.own + 0.05, S.own + 1.85);

    // ---- 手账 ----
    const jIn = E.out4(V.clamp((t - TL.book.open) / 0.4));
    const jOut = E.in2(V.clamp((t - TL.book.close) / 0.3));
    const jVis = t >= TL.book.open && t < TL.book.close + 0.3;
    U.journal.style.display = jVis ? '' : 'none';
    if (jVis) {
      U.journal.style.opacity = (V.clamp((t - TL.book.open) / 0.25) * (1 - jOut)).toFixed(3);
      U.jCard.style.transform = `translate(190px, ${((1 - jIn) * 40 - jOut * 20).toFixed(2)}px) scale(${(0.9 + 0.1 * jIn - 0.04 * jOut).toFixed(4)})`;
      const n = (a, b) => Math.round(V.lerp(a, b, E.out3(V.clamp((t - TL.book.open - 0.35) / 0.7))));
      const vals = [n(0, 5), n(0, 2), n(0, 1)];
      vals.forEach((v, i) => {
        if (U.jS[i].textContent !== String(v)) U.jS[i].textContent = String(v);
      });
      U.jStamps.forEach((el, i) => {
        const u = (t - TL.book.open - 0.6 - i * 0.11) / 0.38;
        const earned = i < 5;
        if (earned && u > 0) {
          const k = E.back(V.clamp(u), 2.6);
          el.style.transform = u >= 1 ? '' : `scale(${(0.6 + 0.4 * k).toFixed(4)})`;
          el.style.opacity = V.clamp(u / 0.3).toFixed(3);
          el.style.boxShadow = u < 1 ? `0 0 0 ${(5 * (1 - V.clamp(u))).toFixed(1)}px rgba(237,183,74,.7)` : '';
        } else {
          el.style.transform = '';
          el.style.opacity = earned ? 0 : 1;
          el.style.boxShadow = '';
        }
      });
      U.jMy.forEach((el, i) => {
        const u = V.clamp((t - TL.book.open - 1.5 - i * 0.22) / 0.3);
        el.style.opacity = u.toFixed(3);
        el.style.transform = `translateX(${((1 - E.out3(u)) * 24).toFixed(2)}px)`;
      });
      const tk = V.pulse(t, TL.book.open + 1.2, 0.1, 0.6);
      U.jTitle.style.transform = tk > 0 ? `scale(${(1 + 0.16 * tk).toFixed(4)})` : '';
    }
  };
})();
