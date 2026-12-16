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
      { level: 'HIGH', label: 'High (70–100)', count: counts.HIGH, color: '#ef4444' },
      { level: 'MEDIUM', label: 'Medium (30–69)', count: counts.MEDIUM, color: '#f59e0b' },
      { level: 'LOW', label: 'Low (0–29)', count: counts.LOW, color: '#10b981' },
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
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-2 border-b border-slate-200/15">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
            SECTOR 03 // ADVERSARIAL TAXONOMY
          </div>
          <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
            Threat <span className="text-[#1d4ed8]">Intelligence</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Attack pattern taxonomy, severity breakdown, and signature frequency aggregated from actual scans.
          </p>
        </div>
      </div>

      {threatScans.length === 0 ? (
        <div className="hud-panel chamfer-md p-10 text-center space-y-3">
          <div className="mx-auto w-12 h-12 chamfer-sm bg-[#1d4ed8]/15 border border-slate-200/40 flex items-center justify-center text-[#1d4ed8]">
            <Radar className="w-6 h-6" />
          </div>
          <h2 className="text-base font-mono uppercase tracking-wider font-bold text-[#0f172a]">
            No Threat Signatures Recorded
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Run adversarial prompts through the AI Threat Scanner to populate threat intelligence
            distributions and attack pattern telemetry.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="btn-doom px-4 py-2 text-xs"
          >
            <span>Open AI Threat Scanner</span>
          </button>
        </div>
      ) : (
        <>
          {/* Category & Severity Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 hud-panel rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Threat Category Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Incident volume and mean risk score by adversarial class
                </p>
              </div>
              <div className="divide-y divide-[#f59e0b]/10">
                {categoryBreakdown.map((item) => (
                  <div key={item.category} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#0f172a]">{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {item.count} event{item.count === 1 ? '' : 's'} · Avg Risk{' '}
                          <span className="text-[#1d4ed8]">{item.avgRisk}/100</span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-sm bg-[#f4f6f9] border border-slate-200/15 overflow-hidden">
                        <div
                          className="h-full bg-[#1d4ed8] rounded-sm shadow-sm"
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

            <div className="lg:col-span-5 hud-panel rounded-lg p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Severity Distribution (All Scans)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Volume across LOW, MEDIUM, and HIGH risk thresholds
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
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
                    <Bar dataKey="count" name="Scans" radius={[3, 3, 0, 0]}>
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
          <div className="hud-panel rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/15 bg-slate-50/80">
              <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                Most Frequently Detected Attack Patterns
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any detected instruction pattern to inspect the originating investigation
              </p>
            </div>

            {topPatterns.length === 0 ? (
              <div className="p-6 text-xs font-mono text-slate-500">
                No individual substring patterns extracted yet.
              </div>
            ) : (
              <div className="divide-y divide-[#f59e0b]/10">
                {topPatterns.map((pattern, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onInspectScan(pattern.lastScan)}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#1d4ed8]/[0.05] transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0f172a]">
                          {pattern.category}
                        </span>
                        <span className="text-[#1d4ed8]/30" aria-hidden="true">
                          ·
                        </span>
                        <RiskLevelLabel level={pattern.severity} />
                      </div>
                      <div className="font-mono text-xs text-red-900 bg-[#ef4444]/15 border border-[#ef4444]/30 px-2.5 py-1 rounded inline-block max-w-full truncate">
                        &ldquo;{pattern.text}&rdquo;
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 text-xs font-mono">
                      <span className="tabular-nums text-slate-500">
                        {pattern.count} match{pattern.count === 1 ? '' : 'es'}
                      </span>
                      <span className="text-[#1d4ed8] font-bold uppercase">Inspect →</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Searchable Threat Detections */}
          <div className="hud-panel rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/15 bg-slate-50/80 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Threat Detection Feed
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Filter detected threats and click any entry to open full forensic details
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Search threats"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search pattern or prompt..."
                    className="pl-8 pr-3 py-1.5 rounded border border-slate-200/25 bg-[#f4f6f9] text-xs font-mono text-[#0f172a] placeholder:text-slate-500/60 focus:outline-none focus:border-slate-200"
                  />
                </div>

                <select
                  aria-label="Filter by threat category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'ALL' | ThreatCategory)
                  }
                  className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-1.5 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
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
                  className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-1.5 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
                >
                  <option value="ALL">All Severities</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>

            {filteredThreats.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-slate-500">
                No threat events match your current search or filter criteria.
              </div>
            ) : (
              <div className="divide-y divide-[#f59e0b]/10">
                {filteredThreats.map((threat) => (
                  <button
                    key={threat.id}
                    type="button"
                    onClick={() => onInspectScan(threat)}
                    className="w-full text-left px-5 py-4 hover:bg-[#1d4ed8]/[0.05] transition-colors flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-[#ef4444] shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#0f172a]">
                            {THREAT_CATEGORY_LABELS[threat.analysis.classification]}
                          </span>
                          <span className="text-[#1d4ed8]/30" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-[#1d4ed8]">{threat.id}</span>
                          <span className="text-[#1d4ed8]/30" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-500">{threat.applicationId}</span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1 font-mono">
                          {threat.prompt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono tabular-nums text-xs font-bold text-[#0f172a]">
                        RISK {threat.analysis.riskScore}/100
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
