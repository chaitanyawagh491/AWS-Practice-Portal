import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Play,
  Flag,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Award,
  Send,
  ArrowLeft,
  Info,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  ALL_QUESTIONS,
  OFFICIAL_DOMAINS,
  getQuestionById,
} from '../services/questionService';
import {
  MOCK_EXAM_QUESTION_COUNT,
  MOCK_EXAM_SCORED_COUNT,
  MOCK_EXAM_UNSCORED_COUNT,
  OFFICIAL_PASSING_BENCHMARK,
  OFFICIAL_MAX_SCORE,
  getEligibleMockQuestions,
  formatDuration,
} from '../utils/scoring';
import { DomainMasteryBars, AccuracyRing } from '../components/Charts';
import DomainBadge from '../components/DomainBadge';

export default function MockExamPage({
  userState,
  onStartNewMockExam,
  onUpdateActiveMockExam,
  onSubmitActiveMockExam,
  onAbandonActiveMockExam,
}) {
  const activeExam = userState.activeMockExam;
  const completedTests = userState.mockTests || [];

  const [selectedResultId, setSelectedResultId] = useState(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('all');

  const eligibleCount = useMemo(() => getEligibleMockQuestions(ALL_QUESTIONS).length, []);
  const canStartMock = eligibleCount >= MOCK_EXAM_QUESTION_COUNT;

  const viewedResult = useMemo(() => {
    if (!selectedResultId) return null;
    return completedTests.find((t) => t.id === selectedResultId) || null;
  }, [completedTests, selectedResultId]);

  // Countdown timer effect while an exam is active
  useEffect(() => {
    if (!activeExam) return undefined;
    const timer = setInterval(() => {
      onUpdateActiveMockExam((prev) => {
        if (!prev) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [Boolean(activeExam), onUpdateActiveMockExam]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (activeExam && activeExam.remainingSeconds === 0) {
      const result = onSubmitActiveMockExam('timed_out');
      if (result) {
        setConfirmSubmitOpen(false);
        setSelectedResultId(result.id);
      }
    }
  }, [activeExam?.remainingSeconds, activeExam, onSubmitActiveMockExam]);

  const handleStartExam = () => {
    if (!canStartMock) return;
    setSelectedResultId(null);
    onStartNewMockExam();
  };

  const handleConfirmSubmit = () => {
    const result = onSubmitActiveMockExam('completed');
    setConfirmSubmitOpen(false);
    if (result) {
      setSelectedResultId(result.id);
    }
  };

  // =========================================================================
  // VIEW 1: ACTIVE MOCK EXAMINATION RUNNER
  // =========================================================================
  if (activeExam) {
    const currentIndex = activeExam.currentIndex || 0;
    const currentItem = activeExam.items[currentIndex];
    const currentQ = currentItem ? getQuestionById(currentItem.questionId) : null;
    const answeredCount = activeExam.items.filter((i) => i.selectedAnswers?.length > 0).length;
    const markedCount = activeExam.items.filter((i) => i.markedForReview).length;
    const remaining = activeExam.remainingSeconds ?? 5400;
    const isMultiple = currentQ?.type === 'multiple';
    const requiredCount = currentQ?.requiredAnswersCount || (isMultiple ? 2 : 1);

    const toggleOptionInExam = (canonicalKey) => {
      onUpdateActiveMockExam((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item, idx) => {
          if (idx !== currentIndex) return item;
          const prevSel = item.selectedAnswers || [];
          let nextSel;
          if (isMultiple) {
            nextSel = prevSel.includes(canonicalKey)
              ? prevSel.filter((k) => k !== canonicalKey)
              : [...prevSel, canonicalKey];
          } else {
            nextSel = [canonicalKey];
          }
          return { ...item, selectedAnswers: nextSel };
        });
        return { ...prev, items: nextItems };
      });
    };

    const toggleReviewInExam = () => {
      onUpdateActiveMockExam((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item, idx) =>
          idx === currentIndex ? { ...item, markedForReview: !item.markedForReview } : item
        );
        return { ...prev, items: nextItems };
      });
    };

    const setExamQuestionIndex = (idx) => {
      onUpdateActiveMockExam((prev) => (prev ? { ...prev, currentIndex: idx } : prev));
    };

    return (
      <div className="space-y-5">
        {/* Sticky Exam Timer & Status Header */}
        <div className="sticky top-[57px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-aws-navy px-4 py-3 text-white shadow-md sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                CLF-C02 Mock Simulation
              </p>
              <p className="font-mono text-sm font-bold">
                Question {currentIndex + 1} of {activeExam.items.length}
              </p>
            </div>
            <div className="hidden h-8 w-px bg-slate-700 sm:block" />
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-lg bg-slate-800 px-2.5 py-1">
                Answered: <strong className="font-mono text-emerald-400">{answeredCount}/{activeExam.items.length}</strong>
              </span>
              <span className="rounded-lg bg-slate-800 px-2.5 py-1">
                Review: <strong className="font-mono text-amber-400">{markedCount}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
                remaining < 120
                  ? 'bg-rose-600 text-white'
                  : remaining < 600
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-sky-300'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatDuration(remaining)}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-aws-amber px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Examination
            </button>
          </div>
        </div>

        {/* Main Exam Question + Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {currentQ && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
                  <span className="font-mono text-xs font-bold text-slate-700">
                    EXAM QUESTION {currentIndex + 1} OF {activeExam.items.length}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isMultiple
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isMultiple ? `Select ${requiredCount} answers` : 'Single answer'}
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-medium leading-relaxed text-slate-900 sm:text-lg">
                    {currentQ.question}
                  </h2>

                  {isMultiple && (
                    <p className="mt-2 text-xs font-medium text-slate-500">
                      Selected {currentItem.selectedAnswers?.length || 0} of {requiredCount} required options. (Answers are hidden until exam submission.)
                    </p>
                  )}

                  <div className="mt-5 space-y-2.5">
                    {currentItem.optionOrder.map((canonicalKey, displayIdx) => {
                      const displayLetter = String.fromCharCode(65 + displayIdx);
                      const text = currentQ.options[canonicalKey];
                      const isSelected = currentItem.selectedAnswers?.includes(canonicalKey);

                      return (
                        <button
                          key={canonicalKey}
                          type="button"
                          onClick={() => toggleOptionInExam(canonicalKey)}
                          className={`flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition sm:p-4 ${
                            isSelected
                              ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/20'
                              : 'border-slate-200 bg-white hover:border-sky-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-xs font-bold ${
                              isMultiple ? 'rounded-md' : 'rounded-full'
                            } ${
                              isSelected
                                ? 'border-sky-600 bg-sky-600 text-white'
                                : 'border-slate-300 bg-slate-50 text-slate-700'
                            }`}
                          >
                            {displayLetter}
                          </span>
                          <span className="flex-1 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
                            {text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleReviewInExam}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                        currentItem.markedForReview
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Flag
                        className={`h-3.5 w-3.5 ${
                          currentItem.markedForReview ? 'fill-amber-500 text-amber-600' : ''
                        }`}
                      />
                      {currentItem.markedForReview ? 'Marked for Review' : 'Mark for Review'}
                    </button>
                    {currentItem.selectedAnswers?.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateActiveMockExam((prev) => {
                            if (!prev) return prev;
                            const nextItems = prev.items.map((it, idx) =>
                              idx === currentIndex ? { ...it, selectedAnswers: [] } : it
                            );
                            return { ...prev, items: nextItems };
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentIndex === 0}
                      onClick={() => setExamQuestionIndex(currentIndex - 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Previous
                    </button>
                    <button
                      type="button"
                      disabled={currentIndex === activeExam.items.length - 1}
                      onClick={() => setExamQuestionIndex(currentIndex + 1)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 65-Question Navigation Grid */}
          <div className="lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Exam Grid (65 Questions)</h3>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Discard this in-progress mock exam?')) {
                      onAbandonActiveMockExam();
                    }
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Exit Exam
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-sky-600" /> Current
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-emerald-500" /> Answered
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-amber-400" /> Review
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-slate-200" /> Unanswered
                </span>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-8 lg:grid-cols-5 xl:grid-cols-6">
                {activeExam.items.map((item, idx) => {
                  const isCurr = idx === currentIndex;
                  const isAns = item.selectedAnswers?.length > 0;
                  const isRev = item.markedForReview;

                  let cls = 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200';
                  if (isCurr) {
                    cls = 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-300 font-bold';
                  } else if (isRev) {
                    cls = 'bg-amber-400 text-slate-950 border-amber-500';
                  } else if (isAns) {
                    cls = 'bg-emerald-500 text-white border-emerald-600';
                  }

                  return (
                    <button
                      key={item.questionId}
                      type="button"
                      onClick={() => setExamQuestionIndex(idx)}
                      className={`relative flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition ${cls}`}
                    >
                      {idx + 1}
                      {isRev && isAns && !isCurr && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Submission Confirmation Modal */}
        {confirmSubmitOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-900">Submit Mock Examination?</h3>
              <p className="mt-1 text-sm text-slate-600">
                Once submitted, your examination is finalized and your Estimated Practice Score will be calculated.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                <div>
                  <p className="text-slate-500">Answered</p>
                  <p className="font-mono text-base font-bold text-emerald-700">{answeredCount}</p>
                </div>
                <div>
                  <p className="text-slate-500">Unanswered</p>
                  <p className="font-mono text-base font-bold text-rose-700">
                    {activeExam.items.length - answeredCount}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">For Review</p>
                  <p className="font-mono text-base font-bold text-amber-700">{markedCount}</p>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Continue Exam
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  className="rounded-lg bg-aws-blue px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  Confirm & Submit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: COMPLETED MOCK EXAM RESULT & QUESTION REVIEW
  // =========================================================================
  if (viewedResult) {
    const filteredReviewItems = (viewedResult.items || []).filter((item) => {
      if (reviewFilter === 'correct') return item.isCorrect === true;
      if (reviewFilter === 'incorrect') return item.selectedAnswers?.length > 0 && !item.isCorrect;
      if (reviewFilter === 'unanswered') return !item.selectedAnswers?.length;
      if (reviewFilter === 'revision') return item.markedForReview;
      return true;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedResultId(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Mock Exam Center
          </button>
          <button
            type="button"
            onClick={handleStartExam}
            className="inline-flex items-center gap-2 rounded-lg bg-aws-blue px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Start New Mock Test
          </button>
        </div>

        {/* Score Summary Hero Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  Estimated Practice Score (Non-Official Simulation)
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    viewedResult.passedEstimate
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {viewedResult.passedEstimate
                    ? 'Above 700 Benchmark (Practice Pass)'
                    : 'Below 700 Benchmark (Needs Review)'}
                </span>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-extrabold text-slate-900 sm:text-5xl">
                  {viewedResult.estimatedScaledScore}
                </span>
                <span className="font-mono text-lg font-semibold text-slate-400">
                  / {OFFICIAL_MAX_SCORE}
                </span>
              </div>

              <p className="text-xs text-slate-600">
                Official AWS CLF-C02 Passing Benchmark: <strong>{OFFICIAL_PASSING_BENCHMARK} / 1000</strong> · Raw Correct Count:{' '}
                <strong className="font-mono text-slate-900">
                  {viewedResult.correctCount} / {viewedResult.totalQuestions}
                </strong>{' '}
                ({viewedResult.rawPercentage}%)
              </p>
            </div>

            <AccuracyRing
              percentage={Math.round(viewedResult.rawPercentage || 0)}
              label="Raw Accuracy"
              sublabel={`${viewedResult.correctCount}/${viewedResult.totalQuestions}`}
              size={110}
              color={viewedResult.passedEstimate ? '#10B981' : '#EF4444'}
            />
          </div>

          {/* Transparent Scoring Disclaimer */}
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <p className="leading-relaxed">
              <strong>Scoring Note:</strong> This is an exam-format simulation, not an official AWS exam score. AWS uses a proprietary scaled scoring model (100–1000) with 50 scored and 15 unidentifiable unscored pretest items and does not publish an exact raw-to-scaled conversion formula. Your <strong>Estimated Practice Score</strong> is a transparent linear scale derived from your raw accuracy on all 65 questions.
            </p>
          </div>

          {/* Detailed Metrics Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Correct', val: viewedResult.correctCount, tone: 'text-emerald-700' },
              { label: 'Incorrect', val: viewedResult.incorrectCount, tone: 'text-rose-700' },
              { label: 'Unanswered', val: viewedResult.unansweredCount, tone: 'text-slate-600' },
              { label: 'Attempted', val: viewedResult.answeredCount, tone: 'text-sky-700' },
              { label: 'Accuracy', val: `${viewedResult.rawPercentage}%`, tone: 'text-slate-900' },
              { label: 'Time Used', val: formatDuration(viewedResult.timeConsumedSeconds), tone: 'text-indigo-700' },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
                <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                <p className={`mt-1 font-mono text-lg font-bold ${m.tone}`}>{m.val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Domain Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-bold text-slate-900">Domain-Wise Mock Performance</h3>
          <DomainMasteryBars domains={Object.values(viewedResult.domainBreakdown || {})} />
        </div>

        {/* Question-by-Question Review */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">Question-by-Question Review</h3>
              <p className="text-xs text-slate-500">
                Marked for revision in this exam: {viewedResult.revisionQuestionIds?.length || 0}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: `All (${viewedResult.items?.length || 0})` },
                { id: 'incorrect', label: `Incorrect (${viewedResult.incorrectCount})` },
                { id: 'unanswered', label: `Unanswered (${viewedResult.unansweredCount})` },
                { id: 'revision', label: `Marked Revision (${viewedResult.revisionQuestionIds?.length || 0})` },
                { id: 'correct', label: `Correct (${viewedResult.correctCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    reviewFilter === tab.id
                      ? 'bg-aws-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredReviewItems.map((item) => {
              const q = getQuestionById(item.questionId);
              if (!q) return null;
              const selected = item.selectedAnswers || [];
              const unanswered = selected.length === 0;

              return (
                <div key={item.questionId} className="space-y-3 p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        Exam Q{item.questionOrder}
                      </span>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {q.id} (Global Q{q.globalNumber})
                      </span>
                      <DomainBadge domain={q.domain} size="xs" />
                      {item.markedForReview && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          <Flag className="h-3 w-3" /> Revision
                        </span>
                      )}
                    </div>

                    {unanswered ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                        Unanswered
                      </span>
                    ) : item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                        <XCircle className="h-3.5 w-3.5" /> Incorrect
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium text-slate-900">{q.question}</p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    <div
                      className={`rounded-lg border p-3 ${
                        unanswered
                          ? 'border-slate-200 bg-slate-50 text-slate-600'
                          : item.isCorrect
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-rose-200 bg-rose-50 text-rose-900'
                      }`}
                    >
                      <p className="font-bold">Your Selection:</p>
                      <p className="mt-1">
                        {unanswered
                          ? 'No option selected'
                          : selected.map((k) => `${k}. ${q.options[k]}`).join(' | ')}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-950">
                      <p className="font-bold">Verified Correct Answer:</p>
                      <p className="mt-1">
                        {q.correctAnswers.map((k) => `${k}. ${q.options[k]}`).join(' | ')}
                      </p>
                    </div>
                  </div>

                  {(q.explanation || q.referenceUrls?.length > 0) && (
                    <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                      {q.explanation && <p>{q.explanation}</p>}
                      {q.referenceUrls?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {q.referenceUrls.map((url) => (
                            <a
                              key={url}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" /> {url}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: MOCK EXAM BRIEFING & HISTORY CENTER
  // =========================================================================
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-aws-navy to-slate-900 p-6 text-white sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-300">
                <Award className="h-3.5 w-3.5" /> Official CLF-C02 Exam-Format Simulation
              </span>
              <h2 className="text-2xl font-bold">AWS Cloud Practitioner Mock Examination</h2>
              <p className="text-sm text-slate-300">
                Simulate the full 65-question, 90-minute certification experience with domain-weighted sampling, randomized question order, shuffled answer options, and an Estimated Practice Score out of 1000.
              </p>
            </div>

            <button
              type="button"
              disabled={!canStartMock}
              onClick={handleStartExam}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-aws-amber px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              Start Mock Test (65 Questions)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-slate-100 p-6 sm:grid-cols-5">
          {[
            { label: 'Total Questions', val: `${MOCK_EXAM_QUESTION_COUNT} Qs` },
            { label: 'Exam Structure Note', val: `${MOCK_EXAM_SCORED_COUNT} Scored + ${MOCK_EXAM_UNSCORED_COUNT} Unscored` },
            { label: 'Time Limit', val: '90 Minutes' },
            { label: 'Passing Benchmark', val: `${OFFICIAL_PASSING_BENCHMARK} / ${OFFICIAL_MAX_SCORE}` },
            { label: 'Eligible Bank Pool', val: `${eligibleCount} Verified` },
          ].map((spec) => (
            <div key={spec.label} className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[11px] font-medium text-slate-500">{spec.label}</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{spec.val}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4 p-6">
          <h3 className="text-sm font-bold text-slate-900">CLF-C02 Mock Test Domain Weighting</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {OFFICIAL_DOMAINS.map((dom) => (
              <div key={dom.id} className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-bold text-slate-900">{dom.name}</p>
                <p className="mt-1 font-mono text-sm font-semibold text-aws-blue">
                  {dom.weightPercent}% (~{dom.targetMockCount} questions)
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="leading-relaxed">
              <strong>Important Simulation Notice:</strong> In the official AWS CLF-C02 exam, 15 of the 65 questions are unscored pretest items that cannot be identified during testing, and AWS does not publish its exact raw-to-scaled conversion formula. This portal clearly labels your result as an <strong>Estimated Practice Score</strong> out of 1000 alongside your exact raw score, using 700/1000 as the passing benchmark.
            </p>
          </div>
        </div>
      </div>

      {/* Completed Mock Test History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Mock Examination History ({completedTests.length})
          </h3>
        </div>

        {completedTests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            You have not completed any mock examinations yet. Click <strong>Start Mock Test</strong> above to begin your first 90-minute simulation.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {completedTests.map((t, idx) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition hover:bg-slate-50"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      Mock Exam #{completedTests.length - idx}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        t.passedEstimate
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {t.passedEstimate ? 'Practice Pass' : 'Needs Review'}
                    </span>
                    {t.status === 'timed_out' && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Auto-Submitted (Time Up)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {new Date(t.completedAt).toLocaleString()} · Time:{' '}
                    {formatDuration(t.timeConsumedSeconds)} · Raw: {t.correctCount}/{t.totalQuestions}{' '}
                    ({t.rawPercentage}%)
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500">Estimated Score</p>
                    <p className="font-mono text-lg font-extrabold text-slate-900">
                      {t.estimatedScaledScore} / 1000
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewFilter('all');
                      setSelectedResultId(t.id);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  >
                    View Results & Review
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
