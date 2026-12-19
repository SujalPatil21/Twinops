import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GitBranch, Layers, Maximize2, Minimize2, RefreshCw, RotateCcw, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  FLOOR_LEVEL_LABELS,
  getFloorLevelFromY,
  type AssetType,
  type FloorLevel,
} from '@twinops/shared';
import { useSocket } from '../../app/SocketContext.js';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { api } from '../../services/api.js';
import { FacilityScene } from './FacilityScene.js';

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const LEVEL_OPTIONS: Array<{ value: FloorLevel | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All levels' },
  { value: 1, label: 'Level 01' },
  { value: 2, label: 'Level 02' },
  { value: 3, label: 'Level 03' },
];

const CATEGORY_OPTIONS: Array<{ value: AssetType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All types' },
  { value: 'SERVER', label: 'Compute' },
  { value: 'COOLING', label: 'Cooling' },
  { value: 'UPS', label: 'Power' },
  { value: 'NETWORK', label: 'Network' },
];

export function DigitalTwinPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { latestTelemetry, connected, lastEventAt, reconnect } = useSocket();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [levelFilter, setLevelFilter] = useState<FloorLevel | 'ALL'>('ALL');
  const [isolateLevel, setIsolateLevel] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<AssetType | 'ALL'>('ALL');
  const [showDependencies, setShowDependencies] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const selectedAssetId = searchParams.get('asset');
  const webglAvailable = useMemo(() => checkWebGLSupport(), []);
  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  const { data: simStatus } = useQuery({
    queryKey: ['simulation', 'status'],
    queryFn: api.simulation.status,
  });

  const { data: assetsData, isLoading } = useQuery({
    queryKey: ['assets', { limit: 100 }],
    queryFn: () => api.assets.list({ limit: 100 }),
  });

  const assets = assetsData?.data ?? [];
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const selectedAsset = assets.find((a) => a.id === selectedAssetId) ?? null;

  const { data: selectedDetail } = useQuery({
    queryKey: ['assets', selectedAssetId],
    queryFn: () => api.assets.get(selectedAssetId!),
    enabled: Boolean(selectedAssetId),
  });

  const { data: selectedTelemetry = [] } = useQuery({
    queryKey: ['assets', selectedAssetId, 'telemetry'],
    queryFn: () => api.assets.telemetry(selectedAssetId!, 20),
    enabled: Boolean(selectedAssetId),
  });

  const { data: impactData } = useQuery({
    queryKey: ['assets', selectedAssetId, 'impact'],
    queryFn: () => api.assets.impact(selectedAssetId!),
    enabled: Boolean(selectedAssetId),
  });

  const { data: openIncidentsData } = useQuery({
    queryKey: ['incidents', { isOpen: true, limit: 50 }],
    queryFn: () => api.incidents.list({ isOpen: true, limit: 50 }),
  });

  const atRiskIds = useMemo(() => {
    const set = new Set<string>();
    if (impactData?.impacted) {
      for (const item of impactData.impacted) {
        set.add(item.assetId);
      }
    }
    for (const inc of openIncidentsData?.data ?? []) {
      for (const id of inc.impactedAssetIds ?? []) {
        set.add(id);
      }
    }
    // Also include transitive dependents of any currently CRITICAL asset
    const queue = assets.filter((a) => a.status === 'CRITICAL').map((a) => a.id);
    const visited = new Set<string>(queue);
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      for (const candidate of assets) {
        if (candidate.dependencyIds.includes(currentId) && !visited.has(candidate.id)) {
          visited.add(candidate.id);
          set.add(candidate.id);
          queue.push(candidate.id);
        }
      }
    }
    return set;
  }, [impactData, openIncidentsData, assets]);

  const selectAsset = (id: string | null) => {
    if (id) {
      setSearchParams({ asset: id });
    } else {
      setSearchParams({});
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedAssetId) {
        selectAsset(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const liveMetrics =
    (selectedAssetId && latestTelemetry[selectedAssetId]?.metrics) ||
    selectedDetail?.latestTelemetry?.metrics ||
    null;

  const activeAssetIncidents = (openIncidentsData?.data ?? []).filter(
    (inc) => inc.assetId === selectedAssetId,
  );

  const primaryMetricKey = selectedAsset ? Object.keys(selectedAsset.thresholds)[0] : undefined;
  const trendData =
    primaryMetricKey && selectedTelemetry.length > 0
      ? selectedTelemetry.map((s) => ({
          time: new Date(s.recordedAt).toLocaleTimeString([], {
            minute: '2-digit',
            second: '2-digit',
          }),
          value: s.metrics[primaryMetricKey] ?? null,
        }))
      : [];

  const staticFallback = (
    <div className="p-6 md:p-10 space-y-6 overflow-y-auto h-full bg-[var(--color-canvas)]">
      <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
        <div>
          <h2 className="text-[18px] font-semibold">Facility equipment index (accessible view)</h2>
          <p className="text-[13px] text-[var(--color-text-secondary)]">
            Interactive WebGL view is unavailable or failed to load. Select equipment below to
            inspect live state, floor level, and dependencies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRetryKey((k) => k + 1)}
          className="h-9 px-3 rounded-[4px] border border-[var(--color-line-strong)] text-[13px] cursor-pointer"
        >
          Retry 3D view
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {assets
          .filter(
            (a) =>
              (levelFilter === 'ALL' || getFloorLevelFromY(a.position.y) === levelFilter) &&
              (categoryFilter === 'ALL' || a.type === categoryFilter),
          )
          .map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => selectAsset(asset.id)}
              className={`text-left p-4 border rounded-[4px] cursor-pointer ${
                asset.id === selectedAssetId
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-tint)]/40'
                  : 'border-[var(--color-line)] bg-[var(--color-paper)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-semibold">{asset.code}</span>
                <StatusTag status={asset.status} />
              </div>
              <div className="text-[13px] text-[var(--color-text-secondary)] mt-1">
                {asset.name} · Level 0{getFloorLevelFromY(asset.position.y)} · Zone {asset.zone}
              </div>
            </button>
          ))}
      </div>
    </div>
  );

  const selectedFloor = selectedAsset ? getFloorLevelFromY(selectedAsset.position.y) : null;

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col h-[calc(100vh-76px)] bg-[var(--color-sand)]"
    >
      {/* Compact Sand Action Toolbar */}
      <div className="min-h-12 shrink-0 px-4 md:px-6 py-1.5 border-b border-[var(--color-stone-deep)] flex flex-wrap items-center justify-between gap-3 bg-[var(--color-sand)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            {LEVEL_OPTIONS.map((lvl) => (
              <button
                key={String(lvl.value)}
                type="button"
                onClick={() => {
                  setLevelFilter(lvl.value);
                  if (lvl.value === 'ALL') setIsolateLevel(false);
                }}
                className={`px-2.5 py-1 rounded-[4px] text-[13px] font-medium whitespace-nowrap cursor-pointer ${
                  levelFilter === lvl.value
                    ? 'bg-[var(--color-charcoal)] text-[var(--color-canvas)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)] hover:bg-[var(--color-paper)]/70'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>

          {levelFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setIsolateLevel((v) => !v)}
              aria-pressed={isolateLevel}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-[12px] cursor-pointer ${
                isolateLevel
                  ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent-tint)] text-[var(--color-accent-ink)]'
                  : 'border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[var(--color-text)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Isolate floor</span>
            </button>
          )}

          <select
            aria-label="Filter by equipment category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as AssetType | 'ALL')}
            className="h-8 px-2.5 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[13px]"
          >
            {CATEGORY_OPTIONS.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {connected ? (
            <span
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-[var(--color-sage)] text-[var(--color-olive-deep)] text-[12px] font-medium"
              title={
                lastEventAt
                  ? `Socket connected · Last telemetry: ${new Date(lastEventAt).toLocaleTimeString()}`
                  : 'Socket connected'
              }
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-olive)]" />
              <span>Live</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={reconnect}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-[var(--color-line-strong)] bg-[var(--color-warning-tint)] text-[var(--color-warning-ink)] text-[12px] font-medium cursor-pointer"
              title="Socket disconnected — click to reconnect"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reconnect</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDependencies((v) => !v)}
            aria-pressed={showDependencies}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border text-[13px] cursor-pointer ${
              showDependencies
                ? 'border-[var(--color-charcoal)] bg-[var(--color-paper)] text-[var(--color-text)]'
                : 'border-[var(--color-line-strong)] text-[var(--color-text-secondary)]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dependencies</span>
          </button>

          <button
            type="button"
            onClick={() => {
              selectAsset(null);
              setResetSignal((s) => s + 1);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[13px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset camera</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main 3D Canvas + Contextual Inspector */}
      <div className="relative flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 relative">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-[14px] text-[var(--color-text-secondary)]">
              Loading 19-asset facility...
            </div>
          ) : !webglAvailable ? (
            staticFallback
          ) : (
            <CanvasErrorBoundary key={retryKey} fallback={staticFallback}>
              <FacilityScene
                assets={assets}
                selectedAssetId={selectedAssetId}
                atRiskAssetIds={atRiskIds}
                levelFilter={levelFilter}
                isolateLevel={isolateLevel}
                categoryFilter={categoryFilter}
                showDependencies={showDependencies}
                simulationRunning={Boolean(simStatus?.running)}
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                onSelectAsset={selectAsset}
              />
            </CanvasErrorBoundary>
          )}

          {/* Restrained Bottom-Left Legend */}
          <div className="pointer-events-none absolute bottom-4 left-4 bg-[var(--color-paper)]/95 border border-[var(--color-stone-deep)] px-3 py-2 rounded-[4px] flex flex-wrap items-center gap-4 text-[12px] text-[var(--color-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00F04C]" /> Healthy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFB000]" /> Warning / At risk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF1515]" /> Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#848A8A]" /> Offline / No data
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--color-accent)]" />{' '}
              Selected
            </span>
          </div>
        </div>

        {/* Contextual Paper Inspector (slide-over on mobile, 320px side panel on md+) */}
        {selectedAsset && (
          <aside
            aria-label="Asset inspector"
            className="fixed inset-y-0 right-0 z-40 w-[min(320px,90vw)] md:static md:w-80 shrink-0 border-l border-[var(--color-stone-deep)] bg-[var(--color-paper)] p-5 overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between pb-3 border-b border-[var(--color-line)]">
              <div>
                <div className="font-mono-tabular text-[12px] text-[var(--color-text-secondary)]">
                  {selectedFloor ? FLOOR_LEVEL_LABELS[selectedFloor] : ''} · Zone{' '}
                  {selectedAsset.zone}
                </div>
                <h2 className="text-[19px] font-semibold font-mono-tabular mt-0.5">
                  {selectedAsset.code}
                </h2>
                <p className="text-[13px] text-[var(--color-text-secondary)]">
                  {selectedAsset.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close inspector"
                onClick={() => selectAsset(null)}
                className="p-1 text-[var(--color-text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <StatusTag status={selectedAsset.status} />
              <span className="font-mono-tabular text-[22px] font-semibold">
                {selectedAsset.healthScore !== null ? `${selectedAsset.healthScore}%` : '—'}
              </span>
            </div>

            {selectedAsset.lastSeenAt && (
              <div className="text-[12px] font-mono-tabular text-[var(--color-text-secondary)]">
                Updated: {new Date(selectedAsset.lastSeenAt).toLocaleTimeString()}
              </div>
            )}

            <div>
              <h3 className="text-[13px] font-semibold mb-2">Latest telemetry</h3>
              {!liveMetrics ? (
                <p className="text-[13px] text-[var(--color-text-secondary)]">
                  No samples recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--color-line)] border-t border-[var(--color-line)] text-[13px]">
                  {Object.entries(liveMetrics).map(([k, val]) => (
                    <div key={k} className="py-2 flex justify-between font-mono-tabular">
                      <span className="text-[var(--color-text-secondary)]">{k}</span>
                      <span className="font-medium">
                        {val} {selectedAsset.thresholds[k]?.unit ?? ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {trendData.length > 1 && primaryMetricKey && (
              <div className="pt-3 border-t border-[var(--color-line)] space-y-2">
                <h3 className="text-[13px] font-semibold">Recent {primaryMetricKey}</h3>
                <div className="h-24 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <XAxis dataKey="time" hide />
                      <YAxis hide domain={['auto', 'auto']} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#e54830"
                        strokeWidth={1.75}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {selectedAsset.dependencyIds.length > 0 && (
              <div className="pt-3 border-t border-[var(--color-line)]">
                <h3 className="text-[13px] font-semibold mb-2">
                  Upstream providers ({selectedAsset.dependencyIds.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedAsset.dependencyIds.map((depId) => (
                    <button
                      key={depId}
                      type="button"
                      onClick={() => selectAsset(depId)}
                      className="px-2 py-0.5 rounded-[4px] border border-[var(--color-line-strong)] text-[12px] font-mono-tabular cursor-pointer"
                    >
                      {assetById.get(depId)?.code ?? depId}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {impactData && impactData.impacted.length > 0 && (
              <div className="pt-3 border-t border-[var(--color-line)]">
                <h3 className="text-[13px] font-semibold mb-2">
                  Affected downstream ({impactData.impacted.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {impactData.impacted.map((item) => (
                    <button
                      key={item.assetId}
                      type="button"
                      onClick={() => selectAsset(item.assetId)}
                      className="px-2 py-0.5 rounded-[4px] bg-[var(--color-warning-tint)] text-[var(--color-warning-ink)] text-[12px] font-mono-tabular cursor-pointer"
                    >
                      {item.code}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeAssetIncidents.length > 0 && (
              <div className="pt-3 border-t border-[var(--color-line)] space-y-2">
                <h3 className="text-[13px] font-semibold text-[var(--color-critical-ink)]">
                  Active incidents ({activeAssetIncidents.length})
                </h3>
                {activeAssetIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    to={`/app/incidents?selected=${inc.id}`}
                    className="block p-2.5 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)] text-[13px] hover:underline"
                  >
                    {inc.triggeringMetric} ({inc.severity}) — Inspect
                  </Link>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[var(--color-line)]">
              <Link
                to={`/app/assets/${selectedAsset.id}`}
                className="text-[13px] font-medium text-[var(--color-accent-ink)] hover:underline"
              >
                Open full asset history →
              </Link>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
