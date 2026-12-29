// 앱을 제공하면서 매일 오전 11시(한국 시간)에 뉴스를 수집하는 서버
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, NEWS_FILE } from './collect.mjs';
import { isDue } from './lib.mjs';

const PORT = Number(process.env.PORT) || 5173;
const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path === '/news.json' ? NEWS_FILE : resolve(DIST, `.${path === '/' ? '/index.html' : path}`);
    if (file !== NEWS_FILE && !file.startsWith(DIST + sep)) throw new Error('forbidden');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, () => console.log(`뉴스 서버 실행 중: http://localhost:${PORT} (매일 11:00 수집)`));

let busy = false;
let retryAfter = 0;

// 1분마다 확인하므로 PC가 11시에 절전 상태였어도 깨어나면 바로 수집함
async function tick() {
  if (busy || Date.now() < retryAfter) return;
  busy = true;
  try {
    const saved = await readFile(NEWS_FILE, 'utf8').then(JSON.parse).catch(() => null);
    if (isDue(saved?.generatedAt, Date.now())) await collect();
  } catch (e) {
    console.error(`수집 실패, 10분 뒤 재시도: ${e.message}`);
    retryAfter = Date.now() + 600_000;
  } finally {
    busy = false;
  }
}
tick();
setInterval(tick, 60_000);
