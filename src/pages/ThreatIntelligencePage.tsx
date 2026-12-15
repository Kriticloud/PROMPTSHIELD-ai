import React, { useMemo, useState } from 'react';
import { Radar, Search, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  THREAT_CATEGORY_LABELS,
  type RiskLevel,
  type ScanRecord,
  type ThreatCategory,
} from '../shared/security';
import { DecisionTag, RiskLevelLabel } from '../components/RiskVisuals';
import type { NavRoute } from '../components/Sidebar';

interface ThreatIntelligencePageProps {
  scans: ScanRecord[];
  onInspectScan: (scan: ScanRecord) => void;
  onNavigate: (route: NavRoute) => void;
}

export function ThreatIntelligencePage({
  scans,
  onInspectScan,
  onNavigate,
}: ThreatIntelligencePageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ThreatCategory>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskLevel>('ALL');

  const threatScans = useMemo(
    () =>
      scans.filter(
        (s) => s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW',
      ),
    [scans],
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      ThreatCategory,
      { count: number; totalRisk: number; blocked: number }
    >();
    for (const s of threatScans) {
      const cat = s.analysis.classification;
      const prev = map.get(cat) ?? { count: 0, totalRisk: 0, blocked: 0 };
      map.set(cat, {
        count: prev.count + 1,
        totalRisk: prev.totalRisk + s.analysis.riskScore,
        blocked: prev.blocked + (s.analysis.decision === 'BLOCK' ? 1 : 0),
      });
    }
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        label: THREAT_CATEGORY_LABELS[category] ?? category,
        count: stats.count,
        avgRisk: Math.round(stats.totalRisk / stats.count),
        blocked: stats.blocked,
      }))
      .sort((a, b) => b.count - a.count);
  }, [threatScans]);

  const severityDistribution = useMemo(() => {
    const counts: Record<RiskLevel, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const s of scans) {
      counts[s.analysis.riskLevel] += 1;
    }
    return [
      { level: 'HIGH', label: 'High (70–100)', count: counts.HIGH, color: '#DC2626' },
      { level: 'MEDIUM', label: 'Medium (30–69)', count: counts.MEDIUM, color: '#D97706' },
      { level: 'LOW', label: 'Low (0–29)', count: counts.LOW, color: '#16A34A' },
    ];
  }, [scans]);

  const topPatterns = useMemo(() => {
    const map = new Map<
      string,
      { text: string; category: string; severity: RiskLevel; count: number; lastScan: ScanRecord }
    >();
    for (const s of threatScans) {
      for (const p of s.analysis.detectedPatterns) {
        const key = `${p.category}::${p.text.toLowerCase()}`;
        const existing = map.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(key, {
            text: p.text,
            category: p.category,
            severity: p.severity,
            count: 1,
            lastScan: s,
          });
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [threatScans]);

  const filteredThreats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threatScans.filter((s) => {
      if (categoryFilter !== 'ALL' && s.analysis.classification !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && s.analysis.riskLevel !== severityFilter) return false;
      if (q) {
        const matches =
          s.id.toLowerCase().includes(q) ||
          s.prompt.toLowerCase().includes(q) ||
          s.analysis.classification.toLowerCase().includes(q) ||
          s.analysis.explanation.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [threatScans, search, categoryFilter, severityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B192C]">
            Threat Intelligence
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Attack pattern taxonomy, severity breakdown, and signature frequency aggregated from actual scans.
          </p>
        </div>
      </div>

      {threatScans.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-3">
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-[#0B192C]">
            <Radar className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-[#0B192C]">
            No Threat Signatures Recorded
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Run adversarial prompts through the AI Threat Scanner to populate threat intelligence
            distributions and attack pattern telemetry.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
          >
            <span>Open AI Threat Scanner</span>
          </button>
        </div>
      ) : (
        <>
          {/* Category & Severity Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#0B192C]">
                  Threat Category Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Incident volume and mean risk score by adversarial class
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {categoryBreakdown.map((item) => (
                  <div key={item.category} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#0B192C]">{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {item.count} event{item.count === 1 ? '' : 's'} · Avg Risk {item.avgRisk}/100
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((item.count / threatScans.length) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#0B192C]">
                  Severity Distribution (All Scans)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Volume across LOW, MEDIUM, and HIGH risk thresholds
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#475569' }}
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
                    <Bar dataKey="count" name="Scans" radius={[4, 4, 0, 0]}>
                      {severityDistribution.map((entry) => (
                        <Cell key={entry.level} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Most Frequently Detected Attack Patterns */}
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-[#0B192C]">
                Most Frequently Detected Attack Patterns
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any detected instruction pattern to inspect the originating investigation
              </p>
            </div>

            {topPatterns.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No individual substring patterns extracted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topPatterns.map((pattern, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onInspectScan(pattern.lastScan)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#0B192C]">
                          {pattern.category}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <RiskLevelLabel level={pattern.severity} />
                      </div>
                      <div className="font-mono text-xs text-red-900 bg-red-50/70 px-2.5 py-1 rounded inline-block max-w-full truncate">
                        &ldquo;{pattern.text}&rdquo;
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 text-xs">
                      <span className="font-mono tabular-nums text-slate-600">
                        {pattern.count} match{pattern.count === 1 ? '' : 'es'}
                      </span>
                      <span className="text-[#2563EB] font-medium">Inspect</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Searchable Threat Detections */}
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0B192C]">
                  Threat Detection Feed
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Filter detected threats and click any entry to open full forensic details
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Search threats"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search pattern or prompt..."
                    className="pl-8 pr-3 py-1.5 rounded-md border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <select
                  aria-label="Filter by threat category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'ALL' | ThreatCategory)
                  }
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="ALL">All Categories</option>
                  {categoryBreakdown.map((c) => (
                    <option key={c.category} value={c.category}>
                      {c.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by severity"
                  value={severityFilter}
                  onChange={(e) =>
                    setSeverityFilter(e.target.value as 'ALL' | RiskLevel)
                  }
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="ALL">All Severities</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>

            {filteredThreats.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No threat events match your current search or filter criteria.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredThreats.map((threat) => (
                  <button
                    key={threat.id}
                    type="button"
                    onClick={() => onInspectScan(threat)}
                    className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#0B192C]">
                            {THREAT_CATEGORY_LABELS[threat.analysis.classification]}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-500">{threat.id}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">{threat.applicationId}</span>
                        </div>
                        <p className="text-xs text-slate-700 line-clamp-1 font-mono">
                          {threat.prompt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#0B192C]">
                        Risk {threat.analysis.riskScore}/100
                      </span>
                      <DecisionTag decision={threat.analysis.decision} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
