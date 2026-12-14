import React from 'react';
import QuestionNavigatorPanel from '../components/QuestionNavigatorPanel';

export default function NavigatorPage({
  userState,
  bookmarksSet,
  currentQuestionId,
  filters,
  onChangeFilters,
  onOpenQuestionInPractice,
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Full Question Number Navigation</h2>
        <p className="mt-1 text-sm text-slate-600">
          Jump directly to any global question number (1–{Object.keys(userState.progressMap).length >= 0 ? '1240' : ''}), filter by PDF source, CLF-C02 domain, or attempt status, and click any numbered tile to open it in Practice Mode.
        </p>
      </div>

      <QuestionNavigatorPanel
        compact={false}
        progressMap={userState.progressMap}
        bookmarksSet={bookmarksSet}
        currentQuestionId={currentQuestionId}
        sourceFilter={filters.source}
        domainFilter={filters.domain}
        statusFilter={filters.status}
        onChangeSourceFilter={(source) => onChangeFilters({ ...filters, source })}
        onChangeDomainFilter={(domain) => onChangeFilters({ ...filters, domain })}
        onChangeStatusFilter={(status) => onChangeFilters({ ...filters, status })}
        onSelectQuestion={onOpenQuestionInPractice}
      />
    </div>
  );
}
