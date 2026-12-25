// Chạy: node server.js  rồi mở http://localhost:3000  (cần Node 18 trở lên)
const http = require('http'), fs = require('fs'), path = require('path');
const PAGES = { '/': 'index.html', '/index.html': 'index.html', '/lis': 'lis.html', '/lis.html': 'lis.html',
  '/pacs': 'pacs.html', '/pacs.html': 'pacs.html', '/style.css': 'style.css', '/core.js': 'core.js' };
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

http.createServer(async (req, res) => {
  const end = (code, text, type = 'text/plain') => {
    res.writeHead(code, { 'content-type': type + '; charset=utf-8' });
    res.end(text);
  };
  // Chỉ nhận yêu cầu từ chính máy này
  if (!/^(localhost|127\.0\.0\.1):3000$/.test(req.headers.host)) return end(403, 'Bị chặn');
  if (PAGES[req.url]) return end(200, fs.readFileSync(path.join(__dirname, PAGES[req.url])), TYPES[path.extname(PAGES[req.url])]);
  if (req.url !== '/proxy') return end(404, 'Không có trang này');
  try {
    const url = new URL(req.headers['x-target']);   // trang web khác không tự gửi được header này
    if (!url.pathname.startsWith('/api/his/v1/')) return end(403, 'Chỉ cho phép API /api/his/v1/');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const r = await fetch(url, {
      method: req.method,
      headers: { authorization: req.headers.authorization, 'content-type': 'application/json' },
      body: req.method === 'GET' ? undefined : Buffer.concat(chunks),
      redirect: 'manual',
    });
    end(r.status, await r.text());
  } catch (e) {
    end(502, 'Không gọi được HIS: ' + (e.cause?.message || e.message));
  }
}).listen(3000, '127.0.0.1', () => console.log('Mở http://localhost:3000'));
