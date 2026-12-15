import {
  THREAT_CATEGORY_LABELS,
  computeDashboardMetrics,
  type RiskLevel,
  type ScanRecord,
  type SecurityDecision,
  type ThreatCategory,
} from '../src/shared/security.ts';
import type { PromptShieldStore } from './store.ts';

export interface InvestigationQuery {
  q?: string;
  category?: string;
  severity?: string;
  decision?: string;
  source?: string;
  isDemo?: string;
  from?: string;
  to?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export function queryInvestigations(store: PromptShieldStore, query: InvestigationQuery) {
  const all = store.getScans();
  const search = (query.q || '').trim().toLowerCase();
  const category = (query.category || 'ALL').toUpperCase();
  const severity = (query.severity || 'ALL').toUpperCase();
  const decision = (query.decision || 'ALL').toUpperCase();
  const source = (query.source || 'all').toLowerCase();
  const fromMs = query.from ? Date.parse(query.from) : Number.NaN;
  const toMs = query.to ? Date.parse(query.to) : Number.NaN;

  const filtered = all.filter((s) => {
    if (category !== 'ALL' && s.analysis.classification !== category) return false;
    if (severity !== 'ALL' && s.analysis.riskLevel !== severity) return false;
    if (decision !== 'ALL' && s.analysis.decision !== decision) return false;
    if (source !== 'all' && s.source !== source) return false;
    if (query.isDemo === 'true' && !s.isDemo) return false;
    if (query.isDemo === 'false' && s.isDemo) return false;

    const ts = Date.parse(s.timestamp);
    if (Number.isFinite(fromMs) && ts < fromMs) return false;
    if (Number.isFinite(toMs) && ts > toMs) return false;

    if (search) {
      const hit =
        s.id.toLowerCase().includes(search) ||
        s.prompt.toLowerCase().includes(search) ||
        s.applicationId.toLowerCase().includes(search) ||
        s.analysis.classification.toLowerCase().includes(search) ||
        s.analysis.explanation.toLowerCase().includes(search);
      if (!hit) return false;
    }
    return true;
  });

  const sort = (query.sort || 'newest').toLowerCase();
  filtered.sort((a, b) => {
    if (sort === 'oldest') {
      return Date.parse(a.timestamp) - Date.parse(b.timestamp);
    }
    if (sort === 'risk_desc') {
      return b.analysis.riskScore - a.analysis.riskScore;
    }
    if (sort === 'risk_asc') {
      return a.analysis.riskScore - b.analysis.riskScore;
    }
    return Date.parse(b.timestamp) - Date.parse(a.timestamp);
  });

  const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, Number(query.page) || 1));
  const offset = (page - 1) * limit;
  const items = filtered.slice(offset, offset + limit);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    counts: {
      totalAll: all.length,
      demoCount: all.filter((s) => s.isDemo).length,
      liveCount: all.filter((s) => !s.isDemo).length,
    },
  };
}

export function getThreatIntelligenceOverview(store: PromptShieldStore, includeDemo = true) {
  const all = store.getScans();
  const scoped = includeDemo ? all : all.filter((s) => !s.isDemo);
  const threats = scoped.filter(
    (s) => s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW',
  );

  const patternMap = new Map<
    string,
    {
      text: string;
      category: string;
      severity: RiskLevel;
      count: number;
      lastSeen: string;
      investigationId: string;
    }
  >();

  for (const t of threats) {
    for (const p of t.analysis.detectedPatterns) {
      const key = `${p.category}::${p.text.toLowerCase()}`;
      const existing = patternMap.get(key);
      if (existing) {
        existing.count += 1;
        if (Date.parse(t.timestamp) > Date.parse(existing.lastSeen)) {
          existing.lastSeen = t.timestamp;
          existing.investigationId = t.id;
        }
      } else {
        patternMap.set(key, {
          text: p.text,
          category: p.category,
          severity: p.severity,
          count: 1,
          lastSeen: t.timestamp,
          investigationId: t.id,
        });
      }
    }
  }

  return {
    totalEvaluated: scoped.length,
    threatCount: threats.length,
    demoIncluded: includeDemo,
    split: {
      demoThreats: all.filter(
        (s) => s.isDemo && (s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW'),
      ).length,
      liveThreats: all.filter(
        (s) => !s.isDemo && (s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW'),
      ).length,
    },
    threats,
    topPatterns: Array.from(patternMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15),
  };
}

export function getThreatCategoryBreakdown(store: PromptShieldStore, includeDemo = true) {
  const scoped = includeDemo
    ? store.getScans()
    : store.getScans().filter((s) => !s.isDemo);
  const threats = scoped.filter(
    (s) => s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW',
  );

  const map = new Map<
    ThreatCategory,
    { count: number; totalRisk: number; blocked: number; reviewed: number; demoCount: number; liveCount: number }
  >();

  for (const s of threats) {
    const cat = s.analysis.classification;
    const prev = map.get(cat) ?? {
      count: 0,
      totalRisk: 0,
      blocked: 0,
      reviewed: 0,
      demoCount: 0,
      liveCount: 0,
    };
    prev.count += 1;
    prev.totalRisk += s.analysis.riskScore;
    if (s.analysis.decision === 'BLOCK') prev.blocked += 1;
    if (s.analysis.decision === 'REVIEW') prev.reviewed += 1;
    if (s.isDemo) prev.demoCount += 1;
    else prev.liveCount += 1;
    map.set(cat, prev);
  }

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      label: THREAT_CATEGORY_LABELS[category] ?? category,
      count: stats.count,
      percentage: threats.length > 0 ? Math.round((stats.count / threats.length) * 100) : 0,
      avgRiskScore: stats.count > 0 ? Math.round(stats.totalRisk / stats.count) : 0,
      blockedCount: stats.blocked,
      reviewedCount: stats.reviewed,
      demoCount: stats.demoCount,
      liveCount: stats.liveCount,
    }))
    .sort((a, b) => b.count - a.count);
}

export function getThreatTrends(
  store: PromptShieldStore,
  range: '24h' | '7d' | '30d' = '7d',
  includeDemo = true,
) {
  const scans: ScanRecord[] = includeDemo
    ? store.getScans()
    : store.getScans().filter((s) => !s.isDemo);
  const metrics = computeDashboardMetrics(scans, range);
  return {
    range,
    includeDemo,
    ...metrics,
  };
}

export function getAnalyticsOverview(
  store: PromptShieldStore,
  range: '24h' | '7d' | '30d' = '7d',
) {
  const scans = store.getScans();
  const dashboard = computeDashboardMetrics(scans, range);
  const liveScans = scans.filter((s) => !s.isDemo);
  const demoScans = scans.filter((s) => s.isDemo);

  const decisionCounts: Record<SecurityDecision, number> = {
    ALLOW: 0,
    REVIEW: 0,
    BLOCK: 0,
  };
  for (const s of scans) {
    decisionCounts[s.analysis.decision] += 1;
  }

  return {
    range,
    ...dashboard,
    decisions: decisionCounts,
    datasetSplit: {
      total: scans.length,
      demo: demoScans.length,
      live: liveScans.length,
    },
    latestEvaluation: store.getEvaluations()[0] ?? null,
  };
}
