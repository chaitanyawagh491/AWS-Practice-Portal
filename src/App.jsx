import React, { useState, useCallback } from 'react';
import AppLayout from './layouts/AppLayout';
import DashboardPage from './pages/DashboardPage';
import PracticePage from './pages/PracticePage';
import TopicsPage from './pages/TopicsPage';
import NavigatorPage from './pages/NavigatorPage';
import BookmarksAndIncorrectPage from './pages/BookmarksAndIncorrectPage';
import MockExamPage from './pages/MockExamPage';
import PerformancePage from './pages/PerformancePage';
import AuthModal from './components/AuthModal';
import ExtractionReportModal from './components/ExtractionReportModal';
import { usePortalState } from './hooks/usePortalState';
import {
  ALL_QUESTIONS,
  getQuestionByGlobalNumber,
} from './services/questionService';

export default function App() {
  const {
    userState,
    bookmarksSet,
    stats,
    authUser,
    syncStatus,
    setLastVisitedQuestion,
    updateSelectedAnswers,
    checkQuestionAnswer,
    resetQuestionAttempt,
    toggleBookmark,
    toggleMarkForRevision,
    startNewMockExam,
    updateActiveMockExam,
    submitActiveMockExam,
    abandonActiveMockExam,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
  } = usePortalState();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentQuestionId, setCurrentQuestionId] = useState(
    () => stats.resumeQuestion?.id || ALL_QUESTIONS[0]?.id
  );
  const [filters, setFilters] = useState({
    source: 'all',
    domain: 'all',
    status: 'all',
    onlyDomainNeedsReview: false,
    onlyManualVerification: false,
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const handleOpenQuestionInPractice = useCallback(
    (question) => {
      if (!question) return;
      setCurrentQuestionId(question.id);
      setLastVisitedQuestion(question);
      setActiveTab('practice');
    },
    [setLastVisitedQuestion]
  );

  const handleContinuePractice = useCallback(() => {
    const target = stats.resumeQuestion || ALL_QUESTIONS[0];
    setFilters({
      source: 'all',
      domain: 'all',
      status: 'all',
      onlyDomainNeedsReview: false,
      onlyManualVerification: false,
    });
    if (target) {
      setCurrentQuestionId(target.id);
      setLastVisitedQuestion(target);
    }
    setActiveTab('practice');
  }, [stats.resumeQuestion, setLastVisitedQuestion]);

  const handleStartPracticeWithFilter = useCallback(
    ({ source = 'all', domain = 'all', status = 'all', globalNumber = null, onlyDomainNeedsReview = false, onlyManualVerification = false }) => {
      setFilters({
        source,
        domain,
        status,
        onlyDomainNeedsReview,
        onlyManualVerification,
      });
      if (globalNumber) {
        const q = getQuestionByGlobalNumber(globalNumber);
        if (q) setCurrentQuestionId(q.id);
      } else {
        setCurrentQuestionId(null);
      }
      setActiveTab('practice');
    },
    []
  );

  const handleExportProgress = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aws-ccp-portal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AppLayout
        activeTab={activeTab}
        onNavigate={setActiveTab}
        stats={stats}
        syncStatus={syncStatus}
        authUser={authUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenReport={() => setReportModalOpen(true)}
        onContinuePractice={handleContinuePractice}
        onQuickJumpQuestion={(q) => {
          setFilters({
            source: 'all',
            domain: 'all',
            status: 'all',
            onlyDomainNeedsReview: false,
            onlyManualVerification: false,
          });
          handleOpenQuestionInPractice(q);
        }}
        activeMockInProgress={Boolean(userState.activeMockExam)}
      >
        {activeTab === 'dashboard' && (
          <DashboardPage
            stats={stats}
            userState={userState}
            onNavigate={setActiveTab}
            onContinuePractice={handleContinuePractice}
            onStartPracticeWithFilter={handleStartPracticeWithFilter}
            onOpenReport={() => setReportModalOpen(true)}
            onExportProgress={handleExportProgress}
            onImportProgress={importProgressJson}
            onResetProgress={resetAllProgress}
          />
        )}

        {activeTab === 'practice' && (
          <PracticePage
            userState={userState}
            bookmarksSet={bookmarksSet}
            currentQuestionId={currentQuestionId}
            filters={filters}
            onChangeFilters={setFilters}
            onSelectQuestion={(q) => {
              setCurrentQuestionId(q.id);
              setLastVisitedQuestion(q);
            }}
            onSelectOption={updateSelectedAnswers}
            onCheckAnswer={checkQuestionAnswer}
            onClearSelection={(qId) => updateSelectedAnswers(qId, [])}
            onRetryQuestion={resetQuestionAttempt}
            onToggleBookmark={toggleBookmark}
            onToggleRevision={toggleMarkForRevision}
            setLastVisitedQuestion={setLastVisitedQuestion}
          />
        )}

        {activeTab === 'topics' && (
          <TopicsPage
            stats={stats}
            onStartPracticeWithFilter={handleStartPracticeWithFilter}
          />
        )}

        {activeTab === 'navigator' && (
          <NavigatorPage
            userState={userState}
            bookmarksSet={bookmarksSet}
            currentQuestionId={currentQuestionId}
            filters={filters}
            onChangeFilters={setFilters}
            onOpenQuestionInPractice={handleOpenQuestionInPractice}
          />
        )}

        {(activeTab === 'bookmarks' || activeTab === 'incorrect') && (
          <BookmarksAndIncorrectPage
            initialSubTab={activeTab === 'incorrect' ? 'incorrect' : 'bookmarked'}
            userState={userState}
            bookmarksSet={bookmarksSet}
            onOpenQuestion={(q) => {
              setFilters({
                source: 'all',
                domain: 'all',
                status: 'all',
                onlyDomainNeedsReview: false,
                onlyManualVerification: false,
              });
              handleOpenQuestionInPractice(q);
            }}
            onStartPracticeWithFilter={handleStartPracticeWithFilter}
            onToggleBookmark={toggleBookmark}
            onToggleRevision={toggleMarkForRevision}
          />
        )}

        {activeTab === 'mock-exam' && (
          <MockExamPage
            userState={userState}
            onStartNewMockExam={startNewMockExam}
            onUpdateActiveMockExam={updateActiveMockExam}
            onSubmitActiveMockExam={submitActiveMockExam}
            onAbandonActiveMockExam={abandonActiveMockExam}
          />
        )}

        {activeTab === 'performance' && (
          <PerformancePage
            stats={stats}
            userState={userState}
            onOpenQuestion={(q) => {
              setFilters({
                source: 'all',
                domain: 'all',
                status: 'all',
                onlyDomainNeedsReview: false,
                onlyManualVerification: false,
              });
              handleOpenQuestionInPractice(q);
            }}
            onNavigate={setActiveTab}
          />
        )}
      </AppLayout>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        authUser={authUser}
      />

      <ExtractionReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onJumpToQuestion={(globalNum) => {
          const q = getQuestionByGlobalNumber(globalNum);
          if (q) {
            setFilters({
              source: 'all',
              domain: 'all',
              status: 'all',
              onlyDomainNeedsReview: false,
              onlyManualVerification: false,
            });
            handleOpenQuestionInPractice(q);
          }
        }}
      />
    </>
  );
}
