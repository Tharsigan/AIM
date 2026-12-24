<<<<<<< HEAD
# AL Science — Sri Lankan GCE A/L Physics & Chemistry Learning Platform

A full-stack educational web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase** (PostgreSQL, Auth, Storage, RLS), **Google Gemini API**, and **YouTube Data API v3**.

## Key Features
- **Public & Student Website**: Home Page, Daily MCQs, Practice Mode, PDF Library, YouTube Video Lessons, About, Contact, Privacy, Terms, and configurable WhatsApp Community links.
- **Daily MCQ Challenges**: 10-question daily challenges (Unit-wise, Whole Syllabus, Mixed) with duplicate submission prevention and a **server-enforced 12-hour answer lock** with live countdown.
- **AI-Powered PDF-to-MCQ Extraction**: Upload Physics & Chemistry PDFs to Supabase Storage (original PDFs are always preserved), extract MCQs with Google Gemini (`gemini-2.5-flash`) preserving LaTeX equations and chemical formulas, and review/edit/approve before publishing.
- **PDF Library & Progressive Unlock**: Inline PDF viewer, download, manual marks entry (`0 <= marks <= total`), and progressive unlocking for structured PDF sets.
- **Performance Tracking**: Separate tracking for automated interactive quiz scores and manual PDF practice marks, with weekly/monthly/subject/unit charts.
- **Protected Admin Dashboard**: Overview, PDF Management, MCQ Management, Daily Quiz Management, Daily PDF & Quiz Scheduler, Student Management, Analytics, and Website Settings (no YouTube config in Admin).

## Setup Instructions

1. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and fill in your credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
   - `GEMINI_API_KEY` (server-side only)
   - `YOUTUBE_CHANNEL_ID` & `YOUTUBE_API_KEY` (server-side only)

2. **Initialize Supabase Database & Storage**:
   Run the SQL files in your Supabase SQL Editor in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/seed.sql`

3. **Create the First Admin Account**:
   ```bash
   npm run create-admin admin@yourdomain.com "StrongPassword123!" "Platform Admin"
   ```

4. **Run Locally**:
   ```bash
   npm run dev
   ```

5. **Deploy to Vercel**:
   Add all `.env` variables in Vercel Project Settings -> Environment Variables and deploy.
=======
# AIM
>>>>>>> c28443cc73b1181929fa9e104290d71c2b301189
