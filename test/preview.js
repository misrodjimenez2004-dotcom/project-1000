import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const root = resolve('dist');
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png'
};
let release = 1;

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/__test_release' && request.method === 'POST') {
    release = 2;
    response.writeHead(204).end();
    return;
  }

  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(root + '/')) {
    response.writeHead(404).end();
    return;
  }
  try {
    let body = await readFile(file);
    if (release === 2 && path === '/sw.js') {
      body = body.toString().replace(/project1000-shell-' \+ "[a-f0-9]+"/, "project1000-shell-' + \"test-release-2\"");
    }
    if (release === 2 && file === resolve(root, 'index.html')) {
      body = body.toString().replace('<html ', '<html data-test-release="2" ');
    }
    response.writeHead(200, {
      'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache'
    }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3001, '127.0.0.1');
