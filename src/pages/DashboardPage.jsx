import React from 'react';
import {
  Play,
  BookOpen,
  Layers,
  Clock,
  Bookmark,
  XCircle,
  BarChart3,
  Grid3X3,
  CheckCircle2,
  HelpCircle,
  Target,
  Award,
  FileText,
  ArrowRight,
  Download,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { AccuracyRing, DomainMasteryBars } from '../components/Charts';
import {
  EXTRACTION_REPORT,
  getSourceSummary,
} from '../services/questionService';

export default function DashboardPage({
  stats,
  userState,
  onNavigate,
  onContinuePractice,
  onStartPracticeWithFilter,
  onOpenReport,
  onExportProgress,
  onImportProgress,
  onResetProgress,
}) {
  const sourceSummary = getSourceSummary();
  const resumeNum = stats.resumeQuestion?.globalNumber || 1;
  const lastVisitedNum = stats.lastVisitedQuestion?.globalNumber || 1;

  const sectionCards = [
    {
      id: 'continue',
      title: 'Continue Practice',
      desc:
        stats.attempted > 0
          ? `Resume seamlessly at Question ${resumeNum} (${stats.resumeQuestion?.id}).`
          : `Start from Question 1 (${stats.resumeQuestion?.id}).`,
      badge: `Q${resumeNum}`,
      Icon: Play,
      accent: 'bg-aws-blue text-white',
      onClick: onContinuePractice,
      primary: true,
    },
    {
      id: 'all',
      title: 'Practice All Questions',
      desc: `Sequential practice across all ${stats.totalQuestions} questions from PDF 1 & PDF 2.`,
      badge: `${stats.totalQuestions} Qs`,
      Icon: BookOpen,
      accent: 'bg-sky-50 text-sky-700',
      onClick: () =>
        onStartPracticeWithFilter({ source: 'all', domain: 'all', status: 'all', globalNumber: 1 }),
    },
    {
      id: 'topics',
      title: 'Practice by Topic',
      desc: 'Study by official CLF-C02 exam domains & track topic-wise accuracy.',
      badge: '4 Domains',
      Icon: Layers,
      accent: 'bg-indigo-50 text-indigo-700',
      onClick: () => onNavigate('topics'),
    },
    {
      id: 'mock',
      title: 'Mock Examination',
      desc: '65-question timed simulation (90 mins) with Estimated Practice Score / 1000.',
      badge: userState.activeMockExam ? 'In Progress' : '65 Qs · 90m',
      Icon: Clock,
      accent: 'bg-amber-50 text-amber-700',
      onClick: () => onNavigate('mock-exam'),
    },
    {
      id: 'bookmarks',
      title: 'Bookmarked Questions',
      desc: 'Review saved questions and items marked for revision.',
      badge: `${stats.bookmarkedCount} Saved`,
      Icon: Bookmark,
      accent: 'bg-yellow-50 text-yellow-700',
      onClick: () => onNavigate('bookmarks'),
    },
    {
      id: 'incorrect',
      title: 'Incorrect Questions',
      desc: 'Targeted drill on questions you previously answered incorrectly.',
      badge: `${stats.incorrect} Missed`,
      Icon: XCircle,
      accent: 'bg-rose-50 text-rose-700',
      onClick: () => onNavigate('incorrect'),
    },
    {
      id: 'performance',
      title: 'My Performance',
      desc: 'View daily activity, domain mastery charts, weak areas, and mock history.',
      badge: `${stats.accuracyPercent}% Acc`,
      Icon: BarChart3,
      accent: 'bg-emerald-50 text-emerald-700',
      onClick: () => onNavigate('performance'),
    },
    {
      id: 'navigation',
      title: 'Question Navigation',
      desc: `Color-coded grid of all ${stats.totalQuestions} questions with instant # jump.`,
      badge: '1–' + stats.totalQuestions,
      Icon: Grid3X3,
      accent: 'bg-slate-100 text-slate-700',
      onClick: () => onNavigate('navigator'),
    },
  ];

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportProgress(String(reader.result));
      } catch (err) {
        alert(err.message || 'Could not import backup JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Welcome / Resume Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-aws-navy via-slate-900 to-sky-950 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
              <span>AWS Certified Cloud Practitioner (CLF-C02)</span>
              <span>•</span>
              <span>{stats.totalQuestions} Verified Bank</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {stats.attempted > 0
                ? `Welcome back! Continue from Question ${resumeNum}.`
                : 'Master the AWS Cloud Practitioner Exam'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              {stats.attempted > 0
                ? `You have completed ${stats.attempted} of ${stats.totalQuestions} questions (${stats.completionPercent}%) with ${stats.accuracyPercent}% accuracy. Last visited: Question ${lastVisitedNum}.`
                : `Practice all ${stats.totalQuestions} real exam questions from two independent PDF sources, track domain mastery, and take realistic 65-question timed mock examinations.`}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onContinuePractice}
                className="inline-flex items-center gap-2 rounded-xl bg-aws-amber px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                {stats.attempted > 0 ? `Continue Practice (Q${resumeNum})` : 'Start Practice (Q1)'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('mock-exam')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/70 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <Clock className="h-4 w-4 text-sky-400" />
                {userState.activeMockExam ? 'Resume Mock Exam' : 'Start 65-Q Mock Exam'}
              </button>
            </div>
          </div>

          {/* Right Quick Progress Ring */}
          <div className="flex items-center gap-6 self-start rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4 backdrop-blur lg:self-center">
            <div className="text-center">
              <p className="font-mono text-2xl font-bold text-white">{stats.completionPercent}%</p>
              <p className="text-[11px] font-medium text-slate-400">Bank Completed</p>
              <div className="mt-2 h-1.5 w-24 overflow-hidden rounded-full bg-slate-700">
                <div
                  className="h-full rounded-full bg-sky-400"
                  style={{ width: `${stats.completionPercent}%` }}
                />
              </div>
            </div>
            <div className="h-12 w-px bg-slate-700" />
            <div className="text-center">
              <p className="font-mono text-2xl font-bold text-emerald-400">
                {stats.attempted > 0 ? `${stats.accuracyPercent}%` : '—'}
              </p>
              <p className="text-[11px] font-medium text-slate-400">Overall Accuracy</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {stats.correct}✓ / {stats.incorrect}✗
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10 Key Dashboard Metrics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total Questions', value: stats.totalQuestions, Icon: FileText, tone: 'text-slate-700' },
          { label: 'Attempted', value: stats.attempted, Icon: Target, tone: 'text-sky-700' },
          { label: 'Correct Answers', value: stats.correct, Icon: CheckCircle2, tone: 'text-emerald-700' },
          { label: 'Incorrect Answers', value: stats.incorrect, Icon: XCircle, tone: 'text-rose-700' },
          { label: 'Unattempted', value: stats.unattempted, Icon: HelpCircle, tone: 'text-slate-600' },
          { label: 'Overall Accuracy', value: `${stats.accuracyPercent}%`, Icon: Award, tone: 'text-sky-700' },
          { label: 'Completion', value: `${stats.completionPercent}%`, Icon: BarChart3, tone: 'text-indigo-700' },
          { label: 'Last Visited', value: `Q${lastVisitedNum}`, Icon: Play, tone: 'text-slate-900' },
          { label: 'Bookmarked', value: stats.bookmarkedCount, Icon: Bookmark, tone: 'text-amber-700' },
          { label: 'Mock Tests Done', value: stats.mockTestsCompleted, Icon: Clock, tone: 'text-purple-700' },
        ].map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.tone}`} />
              </div>
              <p className={`mt-2 font-mono text-xl font-bold ${kpi.tone}`}>{kpi.value}</p>
            </div>
          );
        })}
      </section>

      {/* 8 Core Portal Sections */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Study Modules & Quick Actions</h3>
          <span className="text-xs text-slate-500">Select a module to begin</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sectionCards.map((card) => {
            const Icon = card.Icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className={`group flex flex-col justify-between rounded-xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                  card.primary
                    ? 'border-sky-200 bg-gradient-to-br from-white to-sky-50/70 ring-1 ring-sky-500/20'
                    : 'border-slate-200 bg-white hover:border-sky-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {card.badge}
                    </span>
                  </div>
                  <h4 className="mt-4 text-sm font-bold text-slate-900 group-hover:text-aws-blue">
                    {card.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{card.desc}</p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-aws-blue">
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Domain Progress + Question Source Breakdown */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">CLF-C02 Exam Domain Readiness</h3>
              <p className="text-xs text-slate-500">
                Organized by official AWS Cloud Practitioner domain weightings
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('topics')}
              className="text-xs font-semibold text-aws-blue hover:underline"
            >
              Practice by Domain →
            </button>
          </div>
          <DomainMasteryBars domains={Object.values(stats.domainBreakdown)} />
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h3 className="text-base font-bold text-slate-900">Independent PDF Sources</h3>
            <p className="text-xs text-slate-500">
              Preserved separately with permanent IDs (`PDF1-Q*` & `PDF2-Q*`)
            </p>
            <div className="mt-4 space-y-3">
              {Object.values(sourceSummary).map((src) => (
                <button
                  key={src.code}
                  type="button"
                  onClick={() =>
                    onStartPracticeWithFilter({ source: src.code, domain: 'all', status: 'all' })
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{src.label}</p>
                    <p className="text-[11px] text-slate-500">Click to practice this source</p>
                  </div>
                  <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-aws-blue border border-slate-200">
                    {src.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-around gap-4 border-t border-slate-100 pt-4">
            <AccuracyRing
              percentage={stats.accuracyPercent}
              label="Accuracy"
              sublabel={`${stats.correct}/${stats.correct + stats.incorrect || 0}`}
              size={96}
              color="#0284C7"
            />
            <AccuracyRing
              percentage={stats.completionPercent}
              label="Completion"
              sublabel={`${stats.attempted}/${stats.totalQuestions}`}
              size={96}
              color="#10B981"
            />
          </div>
        </div>
      </section>

      {/* Data Persistence & Audit Controls */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Data Integrity & Backup:</span>{' '}
          {EXTRACTION_REPORT.verifiedAnswersCount} verified keys ·{' '}
          {EXTRACTION_REPORT.needsManualVerificationCount} flagged for manual review ·{' '}
          {EXTRACTION_REPORT.duplicateGroupCount} duplicate groups tracked.
          <button
            type="button"
            onClick={onOpenReport}
            className="ml-2 font-semibold text-aws-blue hover:underline"
          >
            View Full Extraction Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportProgress}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Backup
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" /> Import Backup
            <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Reset all local practice progress, bookmarks, and mock test history? This cannot be undone.'
                )
              ) {
                onResetProgress();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Progress
          </button>
        </div>
      </section>
    </div>
  );
}
