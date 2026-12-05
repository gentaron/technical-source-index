#!/usr/bin/env node
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';

const root = new URL('../oracle/public/', import.meta.url);
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/field-notes.html', ['field-notes.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/cases.js', ['cases.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
]);
const port = Number(process.env.PORT || 8080);

createServer((req, res) => {
  const pathname = req.url?.split('?')[0];
  const file = files.get(pathname);
  if (!file) {
    res.writeHead(404).end('404 Not Found');
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' }).end();
    return;
  }
  const [filename, contentType] = file;
  res.writeHead(200, { 'content-type': `${contentType}; charset=utf-8`, 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(new URL(filename, root)).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`ORACLE: http://127.0.0.1:${port}`));
