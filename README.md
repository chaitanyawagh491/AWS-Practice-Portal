# AWS Cloud Practitioner Practice Portal (CLF-C02)

A complete, responsive AWS Certified Cloud Practitioner (`CLF-C02`) exam preparation portal built with **React**, **Vite**, **Tailwind CSS**, **Lucide Icons**, and a **Supabase / PostgreSQL** backend architecture with automatic **Local Persistence Mode** for instant offline/desktop usage.

---

## Features Implemented

- **1,240 Extracted Questions from Two Independent PDFs**
  - **PDF 1 (`PrepAway CLF-C01 Version 27.0`)**: 429 questions (`PDF1-Q001` – `PDF1-Q429`)
  - **PDF 2 (`ExamTopics CLF-C01 Topic 1`)**: 811 questions (`PDF2-Q001` – `PDF2-Q811`)
  - Permanent unique IDs + continuous global navigation (`Q1` – `Q1240`) + original source number and page traceability.
  - Transparent duplicate tracking (25 duplicate groups / 50 records preserved without deletion) and 9 source anomalies explicitly flagged for manual verification.
- **Interactive Question Practice Engine**
  - Single-answer & multiple-response validation (`Select 2` / `Select 3` counters).
  - Answer hidden until **Check Answer** is clicked; checked results, highlights, and explanations persist across navigation and browser restarts.
  - **Previous / Next**, **Clear Selection**, **Retry Question**, **Bookmark Question**, **Mark for Revision**, and keyboard arrow navigation.
- **Full Question Number Navigation (`1–1240`)**
  - Color-coded tiles (Green = Correct, Red = Incorrect, Grey = Unattempted, Blue = Current, Yellow = Bookmarked/Revision).
  - Filter by status, PDF source, CLF-C02 domain, or keyword, plus instant direct jump (`350` → `Q350`).
- **Topic-Wise Practice (AWS CLF-C02 Domains)**
  - Organized by official exam weightings: **Cloud Concepts (24%)**, **Security and Compliance (30%)**, **Cloud Technology and Services (34%)**, and **Billing, Pricing and Support (12%)**.
  - Tracks attempted counts, topic-wise accuracy, weak areas, and cross-domain review flags.
- **Timed 65-Question Mock Examination**
  - Domain-weighted 65-question generation with shuffled question order, shuffled option order (canonical mapping preserved), 90-minute countdown timer, Mark for Review, 65-tile grid, confirmation modal, and auto-submit on timeout.
  - Displays **Estimated Practice Score (100–1000)** clearly labeled as a non-official simulation alongside raw score (`X / 65`), `700 / 1000` passing benchmark, domain breakdown, and question-by-question review.
- **Performance Analytics & Backup**
  - Accuracy & completion rings, domain mastery bars, 14-day daily activity chart, mock exam score history trend chart, weak topics diagnostic, frequently incorrect questions, plus JSON progress Export / Import / Reset.

---

## Local Development Setup (Windows 11)

### 1. Install Dependencies
```powershell
npm install
```

### 2. Run Data & Scoring Verification Tests
```powershell
npm run test:data
node scripts/test-scoring.mjs
```

### 3. Start Local Development Server
```powershell
npm run dev
```
Open: `http://127.0.0.1:5173` (or `http://localhost:5173`).

### 4. Production Build Verification
```powershell
npm run build
```

---

## Re-Running PDF Question Extraction

```powershell
python scripts/import-questions/extract_all.py
```
Outputs:
- `src/data/questions.json`
- `src/data/extraction-report.json`
- `supabase/migrations/002_seed_questions.sql`

---

## Supabase + Vercel Deployment Guide

1. **Create a Supabase Project**:
   - Open Supabase SQL Editor and run `supabase/migrations/001_initial_schema.sql`.
   - Run `supabase/migrations/002_seed_questions.sql` (in chunks if executing via web SQL editor, or via `psql` / Supabase CLI `supabase db push`).
   - All user tables (`profiles`, `user_progress`, `bookmarks`, `mock_tests`, `mock_test_answers`, `practice_activity`) enforce strict **Row Level Security (`auth.uid() = user_id`)**.

2. **Configure Environment Variables**:
   - Copy `.env.example` to `.env.local` for local cloud testing, or add them in Vercel Project Settings:
     ```env
     VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
     VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
     VITE_USE_LOCAL_MODE=false
     ```
   - **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` frontend variable.

3. **Deploy to GitHub & Vercel**:
   - Push the repository to GitHub (`git init`, `git add .`, `git commit`, `git push`).
   - Import the GitHub repo in **Vercel**:
     - Framework Preset: **Vite**
     - Build Command: `npm run build`
     - Output Directory: `dist`
   - Add the `VITE_SUPABASE_*` environment variables in Vercel and deploy to obtain your shareable HTTPS URL (fully responsive across desktop, tablet, and mobile browsers).
