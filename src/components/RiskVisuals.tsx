import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import {
  highlightPromptSegments,
  type DetectedPattern,
  type RiskLevel,
  type SecurityDecision,
} from '../shared/security';

export function DecisionTag({
  decision,
  size = 'sm',
}: {
  decision: SecurityDecision;
  size?: 'sm' | 'md';
}) {
  const padding = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[10px]';

  if (decision === 'BLOCK') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono font-bold tracking-[0.12em] uppercase whitespace-nowrap shrink-0 bg-red-50 text-red-700 border border-red-200 chamfer-sm ${padding}`}
      >
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>BLOCK</span>
      </span>
    );
  }
  if (decision === 'REVIEW') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono font-bold tracking-[0.12em] uppercase whitespace-nowrap shrink-0 bg-amber-50 text-amber-800 border border-amber-200 chamfer-sm ${padding}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>REVIEW</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-bold tracking-[0.12em] uppercase whitespace-nowrap shrink-0 bg-emerald-50 text-emerald-700 border border-emerald-200 chamfer-sm ${padding}`}
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>ALLOW</span>
    </span>
  );
}

export function RiskLevelLabel({ level }: { level: RiskLevel }) {
  if (level === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider text-[#dc2626] whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>High Risk</span>
      </span>
    );
  }
  if (level === 'MEDIUM') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider text-[#b45309] whitespace-nowrap">
        <ShieldQuestion className="w-3.5 h-3.5 shrink-0" />
        <span>Medium Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span>Low Risk</span>
    </span>
  );
}

export function RiskScoreGauge({
  score,
  riskLevel,
  mediumThreshold = 30,
  highThreshold = 70,
}: {
  score: number;
  riskLevel: RiskLevel;
  mediumThreshold?: number;
  highThreshold?: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeColor =
    riskLevel === 'HIGH' ? '#ef4444' : riskLevel === 'MEDIUM' ? '#f59e0b' : '#10b981';
  const trackColor = 'rgba(148, 163, 184, 0.16)';
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-5">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="square"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ filter: `drop-shadow(0 0 6px ${strokeColor})` }}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-mono font-bold tabular-nums text-[#0f172a] leading-none">
            {clamped}
          </span>
          <span className="text-[10px] font-mono text-slate-500 mt-0.5">/ 100</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
          <span className="uppercase tracking-wider">Risk Threshold Scale</span>
          <RiskLevelLabel level={riskLevel} />
        </div>
        <div className="h-2 w-full rounded-sm bg-[#f4f6f9] border border-slate-700/60 overflow-hidden flex">
          <div
            className="h-full bg-emerald-500/80"
            style={{ width: `${mediumThreshold}%` }}
            title={`Low: 0-${mediumThreshold - 1}`}
          />
          <div
            className="h-full bg-amber-500/85"
            style={{ width: `${highThreshold - mediumThreshold}%` }}
            title={`Medium: ${mediumThreshold}-${highThreshold - 1}`}
          />
          <div
            className="h-full bg-[#ef4444]/90"
            style={{ width: `${100 - highThreshold}%` }}
            title={`High: ${highThreshold}-100`}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
          <span>0 SAFE</span>
          <span>{mediumThreshold} REVIEW</span>
          <span>{highThreshold} BLOCK</span>
          <span>100</span>
        </div>
      </div>
    </div>
  );
}

export function HighlightedPromptBox({
  prompt,
  patterns,
  onSelectPattern,
}: {
  prompt: string;
  patterns: DetectedPattern[];
  onSelectPattern?: (pattern: DetectedPattern) => void;
}) {
  const segments = highlightPromptSegments(prompt, patterns);

  return (
    <div className="rounded border border-slate-200/20 bg-[#f4f6f9]/90 p-4 font-mono text-[13px] leading-relaxed text-[#0f172a] whitespace-pre-wrap break-words">
      {segments.map((seg, idx) => {
        if (!seg.pattern) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        const isHigh = seg.pattern.severity === 'HIGH';
        const highlightCls = isHigh
          ? 'bg-red-100 text-red-950 border-b-2 border-red-600 px-1 py-0.5 rounded-t'
          : 'bg-amber-100 text-amber-950 border-b-2 border-amber-600 px-1 py-0.5 rounded-t';
        return (
          <mark
            key={idx}
            title={`${seg.pattern.category}: ${seg.pattern.explanation}`}
            onClick={() => onSelectPattern?.(seg.pattern!)}
            className={`${highlightCls} ${onSelectPattern ? 'cursor-pointer hover:opacity-85' : ''}`}
          >
            {seg.text}
          </mark>
        );
      })}
    </div>
  );
}
