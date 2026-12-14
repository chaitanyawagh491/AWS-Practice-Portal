import { OFFICIAL_DOMAINS } from '../services/questionService';

export const MOCK_EXAM_QUESTION_COUNT = 65;
export const MOCK_EXAM_SCORED_COUNT = 50;
export const MOCK_EXAM_UNSCORED_COUNT = 15;
export const MOCK_EXAM_DURATION_SECONDS = 90 * 60; // 90 minutes = 5,400 seconds
export const OFFICIAL_PASSING_BENCHMARK = 700;
export const OFFICIAL_MAX_SCORE = 1000;
export const OFFICIAL_MIN_SCORE = 100;

/**
 * Compare selected canonical option keys against correct answer keys (order-independent).
 */
export function areAnswersEqual(selected = [], correct = []) {
  if (!Array.isArray(selected) || !Array.isArray(correct) || correct.length === 0) {
    return false;
  }
  const sSet = new Set(selected);
  const cSet = new Set(correct);
  if (sSet.size !== cSet.size) return false;
  for (const item of cSet) {
    if (!sSet.has(item)) return false;
  }
  return true;
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Check whether enough valid questions exist to start a full 65-question CLF-C02 mock exam.
 */
export function getEligibleMockQuestions(allQuestions) {
  const seenDupGroups = new Set();
  const eligible = [];

  for (const q of allQuestions) {
    // Exclude questions without a verified answer key (Strict Rule 6 & 9)
    if (q.needsManualVerification || !q.correctAnswers || q.correctAnswers.length === 0) {
      continue;
    }
    // Avoid picking two identical duplicates inside the same mock exam pool
    if (q.duplicateGroupId) {
      if (seenDupGroups.has(q.duplicateGroupId)) continue;
      seenDupGroups.add(q.duplicateGroupId);
    }
    eligible.push(q);
  }
  return eligible;
}

/**
 * Generate a 65-question CLF-C02 balanced mock exam:
 * - Follows official domain weights (24%, 30%, 34%, 12%) as closely as possible
 * - Includes both single-answer and multiple-response questions
 * - Randomizes question order
 * - Randomizes option order per question while preserving canonical answer mapping
 */
export function generateMockExamPayload(allQuestions) {
  const eligible = getEligibleMockQuestions(allQuestions);
  if (eligible.length < MOCK_EXAM_QUESTION_COUNT) {
    throw new Error(
      `Cannot start mock examination: only ${eligible.length} verified unique questions are available, but ${MOCK_EXAM_QUESTION_COUNT} are required.`
    );
  }

  const byDomain = {};
  for (const dom of OFFICIAL_DOMAINS) {
    byDomain[dom.id] = shuffleArray(eligible.filter((q) => q.domain === dom.id));
  }

  const selected = [];
  const selectedIds = new Set();

  // Sample target count per domain, ensuring multiple-response representation
  for (const dom of OFFICIAL_DOMAINS) {
    const pool = byDomain[dom.id] || [];
    const multiPool = pool.filter((q) => q.type === 'multiple');
    const singlePool = pool.filter((q) => q.type === 'single');

    // Aim for ~18-22% multiple-response per domain when available
    const desiredMulti = Math.min(
      multiPool.length,
      Math.max(1, Math.round(dom.targetMockCount * 0.2))
    );
    const chosen = [
      ...multiPool.slice(0, desiredMulti),
      ...singlePool.slice(0, dom.targetMockCount - desiredMulti),
    ];

    // Top up from remaining domain pool if needed
    if (chosen.length < dom.targetMockCount) {
      const chosenIds = new Set(chosen.map((c) => c.id));
      for (const q of pool) {
        if (!chosenIds.has(q.id) && chosen.length < dom.targetMockCount) {
          chosen.push(q);
          chosenIds.add(q.id);
        }
      }
    }

    for (const q of chosen) {
      if (!selectedIds.has(q.id)) {
        selected.push(q);
        selectedIds.add(q.id);
      }
    }
  }

  // Fallback fill if any domain pool was smaller than its target
  if (selected.length < MOCK_EXAM_QUESTION_COUNT) {
    for (const q of shuffleArray(eligible)) {
      if (!selectedIds.has(q.id)) {
        selected.push(q);
        selectedIds.add(q.id);
        if (selected.length === MOCK_EXAM_QUESTION_COUNT) break;
      }
    }
  }

  const randomizedQuestions = shuffleArray(selected.slice(0, MOCK_EXAM_QUESTION_COUNT));

  // Build shuffled option order per question while preserving canonical option keys
  const examItems = randomizedQuestions.map((q, idx) => {
    const canonicalKeys = Object.keys(q.options);
    const shuffledCanonicalKeys = shuffleArray(canonicalKeys);
    return {
      questionId: q.id,
      questionOrder: idx + 1,
      optionOrder: shuffledCanonicalKeys, // e.g. ['C', 'A', 'D', 'B'] mapped to display A, B, C, D
      selectedAnswers: [], // Always stored as canonical option keys!
      markedForReview: false,
    };
  });

  return examItems;
}

/**
 * Transparent practice score approximation (100 - 1000 scale).
 * Note: AWS does not publish an official raw-to-scaled conversion formula, nor are
 * the 15 unscored pretest questions identifiable. This function computes an explicit
 * "Estimated Practice Score" directly from raw performance on the 65-question simulation.
 */
export function estimatePracticeScaledScore(correctCount, totalQuestions = MOCK_EXAM_QUESTION_COUNT) {
  if (!totalQuestions) return OFFICIAL_MIN_SCORE;
  const ratio = Math.max(0, Math.min(1, correctCount / totalQuestions));
  return Math.round(OFFICIAL_MIN_SCORE + ratio * (OFFICIAL_MAX_SCORE - OFFICIAL_MIN_SCORE));
}

export function evaluateMockExam({
  examItems,
  questionLookup,
  timeConsumedSeconds,
  status = 'completed',
  startedAt,
  id,
}) {
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let answeredCount = 0;
  const revisionQuestionIds = [];

  const domainStats = {};
  for (const dom of OFFICIAL_DOMAINS) {
    domainStats[dom.id] = {
      domain: dom.id,
      weightPercent: dom.weightPercent,
      total: 0,
      answered: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      accuracyPercent: 0,
    };
  }

  const evaluatedItems = examItems.map((item) => {
    const q = questionLookup(item.questionId);
    const selected = item.selectedAnswers || [];
    const hasAnswer = selected.length > 0;
    const isCorrect = hasAnswer && q ? areAnswersEqual(selected, q.correctAnswers) : false;

    if (hasAnswer) {
      answeredCount += 1;
      if (isCorrect) {
        correctCount += 1;
      } else {
        incorrectCount += 1;
      }
    } else {
      unansweredCount += 1;
    }

    if (item.markedForReview) {
      revisionQuestionIds.push(item.questionId);
    }

    if (q && domainStats[q.domain]) {
      domainStats[q.domain].total += 1;
      if (hasAnswer) {
        domainStats[q.domain].answered += 1;
        if (isCorrect) domainStats[q.domain].correct += 1;
        else domainStats[q.domain].incorrect += 1;
      } else {
        domainStats[q.domain].unanswered += 1;
      }
    }

    return {
      ...item,
      isCorrect: hasAnswer ? isCorrect : false,
    };
  });

  for (const dom of Object.values(domainStats)) {
    dom.accuracyPercent = dom.total > 0 ? Math.round((dom.correct / dom.total) * 100) : 0;
  }

  const totalQuestions = evaluatedItems.length;
  const rawPercentage = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(1)) : 0;
  const estimatedScaledScore = estimatePracticeScaledScore(correctCount, totalQuestions);
  const passedEstimate = estimatedScaledScore >= OFFICIAL_PASSING_BENCHMARK;

  return {
    id: id || `mock-${Date.now()}`,
    startedAt: startedAt || new Date().toISOString(),
    completedAt: new Date().toISOString(),
    status,
    totalQuestions,
    answeredCount,
    correctCount,
    incorrectCount,
    unansweredCount,
    rawPercentage,
    estimatedScaledScore,
    passedEstimate,
    passingBenchmark: OFFICIAL_PASSING_BENCHMARK,
    timeLimitSeconds: MOCK_EXAM_DURATION_SECONDS,
    timeConsumedSeconds: Math.min(MOCK_EXAM_DURATION_SECONDS, Math.max(0, timeConsumedSeconds)),
    domainBreakdown: domainStats,
    revisionQuestionIds,
    items: evaluatedItems,
  };
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
