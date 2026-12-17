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
  const padding = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  if (decision === 'BLOCK') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md font-mono font-semibold tracking-wide whitespace-nowrap shrink-0 bg-red-500/15 text-red-300 border border-red-500/35 ${padding}`}
      >
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>BLOCK</span>
      </span>
    );
  }
  if (decision === 'REVIEW') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md font-mono font-semibold tracking-wide whitespace-nowrap shrink-0 bg-amber-500/15 text-amber-300 border border-amber-500/35 ${padding}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>REVIEW</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-mono font-semibold tracking-wide whitespace-nowrap shrink-0 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 ${padding}`}
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>ALLOW</span>
    </span>
  );
}

export function RiskLevelLabel({ level }: { level: RiskLevel }) {
  if (level === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-400 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>High Risk</span>
      </span>
    );
  }
  if (level === 'MEDIUM') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 whitespace-nowrap">
        <ShieldQuestion className="w-3.5 h-3.5 shrink-0" />
        <span>Medium Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap">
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
    riskLevel === 'HIGH' ? '#f87171' : riskLevel === 'MEDIUM' ? '#fbbf24' : '#34d399';
  const trackColor = '#1b2942';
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
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-mono font-bold tabular-nums text-slate-100 leading-none">
            {clamped}
          </span>
          <span className="text-[11px] font-mono text-slate-400 mt-0.5">/ 100</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="font-medium">Risk Threshold Scale</span>
          <RiskLevelLabel level={riskLevel} />
        </div>
        <div className="h-2 w-full rounded-full bg-[#070d18] border border-[#1f2f4b] overflow-hidden flex">
          <div
            className="h-full bg-emerald-500"
            style={{ width: `${mediumThreshold}%` }}
            title={`Low: 0-${mediumThreshold - 1}`}
          />
          <div
            className="h-full bg-amber-400"
            style={{ width: `${highThreshold - mediumThreshold}%` }}
            title={`Medium: ${mediumThreshold}-${highThreshold - 1}`}
          />
          <div
            className="h-full bg-red-500"
            style={{ width: `${100 - highThreshold}%` }}
            title={`High: ${highThreshold}-100`}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
          <span>0 Safe</span>
          <span>{mediumThreshold} Review</span>
          <span>{highThreshold} Block</span>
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
    <div className="rounded-lg border border-[#22334f] bg-[#080f1c] p-4 font-mono text-[13px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
      {segments.map((seg, idx) => {
        if (!seg.pattern) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        const isHigh = seg.pattern.severity === 'HIGH';
        const highlightCls = isHigh
          ? 'bg-red-500/20 text-red-200 border-b-2 border-red-400 px-1 py-0.5 rounded-t'
          : 'bg-amber-500/20 text-amber-200 border-b-2 border-amber-400 px-1 py-0.5 rounded-t';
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
