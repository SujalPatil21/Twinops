export type AssetType = 'SERVER' | 'COOLING' | 'UPS' | 'NETWORK';

export type AssetZone = 'A' | 'B' | 'C' | 'D';

export type AssetStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'OFFLINE' | 'PAUSED' | 'NO_DATA';

export type IncidentStatus = 'DETECTED' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED';

export type IncidentSeverity = 'WARNING' | 'CRITICAL';

export type ThresholdDirection = 'HIGH_IS_BAD' | 'LOW_IS_BAD';

export type FaultType =
  | 'TEMPERATURE_SPIKE'
  | 'COOLING_FAILURE'
  | 'POWER_FAILURE'
  | 'NETWORK_FAILURE';

export interface MetricThreshold {
  direction: ThresholdDirection;
  warning: number;
  critical: number;
  unit: string;
}

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface AssetDTO {
  id: string;
  code: string;
  name: string;
  type: AssetType;
  zone: AssetZone;
  modelKey: string;
  slot: string;
  position: Vector3D;
  rotationY: number;
  thresholds: Record<string, MetricThreshold>;
  dependencyIds: string[];
  status: AssetStatus;
  healthScore: number | null;
  lastSeenAt: string | null;
  revision: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TelemetrySampleDTO {
  id: string;
  assetId: string;
  recordedAt: string;
  metrics: Record<string, number>;
  computedStatus: AssetStatus;
  healthScore: number;
}

export interface IncidentTimelineEntry {
  timestamp: string;
  actorId: string;
  actorEmail: string;
  action: string;
  note?: string;
}

export interface IncidentDTO {
  id: string;
  assetId: string;
  anomalyKey: string;
  triggeringMetric: string;
  triggeringValue: number;
  thresholdSnapshot: MetricThreshold;
  severity: IncidentSeverity;
  peakSeverity: IncidentSeverity;
  status: IncidentStatus;
  isOpen: boolean;
  recoveryEligible: boolean;
  detectedAt: string;
  lastSeenAt: string;
  count: number;
  recoveredAt: string | null;
  impactedAssetIds: string[];
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  timeline: IncidentTimelineEntry[];
  revision: number;
}

export type SimulationPresetName =
  | 'NORMAL_OPERATIONS'
  | 'DEGRADED_INFRASTRUCTURE'
  | 'MULTI_SYSTEM_FAILURE'
  | 'RECOVERY';

export interface ActiveFaultDTO {
  assetId: string;
  faultType: FaultType;
  severity?: IncidentSeverity;
  injectedAt: string;
}

export interface SimulationStatusDTO {
  running: boolean;
  intervalMs: number;
  generation: number;
  activeFaults: ActiveFaultDTO[];
  updatedAt: string;
}

export interface OperatorDTO {
  id: string;
  email: string;
  role: 'OPERATOR';
}
