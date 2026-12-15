import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Clock,
  Cpu,
  Database,
  Info,
  RotateCcw,
  ScanSearch,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeDashboardMetrics,
  THREAT_CATEGORY_LABELS,
  type ScanRecord,
  type SystemHealthStatus,
} from '../shared/security';
import { DecisionTag } from '../components/RiskVisuals';
import type { NavRoute } from '../components/Sidebar';

interface OverviewPageProps {
  scans: ScanRecord[];
  health: SystemHealthStatus | null;
  loading: boolean;
  onNavigate: (route: NavRoute) => void;
  onInspectScan: (scan: ScanRecord) => void;
  onClearDemo: () => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function OverviewPage({
  scans,
  health,
  loading,
  onNavigate,
  onInspectScan,
  onClearDemo,
  onResetDemo,
}: OverviewPageProps) {
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('7d');
  const [datasetBusy, setDatasetBusy] = useState(false);

  const demoCount = useMemo(() => scans.filter((s) => s.isDemo).length, [scans]);
  const liveCount = useMemo(() => scans.filter((s) => !s.isDemo).length, [scans]);

  const { kpis, timeline, categories } = useMemo(
    () => computeDashboardMetrics(scans, range),
    [scans, range],
  );

  const recentEvents = useMemo(() => scans.slice(0, 6), [scans]);

  const handleClearDemo = async () => {
    setDatasetBusy(true);
    try {
      await onClearDemo();
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setDatasetBusy(true);
    try {
      await onResetDemo();
    } finally {
      setDatasetBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B192C]">
            Security Command Center
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time LLM firewall telemetry, prompt threat detection, and policy enforcement.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <ScanSearch className="w-4 h-4" />
            <span>Launch Threat Scanner</span>
          </button>
        </div>
      </div>

      {/* Explicit Demo Dataset Transparency Notice */}
      {demoCount > 0 && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-700">
            <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Displaying <strong className="font-semibold text-[#0B192C] tabular-nums">{demoCount}</strong>{' '}
              labeled demo baseline events alongside{' '}
              <strong className="font-semibold text-[#0B192C] tabular-nums">{liveCount}</strong>{' '}
              live scan{liveCount === 1 ? '' : 's'}. All metrics reflect actual stored records.
            </span>
          </div>
          <button
            type="button"
            disabled={datasetBusy}
            onClick={handleClearDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Clear Demo Data</span>
          </button>
        </div>
      )}

      {/* Empty State when no scans exist */}
      {!loading && scans.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-[#0B192C]">
            <Shield className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-[#0B192C]">
              No Prompt Scans Recorded Yet
            </h2>
            <p className="text-sm text-slate-600">
              Submit a prompt in the AI Threat Scanner or restore the baseline demonstration dataset
              to populate command center telemetry.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
            >
              <ScanSearch className="w-4 h-4" />
              <span>Scan First Prompt</span>
            </button>
            <button
              type="button"
              disabled={datasetBusy}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restore Demo Dataset</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* A. KPI Metrics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Prompts Analyzed</span>
                <Activity className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-2xl font-bold text-[#0B192C] tabular-nums mt-2">
                {kpis.totalAnalyzed}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                In selected {range} window
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Threats Detected</span>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-[#0B192C] tabular-nums mt-2">
                {kpis.threatsDetected}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Flagged or blocked payloads
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Threats Blocked</span>
                <Shield className="w-3.5 h-3.5 text-red-600" />
              </div>
              <div className="text-2xl font-bold text-red-700 tabular-nums mt-2">
                {kpis.threatsBlocked}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Stopped pre-inference
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Safe Prompts</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-2">
                {kpis.safePrompts}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Cleared without friction
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Avg Latency</span>
                <Clock className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-[#0B192C] tabular-nums mt-2">
                {kpis.avgLatencyMs}
                <span className="text-sm font-medium text-slate-500 ml-1">ms</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Measured round-trip time
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Detection Rate</span>
                <Activity className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-[#0B192C] tabular-nums mt-2">
                {kpis.threatDetectionRate}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Share of malicious traffic
              </div>
            </div>
          </div>

          {/* B & C. Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Threat Activity Chart */}
            <div className="xl:col-span-2 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-semibold text-[#0B192C]">
                    Threat Activity Over Time
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Safe requests versus detected adversarial prompts
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Time range filter"
                  className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 self-start"
                >
                  {(['24h', '7d', '30d'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setRange(opt)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        range === opt
                          ? 'bg-white text-[#0B192C] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt === '24h' ? '24 Hours' : opt === '7d' ? '7 Days' : '30 Days'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeline} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="safeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16A34A" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="maliciousFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DC2626" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="safe"
                      name="Safe Prompts"
                      stroke="#16A34A"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#safeFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="malicious"
                      name="Malicious Prompts"
                      stroke="#DC2626"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#maliciousFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Threat Category Distribution */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#0B192C]">
                  Threat Category Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Attack taxonomy across detected threats
                </p>
              </div>

              {categories.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-10 text-center">
                  No malicious attack categories detected in this time range.
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categories.slice(0, 5)}
                        layout="vertical"
                        margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          domain={[0, 'dataMax + 1']}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={188}
                          tick={{ fontSize: 11, fill: '#334155' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E2E8F0',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Incidents" fill="#2563EB" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                    {categories.slice(0, 4).map((cat) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between py-1.5 text-xs"
                      >
                        <span className="text-slate-700 truncate pr-2">{cat.label}</span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {cat.count} ({cat.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* D & E. Recent Security Events + System Health */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Recent Security Events */}
            <div className="xl:col-span-2 rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0B192C]">
                    Recent Security Events
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Latest prompt inspections across connected applications
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
                >
                  <span>All History</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Attack Type</th>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4 text-right">Risk Score</th>
                      <th className="py-2.5 px-4">Decision</th>
                      <th className="py-2.5 px-4 text-right">Investigation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {recentEvents.map((event) => (
                      <tr key={event.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#0B192C]">
                            {THREAT_CATEGORY_LABELS[event.analysis.classification] ??
                              event.analysis.classification}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[260px]">
                            {event.prompt}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(event.timestamp).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                          {event.analysis.riskScore}/100
                        </td>
                        <td className="py-3 px-4">
                          <DecisionTag decision={event.analysis.decision} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectScan(event)}
                            className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* System Health */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#0B192C]">System Health</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live backend gateway and analysis engine status
                </p>

                <div className="mt-5 divide-y divide-slate-100">
                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Cpu className="w-4 h-4 text-slate-400" />
                      <span>AI Analysis Service</span>
                    </div>
                    <span
                      className={`font-semibold ${
                        health?.aiService === 'OPERATIONAL'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {health?.aiService ?? 'Checking'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Database className="w-4 h-4 text-slate-400" />
                      <span>Investigation Store</span>
                    </div>
                    <span className="font-semibold text-emerald-700">
                      {health?.database ?? 'OPERATIONAL'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Server className="w-4 h-4 text-slate-400" />
                      <span>REST API Gateway</span>
                    </div>
                    <span className="font-semibold text-emerald-700">
                      {health?.apiGateway ?? 'OPERATIONAL'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Shield className="w-4 h-4 text-slate-400" />
                      <span>Active Detection Model</span>
                    </div>
                    <span className="font-mono text-slate-800 font-medium">
                      {health?.modelName ?? 'gemini-4-hydrogen'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>Persisted Records: {health?.totalPersistedScans ?? scans.length}</span>
                {demoCount === 0 && (
                  <button
                    type="button"
                    disabled={datasetBusy}
                    onClick={handleResetDemo}
                    className="text-[#2563EB] hover:text-[#1D4ED8] font-medium"
                  >
                    Restore Demo Seed
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
