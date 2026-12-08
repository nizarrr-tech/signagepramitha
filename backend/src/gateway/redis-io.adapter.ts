import { INestApplication, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';

export class OptionalRedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger('OptionalRedisIoAdapter');
  private adapterConstructor: any = null;

  constructor(app: INestApplication) {
    super(app);
  }

  async connectIfConfigured(): Promise<void> {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) return;

    try {
      // Optional dependencies only needed when scaling > 1 backend replica
      const { createAdapter } = await import('@socket.io/redis-adapter' as string);
      const { createClient } = await import('redis' as string);
      const pubClient = createClient({ url: redisUrl });
      const subClient = pubClient.duplicate();
      await Promise.all([pubClient.connect(), subClient.connect()]);
      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.logger.log('Socket.IO Redis adapter enabled');
    } catch (err: any) {
      this.logger.warn(`REDIS_URL set but Redis adapter could not be initialized: ${err.message}`);
    }
  }

  createIOServer(port: number, options?: ServerOptions): any {
    const server = super.createIOServer(port, options);
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}
