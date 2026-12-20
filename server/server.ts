import { createServer } from 'http';
import { hostname as instanceName } from 'node:os';
import { loadEnvConfig } from '@next/env';

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const dev = !isProd;
if (isProd) Object.assign(process.env, { NODE_ENV: 'production' });

// Nạp .env.local / .env giống hệt Next.js trước khi khởi tạo DB, Redis và Socket.io
loadEnvConfig(process.cwd(), dev);

const hostname = '0.0.0.0';
const port = parseInt(process.env.PORT || '5000', 10);

async function bootstrap() {
  // Next can preload route models during prepare(). Open the shared connection first
  // so no replica initializes collections against a half-open MongoDB connection.
  const clustered = process.env.CIRCLO_CLUSTER === 'true';
  const { connectDB } = await import('./src/config/db');
  const { isClusterRedisReady } = await import('./src/config/redis');
  const database = clustered ? await connectDB() : null;

  const { default: next } = await import('next');
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();

  await app.prepare();

  const instance = instanceName();
  let draining = false;

  const httpServer = createServer((req, res) => {
    if (clustered) res.setHeader('X-Circlo-Instance', instance);
    const ready = !draining && (!clustered ||
      (database?.connection.readyState === 1 && isClusterRedisReady()));
    if (req.url?.split('?')[0] === '/api/health' || !ready) {
      res.writeHead(ready ? 200 : 503, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(JSON.stringify({ status: ready ? 'ok' : 'unavailable' }));
      return;
    }
    void handle(req, res);
  });

  // Dynamic import sau khi loadEnvConfig để đảm bảo các module đọc đúng biến môi trường
  const { initSocketServer } = await import('./src/realtime/socketServer');
  const io = await initSocketServer(httpServer);
  if (clustered && (!process.env.JWT_SECRET || !isClusterRedisReady())) {
    throw new Error('Cụm Circlo yêu cầu JWT_SECRET và Redis Pub/Sub');
  }

  httpServer.listen(port, hostname, () => {
    const mode = dev ? 'development' : 'production';
    console.log(`🚀 Circlo Server (Next.js + Socket.io, ${mode}) listening on http://${hostname}:${port}`);
    console.log(`📡 Socket.io Gateway listening at ws://${hostname}:${port}/socket.io`);
  });

  const shutdown = (signal: string) => {
    draining = true;
    console.log(`\n🛑 Nhận tín hiệu ${signal}, đang đóng server...`);
    io.close(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch(err => {
  console.error('❌ Lỗi khởi động Circlo Server:', err);
  process.exit(1);
});
