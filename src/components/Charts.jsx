import React from 'react';

export function AccuracyRing({ percentage = 0, label = 'Accuracy', sublabel = '', size = 112, color = '#0284C7' }) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-slate-900">{clamped}%</span>
          {sublabel && <span className="text-[11px] font-medium text-slate-500">{sublabel}</span>}
        </div>
      </div>
      {label && <span className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>}
    </div>
  );
}

export function DomainMasteryBars({ domains = [] }) {
  return (
    <div className="space-y-4">
      {domains.map((dom) => {
        const acc = dom.accuracyPercent ?? 0;
        const comp = dom.completionPercent ?? 0;
        const barColor =
          dom.attempted === 0
            ? 'bg-slate-300'
            : acc >= 75
              ? 'bg-emerald-500'
              : acc >= 55
                ? 'bg-sky-500'
                : 'bg-rose-500';

        return (
          <div key={dom.id || dom.domain} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">{dom.name || dom.domain}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                  Weight {dom.weightPercent}%
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <span>
                  Attempted:{' '}
                  <strong className="text-slate-900">
                    {dom.attempted ?? dom.answered ?? 0}/{dom.total}
                  </strong>
                </span>
                <span>
                  Accuracy:{' '}
                  <strong className="text-slate-900">
                    {(dom.attempted ?? dom.answered ?? 0) > 0 ? `${acc}%` : '—'}
                  </strong>
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${(dom.attempted ?? dom.answered ?? 0) > 0 ? Math.max(acc, 4) : 0}%` }}
              />
            </div>
            {dom.completionPercent !== undefined && (
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Bank coverage: {comp}%</span>
                <span>
                  {dom.correct} correct · {dom.incorrect} incorrect
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DailyActivityChart({ dailyActivity = {}, days = 14 }) {
  const buckets = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const entry = dailyActivity[key] || { answered: 0, correct: 0 };
    buckets.push({ key, label, ...entry });
  }

  const maxVal = Math.max(5, ...buckets.map((b) => b.answered));

  return (
    <div>
      <div className="flex h-44 items-end gap-1.5 sm:gap-2 pt-4">
        {buckets.map((b) => {
          const totalPct = Math.round((b.answered / maxVal) * 100);
          const correctPct = b.answered > 0 ? Math.round((b.correct / b.answered) * 100) : 0;
          return (
            <div key={b.key} className="group relative flex flex-1 flex-col items-center h-full justify-end">
              <div className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-medium text-white shadow group-hover:block">
                {b.label}: {b.answered} answered ({b.correct} correct)
              </div>
              <div className="flex w-full max-w-[26px] flex-col justify-end overflow-hidden rounded-t-md bg-slate-100" style={{ height: '100%' }}>
                {b.answered > 0 && (
                  <div
                    className="relative w-full rounded-t-md bg-rose-400/80 transition-all duration-300"
                    style={{ height: `${Math.max(totalPct, 6)}%` }}
                  >
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-sky-600 transition-all duration-300"
                      style={{ height: `${correctPct}%` }}
                    />
                  </div>
                )}
              </div>
              <span className="mt-1.5 text-[10px] text-slate-400 hidden sm:inline">
                {b.label.split(' ')[1]}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
        <span>Last {days} days</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-600" /> Correct
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-400/80" /> Incorrect
          </span>
        </div>
      </div>
    </div>
  );
}

export function MockScoreHistoryChart({ mockTests = [] }) {
  if (!mockTests || mockTests.length === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
        <p className="text-sm font-medium text-slate-600">No completed mock examinations yet</p>
        <p className="mt-1 text-xs text-slate-400">
          Complete a 65-question mock exam to track your Estimated Practice Score trend over time.
        </p>
      </div>
    );
  }

  // Chronological order (oldest -> newest)
  const ordered = [...mockTests].reverse().slice(-12);
  const w = 520;
  const h = 180;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const scaleY = (score) => {
    const ratio = (Math.max(100, Math.min(1000, score)) - 100) / 900;
    return padT + innerH - ratio * innerH;
  };

  const passY = scaleY(700);
  const points = ordered.map((m, idx) => {
    const x =
      ordered.length === 1
        ? padL + innerW / 2
        : padL + (idx / (ordered.length - 1)) * innerW;
    const y = scaleY(m.estimatedScaledScore || 100);
    return { x, y, m, idx: idx + 1 };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full min-w-[340px]">
        {[100, 400, 700, 1000].map((tick) => {
          const y = scaleY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke={tick === 700 ? '#10B981' : '#E2E8F0'}
                strokeWidth={tick === 700 ? 1.5 : 1}
                strokeDasharray={tick === 700 ? '4 4' : undefined}
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}
        <text x={w - padR} y={passY - 4} textAnchor="end" className="fill-emerald-600 text-[9px] font-semibold">
          Pass Benchmark (700)
        </text>
        {ordered.length > 1 && (
          <polyline
            fill="none"
            stroke="#0284C7"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}
        {points.map((p) => (
          <g key={p.m.id}>
            <circle
              cx={p.x}
              cy={p.y}
              r="5"
              fill={p.m.estimatedScaledScore >= 700 ? '#10B981' : '#0284C7'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text x={p.x} y={h - 6} textAnchor="middle" className="fill-slate-500 text-[10px]">
              #{p.idx}
            </text>
            <title>
              Exam #{p.idx}: {p.m.estimatedScaledScore}/1000 ({p.m.correctCount}/{p.m.totalQuestions} raw)
            </title>
          </g>
        ))}
      </svg>
    </div>
  );
}
