

# 🌌 AetherFlow 4.0

### The AI-Powered Coding IDE That Lives in Your Browser

*Full editor. Multi-model AI. Automated code audits. One-click deploy. Zero installs.*


**100% free to host** — built entirely on generous free tiers: Cloudflare Workers, Supabase, and Vercel.



---

## 📖 Table of Contents

- [✨ Features](#-features)
- [🏗️ Architecture](#️-architecture)
- [📦 Tech Stack](#-tech-stack)
- [🚀 Getting Started](#-getting-started)
- [⌨️ Keyboard Shortcuts](#️-keyboard-shortcuts)
- [🔒 Security](#-security)
- [🩺 Troubleshooting](#-troubleshooting)
- [📄 License](#-license)

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

**🖊️ Editing**
- Full Monaco editor — the same engine that powers VS Code
- Ghost-text autocomplete as you type
- Inline AI editing with `Ctrl+K`, reviewed via diff
- AI Lens quick actions: Refactor, Document, Fix Bugs

**🤖 AI**
- Multi-provider routing across Groq, Gemini, Grok, MiniMax, Nvidia, and OpenRouter
- Automatic failover if a provider is down or rate-limited
- Chat assistant with smart, codebase-aware context

</td>
<td width="50%" valign="top">

**🔍 Quality**
- 10-Layer automated code quality pipeline
- Real-time streaming results, layer by layer
- Ship-it verdict with a 0–100 quality score

**🚢 Shipping**
- One-click deploy — direct to Vercel or via a fresh GitHub repo
- Full project persistence: save, autosave, snapshot, rollback
- Generate an entire project from a plain-English description

</td>
</tr>
</table>

---

## 🏗️ Architecture

```
                    ┌───────────────────────────────────┐
                    │            YOUR BROWSER            │
                    │   React + Monaco Editor (Vite)     │
                    │      Hosted on Vercel               │
                    └─────────────────┬───────────────────┘
                                      │
        ┌─────────────────────────────┼─────────────────────────────┐
        ▼                             ▼                             ▼
┌───────────────┐          ┌────────────────────┐         ┌──────────────────┐
│   ai-router    │◄────────│ ten-layer-pipeline  │         │ deploy-pipeline   │
│  (CF Worker)   │         │    (CF Worker)      │         │   (CF Worker)     │
│                │         │                      │         │                   │
│ Routes prompts │         │ 10-layer quality     │         │ Ships to Vercel   │
│ to best AI     │         │ audit, streamed live │         │ or GitHub + Vercel│
└───────┬────────┘         └──────────────────────┘         └──────────────────┘
        │
        ▼
┌────────────────────┐        ┌─────────────────────┐
│ plain-english-      │        │      Supabase        │
│ generator (Worker)  │◄──────►│   PostgreSQL + Auth   │
│ Plans + builds full │        │ Projects · History    │
│ projects from text  │        │ Snapshots · Users     │
└──────────────────────┘        └─────────────────────┘
```

> Workers talk to each other via **Cloudflare Service Bindings** — fast, and free. AI provider keys and deployment tokens are Worker secrets only; they never reach the browser.

---

## 📦 Tech Stack

| Layer | Technology |
|:---|:---|
| 🎨 **Frontend** | React · Vite · Monaco Editor |
| ⚙️ **Backend** | Cloudflare Workers *(4 workers, service-bound)* |
| 🗄️ **Database** | Supabase *(PostgreSQL + GitHub OAuth + RLS)* |
| 🧠 **AI Providers** | Groq · Gemini · Grok (xAI) · MiniMax · Nvidia · OpenRouter |
| ☁️ **Hosting** | Vercel |

---

## 🚀 Getting Started

### Prerequisites

Node.js, plus free accounts on **Cloudflare**, **Supabase**, **Vercel**, and **GitHub**.

### 1️⃣ Clone the repository

```bash
git clone https://github.com/saimaliabbasi/aetherflow.git
cd aetherflow
npm install
```

### 2️⃣ Grab your API keys

| Key | Get it from |
|:---|:---|
| `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) → API Keys |
| `GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com) → Get API Key |
| `XAI_API_KEY` | [console.x.ai](https://console.x.ai) → API Keys |
| `MINIMAX_API_KEY` | api.minimax.chat *(optional)* |
| `NVIDIA_API_KEY` | build.nvidia.com *(optional fallback)* |
| `OPENROUTER_API_KEY` | openrouter.ai *(optional fallback)* |
| `VERCEL_TOKEN` | vercel.com/account/tokens |
| `GITHUB_TOKEN` | GitHub → Settings → Developer settings → Personal Access Tokens (`repo` scope) |
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com/profile/api-tokens |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Dashboard sidebar |
| `SUPABASE_ACCESS_TOKEN` | supabase.com/dashboard/account/tokens |
| `SUPABASE_PROJECT_REF` | Your Supabase project URL |

### 3️⃣ Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Copy your **Project URL** and **anon/public API Key** *(Project Settings → API)*
3. Enable GitHub OAuth *(Authentication → Providers → GitHub)*

### 4️⃣ Configure environment

```bash
cp .env.example .env
# fill in your keys from step 2
```

### 5️⃣ Run setup

```bash
bash setup.sh
```

Deploys all 4 Cloudflare Workers with secrets + service bindings, and applies the Supabase schema.

### 6️⃣ Deploy the frontend

```bash
npm run build
npx vercel --prod
```

### 7️⃣ Configure the app

Open your Vercel URL → **⚙️ Settings** → paste your 4 Worker URLs + Supabase URL & Anon Key → log in with GitHub.

<div align="center">

### 🎉 You're live.

</div>

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|:---|:---|
| `Ctrl + S` | Save project |
| `Ctrl + Shift + R` | Run 10-Layer Code Check |
| `Ctrl + Shift + G` | Open Generate modal |
| `Ctrl + Shift + P` | Command Palette |
| `Ctrl + P` | File Search |
| `Ctrl + K` | Inline AI edit |
| `Ctrl + Space` | Trigger autocomplete |
| `Ctrl + H` | Find & Replace |

---

## 🔒 Security

- 🔐 AI provider keys and deployment tokens live **exclusively as Cloudflare Worker secrets** — never in the browser, localStorage, or client code
- 🌐 Only public-safe config (Supabase URL/anon key, Worker URLs) is stored client-side
- 🛡️ Every Supabase table has **Row Level Security** enabled — users can only ever access their own data

---

## 🩺 Troubleshooting

| Symptom | Likely Fix |
|:---|:---|
| Worker URL errors | Paste the correct URL in ⚙️ Settings |
| Chat doesn't stream | Router fell back to a non-streaming provider — check Worker logs |
| CORS errors | Set `ALLOWED_ORIGIN` on each Worker to your Vercel domain |
| Deploy fails silently | Confirm `VERCEL_TOKEN` is set as a Worker secret |

---

## 📄 License

Released under the [MIT License](./LICENSE).


Built with 🩶 using Cloudflare Workers, React, Supabase, and a small army of AI models.

</div>
