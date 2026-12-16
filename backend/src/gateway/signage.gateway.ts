import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { parseCorsOrigins } from '../common/cors';

@WebSocketGateway({
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow: boolean) => void) => {
      if (!origin) return callback(null, true);
      const exact = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
      const patterns = (process.env.CORS_ORIGIN_PATTERNS || '').split(',').map(s => s.trim()).filter(Boolean);
      for (const o of exact) { if (o === origin) return callback(null, true); }
      for (const p of patterns) {
        try { if (new RegExp(p).test(origin)) return callback(null, true); } catch {}
      }
      if (process.env.NODE_ENV !== 'production') return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  },
})
export class SignageGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('SignageGateway');
  private connectedClients = new Map<string, string>();
  private connectedScreens = new Map<string, { screenId: string; tenantId?: string }>();

  handleConnection(client: Socket) {
    const clientId = client.handshake.query.clientId as string;
    const screenId = client.handshake.query.screenId as string;
    const tenantId = client.handshake.query.tenantId as string;
    const channel = client.handshake.query.channel as string;

    if (clientId) {
      client.join(`client:${clientId}`);
      this.connectedClients.set(client.id, clientId);
      this.logger.log(`Player connected: ${client.id} -> room client:${clientId}`);
    }
    if (screenId) {
      client.join(`screen:${screenId}`);
      this.connectedScreens.set(client.id, { screenId, tenantId });
      if (tenantId) {
        this.emitScreenStatus(tenantId, { screenId, status: 'ONLINE', via: 'socket_connect' });
      }
      this.logger.log(`Screen connected: ${client.id} -> room screen:${screenId}`);
    }
    if (channel === 'dashboard' && tenantId) {
      client.join(`dashboard:${tenantId}`);
      this.logger.log(`Dashboard connected: ${client.id} -> room dashboard:${tenantId}`);
    }
    if (!clientId && !screenId && channel !== 'dashboard') {
      this.logger.log(`Admin/Operator connected: ${client.id}`);
    }
  }

  handleDisconnect(client: Socket) {
    const clientId = this.connectedClients.get(client.id);
    this.connectedClients.delete(client.id);
    const scr = this.connectedScreens.get(client.id);
    this.connectedScreens.delete(client.id);
    if (scr?.tenantId) {
      this.emitScreenStatus(scr.tenantId, { screenId: scr.screenId, status: 'IDLE', via: 'socket_disconnect' });
    }
    this.logger.log(`Disconnected: ${client.id}${clientId ? ` (was client:${clientId})` : ''}`);
  }

  emitQueueUpdate(clientId: string, data: { slotNumber: number; loketName: string; currentNumber: string }) {
    this.server.to(`client:${clientId}`).emit(`queue:${clientId}`, data);
    this.logger.log(`queue:${clientId} -> Slot ${data.slotNumber} = ${data.currentNumber}`);
  }

  emitRefresh(clientId: string, content: any) {
    this.server.to(`client:${clientId}`).emit(`refresh:${clientId}`, content);
    this.logger.log(`refresh:${clientId} emitted`);
  }

  emitScreenRefresh(screenId: string, payload: any) {
    this.server.to(`screen:${screenId}`).emit(`screen:${screenId}:refresh`, payload);
    this.logger.log(`screen:${screenId}:refresh emitted`);
  }

  emitScreenCommand(screenId: string, command: string, payload?: any) {
    this.server.to(`screen:${screenId}`).emit(`screen:${screenId}:command`, { command, payload, ts: new Date().toISOString() });
    this.logger.log(`screen:${screenId}:command (${command}) emitted`);
  }

  emitScreenStatus(tenantId: string, payload: any) {
    this.server.to(`dashboard:${tenantId}`).emit(`dashboard:${tenantId}:screen-status`, payload);
  }
}
