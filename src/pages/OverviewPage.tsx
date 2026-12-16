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
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-2 border-b border-slate-200/15">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
            SECTOR 01 // TACTICAL TELEMETRY
          </div>
          <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
            Security Command <span className="text-[#1d4ed8]">Center</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Real-time LLM firewall telemetry, prompt threat detection, and policy enforcement.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="btn-doom px-5 py-2.5 text-xs whitespace-nowrap shrink-0"
          >
            <ScanSearch className="w-4 h-4" />
            <span>Launch Threat Scanner</span>
          </button>
        </div>
      </div>

      {/* Explicit Demo Dataset Transparency Notice */}
      {demoCount > 0 && (
        <div className="rounded border border-slate-200/25 bg-blue-50/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-700">
            <Info className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Displaying <strong className="font-mono font-bold text-[#1d4ed8] tabular-nums">{demoCount}</strong>{' '}
              labeled demo baseline events alongside{' '}
              <strong className="font-mono font-bold text-[#0f172a] tabular-nums">{liveCount}</strong>{' '}
              live scan{liveCount === 1 ? '' : 's'}. All metrics reflect actual stored records.
            </span>
          </div>
          <button
            type="button"
            disabled={datasetBusy}
            onClick={handleClearDemo}
            className="btn-trace px-3 py-1.5 text-[11px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>Clear Demo Data</span>
          </button>
        </div>
      )}

      {/* Empty State when no scans exist */}
      {!loading && scans.length === 0 ? (
        <div className="hud-panel chamfer-md p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 chamfer-sm bg-[#1d4ed8]/15 border border-slate-200/40 flex items-center justify-center text-[#1d4ed8]">
            <Shield className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-mono uppercase tracking-wider font-bold text-[#0f172a]">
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
              className="btn-doom px-4 py-2.5 text-xs"
            >
              <ScanSearch className="w-4 h-4" />
              <span>Scan First Prompt</span>
            </button>
            <button
              type="button"
              disabled={datasetBusy}
              onClick={handleResetDemo}
              className="btn-trace px-4 py-2.5 text-xs disabled:opacity-50"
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
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Analyzed</span>
                <Activity className="w-3.5 h-3.5 text-[#1d4ed8]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-2">
                {kpis.totalAnalyzed}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                In selected {range} window
              </div>
            </div>

            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Detected</span>
                <ShieldAlert className="w-3.5 h-3.5 text-[#1d4ed8]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#b45309] tabular-nums mt-2">
                {kpis.threatsDetected}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Flagged or blocked
              </div>
            </div>

            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Blocked</span>
                <Shield className="w-3.5 h-3.5 text-[#ef4444]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#dc2626] tabular-nums mt-2">
                {kpis.threatsBlocked}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Stopped pre-inference
              </div>
            </div>

            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Safe</span>
                <ShieldCheck className="w-3.5 h-3.5 text-[#1d4ed8]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#1d4ed8] tabular-nums mt-2">
                {kpis.safePrompts}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Cleared cleanly
              </div>
            </div>

            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Latency</span>
                <Clock className="w-3.5 h-3.5 text-[#00f0ff]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-2">
                {kpis.avgLatencyMs}
                <span className="text-xs font-medium text-slate-500 ml-1">ms</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Avg round-trip time
              </div>
            </div>

            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <span>Threat Rate</span>
                <Activity className="w-3.5 h-3.5 text-[#1d4ed8]" />
              </div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-2">
                {kpis.threatDetectionRate}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Malicious traffic share
              </div>
            </div>
          </div>

          {/* B & C. Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Threat Activity Chart */}
            <div className="xl:col-span-2 hud-panel rounded-lg p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                    Threat Activity Over Time
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Safe requests versus detected adversarial prompts
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Time range filter"
                  className="inline-flex items-center p-0.5 rounded bg-[#f4f6f9] border border-slate-200/20 self-start"
                >
                  {(['24h', '7d', '30d'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setRange(opt)}
                      className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                        range === opt
                          ? 'bg-[#1d4ed8] text-white'
                          : 'text-slate-500 hover:text-[#0f172a]'
                      }`}
                    >
                      {opt === '24h' ? '24H' : opt === '7d' ? '7D' : '30D'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeline} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="safeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="maliciousFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#0f172a',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="safe"
                      name="Safe Prompts"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#safeFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="malicious"
                      name="Malicious Prompts"
                      stroke="#ef4444"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#maliciousFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Threat Category Distribution */}
            <div className="hud-panel rounded-lg p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Threat Category Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Attack taxonomy across detected threats
                </p>
              </div>

              {categories.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-500 py-10 text-center">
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
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          domain={[0, 'dataMax + 1']}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={188}
                          tick={{ fontSize: 11, fill: '#cbd5e1' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderColor: '#cbd5e1',
                            borderRadius: '6px',
                            fontSize: '12px',
                            color: '#0f172a',
                          }}
                        />
                        <Bar dataKey="count" name="Incidents" fill="#1d4ed8" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="divide-y divide-[#f59e0b]/10 border-t border-slate-200/15 pt-2">
                    {categories.slice(0, 4).map((cat) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between py-1.5 text-xs"
                      >
                        <span className="text-slate-700 truncate pr-2">{cat.label}</span>
                        <span className="font-mono tabular-nums text-[#1d4ed8] shrink-0">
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
            <div className="xl:col-span-2 hud-panel rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200/15 flex items-center justify-between bg-slate-50/80">
                <div>
                  <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                    Recent Security Events
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Latest prompt inspections across connected applications
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="inline-flex items-center gap-1 text-xs font-mono uppercase tracking-wider font-bold text-[#1d4ed8] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>All History</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/15 bg-slate-100 text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500">
                      <th className="py-2.5 px-4">Attack Type</th>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4 text-right">Risk Score</th>
                      <th className="py-2.5 px-4">Decision</th>
                      <th className="py-2.5 px-4 text-right">Investigation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f59e0b]/10 text-xs">
                    {recentEvents.map((event) => (
                      <tr key={event.id} className="hover:bg-[#1d4ed8]/[0.04] transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0f172a]">
                            {THREAT_CATEGORY_LABELS[event.analysis.classification] ??
                              event.analysis.classification}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate max-w-[260px]">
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
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0f172a]">
                          {event.analysis.riskScore}/100
                        </td>
                        <td className="py-3 px-4">
                          <DecisionTag decision={event.analysis.decision} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectScan(event)}
                            className="text-xs font-mono uppercase tracking-wider font-bold text-[#1d4ed8] hover:underline whitespace-nowrap"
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
            <div className="hud-panel rounded-lg p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  System Health
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live backend gateway and analysis engine status
                </p>

                <div className="mt-5 divide-y divide-[#f59e0b]/10">
                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Cpu className="w-4 h-4 text-[#1d4ed8]" />
                      <span>AI Analysis Service</span>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        health?.aiService === 'OPERATIONAL'
                          ? 'text-[#1d4ed8]'
                          : 'text-[#1d4ed8]'
                      }`}
                    >
                      {health?.aiService ?? 'CHECKING'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Database className="w-4 h-4 text-[#1d4ed8]" />
                      <span>Investigation Store</span>
                    </div>
                    <span className="font-mono font-bold text-[#1d4ed8]">
                      {health?.database ?? 'OPERATIONAL'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Server className="w-4 h-4 text-[#1d4ed8]" />
                      <span>REST API Gateway</span>
                    </div>
                    <span className="font-mono font-bold text-[#1d4ed8]">
                      {health?.apiGateway ?? 'OPERATIONAL'}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Shield className="w-4 h-4 text-[#1d4ed8]" />
                      <span>Active Detection Model</span>
                    </div>
                    <span className="font-mono text-[#0f172a] font-medium">
                      {health?.modelName ?? 'gemini-3.5-flash-lite'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-200/15 flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
                <span>RECORDS: {health?.totalPersistedScans ?? scans.length}</span>
                {demoCount === 0 && (
                  <button
                    type="button"
                    disabled={datasetBusy}
                    onClick={handleResetDemo}
                    className="text-[#1d4ed8] hover:underline font-bold uppercase"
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
