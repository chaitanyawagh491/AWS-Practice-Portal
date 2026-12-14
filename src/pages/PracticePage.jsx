import React, { useMemo, useEffect, useState } from 'react';
import { Grid3X3, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  ALL_QUESTIONS,
  TOTAL_QUESTIONS_COUNT,
  OFFICIAL_DOMAINS,
  filterQuestions,
} from '../services/questionService';
import QuestionCard from '../components/QuestionCard';
import QuestionNavigatorPanel from '../components/QuestionNavigatorPanel';

export default function PracticePage({
  userState,
  bookmarksSet,
  currentQuestionId,
  filters,
  onChangeFilters,
  onSelectQuestion,
  onSelectOption,
  onCheckAnswer,
  onClearSelection,
  onRetryQuestion,
  onToggleBookmark,
  onToggleRevision,
  setLastVisitedQuestion,
}) {
  const [showNavPanel, setShowNavPanel] = useState(true);

  const filteredQueue = useMemo(() => {
    return filterQuestions({
      questions: ALL_QUESTIONS,
      progressMap: userState.progressMap,
      bookmarksSet,
      statusFilter: filters.status,
      sourceFilter: filters.source,
      domainFilter: filters.domain,
      onlyDomainNeedsReview: Boolean(filters.onlyDomainNeedsReview),
      onlyManualVerification: Boolean(filters.onlyManualVerification),
    });
  }, [
    userState.progressMap,
    bookmarksSet,
    filters.status,
    filters.source,
    filters.domain,
    filters.onlyDomainNeedsReview,
    filters.onlyManualVerification,
  ]);

  const currentQuestion = useMemo(() => {
    if (filteredQueue.length === 0) return null;
    const found = filteredQueue.find((q) => q.id === currentQuestionId);
    return found || filteredQueue[0];
  }, [filteredQueue, currentQuestionId]);

  const queueIndex = useMemo(() => {
    if (!currentQuestion) return -1;
    return filteredQueue.findIndex((q) => q.id === currentQuestion.id);
  }, [filteredQueue, currentQuestion]);

  // Persist last visited question whenever active question changes
  useEffect(() => {
    if (currentQuestion) {
      setLastVisitedQuestion(currentQuestion);
    }
  }, [currentQuestion, setLastVisitedQuestion]);

  // Keyboard navigation (Left / Right arrows when not inside input/select)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowLeft' && queueIndex > 0) {
        onSelectQuestion(filteredQueue[queueIndex - 1]);
      } else if (e.key === 'ArrowRight' && queueIndex >= 0 && queueIndex < filteredQueue.length - 1) {
        onSelectQuestion(filteredQueue[queueIndex + 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueIndex, filteredQueue, onSelectQuestion]);

  const handleNavigatorSelect = (question) => {
    // If clicked question is not inside current filters, clear conflicting filter so navigation always lands on target!
    const inQueue = filteredQueue.some((q) => q.id === question.id);
    if (!inQueue) {
      onChangeFilters({
        source: 'all',
        domain: 'all',
        status: 'all',
        onlyDomainNeedsReview: false,
        onlyManualVerification: false,
      });
    }
    onSelectQuestion(question);
  };

  const hasActiveFilters =
    filters.source !== 'all' ||
    filters.domain !== 'all' ||
    filters.status !== 'all' ||
    filters.onlyDomainNeedsReview ||
    filters.onlyManualVerification;

  return (
    <div className="space-y-4">
      {/* Scope & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.source}
            onChange={(e) => onChangeFilters({ ...filters, source: e.target.value })}
            aria-label="Filter source PDF"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All Sources ({TOTAL_QUESTIONS_COUNT})</option>
            <option value="PDF1">PDF 1 — PrepAway</option>
            <option value="PDF2">PDF 2 — ExamTopics</option>
          </select>

          <select
            value={filters.domain}
            onChange={(e) => onChangeFilters({ ...filters, domain: e.target.value })}
            aria-label="Filter exam domain"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All CLF-C02 Domains</option>
            {OFFICIAL_DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.weightPercent}%)
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
            aria-label="Filter question status"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="unattempted">Unattempted</option>
            <option value="attempted">Attempted</option>
            <option value="correct">Correct</option>
            <option value="incorrect">Incorrect</option>
            <option value="bookmarked">Bookmarked</option>
            <option value="revision">Marked for Revision</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  source: 'all',
                  domain: 'all',
                  status: 'all',
                  onlyDomainNeedsReview: false,
                  onlyManualVerification: false,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" /> Reset Filters
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowNavPanel((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Grid3X3 className="h-3.5 w-3.5 text-aws-blue" />
          <span>{showNavPanel ? 'Hide Navigator' : 'Show Navigator'}</span>
          {showNavPanel ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className={showNavPanel ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <QuestionCard
            question={currentQuestion}
            totalBankCount={TOTAL_QUESTIONS_COUNT}
            queueIndex={queueIndex}
            queueLength={filteredQueue.length}
            progress={currentQuestion ? userState.progressMap[currentQuestion.id] : null}
            isBookmarked={currentQuestion ? bookmarksSet.has(currentQuestion.id) : false}
            onSelectOption={(sel) => currentQuestion && onSelectOption(currentQuestion.id, sel)}
            onCheckAnswer={() => currentQuestion && onCheckAnswer(currentQuestion)}
            onClearSelection={() => currentQuestion && onSelectOption(currentQuestion.id, [])}
            onRetryQuestion={() => currentQuestion && onRetryQuestion(currentQuestion.id)}
            onPrevious={() => {
              if (queueIndex > 0) onSelectQuestion(filteredQueue[queueIndex - 1]);
            }}
            onNext={() => {
              if (queueIndex >= 0 && queueIndex < filteredQueue.length - 1) {
                onSelectQuestion(filteredQueue[queueIndex + 1]);
              }
            }}
            onToggleBookmark={() => currentQuestion && onToggleBookmark(currentQuestion.id)}
            onToggleRevision={() => currentQuestion && onToggleRevision(currentQuestion.id)}
            hasPrevious={queueIndex > 0}
            hasNext={queueIndex >= 0 && queueIndex < filteredQueue.length - 1}
            onJumpToQuestionId={(id) => {
              const target = ALL_QUESTIONS.find((q) => q.id === id);
              if (target) handleNavigatorSelect(target);
            }}
          />
        </div>

        {showNavPanel && (
          <div className="xl:col-span-5">
            <QuestionNavigatorPanel
              compact
              progressMap={userState.progressMap}
              bookmarksSet={bookmarksSet}
              currentQuestionId={currentQuestion?.id}
              sourceFilter={filters.source}
              domainFilter={filters.domain}
              statusFilter={filters.status}
              onChangeSourceFilter={(source) => onChangeFilters({ ...filters, source })}
              onChangeDomainFilter={(domain) => onChangeFilters({ ...filters, domain })}
              onChangeStatusFilter={(status) => onChangeFilters({ ...filters, status })}
              onSelectQuestion={handleNavigatorSelect}
            />
          </div>
        )}
      </div>
    </div>
  );
}
