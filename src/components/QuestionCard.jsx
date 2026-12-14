import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Flag,
  RotateCcw,
  AlertTriangle,
  ExternalLink,
  Copy,
  Info,
  Eraser,
} from 'lucide-react';
import DomainBadge from './DomainBadge';

export default function QuestionCard({
  question,
  totalBankCount,
  queueIndex,
  queueLength,
  progress,
  isBookmarked,
  onSelectOption,
  onCheckAnswer,
  onClearSelection,
  onRetryQuestion,
  onPrevious,
  onNext,
  onToggleBookmark,
  onToggleRevision,
  hasPrevious,
  hasNext,
  onJumpToQuestionId,
}) {
  if (!question) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-base font-semibold text-slate-700">No question matches your current filter.</p>
        <p className="mt-1 text-sm text-slate-500">Adjust your status, source, or domain filter to continue practicing.</p>
      </div>
    );
  }

  const selected = progress?.selectedAnswers || [];
  const isChecked = Boolean(progress?.isChecked);
  const isMarkedForRevision = Boolean(progress?.markedForRevision);
  const isMultiple = question.type === 'multiple';
  const requiredCount = question.requiredAnswersCount || (isMultiple ? 2 : 1);
  const hasVerifiedKey =
    !question.needsManualVerification && question.correctAnswers && question.correctAnswers.length > 0;
  const correctSet = new Set(question.correctAnswers || []);

  const optionEntries = Object.entries(question.options || {});

  const handleOptionClick = (optKey) => {
    if (isChecked) return; // Lock selections once checked until Retry is clicked
    if (isMultiple) {
      if (selected.includes(optKey)) {
        onSelectOption(selected.filter((k) => k !== optKey));
      } else {
        onSelectOption([...selected, optKey]);
      }
    } else {
      onSelectOption([optKey]);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Top Question Header Bar */}
      <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-wider text-slate-900 sm:text-sm">
              QUESTION {question.globalNumber} OF {totalBankCount}
            </span>
            {queueLength && queueLength !== totalBankCount && (
              <span className="rounded-md bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                Filtered {queueIndex + 1} of {queueLength}
              </span>
            )}
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {question.id}
            </span>
            <span className="text-xs text-slate-500">
              {question.sourceName} · Orig #{question.originalNumber} (p.{question.sourcePage})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DomainBadge
              domain={question.domain}
              needsReview={question.needsDomainReview}
              size="xs"
            />
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                isMultiple
                  ? 'border-purple-200 bg-purple-50 text-purple-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {isMultiple ? `Multiple Response (Select ${requiredCount})` : 'Single Answer'}
            </span>
          </div>
        </div>

        {/* Optional Metadata Warnings: Manual Verification or Duplicate Indicator */}
        {(question.needsManualVerification || question.duplicateGroupId) && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {question.needsManualVerification && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  <strong>Needs Manual Verification:</strong> {question.verificationReason}
                </span>
              </div>
            )}
            {question.duplicateGroupId && question.duplicateOfIds?.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  Duplicate group <strong>{question.duplicateGroupId}</strong> (matches{' '}
                  {question.duplicateOfIds.map((dupId, i) => (
                    <React.Fragment key={dupId}>
                      {i > 0 && ', '}
                      <button
                        type="button"
                        onClick={() => onJumpToQuestionId?.(dupId)}
                        className="font-mono font-semibold text-sky-700 hover:underline"
                      >
                        {dupId}
                      </button>
                    </React.Fragment>
                  ))}
                  )
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Question Prompt & Options */}
      <div className="p-4 sm:p-6">
        <h2 className="text-base font-medium leading-relaxed text-slate-900 sm:text-lg">
          {question.question}
        </h2>

        {isMultiple && !isChecked && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200/70">
            <span>
              Select <strong className="text-slate-900">{requiredCount}</strong> answers before checking.
            </span>
            <span className="font-mono font-semibold text-sky-700">
              {selected.length} / {requiredCount} selected
            </span>
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {optionEntries.map(([optKey, optText]) => {
            const isSelected = selected.includes(optKey);
            const isCorrectOption = correctSet.has(optKey);

            let cardStyle = 'border-slate-200 bg-white hover:border-sky-300 hover:bg-slate-50/70';
            let badgeStyle = 'border-slate-300 bg-slate-50 text-slate-700';

            if (!isChecked && isSelected) {
              cardStyle = 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/20';
              badgeStyle = 'border-sky-600 bg-sky-600 text-white';
            } else if (isChecked) {
              if (isCorrectOption && (hasVerifiedKey || correctSet.size > 0)) {
                cardStyle = 'border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-500/20';
                badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
              } else if (isSelected && !isCorrectOption && hasVerifiedKey) {
                cardStyle = 'border-rose-400 bg-rose-50/80 ring-1 ring-rose-400/20';
                badgeStyle = 'border-rose-600 bg-rose-600 text-white';
              } else {
                cardStyle = 'border-slate-200 bg-slate-50/40 opacity-85';
              }
            }

            return (
              <button
                key={optKey}
                type="button"
                disabled={isChecked}
                onClick={() => handleOptionClick(optKey)}
                className={`group flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition-all sm:p-4 ${cardStyle} ${
                  isChecked ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-xs font-bold transition-colors ${
                    isMultiple ? 'rounded-md' : 'rounded-full'
                  } ${badgeStyle}`}
                >
                  {optKey}
                </span>
                <span className="flex-1 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
                  {optText}
                </span>
                {isChecked && isCorrectOption && (correctSet.size > 0) && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Correct
                  </span>
                )}
                {isChecked && isSelected && !isCorrectOption && hasVerifiedKey && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                    <XCircle className="h-3.5 w-3.5" />
                    Your Pick
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Checked Feedback & Explanation Panel */}
        {isChecked && (
          <div className="mt-6 space-y-4">
            {hasVerifiedKey ? (
              progress?.isCorrect ? (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900">Correct Answer</p>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      You matched the verified answer key ({question.correctAnswers.join(', ')}).
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  <div>
                    <p className="text-sm font-bold text-rose-900">Incorrect Answer</p>
                    <p className="mt-0.5 text-xs text-rose-800">
                      Your selection: <strong>{selected.join(', ')}</strong> · Correct answer:{' '}
                      <strong>{question.correctAnswers.join(', ')}</strong>
                    </p>
                  </div>
                </div>
              )
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    Answer Key Pending Manual Verification
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    {question.verificationReason}
                    {question.correctAnswers?.length > 0 &&
                      ` Partial PDF highlight recorded: ${question.correctAnswers.join(', ')}.`}
                  </p>
                </div>
              </div>
            )}

            {/* Explanation / Source Traceability */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Info className="h-4 w-4 text-sky-600" />
                <span>Explanation & Reference</span>
              </div>

              {question.explanation ? (
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{question.explanation}</p>
              ) : (
                <div className="mt-2 space-y-1.5 text-sm text-slate-600">
                  {question.correctAnswers?.length > 0 ? (
                    <p>
                      The source PDF marks{' '}
                      <strong className="text-slate-900">
                        {question.correctAnswers
                          .map((k) => `${k}. ${question.options[k]}`)
                          .join(' & ')}
                      </strong>{' '}
                      as the correct answer under the <strong>{question.domain}</strong> domain.
                    </p>
                  ) : (
                    <p>No verified answer key or explanation was included in the source PDF.</p>
                  )}
                  <p className="text-xs text-slate-500">
                    Note: No separate narrative explanation paragraph was provided in {question.sourceName} (Question #{question.originalNumber}, page {question.sourcePage}).
                  </p>
                </div>
              )}

              {question.referenceUrls?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200/80 pt-3">
                  {question.referenceUrls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="max-w-[260px] truncate sm:max-w-md">{url}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {!isChecked ? (
            <>
              <button
                type="button"
                onClick={onCheckAnswer}
                disabled={selected.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-aws-blue px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <CheckCircle2 className="h-4 w-4" />
                Check Answer
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                disabled={selected.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Eraser className="h-4 w-4" />
                Clear Selection
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRetryQuestion}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              Retry Question
            </button>
          )}

          <button
            type="button"
            onClick={onToggleBookmark}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
              isBookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
            <span className="hidden sm:inline">{isBookmarked ? 'Bookmarked' : 'Bookmark Question'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRevision}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
              isMarkedForRevision
                ? 'border-yellow-400 bg-yellow-50 text-yellow-900 hover:bg-yellow-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Flag className={`h-4 w-4 ${isMarkedForRevision ? 'fill-yellow-500 text-yellow-600' : ''}`} />
            <span className="hidden md:inline">
              {isMarkedForRevision ? 'Marked for Revision' : 'Mark for Revision'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasPrevious}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
