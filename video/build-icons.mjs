// 从产品的 icons.tsx 生成 video/launch/icons.js（视频里要用同一套线条图标）。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "../src/game/client/icons.tsx"), "utf8");
const body = src.match(/const PATHS: Record<string, string> = \{([\s\S]*?)\n\};/)[1];
const out = {};
for (const m of body.matchAll(/^\s*'?([a-z-]+)'?:\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"),\s*$/gm)) {
  out[m[1]] = m[2].slice(1, -1);
}
const js = `// 由 src/game/client/icons.tsx 的 PATHS 生成（node video/build-icons.mjs），与产品同一套图标。
window.ICON_PATHS = ${JSON.stringify(out, null, 1)};
window.icon = function (name, size, cls) {
  var d = window.ICON_PATHS[name] || window.ICON_PATHS.pin;
  return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' + d + '</svg>';
};
`;
fs.writeFileSync(path.join(here, "launch/icons.js"), js);
console.log("icons:", Object.keys(out).length);
