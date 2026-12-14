import questionsData from '../data/questions.json';
import extractionReport from '../data/extraction-report.json';

export const OFFICIAL_DOMAINS = [
  {
    id: 'Cloud Concepts',
    name: 'Cloud Concepts',
    weightPercent: 24,
    targetMockCount: 16, // ~24% of 65 (15.6 -> 16)
    description:
      'AWS Cloud value proposition, Cloud Adoption Framework, Well-Architected principles, and migration concepts.',
    accentColor: 'sky',
  },
  {
    id: 'Security and Compliance',
    name: 'Security and Compliance',
    weightPercent: 30,
    targetMockCount: 19, // ~30% of 65 (19.5 -> 19)
    description:
      'AWS Shared Responsibility Model, IAM, compliance artifacts, encryption, network security, and governance.',
    accentColor: 'indigo',
  },
  {
    id: 'Cloud Technology and Services',
    name: 'Cloud Technology and Services',
    weightPercent: 34,
    targetMockCount: 22, // ~34% of 65 (22.1 -> 22)
    description:
      'Global infrastructure, compute, storage, databases, networking, AI/ML, analytics, and management tools.',
    accentColor: 'blue',
  },
  {
    id: 'Billing, Pricing and Support',
    name: 'Billing, Pricing and Support',
    weightPercent: 12,
    targetMockCount: 8, // ~12% of 65 (7.8 -> 8)
    description:
      'Pricing models, Reserved Instances & Savings Plans, cost tools, consolidated billing, and AWS Support tiers.',
    accentColor: 'amber',
  },
];

// Dynamically derived from the loaded dataset (never hardcoded)
export const ALL_QUESTIONS = Object.freeze(questionsData);
export const EXTRACTION_REPORT = Object.freeze(extractionReport);
export const TOTAL_QUESTIONS_COUNT = ALL_QUESTIONS.length;

const byIdMap = new Map();
const byGlobalNumberMap = new Map();
const bySourceMap = { PDF1: [], PDF2: [] };

for (const q of ALL_QUESTIONS) {
  byIdMap.set(q.id, q);
  byGlobalNumberMap.set(q.globalNumber, q);
  if (!bySourceMap[q.source]) {
    bySourceMap[q.source] = [];
  }
  bySourceMap[q.source].push(q);
}

export function getQuestionById(id) {
  return byIdMap.get(id) || null;
}

export function getQuestionByGlobalNumber(num) {
  return byGlobalNumberMap.get(Number(num)) || null;
}

export function getSourceSummary() {
  return {
    PDF1: {
      code: 'PDF1',
      label: 'PDF 1 — PrepAway CLF-C01 v27.0',
      count: bySourceMap.PDF1.length,
    },
    PDF2: {
      code: 'PDF2',
      label: 'PDF 2 — ExamTopics CLF-C01 Topic 1',
      count: bySourceMap.PDF2.length,
    },
  };
}

export function filterQuestions({
  questions = ALL_QUESTIONS,
  progressMap = {},
  bookmarksSet = new Set(),
  statusFilter = 'all',
  sourceFilter = 'all',
  domainFilter = 'all',
  typeFilter = 'all',
  searchQuery = '',
  onlyDomainNeedsReview = false,
  onlyManualVerification = false,
} = {}) {
  const qLower = searchQuery.trim().toLowerCase();

  return questions.filter((q) => {
    if (sourceFilter !== 'all' && q.source !== sourceFilter) return false;
    if (domainFilter !== 'all' && q.domain !== domainFilter) return false;
    if (typeFilter !== 'all' && q.type !== typeFilter) return false;
    if (onlyDomainNeedsReview && !q.needsDomainReview) return false;
    if (onlyManualVerification && !q.needsManualVerification) return false;

    const prog = progressMap[q.id];
    const isBookmarked = bookmarksSet.has(q.id);
    const isChecked = Boolean(prog?.isChecked);
    const isCorrect = prog?.isCorrect === true;
    const isIncorrect = isChecked && prog?.isCorrect === false;
    const isMarkedForRevision = Boolean(prog?.markedForRevision);

    if (statusFilter === 'attempted' && !isChecked) return false;
    if (statusFilter === 'unattempted' && isChecked) return false;
    if (statusFilter === 'correct' && !isCorrect) return false;
    if (statusFilter === 'incorrect' && !isIncorrect) return false;
    if (statusFilter === 'bookmarked' && !isBookmarked) return false;
    if (statusFilter === 'revision' && !isMarkedForRevision) return false;
    if (statusFilter === 'flagged' && !isBookmarked && !isMarkedForRevision) return false;

    if (qLower) {
      const numericMatch = /^\d+$/.test(qLower) ? Number(qLower) : null;
      if (numericMatch !== null) {
        if (q.globalNumber === numericMatch || q.originalNumber === numericMatch) {
          return true;
        }
      }
      const inId = q.id.toLowerCase().includes(qLower);
      const inGlobal = `q${String(q.globalNumber).padStart(3, '0')}`.includes(qLower);
      const inText = q.question.toLowerCase().includes(qLower);
      const inOpts = Object.values(q.options).some((v) => v.toLowerCase().includes(qLower));
      if (!inId && !inGlobal && !inText && !inOpts) return false;
    }

    return true;
  });
}
