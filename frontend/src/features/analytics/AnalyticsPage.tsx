import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ASSET_METRIC_SPECS } from '@twinops/shared';
import { api } from '../../services/api.js';

export function AnalyticsPage() {
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [selectedMetric, setSelectedMetric] = useState<string>('cpuPct');
  const [hours, setHours] = useState<number>(24);

  const { data: assetsData } = useQuery({
    queryKey: ['assets', { limit: 100 }],
    queryFn: () => api.assets.list({ limit: 100 }),
  });

  const assets = assetsData?.data ?? [];
  const activeAsset = assets.find((a) => a.id === selectedAssetId) ?? assets[0];
  const metricOptions = activeAsset
    ? Object.keys(ASSET_METRIC_SPECS[activeAsset.type].metrics)
    : ['cpuPct'];
  const activeMetric = metricOptions.includes(selectedMetric)
    ? selectedMetric
    : (metricOptions[0] ?? 'cpuPct');
  const unit = activeAsset ? (activeAsset.thresholds[activeMetric]?.unit ?? '') : '';

  const { data: series = [], isLoading: seriesLoading } = useQuery({
    queryKey: ['analytics', 'series', activeAsset?.id, activeMetric, hours],
    queryFn: () =>
      api.analytics.series({
        assetId: activeAsset?.id,
        metric: activeMetric,
        hours,
      }),
    enabled: Boolean(activeAsset?.id),
  });

  const { data: incidentStats } = useQuery({
    queryKey: ['analytics', 'incidents', hours],
    queryFn: () => api.analytics.incidents(hours),
  });

  const chartData = series.map((pt) => ({
    time: new Date(pt.recordedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    value: pt.value,
  }));

  const mttrSeconds =
    incidentStats?.mttrMs !== null && incidentStats?.mttrMs !== undefined
      ? Math.round(incidentStats.mttrMs / 1000)
      : null;

  return (
    <div className="px-6 md:px-12 py-8 max-w-7xl mx-auto space-y-10">
      {/* Section 1: Single-Focus Time-Series Chart */}
      <section aria-label="Historical telemetry chart" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Select equipment"
              value={activeAsset?.id ?? ''}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px] font-mono-tabular"
            >
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select metric"
              value={activeMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px]"
            >
              {metricOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Select time range"
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px]"
            >
              <option value={1}>Last 1 hour</option>
              <option value={24}>Last 24 hours</option>
              <option value={168}>Last 7 days</option>
            </select>
          </div>

          <span className="text-[13px] font-mono-tabular text-[var(--color-text-secondary)]">
            Unit: {unit || '—'} · Samples: {chartData.length}
          </span>
        </div>

        <div className="h-80 border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
          {seriesLoading ? (
            <div className="h-full flex items-center justify-center text-[14px] text-[var(--color-text-secondary)]">
              Loading telemetry series...
            </div>
          ) : chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[14px] text-[var(--color-text-secondary)]">
              No historical samples in this range. Run the simulation to record telemetry.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid stroke="#d8d0c5" strokeDasharray="3 3" />
                <XAxis dataKey="time" tick={{ fontSize: 12, fill: '#625f59' }} />
                <YAxis tick={{ fontSize: 12, fill: '#625f59' }} />
                <Tooltip formatter={(val) => [`${val ?? ''} ${unit}`, activeMetric]} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#E54830"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Section 2: Incident Summary & MTTR */}
      <section aria-label="Incident metrics" className="border-t border-[var(--color-line)] pt-6">
        <h2 className="text-[18px] font-semibold mb-4">Incident summary ({hours}h)</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--color-line)]">
          <div className="pr-4 py-2">
            <div className="text-[13px] text-[var(--color-text-secondary)]">Critical</div>
            <div className="mt-1 text-[28px] font-semibold font-mono-tabular">
              {incidentStats?.bySeverity.CRITICAL ?? 0}
            </div>
          </div>
          <div className="md:px-6 py-2">
            <div className="text-[13px] text-[var(--color-text-secondary)]">Warning</div>
            <div className="mt-1 text-[28px] font-semibold font-mono-tabular">
              {incidentStats?.bySeverity.WARNING ?? 0}
            </div>
          </div>
          <div className="md:px-6 py-2">
            <div className="text-[13px] text-[var(--color-text-secondary)]">Resolved</div>
            <div className="mt-1 text-[28px] font-semibold font-mono-tabular">
              {incidentStats?.resolvedCount ?? 0}
            </div>
          </div>
          <div className="md:pl-6 py-2">
            <div className="text-[13px] text-[var(--color-text-secondary)]">Mean time to resolve</div>
            <div className="mt-1 text-[28px] font-semibold font-mono-tabular">
              {mttrSeconds !== null ? `${mttrSeconds}s` : '—'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
