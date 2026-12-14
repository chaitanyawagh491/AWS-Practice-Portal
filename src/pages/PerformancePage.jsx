import React from 'react';
import {
  CheckCircle2,
  XCircle,
  Target,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import {
  AccuracyRing,
  DomainMasteryBars,
  DailyActivityChart,
  MockScoreHistoryChart,
} from '../components/Charts';
import DomainBadge from '../components/DomainBadge';
import { formatDuration } from '../utils/scoring';

export default function PerformancePage({
  stats,
  userState,
  onOpenQuestion,
  onNavigate,
}) {
  const mockTests = userState.mockTests || [];
  const latestMock = mockTests[0] || null;
  const bestMock =
    mockTests.length > 0
      ? mockTests.reduce((best, cur) =>
          (cur.estimatedScaledScore || 0) > (best.estimatedScaledScore || 0) ? cur : best
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">My Performance & Analytics</h2>
        <p className="mt-1 text-sm text-slate-600">
          Track overall accuracy, domain readiness across CLF-C02 topics, daily study habits, mock examination progression, and recurring weak spots.
        </p>
      </div>

      {/* Top Performance KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Attempted</span>
            <Target className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {stats.attempted}
            <span className="text-sm font-normal text-slate-400"> / {stats.totalQuestions}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Correct</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">{stats.correct}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Incorrect</span>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700">{stats.incorrect}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Latest Mock</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {latestMock ? `${latestMock.estimatedScaledScore}` : '—'}
            {latestMock && <span className="text-xs font-normal text-slate-400"> / 1000</span>}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Best Mock Score</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
            {bestMock ? `${bestMock.estimatedScaledScore}` : '—'}
            {bestMock && <span className="text-xs font-normal text-slate-400"> / 1000</span>}
          </p>
        </div>
      </div>

      {/* Charts Row 1: Domain Performance + Daily Practice Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="mb-4 text-base font-bold text-slate-900">Domain-Wise Accuracy & Mastery</h3>
          <DomainMasteryBars domains={Object.values(stats.domainBreakdown)} />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">Daily Practice Activity</h3>
            <p className="text-xs text-slate-500">Questions checked per day over the last 14 days</p>
          </div>
          <DailyActivityChart dailyActivity={userState.dailyActivity} days={14} />
          <div className="mt-4 flex items-center justify-around border-t border-slate-100 pt-4">
            <AccuracyRing
              percentage={stats.accuracyPercent}
              label="Overall Accuracy"
              size={90}
              color="#0284C7"
            />
            <AccuracyRing
              percentage={stats.completionPercent}
              label="Bank Progress"
              size={90}
              color="#6366F1"
            />
          </div>
        </div>
      </div>

      {/* Charts Row 2: Mock Test Score Trend + Weak Topics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Mock Exam Score Progression</h3>
              <p className="text-xs text-slate-500">
                Estimated Practice Score (100–1000) vs 700 Passing Benchmark
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('mock-exam')}
              className="text-xs font-semibold text-aws-blue hover:underline"
            >
              Mock Exam Center →
            </button>
          </div>
          <MockScoreHistoryChart mockTests={mockTests} />

          {mockTests.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-semibold">Exam</th>
                    <th className="py-2 font-semibold">Date</th>
                    <th className="py-2 font-semibold">Raw</th>
                    <th className="py-2 font-semibold">Est. Score</th>
                    <th className="py-2 font-semibold">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mockTests.slice(0, 6).map((m, idx) => (
                    <tr key={m.id}>
                      <td className="py-2 font-mono font-bold text-slate-800">
                        #{mockTests.length - idx}
                      </td>
                      <td className="py-2 text-slate-600">
                        {new Date(m.completedAt).toLocaleDateString()}
                      </td>
                      <td className="py-2 font-mono text-slate-700">
                        {m.correctCount}/{m.totalQuestions} ({m.rawPercentage}%)
                      </td>
                      <td className="py-2 font-mono font-bold text-slate-900">
                        {m.estimatedScaledScore}/1000
                      </td>
                      <td className="py-2 font-mono text-slate-600">
                        {formatDuration(m.timeConsumedSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Weak Topics Diagnostic */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">Weak Topics Diagnostic</h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Domains sorted from lowest to highest accuracy
          </p>

          {stats.weakDomains.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Answer questions across domains to identify your weakest areas.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.weakDomains.map((dom) => (
                <div
                  key={dom.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{dom.name}</p>
                    <p className="text-xs text-slate-500">
                      {dom.correct} correct · {dom.incorrect} incorrect ({dom.attempted} attempted)
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-mono text-sm font-bold ${
                      dom.accuracyPercent < 70
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {dom.accuracyPercent}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Frequently Incorrect Questions */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Frequently Incorrect Questions ({stats.frequentlyIncorrect.length})
          </h3>
          <p className="text-xs text-slate-500">
            Questions missed most often across your practice attempts
          </p>
        </div>

        {stats.frequentlyIncorrect.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No missed questions recorded yet. Great job!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {stats.frequentlyIncorrect.slice(0, 15).map(({ question: q, incorrectAttemptsCount }) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      Q{q.globalNumber} ({q.id})
                    </span>
                    <DomainBadge domain={q.domain} size="xs" />
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                      Missed {incorrectAttemptsCount}x
                    </span>
                  </div>
                  <p className="truncate text-sm text-slate-700">{q.question}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenQuestion(q)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Practice <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
