import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ASSET_METRIC_SPECS,
  type FaultType,
  type SimulationPresetName,
} from '@twinops/shared';
import { useSocket } from '../../app/SocketContext.js';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary.js';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { ApiClientError, api } from '../../services/api.js';
import {
  EquipmentInspectionScene,
  type SimulationViewMode,
} from './EquipmentInspectionScene.js';

function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const PRESET_OPTIONS: Array<{ id: SimulationPresetName; label: string; hint: string }> = [
  { id: 'NORMAL_OPERATIONS', label: 'Normal operations', hint: 'Clear overrides, baseline readings' },
  { id: 'DEGRADED_INFRASTRUCTURE', label: 'Degraded infrastructure', hint: 'Warning-level load & temp' },
  { id: 'MULTI_SYSTEM_FAILURE', label: 'Multi-system failure', hint: 'Mixed critical, warning & risk' },
  { id: 'RECOVERY', label: 'Recovery', hint: 'Restore overrides, preserve history' },
];

export function SimulationLabPage() {
  const queryClient = useQueryClient();
  const { latestTelemetry, lastEventAt } = useSocket();
  const webglAvailable = useMemo(() => checkWebGLAvailable(), []);
  const stageRef = useRef<HTMLElement | null>(null);
  const [viewMode, setViewMode] = useState<SimulationViewMode>('equipment');
  const [zoomSignal, setZoomSignal] = useState<{ seq: number; factor: number }>({
    seq: 0,
    factor: 1,
  });
  const [resetSignal, setResetSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [faultType, setFaultType] = useState<FaultType>('COOLING_FAILURE');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [intervalMs, setIntervalMs] = useState(5000);
  const [intervalFeedback, setIntervalFeedback] = useState<string | null>(null);
  const [intervalError, setIntervalError] = useState<string | null>(null);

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

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: api.settings.get,
  });

  useEffect(() => {
    if (settingsData?.simulationIntervalMs) {
      setIntervalMs(settingsData.simulationIntervalMs);
    }
  }, [settingsData]);

  const { data: assetsData } = useQuery({
    queryKey: ['assets', { limit: 100 }],
    queryFn: () => api.assets.list({ limit: 100 }),
  });

  const { data: openIncidentsData } = useQuery({
    queryKey: ['incidents', { isOpen: true, limit: 20 }],
    queryFn: () => api.incidents.list({ isOpen: true, limit: 20 }),
  });

  const assets = assetsData?.data ?? [];
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const selectedAsset =
    assets.find((a) => a.id === selectedAssetId) ??
    assets.find((a) => a.code === 'COOL-01') ??
    assets[0];

  const { data: impactData } = useQuery({
    queryKey: ['assets', selectedAsset?.id, 'impact'],
    queryFn: () => api.assets.impact(selectedAsset!.id),
    enabled: Boolean(selectedAsset?.id),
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

  const compatibleFaults = selectedAsset
    ? ASSET_METRIC_SPECS[selectedAsset.type].compatibleFaults
    : (['COOLING_FAILURE'] as FaultType[]);
  const activeFaultChoice = compatibleFaults.includes(faultType)
    ? faultType
    : compatibleFaults[0]!;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['simulation'] });
    void queryClient.invalidateQueries({ queryKey: ['assets'] });
    void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const startMutation = useMutation({
    mutationFn: api.simulation.start,
    onSuccess: (data) => {
      queryClient.setQueryData(['simulation', 'status'], data);
      setFeedback('Simulation started');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Start failed'),
  });

  const stopMutation = useMutation({
    mutationFn: api.simulation.stop,
    onSuccess: (data) => {
      queryClient.setQueryData(['simulation', 'status'], data);
      invalidateAll();
      setFeedback('Simulation stopped');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Stop failed'),
  });

  const resetMutation = useMutation({
    mutationFn: api.simulation.reset,
    onSuccess: (data) => {
      queryClient.setQueryData(['simulation', 'status'], data);
      invalidateAll();
      setFeedback('Scenario reset (inventory and history preserved)');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Reset failed'),
  });

  const injectMutation = useMutation({
    mutationFn: ({ assetId, fault }: { assetId: string; fault: FaultType }) =>
      api.simulation.injectFault(assetId, fault),
    onSuccess: (data) => {
      queryClient.setQueryData(['simulation', 'status'], data);
      setFeedback('Fault override injected');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Injection failed'),
  });

  const clearMutation = useMutation({
    mutationFn: api.simulation.clearFault,
    onSuccess: (data) => {
      queryClient.setQueryData(['simulation', 'status'], data);
      setFeedback('Normal telemetry generation restored');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Restore failed'),
  });

  const presetMutation = useMutation({
    mutationFn: api.simulation.applyPreset,
    onSuccess: (result, preset) => {
      queryClient.setQueryData(['simulation', 'status'], result.status);
      invalidateAll();
      const runningNote = result.status.running
        ? 'Readings will update on the next simulation tick.'
        : 'Simulation is stopped — start simulation to generate readings.';
      const skippedNote =
        result.skippedCodes.length > 0
          ? ` Skipped unavailable assets: ${result.skippedCodes.join(', ')}.`
          : '';
      setFeedback(`Preset "${preset}" applied (${result.appliedCount} overrides). ${runningNote}${skippedNote}`);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiClientError ? err.message : 'Preset failed'),
  });

  const intervalMutation = useMutation({
    mutationFn: api.settings.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated);
      void queryClient.invalidateQueries({ queryKey: ['simulation'] });
      setIntervalFeedback('Simulation interval updated');
      setIntervalError(null);
    },
    onError: (err) => {
      setIntervalError(err instanceof ApiClientError ? err.message : 'Unable to save settings');
    },
  });

  const handleSaveInterval = (e: FormEvent) => {
    e.preventDefault();
    setIntervalFeedback(null);
    if (!Number.isFinite(intervalMs) || intervalMs < 2000 || intervalMs > 30000) {
      setIntervalError('Interval must be between 2000 and 30000 ms.');
      return;
    }
    setIntervalError(null);
    intervalMutation.mutate(intervalMs);
  };

  const handleInject = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    injectMutation.mutate({ assetId: selectedAsset.id, fault: activeFaultChoice });
  };

  const openIncidents = openIncidentsData?.data ?? [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 min-h-[calc(100vh-76px)]">
      {/* Left Region: Testing Controls & Active Overrides (Paper) */}
      <section className="xl:col-span-5 bg-[var(--color-paper)] border-b xl:border-b-0 xl:border-r border-[var(--color-line)] p-6 md:p-8 space-y-8">
        <div className="space-y-4 pb-6 border-b border-[var(--color-line)]">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
              Simulation controls (synthetic telemetry)
            </h2>
            <p className="text-[13px] text-[var(--color-text-secondary)] mt-1 font-mono-tabular flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: simStatus?.running
                      ? 'var(--color-healthy-ink)'
                      : 'var(--color-ash)',
                  }}
                />
                Sim:{' '}
                <strong className="text-[var(--color-text)]">
                  {simStatus?.running ? 'Running' : 'Stopped'}
                </strong>
              </span>
              <span>·</span>
              <span>Interval: {simStatus ? `${simStatus.intervalMs / 1000}s` : '5s'}</span>
              {lastEventAt && (
                <>
                  <span>·</span>
                  <span>Last tick: {new Date(lastEventAt).toLocaleTimeString()}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={simStatus?.running || startMutation.isPending}
              onClick={() => startMutation.mutate()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start simulation</span>
            </button>

            <button
              type="button"
              disabled={!simStatus?.running || stopMutation.isPending}
              onClick={() => stopMutation.mutate()}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-canvas)] text-[14px] font-medium disabled:opacity-50 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              disabled={resetMutation.isPending}
              onClick={() => {
                if (window.confirm('Stop simulation and clear all active fault overrides?')) {
                  resetMutation.mutate();
                }
              }}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-canvas)] text-[14px] font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>

          {feedback && <p className="text-[13px] text-[var(--color-healthy-ink)]">{feedback}</p>}
          {errorMsg && <p className="text-[13px] text-[var(--color-critical-ink)]">{errorMsg}</p>}
        </div>

        {/* Demonstration Scenario Presets */}
        <div className="space-y-3 pb-6 border-b border-[var(--color-line)]">
          <div>
            <h3 className="text-[15px] font-semibold">Demonstration presets</h3>
            <p className="text-[12px] text-[var(--color-text-secondary)]">
              Applies compatible overrides through the synthetic telemetry engine.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PRESET_OPTIONS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={presetMutation.isPending}
                onClick={() => presetMutation.mutate(preset.id)}
                className="text-left px-3 py-2 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-canvas)] hover:border-[var(--color-accent-ink)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="text-[13px] font-semibold text-[var(--color-text)]">
                  {preset.label}
                </div>
                <div className="text-[11px] text-[var(--color-text-secondary)]">{preset.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleInject} className="space-y-4 pb-6 border-b border-[var(--color-line)]">
          <h3 className="text-[16px] font-semibold">Fault scenario injection</h3>
          <div>
            <label htmlFor="sim-asset" className="block text-[13px] font-medium mb-1">
              Target equipment
            </label>
            <select
              id="sim-asset"
              value={selectedAsset?.id ?? ''}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono-tabular text-[14px]"
            >
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} ({a.type} · Zone {a.zone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sim-fault" className="block text-[13px] font-medium mb-1">
              Compatible fault scenario
            </label>
            <select
              id="sim-fault"
              value={activeFaultChoice}
              onChange={(e) => setFaultType(e.target.value as FaultType)}
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono-tabular text-[14px]"
            >
              {compatibleFaults.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={!selectedAsset || injectMutation.isPending}
            className="h-10 px-4 rounded-[4px] bg-[var(--color-charcoal)] hover:bg-[var(--color-graphite)] text-[var(--color-canvas)] text-[14px] font-semibold cursor-pointer"
          >
            {injectMutation.isPending ? 'Injecting...' : 'Inject fault'}
          </button>
        </form>

        {/* Active Overrides & Open Incident Links */}
        <div className="space-y-4">
          <h3 className="text-[15px] font-semibold">
            Active fault overrides ({simStatus?.activeFaults.length ?? 0})
          </h3>
          {!simStatus || simStatus.activeFaults.length === 0 ? (
            <p className="text-[13px] text-[var(--color-text-secondary)]">
              No active fault overrides. Equipment generates baseline readings when running.
            </p>
          ) : (
            <ul className="border-t border-[var(--color-line)] divide-y divide-[var(--color-line)]">
              {simStatus.activeFaults.map((fault) => {
                const asset = assetById.get(fault.assetId);
                return (
                  <li key={fault.assetId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono-tabular font-semibold text-[14px]">
                        {asset?.code ?? fault.assetId}
                      </div>
                      <div className="text-[12px] font-mono-tabular text-[var(--color-critical-ink)]">
                        {fault.faultType}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={clearMutation.isPending}
                      onClick={() => clearMutation.mutate(fault.assetId)}
                      className="h-8 px-3 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-canvas)] text-[13px] font-medium cursor-pointer"
                    >
                      Restore
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {openIncidents.length > 0 && (
            <div className="pt-4 border-t border-[var(--color-line)] space-y-2">
              <div className="text-[13px] font-semibold">Generated open incidents</div>
              <div className="space-y-1.5">
                {openIncidents.slice(0, 4).map((inc) => (
                  <Link
                    key={inc.id}
                    to={`/app/incidents?selected=${inc.id}`}
                    className="flex items-center justify-between p-2 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)] text-[13px] hover:underline"
                  >
                    <span className="font-mono-tabular font-medium">
                      {assetById.get(inc.assetId)?.code ?? inc.assetId} · {inc.triggeringMetric}
                    </span>
                    <span>{inc.status} →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Compact Collapsible Simulation Configuration */}
          <div className="pt-4 border-t border-[var(--color-line)]">
            <button
              type="button"
              aria-expanded={configOpen}
              onClick={() => setConfigOpen((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-left text-[14px] font-semibold text-[var(--color-text)] cursor-pointer"
            >
              <span>Simulation configuration</span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-text-secondary)] transition-transform duration-200 ${
                  configOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {configOpen && (
              <form onSubmit={handleSaveInterval} className="mt-3 space-y-3">
                <div>
                  <label htmlFor="sim-interval" className="block text-[13px] font-medium mb-1">
                    Sample interval (milliseconds, 2000–30000)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="sim-interval"
                      type="number"
                      min={2000}
                      max={30000}
                      step={500}
                      value={intervalMs}
                      onChange={(e) => setIntervalMs(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono-tabular text-[14px]"
                    />
                    <button
                      type="submit"
                      disabled={intervalMutation.isPending}
                      className="h-9 px-3.5 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[13px] font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {intervalMutation.isPending ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
                {intervalFeedback && (
                  <p className="text-[12px] text-[var(--color-healthy-ink)]">{intervalFeedback}</p>
                )}
                {intervalError && (
                  <p className="text-[12px] text-[var(--color-critical-ink)]">{intervalError}</p>
                )}
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Right Region: Focused Charcoal Equipment Inspection Chamber / Full Facility */}
      <section ref={stageRef} className="xl:col-span-7 bg-[#262626] text-[var(--color-canvas)] flex flex-col">
        <div className="px-4 md:px-6 py-2.5 border-b border-[var(--color-graphite)] flex flex-wrap items-center justify-between gap-3 text-[13px]">
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular font-semibold">
              {selectedAsset?.code ?? 'Select asset'}
            </span>
            {selectedAsset && <StatusTag status={selectedAsset.status} />}
            <span className="hidden sm:inline text-[12px] text-[var(--color-sage)] font-mono-tabular">
              {selectedAsset?.status === 'CRITICAL' || selectedAsset?.status === 'WARNING'
                ? `Downstream at risk: ${impactData?.impacted.length ?? 0}`
                : `Downstream dependencies: ${impactData?.impacted.length ?? 0}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Segmented View Mode Switcher */}
            <div
              role="group"
              aria-label="Simulation viewport mode"
              className="inline-flex items-center p-0.5 rounded-[4px] bg-[var(--color-graphite)] border border-[var(--color-ash)]/30"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'equipment'}
                onClick={() => setViewMode('equipment')}
                className={`px-2.5 py-1 rounded-[3px] text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'equipment'
                    ? 'bg-[var(--color-accent)] text-[var(--color-canvas)]'
                    : 'text-[var(--color-sage)] hover:text-[var(--color-canvas)]'
                }`}
              >
                Equipment
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'facility'}
                onClick={() => setViewMode('facility')}
                className={`px-2.5 py-1 rounded-[3px] text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'facility'
                    ? 'bg-[var(--color-accent)] text-[var(--color-canvas)]'
                    : 'text-[var(--color-sage)] hover:text-[var(--color-canvas)]'
                }`}
              >
                Full facility
              </button>
            </div>

            {/* Viewport Camera Controls */}
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in"
                title="Zoom in"
                onClick={() => setZoomSignal((z) => ({ seq: z.seq + 1, factor: 0.78 }))}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--color-ash)]/30 bg-[var(--color-graphite)] text-[var(--color-canvas)] hover:border-[var(--color-canvas)]/50 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                title="Zoom out"
                onClick={() => setZoomSignal((z) => ({ seq: z.seq + 1, factor: 1.28 }))}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--color-ash)]/30 bg-[var(--color-graphite)] text-[var(--color-canvas)] hover:border-[var(--color-canvas)]/50 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset camera"
                title="Reset camera"
                onClick={() => setResetSignal((s) => s + 1)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--color-ash)]/30 bg-[var(--color-graphite)] text-[var(--color-canvas)] hover:border-[var(--color-canvas)]/50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                onClick={() => {
                  if (!stageRef.current) return;
                  if (!document.fullscreenElement) {
                    void stageRef.current.requestFullscreen().then(() => setIsFullscreen(true));
                  } else {
                    void document.exitFullscreen().then(() => setIsFullscreen(false));
                  }
                }}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--color-ash)]/30 bg-[var(--color-graphite)] text-[var(--color-canvas)] hover:border-[var(--color-canvas)]/50 cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="relative w-full h-[460px] xl:flex-1 min-h-[460px] bg-[#262626]">
          {!webglAvailable ? (
            <div className="h-full p-6 flex flex-col justify-center space-y-3 text-[var(--color-canvas)]">
              <div className="font-mono-tabular text-[16px] font-semibold">
                {selectedAsset ? `${selectedAsset.code} · ${selectedAsset.type}` : 'Equipment inspection'}
              </div>
              <p className="text-[13px] text-[var(--color-sage)]">
                {selectedAsset
                  ? `WebGL inspection chamber is unavailable in this environment. Status: ${selectedAsset.status}${
                      selectedAsset.healthScore !== null ? ` (${selectedAsset.healthScore}%)` : ''
                    }.`
                  : 'Loading equipment inventory...'}
              </p>
            </div>
          ) : (
            <ErrorBoundary title="Unable to load equipment inspection chamber">
              <EquipmentInspectionScene
                viewMode={viewMode}
                assets={assets}
                selectedAsset={selectedAsset ?? null}
                atRiskAssetIds={atRiskIds}
                simulationRunning={Boolean(simStatus?.running)}
                reducedMotion={reducedMotion}
                zoomSignal={zoomSignal}
                resetSignal={resetSignal}
                onSelectAsset={(id) => setSelectedAssetId(id)}
              />
            </ErrorBoundary>
          )}
        </div>

        {selectedAsset && latestTelemetry[selectedAsset.id] && (
          <div className="px-6 py-2.5 border-t border-[var(--color-graphite)] bg-[var(--color-graphite)]/50 flex flex-wrap items-center gap-4 text-[12px] font-mono-tabular text-[var(--color-sage)]">
            {Object.entries(latestTelemetry[selectedAsset.id]!.metrics).map(([key, val]) => (
              <span key={key}>
                {key}: <strong className="text-[var(--color-canvas)]">{val}</strong>
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
