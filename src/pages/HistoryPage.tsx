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
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-2 border-b border-slate-200/15">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
            SECTOR 04 // FORENSIC ARCHIVE
          </div>
          <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
            Investigation <span className="text-[#1d4ed8]">History</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Audit trail of all analyzed prompts, risk classifications, and enforced security policies.
          </p>
        </div>
        <div className="text-xs text-[#1d4ed8] font-mono tabular-nums">
          {filtered.length} OF {scans.length} RECORDS
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="hud-panel rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search investigations"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, prompt text, or application..."
            className="w-full pl-8 pr-3 py-2 rounded border border-slate-200/25 bg-[#f4f6f9] text-xs font-mono text-[#0f172a] placeholder:text-slate-500/60 focus:outline-none focus:border-slate-200"
          />
        </div>

        <select
          aria-label="Filter by attack category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as 'ALL' | ThreatCategory);
            setPage(1);
          }}
          className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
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
          className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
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
          className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="oldest">Sort: Oldest First</option>
          <option value="risk_desc">Sort: Highest Risk Score</option>
        </select>
      </div>

      {/* Table */}
      <div className="hud-panel rounded-lg overflow-hidden">
        {scans.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto w-11 h-11 chamfer-sm bg-[#1d4ed8]/15 border border-slate-200/40 flex items-center justify-center text-[#1d4ed8]">
              <History className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              No Investigation Records Stored
            </h2>
            <p className="text-xs text-slate-600 max-w-sm mx-auto">
              Every prompt evaluated via the Threat Scanner or REST API will appear here automatically.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="btn-doom px-4 py-2 text-xs"
            >
              Scan a Prompt
            </button>
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-10 text-center text-xs font-mono text-slate-500">
            No records match your active search or filter criteria.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/15 bg-slate-100 text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500">
                    <th className="py-3 px-4">Investigation ID</th>
                    <th className="py-3 px-4">Submitted Prompt</th>
                    <th className="py-3 px-4">Classification</th>
                    <th className="py-3 px-4 text-right">Risk Score</th>
                    <th className="py-3 px-4">Decision</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f59e0b]/10 text-xs">
                  {paginated.map((scan) => (
                    <tr
                      key={scan.id}
                      className="hover:bg-[#1d4ed8]/[0.04] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        <div className="font-bold text-[#1d4ed8]">{scan.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {scan.applicationId}
                          {scan.isDemo ? ' · Demo' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[300px]">
                        <div className="font-mono text-slate-700 truncate">{scan.prompt}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#0f172a] mb-0.5">
                          {THREAT_CATEGORY_LABELS[scan.analysis.classification] ??
                            scan.analysis.classification}
                        </div>
                        <RiskLevelLabel level={scan.analysis.riskLevel} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0f172a] whitespace-nowrap">
                        {scan.analysis.riskScore}/100
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <DecisionTag decision={scan.analysis.decision} />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(scan.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onInspectScan(scan)}
                            className="font-mono uppercase text-xs font-bold text-[#1d4ed8] hover:underline"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === scan.id}
                            onClick={(e) => handleDelete(e, scan.id)}
                            aria-label={`Delete investigation ${scan.id}`}
                            className="text-slate-500 hover:text-[#dc2626] transition-colors disabled:opacity-40"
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

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-slate-200/15 bg-slate-100 flex items-center justify-between text-xs font-mono text-slate-500">
              <span className="tabular-nums">
                PAGE {safePage} OF {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200/25 bg-white text-[#0f172a] hover:border-slate-200 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200/25 bg-white text-[#0f172a] hover:border-slate-200 disabled:opacity-40"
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
