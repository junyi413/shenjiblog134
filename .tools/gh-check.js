'use strict';
const fs = require('fs');
const https = require('https');
const cred = fs.readFileSync(process.env.USERPROFILE + '/.git-credentials', 'utf8')
  .split(/\r?\n/).filter(Boolean).filter(c => c.includes('github.com'));

function api(token, path) {
  return new Promise((res, rej) => {
    const auth = 'Basic ' + Buffer.from('x-access-token:' + token).toString('base64');
    const r = https.request('https://api.github.com' + path, {
      headers: { Authorization: auth, 'User-Agent': 'shenji-blog', Accept: 'application/vnd.github+json' }
    }, x => { let d = ''; x.on('data', c => d += c); x.on('end', () => res({ status: x.statusCode, body: d })); });
    r.on('error', rej); r.end();
  });
}
(async () => {
  for (const c of cred) {
    const rest = c.split('@')[0].replace('https://', '');
    const [user, token] = rest.split(':');
    try {
      const r = await api(token, '/user');
      const j = JSON.parse(r.body);
      console.log(`${user} -> ${r.status} login=${j.login || j.message}`);
    } catch (e) { console.log(`${user} -> ERR ${e.message}`); }
  }
})();
