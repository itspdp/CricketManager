import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

const CACHE_FILE = resolve(__dirname, '.cricpulse-live-cache.json');

function cricPulseLiveSyncPlugin() {
  let latestPayload = null;
  const sseClients = new Set();

  try {
    if (fs.existsSync(CACHE_FILE)) {
      latestPayload = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
    }
  } catch (_) {}

  const broadcast = (payload) => {
    const frame = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(frame);
      } catch (_) {
        sseClients.delete(res);
      }
    }
  };

  const attachRoutes = (middlewares) => {
    middlewares.use('/__live_sync', (req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      if (req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(latestPayload || { empty: true }));
        return;
      }

      if (req.method === 'POST') {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
            if (parsed && parsed.db) {
              latestPayload = {
                clientId: parsed.clientId || 'unknown',
                updatedAt: Date.now(),
                db: parsed.db,
              };
              try {
                fs.writeFileSync(CACHE_FILE, JSON.stringify(latestPayload));
              } catch (_) {}
              broadcast(latestPayload);
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, clients: sseClients.size }));
          } catch (err) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });
        return;
      }

      res.statusCode = 405;
      res.end();
    });

    middlewares.use('/__live_stream', (req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(': connected\n\n');
      if (latestPayload) {
        res.write(`data: ${JSON.stringify(latestPayload)}\n\n`);
      }
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try { res.write(': ping\n\n'); } catch (_) { clearInterval(keepAlive); }
      }, 15000);
      req.on('close', () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      });
    });
  };

  return {
    name: 'cricpulse-live-sync',
    configureServer(server) { attachRoutes(server.middlewares); },
    configurePreviewServer(server) { attachRoutes(server.middlewares); },
  };
}

export default defineConfig({
  base: './',
  plugins: [cricPulseLiveSyncPlugin()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        obs: resolve(__dirname, 'obs.html'),
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
