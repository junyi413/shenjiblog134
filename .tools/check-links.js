'use strict';
// 静态核验：站内链接与本地资源是否齐全
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const htmls = walk(dist).filter(f => f.endsWith('.html'));
const missing = [];
let links = 0;
for (const h of htmls) {
  const html = fs.readFileSync(h, 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
  for (const r of refs) {
    if (/^(https?:|mailto:|tencent:|tel:|#|\/#|data:)/.test(r)) continue;
    links++;
    const clean = r.split('#')[0].split('?')[0];
    if (!clean) continue;
    let target;
    if (clean.startsWith('/')) target = path.join(dist, clean.slice(1));
    else target = path.join(path.dirname(h), clean);
    if (!fs.existsSync(target)) missing.push(path.relative(dist, h) + ' -> ' + r);
  }
}
console.log('HTML 页面:', htmls.length, ' 站内引用:', links);
if (missing.length) { console.log('缺失资源:'); missing.forEach(m => console.log('  ' + m)); process.exit(1); }
console.log('全部站内链接与资源齐全。');
