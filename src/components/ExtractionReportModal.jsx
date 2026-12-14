import React from 'react';
import { X, FileCheck2, AlertTriangle, Copy, ArrowUpRight } from 'lucide-react';
import { EXTRACTION_REPORT } from '../services/questionService';

export default function ExtractionReportModal({ isOpen, onClose, onJumpToQuestion }) {
  if (!isOpen) return null;

  const r = EXTRACTION_REPORT;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-aws-navy px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold">PDF Extraction & Data Quality Report</h3>
              <p className="text-xs text-slate-300">
                Audited two independent PDF sources with zero silent omissions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close report"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6 custom-scrollbar">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">PDF 1 (PrepAway)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{r.pdf1Count}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">PDF 2 (ExamTopics)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{r.pdf2Count}</p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5">
              <p className="text-xs font-medium text-sky-700">Total Imported</p>
              <p className="mt-1 font-mono text-xl font-bold text-sky-900">{r.totalExtracted}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
              <p className="text-xs font-medium text-emerald-700">Verified Keys</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-900">
                {r.verifiedAnswersCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Single-Answer Questions:</span>{' '}
              <strong className="font-mono text-slate-900">{r.singleAnswerCount}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Multiple-Response Questions:</span>{' '}
              <strong className="font-mono text-slate-900">{r.multipleResponseCount}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">With Source Explanations:</span>{' '}
              <strong className="font-mono text-slate-900">{r.withExplanationCount}</strong>
            </div>
          </div>

          {/* Manual Verification Items */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Questions Flagged for Manual Verification ({r.needsManualVerificationCount})
              </h4>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-amber-200 bg-amber-50/40">
              {r.needsManualVerificationItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900">
                      Q{item.globalNumber} ({item.id})
                    </span>
                    <span className="ml-2 text-slate-500">Page {item.sourcePage}</span>
                    <p className="mt-0.5 text-slate-700">{item.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToQuestion(item.globalNumber);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Duplicate Groups */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <Copy className="h-4 w-4 text-slate-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Detected Duplicate Groups ({r.duplicateGroupCount} groups ·{' '}
                {r.totalQuestionsInDuplicateGroups} preserved records)
              </h4>
            </div>
            <p className="mb-2 text-xs text-slate-500">
              Duplicates are preserved for source completeness, transparently linked, and automatically deduplicated during 65-question mock exam generation.
            </p>
            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 custom-scrollbar">
              {r.duplicateGroups.map((grp) => (
                <div key={grp.groupId} className="px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-800">{grp.groupId}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {grp.questionIds.map((qid) => (
                        <span
                          key={qid}
                          className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700"
                        >
                          {qid}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 truncate text-slate-600">{grp.sampleQuestion}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
