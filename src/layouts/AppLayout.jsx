import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Clock,
  Bookmark,
  XCircle,
  BarChart3,
  Grid3X3,
  Menu,
  X,
  Cloud,
  HardDrive,
  Search,
  Play,
  FileCheck2,
  UserCheck,
} from 'lucide-react';
import { TOTAL_QUESTIONS_COUNT, getQuestionByGlobalNumber } from '../services/questionService';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'practice', label: 'Practice All Questions', Icon: BookOpen },
  { id: 'topics', label: 'Practice by Topic', Icon: Layers },
  { id: 'mock-exam', label: 'Mock Examination', Icon: Clock },
  { id: 'navigator', label: 'Question Navigation', Icon: Grid3X3 },
  { id: 'bookmarks', label: 'Bookmarks & Revision', Icon: Bookmark },
  { id: 'incorrect', label: 'Incorrect Questions', Icon: XCircle },
  { id: 'performance', label: 'My Performance', Icon: BarChart3 },
];

export default function AppLayout({
  activeTab,
  onNavigate,
  stats,
  syncStatus,
  authUser,
  onOpenAuth,
  onOpenReport,
  onContinuePractice,
  onQuickJumpQuestion,
  activeMockInProgress,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');

  const handleQuickJumpSubmit = (e) => {
    e.preventDefault();
    const num = Number(quickJump.trim().replace(/^q/i, ''));
    if (num >= 1 && num <= TOTAL_QUESTIONS_COUNT) {
      const target = getQuestionByGlobalNumber(num);
      if (target) {
        onQuickJumpQuestion(target);
        setQuickJump('');
        setMobileMenuOpen(false);
      }
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-aws-navy text-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600/20 ring-1 ring-sky-400/30">
            <img src="/aws-portal-icon.svg" alt="AWS Portal Logo" className="h-7 w-7" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-white">AWS CLF-C02</p>
            <p className="text-[11px] font-medium text-sky-400">Practice Portal</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Continue Practice Quick Pill */}
      <div className="border-b border-slate-800/80 p-4">
        <button
          type="button"
          onClick={() => {
            onContinuePractice();
            setMobileMenuOpen(false);
          }}
          className="flex w-full items-center justify-between rounded-xl bg-aws-blue px-3.5 py-2.5 text-left text-white shadow-sm transition hover:bg-sky-600"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-100">
              {stats.attempted > 0 ? 'Resume Practice' : 'Start Practice'}
            </p>
            <p className="font-mono text-sm font-bold">
              Question {stats.resumeQuestion?.globalNumber || 1} / {stats.totalQuestions}
            </p>
          </div>
          <Play className="h-4 w-4 fill-white" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 custom-scrollbar">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          let badge = null;
          if (id === 'bookmarks' && stats.bookmarkedCount > 0) {
            badge = stats.bookmarkedCount;
          } else if (id === 'incorrect' && stats.incorrect > 0) {
            badge = stats.incorrect;
          } else if (id === 'mock-exam' && activeMockInProgress) {
            badge = 'LIVE';
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-sky-600/20 text-white ring-1 ring-sky-500/40'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                <span>{label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    badge === 'LIVE'
                      ? 'bg-amber-500 text-slate-950'
                      : id === 'incorrect'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Extraction Report & Persistence Status */}
      <div className="space-y-2 border-t border-slate-800 p-4 text-xs">
        <button
          type="button"
          onClick={() => {
            onOpenReport();
            setMobileMenuOpen(false);
          }}
          className="flex w-full items-center justify-between rounded-lg border border-slate-700/80 bg-slate-800/50 px-3 py-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <span className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-emerald-400" />
            <span>Extraction Audit</span>
          </span>
          <span className="font-mono font-semibold text-white">{stats.totalQuestions}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenAuth();
            setMobileMenuOpen(false);
          }}
          className="flex w-full items-center justify-between rounded-lg border border-slate-700/80 bg-slate-800/50 px-3 py-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <span className="flex items-center gap-2 truncate">
            {authUser ? (
              <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : syncStatus === 'local_mode' ? (
              <HardDrive className="h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <Cloud className="h-4 w-4 shrink-0 text-sky-400" />
            )}
            <span className="truncate">
              {authUser
                ? authUser.email
                : syncStatus === 'local_mode'
                  ? 'Local Persistence'
                  : 'Cloud Sync Ready'}
            </span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                  AWS Cloud Practitioner Practice Portal
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  CLF-C02 Exam Preparation · {stats.attempted}/{stats.totalQuestions} Attempted ({stats.completionPercent}%)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Quick Jump to Q# */}
              <form onSubmit={handleQuickJumpSubmit} className="hidden sm:flex items-center gap-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    min={1}
                    max={TOTAL_QUESTIONS_COUNT}
                    value={quickJump}
                    onChange={(e) => setQuickJump(e.target.value)}
                    placeholder={`Q# (1-${TOTAL_QUESTIONS_COUNT})`}
                    aria-label="Quick jump to question number"
                    className="w-36 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 font-mono text-xs text-slate-800 placeholder:font-sans focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Open
                </button>
              </form>

              <div className="hidden md:flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                <span>Accuracy:</span>
                <span className="font-mono text-sky-700">
                  {stats.attempted > 0 ? `${stats.accuracyPercent}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
