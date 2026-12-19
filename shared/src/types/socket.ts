import type {
  ActiveFaultDTO,
  AssetStatus,
  IncidentSeverity,
  IncidentStatus,
} from './domain.js';

export const SOCKET_EVENTS = {
  TELEMETRY_UPDATE: 'telemetry:update',
  ASSET_UPDATED: 'asset:updated',
  INCIDENT_CREATED: 'incident:created',
  INCIDENT_UPDATED: 'incident:updated',
  SIMULATION_STATUS: 'simulation:status',
} as const;

export interface TelemetryUpdatePayload {
  assetId: string;
  recordedAt: string;
  metrics: Record<string, number>;
  status: AssetStatus;
  healthScore: number;
}

export interface AssetUpdatedPayload {
  assetId: string;
  status: AssetStatus;
  healthScore: number | null;
  lastSeenAt: string | null;
  revision: number;
}

export interface IncidentEventPayload {
  incidentId: string;
  assetId: string;
  status: IncidentStatus;
  severity: IncidentSeverity;
  peakSeverity: IncidentSeverity;
  recoveryEligible: boolean;
  lastSeenAt: string;
  revision: number;
}

export interface SimulationStatusPayload {
  running: boolean;
  intervalMs: number;
  generation: number;
  activeFaults: ActiveFaultDTO[];
  updatedAt: string;
}
