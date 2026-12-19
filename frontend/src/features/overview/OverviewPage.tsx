import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Play } from 'lucide-react';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { api } from '../../services/api.js';

export function OverviewPage() {
  const queryClient = useQueryClient();

  const {
    data: overview,
    isLoading: overviewLoading,
    isError: overviewError,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: api.analytics.overview,
  });

  const { data: simStatus } = useQuery({
    queryKey: ['simulation', 'status'],
    queryFn: api.simulation.status,
  });

  const { data: incidentsData, isLoading: incidentsLoading } = useQuery({
    queryKey: ['incidents', { isOpen: true, limit: 6 }],
    queryFn: () => api.incidents.list({ isOpen: true, limit: 6 }),
  });

  const { data: assetsData } = useQuery({
    queryKey: ['assets', { limit: 100 }],
    queryFn: () => api.assets.list({ limit: 100 }),
  });

  const startSimMutation = useMutation({
    mutationFn: api.simulation.start,
    onSuccess: (status) => {
      queryClient.setQueryData(['simulation', 'status'], status);
    },
  });

  const assetById = new Map((assetsData?.data ?? []).map((a) => [a.id, a]));
  const openIncidents = incidentsData?.data ?? [];

  if (overviewLoading) {
    return (
      <div className="px-6 md:px-12 py-10 max-w-6xl">
        <p className="text-[14px] text-[var(--color-text-secondary)]">Loading operational summary...</p>
      </div>
    );
  }

  if (overviewError || !overview) {
    return (
      <div className="px-6 md:px-12 py-10 max-w-6xl space-y-3">
        <p className="text-[14px] text-[var(--color-critical-ink)]">
          Unable to load facility overview.
        </p>
        <button
          type="button"
          onClick={() => void refetchOverview()}
          className="px-3 py-1.5 rounded-[4px] border border-[var(--color-line-strong)] text-[14px] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="px-6 md:px-12 py-8 md:py-10 max-w-7xl mx-auto space-y-12">
      {/* Section 1: Operational Summary Strip */}
      <section aria-label="Facility summary">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--color-line)]">
          <div>
            <p className="text-[13px] text-[var(--color-text-secondary)]">
              Facility operational state · Simulation{' '}
              <span className="font-mono-tabular font-semibold text-[var(--color-text)]">
                {simStatus?.running ? 'RUNNING' : 'STOPPED'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!simStatus?.running && (
              <button
                type="button"
                disabled={startSimMutation.isPending}
                onClick={() => startSimMutation.mutate()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] hover:bg-[var(--color-sand)] text-[14px] font-medium cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start simulation</span>
              </button>
            )}
            <Link
              to="/app/twin"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold transition-colors"
            >
              <span>Open digital twin</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--color-graphite)] py-6 bg-[var(--color-charcoal)] text-[var(--color-canvas)] px-6 mt-4 border border-[var(--color-graphite)] shadow-[0_8px_24px_rgba(38,38,38,0.08)]">
          <div className="pr-4 py-2">
            <div className="text-[13px] text-[var(--color-sage)]">Aggregate health</div>
            <div className="mt-1 text-[34px] font-semibold font-mono-tabular tracking-tight text-[var(--color-canvas)]">
              {overview.aggregateHealthScore !== null ? `${overview.aggregateHealthScore}%` : 'No data'}
            </div>
          </div>
          <div className="md:px-6 py-2">
            <div className="text-[13px] text-[var(--color-sage)]">Active equipment</div>
            <div className="mt-1 text-[34px] font-semibold font-mono-tabular tracking-tight text-[var(--color-canvas)]">
              {overview.totalAssets}
            </div>
          </div>
          <div className="md:px-6 py-2">
            <div className="text-[13px] text-[var(--color-sage)]">Open incidents</div>
            <div className="mt-1 text-[34px] font-semibold font-mono-tabular tracking-tight text-[var(--color-canvas)]">
              {overview.openIncidents}
            </div>
          </div>
          <div className="md:pl-6 py-2">
            <div className="text-[13px] text-[var(--color-sage)]">Critical assets</div>
            <div className="mt-1 text-[34px] font-semibold font-mono-tabular tracking-tight text-[var(--color-accent-on-dark)]">
              {overview.statusCounts.CRITICAL ?? 0}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Prioritized Active Incidents */}
      <section aria-label="Active incidents">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Active incidents</h2>
          <Link
            to="/app/incidents"
            className="text-[14px] font-medium text-[var(--color-accent-ink)] hover:underline"
          >
            View all incidents
          </Link>
        </div>

        {incidentsLoading ? (
          <p className="text-[14px] text-[var(--color-text-secondary)]">Loading incidents...</p>
        ) : openIncidents.length === 0 ? (
          <div className="py-8 px-6 border border-[var(--color-olive)]/35 bg-[var(--color-sage)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-[14px] text-[var(--color-text)]">
              No active incidents. Start the simulation or inject a fault in the Simulation Lab to
              test anomaly detection.
            </p>
            <Link
              to="/app/simulation"
              className="text-[14px] font-medium text-[var(--color-accent-ink)] hover:underline"
            >
              Open Simulation Lab
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto border border-[var(--color-line)] bg-[var(--color-paper)]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[13px] text-[var(--color-text)] bg-[var(--color-sand)]/55">
                  <th className="py-3 px-4 font-semibold">Asset</th>
                  <th className="py-3 px-4 font-semibold">Metric</th>
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Last seen</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)] text-[14px]">
                {openIncidents.map((inc) => {
                  const asset = assetById.get(inc.assetId);
                  return (
                    <tr key={inc.id} className="hover:bg-[var(--color-canvas)]/60">
                      <td className="py-3.5 px-4 font-mono-tabular font-semibold">
                        {asset?.code ?? inc.assetId}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular">
                        {inc.triggeringMetric} ({inc.triggeringValue} {inc.thresholdSnapshot.unit})
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusTag status={inc.severity} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusTag status={inc.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-[var(--color-text-secondary)]">
                        {new Date(inc.lastSeenAt).toLocaleTimeString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          to={`/app/incidents?selected=${inc.id}`}
                          className="text-[var(--color-accent-ink)] font-medium hover:underline"
                        >
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
