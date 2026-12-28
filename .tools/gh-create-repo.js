'use strict';
const fs = require('fs');
const https = require('https');
const cred = fs.readFileSync(process.env.USERPROFILE + '/.git-credentials', 'utf8')
  .split(/\r?\n/).filter(Boolean).filter(c => c.includes('github.com'));

// 选取 ghp_ 个人访问令牌（对应 junyi413 账号）
let token = null;
for (const c of cred) {
  const rest = c.split('@')[0].replace('https://', '');
  const t = rest.split(':')[1];
  if (t && t.startsWith('ghp_')) { token = t; break; }
}
if (!token) { console.error('未找到 ghp_ 令牌'); process.exit(1); }

const body = JSON.stringify({
  name: 'shenjiblog134',
  description: '神机 · SHENJI 博客（纯静态，Node 生成 + Decap CMS 后台）',
  private: false,
  auto_init: false,
  has_issues: false,
  has_wiki: false
});

const req = https.request('https://api.github.com/user/repos', {
  method: 'POST',
  headers: {
    Authorization: 'token ' + token,
    'User-Agent': 'shenji-blog',
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  }
}, res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', () => {
    let j = {}; try { j = JSON.parse(d); } catch (e) { j = { message: d.slice(0, 200) }; }
    console.log('status=' + res.statusCode);
    console.log(j.html_url || j.message || JSON.stringify(j));
  });
});
req.on('error', e => console.error('ERR ' + e.message));
req.write(body); req.end();
