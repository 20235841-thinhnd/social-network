import { createServer } from 'http';
import { loadEnvConfig } from '@next/env';
import next from 'next';

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const dev = !isProd;

// Nạp .env.local / .env giống hệt Next.js trước khi khởi tạo DB, Redis và Socket.io
loadEnvConfig(process.cwd(), dev);

const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT || '5000', 10);

async function bootstrap() {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();

  await app.prepare();

  const httpServer = createServer((req, res) => {
    void handle(req, res);
  });

  // Dynamic import sau khi loadEnvConfig để đảm bảo các module đọc đúng biến môi trường
  const { initSocketServer } = await import('./src/realtime/socketServer');
  const io = await initSocketServer(httpServer);

  httpServer.listen(port, hostname, () => {
    const displayHost = hostname === '0.0.0.0' ? 'localhost' : hostname;
    console.log(`🚀 Circlo Server (Next.js + Socket.io) ready at http://${displayHost}:${port}`);
    console.log(`📡 Socket.io Gateway listening at ws://${displayHost}:${port}/socket.io`);
  });

  const shutdown = (signal: string) => {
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
