// build_offline.py와 같은 일을 Node로 한다 (파이썬이 없는 PC용).
// 실행: node build_offline.js  → moonlight-arcade.html 생성
const fs = require('fs');
const path = require('path');

const root = __dirname;
let source = readText('index.html');
function readText(file) {
  return fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n?/g, '\n');
}

source = source.replace(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\n?/g, '');
let scripts = 0;
source = source.replace(/<script src="(js\/[^"?]+\.js)(?:\?[^"]*)?"><\/script>/g, (_, file) => {
  scripts++;
  return '<script>\n' + readText(file) + '</script>';
});
const mime = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let count = 0;
const result = source.replace(/"(assets\/(?:home|sprites|audio|blocks)\/[^"]+\.(?:png|jpg|webp|mp3|wav))"/g, (_, file) => {
  count++;
  const data = fs.readFileSync(path.join(root, file)).toString('base64');
  return `"data:${mime[path.extname(file)] || 'image/png'};base64,${data}"`;
});
if (scripts < 3 || count < 8) throw new Error(`Missing game scripts or assets (${scripts} scripts, ${count} assets)`);

fs.writeFileSync(path.join(root, 'moonlight-arcade.html'), result, 'utf8');
console.log(`ok: ${scripts} scripts, ${count} assets`);
