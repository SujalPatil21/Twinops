import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  AssetDTO,
  AssetStatus,
  AssetType,
  AssetZone,
  FaultType,
  IncidentDTO,
  IncidentSeverity,
  IncidentStatus,
  MetricThreshold,
  OperatorDTO,
  PaginationMeta,
  SimulationPresetName,
  SimulationStatusDTO,
  TelemetrySampleDTO,
} from '@twinops/shared';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getCsrfToken(): string | null {
  const match = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('twinops_csrf='));
  return match ? decodeURIComponent(match.slice('twinops_csrf='.length)) : null;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T; meta?: PaginationMeta }> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const csrf = getCsrfToken();
    if (csrf) {
      headers.set('x-csrf-token', csrf);
    }
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const payload = (await res.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!res.ok || !payload || !payload.success) {
    const err = payload && !payload.success ? payload.error : null;
    throw new ApiClientError(
      res.status,
      err?.code ?? 'REQUEST_FAILED',
      err?.message ?? `Request failed with status ${res.status}`,
      err?.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

export interface OverviewAnalytics {
  totalAssets: number;
  statusCounts: Record<AssetStatus, number>;
  aggregateHealthScore: number | null;
  openIncidents: number;
  criticalIncidents: number;
}

export interface SeriesPoint {
  recordedAt: string;
  value: number;
  assetId: string;
}

export interface IncidentAnalytics {
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  resolvedCount: number;
  mttrMs: number | null;
}

export const api = {
  auth: {
    login: async (email: string, password: string): Promise<OperatorDTO> => {
      const res = await request<{ operator: OperatorDTO }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      return res.data.operator;
    },
    me: async (): Promise<OperatorDTO> => {
      const res = await request<{ operator: OperatorDTO }>('/auth/me');
      return res.data.operator;
    },
    logout: async (): Promise<void> => {
      await request('/auth/logout', { method: 'POST' });
    },
  },
  assets: {
    list: async (params?: {
      page?: number;
      limit?: number;
      search?: string;
      type?: AssetType;
      zone?: AssetZone;
      status?: AssetStatus;
    }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set('page', String(params.page));
      if (params?.limit) qs.set('limit', String(params.limit));
      if (params?.search) qs.set('search', params.search);
      if (params?.type) qs.set('type', params.type);
      if (params?.zone) qs.set('zone', params.zone);
      if (params?.status) qs.set('status', params.status);
      const queryStr = qs.toString();
      return request<AssetDTO[]>(`/assets${queryStr ? `?${queryStr}` : ''}`);
    },
    get: async (id: string) => {
      const res = await request<{ asset: AssetDTO; latestTelemetry: TelemetrySampleDTO | null }>(
        `/assets/${id}`,
      );
      return res.data;
    },
    create: async (payload: {
      code: string;
      name: string;
      type: AssetType;
      zone: AssetZone;
      slot: string;
      thresholds?: Record<string, MetricThreshold>;
      dependencyIds?: string[];
    }) => {
      const res = await request<AssetDTO>('/assets', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return res.data;
    },
    update: async (
      id: string,
      payload: {
        name?: string;
        slot?: string;
        thresholds?: Record<string, MetricThreshold>;
        dependencyIds?: string[];
      },
    ) => {
      const res = await request<AssetDTO>(`/assets/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return res.data;
    },
    archive: async (id: string) => {
      const res = await request<AssetDTO>(`/assets/${id}`, { method: 'DELETE' });
      return res.data;
    },
    telemetry: async (id: string, limit = 60) => {
      const res = await request<TelemetrySampleDTO[]>(`/assets/${id}/telemetry?limit=${limit}`);
      return res.data;
    },
    impact: async (id: string) => {
      const res = await request<{
        originAssetId: string;
        impacted: Array<{ assetId: string; code: string; name: string; depth: number }>;
      }>(`/assets/${id}/impact`);
      return res.data;
    },
  },
  incidents: {
    list: async (params?: {
      page?: number;
      limit?: number;
      status?: IncidentStatus;
      severity?: IncidentSeverity;
      isOpen?: boolean;
    }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set('page', String(params.page));
      if (params?.limit) qs.set('limit', String(params.limit));
      if (params?.status) qs.set('status', params.status);
      if (params?.severity) qs.set('severity', params.severity);
      if (params?.isOpen !== undefined) qs.set('isOpen', String(params.isOpen));
      const queryStr = qs.toString();
      return request<IncidentDTO[]>(`/incidents${queryStr ? `?${queryStr}` : ''}`);
    },
    get: async (id: string) => {
      const res = await request<{ incident: IncidentDTO; currentImpactedAssetIds: string[] }>(
        `/incidents/${id}`,
      );
      return res.data;
    },
    transition: async (
      id: string,
      status: 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED',
      resolutionNote?: string,
    ) => {
      const res = await request<IncidentDTO>(`/incidents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote }),
      });
      return res.data;
    },
  },
  simulation: {
    status: async () => {
      const res = await request<SimulationStatusDTO>('/simulation/status');
      return res.data;
    },
    start: async () => {
      const res = await request<SimulationStatusDTO>('/simulation/start', { method: 'POST' });
      return res.data;
    },
    stop: async () => {
      const res = await request<SimulationStatusDTO>('/simulation/stop', { method: 'POST' });
      return res.data;
    },
    injectFault: async (assetId: string, faultType: FaultType, severity?: IncidentSeverity) => {
      const res = await request<SimulationStatusDTO>('/simulation/faults', {
        method: 'POST',
        body: JSON.stringify({ assetId, faultType, severity }),
      });
      return res.data;
    },
    applyPreset: async (preset: SimulationPresetName) => {
      const res = await request<{
        status: SimulationStatusDTO;
        appliedCount: number;
        skippedCodes: string[];
      }>('/simulation/preset', {
        method: 'POST',
        body: JSON.stringify({ preset }),
      });
      return res.data;
    },
    clearFault: async (assetId: string) => {
      const res = await request<SimulationStatusDTO>(`/simulation/faults/${assetId}`, {
        method: 'DELETE',
      });
      return res.data;
    },
    reset: async () => {
      const res = await request<SimulationStatusDTO>('/simulation/reset', { method: 'POST' });
      return res.data;
    },
  },
  analytics: {
    overview: async () => {
      const res = await request<OverviewAnalytics>('/analytics/overview');
      return res.data;
    },
    series: async (params: { assetId?: string; metric: string; hours: number }) => {
      const qs = new URLSearchParams({
        metric: params.metric,
        hours: String(params.hours),
      });
      if (params.assetId) qs.set('assetId', params.assetId);
      const res = await request<SeriesPoint[]>(`/analytics/series?${qs.toString()}`);
      return res.data;
    },
    incidents: async (hours = 24) => {
      const res = await request<IncidentAnalytics>(`/analytics/incidents?hours=${hours}`);
      return res.data;
    },
  },
  settings: {
    get: async () => {
      const res = await request<{ simulationIntervalMs: number; updatedAt: string }>('/settings');
      return res.data;
    },
    update: async (simulationIntervalMs: number) => {
      const res = await request<{ simulationIntervalMs: number; updatedAt: string }>('/settings', {
        method: 'PATCH',
        body: JSON.stringify({ simulationIntervalMs }),
      });
      return res.data;
    },
  },
};
