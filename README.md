# 🌟 Stateless Teacher Assistant

> **100% Serverless, Client-Side Kindergarten & Primary School Teacher Assistant powered by Google Gemini.**  
> Hostable for free on **Firebase Hosting, Netlify, Cloudflare Pages, GitHub Pages, or Vercel** with **zero backend server required!**

---

## ✨ Features

- **Direct-to-Gemini Architecture**:
  - **Text Chat**: Uses direct browser-to-cloud `fetch` calls to Gemini REST API (`gemini-2.5-flash`).
  - **Live Voice Classroom**: Uses direct browser-to-cloud WebSockets to the Gemini Multimodal Live API (`gemini-2.0-flash-exp`) for real-time audio interaction.
- **Teacher Personas**:
  - **Miss Sparkle** (Female Teacher): Nurturing, warm, cheerful (`she/her`) with female voice (`Aoede` / `Kore`).
  - **Mr. Oliver** (Male Teacher): Energetic, friendly, adventurous (`he/him`) with male voice (`Puck` / `Fenrir`).
  - **Strict Anti-AI Identity**: Assistant genuinely portrays itself as a real schoolteacher and never admits to being an AI or computer.
- **Curriculum Levels**:
  - **Kindergarten (Ages 4–6)**: ABCs, phonics, counting 1–20, animal sounds, colors, shapes, nursery rhymes.
  - **Primary School (Ages 6–10)**: Concept explanations, science wonders, math mysteries, reading comprehension.
- **Mature Desktop UI Layout**:
  - Left navigation sidebar with star mascot, helper card, and "Call Your Teacher" button.
  - Formatted **Markdown** rendering for rich educational stories and bullet points.
  - Interactive voice orb with audio visualization.
  - Dedicated **Settings** page for persona, grade level, voice, and API key management.

---

## 🚀 Local Development

```cmd
# 1. Navigate to the project directory
cd stateless-teacher

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Open [http://localhost:3002](http://localhost:3002) in your browser.

---

## 🔑 API Key Configuration

Because this app is 100% stateless and has no backend, the Gemini API key is managed directly in the client:

1. **User Key Input (Recommended for Public Hosting)**:
   - On first launch or in the **Settings** page, enter your free Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
   - It is saved locally in your browser's `localStorage`.
2. **Pre-configured Environment Variable (For Private / Family Deployments)**:
   - Copy `.env.example` to `.env`:
     ```env
     VITE_GEMINI_API_KEY=your_gemini_api_key_here
     ```
   - When built with `npm run build`, the key will be baked into your deployment.

---

## 🌐 1-Click Free Cloud Deployment

### 1. Deploying to Firebase Hosting (Free Tier)
```cmd
# Install Firebase CLI if not already installed
npm install -g firebase-tools

# Login to Google
firebase login

# Initialize project (choose existing project or create a new one)
firebase init hosting

# Build production bundle
npm run build

# Deploy!
firebase deploy --only hosting
```

### 2. Deploying to Netlify (Free Tier)
- **Method A (Drag & Drop)**:
  1. Run `npm run build`.
  2. Drag the generated `dist/` folder into [Netlify Drop](https://app.netlify.com/drop).
- **Method B (Git Connected)**:
  - Push repository to GitHub/GitLab.
  - Netlify automatically detects `netlify.toml` and deploys on git push.

### 3. Deploying to Cloudflare Pages (Free Tier with Unlimited Bandwidth)
1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com) > **Workers & Pages** > **Create application** > **Pages**.
2. Connect your Git repository.
3. Set build settings:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Click **Save and Deploy**.

### 4. Deploying to GitHub Pages (Free Tier)
1. In `vite.config.ts`, add your repo name to `base`:
   ```typescript
   export default defineConfig({
     base: '/your-repo-name/',
     // ...
   });
   ```
2. Build and push `dist/` to the `gh-pages` branch.

---

## 📁 Project Structure

```text
stateless-teacher/
├── index.html                  # HTML entry with Nunito font
├── package.json                # React 19, Lucide, ReactMarkdown, Vite
├── vite.config.ts              # Vite configuration
├── tsconfig.json               # TypeScript configuration
├── firebase.json               # Firebase Hosting configuration
├── netlify.toml                # Netlify SPA redirect rules
├── public/
│   └── worklets/               # AudioWorklet processors (16kHz mic & 24kHz PCM)
│       ├── mic-processor.js
│       └── pcm-playback-processor.js
└── src/
    ├── main.tsx                # React DOM root
    ├── App.tsx                 # Main application shell & state
    ├── styles.css              # Complete responsive desktop stylesheet
    ├── types/api.ts            # Type definitions
    ├── lib/
    │   ├── instructions.ts     # Anti-AI human teacher personas
    │   ├── gemini-rest.ts      # Direct REST API client for Chat
    │   └── gemini-live-client.ts # Direct WebSocket client for Live Audio
    ├── hooks/
    │   └── useLiveAudioCall.ts # AudioContext & live audio streaming hook
    └── components/
        ├── TeacherMascot.tsx   # Vector mascot illustration
        ├── Sidebar.tsx         # Left sidebar navigation
        ├── Header.tsx          # Top greeting & status bar
        ├── ChatPanel.tsx       # Classroom chat with Markdown & chips
        ├── TalkPanel.tsx       # Voice classroom with interactive orb
        └── SettingsPage.tsx    # Personas, grade levels, & API key
```
