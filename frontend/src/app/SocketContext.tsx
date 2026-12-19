import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  SOCKET_EVENTS,
  type AssetUpdatedPayload,
  type IncidentEventPayload,
  type SimulationStatusPayload,
  type TelemetryUpdatePayload,
} from '@twinops/shared';
import type { Socket } from 'socket.io-client';
import { createAppSocket } from '../services/socket.js';
import { useAuth } from './AuthContext.js';

export interface SocketContextValue {
  connected: boolean;
  connectionError: string | null;
  lastEventAt: string | null;
  latestTelemetry: Record<string, TelemetryUpdatePayload>;
  reconnect: () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { operator } = useAuth();
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [latestTelemetry, setLatestTelemetry] = useState<Record<string, TelemetryUpdatePayload>>(
    {},
  );

  const refetchSnapshots = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['assets'] });
    void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    void queryClient.invalidateQueries({ queryKey: ['simulation'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
  }, [queryClient]);

  useEffect(() => {
    if (!operator) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      setConnectionError(null);
      return;
    }

    const socket = createAppSocket();
    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      setConnectionError(null);
      setLastEventAt(new Date().toISOString());
      refetchSnapshots();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = (err: Error) => {
      setConnected(false);
      setConnectionError(err.message || 'Socket connection failed');
    };

    const handleTelemetry = (payload: TelemetryUpdatePayload) => {
      setLastEventAt(payload.recordedAt);
      setLatestTelemetry((prev) => ({
        ...prev,
        [payload.assetId]: payload,
      }));
    };

    const handleAssetUpdated = (_payload: AssetUpdatedPayload) => {
      setLastEventAt(new Date().toISOString());
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics', 'overview'] });
    };

    const handleIncident = (_payload: IncidentEventPayload) => {
      setLastEventAt(new Date().toISOString());
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    };

    const handleSimStatus = (payload: SimulationStatusPayload) => {
      setLastEventAt(payload.updatedAt);
      queryClient.setQueryData(['simulation', 'status'], payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on(SOCKET_EVENTS.TELEMETRY_UPDATE, handleTelemetry);
    socket.on(SOCKET_EVENTS.ASSET_UPDATED, handleAssetUpdated);
    socket.on(SOCKET_EVENTS.INCIDENT_CREATED, handleIncident);
    socket.on(SOCKET_EVENTS.INCIDENT_UPDATED, handleIncident);
    socket.on(SOCKET_EVENTS.SIMULATION_STATUS, handleSimStatus);

    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off(SOCKET_EVENTS.TELEMETRY_UPDATE, handleTelemetry);
      socket.off(SOCKET_EVENTS.ASSET_UPDATED, handleAssetUpdated);
      socket.off(SOCKET_EVENTS.INCIDENT_CREATED, handleIncident);
      socket.off(SOCKET_EVENTS.INCIDENT_UPDATED, handleIncident);
      socket.off(SOCKET_EVENTS.SIMULATION_STATUS, handleSimStatus);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [operator, queryClient, refetchSnapshots]);

  const reconnect = useCallback(() => {
    setConnectionError(null);
    if (socketRef.current && !socketRef.current.connected) {
      socketRef.current.connect();
    }
    refetchSnapshots();
  }, [refetchSnapshots]);

  return (
    <SocketContext.Provider
      value={{ connected, connectionError, lastEventAt, latestTelemetry, reconnect }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used inside SocketProvider');
  }
  return ctx;
}
