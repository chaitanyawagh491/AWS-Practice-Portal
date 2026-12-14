import React, { useState, useMemo, useEffect } from 'react';
import { Search, ArrowRight, Filter } from 'lucide-react';
import {
  ALL_QUESTIONS,
  OFFICIAL_DOMAINS,
  filterQuestions,
  getQuestionByGlobalNumber,
} from '../services/questionService';

const STATUS_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'attempted', label: 'Attempted' },
  { id: 'correct', label: 'Correct' },
  { id: 'incorrect', label: 'Incorrect' },
  { id: 'unattempted', label: 'Unattempted' },
  { id: 'bookmarked', label: 'Bookmarked' },
  { id: 'revision', label: 'Revision' },
];

export default function QuestionNavigatorPanel({
  progressMap = {},
  bookmarksSet = new Set(),
  currentQuestionId,
  sourceFilter = 'all',
  domainFilter = 'all',
  statusFilter = 'all',
  onChangeSourceFilter,
  onChangeDomainFilter,
  onChangeStatusFilter,
  onSelectQuestion,
  compact = false,
}) {
  const [jumpInput, setJumpInput] = useState('');
  const [keywordFilter, setKeywordFilter] = useState('');
  const [jumpMessage, setJumpMessage] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [showAllMode, setShowAllMode] = useState(false);

  const PAGE_SIZE = compact ? 100 : 120;

  const filteredQuestions = useMemo(() => {
    return filterQuestions({
      questions: ALL_QUESTIONS,
      progressMap,
      bookmarksSet,
      statusFilter,
      sourceFilter,
      domainFilter,
      searchQuery: keywordFilter,
    });
  }, [progressMap, bookmarksSet, statusFilter, sourceFilter, domainFilter, keywordFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));

  // Keep page synced to current question if visible in filteredQuestions
  useEffect(() => {
    if (!currentQuestionId) return;
    const idx = filteredQuestions.findIndex((q) => q.id === currentQuestionId);
    if (idx >= 0) {
      setPageIndex(Math.floor(idx / PAGE_SIZE));
    } else if (pageIndex >= totalPages) {
      setPageIndex(0);
    }
  }, [currentQuestionId, filteredQuestions, PAGE_SIZE, totalPages]);

  const displayedQuestions = useMemo(() => {
    if (showAllMode) return filteredQuestions;
    const start = pageIndex * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, showAllMode, pageIndex, PAGE_SIZE]);

  const handleDirectJump = (e) => {
    e.preventDefault();
    const cleaned = jumpInput.trim().replace(/^q/i, '');
    if (!cleaned) return;

    if (/^\d+$/.test(cleaned)) {
      const targetNum = Number(cleaned);
      // First check inside active filtered slice if original/global matches; prefer exact global Q-number
      const exactGlobal = getQuestionByGlobalNumber(targetNum);
      if (exactGlobal) {
        setJumpMessage('');
        onSelectQuestion(exactGlobal);
        return;
      }
      setJumpMessage(`Question Q${targetNum} not found (valid range: 1–${ALL_QUESTIONS.length}).`);
      return;
    }

    // Also allow jumping by permanent ID like PDF2-Q050
    const byId = ALL_QUESTIONS.find((q) => q.id.toLowerCase() === jumpInput.trim().toLowerCase());
    if (byId) {
      setJumpMessage('');
      onSelectQuestion(byId);
      return;
    }

    setJumpMessage('Enter a question number (e.g. 350) or ID (e.g. PDF2-Q050).');
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Question Number Navigator</h3>
            <p className="text-xs text-slate-500">
              Showing {filteredQuestions.length} of {ALL_QUESTIONS.length} questions
            </p>
          </div>

          {/* Direct Jump by Number */}
          <form onSubmit={handleDirectJump} className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={jumpInput}
                onChange={(e) => {
                  setJumpInput(e.target.value);
                  setJumpMessage('');
                }}
                placeholder="Jump to # (e.g. 350)"
                aria-label="Jump to question number"
                className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none sm:w-44"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Go <ArrowRight className="h-3 w-3" />
            </button>
          </form>
        </div>

        {jumpMessage && (
          <p className="mt-2 text-xs font-medium text-rose-600">{jumpMessage}</p>
        )}

        {/* Filters */}
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChangeStatusFilter?.(opt.id);
                    setPageIndex(0);
                  }}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-aws-blue text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className={compact ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-3'}>
            <select
              value={sourceFilter}
              onChange={(e) => {
                onChangeSourceFilter?.(e.target.value);
                setPageIndex(0);
              }}
              aria-label="Filter by PDF source"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="all">All PDF Sources ({ALL_QUESTIONS.length})</option>
              <option value="PDF1">PDF 1 — PrepAway (429)</option>
              <option value="PDF2">PDF 2 — ExamTopics (811)</option>
            </select>

            <select
              value={domainFilter}
              onChange={(e) => {
                onChangeDomainFilter?.(e.target.value);
                setPageIndex(0);
              }}
              aria-label="Filter by CLF-C02 domain"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="all">All CLF-C02 Domains</option>
              {OFFICIAL_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.weightPercent}%)
                </option>
              ))}
            </select>

            <div className={compact ? 'relative sm:col-span-2' : 'relative'}>
              <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={keywordFilter}
                onChange={(e) => {
                  setKeywordFilter(e.target.value);
                  setPageIndex(0);
                }}
                placeholder="Filter text or keyword..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Color Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-sky-600" /> Current
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-emerald-500" /> Correct
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-rose-500" /> Incorrect
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-amber-400" /> Bookmarked / Revision
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-slate-200" /> Not Attempted
          </span>
        </div>
      </div>

      {/* Pagination Tabs for Large Question Bank */}
      {filteredQuestions.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {!showAllMode &&
              Array.from({ length: totalPages }).map((_, idx) => {
                const startQ = filteredQuestions[idx * PAGE_SIZE]?.globalNumber;
                const endQ =
                  filteredQuestions[Math.min((idx + 1) * PAGE_SIZE - 1, filteredQuestions.length - 1)]
                    ?.globalNumber;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPageIndex(idx)}
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                      pageIndex === idx
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {startQ}–{endQ}
                  </button>
                );
              })}
          </div>
          <button
            type="button"
            onClick={() => setShowAllMode((v) => !v)}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            {showAllMode ? 'Paginate (100/page)' : `Show all ${filteredQuestions.length}`}
          </button>
        </div>
      )}

      {/* Numbered Grid */}
      <div className={`p-4 ${compact ? 'max-h-[380px] overflow-y-auto custom-scrollbar' : ''}`}>
        {displayedQuestions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No questions match the selected filters.
          </p>
        ) : (
          <div
            className={`grid gap-1.5 ${
              compact
                ? 'grid-cols-5 sm:grid-cols-8'
                : 'grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12'
            }`}
          >
            {displayedQuestions.map((q) => {
              const p = progressMap[q.id];
              const isCurrent = q.id === currentQuestionId;
              const isBookmarked = bookmarksSet.has(q.id);
              const isRevision = Boolean(p?.markedForRevision);
              const isFlagged = isBookmarked || isRevision;

              let btnClass = 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200';
              if (isCurrent) {
                btnClass = 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-300 font-bold';
              } else if (p?.isChecked && p.isCorrect === true) {
                btnClass = 'bg-emerald-500 text-white border-emerald-600 hover:bg-emerald-600';
              } else if (p?.isChecked && p.isCorrect === false) {
                btnClass = 'bg-rose-500 text-white border-rose-600 hover:bg-rose-600';
              } else if (isFlagged) {
                btnClass = 'bg-amber-400 text-slate-900 border-amber-500 hover:bg-amber-500';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelectQuestion(q)}
                  title={`${q.id} (Q${q.globalNumber}) — ${q.domain}${isFlagged ? ' [Bookmarked/Revision]' : ''}`}
                  className={`relative flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition ${btnClass}`}
                >
                  {q.globalNumber}
                  {isFlagged && !isCurrent && p?.isChecked && (
                    <span
                      className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-400"
                      title="Bookmarked / Marked for revision"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
