import { createServer } from 'node:http';
import { appendFileSync, readFileSync, mkdirSync } from 'node:fs';
import { buildCards } from './today.js';

const PORT = process.env.PORT ?? 3000;
const TOKEN = process.env.REP_TOKEN; // optional: require ?k=TOKEN
const MARKS = 'out/marks.jsonl';
mkdirSync('out', { recursive: true });
const cards = buildCards();

const send = (res, code, type, body) => { res.writeHead(code, { 'content-type': type }); res.end(body); };
const body = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(b)); });

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (TOKEN && url.searchParams.get('k') !== TOKEN) return send(res, 403, 'text/plain', 'forbidden');
  if (url.pathname === '/') return send(res, 200, 'text/html; charset=utf-8', readFileSync('public/index.html'));
  if (url.pathname === '/api/today') return send(res, 200, 'application/json', JSON.stringify(cards));
  if (url.pathname === '/api/mark' && req.method === 'POST') {
    const m = JSON.parse(await body(req));
    if (!m.taskId || !['agree', 'disagree'].includes(m.verdict) || !String(m.reason ?? '').trim()) return send(res, 400, 'text/plain', 'need taskId, verdict, reason');
    appendFileSync(MARKS, JSON.stringify({ at: new Date().toISOString(), taskId: m.taskId, merchantId: m.merchantId, verdict: m.verdict, reason: String(m.reason).slice(0, 500) }) + '\n');
    return send(res, 200, 'application/json', '{"ok":true}');
  }
  send(res, 404, 'text/plain', 'not found');
}).listen(PORT, () => console.log(`rep tool on http://localhost:${PORT}/${TOKEN ? '?k=' + TOKEN : ''}`));
