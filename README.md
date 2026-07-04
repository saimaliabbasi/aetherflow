# AetherFlow: Cloud-Based AI Coding Platform

Welcome to **AetherFlow**, a premium, cloud-based AI coding platform designed to match the capabilities of Google Antigravity 2.0 and Cursor 3. Built entirely using **free-tier services**, AetherFlow requires **zero local installation** and runs completely in your browser.

---

## 🛠️ Tech Stack & Services (All 100% Free)

1. **Frontend**: React + Tailwind CSS (Hosted on Vercel Free Tier)
2. **Editor**: Monaco Editor (The open-source core of VS Code)
3. **Serverless Logic**: Cloudflare Workers (Free tier: 100,000 requests/day)
4. **Database & Auth**: Supabase (Free tier: 500MB database, Github OAuth included)
5. **AI Routing Pool**: 
   - **Groq API** (Llama 3.1 70B - Fastest, free)
   - **Google Gemini API** (Gemini 2.0 Flash - Deep reasoning, best quality, free)
   - **Grok xAI API** (Web-aware security checks, $25 free credits)
   - **MiniMax API** (M2.7 - Trained for deep code generation)
   - **NVIDIA NIM & OpenRouter** (Automatic free fallback pool)

---

## 🚀 Step-by-Step Deployment Guide

Follow these steps to deploy and run your own version of AetherFlow.

### Step 1: Database Setup (Supabase)
1. Sign up for a free account at [Supabase](https://supabase.com).
2. Create a new project named `AetherFlow`.
3. Open the **SQL Editor** in the left sidebar of your Supabase dashboard.
4. Click **New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
5. Go to **Project Settings** -> **API**.
6. Copy the **Project URL** and the **anon/public API key**. You will need these for your settings.

### Step 2: Deploy Cloudflare Workers
Sign up for a free account at [Cloudflare](https://dash.cloudflare.com).

#### Worker 1: Multi-AI Router (`ai-router`)
1. In the Cloudflare dashboard, go to **Workers & Pages** -> **Create application** -> **Create Worker**.
2. Name it `ai-router` and deploy.
3. Click **Edit Code**, delete the default code, paste the contents of `workers/ai-router.js`, and click **Save and Deploy**.
4. Go back to the worker dashboard, navigate to **Settings** -> **Variables**.
5. Add the following **Environment Variables** (encrypt them as Secret where possible):
   - `GROQ_API_KEY`: Your Groq console API key ([Get Groq Key](https://console.groq.com/keys))
   - `GEMINI_API_KEY`: Your Google AI Studio API key ([Get Gemini Key](https://aistudio.google.com))
   - `XAI_API_KEY`: Your Grok xAI API key ([Get Grok Key](https://console.x.ai))
   - `MINIMAX_API_KEY`: Your MiniMax console API key (Optional)
   - `NVIDIA_API_KEY`: Your NVIDIA NIM key (Optional fallback)
   - `OPENROUTER_API_KEY`: Your OpenRouter key (Optional fallback)
6. Copy the deployed **Worker URL** (e.g., `https://ai-router.your-username.workers.dev`).

#### Worker 2: 10-Layer Pipeline (`ten-layer-pipeline`)
1. Create a new Cloudflare Worker named `ten-layer-pipeline`.
2. Paste the contents of `workers/ten-layer-pipeline.js` and deploy.
3. Under **Settings** -> **Variables**, add:
   - `AI_ROUTER_URL`: Paste the URL of your deployed `ai-router` Worker.
4. Copy the deployed URL.

#### Worker 3: Code Generator (`plain-english-generator`)
1. Create a new Cloudflare Worker named `plain-english-generator`.
2. Paste the contents of `workers/plain-english-generator.js` and deploy.
3. Under **Settings** -> **Variables**, add:
   - `AI_ROUTER_URL`: Paste the URL of your deployed `ai-router` Worker.
   - `TEN_LAYER_PIPELINE_URL`: Paste the URL of your deployed `ten-layer-pipeline` Worker.
4. Copy the deployed URL.

#### Worker 4: Deployment Pipeline (`deploy-pipeline`)
1. Create a new Cloudflare Worker named `deploy-pipeline`.
2. Paste the contents of `workers/deploy-pipeline.js` and deploy.
3. Under **Settings** -> **Variables**, add:
   - `VERCEL_API_TOKEN`: Your Vercel API token (see below on how to generate it).
4. Copy the deployed URL.

---

## 🔑 How to Get Deployment Tokens

### How to Get Your Vercel API Token:
1. Go to your [Vercel Dashboard Settings](https://vercel.com/account/tokens).
2. Click **Create Token**.
3. Name it `AetherFlow Deployer`, select scope `Full Access` (or project specific), and click **Create**.
4. Copy the token. This is your Vercel Token. Paste it in the AetherFlow Settings in the browser or add it as `VERCEL_API_TOKEN` to your `deploy-pipeline` worker variables.

### How to Get Your GitHub Personal Access Token (for GitHub sync):
1. Go to [GitHub Developer Settings](https://github.com/settings/tokens).
2. Click **Generate new token (classic)**.
3. Give it a description (e.g. `AetherFlow OAuth`), and select `repo` (Full control of private repositories) scope.
4. Click **Generate token** and copy it.

---

## 🚀 Step 3: Deploy the React Frontend

1. Create a clean React project (e.g., using `vite` or a simple Vercel template).
2. Replace your main component file (e.g. `src/App.jsx` or similar) with the complete React code in `frontend/App.jsx`.
3. Push the frontend code to GitHub.
4. Import the repository into [Vercel](https://vercel.com) and click **Deploy**.
5. Once live, open your AetherFlow app URL.
6. Click the **Settings Gear (⚙️)** in the top-right navbar.
7. Paste all of your Worker URLs and Supabase Credentials.
8. Click **Save Changes**.

**Your Platform is now 100% live and ready to generate, verify, and deploy apps in one click!**
