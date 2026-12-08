// 77select 靜態檢查：所有 JavaScript 語法、頁面引用的檔案都在這個 repo 裡，而且不再從 77waxing 網站載入任何程式或樣式。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const SITE = 'https://5j1u35k6.github.io/77select/';

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name.startsWith('.') || e.name === 'node_modules') return [];
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});
const files = walk(root);
let checked = 0;
for (const f of files.filter((x) => x.endsWith('.js') && !x.includes(`${path.sep}tests${path.sep}`))) {
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(f) });
  checked += 1;
}

function refs(file, text) {
  const out = [];
  if (file.endsWith('.js')) {
    for (const m of text.matchAll(/(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\s*\(\s*["'`]([^"'`]+)["'`]\s*\)|import\s*["']([^"']+)["']/g)) out.push(m[1] || m[2] || m[3]);
    for (const m of text.matchAll(/["'`](\.{1,2}\/[^"'`$\s]+\.(?:js|css|webp|png|svg|jpg))(?:\?[^"'`]*)?["'`]/g)) out.push(m[1]);
  }
  if (file.endsWith('.css')) for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) out.push(m[1]);
  if (file.endsWith('.html')) for (const m of text.matchAll(/(src|href|srcset|imagesrcset)=["']([^"']+)["']/g)) {
    if (/srcset/.test(m[1])) m[2].split(',').forEach((x) => out.push(x.trim().split(/\s+/)[0])); else out.push(m[2]);
  }
  return out;
}
const seen = new Set();
function visit(file) {
  const rel = path.relative(root, file);
  if (seen.has(rel)) return;
  seen.add(rel);
  if (!/\.(js|css|html)$/.test(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.html')) assert.doesNotMatch(text, /<base\s/i, `${rel}: no <base href> pointing at another site`);
  const base = SITE + rel.split(path.sep).join('/');
  for (const r of refs(file, text)) {
    if (!r || /^(#|data:|mailto:|javascript:)/.test(r)) continue;
    const u = new URL(r, base);
    if (u.host === '5j1u35k6.github.io' && u.pathname.startsWith('/77-waxing-site/')) {
      assert.ok(!/\.(js|css|webp|png|svg|jpg)$/.test(u.pathname), `${rel}: loads ${u.href} from the 77waxing site`);
      continue;
    }
    if (!u.href.startsWith(SITE)) continue;
    let target = path.join(root, decodeURIComponent(u.pathname.slice('/77select/'.length)));
    if (u.pathname.endsWith('/')) target = path.join(target, 'index.html');
    assert.ok(fs.existsSync(target), `${rel}: missing ${path.relative(root, target)}`);
    visit(target);
  }
}
for (const page of ['index.html', 'admin.html', 'policies.html']) visit(path.join(root, page));
// 商品圖片以 IMG("name") 組出路徑，另外檢查 catalog 用到的圖都存在。
const catalog = fs.readFileSync(path.join(root, 'store/catalog.js'), 'utf8');
for (const m of catalog.matchAll(/IMG\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(root, 'store/img', m[1] + '.webp')), `store/img/${m[1]}.webp`);
// 只允許這幾種指向 77waxing 的字串：LINE 登入回呼頁（在 LINE Developers 註冊的網址）、它用的 cookie 路徑、搬家前的舊網址轉換、隱私頁的官網連結。
const allowed = [/LINE_CALLBACK_URL = "https:\/\/5j1u35k6\.github\.io\/77-waxing-site\/line-auth\/"/, /Path=\/77-waxing-site\//, /OLD_SITE = "https:\/\/5j1u35k6\.github\.io\/77-waxing-site\/shop\/"/, /\^\\\/77-waxing-site/, /官方網站：<a href="https:\/\/5j1u35k6\.github\.io\/77-waxing-site\/">/];
for (const f of files.filter((x) => /\.(js|css|html)$/.test(x) && !x.includes(`${path.sep}tests${path.sep}`))) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (line.includes('77-waxing-site') && !allowed.some((re) => re.test(line))) assert.fail(`${path.relative(root, f)}:${i + 1} still points at the 77waxing site: ${line.trim().slice(0, 120)}`);
  });
}
// 台灣用語：介面文字不得出現這些詞（不檢查客人輸入的內容）。
const rejected = ['掃碼', '已保存', '重試', '信息', '視頻', '二維碼', '點擊', '查看', '加載', '用戶', '默認', '屏幕', '鏈接', '數據庫', '短信', '發貨', '已確認保存', '已修正', '可以直接部署', '訂金'];
const wording = [];
for (const f of files.filter((x) => /\.(js|html)$/.test(x) && !x.includes(`${path.sep}tests${path.sep}`))) {
  const text = fs.readFileSync(f, 'utf8');
  for (const w of rejected) if (text.includes(w)) wording.push(`${path.relative(root, f)}: ${w}`);
}
assert.deepEqual(wording, [], 'Use Taiwan UI wording');
console.log(`PASS: ${checked} scripts, ${seen.size} referenced files, no assets loaded from 77waxing`);
