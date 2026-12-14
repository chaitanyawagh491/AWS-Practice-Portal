import React from 'react';
import {
  Layers,
  ShieldCheck,
  Server,
  CreditCard,
  Play,
  AlertTriangle,
  XCircle,
  CheckCircle2,
} from 'lucide-react';
import { EXTRACTION_REPORT } from '../services/questionService';

const ICON_MAP = {
  'Cloud Concepts': Layers,
  'Security and Compliance': ShieldCheck,
  'Cloud Technology and Services': Server,
  'Billing, Pricing and Support': CreditCard,
};

const COLOR_MAP = {
  'Cloud Concepts': 'border-sky-200 bg-sky-50 text-sky-700',
  'Security and Compliance': 'border-indigo-200 bg-indigo-50 text-indigo-700',
  'Cloud Technology and Services': 'border-blue-200 bg-blue-50 text-blue-700',
  'Billing, Pricing and Support': 'border-amber-200 bg-amber-50 text-amber-700',
};

export default function TopicsPage({ stats, onStartPracticeWithFilter }) {
  const domains = Object.values(stats.domainBreakdown);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Practice by AWS CLF-C02 Exam Domain</h2>
        <p className="mt-1 text-sm text-slate-600">
          Questions are mapped to the 4 official AWS Certified Cloud Practitioner (CLF-C02) exam domains. Focus on weak domains to boost your exam readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {domains.map((dom) => {
          const Icon = ICON_MAP[dom.id] || Layers;
          const badgeStyle = COLOR_MAP[dom.id] || COLOR_MAP['Cloud Concepts'];
          const isWeak = dom.attempted >= 5 && dom.accuracyPercent < 70;
          const isStrong = dom.attempted >= 5 && dom.accuracyPercent >= 80;

          return (
            <div
              key={dom.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-sky-200 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${badgeStyle}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{dom.name}</h3>
                      <p className="text-xs font-semibold text-slate-500">
                        Official CLF-C02 Weight: {dom.weightPercent}% · {dom.total} Questions
                      </p>
                    </div>
                  </div>
                  {isWeak && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                      Weak Area
                    </span>
                  )}
                  {isStrong && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      Strong
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600">{dom.description}</p>

                {/* Stats Bar */}
                <div className="mt-5 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Attempted</p>
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {dom.attempted}/{dom.total}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Correct</p>
                    <p className="font-mono text-sm font-bold text-emerald-700">{dom.correct}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Incorrect</p>
                    <p className="font-mono text-sm font-bold text-rose-700">{dom.incorrect}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Accuracy</p>
                    <p className="font-mono text-sm font-bold text-sky-700">
                      {dom.attempted > 0 ? `${dom.accuracyPercent}%` : '—'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isWeak ? 'bg-rose-500' : 'bg-sky-600'
                    }`}
                    style={{ width: `${dom.completionPercent}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onStartPracticeWithFilter({ source: 'all', domain: dom.id, status: 'all' })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-aws-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
                >
                  <Play className="h-4 w-4 fill-white" />
                  Practice Domain
                </button>
                {dom.incorrect > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onStartPracticeWithFilter({
                        source: 'all',
                        domain: dom.id,
                        status: 'incorrect',
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                  >
                    <XCircle className="h-4 w-4" />
                    Missed ({dom.incorrect})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Transparent Domain-Review Notice */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h4 className="text-sm font-bold text-amber-950">
              Cross-Domain / Uncertain Topic Assignments ({EXTRACTION_REPORT.needsDomainReviewCount})
            </h4>
            <p className="mt-0.5 text-xs text-amber-900">
              Questions spanning multiple CLF-C02 domains (for example, S3 archival cost optimization or AWS Organizations governance vs. billing) are flagged for review rather than silently guessed.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onStartPracticeWithFilter({
              source: 'all',
              domain: 'all',
              status: 'all',
              onlyDomainNeedsReview: true,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
        >
          <CheckCircle2 className="h-4 w-4 text-amber-600" />
          Review Flagged Questions
        </button>
      </div>
    </div>
  );
}
