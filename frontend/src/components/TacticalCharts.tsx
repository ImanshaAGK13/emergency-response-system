import { useId } from 'react';

export function MiniSparkline({
  values,
  color = '#EF4444',
  height = 28,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const gradId = useId();
  const safe = values.length >= 2 ? values : [1, 1];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = Math.max(1, max - min);
  const width = 100;
  const pts = safe.map((v, idx) => {
    const x = (idx / (safe.length - 1)) * width;
    const y = height - 4 - ((v - min) / range) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lineD = `M ${pts.join(' L ')}`;
  const areaD = `${lineD} L ${width},${height} L 0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="w-24 h-7 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="cmd-sparkline-path" />
    </svg>
  );
}

export function AgencySplitBar({
  segments,
}: {
  segments: Array<{ label: string; count: number; color: string }>;
}) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  if (total === 0) {
    return <div className="h-1.5 w-full rounded-full bg-surface-container-highest" />;
  }
  return (
    <div
      className="h-1.5 w-full rounded-full overflow-hidden bg-surface-container-highest flex gap-0.5"
      aria-label={segments.map((s) => `${s.label}: ${s.count}`).join(', ')}
    >
      {segments.map((seg) =>
        seg.count > 0 ? (
          <div
            key={seg.label}
            title={`${seg.label}: ${seg.count}`}
            style={{
              width: `${(seg.count / total) * 100}%`,
              backgroundColor: seg.color,
            }}
            className="h-full transition-all duration-300"
          />
        ) : null
      )}
    </div>
  );
}

export function CapacityRing({
  used,
  total,
  color = '#10B981',
  size = 42,
}: {
  used: number;
  total: number;
  color?: string;
  size?: number;
}) {
  const pct = total > 0 ? Math.min(1, Math.max(0, used / total)) : 0;
  const r = 16;
  const circ = 2 * Math.PI * r;
  const dash = circ * pct;

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="cmd-chart-ring shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="rgb(var(--color-outline))" strokeWidth="4" />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 500ms cubic-bezier(0.2, 0, 0, 1)' }}
      />
    </svg>
  );
}

export function HorizontalDistributionChart({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: Array<{ label: string; value: number; color: string }>;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  return (
    <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-gutter-md">
      <header>
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>
      </header>
      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-body-sm">
              <span className="font-label text-label-sm text-on-surface">{item.label}</span>
              <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                {item.value}
              </span>
            </div>
            <div className="h-2 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                style={{
                  width: `${(item.value / maxVal) * 100}%`,
                  backgroundColor: item.color,
                }}
                className="cmd-chart-bar h-full rounded-full transition-all duration-300"
              />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

export function DonutBreakdownChart({
  title,
  subtitle,
  centerValue,
  centerLabel,
  items,
}: {
  title: string;
  subtitle: string;
  centerValue: string;
  centerLabel: string;
  items: Array<{ label: string; value: number; color: string }>;
}) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 38;
  const circ = 2 * Math.PI * r;
  const segments = items.reduce<Array<{ label: string; value: number; color: string; dash: number; offset: number }>>(
    (acc, item) => {
      const prevOffset = acc.reduce((sum, s) => sum + s.dash, 0);
      const frac = total > 0 ? item.value / total : 0;
      const dash = frac * circ;
      acc.push({ ...item, dash, offset: prevOffset });
      return acc;
    },
    []
  );

  return (
    <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-gutter-md">
      <header>
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>
      </header>
      <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="cmd-chart-ring w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(var(--color-outline))" strokeWidth="10" />
            {segments.map((seg) =>
              seg.value > 0 ? (
                <circle
                  key={seg.label}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="10"
                  strokeDasharray={`${seg.dash} ${circ}`}
                  strokeDashoffset={-seg.offset}
                />
              ) : null
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-title-lg tabular-nums text-on-surface">{centerValue}</span>
            <span className="font-label text-[10px] text-on-surface-variant uppercase">{centerLabel}</span>
          </div>
        </div>
        <ul className="flex-1 w-full flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.label} className="flex items-center justify-between text-body-sm">
              <span className="inline-flex items-center gap-2 text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
              <span className="font-label tabular-nums text-mono-sm text-on-surface">{item.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
