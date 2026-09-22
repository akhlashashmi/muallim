# 🎓 AI-Muallim: AI Speech Acts Pragmatics Learning & Research Platform

> **An empirical research and educational platform investigating AI chatbot-based pragmatic competence learning for college students.**  
> Powered by **React 19**, **Google Gemini**, **Cloudflare Workers (with Static Assets)**, and **Cloudflare D1 (Serverless SQLite)**.

---

## 🌟 Overview & Research Scope

**AI-Muallim** is designed specifically for college students (Intermediate / College level in Pakistan) to teach and assess pragmatic language competence across three core speech acts:

1. **Request** (e.g., asking a classmate for lecture notes, requesting an extension from a professor, asking for assistance)
2. **Refusal** (e.g., politely declining a friend's weekend invitation, refusing a request that conflicts with study duties)
3. **Apology** (e.g., apologizing for arriving late to class, making amends for misplaced materials)

The platform distinguishes grammatical correctness from **pragmatic appropriateness**, accepting valid stylistic alternatives while evaluating directness, imposition, politeness strategies, and social distance.

---

## 🚀 Key Features

### 1. Interactive Learning Mode
- Context-sensitive explanations of politeness, directness, formality, and imposition.
- Realistic scenarios drawn from collegiate academic and social life.
- Multi-turn guided dialogue with an adaptive, supportive language tutor.
- Contextual strategy hints and exemplary model responses.

### 2. Strict 15-Scenario Assessment Session
- Standardized, repeatable assessment structure: **5 Request**, **5 Refusal**, and **5 Apology** scenarios.
- Deterministic 45-scenario bank eliminating AI timeouts or generation failures mid-session.
- Instant per-turn checkpointing to Cloudflare D1: if a student refreshes or experiences a power interruption, progress resumes at the exact scenario.
- **Zero-Loss Retry Mechanism**: Failed evaluations can be retried with one click without losing the student's typed response.

### 3. Standardized Turn Data Architecture
Every interaction turn is structured consistently for downstream statistical processing:
```json
[
  {
    "scenario": {
      "id": "req-b-1",
      "speechAct": "request",
      "level": "intermediate",
      "title": "Borrowing class notes scenario",
      "description": "You missed Tuesday's Chemistry lecture...",
      "context": "Informal / Peer (Low social distance, equal status)",
      "promptQuestion": "How would you ask your classmate in polite English?",
      "attempted": true,
      "score": 8.5
    },
    "response": "Could you please lend me your chemistry notes for fifteen minutes to copy the formulas?",
    "feedback": {
      "score": 8.5,
      "rating": "Excellent",
      "summary": "Polite inquiry with appropriate imposition softening and clear timeframe.",
      "strengths": ["Clear grounder explaining reason", "Polite modal verb 'Could you'"],
      "improvements": ["Consider adding an expression of gratitude at the end"],
      "modelResponse": "Could I please borrow your chemistry notes for a few minutes to copy today's formulas?"
    }
  }
]
```

### 4. Real-Time Audio Calling
- Full-duplex conversational voice practice powered by the Gemini Multimodal Live API.
- Integrated waveform audio visualizer and microphone management.
- Audio errors are non-destructive and preserve ongoing conversation state.

### 5. Researcher & Teacher Data Exports
- Integrated one-click dataset exports in **Settings -> Research Datasets**:
  - **D1 All Sessions CSV**: Student emails, session numbers, speech-act sub-scores, and overall averages.
  - **D1 All Utterances CSV**: Granular slot-by-slot responses, AI evaluation summaries, response latencies, and rubric ratings ready for SPSS, R, and Excel.

---

## 🛠️ Architecture: Unified Worker + D1 Backend

The entire application—**both the React Frontend UI and the Serverless Backend API**—is deployed onto a single **Cloudflare Worker** using **Workers Static Assets**:

```text
                                 ┌────────────────────────────────────────────────────────┐
                                 │                Cloudflare Global Network               │
                                 │                                                        │
Student / Teacher Browser ───────┼──> https://serverless-teacher.<subdomain>.workers.dev  │
                                 │                                                        │
                                 │   ├── Web Page / Assets (/) ──> Static CDN Cache       │
                                 │   │                             (React 19 SPA)         │
                                 │   │                                                    │
                                 │   └── API Calls (/api/*)   ──> Worker Handler          │
                                 │                                 │                      │
                                 │                                 └──> Cloudflare D1 DB  │
                                 │                                      (SQLite Storage)  │
                                 └────────────────────────────────────────────────────────┘
```

- **Single Domain**: Zero CORS issues; relative `/api/...` calls work seamlessly out of the box.
- **High Availability**: Global edge caching delivers near-instant page loads.
- **Offline Resilient**: Client buffers failed database writes in `localStorage` and auto-flushes them upon reconnection.

---

## 📖 Deployment Guide: Deploy to Cloudflare from Scratch

Follow these step-by-step instructions to deploy the complete application and database from scratch.

### Prerequisites
1. **Node.js**: Version 18 or newer installed on your machine.
2. **Cloudflare Account**: A free account at [cloudflare.com](https://dash.cloudflare.com/).

---

### Step 1: Clone Repository & Install Dependencies
```bash
git clone https://github.com/akhlashashmi/research-chatbot-serverless.git
cd research-chatbot-serverless
npm install
```

---

### Step 2: Authenticate Wrangler with Cloudflare
Run the following command to link your local environment with your Cloudflare account:
```bash
npx wrangler login
```
*A browser window will open automatically. Click **"Allow"** to authorize Wrangler.*

---

### Step 3: Create the Remote Cloudflare D1 Database
Create the managed SQLite database on Cloudflare:
```bash
npm run d1:create
```
*(Or run: `npx wrangler d1 create teacher_research_db --config=./backend/wrangler.toml`)*

Wrangler will output the created database details, including its unique ID:
```toml
[[d1_databases]]
binding = "DB"
database_name = "teacher_research_db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

---

### Step 4: Update `wrangler.toml` with your Database ID
Open [`backend/wrangler.toml`](backend/wrangler.toml) and paste your generated `database_id`:
```toml
name = "serverless-teacher"
main = "src/index.ts"
compatibility_date = "2024-09-23"

[assets]
directory = "../dist"
binding = "ASSETS"
not_found_handling = "single-page-application"

[[d1_databases]]
binding = "DB"
database_name = "teacher_research_db"
database_id = "PASTE_YOUR_DATABASE_ID_HERE"

[vars]
ENVIRONMENT = "production"
```

---

### Step 5: Execute Remote Database Migrations
Create the required tables (`assessment_sessions`, `chat_conversations`, `research_interaction_logs`) and indexes in Cloudflare D1:
```bash
npm run d1:migrate
```
*(Or run: `npx wrangler d1 execute teacher_research_db --remote --file=./backend/schema.sql --config=./backend/wrangler.toml -y`)*

You will see:
```text
🌀 Executing on remote database teacher_research_db...
🌀 Processed 10 queries.
🚣 Executed 10 queries in 3.40ms
   Database is currently at bookmark ...
```

---

### Step 6: Deploy Unified Frontend & Backend
Build the React production bundle and deploy everything to Cloudflare:
```bash
npm run deploy:unified
```

Wrangler will compile the application, upload all static assets, deploy the worker, and print your live production URL:
```text
Uploaded serverless-teacher
Deployed serverless-teacher triggers
  https://serverless-teacher.<your-subdomain>.workers.dev
```

---

### Step 7: Verify Your Live Deployment
1. **Health Check**: Visit `https://serverless-teacher.<your-subdomain>.workers.dev/api/health`  
   Expected JSON: `{"status":"ok","service":"serverless-teacher-cloudflare-worker",...}`
2. **Access Application**: Visit `https://serverless-teacher.<your-subdomain>.workers.dev/`
3. **Configure API Key**: Enter your Google Gemini API Key in the **Settings** tab.

---

### How to Deploy Future Updates
Whenever you make updates to the frontend or backend, simply run:
```bash
npm run deploy:unified
```
Your live site updates globally across Cloudflare's edge network in seconds.

---

## 💻 Local Development

To run the application locally with full database proxying:

```bash
# Start Vite development server
npm run dev
```

Open [http://localhost:3002](http://localhost:3002) in your browser.  
Requests to `/api/*` are automatically proxied to the Cloudflare Worker dev server.

---

## 📁 Repository Structure

```text
serverless-teacher/
├── backend/                        # Serverless Cloudflare Worker & D1 Backend
│   ├── src/
│   │   ├── index.ts                # REST API router & D1 query handlers
│   │   └── d1.d.ts                 # Self-contained ambient typings for D1 & Fetcher
│   ├── schema.sql                  # D1 SQLite database schema & indexes
│   ├── tsconfig.json               # Backend TypeScript configuration
│   ├── wrangler.toml               # Wrangler config with [assets] and D1 binding
│   └── DEPLOYMENT.md               # Quick deployment reference
│
├── public/                         # Static assets & AudioWorklets
│   └── worklets/                   # PCM & microphone audio processing
│
├── src/
│   ├── components/                 # React UI components
│   │   ├── AssessmentProgressBar.tsx # 15-scenario progression header
│   │   ├── SessionSummaryCard.tsx  # Assessment completion report
│   │   ├── ChatPanel.tsx           # Dialogue interface with zero-loss retry
│   │   ├── ChatHistoryPage.tsx     # Cloud-synced past conversations
│   │   ├── SettingsPage.tsx        # Profile, API credentials, & CSV exports
│   │   └── ...
│   ├── lib/                        # Core application logic
│   │   ├── adaptive-scenarios.ts   # 45-scenario bank (Request, Refusal, Apology)
│   │   ├── assessment-session.ts   # 15-slot evaluation session manager
│   │   ├── cloud-client.ts         # Cloudflare Worker client & offline buffer
│   │   ├── gemini-rest.ts          # Structured scoring & evaluation engine
│   │   └── gemini-live-client.ts   # WebSocket audio calling engine
│   ├── types/
│   │   └── api.ts                  # Standardized turn & session interfaces
│   ├── App.tsx                     # Top-level state and routing
│   └── styles.css                  # Design system stylesheet
│
├── package.json                    # Scripts: deploy:unified, d1:migrate, d1:create
└── vite.config.ts                  # Vite config with API reverse proxy
```

---

## 📄 Research & Academic Citations

This software is developed for an empirical study investigating the comparative efficacy of AI chatbot-based pragmatic training versus traditional instruction in English as a Foreign/Second Language (EFL/ESL) settings.

For questions regarding research data collection, participant privacy, or methodology, please consult the project supervisory team.
