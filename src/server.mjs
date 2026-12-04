import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readSnapshot, saveCapture } from './data/store.mjs';
import { embedHtml, makeEdition, report } from './analytics/studio.mjs';
import { chartInfo } from './analytics/charts.mjs';
import { navigation, page } from './pages.mjs';

const ttl = 15 * 60_000;
const staticRoutes = { '/paper.css': ['paper.css', 'text/css'], '/reader.js': ['reader.js', 'text/javascript'],
  '/mark.svg': ['mark.svg', 'image/svg+xml'], '/favicon.ico': ['mark.svg', 'image/svg+xml'] };
const exports = { markdown: ['text/markdown', 'md'], substack: ['text/html', 'html'], thread: ['text/plain', 'txt'] };

export function createJournal(snapshot, { refresh = saveCapture, now = Date.now, automatic = true } = {}) {
  let edition = makeEdition(snapshot);
  let live = false, message = '', pending = null, lastAttempt = 0;
  const status = () => ({ mode: live && now() - Date.parse(snapshot.capturedAt) < ttl ? 'LIVE' : 'VERIFIED SNAPSHOT', capturedAt: snapshot.capturedAt, message });
  function update() {
    if (pending) return pending;
    lastAttempt = now();
    pending = Promise.resolve().then(() => refresh()).then(next => {
      const research = makeEdition(next);
      snapshot = next;
      edition = research;
      live = true;
      message = '';
    }).catch(error => {
      live = false;
      message = 'Live refresh unavailable. Showing the verified snapshot. ' + error.message;
    }).finally(() => { pending = null; });
    return pending;
  }
  return http.createServer(async (req, res) => {
    const send = (type, value, code = 200) => {
      res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      res.end(req.method === 'HEAD' ? undefined : value);
    };
    const json = data => send('application/json', JSON.stringify(data));
    try {
      const origin = 'http://' + (req.headers.host || 'localhost');
      const { pathname: path, searchParams } = new URL(req.url, origin);
      if (path === '/api/refresh') {
        if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send('text/plain', 'Use POST', 405); }
        if (req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) return send('text/plain', 'Origin mismatch', 403);
        await update();
        return json(status());
      }
      if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); return send('text/plain', 'Method unavailable', 405); }
      if (Object.hasOwn(staticRoutes, path)) {
        const [file, type] = staticRoutes[path];
        return send(type, await readFile(new URL('../public/' + file, import.meta.url)));
      }
      if (Object.hasOwn(navigation, path)) {
        res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
        return send('text/html', page(path, edition, status(), searchParams, origin));
      }
      if (path.startsWith('/embed/') && Object.hasOwn(chartInfo, path.slice(7))) {
        if (automatic && now() - Date.parse(snapshot.capturedAt) >= ttl && now() - lastAttempt >= ttl) void update();
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors *");
        return send('text/html', embedHtml(path.slice(7), edition, status().mode));
      }
      if (path === '/api/status') return json(status());
      if (path === '/api/research') return json({ ...status(), research: edition });
      if (path === '/data/verified_research_snapshot.json') return json(snapshot);
      if (['/api/survival', '/api/rotation', '/api/treasury'].includes(path)) return json(edition[path.slice(5)]);
      if (path.startsWith('/api/export/') && Object.hasOwn(exports, path.slice(12))) {
        const format = path.slice(12);
        const [type, extension] = exports[format];
        res.setHeader('Content-Disposition', 'attachment; filename="pulse-atlas-weekly.' + extension + '"');
        return send(type, report(edition, format));
      }
      return send('text/plain', 'Page not found', 404);
    } catch {
      return send('text/plain', 'The journal could not render this request.', 500);
    }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const snapshot = await readSnapshot();
  if (!snapshot) throw new Error('Run node scripts/capture.mjs to publish the first verified snapshot.');
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 4173);
  createJournal(snapshot).listen(port, host, () => console.log('Solana Pulse Atlas · http://' + host + ':' + port));
}
