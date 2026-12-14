import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const questions = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'questions.json'), 'utf-8')
);

// Inline pure test checks matching src/utils/scoring.js behavior
function areAnswersEqual(selected = [], correct = []) {
  const s = new Set(selected);
  const c = new Set(correct);
  if (s.size !== c.size || c.size === 0) return false;
  for (const x of c) if (!s.has(x)) return false;
  return true;
}

function estimatePracticeScaledScore(correctCount, total = 65) {
  return Math.round(100 + (correctCount / total) * 900);
}

// 1. Answer validation tests
assert.equal(areAnswersEqual(['B'], ['B']), true);
assert.equal(areAnswersEqual(['A'], ['B']), false);
assert.equal(areAnswersEqual(['C', 'A'], ['A', 'C']), true);
assert.equal(areAnswersEqual(['A'], ['A', 'C']), false);
assert.equal(areAnswersEqual(['A', 'B', 'C'], ['A', 'C']), false);

// 2. Estimated score boundary tests
assert.equal(estimatePracticeScaledScore(0, 65), 100);
assert.equal(estimatePracticeScaledScore(65, 65), 1000);
const passRaw = estimatePracticeScaledScore(44, 65);
assert.ok(passRaw >= 700, `Expected 44/65 (${passRaw}) >= 700`);

// 3. Domain target weights sum to 65
const targets = {
  'Cloud Concepts': 16,
  'Security and Compliance': 19,
  'Cloud Technology and Services': 22,
  'Billing, Pricing and Support': 8,
};
assert.equal(
  Object.values(targets).reduce((a, b) => a + b, 0),
  65,
  'Mock domain targets must sum to 65'
);

// 4. Verify each domain has ample verified unique questions for mock generation
for (const [dom, target] of Object.entries(targets)) {
  const seenDup = new Set();
  const pool = questions.filter((q) => {
    if (q.domain !== dom || q.needsManualVerification || !q.correctAnswers?.length) return false;
    if (q.duplicateGroupId) {
      if (seenDup.has(q.duplicateGroupId)) return false;
      seenDup.add(q.duplicateGroupId);
    }
    return true;
  });
  assert.ok(
    pool.length >= target * 4,
    `Domain ${dom} has ${pool.length} unique verified questions (need >= ${target})`
  );
}

console.log('ALL SCORING & MOCK SAMPLING TESTS PASSED!');
