// 发布视频时间轴：120 BPM，一小节 2 秒，共 28 小节 = 56 秒。
// 所有时刻都是秒；画面必须是 t 的纯函数（见 main.js 的 window.render）。
window.TL = {
  FPS: 60,
  BPM: 120,
  BEAT: 0.5,
  BAR: 2,
  DUR: 56,

  // P2 地图逐级放大：四批楼依次长出（学院教学楼 → 宿舍 → 食堂运动 → 其余）
  grow: { layers: [8, 10, 12, 14] },

  // P3 地标巡礼：每拍甩到一个地标，下一拍盖章
  shots: [
    { id: "south-gate", arrive: 16.0, stamp: null },
    { id: "mao-statue", arrive: 17.0, stamp: 17.5 },
    { id: "museum", arrive: 18.0, stamp: 18.5 },
    { id: "youth-park", arrive: 19.0, stamp: 19.5 },
    { id: "einstein", arrive: 20.0, stamp: 20.5 },
  ],
  wide: 22.0,

  // P4 走到盖章：中心操场 → 南大门，真实路线 739 米
  walk: { whip: 24.0, draw0: 24.5, go: 25.2, arrive: 29.6, stamp: 30.0 },

  // P5 写故事：地点卡 → 发布弹窗打字 → 发布 → 被点赞 → 占领
  story: { sheet: 32.0, compose: 33.0, type0: 33.25, titleEnd: 33.9, body0: 34.0, type1: 35.8, publish: 36.0, likes: [36.5, 37.0, 37.5], own: 38.0 },

  // P6 被看见：拉远，故事留在地图上，别人路过点赞
  seen: { pull: 40.0, bubbles: 41.0, likes: [42.5, 43.5], trails: 44.0 },

  // P7 手账与收尾
  book: { open: 48.0, close: 51.7 },
  logo: 52.0,
};
