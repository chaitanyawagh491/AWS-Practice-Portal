import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ALL_QUESTIONS,
  TOTAL_QUESTIONS_COUNT,
  getQuestionById,
  getQuestionByGlobalNumber,
  OFFICIAL_DOMAINS,
} from '../services/questionService';
import {
  loadLocalState,
  saveLocalState,
  clearLocalState,
  recordDailyActivity,
  fetchSupabaseState,
  syncLastVisitedToSupabase,
  syncQuestionProgressToSupabase,
  syncBookmarkToSupabase,
  syncDailyActivityToSupabase,
  syncMockTestToSupabase,
} from '../services/storageService';
import { supabase, isSupabaseConfigured } from '../database/supabaseClient';
import { areAnswersEqual, generateMockExamPayload, evaluateMockExam } from '../utils/scoring';

export function usePortalState() {
  const [userState, setUserState] = useState(() => loadLocalState());
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState(
    isSupabaseConfigured ? 'cloud_ready' : 'local_mode'
  );

  // Always persist locally so page refreshes never lose progress
  useEffect(() => {
    saveLocalState(userState);
  }, [userState]);

  // Listen to Supabase Auth session if configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const sessionUser = data?.session?.user || null;
      setAuthUser(sessionUser);
      if (sessionUser) {
        setSyncStatus('syncing');
        const cloudState = await fetchSupabaseState(sessionUser.id);
        if (mounted && cloudState) {
          setUserState(cloudState);
          setSyncStatus('cloud_synced');
        }
      }
      setAuthLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const sessionUser = session?.user || null;
      setAuthUser(sessionUser);
      if (sessionUser) {
        setSyncStatus('syncing');
        const cloudState = await fetchSupabaseState(sessionUser.id);
        if (cloudState) {
          setUserState(cloudState);
          setSyncStatus('cloud_synced');
        }
      } else {
        setSyncStatus('cloud_ready');
      }
    });

    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, []);

  const bookmarksSet = useMemo(() => new Set(userState.bookmarks), [userState.bookmarks]);

  const setLastVisitedQuestion = useCallback(
    (question) => {
      if (!question) return;
      setUserState((prev) => {
        if (
          prev.lastVisitedQuestionId === question.id &&
          prev.lastVisitedGlobalNumber === question.globalNumber
        ) {
          return prev;
        }
        return {
          ...prev,
          lastVisitedQuestionId: question.id,
          lastVisitedGlobalNumber: question.globalNumber,
        };
      });
      if (authUser) {
        syncLastVisitedToSupabase(authUser.id, question.id, question.globalNumber);
      }
    },
    [authUser]
  );

  const updateSelectedAnswers = useCallback((questionId, selectedAnswers) => {
    setUserState((prev) => {
      const existing = prev.progressMap[questionId] || {};
      return {
        ...prev,
        progressMap: {
          ...prev.progressMap,
          [questionId]: {
            selectedAnswers,
            isChecked: existing.isChecked || false,
            isCorrect: existing.isCorrect ?? null,
            attemptsCount: existing.attemptsCount || 0,
            incorrectAttemptsCount: existing.incorrectAttemptsCount || 0,
            markedForRevision: existing.markedForRevision || false,
            lastAttemptedAt: existing.lastAttemptedAt || null,
          },
        },
      };
    });
  }, []);

  const checkQuestionAnswer = useCallback(
    (question, overrideSelection) => {
      if (!question) return null;
      let resultEntry = null;
      let updatedDaily = null;

      setUserState((prev) => {
        const existing = prev.progressMap[question.id] || {};
        const selected = overrideSelection ?? existing.selectedAnswers ?? [];
        if (selected.length === 0) return prev;

        const hasKey = !question.needsManualVerification && question.correctAnswers?.length > 0;
        const isCorrect = hasKey ? areAnswersEqual(selected, question.correctAnswers) : null;
        const prevAttempts = existing.attemptsCount || 0;
        const prevIncorrect = existing.incorrectAttemptsCount || 0;

        resultEntry = {
          selectedAnswers: selected,
          isChecked: true,
          isCorrect,
          attemptsCount: prevAttempts + 1,
          incorrectAttemptsCount:
            isCorrect === false ? prevIncorrect + 1 : prevIncorrect,
          markedForRevision: existing.markedForRevision || false,
          lastAttemptedAt: new Date().toISOString(),
        };

        updatedDaily =
          isCorrect !== null
            ? recordDailyActivity(prev.dailyActivity, isCorrect)
            : prev.dailyActivity;

        return {
          ...prev,
          lastVisitedQuestionId: question.id,
          lastVisitedGlobalNumber: question.globalNumber,
          progressMap: {
            ...prev.progressMap,
            [question.id]: resultEntry,
          },
          dailyActivity: updatedDaily,
        };
      });

      if (authUser && resultEntry) {
        syncQuestionProgressToSupabase(authUser.id, question.id, resultEntry);
        if (updatedDaily) {
          syncDailyActivityToSupabase(authUser.id, updatedDaily);
        }
      }
      return resultEntry;
    },
    [authUser]
  );

  const resetQuestionAttempt = useCallback(
    (questionId) => {
      let updatedEntry = null;
      setUserState((prev) => {
        const existing = prev.progressMap[questionId] || {};
        updatedEntry = {
          ...existing,
          selectedAnswers: [],
          isChecked: false,
          isCorrect: null,
        };
        return {
          ...prev,
          progressMap: {
            ...prev.progressMap,
            [questionId]: updatedEntry,
          },
        };
      });
      if (authUser && updatedEntry) {
        syncQuestionProgressToSupabase(authUser.id, questionId, updatedEntry);
      }
    },
    [authUser]
  );

  const toggleBookmark = useCallback(
    (questionId) => {
      let shouldAdd = false;
      setUserState((prev) => {
        const exists = prev.bookmarks.includes(questionId);
        shouldAdd = !exists;
        return {
          ...prev,
          bookmarks: exists
            ? prev.bookmarks.filter((id) => id !== questionId)
            : [...prev.bookmarks, questionId],
        };
      });
      if (authUser) {
        syncBookmarkToSupabase(authUser.id, questionId, shouldAdd);
      }
    },
    [authUser]
  );

  const toggleMarkForRevision = useCallback(
    (questionId) => {
      let updatedEntry = null;
      setUserState((prev) => {
        const existing = prev.progressMap[questionId] || {};
        updatedEntry = {
          selectedAnswers: existing.selectedAnswers || [],
          isChecked: existing.isChecked || false,
          isCorrect: existing.isCorrect ?? null,
          attemptsCount: existing.attemptsCount || 0,
          incorrectAttemptsCount: existing.incorrectAttemptsCount || 0,
          markedForRevision: !existing.markedForRevision,
          lastAttemptedAt: existing.lastAttemptedAt || null,
        };
        return {
          ...prev,
          progressMap: {
            ...prev.progressMap,
            [questionId]: updatedEntry,
          },
        };
      });
      if (authUser && updatedEntry) {
        syncQuestionProgressToSupabase(authUser.id, questionId, updatedEntry);
      }
    },
    [authUser]
  );

  // Mock examination lifecycle
  const startNewMockExam = useCallback(() => {
    const items = generateMockExamPayload(ALL_QUESTIONS);
    const active = {
      id: `mock-${Date.now()}`,
      startedAt: new Date().toISOString(),
      timeLimitSeconds: 90 * 60,
      remainingSeconds: 90 * 60,
      currentIndex: 0,
      items,
    };
    setUserState((prev) => ({
      ...prev,
      activeMockExam: active,
    }));
    return active;
  }, []);

  const updateActiveMockExam = useCallback((updater) => {
    setUserState((prev) => {
      if (!prev.activeMockExam) return prev;
      const nextActive =
        typeof updater === 'function' ? updater(prev.activeMockExam) : updater;
      return {
        ...prev,
        activeMockExam: nextActive,
      };
    });
  }, []);

  const submitActiveMockExam = useCallback(
    (status = 'completed') => {
      let finalized = null;
      setUserState((prev) => {
        if (!prev.activeMockExam) return prev;
        const active = prev.activeMockExam;
        const consumed = active.timeLimitSeconds - (active.remainingSeconds ?? 0);
        finalized = evaluateMockExam({
          id: active.id,
          startedAt: active.startedAt,
          examItems: active.items,
          questionLookup: getQuestionById,
          timeConsumedSeconds: consumed,
          status,
        });
        return {
          ...prev,
          activeMockExam: null,
          mockTests: [finalized, ...prev.mockTests],
        };
      });
      if (authUser && finalized) {
        syncMockTestToSupabase(authUser.id, finalized);
      }
      return finalized;
    },
    [authUser]
  );

  const abandonActiveMockExam = useCallback(() => {
    setUserState((prev) => ({
      ...prev,
      activeMockExam: null,
    }));
  }, []);

  const exportProgressJson = useCallback(() => {
    return JSON.stringify(userState, null, 2);
  }, [userState]);

  const importProgressJson = useCallback((jsonString) => {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object' || !parsed.progressMap) {
      throw new Error('Invalid progress backup file.');
    }
    setUserState((prev) => ({
      ...prev,
      ...parsed,
      activeMockExam: null,
    }));
  }, []);

  const resetAllProgress = useCallback(() => {
    const fresh = clearLocalState();
    setUserState(fresh);
  }, []);

  // Computed dashboard & analytics stats (100% dynamic)
  const stats = useMemo(() => {
    let attempted = 0;
    let correct = 0;
    let incorrect = 0;
    let revisionCount = 0;

    const domainBreakdown = {};
    for (const dom of OFFICIAL_DOMAINS) {
      domainBreakdown[dom.id] = {
        ...dom,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        accuracyPercent: 0,
        completionPercent: 0,
      };
    }

    const frequentlyIncorrect = [];

    for (const q of ALL_QUESTIONS) {
      const domStat = domainBreakdown[q.domain];
      if (domStat) domStat.total += 1;

      const p = userState.progressMap[q.id];
      if (p?.markedForRevision) revisionCount += 1;

      if (p?.isChecked) {
        attempted += 1;
        if (domStat) domStat.attempted += 1;

        if (p.isCorrect === true) {
          correct += 1;
          if (domStat) domStat.correct += 1;
        } else if (p.isCorrect === false) {
          incorrect += 1;
          if (domStat) domStat.incorrect += 1;
        }
      }

      if ((p?.incorrectAttemptsCount || 0) > 0) {
        frequentlyIncorrect.push({
          question: q,
          incorrectAttemptsCount: p.incorrectAttemptsCount,
          currentlyIncorrect: p.isChecked && p.isCorrect === false,
        });
      }
    }

    frequentlyIncorrect.sort(
      (a, b) =>
        b.incorrectAttemptsCount - a.incorrectAttemptsCount ||
        a.question.globalNumber - b.question.globalNumber
    );

    for (const domStat of Object.values(domainBreakdown)) {
      domStat.accuracyPercent =
        domStat.correct + domStat.incorrect > 0
          ? Math.round((domStat.correct / (domStat.correct + domStat.incorrect)) * 100)
          : 0;
      domStat.completionPercent =
        domStat.total > 0 ? Math.round((domStat.attempted / domStat.total) * 100) : 0;
    }

    const unattempted = Math.max(0, TOTAL_QUESTIONS_COUNT - attempted);
    const gradedCount = correct + incorrect;
    const accuracyPercent = gradedCount > 0 ? Math.round((correct / gradedCount) * 100) : 0;
    const completionPercent =
      TOTAL_QUESTIONS_COUNT > 0 ? Math.round((attempted / TOTAL_QUESTIONS_COUNT) * 100) : 0;

    // Determine exact resume question: if last visited was checked, suggest next sequential question (or stay if last)
    const lastVisitedQ =
      (userState.lastVisitedQuestionId && getQuestionById(userState.lastVisitedQuestionId)) ||
      getQuestionByGlobalNumber(userState.lastVisitedGlobalNumber || 1) ||
      ALL_QUESTIONS[0];

    const lastProg = lastVisitedQ ? userState.progressMap[lastVisitedQ.id] : null;
    const resumeQuestion =
      lastVisitedQ && lastProg?.isChecked && lastVisitedQ.globalNumber < TOTAL_QUESTIONS_COUNT
        ? getQuestionByGlobalNumber(lastVisitedQ.globalNumber + 1) || lastVisitedQ
        : lastVisitedQ;

    const weakDomains = Object.values(domainBreakdown)
      .filter((d) => d.attempted > 0)
      .sort((a, b) => a.accuracyPercent - b.accuracyPercent);

    return {
      totalQuestions: TOTAL_QUESTIONS_COUNT,
      attempted,
      correct,
      incorrect,
      unattempted,
      accuracyPercent,
      completionPercent,
      bookmarkedCount: userState.bookmarks.length,
      revisionCount,
      mockTestsCompleted: userState.mockTests.length,
      lastVisitedQuestion: lastVisitedQ,
      resumeQuestion,
      domainBreakdown,
      weakDomains,
      frequentlyIncorrect,
    };
  }, [userState.progressMap, userState.bookmarks, userState.mockTests, userState.lastVisitedQuestionId, userState.lastVisitedGlobalNumber]);

  return {
    userState,
    bookmarksSet,
    stats,
    authUser,
    authLoading,
    syncStatus,
    isSupabaseConfigured,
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
  };
}
