import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { classifyWithLLM } from './server/llm.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = join(root, 'public');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const MAX_BODY_BYTES = 512 * 1024;

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.ico', 'image/x-icon']
]);

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' blob: data:",
      "font-src 'self'",
      "connect-src 'self'",
      "worker-src 'self'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join('; ')
  };
}

const server = createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (requestUrl.pathname.startsWith('/api/')) {
      await handleApi(req, res, requestUrl);
      return;
    }

    const pathname = decodeURIComponent(requestUrl.pathname);
    const requestedPath = pathname === '/' ? '/index.html' : pathname;
    const safePath = normalize(requestedPath).replace(/^([/\\])+/, '');
    const filePath = resolve(publicDir, safePath);

    if (filePath !== publicDir && !filePath.startsWith(publicDir + sep)) {
      sendJSON(res, 403, { error: 'Forbidden' });
      return;
    }

    const body = await readFile(filePath);
    const contentType = mimeTypes.get(extname(filePath)) || 'application/octet-stream';
    res.writeHead(200, { ...securityHeaders(), 'Content-Type': contentType });
    res.end(body);
  } catch (error) {
    const status = error.code === 'ENOENT' ? 404 : 500;
    res.writeHead(status, { ...securityHeaders(), 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(status === 404 ? 'Not found' : 'Internal server error');
  }
});

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJSON(res, 200, { ok: true, llm: Boolean(process.env.LLM_BASE_URL) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/llm/classify') {
    const payload = await readJSON(req);
    if (!Array.isArray(payload.questions) || !payload.questions.length) {
      sendJSON(res, 400, { error: '缺少待分类题目。' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    req.on('close', () => controller.abort());
    try {
      const classifications = await classifyWithLLM({
        questions: payload.questions,
        provider: payload.provider || {},
        signal: controller.signal
      });
      sendJSON(res, 200, { classifications });
    } catch (error) {
      sendJSON(res, 502, { error: error.message || String(error) });
    } finally {
      clearTimeout(timer);
    }
    return;
  }

  sendJSON(res, 404, { error: 'Not found' });
}

async function readJSON(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('请求内容过大。');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf-8'));
}

function sendJSON(res, status, data) {
  res.writeHead(status, { ...securityHeaders(), 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

server.on('error', (error) => {
  console.error(`复习规划工具启动失败: ${error.message}`);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`复习规划工具已启动: http://localhost:${port}`);
});
