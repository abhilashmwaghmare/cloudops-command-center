import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';

export class RealtimeSocketHub {
  private io: SocketIOServer | null = null;

  attach(httpServer: HttpServer): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      path: '/socket.io',
      cors: {
        origin: env.CORS_ORIGINS.split(','),
        credentials: true,
      },
    });

    this.io.on('connection', (socket) => {
      socket.join('cloudops:global');
      socket.emit('system:connected', {
        service: env.SERVICE_NAME,
        appMode: env.APP_MODE,
        connectedAt: new Date().toISOString(),
      });
    });

    return this.io;
  }

  broadcast(eventName: string, payload: unknown): void {
    if (!this.io) return;
    this.io.to('cloudops:global').emit(eventName, payload);
  }

  getConnectedCount(): number {
    return this.io ? this.io.engine.clientsCount : 0;
  }
}
