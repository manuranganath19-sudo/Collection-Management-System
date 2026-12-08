import React, { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  formatter?: (n: number) => string;
}

export function AnimatedNumber({ value, formatter }: AnimatedNumberProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      return;
    }
    const duration = 380;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + diff * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <span className="tabular-nums">{formatter ? formatter(display) : Math.round(display).toLocaleString('en-IN')}</span>;
}

interface KpiCardProps {
  label: string;
  value: number;
  formatter?: (n: number) => string;
  subtext?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}

export function KpiCard({ label, value, formatter, subtext, tone = 'default', onClick }: KpiCardProps) {
  const valueToneClass =
    tone === 'primary'
      ? 'text-[#0052CC] dark:text-blue-400'
      : tone === 'success'
      ? 'text-[#36B37E] dark:text-emerald-400'
      : tone === 'warning'
      ? 'text-[#D97706] dark:text-amber-400'
      : tone === 'danger'
      ? 'text-[#DE350B] dark:text-red-400'
      : 'text-slate-900 dark:text-slate-100';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-lg px-4 py-3.5 transition-colors ${
        onClick ? 'hover:border-[#0052CC]/50 dark:hover:border-blue-500/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0052CC]' : ''
      }`}
    >
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</div>
      <div className={`mt-1.5 text-xl font-bold font-mono tracking-tight ${valueToneClass}`}>
        <AnimatedNumber value={value} formatter={formatter} />
      </div>
      {subtext && <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtext}</div>}
    </Tag>
  );
}

export function StatusText({
  label,
  tone,
}: {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
  const cls =
    tone === 'success'
      ? 'text-[#006644] dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
      : tone === 'warning'
      ? 'text-[#974F0C] dark:text-amber-400 bg-amber-50/80 dark:bg-amber-950/50'
      : tone === 'danger'
      ? 'text-[#BF2600] dark:text-red-400 bg-red-50/80 dark:bg-red-950/50'
      : tone === 'info'
      ? 'text-[#0052CC] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/50'
      : 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800';

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}
