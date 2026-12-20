// سيرفر محلي بسيط: يشغّل الموقع + الدوال (api) على جهازك بدون Vercel
// يحتاج Node.js 18 أو أحدث. التشغيل: node local-server.js  ثم افتح http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path');
let PORT = 3000;
const cache = new Map();
const handlers = {
  status: require('./api/status.js'),
  tiktok: require('./api/tiktok.js'),
  kick: require('./api/kick.js'),
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const m = u.pathname.match(/^\/api\/(\w+)$/);
  if (m && handlers[m[1]]) {
    const key = req.url, ttl = m[1] === 'status' ? 5000 : 30000;
    const hit = cache.get(key);
    const send = (body) => { res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Access-Control-Allow-Origin', '*'); res.end(body); };
    if (hit && Date.now() < hit.exp) return send(hit.body);   // كاش: التحديث المتكرر ما يضغط على TikTok
    req.query = Object.fromEntries(u.searchParams);
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => {
      const body = JSON.stringify(o);
      const good = !(o && (o.error || o.live === null));
      cache.set(key, { body, exp: Date.now() + (good ? ttl : 5000) });
      send(body);
    };
    try { await handlers[m[1]](req, res); } catch (e) { res.statusCode = 500; res.end('{"error":"server"}'); }
    return;
  }
  const f = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
  const p = path.join(__dirname, path.normalize(f).replace(/^(\.\.[\/\\])+/, ''));
  fs.readFile(p, (e, d) => {
    if (e) { res.statusCode = 404; return res.end('404'); }
    res.setHeader('Content-Type', p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream');
    res.end(d);
  });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && PORT < 3020) { PORT++; server.listen(PORT); }
  else { console.error('تعذّر تشغيل السيرفر:', e.message); process.exit(1); }
});
server.on('listening', () => {
  const url = 'http://localhost:' + PORT;
  console.log('افتح الموقع: ' + url);
  const cmd = process.platform === 'win32' ? 'start "" ' + url : process.platform === 'darwin' ? 'open ' + url : 'xdg-open ' + url;
  require('child_process').exec(cmd);
});
server.listen(PORT);
