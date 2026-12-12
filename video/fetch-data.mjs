// 从正在运行的服务里取发布视频要用的真实数据，写成 video/launch/data.json。
// 用法：node video/fetch-data.mjs [http://127.0.0.1:3100]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const here = path.dirname(fileURLToPath(import.meta.url));
const get = async (p) => {
  const r = await fetch(BASE + p);
  const j = await r.json();
  if (!j.ok) throw new Error(`${p} → ${JSON.stringify(j.error)}`);
  return j.data;
};

const boot = await get("/api/game/bootstrap");
const meta = JSON.parse(fs.readFileSync(path.join(here, "../public/game/data/map-meta.json"), "utf8"));
const KEY = [
  "south-gate", "mao-statue", "museum", "youth-park", "einstein", "field", "library", "east9",
  "gym", "west12", "south1", "yujia-hill", "yujia-lake", "zuiwan", "pool", "yifu",
];
const details = {};
for (const id of KEY) {
  try {
    details[id] = await get(`/api/game/places/${id}`);
  } catch (e) {
    console.warn("skip", id, e.message);
  }
}
const route = await get("/api/game/route?from=field&to=south-gate");

const places = boot.places.map((p) => ({
  id: p.id, name: p.name, tier: p.tier, category: p.category, sprite: p.sprite ?? null,
  x: p.x, y: p.y, lng: p.lng, lat: p.lat, blurb: p.blurb ?? "",
  visited: !!p.visited, ownerName: p.owner?.name ?? null, ownerLikes: p.owner?.likes ?? 0,
  achievement: p.achievement?.title ?? null, stampArt: p.stampArt ?? null,
}));
const stories = {};
for (const [pid, v] of Object.entries(boot.storiesByPlace)) {
  if (!v?.topStory) continue;
  stories[pid] = { count: v.count, ownerName: v.ownerName, ownerLikes: v.ownerLikes, top: v.topStory };
}
const out = {
  fetchedAt: new Date().toISOString(),
  meta,
  me: boot.me,
  squads: boot.squads,
  people: boot.people,
  places,
  stories,
  details,
  route,
};
fs.writeFileSync(path.join(here, "launch/data.json"), JSON.stringify(out));
const d = details["south-gate"];
console.log("places", places.length, "stories", Object.keys(stories).length, "route", route.meters, route.minutes, route.coords.length);
console.log("south-gate", JSON.stringify(d).slice(0, 900));
console.log("me", JSON.stringify(boot.me).slice(0, 400));
