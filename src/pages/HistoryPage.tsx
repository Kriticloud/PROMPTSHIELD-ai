import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  History,
  Search,
  Trash2,
} from 'lucide-react';
import {
  THREAT_CATEGORY_LABELS,
  VALID_THREAT_CATEGORIES,
  type RiskLevel,
  type ScanRecord,
  type SecurityDecision,
  type ThreatCategory,
} from '../shared/security';
import { DecisionTag, RiskLevelLabel } from '../components/RiskVisuals';
import type { NavRoute } from '../components/Sidebar';

interface HistoryPageProps {
  scans: ScanRecord[];
  onInspectScan: (scan: ScanRecord) => void;
  onDeleteScan: (id: string) => Promise<void>;
  onNavigate: (route: NavRoute) => void;
}

const PAGE_SIZE = 8;

export function HistoryPage({
  scans,
  onInspectScan,
  onDeleteScan,
  onNavigate,
}: HistoryPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ThreatCategory>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | SecurityDecision>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'risk_desc'>('newest');
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scans.filter((s) => {
      if (categoryFilter !== 'ALL' && s.analysis.classification !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && s.analysis.riskLevel !== severityFilter) return false;
      if (decisionFilter !== 'ALL' && s.analysis.decision !== decisionFilter) return false;
      if (q) {
        const hit =
          s.id.toLowerCase().includes(q) ||
          s.prompt.toLowerCase().includes(q) ||
          s.applicationId.toLowerCase().includes(q) ||
          s.analysis.classification.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      }
      if (sortBy === 'risk_desc') {
        return b.analysis.riskScore - a.analysis.riskScore;
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [scans, search, categoryFilter, severityFilter, decisionFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await onDeleteScan(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-3 border-b border-[#d4af6a]/20">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight">
            Investigation History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Audit trail of all analyzed prompts, risk classifications, and enforced security policies.
          </p>
        </div>
        <div className="text-xs text-[#e5c787] font-mono font-medium tabular-nums">
          {filtered.length} of {scans.length} records
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="ps-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search investigations"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, prompt text, or application..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#273a5a] bg-[#070d18] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af6a]/70"
          />
        </div>

        <select
          aria-label="Filter by attack category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as 'ALL' | ThreatCategory);
            setPage(1);
          }}
          className="rounded-lg border border-[#273a5a] bg-[#070d18] px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
        >
          <option value="ALL">All Categories</option>
          {VALID_THREAT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {THREAT_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by severity and decision"
          value={`${severityFilter}:${decisionFilter}`}
          onChange={(e) => {
            const [sev, dec] = e.target.value.split(':');
            setSeverityFilter(sev as 'ALL' | RiskLevel);
            setDecisionFilter(dec as 'ALL' | SecurityDecision);
            setPage(1);
          }}
          className="rounded-lg border border-[#273a5a] bg-[#070d18] px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
        >
          <option value="ALL:ALL">All Severities &amp; Decisions</option>
          <option value="HIGH:ALL">Severity: High</option>
          <option value="MEDIUM:ALL">Severity: Medium</option>
          <option value="LOW:ALL">Severity: Low</option>
          <option value="ALL:BLOCK">Decision: BLOCK</option>
          <option value="ALL:REVIEW">Decision: REVIEW</option>
          <option value="ALL:ALLOW">Decision: ALLOW</option>
        </select>

        <select
          aria-label="Sort order"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'risk_desc')}
          className="rounded-lg border border-[#273a5a] bg-[#070d18] px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="oldest">Sort: Oldest First</option>
          <option value="risk_desc">Sort: Highest Risk Score</option>
        </select>
      </div>

      {/* Table */}
      <div className="ps-card rounded-xl overflow-hidden">
        {scans.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto w-11 h-11 rounded-xl bg-[#13213a] border border-[#d4af6a]/35 flex items-center justify-center text-[#e5c787]">
              <History className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-semibold text-slate-100">
              No Investigation Records Stored
            </h2>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Every prompt evaluated via the Threat Scanner or REST API will appear here automatically.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="ps-btn-primary px-4 py-2 text-xs"
            >
              Scan a Prompt
            </button>
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No records match your active search or filter criteria.
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-[#18263e]">
              {paginated.map((scan) => (
                <div key={scan.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="font-mono min-w-0">
                      <div className="font-semibold text-[#e5c787]">{scan.id}</div>
                      <div className="text-[11px] text-slate-400 break-words">
                        {scan.applicationId}
                        {scan.isDemo ? ' · Demo' : ''}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(scan.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <p className="font-mono text-slate-300 leading-relaxed whitespace-normal break-words">
                    {scan.prompt}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <DecisionTag decision={scan.analysis.decision} />
                      <span className="font-semibold text-slate-100 break-words">
                        {THREAT_CATEGORY_LABELS[scan.analysis.classification] ??
                          scan.analysis.classification}
                      </span>
                      <RiskLevelLabel level={scan.analysis.riskLevel} />
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-100">
                      {scan.analysis.riskScore}/100
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-4 pt-1 border-t border-[#18263e]/60">
                    <button
                      type="button"
                      onClick={() => onInspectScan(scan)}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === scan.id}
                      onClick={(e) => handleDelete(e, scan.id)}
                      aria-label={`Delete investigation ${scan.id}`}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-[#1d2c46] bg-[#09111f] text-xs font-semibold text-slate-400">
                    <th className="py-3 px-3 lg:px-4 whitespace-nowrap">Investigation ID</th>
                    <th className="py-3 px-3 lg:px-4">Submitted Prompt</th>
                    <th className="py-3 px-3 lg:px-4">Classification</th>
                    <th className="py-3 px-3 lg:px-4 text-right whitespace-nowrap">Risk Score</th>
                    <th className="py-3 px-3 lg:px-4 whitespace-nowrap">Decision</th>
                    <th className="py-3 px-3 lg:px-4 whitespace-nowrap">Timestamp</th>
                    <th className="py-3 px-3 lg:px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18263e] text-xs">
                  {paginated.map((scan) => (
                    <tr
                      key={scan.id}
                      className="hover:bg-[#121f36] transition-colors"
                    >
                      <td className="py-3 px-3 lg:px-4 font-mono whitespace-nowrap align-top">
                        <div className="font-semibold text-[#e5c787]">{scan.id}</div>
                        <div className="text-[11px] text-slate-400">
                          {scan.applicationId}
                          {scan.isDemo ? ' · Demo' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 lg:px-4 min-w-[220px] max-w-[380px] align-top">
                        <div className="font-mono text-slate-300 whitespace-normal break-words leading-relaxed">
                          {scan.prompt}
                        </div>
                      </td>
                      <td className="py-3 px-3 lg:px-4 min-w-[140px] whitespace-normal break-words align-top">
                        <div className="font-semibold text-slate-100 mb-0.5">
                          {THREAT_CATEGORY_LABELS[scan.analysis.classification] ??
                            scan.analysis.classification}
                        </div>
                        <RiskLevelLabel level={scan.analysis.riskLevel} />
                      </td>
                      <td className="py-3 px-3 lg:px-4 text-right font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap align-top">
                        {scan.analysis.riskScore}/100
                      </td>
                      <td className="py-3 px-3 lg:px-4 whitespace-nowrap align-top">
                        <DecisionTag decision={scan.analysis.decision} />
                      </td>
                      <td className="py-3 px-3 lg:px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap align-top">
                        {new Date(scan.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3 lg:px-4 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onInspectScan(scan)}
                            className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline cursor-pointer"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === scan.id}
                            onClick={(e) => handleDelete(e, scan.id)}
                            aria-label={`Delete investigation ${scan.id}`}
                            className="text-slate-500 hover:text-red-400 transition-colors disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-[#1d2c46] bg-[#09111f] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-mono tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="ps-btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="ps-btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
