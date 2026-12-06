// PDF для бесплатных материалов: node _src/make-pdf.mjs
// Поднимает локальный сервер над public/ (+ /assets из src/assets), печатает каждую страницу из data/materials.json
// через headless Edge или Chrome и кладёт файл рядом со страницей: public/materials/<id>/evrika-<id>.pdf.
// Запросы к Яндекс Метрике блокируются, чтобы сборка не попадала в статистику.
// После правки материала: node _src/make-pdf.mjs, затем node _src/build.mjs.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const ASSETS = path.join(ROOT, 'src', 'assets');
const materials = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'materials.json'), 'utf8'));
const only = process.argv[2]; // можно указать id одного материала

const browsers = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].filter(Boolean);
const browser = browsers.find(b => fs.existsSync(b));
if (!browser) { console.error('Не найден Edge или Chrome. Укажите путь: BROWSER=... node make-pdf.mjs'); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = p.startsWith('/assets/') ? path.join(ASSETS, p.slice(8)) : path.join(PUB, p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(PUB) && !file.startsWith(ASSETS) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const tmp = fs.mkdtempSync(path.join(ROOT, '.pdf-profile-'));
try {
  for (const m of materials.items) {
    if (only && m.id !== only) continue;
    const out = path.join(PUB, m.pdf);
    // браузер запускаем асинхронно, иначе локальный сервер не сможет отвечать
    await new Promise((resolve, reject) => {
      execFile(browser, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer',
        `--user-data-dir=${tmp}`,
        '--host-resolver-rules=MAP mc.yandex.ru 127.0.0.1, MAP mc.yandex.com 127.0.0.1',
        '--virtual-time-budget=10000', '--run-all-compositor-stages-before-draw',
        `--print-to-pdf=${out}`,
        `http://127.0.0.1:${port}${m.url}`,
      ], { timeout: 120000 }, err => err && !fs.existsSync(out) ? reject(err) : resolve());
    });
    const kb = Math.round(fs.statSync(out).size / 1024);
    const pages = (fs.readFileSync(out).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`${m.id}: ${pages} стр., ${kb} КБ → ${path.relative(ROOT, out)}`);
  }
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
