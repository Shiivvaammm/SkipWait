# SkipWait — Live QR Queue & Appointment Tracker

**End waiting room guesswork with a single QR code.**  
SkipWait is a multi-tenant, ₹0-to-run SaaS for clinics, salons, barbers, and service desks. Customers scan a QR code at reception (no app install needed) to get a live token, watch their queue position update in real time, and receive an email alert when they are 2 turns away.

---

## Key Features

- **Zero-App Customer Check-In (`/q/[slug]`):** Scan QR → enter name (and optional email) → get an instant token saved in `localStorage` so refreshes never lose your spot.
- **Real-Time Live Tracker (`/q/[slug]/token/[tokenId]`):** Live *"3 people ahead · ~15 mins"* updates powered by Supabase Realtime WebSockets, plus a gentle browser chime & vibration when called.
- **1-Click Staff Dashboard (`/dashboard`):** Call Next, Complete, Skip, Recall, Pause/Resume queue, and Manual Walk-In entry for customers without smartphones.
- **Printable QR Poster (`/dashboard/poster`):** Auto-generated reception desk poster with optional 4-digit daily PIN to prevent remote spam.
- **Waiting Room TV Display (`/display/[slug]`):** Full-screen *"Now Serving"* & *"Up Next"* board for clinics and lobbies.
- **Free "2 Turns Away" Email Alerts:** Background SMTP notifications (Gmail App Password) with `notified_at` deduplication so customers are never spammed.
- **Dynamic ETA Engine:** Rolling average of the last 10 completed service durations.

---

## Tech Stack (100% Free-Tier Friendly)

- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, `qrcode.react`
- **Backend:** FastAPI (Python), Pydantic, `smtplib` (BackgroundTasks)
- **Database, Auth & Realtime:** Supabase (PostgreSQL, Row-Level Security, JWT Auth, Realtime WebSockets)
- **Hosting:** Vercel (Frontend) + Render (FastAPI Backend)

---

## Project Structure

```text
SkipWait/
├── backend/                 # FastAPI API & queue engine
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── db.py
│   │   ├── auth.py
│   │   ├── models.py
│   │   ├── routers/         # orgs.py, queues.py, public.py
│   │   └── services/        # eta.py, notifier.py, ownership.py, rate_limit.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/                # Next.js web app
│   └── src/
│       ├── lib/             # supabase.ts, api.ts, staffApi.ts
│       └── app/             # page.tsx, login/, dashboard/, q/[slug]/, display/[slug]/
└── supabase/
    └── schema.sql           # Tables, atomic issue_next_token RPC, RLS & Realtime
```

---

## Local Setup

### 1. Supabase Database
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query** and run `supabase/schema.sql`.
3. Copy your **Project URL**, **Publishable (`anon`) key**, and **Secret (`service_role`) key** from **Project Settings → API**.

### 2. FastAPI Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
Copy `backend/.env.example` to `backend/.env`, fill in your Supabase keys (and optional Gmail SMTP App Password), then run:
```powershell
uvicorn app.main:app --reload
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### 3. Next.js Frontend (`frontend/`)
```powershell
cd frontend
npm install
```
Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```
Run the dev server:
```powershell
npm run dev
```
Open `http://localhost:3000`.

---

## Free Deployment (Vercel + Render)

1. **Backend (Render):** Root Directory `backend`, Build `pip install -r requirements.txt`, Start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Add your `.env` variables and set `ALLOWED_ORIGINS` to your Vercel URL.
2. **Frontend (Vercel):** Root Directory `frontend`, set `NEXT_PUBLIC_API_URL` to your Render URL along with your Supabase URL and Publishable/Anon key.
3. **Supabase Auth:** Add `https://your-app.vercel.app/**` to **Authentication → URL Configuration → Redirect URLs**.
