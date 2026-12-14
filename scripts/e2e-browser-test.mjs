import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const URL = 'http://127.0.0.1:5173/';
const SCREENSHOT_DIR =
  'C:/Users/chaiw/.gemini/antigravity/brain/0ae3e54c-8674-4e5c-97b6-281f804bf84b/scratch';

async function launchBrowser() {
  for (const opts of [
    { headless: true },
    { headless: true, channel: 'msedge' },
    { headless: true, channel: 'chrome' },
  ]) {
    try {
      return await chromium.launch(opts);
    } catch {
      // try next
    }
  }
  throw new Error('Could not launch Chromium, Edge, or Chrome via Playwright.');
}

async function main() {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  const nav = page.getByRole('navigation');

  console.log('1. Loading Dashboard at', URL);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  await page.getByText('AWS Cloud Practitioner Practice Portal').first().waitFor();
  const bodyText = await page.locator('body').innerText();
  assert.ok(bodyText.includes('1240'), 'Dashboard must show 1240 total questions');
  assert.ok(bodyText.includes('429'), 'Dashboard must show PDF 1 count 429');
  assert.ok(bodyText.includes('811'), 'Dashboard must show PDF 2 count 811');
  await page.screenshot({ path: `${SCREENSHOT_DIR}/dashboard-desktop.png`, fullPage: false });

  // Test Extraction Audit modal
  await page.getByRole('button', { name: /Extraction Audit/i }).click();
  await page.getByText('PDF Extraction & Data Quality Report').waitFor();
  await page.getByText('Questions Flagged for Manual Verification (9)').waitFor();
  await page.getByText(/Detected Duplicate Groups \(25 groups/i).waitFor();
  await page.getByRole('button', { name: 'Close report' }).click();
  console.log('   ✓ Dashboard & Extraction Report verified');

  // 2. Practice Mode: Single-answer & Multiple-response + Clear Selection + Check Answer
  console.log('2. Testing Practice Portal (single + multiple-response + bookmarks)');
  await page.getByRole('button', { name: /Start Practice \(Q1\)/i }).click();
  await page.getByText('QUESTION 1 OF 1240').waitFor();
  await page.getByText('PDF1-Q001').waitFor();

  assert.equal(await page.getByText('Correct Answer', { exact: true }).count(), 0);
  await page.getByRole('button', { name: /AWS Auto Scaling/i }).click();
  await page.getByRole('button', { name: /Clear Selection/i }).click();
  await page.getByRole('button', { name: /Amazon CloudFront/i }).click();
  await page.getByRole('button', { name: /Check Answer/i }).click();
  await page.getByText('Correct Answer', { exact: true }).waitFor();
  await page.screenshot({ path: `${SCREENSHOT_DIR}/practice-desktop.png`, fullPage: false });

  // Next -> Q2 (pick A to trigger Incorrect Answer)
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByText('QUESTION 2 OF 1240').waitFor();
  await page.getByRole('button', { name: /^A\s+Security/i }).click();
  await page.getByRole('button', { name: /Check Answer/i }).click();
  await page.getByText('Incorrect Answer', { exact: true }).waitFor();

  // Next -> Q3 (Choose two: A & C)
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByText('QUESTION 3 OF 1240').waitFor();
  await page.getByText('Multiple Response (Select 2)').waitFor();
  await page.getByRole('button', { name: /Operational resilience/i }).click();
  await page.getByRole('button', { name: /Business agility/i }).click();
  await page.getByRole('button', { name: /Check Answer/i }).click();
  await page.getByText('Correct Answer', { exact: true }).waitFor();

  await page.getByRole('button', { name: /Bookmark Question/i }).click();
  await page.getByRole('button', { name: /Mark for Revision/i }).click();
  console.log('   ✓ Practice check-answer, clear selection, multi-response, bookmark, and revision verified');

  // 3. Direct Question Navigation (Q350, Q430 -> PDF2-Q001, Q917 -> PDF2-Q488 verification)
  console.log('3. Testing Direct Question Navigation, PDF2 boundary & manual verification item');
  const jumpInput = page.getByPlaceholder('Jump to # (e.g. 350)');
  await jumpInput.fill('350');
  await page.getByRole('button', { name: /^Go/i }).click();
  await page.getByText('QUESTION 350 OF 1240').waitFor();
  await page.getByText('PDF1-Q350').waitFor();

  await jumpInput.fill('917');
  await page.getByRole('button', { name: /^Go/i }).click();
  await page.getByText('QUESTION 917 OF 1240').waitFor();
  await page.getByText('PDF2-Q488').waitFor();
  await page.getByText(/Needs Manual Verification:/i).waitFor();

  await jumpInput.fill('430');
  await page.getByRole('button', { name: /^Go/i }).click();
  await page.getByText('QUESTION 430 OF 1240').waitFor();
  await page.getByText('PDF2-Q001').waitFor();
  console.log('   ✓ Direct jump to Q350, Q917 (flagged verification), and PDF2-Q001 (Q430) verified');

  // 4. Reload persistence check
  console.log('4. Testing browser refresh & resume persistence');
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Welcome back! Continue from Question 430.').waitFor();
  await page.getByRole('button', { name: /Continue Practice \(Q430\)/i }).click();
  await page.getByText('QUESTION 430 OF 1240').waitFor();
  // Verify Q1 checked state was also preserved!
  await page.getByPlaceholder('Jump to # (e.g. 350)').fill('1');
  await page.getByRole('button', { name: /^Go/i }).click();
  await page.getByText('Correct Answer', { exact: true }).waitFor();
  console.log('   ✓ Browser reload preserved attempted progress, checked answer state, & exact resume question');

  // 5. Practice by Topic & Navigator page & Bookmarks/Incorrect & Performance
  console.log('5. Testing Topic-Wise Practice, Navigator, Bookmarks, Incorrect, Performance');
  await nav.getByRole('button', { name: /Practice by Topic/i }).click();
  await page.getByText('Practice by AWS CLF-C02 Exam Domain').waitFor();
  await page.getByRole('button', { name: /Practice Domain/i }).first().click();
  await page.getByText(/Filtered 1 of/i).waitFor();

  await nav.getByRole('button', { name: /Question Navigation/i }).click();
  await page.getByText('Full Question Number Navigation').waitFor();

  await nav.getByRole('button', { name: /Bookmarks & Revision/i }).click();
  await page.getByText('PDF1-Q003').waitFor();

  await nav.getByRole('button', { name: /Incorrect Questions/i }).click();
  await page.getByText('PDF1-Q002').waitFor();

  await nav.getByRole('button', { name: /My Performance/i }).click();
  await page.getByText('My Performance & Analytics').waitFor();
  await page.getByText('Missed 1x').waitFor();
  console.log('   ✓ Topics, Navigator, Bookmarks, Incorrect, and Performance views verified');

  // 6. Mock Examination E2E (65 questions, timer, review, submission, scaled score)
  console.log('6. Testing 65-Question Timed Mock Examination');
  await nav.getByRole('button', { name: /Mock Examination/i }).click();
  await page.getByText('AWS Cloud Practitioner Mock Examination').waitFor();
  await page.getByRole('button', { name: /Start Mock Test \(65 Questions\)/i }).click();

  await page.getByText('Question 1 of 65', { exact: true }).waitFor();
  await page.getByText('EXAM QUESTION 1 OF 65', { exact: true }).waitFor();
  await page.getByText(/01:29:[0-5]\d|01:30:00/).waitFor();
  await page.screenshot({ path: `${SCREENSHOT_DIR}/mock-exam-desktop.png`, fullPage: false });

  // Answer Q1, Q2 (+ Mark for Review), Q3, then jump to Q65 via grid
  await page.getByRole('main').locator('button:has(span:text-is("A"))').click();
  await page.getByRole('button', { name: /^Next/i }).click();
  await page.getByText('EXAM QUESTION 2 OF 65').waitFor();
  await page.getByRole('button', { name: /Mark for Review/i }).click();
  await page.getByRole('main').locator('button:has(span:text-is("B"))').click();
  await page.getByRole('button', { name: /^Next/i }).click();
  await page.getByText('EXAM QUESTION 3 OF 65').waitFor();
  await page.getByRole('main').locator('button:has(span:text-is("A"))').click();

  // Click tile 65 in the 65-question exam grid
  await page.locator('div.grid button', { hasText: /^65$/ }).click();
  await page.getByText('EXAM QUESTION 65 OF 65').waitFor();
  await page.getByRole('main').locator('button:has(span:text-is("C"))').click();

  await page.getByRole('button', { name: /Submit Examination/i }).click();
  await page.getByText('Submit Mock Examination?').waitFor();
  await page.getByRole('button', { name: /Confirm & Submit/i }).click();

  await page.getByText('Estimated Practice Score (Non-Official Simulation)').waitFor();
  await page.getByText('/ 1000').first().waitFor();
  await page.getByText('Domain-Wise Mock Performance').waitFor();
  await page.getByText('Question-by-Question Review').waitFor();
  await page.screenshot({ path: `${SCREENSHOT_DIR}/mock-results-desktop.png`, fullPage: false });
  console.log('   ✓ 65-Question Mock Examination & Estimated Practice Score verified');

  // 7. Responsive Mobile Viewport Check (390x844)
  console.log('7. Testing Mobile Responsive Viewport (390x844)');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation').filter({ hasText: 'Dashboard' }).last().getByRole('button', { name: /^Dashboard/i }).click();
  await page.getByText('Study Modules & Quick Actions').waitFor();
  await page.screenshot({ path: `${SCREENSHOT_DIR}/dashboard-mobile.png`, fullPage: false });
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  assert.equal(hasHorizontalOverflow, false, 'Mobile viewport should not overflow horizontally');
  console.log('   ✓ Mobile responsive layout verified with zero horizontal overflow');

  assert.deepEqual(consoleErrors, [], `Console errors observed: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Uncaught page errors observed: ${pageErrors.join('; ')}`);

  await browser.close();
  console.log('\nALL PLAYWRIGHT E2E BROWSER TESTS PASSED WITH ZERO CONSOLE/PAGE ERRORS!');
}

main().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
