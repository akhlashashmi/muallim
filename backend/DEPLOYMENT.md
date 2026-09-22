# Deploying Unified Serverless Teacher (UI + Backend) to Cloudflare Workers & D1

This project deploys **both the React Frontend UI and the Serverless Backend API** onto a single **Cloudflare Worker** with **Cloudflare D1 (SQLite Database)**.

### Key Benefits:
- **Single URL**: Students and teachers visit one link (e.g. `https://serverless-teacher.<subdomain>.workers.dev`).
- **Zero CORS Issues**: The frontend UI and `/api/*` routes share the exact same origin domain.
- **Global Speed**: Frontend assets are cached at Cloudflare's global edge network, and D1 provides low-latency database queries.
- **Centralized Research Data**: All 15-scenario structured turns, responses, AI evaluations, and research logs are saved permanently in D1.

---

## Prerequisites
1. A free [Cloudflare](https://dash.cloudflare.com/) account.
2. Node.js (v18 or newer) installed.

---

## Step-by-Step Deployment Instructions

### Step 1: Log in to Cloudflare with Wrangler
Open PowerShell in the project root directory and run:
```powershell
npx wrangler login
```
*A browser window will pop up. Click **"Allow"** to authorize Wrangler with your Cloudflare account.*

---

### Step 2: Create the Remote D1 Database
Create the production D1 database on Cloudflare by running:
```powershell
npm run d1:create
```

Copy the generated `database_id` string and paste it into `backend/wrangler.toml` at line 14:
```toml
database_id = "PASTE_YOUR_DATABASE_ID_HERE"
```

---

### Step 3: Run the Database Migrations
Initialize the tables (`assessment_sessions`, `chat_conversations`, `research_interaction_logs`) in your remote Cloudflare D1 database:
```powershell
npm run d1:migrate
```
*(Runs: `npx wrangler d1 execute teacher_research_db --remote --file=./backend/schema.sql --config=./backend/wrangler.toml -y`)*

You will see:
`🌀 Executing on remote database teacher_research_db...`
`✔ 10 queries executed successfully.`

---

### Step 4: Deploy Both UI & Backend Together
Run the unified build and deploy command:
```powershell
npm run deploy:unified
```

This single command automatically:
1. Runs `npm run build` to compile the React TypeScript frontend into `/dist`.
2. Bundles the Cloudflare Worker in `/backend/src/index.ts`.
3. Uploads both the static UI assets and the Worker API to Cloudflare.

At the end of the deployment, Wrangler will print your live production URL:
```text
Uploaded serverless-teacher (x.xx sec)
Deployed serverless-teacher triggers (x.xx sec)
  https://serverless-teacher.<your-subdomain>.workers.dev
Current Version ID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

---

## Live Production Deployment

- **Live URL (Unified UI + Backend)**: [https://serverless-teacher.akhlasahmed1122.workers.dev](https://serverless-teacher.akhlasahmed1122.workers.dev)
- **Health Check**: [https://serverless-teacher.akhlasahmed1122.workers.dev/api/health](https://serverless-teacher.akhlasahmed1122.workers.dev/api/health)
- **Cloudflare D1 Database ID**: `233ade15-a469-43ba-9b05-2d978ee296e8` (`teacher_research_db`)

---

## Verifying Deployment

1. **Verify Health Endpoint**:
   Visit:
   `https://serverless-teacher.<your-subdomain>.workers.dev/api/health`
   You should see:
   ```json
   {
     "status": "ok",
     "service": "serverless-teacher-cloudflare-worker",
     "environment": "production",
     "timestamp": "..."
   }
   ```

2. **Verify Frontend UI**:
   Visit:
   `https://serverless-teacher.<your-subdomain>.workers.dev/`
   The complete application dashboard will load.

3. **Verify D1 Research Data Persistence**:
   - In Settings, set a student email (e.g. `student1@college.edu.pk`).
   - Start an assessment session and submit answers.
   - Open **Settings -> Teacher / Admin Research Data Export** and click **Export All Sessions (CSV)**.
   - The CSV containing all structured turns and student metrics will download directly from Cloudflare D1!

---

## Future Updates & Redeployments
Whenever you update code in the frontend or backend, simply run:
```powershell
npm run deploy:unified
```
Your live site will update automatically across Cloudflare's global edge network in seconds.
