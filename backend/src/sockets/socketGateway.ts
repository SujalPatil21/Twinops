import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  SOCKET_EVENTS,
  type AssetUpdatedPayload,
  type IncidentEventPayload,
  type SimulationStatusPayload,
  type TelemetryUpdatePayload,
} from '@twinops/shared';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.middleware.js';
import { registerSessionDisconnectHandler } from '../modules/auth/auth.controller.js';
import { verifyOperatorToken } from '../modules/auth/auth.service.js';

let ioInstance: SocketIOServer | null = null;
const operatorSockets = new Map<string, Set<Socket>>();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function initSocketGateway(httpServer: HttpServer): SocketIOServer {
  const env = getEnv();
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const token = cookies[AUTH_COOKIE_NAME];
    if (!token) {
      next(new Error('Authentication required'));
      return;
    }

    try {
      const payload = verifyOperatorToken(token);
      socket.data.operatorId = payload.sub;
      socket.data.operatorEmail = payload.email;
      next();
    } catch {
      next(new Error('Invalid or expired session'));
    }
  });

  io.on('connection', (socket) => {
    const operatorId = socket.data.operatorId as string;
    let set = operatorSockets.get(operatorId);
    if (!set) {
      set = new Set();
      operatorSockets.set(operatorId, set);
    }
    set.add(socket);

    logger.debug({ operatorId, socketId: socket.id }, 'Authenticated socket connected');

    socket.on('disconnect', () => {
      const existing = operatorSockets.get(operatorId);
      if (existing) {
        existing.delete(socket);
        if (existing.size === 0) {
          operatorSockets.delete(operatorId);
        }
      }
    });
  });

  registerSessionDisconnectHandler((operatorId: string) => {
    const sockets = operatorSockets.get(operatorId);
    if (!sockets) return;
    for (const sock of sockets) {
      sock.disconnect(true);
    }
    operatorSockets.delete(operatorId);
  });

  ioInstance = io;
  return io;
}

export function emitTelemetryUpdate(payload: TelemetryUpdatePayload): void {
  ioInstance?.emit(SOCKET_EVENTS.TELEMETRY_UPDATE, payload);
}

export function emitAssetUpdated(payload: AssetUpdatedPayload): void {
  ioInstance?.emit(SOCKET_EVENTS.ASSET_UPDATED, payload);
}

export function emitIncidentCreated(payload: IncidentEventPayload): void {
  ioInstance?.emit(SOCKET_EVENTS.INCIDENT_CREATED, payload);
}

export function emitIncidentUpdated(payload: IncidentEventPayload): void {
  ioInstance?.emit(SOCKET_EVENTS.INCIDENT_UPDATED, payload);
}

export function emitSimulationStatus(payload: SimulationStatusPayload): void {
  ioInstance?.emit(SOCKET_EVENTS.SIMULATION_STATUS, payload);
}
