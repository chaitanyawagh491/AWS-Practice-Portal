import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const questionsPath = path.join(root, 'src', 'data', 'questions.json');
const reportPath = path.join(root, 'src', 'data', 'extraction-report.json');

const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf-8'));
const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));

console.log('Running Question Bank Integrity Tests...');

// 1. Totals match extraction report
assert.equal(questions.length, report.totalExtracted, 'Total question count mismatch');
assert.equal(
  questions.filter((q) => q.source === 'PDF1').length,
  report.pdf1Count,
  'PDF1 count mismatch'
);
assert.equal(
  questions.filter((q) => q.source === 'PDF2').length,
  report.pdf2Count,
  'PDF2 count mismatch'
);

// 2. Permanent IDs & Global numbers are unique and sequential
const idSet = new Set();
const globalSet = new Set();
const sourceOrigSet = new Set();

questions.forEach((q, idx) => {
  assert.ok(q.id && typeof q.id === 'string', `Missing ID at index ${idx}`);
  assert.ok(!idSet.has(q.id), `Duplicate ID: ${q.id}`);
  idSet.add(q.id);

  assert.equal(q.globalNumber, idx + 1, `Non-sequential globalNumber at ${q.id}`);
  assert.ok(!globalSet.has(q.globalNumber), `Duplicate globalNumber: ${q.globalNumber}`);
  globalSet.add(q.globalNumber);

  const srcKey = `${q.source}:${q.originalNumber}`;
  assert.ok(!sourceOrigSet.has(srcKey), `Duplicate source original number: ${srcKey}`);
  sourceOrigSet.add(srcKey);

  // Options integrity
  const optKeys = Object.keys(q.options || {});
  assert.ok(optKeys.length >= 4, `Less than 4 options on ${q.id}`);
  for (const k of optKeys) {
    assert.ok(q.options[k].trim().length > 0, `Empty option ${k} on ${q.id}`);
  }

  // Verified answers map to existing options
  if (!q.needsManualVerification) {
    assert.ok(q.correctAnswers.length >= 1, `Missing correctAnswers on verified ${q.id}`);
    for (const ans of q.correctAnswers) {
      assert.ok(optKeys.includes(ans), `Answer ${ans} not in options for ${q.id}`);
    }
    if (q.type === 'multiple') {
      assert.ok(q.correctAnswers.length >= 2, `Multiple-response ${q.id} has < 2 answers`);
    } else {
      assert.equal(q.correctAnswers.length, 1, `Single-answer ${q.id} has != 1 answer`);
    }
  }
});

// 3. Duplicate detection reported cleanly without deleting any questions
assert.ok(report.duplicateGroupCount > 0, 'Expected duplicate groups to be recorded');
const dupRecords = questions.filter((q) => q.duplicateGroupId);
assert.equal(
  dupRecords.length,
  report.totalQuestionsInDuplicateGroups,
  'Duplicate record count mismatch'
);

// 4. Mock exam eligibility check (>= 65 verified unique questions)
const seenDup = new Set();
const eligibleMock = questions.filter((q) => {
  if (q.needsManualVerification || !q.correctAnswers?.length) return false;
  if (q.duplicateGroupId) {
    if (seenDup.has(q.duplicateGroupId)) return false;
    seenDup.add(q.duplicateGroupId);
  }
  return true;
});
assert.ok(
  eligibleMock.length >= 65,
  `Need >= 65 verified unique questions for mock exam, found ${eligibleMock.length}`
);

console.log(
  `ALL TESTS PASSED: ${questions.length} total (${report.pdf1Count} PDF1 + ${report.pdf2Count} PDF2), ` +
    `${report.verifiedAnswersCount} verified, ${report.needsManualVerificationCount} manual verification, ` +
    `${report.duplicateGroupCount} duplicate groups, ${eligibleMock.length} mock-eligible unique questions.`
);
