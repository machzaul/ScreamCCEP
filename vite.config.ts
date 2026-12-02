import { networkInterfaces } from 'node:os';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

interface LanReq {
  method?: string;
  on: (event: string, listener: (arg: { toString: (encoding: string) => string }) => void) => void;
  destroy: () => void;
}

interface LanRes {
  statusCode: number;
  writableEnded: boolean;
  writeHead: (statusCode: number, headers: Record<string, string>) => void;
  setHeader: (name: string, value: string) => void;
  write: (chunk: string) => void;
  end: (data?: string) => void;
}

function attachLanSyncMiddleware(middlewares: Connect.Server) {
  const clients = new Set<LanRes>();
  let lastStateSyncPayload: string | null = null;

  middlewares.use('/api/sync/info', (rawReq, rawRes, next) => {
    const req = rawReq as unknown as LanReq;
    const res = rawRes as unknown as LanRes;
    if (req.method !== 'GET') {
      next();
      return;
    }
    const nets = networkInterfaces();
    const ips: string[] = [];
    for (const entries of Object.values(nets)) {
      if (!entries) continue;
      for (const net of entries) {
        const fam = String(net.family);
        if ((fam === 'IPv4' || fam === '4') && !net.internal) {
          ips.push(net.address);
        }
      }
    }
    // Prefer standard private LAN ranges (192.168.x.x, 10.x.x.x) first
    ips.sort((a, b) => {
      const score = (ip: string) =>
        ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('169.254.') ? 3 : 2;
      return score(a) - score(b);
    });
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ ips }));
  });

  middlewares.use('/api/sync/events', (rawReq, rawRes, next) => {
    const req = rawReq as unknown as LanReq;
    const res = rawRes as unknown as LanRes;
    if (req.method !== 'GET') {
      next();
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write('retry: 1000\n\n');
    if (lastStateSyncPayload) {
      res.write(`data: ${lastStateSyncPayload}\n\n`);
    }
    clients.add(res);

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(res);
    });
  });

  middlewares.use('/api/sync/send', (rawReq, rawRes, next) => {
    const req = rawReq as unknown as LanReq;
    const res = rawRes as unknown as LanRes;
    if (req.method !== 'POST') {
      next();
      return;
    }
    let body = '';
    req.on('data', (chunk: { toString: (encoding: string) => string }) => {
      body += chunk.toString('utf8');
      if (body.length > 262144) {
        res.statusCode = 413;
        res.end('Payload too large');
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body) as { data?: { type?: string } };
        if (parsed?.data?.type === 'STATE_SYNC') {
          lastStateSyncPayload = body;
        }
        for (const client of clients) {
          if (!client.writableEnded) {
            client.write(`data: ${body}\n\n`);
          }
        }
        res.statusCode = 204;
        res.end();
      } catch {
        res.statusCode = 400;
        res.end('Invalid JSON');
      }
    });
  });
}

function lanSyncPlugin(): Plugin {
  return {
    name: 'ccep-lan-sync',
    configureServer(server) {
      attachLanSyncMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachLanSyncMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  plugins: [
    lanSyncPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        name: 'SCREAM METER — Live Audio Intensity',
        short_name: 'Scream Meter',
        description: 'Offline-ready real-time audio intensity activation game',
        theme_color: '#00e5ff',
        background_color: '#050811',
        display: 'fullscreen',
        orientation: 'landscape',
        start_url: '/',
        icons: [
          {
            src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='32' fill='%23050811'/%3E%3Cpath d='M36 108l28-52 28 76 28-64 28 40' stroke='%2300e5ff' stroke-width='14' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E",
            sizes: '192x192',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
