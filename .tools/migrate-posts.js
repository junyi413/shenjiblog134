// 一次性迁移：content/posts.json + content/posts/<slug>.html  ->  content/posts/<slug>.md
// 用法：node .tools/migrate-posts.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const postsDir = path.join(root, 'content', 'posts');
const postsJson = path.join(root, 'content', 'posts.json');

function read(p) { return fs.readFileSync(p, 'utf8'); }
function write(p, t) { fs.writeFileSync(p, t, { encoding: 'utf8' }); }
function q(s) { return JSON.stringify(String(s == null ? '' : s)); }

const posts = JSON.parse(read(postsJson));
let n = 0;
for (const p of posts) {
  const bodyFile = path.join(postsDir, p.slug + '.html');
  const body = read(bodyFile).replace(/\r\n/g, '\n').replace(/\s+$/, '') + '\n';
  const fm = [
    'title: ' + q(p.title),
    'category: ' + q(p.category),
    'date: ' + q(p.date),
    'read: ' + q(p.read),
    'tags: ' + JSON.stringify(p.tags || []),
    'excerpt: ' + q(p.excerpt),
  ].join('\n');
  const md = '---\n' + fm + '\n---\n\n' + body;
  write(path.join(postsDir, p.slug + '.md'), md);
  n++;
  console.log('迁移: ' + p.slug + '.md');
}
console.log('完成，共 ' + n + ' 篇。');
