import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { setTimeout as delay } from 'node:timers/promises';

function proxyAgent(proxy) {
  const agent = new https.Agent({ keepAlive: false, maxSockets: 1 });
  agent.createConnection = ({ host, port }, done) => {
    const tunnel = http.request({
      hostname: proxy.hostname, port: proxy.port, method: 'CONNECT',
      path: host + ':' + port, agent: false, headers: { Host: host + ':' + port }
    });
    tunnel.setTimeout(10_000, () => tunnel.destroy(new Error('Proxy timed out')));
    tunnel.once('error', done);
    tunnel.once('connect', (response, socket, head) => {
      if (response.statusCode !== 200) {
        socket.destroy();
        return done(new Error('Proxy CONNECT failed'));
      }
      if (head.length) socket.unshift(head);
      const secure = tls.connect({ socket, servername: host });
      secure.setTimeout(15_000, () => secure.destroy(new Error('TLS timed out')));
      const onError = (error) => done(error);
      secure.once('error', onError);
      secure.once('secureConnect', () => {
        secure.removeListener('error', onError);
        done(null, secure);
      });
    });
    tunnel.end();
  };
  return agent;
}

function readJson(url, agent) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { agent, signal: AbortSignal.timeout(26_000), headers: { Accept: 'application/json', 'User-Agent': 'Solana-Pulse-Atlas/1.0' } }, (res) => {
      const chunks = [];
      let bytes = 0;
      res.on('error', reject);
      res.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes > 5_000_000) req.destroy(new Error('Upstream response exceeded size limit'));
        else chunks.push(chunk);
      });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          const error = new Error(url.hostname + url.pathname + ' returned HTTP ' + res.statusCode);
          error.status = res.statusCode;
          error.retryAfter = Number(res.headers['retry-after']) || 60;
          return reject(error);
        }
        try {
          resolve({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')), source: {
            url: url.href, capturedAt: new Date().toISOString(), httpDate: res.headers.date ?? null
          } });
        } catch { reject(new Error('Invalid provider JSON')); }
      });
    });
    req.setTimeout(18_000, () => req.destroy(new Error('Provider timed out')));
    req.on('error', reject);
  });
}

export function makeReader(proxySetting = process.env.ATLAS_PROXY || 'direct', retries = 2) {
  let agent;
  if (proxySetting !== 'direct') {
    const proxy = new URL(proxySetting);
    if (proxy.protocol !== 'http:' || proxy.username || proxy.password) throw new Error('Use an HTTP CONNECT proxy or direct');
    agent = proxyAgent(proxy);
  }
  const last = new Map();
  return async (address) => {
    const url = new URL(address);
    if (!['api.coingecko.com', 'api.geckoterminal.com'].includes(url.hostname) || url.protocol !== 'https:') {
      throw new Error('Unexpected research source');
    }
    const spacing = url.hostname === 'api.geckoterminal.com' ? 6200 : 3100;
    const pause = (last.get(url.hostname) ?? 0) + spacing - Date.now();
    if (pause > 0) await delay(pause);
    last.set(url.hostname, Date.now());
    for (let attempt = 0; ; attempt++) {
      try { return await readJson(url, agent); }
      catch (error) {
        if (attempt >= retries || ![429, 502, 503, 504].includes(error.status) || error.retryAfter > 120) throw error;
        await delay(Math.max(3, error.retryAfter) * 1000);
        last.set(url.hostname, Date.now());
      }
    }
  };
}
