import { supabase, isSupabaseConfigured } from '../database/supabaseClient';

const LOCAL_STORAGE_KEY = 'aws_ccp_portal_state_v1';

export function getDefaultUserState() {
  return {
    version: 1,
    lastVisitedQuestionId: null,
    lastVisitedGlobalNumber: 1,
    progressMap: {}, // { [questionId]: { selectedAnswers, isChecked, isCorrect, attemptsCount, incorrectAttemptsCount, markedForRevision, lastAttemptedAt } }
    bookmarks: [], // array of questionIds
    mockTests: [], // completed mock test summaries + items
    activeMockExam: null, // persisted in-progress mock test across page refreshes
    dailyActivity: {}, // { 'YYYY-MM-DD': { answered: number, correct: number } }
    updatedAt: new Date().toISOString(),
  };
}

function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return getDefaultUserState();
    const parsed = JSON.parse(raw);
    return {
      ...getDefaultUserState(),
      ...parsed,
      progressMap: parsed.progressMap || {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mockTests: Array.isArray(parsed.mockTests) ? parsed.mockTests : [],
      dailyActivity: parsed.dailyActivity || {},
    };
  } catch {
    return getDefaultUserState();
  }
}

export function saveLocalState(state) {
  try {
    const payload = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch (err) {
    console.error('Failed to persist state to localStorage:', err);
    return state;
  }
}

export function clearLocalState() {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
  return getDefaultUserState();
}

export function recordDailyActivity(prevDaily, isCorrect) {
  const key = getTodayDateKey();
  const existing = prevDaily[key] || { answered: 0, correct: 0 };
  return {
    ...prevDaily,
    [key]: {
      answered: existing.answered + 1,
      correct: existing.correct + (isCorrect ? 1 : 0),
    },
  };
}

// ---------------------------------------------------------------------------
// Supabase Sync Adapter (active when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are set)
// ---------------------------------------------------------------------------
export async function fetchSupabaseState(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const [profileRes, progressRes, bookmarksRes, mocksRes, activityRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_progress').select('*').eq('user_id', userId),
    supabase.from('bookmarks').select('question_id').eq('user_id', userId),
    supabase
      .from('mock_tests')
      .select('*, mock_test_answers(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase.from('practice_activity').select('*').eq('user_id', userId),
  ]);

  const progressMap = {};
  for (const row of progressRes.data || []) {
    progressMap[row.question_id] = {
      selectedAnswers: row.selected_answers || [],
      isChecked: Boolean(row.is_checked),
      isCorrect: row.is_correct,
      attemptsCount: row.attempts_count || 0,
      incorrectAttemptsCount: row.incorrect_attempts_count || 0,
      markedForRevision: Boolean(row.marked_for_revision),
      lastAttemptedAt: row.last_attempted_at,
    };
  }

  const dailyActivity = {};
  for (const row of activityRes.data || []) {
    dailyActivity[row.activity_date] = {
      answered: row.questions_answered || 0,
      correct: row.correct_count || 0,
    };
  }

  const mockTests = (mocksRes.data || []).map((m) => ({
    id: m.id,
    startedAt: m.started_at,
    completedAt: m.completed_at,
    status: m.status,
    totalQuestions: m.total_questions,
    answeredCount: m.answered_count,
    correctCount: m.correct_count,
    incorrectCount: m.incorrect_count,
    unansweredCount: m.unanswered_count,
    rawPercentage: Number(m.raw_percentage || 0),
    estimatedScaledScore: m.estimated_scaled_score,
    passedEstimate: (m.estimated_scaled_score || 0) >= 700,
    passingBenchmark: 700,
    timeLimitSeconds: m.time_limit_seconds,
    timeConsumedSeconds: m.time_consumed_seconds,
    domainBreakdown: m.domain_breakdown || {},
    revisionQuestionIds: (m.mock_test_answers || [])
      .filter((a) => a.marked_for_review)
      .map((a) => a.question_id),
    items: (m.mock_test_answers || [])
      .sort((a, b) => a.question_order - b.question_order)
      .map((a) => ({
        questionId: a.question_id,
        questionOrder: a.question_order,
        optionOrder: a.option_order,
        selectedAnswers: a.selected_answers || [],
        isCorrect: a.is_correct,
        markedForReview: Boolean(a.marked_for_review),
      })),
  }));

  return {
    version: 1,
    lastVisitedQuestionId: profileRes.data?.last_visited_question_id || null,
    lastVisitedGlobalNumber: profileRes.data?.last_visited_global_number || 1,
    progressMap,
    bookmarks: (bookmarksRes.data || []).map((b) => b.question_id),
    mockTests,
    activeMockExam: loadLocalState().activeMockExam || null,
    dailyActivity,
    updatedAt: new Date().toISOString(),
  };
}

export async function syncLastVisitedToSupabase(userId, questionId, globalNumber) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  await supabase.from('profiles').upsert({
    id: userId,
    last_visited_question_id: questionId,
    last_visited_global_number: globalNumber,
  });
}

export async function syncQuestionProgressToSupabase(userId, questionId, entry) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  await supabase.from('user_progress').upsert(
    {
      user_id: userId,
      question_id: questionId,
      selected_answers: entry.selectedAnswers || [],
      is_checked: Boolean(entry.isChecked),
      is_correct: entry.isCorrect ?? null,
      attempts_count: entry.attemptsCount || 0,
      incorrect_attempts_count: entry.incorrectAttemptsCount || 0,
      marked_for_revision: Boolean(entry.markedForRevision),
      last_attempted_at: entry.lastAttemptedAt || new Date().toISOString(),
    },
    { onConflict: 'user_id,question_id' }
  );
}

export async function syncBookmarkToSupabase(userId, questionId, shouldBookmark) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  if (shouldBookmark) {
    await supabase
      .from('bookmarks')
      .upsert({ user_id: userId, question_id: questionId }, { onConflict: 'user_id,question_id' });
  } else {
    await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('question_id', questionId);
  }
}

export async function syncDailyActivityToSupabase(userId, dayData) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  const dateKey = getTodayDateKey();
  const entry = dayData[dateKey];
  if (!entry) return;
  await supabase.from('practice_activity').upsert(
    {
      user_id: userId,
      activity_date: dateKey,
      questions_answered: entry.answered,
      correct_count: entry.correct,
    },
    { onConflict: 'user_id,activity_date' }
  );
}

export async function syncMockTestToSupabase(userId, result) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  const { data: testRow, error } = await supabase
    .from('mock_tests')
    .insert({
      user_id: userId,
      started_at: result.startedAt,
      completed_at: result.completedAt,
      status: result.status,
      total_questions: result.totalQuestions,
      answered_count: result.answeredCount,
      correct_count: result.correctCount,
      incorrect_count: result.incorrectCount,
      unanswered_count: result.unansweredCount,
      raw_percentage: result.rawPercentage,
      estimated_scaled_score: result.estimatedScaledScore,
      time_limit_seconds: result.timeLimitSeconds,
      time_consumed_seconds: result.timeConsumedSeconds,
      domain_breakdown: result.domainBreakdown,
    })
    .select('id')
    .single();

  if (error || !testRow) {
    console.error('Failed to sync mock test to Supabase:', error);
    return;
  }

  const answerRows = (result.items || []).map((item) => ({
    mock_test_id: testRow.id,
    user_id: userId,
    question_id: item.questionId,
    question_order: item.questionOrder,
    option_order: item.optionOrder,
    selected_answers: item.selectedAnswers || [],
    is_correct: item.isCorrect,
    marked_for_review: Boolean(item.markedForReview),
  }));

  if (answerRows.length > 0) {
    await supabase.from('mock_test_answers').insert(answerRows);
  }
}
