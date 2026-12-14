import React, { useState, useMemo } from 'react';
import {
  Bookmark,
  XCircle,
  Flag,
  Play,
  Trash2,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ALL_QUESTIONS } from '../services/questionService';
import DomainBadge from '../components/DomainBadge';

export default function BookmarksAndIncorrectPage({
  initialSubTab = 'bookmarked',
  userState,
  bookmarksSet,
  onOpenQuestion,
  onStartPracticeWithFilter,
  onToggleBookmark,
  onToggleRevision,
}) {
  const [subTab, setSubTab] = useState(initialSubTab);

  // Sync subTab when user switches sidebar between Bookmarks & Incorrect Questions
  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const lists = useMemo(() => {
    const bookmarked = [];
    const incorrect = [];
    const revision = [];
    const manualVerif = [];

    for (const q of ALL_QUESTIONS) {
      const p = userState.progressMap[q.id];
      if (bookmarksSet.has(q.id)) bookmarked.push(q);
      if (p?.isChecked && p.isCorrect === false) incorrect.push(q);
      if (p?.markedForRevision) revision.push(q);
      if (q.needsManualVerification) manualVerif.push(q);
    }
    return { bookmarked, incorrect, revision, manualVerif };
  }, [userState.progressMap, bookmarksSet]);

  const activeItems = lists[subTab] || [];

  const handlePracticeQueue = () => {
    if (subTab === 'bookmarked') {
      onStartPracticeWithFilter({ source: 'all', domain: 'all', status: 'bookmarked' });
    } else if (subTab === 'incorrect') {
      onStartPracticeWithFilter({ source: 'all', domain: 'all', status: 'incorrect' });
    } else if (subTab === 'revision') {
      onStartPracticeWithFilter({ source: 'all', domain: 'all', status: 'revision' });
    } else if (subTab === 'manualVerif') {
      onStartPracticeWithFilter({
        source: 'all',
        domain: 'all',
        status: 'all',
        onlyManualVerification: true,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {subTab === 'incorrect'
              ? 'Incorrect Questions & Targeted Drill'
              : 'Bookmarks & Revision Queue'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Review saved questions, drill previously missed items, or check questions flagged for revision.
          </p>
        </div>

        {activeItems.length > 0 && (
          <button
            type="button"
            onClick={handlePracticeQueue}
            className="inline-flex items-center gap-2 rounded-xl bg-aws-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700"
          >
            <Play className="h-4 w-4 fill-white" />
            Practice Queue ({activeItems.length})
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'bookmarked', label: 'Bookmarked', count: lists.bookmarked.length, Icon: Bookmark },
          { id: 'incorrect', label: 'Incorrect Questions', count: lists.incorrect.length, Icon: XCircle },
          { id: 'revision', label: 'Marked for Revision', count: lists.revision.length, Icon: Flag },
          { id: 'manualVerif', label: 'Needs PDF Verification', count: lists.manualVerif.length, Icon: AlertTriangle },
        ].map(({ id, label, count, Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                active
                  ? 'border-aws-blue bg-aws-blue text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Items List */}
      {activeItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-bold text-slate-700">No questions in this queue yet</p>
          <p className="mt-1 text-xs text-slate-500">
            {subTab === 'incorrect'
              ? 'Questions you answer incorrectly during practice will appear here automatically for targeted review.'
              : 'Use the Bookmark or Mark for Revision buttons while practicing to build your custom review deck.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {activeItems.map((q) => {
            const p = userState.progressMap[q.id];
            return (
              <div
                key={q.id}
                className="flex flex-col justify-between gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      Q{q.globalNumber}
                    </span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {q.id}
                    </span>
                    <DomainBadge domain={q.domain} size="xs" />
                    {p?.isChecked && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          p.isCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.isCorrect ? 'Correct' : `Incorrect (${p.incorrectAttemptsCount}x)`}
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm text-slate-800">{q.question}</p>
                  {q.needsManualVerification && (
                    <p className="text-xs text-amber-700">{q.verificationReason}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenQuestion(q)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {subTab === 'bookmarked' && (
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(q.id)}
                      title="Remove bookmark"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  {subTab === 'revision' && (
                    <button
                      type="button"
                      onClick={() => onToggleRevision(q.id)}
                      title="Clear revision flag"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
