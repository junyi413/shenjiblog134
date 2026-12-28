'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');
const dist = path.join(__dirname, '..', 'dist');

function get(url) {
  return new Promise((res, rej) => {
    https.get(url, { headers: { 'User-Agent': 'node' } }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res(d));
    }).on('error', rej);
  });
}
const count = (s, p) => (s.match(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

(async () => {
  const live = await get('https://blog134.cc.cd/');
  const local = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const checks = [
    ['post-card', 'post-card'],
    ['cat-card', 'cat-card'],
    ['contact-card', 'contact-card'],
    ['site-card', 'site-card'],
  ];
  for (const [name, pat] of checks) {
    console.log(`${name}: 线上=${count(live, pat)} 本地=${count(local, pat)}`);
  }
})();
