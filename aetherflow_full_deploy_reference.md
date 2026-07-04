# ⚠️ DEPRECATION NOTICE: AetherFlow 3.0 Reference Sheet

> [!WARNING]
> This single-file reference document contains legacy AetherFlow 3.0 code blocks.
> **DO NOT USE** this document for deploying AetherFlow 4.0 components.
>
> Please use the actual standalone files in the repository:
> - Database schema: [schema.sql](file:///c:/Users/Saim%20Ali%20Abbasi/Desktop/coding%202.0/coding%202.0/supabase/schema.sql)
> - Workers: [workers/](file:///c:/Users/Saim%20Ali%20Abbasi/Desktop/coding%202.0/coding%202.0/workers)
> - React components and hooks: [src/](file:///c:/Users/Saim%20Ali%20Abbasi/Desktop/coding%202.0/coding%202.0/src)

---

## 💾 Section 1: Supabase Database Schema
**File Path**: `supabase/schema.sql`
*Paste this into the **SQL Editor** in your Supabase Dashboard and click **Run**.*

```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- TABLE: users
create table if not exists public.users (
  id uuid references auth.users on delete cascade primary key,
  github_username text,
  avatar_url text,
  github_token text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  total_projects integer default 0 not null,
  total_checks_run integer default 0 not null
);

-- TABLE: projects
create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade not null,
  project_name text not null,
  description text,
  files jsonb not null default '{}'::jsonb,
  language text default 'javascript',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  last_score integer default 0,
  is_deployed boolean default false not null,
  deploy_url text
);

-- TABLE: check_history
create table if not exists public.check_history (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  run_at timestamp with time zone default timezone('utc'::text, now()) not null,
  overall_score integer not null,
  layer_results jsonb not null,
  ai_models_used text[] not null,
  fix_suggestions jsonb
);

-- TABLE: deployments
create table if not exists public.deployments (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  deployed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  deploy_url text not null,
  platform text not null,
  status text not null
);

-- TABLE: project_snapshots
create table if not exists public.project_snapshots (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  files jsonb not null,
  snapshot_name text not null
);

-- RLS
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.check_history enable row level security;
alter table public.deployments enable row level security;
alter table public.project_snapshots enable row level security;

-- Policies
create policy "Users can read/write their own user profile." on public.users for all using (auth.uid() = id);
create policy "Users can read/write their own projects." on public.projects for all using (auth.uid() = user_id);
create policy "Users can view history of their own projects." on public.check_history for all using (
  exists (select 1 from public.projects where projects.id = check_history.project_id and projects.user_id = auth.uid())
);
create policy "Users can view deployments of their own projects." on public.deployments for all using (
  exists (select 1 from public.projects where projects.id = deployments.project_id and projects.user_id = auth.uid())
);
create policy "Users can manage snapshots of their own projects." on public.project_snapshots for all using (
  exists (select 1 from public.projects where projects.id = project_snapshots.project_id and projects.user_id = auth.uid())
);

-- Automatically create users record on Auth Sign Up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, github_username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'user_name', new.raw_user_meta_data->>'preferred_username'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- saveProject
create or replace function public.save_project(
  p_id uuid,
  p_user_id uuid,
  p_project_name text,
  p_description text,
  p_files jsonb,
  p_language text,
  p_last_score integer,
  p_is_deployed boolean,
  p_deploy_url text
) returns jsonb as $$
declare
  v_project jsonb;
  v_id uuid;
begin
  v_id := coalesce(p_id, uuid_generate_v4());
  insert into public.projects (id, user_id, project_name, description, files, language, last_score, is_deployed, deploy_url, updated_at)
  values (v_id, p_user_id, p_project_name, p_description, p_files, p_language, p_last_score, p_is_deployed, p_deploy_url, now())
  on conflict (id) do update set
    project_name = excluded.project_name,
    description = excluded.description,
    files = excluded.files,
    language = excluded.language,
    last_score = excluded.last_score,
    is_deployed = excluded.is_deployed,
    deploy_url = excluded.deploy_url,
    updated_at = now()
  returning to_jsonb(projects.*) into v_project;
  update public.users set total_projects = (select count(*) from public.projects where user_id = p_user_id) where id = p_user_id;
  return v_project;
end;
$$ language plpgsql security definer;

-- loadUserProjects
create or replace function public.load_user_projects(p_user_id uuid)
returns setof public.projects as $$
begin
  return query select * from public.projects where user_id = p_user_id order by updated_at desc;
end;
$$ language plpgsql security definer;

-- saveCheckResult
create or replace function public.save_check_result(
  p_project_id uuid,
  p_overall_score integer,
  p_layer_results jsonb,
  p_ai_models_used text[],
  p_fix_suggestions jsonb
) returns void as $$
declare
  v_user_id uuid;
begin
  insert into public.check_history (project_id, overall_score, layer_results, ai_models_used, fix_suggestions, run_at)
  values (p_project_id, p_overall_score, p_layer_results, p_ai_models_used, p_fix_suggestions, now());
  update public.projects set last_score = p_overall_score where id = p_project_id returning user_id into v_user_id;
  if v_user_id is not null then
    update public.users set total_checks_run = coalesce(total_checks_run, 0) + 1 where id = v_user_id;
  end if;
end;
$$ language plpgsql security definer;

-- getCheckHistory
create or replace function public.get_check_history(p_project_id uuid)
returns setof public.check_history as $$
begin
  return query select * from public.check_history where project_id = p_project_id order by run_at desc limit 10;
end;
$$ language plpgsql security definer;

-- markDeployed
create or replace function public.mark_deployed(
  p_project_id uuid,
  p_deploy_url text,
  p_platform text,
  p_status text
) returns void as $$
begin
  update public.projects set is_deployed = true, deploy_url = p_deploy_url where id = p_project_id;
  insert into public.deployments (project_id, deploy_url, platform, status, deployed_at)
  values (p_project_id, p_deploy_url, p_platform, p_status, now());
end;
$$ language plpgsql security definer;

-- create_snapshot
create or replace function public.create_snapshot(
  p_project_id uuid,
  p_snapshot_name text
) returns uuid as $$
declare
  v_files jsonb;
  v_snapshot_id uuid;
begin
  select files into v_files from public.projects where id = p_project_id;
  insert into public.project_snapshots (project_id, files, snapshot_name, created_at)
  values (p_project_id, v_files, p_snapshot_name, now())
  returning id into v_snapshot_id;
  return v_snapshot_id;
end;
$$ language plpgsql security definer;

-- rollback_to_snapshot
create or replace function public.rollback_to_snapshot(
  p_snapshot_id uuid
) returns jsonb as $$
declare
  v_project_id uuid;
  v_files jsonb;
  v_updated_project jsonb;
begin
  select project_id, files into v_project_id, v_files from public.project_snapshots where id = p_snapshot_id;
  update public.projects set files = v_files, updated_at = now() where id = v_project_id
  returning to_jsonb(projects.*) into v_updated_project;
  return v_updated_project;
end;
$$ language plpgsql security definer;
```

---

## ⚙️ Section 2: Cloudflare Workers Backend

### Worker 1: Smart Multi-AI Router
**File Path**: `workers/ai-router.js`
*Deploy as a Cloudflare Worker named `ai-router`.*

```javascript
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
    if (request.method !== "POST") return new Response(JSON.stringify({ error: "Only POST requests allowed" }), { status: 405, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });

    try {
      const body = await request.json();
      const { task_type, prompt, system_prompt = "You are AetherFlow AI." } = body;
      if (!prompt) return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });

      const startTime = performance.now();
      let result = null, which_ai_used = "", fallback_used = false;

      let primaryProvider = "gemini";
      if (task_type === "fast_check" || task_type === "syntax" || task_type === "lint") primaryProvider = "groq";
      else if (task_type === "deep_review" || task_type === "logic" || task_type === "architecture" || task_type === "assistant") primaryProvider = "gemini";
      else if (task_type === "security" || task_type === "vulnerabilities" || task_type === "realtime") primaryProvider = "grok";
      else if (task_type === "code_generation" || task_type === "full_stack_build") primaryProvider = "minimax";

      const providersToTry = [];
      if (primaryProvider === "groq") providersToTry.push("groq", "nvidia", "openrouter", "gemini");
      else if (primaryProvider === "gemini") providersToTry.push("gemini", "groq", "nvidia", "openrouter");
      else if (primaryProvider === "grok") providersToTry.push("grok", "gemini", "groq", "nvidia", "openrouter");
      else if (primaryProvider === "minimax") providersToTry.push("minimax", "gemini", "nvidia", "openrouter", "groq");

      let errorLogs = [];
      for (let i = 0; i < providersToTry.length; i++) {
        const provider = providersToTry[i];
        if (i > 0) fallback_used = true;
        try {
          const apiResponse = await callProvider(provider, prompt, system_prompt, env);
          if (apiResponse) {
            result = apiResponse;
            which_ai_used = provider;
            break;
          }
        } catch (err) {
          errorLogs.push(`${provider} failed: ${err.message || err}`);
        }
      }

      if (!result) throw new Error(`All providers failed: ${errorLogs.join(" | ")}`);

      const responseTime = Math.round(performance.now() - startTime);
      const totalTokens = Math.round((prompt.length + system_prompt.length + result.length) / 4);
      const tokensRemaining = Math.max(0, 100000 - totalTokens);

      return new Response(JSON.stringify({ which_ai_used, response_time_ms: responseTime, result, fallback_used, tokens_remaining_estimate: tokensRemaining, success: true }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    } catch (error) {
      return new Response(JSON.stringify({ success: false, error: error.message || "Error" }), { status: 500, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    }
  }
};

async function callProvider(provider, prompt, systemPrompt, env) {
  switch (provider) {
    case "groq":
      return await callOpenAICompatible("https://api.groq.com/openai/v1/chat/completions", env.GROQ_API_KEY, "llama-3.1-70b-versatile", prompt, systemPrompt);
    case "gemini":
      return await callGeminiNative(env.GEMINI_API_KEY, prompt, systemPrompt);
    case "grok":
      return await callOpenAICompatible("https://api.x.ai/v1/chat/completions", env.XAI_API_KEY, "grok-beta", prompt, systemPrompt);
    case "minimax":
      if (!env.MINIMAX_API_KEY) throw new Error("MINIMAX_API_KEY missing");
      return await callOpenAICompatible("https://api.minimax.chat/v1/chat/completions", env.MINIMAX_API_KEY, "abab6.5g-chat", prompt, systemPrompt);
    case "nvidia":
      return await callOpenAICompatible("https://integrate.api.nvidia.com/v1/chat/completions", env.NVIDIA_API_KEY, "meta/llama-3.1-70b-instruct", prompt, systemPrompt);
    case "openrouter":
      return await callOpenAICompatible("https://openrouter.ai/api/v1/chat/completions", env.OPENROUTER_API_KEY, "meta-llama/llama-3-70b-instruct:free", prompt, systemPrompt);
    default:
      throw new Error("Provider unsupported");
  }
}

async function callOpenAICompatible(url, apiKey, model, prompt, systemPrompt) {
  if (!apiKey) throw new Error(`API key missing for ${url}`);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model,
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 4096
    })
  });
  if (!response.ok) throw new Error(`HTTP error ${response.status}`);
  const data = await response.json();
  return data.choices[0].message.content;
}

async function callGeminiNative(apiKey, prompt, systemPrompt) {
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nUser Prompt: ${prompt}` }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
    })
  });
  if (!response.ok) throw new Error(`Gemini HTTP error ${response.status}`);
  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}
```

### Worker 2: Codebase-Wide 10-Layer Pipeline
**File Path**: `workers/ten-layer-pipeline.js`
*Deploy as a Cloudflare Worker named `ten-layer-pipeline`.*

```javascript
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
    if (request.method !== "POST") return new Response(JSON.stringify({ error: "Only POST allowed" }), { status: 405, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });

    try {
      const { files, activeFile = "index.html", language = "javascript" } = await request.json();
      if (!files) return new Response(JSON.stringify({ error: "Files are required" }), { status: 400, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });

      const activeCode = files[activeFile] || "";
      const routerUrl = env.AI_ROUTER_URL;
      if (!routerUrl) throw new Error("AI_ROUTER_URL environment variable missing");

      // 1. Bracket mismatch analysis (AST Check)
      const bracketMismatches = (() => {
        const stack = [], open = ["{", "[", "(", "<"], close = ["}", "]", ")", ">"], lines = activeCode.split("\n"), mismatches = [];
        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          for (let c = 0; c < line.length; c++) {
            const char = line[c];
            if (open.includes(char)) stack.push({ char, line: l + 1 });
            else if (close.includes(char)) {
              const matchingOpen = open[close.indexOf(char)];
              if (stack.length === 0 || stack[stack.length - 1].char !== matchingOpen) {
                mismatches.push({ line: l + 1, char });
              } else stack.pop();
            }
          }
        }
        return mismatches;
      })();

      // 2. Fuzzy JSON recovery
      const parseJsonFuzzy = (rawText) => {
        try {
          let cleanText = rawText.trim();
          if (cleanText.includes("```")) {
            const match = cleanText.match(/```(?:json)?([\s\S]*?)```/);
            if (match) cleanText = match[1].trim();
          }
          cleanText = cleanText.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(?:^|[^:])\/\/.*$/gm, "");
          return JSON.parse(cleanText);
        } catch (e) {
          const scoreMatch = rawText.match(/"score"\s*:\s*(\d+)/i);
          const shipMatch = rawText.match(/"ship_it"\s*:\s*"([A-Z\s]+)"/i);
          const explanationMatch = rawText.match(/"explanation"\s*:\s*"([\s\S]*?)"/i);
          return {
            score: scoreMatch ? parseInt(scoreMatch[1]) : 5,
            ship_it: shipMatch ? shipMatch[1] : "NEEDS WORK",
            explanation: explanationMatch ? explanationMatch[1] : "Fuzzy parsed LLM response.",
            raw: rawText
          };
        }
      };

      const runAuditLayer = async (taskType, prompt, systemPrompt) => {
        try {
          const res = await fetch(routerUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ task_type: taskType, prompt, system_prompt: systemPrompt })
          });
          if (!res.ok) throw new Error();
          const data = await res.json();
          return parseJsonFuzzy(data.result);
        } catch (err) {
          return { error: true, score: 0 };
        }
      };

      const codebaseContext = `
Project Structure Index:
${Object.keys(files).map(f => `- ${f}`).join("\n")}
Active File: "${activeFile}"
Content:
\`\`\`${language}
${activeCode}
\`\`\``;

      // Batch 1 (Parallel)
      const batch1Promises = [
        (async () => {
          const res = await runAuditLayer("syntax", `${codebaseContext}\nMismatches: ${JSON.stringify(bracketMismatches)}\nAnalyze syntax.`, "You are Syntax Guardian. Output ONLY JSON: { \"score\": 0-10, \"errors\": [{ \"line\": number, \"error\": \"msg\", \"fix\": \"code\" }] }.");
          if (bracketMismatches.length > 0 && res.errors) {
            bracketMismatches.forEach(m => res.errors.push({ line: m.line, error: `Bracket syntax fault '${m.char}'`, fix: "Balance brackets" }));
            res.score = Math.max(0, res.score - bracketMismatches.length);
          }
          return res;
        })(),
        runAuditLayer("fast_check", `${codebaseContext}\nScan code naming style, circular exports, complexity.`, "You are Code Quality Inspector. Output ONLY JSON: { \"score\": 0-10, \"issues\": [{ \"line\": number, \"issue\": \"msg\", \"suggestion\": \"code\" }] }."),
        runAuditLayer("fast_check", `${codebaseContext}\nScan slow algorithms, O(n^2), rendering loops.`, "You are Performance Optimizer. Output ONLY JSON: { \"score\": 0-10, \"impact_rating\": \"high\"|\"medium\"|\"low\", \"suggestions\": [\"tip\"] }."),
        (async () => {
          // Harvester
          let packages = [];
          if (files["package.json"]) {
            try {
              const deps = JSON.parse(files["package.json"]).dependencies || {};
              Object.entries(deps).forEach(([n, v]) => packages.push({ name: n, version: v.replace(/[^0-9.]/g, ""), ecosystem: "npm" }));
            } catch(e) {}
          }
          if (packages.length === 0) return { score: 10, packages: [] };
          
          const osvPromises = packages.slice(0, 5).map(async (pkg) => {
            const osvRes = await fetch("https://api.osv.dev/v1/query", { method: "POST", body: JSON.stringify({ version: pkg.version, package: { name: pkg.name, ecosystem: pkg.ecosystem } }) });
            if (osvRes.ok) {
              const d = await osvRes.json();
              return { name: pkg.name, vulns_count: d.vulns ? d.vulns.length : 0 };
            }
            return { name: pkg.name, vulns_count: 0 };
          });
          const osv = await Promise.all(osvPromises);
          const vulns = osv.reduce((a, c) => a + c.vulns_count, 0);
          return { score: Math.max(0, 10 - vulns), packages: osv };
        })()
      ];

      const [layer1, layer3, layer5, layer7] = await Promise.all(batch1Promises);

      // Batch 2 (Parallel)
      const batch2Promises = [
        runAuditLayer("security", `${codebaseContext}\nScan OWASP top 10, leaked API keys, injection.`, "You are Security Fortress. Output ONLY JSON: { \"score\": 0-10, \"vulnerabilities\": [{ \"severity\": \"high\", \"description\": \"info\", \"fix\": \"code\" }] }."),
        runAuditLayer("logic", `${codebaseContext}\nScan loops, connections, unreachable paths.`, "You are Logic Analyzer. Output ONLY JSON: { \"score\": 0-10, \"explanation\": \"msg\", \"corrected_pseudocode\": \"code\" }."),
        runAuditLayer("logic", `${codebaseContext}\nScan unhandled errors, standards violations.`, "You are Best Practices Guardian. Output ONLY JSON: { \"score\": 0-10, \"violations\": [{ \"violation\": \"info\", \"corrected_snippet\": \"code\" }] }."),
        runAuditLayer("code_generation", `${codebaseContext}\nScan comments readability, variables.`, "You are Readability Scorer. Output ONLY JSON: { \"score\": 0-100, \"improvements\": [\"improvement\"] }.")
      ];

      const [layer2, layer4, layer6, layer8] = await Promise.all(batch2Promises);

      // Sequential
      const layer9 = await runAuditLayer("logic", `${codebaseContext}\nWrite 5 test functions for active file.`, "You are Test Suggester. Output ONLY JSON: { \"score\": 0-10, \"tests\": [\"code\"] }.");
      const masterReport = await runAuditLayer("logic", `Synthesis of layers:\n${JSON.stringify({ layer1, layer2, layer3, layer4, layer5, layer6, layer7, layer8, layer9 })}`, "You are Master Synthesis. Output ONLY JSON: { \"overall_score\": 0-100, \"ship_it\": \"YES\"|\"NOT YET\", \"top_fixes\": [\"fix\"], \"top_wins\": [\"win\"], \"estimated_fix_time\": \"X min\", \"plain_english_summary\": \"summary\" }.");

      return new Response(JSON.stringify({
        overall_score: masterReport.overall_score || 0,
        ship_it: masterReport.ship_it || "NOT YET",
        layers: { syntax: layer1, security: layer2, quality: layer3, logic: layer4, performance: layer5, best_practices: layer6, dependencies: layer7, readability: layer8, test_coverage: layer9 },
        top_fixes: masterReport.top_fixes || [],
        top_wins: masterReport.top_wins || [],
        estimated_fix_time: masterReport.estimated_fix_time || "Unknown",
        plain_english_summary: masterReport.plain_english_summary || "Synthesis failed."
      }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    }
  }
};
```

### Worker 3: Plain English Generator
**File Path**: `workers/plain-english-generator.js`
*Deploy as a Cloudflare Worker named `plain-english-generator`.*

```javascript
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
    const url = new URL(request.url);

    try {
      const routerUrl = env.AI_ROUTER_URL;
      const pipelineUrl = env.TEN_LAYER_PIPELINE_URL;

      if (url.pathname === "/plan") {
        const { description } = await request.json();
        const planPrompt = `Create plan for: "${description}". Identify tech stack, type, files to create. Return ONLY JSON: { "project_type": "...", "tech_stack": "...", "files": ["index.html", "app.js", "style.css", "README.md"], "complexity": "medium", "estimated_time_sec": 30 }`;
        const res = await fetch(routerUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task_type: "deep_review", prompt: planPrompt, system_prompt: "Output strictly JSON plan." })
        });
        const d = await res.json();
        const plan = JSON.parse(d.result.match(/\{[\s\S]*\}/)[0]);
        return new Response(JSON.stringify(plan), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
      }

      if (url.pathname === "/generate") {
        const { description, files, tech_stack } = await request.json();
        const generatePromises = files.map(async (filename) => {
          let system = "Generate README.md.";
          if (filename.includes(".html") || filename.includes(".jsx")) {
            system = "Generate UI file with Tailwind. Return ONLY raw code.";
          } else if (filename.includes(".js")) {
            system = "Generate JS script code. Return ONLY raw code.";
          } else if (filename.includes(".css")) {
            system = "Generate styles. Return ONLY raw CSS code.";
          }
          const prompt = `Write file code for "${filename}" matching: "${description}". Tech: "${tech_stack}"`;
          const res = await fetch(routerUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ task_type: "code_generation", prompt, system_prompt: system })
          });
          const d = await res.json();
          let code = d.result.trim();
          if (code.startsWith("```")) code = code.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "");
          return { filename, code };
        });

        const filesGenerated = await Promise.all(generatePromises);
        const projectFiles = {};
        filesGenerated.forEach(item => projectFiles[item.filename] = item.code);

        // Quality check pipeline
        let score = 100, pipelineReport = null;
        if (pipelineUrl) {
          const main = files.find(f => f.includes(".html") || f.includes(".jsx") || f.includes(".js"));
          const pipeRes = await fetch(pipelineUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ files: projectFiles, activeFile: main, language: main.endsWith(".js") ? "javascript" : "html" })
          });
          if (pipeRes.ok) {
            pipelineReport = await pipeRes.json();
            score = pipelineReport.overall_score || 0;

            if (score < 70) {
              // Self-heal with Gemini
              const correctionPrompt = `Faulty code for "${main}" scored ${score}/100. Fix these issues: ${JSON.stringify(pipelineReport.top_fixes)}. Here is the code:\n\n${projectFiles[main]}`;
              const fixRes = await fetch(routerUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ task_type: "deep_review", prompt: correctionPrompt, system_prompt: "Output corrected raw code only." })
              });
              if (fixRes.ok) {
                const fixD = await fixRes.json();
                let code = fixD.result.trim();
                if (code.startsWith("```")) code = code.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "");
                projectFiles[main] = code;
              }
            }
          }
        }

        return new Response(JSON.stringify({ files: projectFiles, overall_score: score, pipeline_report: pipelineReport }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
      }
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    }
  }
};
```

### Worker 4: Deployment Pipeline
**File Path**: `workers/deploy-pipeline.js`
*Deploy as a Cloudflare Worker named `deploy-pipeline`.*

```javascript
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Vercel-Token, X-Github-Token",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
    const url = new URL(request.url);

    const vercelToken = request.headers.get("X-Vercel-Token") || env.VERCEL_API_TOKEN;
    const githubToken = request.headers.get("X-Github-Token");

    try {
      if (url.pathname === "/deploy/vercel-direct") {
        if (!vercelToken) throw new Error("Vercel token missing");
        const { projectName, files } = await request.json();
        const vercelFiles = Object.entries(files).map(([p, c]) => ({ file: p, data: c }));

        const deployRes = await fetch("https://api.vercel.com/v13/deployments", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${vercelToken}` },
          body: JSON.stringify({ name: projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-"), files: vercelFiles, projectSettings: { framework: null } })
        });
        const d = await deployRes.json();
        return new Response(JSON.stringify({ success: true, deploymentId: d.id, deployUrl: `https://${d.url}`, status: "ready" }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
      }

      if (url.pathname === "/deploy/vercel-git") {
        if (!githubToken || !vercelToken) throw new Error("Tokens missing");
        const { projectName, files } = await request.json();
        const cleanName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-");

        // 1. Create GitHub Repo
        const createRes = await fetch("https://api.github.com/user/repos", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `token ${githubToken}`, "User-Agent": "AetherFlow", "Accept": "application/vnd.github.v3+json" },
          body: JSON.stringify({ name: cleanName, auto_init: true })
        });
        const repo = await createRes.json();
        const owner = repo.owner.login;
        const repoName = repo.name;

        await new Promise(r => setTimeout(r, 1000));

        // 2. Push files
        for (const [path, content] of Object.entries(files)) {
          const base64 = btoa(unescape(encodeURIComponent(content)));
          await fetch(`https://api.github.com/repos/${owner}/${repoName}/contents/${path}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `token ${githubToken}`, "User-Agent": "AetherFlow" },
            body: JSON.stringify({ message: "Add via AetherFlow", content: base64 })
          });
        }

        // 3. Vercel deployment from Git
        const vRes = await fetch("https://api.vercel.com/v13/deployments", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${vercelToken}` },
          body: JSON.stringify({ name: cleanName, gitSource: { type: "github", repoId: repo.id.toString(), ref: "main" } })
        });
        const d = await vRes.json();
        return new Response(JSON.stringify({ success: true, deploymentId: d.id, repoUrl: repo.html_url, status: "building" }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
      }

      if (url.pathname === "/deploy/status") {
        const id = url.searchParams.get("id");
        const res = await fetch(`https://api.vercel.com/v13/deployments/${id}`, { headers: { "Authorization": `Bearer ${vercelToken}` } });
        const d = await res.json();
        return new Response(JSON.stringify({ success: true, status: d.readyState, url: d.url ? `https://${d.url}` : null }), { status: 200, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
      }
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
    }
  }
};
```

---

## 💻 Section 3: React Single-Page Frontend App
**File Path**: `src/App.jsx`
*Replace the main React component with this complete logic.*

```javascript
import React, { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import { createClient } from "@supabase/supabase-js";

let toastTimeout;

export default function App() {
  const [config, setConfig] = useState({
    supabaseUrl: localStorage.getItem("AF_SUPABASE_URL") || "",
    supabaseAnonKey: localStorage.getItem("AF_SUPABASE_ANON_KEY") || "",
    routerUrl: localStorage.getItem("AF_ROUTER_URL") || "",
    pipelineUrl: localStorage.getItem("AF_PIPELINE_URL") || "",
    generatorUrl: localStorage.getItem("AF_GENERATOR_URL") || "",
    deployUrl: localStorage.getItem("AF_DEPLOY_URL") || "",
    vercelToken: localStorage.getItem("AF_VERCEL_TOKEN") || "",
    githubToken: localStorage.getItem("AF_GITHUB_TOKEN") || "",
  });

  const [supabase, setSupabase] = useState(null);
  const [user, setUser] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [activeFile, setActiveFile] = useState("index.html");
  const [fileSearch, setFileSearch] = useState("");
  const [files, setFiles] = useState({
    "index.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>AetherFlow Sandbox</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="style.css">
</head>
<body class="flex flex-col items-center justify-center min-h-screen">
  <div class="text-center p-8 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-md">
    <h1 class="text-4xl font-extrabold text-blue-500 mb-4 tracking-tight" id="main-title">AetherFlow App</h1>
    <p class="text-slate-400 mb-6 text-sm">Modify index.html, style.css, or app.js and click "Preview" on the right panel.</p>
    <button id="alert-btn" class="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg hover:opacity-90 active:scale-95 transition">
      Interactive Click
    </button>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
    "style.css": `body { background: #0f172a; color: #f8fafc; font-family: sans-serif; }`,
    "app.js": `document.getElementById('alert-btn').addEventListener('click', () => {
  document.getElementById('main-title').innerText = "Interactivity Active! 🚀";
});`
  });

  const [editorLanguage, setEditorLanguage] = useState("html");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activePanel, setActivePanel] = useState("files");
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
  const [activeAI, setActiveAI] = useState("Idle");
  const [isAiWorking, setIsAiWorking] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info", visible: false });
  const [chatMessages, setChatMessages] = useState([{ role: "assistant", content: "Welcome to AetherFlow 3.0 codebase auditor! Ask me anything." }]);
  const [chatInput, setChatInput] = useState("");
  const [rightPanelTab, setRightPanelTab] = useState("chat");
  const [showSettings, setShowSettings] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [pipelineResults, setPipelineResults] = useState(null);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [pipelineProgress, setPipelineProgress] = useState(0);

  const [genStep, setGenStep] = useState(1);
  const [genPrompt, setGenPrompt] = useState("");
  const [genPlan, setGenPlan] = useState(null);
  const [genFilesProgress, setGenFilesProgress] = useState({});
  const [genPipelineScore, setGenPipelineScore] = useState(null);
  const [genResults, setGenResults] = useState(null);

  const [deployStep, setDeployStep] = useState(1);
  const [deployLogs, setDeployLogs] = useState([]);
  const [deployUrl, setDeployUrl] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [isDeploying, setIsDeploying] = useState(false);

  const editorRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const showToast = (message, type = "info") => {
    clearTimeout(toastTimeout);
    setToast({ message, type, visible: true });
    toastTimeout = setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 4000);
  };

  const jumpToLine = (line) => {
    if (editorRef.current && line) {
      editorRef.current.revealLineInCenter(line);
      editorRef.current.setPosition({ lineNumber: Number(line), column: 1 });
      editorRef.current.focus();
      showToast(`Moved cursor to line ${line}`, "info");
    }
  };

  const updateSandboxPreview = () => {
    try {
      let html = files["index.html"] || "<h1>No index.html</h1>";
      Object.entries(files).forEach(([n, c]) => {
        if (n.endsWith(".css")) {
          html = html.replace(new RegExp(`<link[^>]*href=["']${n}["'][^>]*>`, "gi"), `<style>${c}</style>`);
        }
        if (n.endsWith(".js") && n !== "app.js") {
          html = html.replace(new RegExp(`<script[^>]*src=["']${n}["'][^>]*><\/script>`, "gi"), `<script>${c}</script>`);
        }
      });
      if (files["app.js"]) {
        html = html.replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/gi, `<script>${files["app.js"]}</script>`);
      }
      const blob = new Blob([html], { type: "text/html" });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (e) {
      showToast("Compile sandbox failed: " + e.message, "error");
    }
  };

  useEffect(() => {
    if (rightPanelTab === "preview") updateSandboxPreview();
  }, [rightPanelTab, files]);

  useEffect(() => {
    if (config.supabaseUrl && config.supabaseAnonKey) {
      try {
        const client = createClient(config.supabaseUrl, config.supabaseAnonKey);
        setSupabase(client);
        client.auth.getSession().then(({ data: { session } }) => {
          if (session) {
            setUser(session.user);
            loadProjects(client, session.user.id);
          }
        });
        client.auth.onAuthStateChange((_, session) => {
          if (session) {
            setUser(session.user);
            loadProjects(client, session.user.id);
          } else {
            setUser(null);
            setProjects([]);
          }
        });
      } catch (e) {
        showToast("Supabase init error", "error");
      }
    }
  }, [config.supabaseUrl, config.supabaseAnonKey]);

  const loadProjects = async (client, uid) => {
    const { data } = await client.rpc("load_user_projects", { p_user_id: uid });
    setProjects(data || []);
  };

  const loadSnapshots = async (pid) => {
    const { data } = await supabase.from("project_snapshots").select("id, snapshot_name, created_at").eq("project_id", pid).order("created_at", { ascending: false });
    setSnapshots(data || []);
  };

  useEffect(() => {
    if (supabase && currentProject) loadSnapshots(currentProject.id);
  }, [currentProject, supabase]);

  const createSnapshot = async () => {
    const name = prompt("Snapshot name:");
    if (!name) return;
    await supabase.rpc("create_snapshot", { p_project_id: currentProject.id, p_snapshot_name: name });
    loadSnapshots(currentProject.id);
    showToast("Snapshot saved", "success");
  };

  const rollbackSnapshot = async (sid) => {
    const { data } = await supabase.rpc("rollback_to_snapshot", { p_snapshot_id: sid });
    setFiles(data.files || {});
    showToast("Rolled back", "success");
  };

  const saveProject = async () => {
    if (!user) return showToast("Log in to save", "warning");
    const name = currentProject?.project_name || prompt("Project Name:");
    if (!name) return;
    const { data } = await supabase.rpc("save_project", {
      p_id: currentProject?.id || null, p_user_id: user.id, p_project_name: name, p_description: "AetherFlow Project", p_files: files, p_language: editorLanguage, p_last_score: pipelineResults?.overall_score || 0, p_is_deployed: false, p_deploy_url: ""
    });
    setCurrentProject(data);
    loadProjects(supabase, user.id);
    showToast("Saved project", "success");
  };

  const silentSave = async () => {
    if (supabase && user && currentProject) {
      await supabase.rpc("save_project", {
        p_id: currentProject.id, p_user_id: user.id, p_project_name: currentProject.project_name, p_description: currentProject.description, p_files: files, p_language: editorLanguage, p_last_score: pipelineResults?.overall_score || 0, p_is_deployed: currentProject.is_deployed, p_deploy_url: currentProject.deploy_url
      });
    }
  };

  const openProject = (proj) => {
    setCurrentProject(proj);
    setFiles(proj.files || {});
    setActiveFile(Object.keys(proj.files || {})[0] || "index.html");
  };

  const run10LayerCheck = async () => {
    if (!config.pipelineUrl) return setShowSettings(true);
    setIsPipelineRunning(true);
    setBottomPanelOpen(true);
    setPipelineProgress(10);
    const timer = setInterval(() => setPipelineProgress(p => p < 90 ? p + 10 : p), 1000);

    try {
      const res = await fetch(config.pipelineUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files, activeFile, language: editorLanguage }) });
      clearInterval(timer);
      setPipelineProgress(100);
      const report = await res.json();
      setPipelineResults(report);
      showToast(`Check completed! Score: ${report.overall_score}`, "success");
    } catch (e) {
      clearInterval(timer);
      showToast("Check failed", "error");
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const applyAutoFix = async (issue, line) => {
    showToast("Applying fix...", "info");
    try {
      const prompt = `Source:\n${files[activeFile]}\nFix issue on line ${line}: "${issue}". Return raw code only.`;
      const res = await fetch(config.routerUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task_type: "logic", prompt }) });
      const data = await res.json();
      let code = data.result.trim();
      if (code.startsWith("```")) code = code.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "");
      setFiles(prev => ({ ...prev, [activeFile]: code }));
      showToast("Fixed!", "success");
      setTimeout(run10LayerCheck, 500);
    } catch(e) {
      showToast("Fix failed", "error");
    }
  };

  const askAI = async () => {
    if (!chatInput.trim()) return;
    const msg = { role: "user", content: chatInput };
    setChatMessages(prev => [...prev, msg]);
    setChatInput("");
    setIsAiWorking(true);

    try {
      const context = Object.entries(files).map(([n, c]) => `File: ${n}\nCode:\n${c}`).join("\n\n");
      const res = await fetch(config.routerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_type: "assistant", prompt: `${context}\n\nQuestion: ${msg.content}` })
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: "assistant", content: data.result }]);
    } catch(e) {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Chat failed." }]);
    } finally {
      setIsAiWorking(false);
    }
  };

  const startDeployment = async (method) => {
    setDeployStep(2);
    setDeployLogs(["Deploying Aetherflow project..."]);
    setIsDeploying(true);
    try {
      if (method === "direct") {
        const res = await fetch(`${config.deployUrl}/deploy/vercel-direct`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Vercel-Token": config.vercelToken },
          body: JSON.stringify({ projectName: currentProject?.project_name || "aetherflow", files })
        });
        const d = await res.json();
        setDeployUrl(d.deployUrl);
        setDeployLogs(l => [...l, "Project live!"]);
        setDeployStep(3);
      }
    } catch (e) {
      setDeployLogs(l => [...l, "Deploy error."]);
    } finally {
      setIsDeploying(false);
    }
  };

  const handleSaveSettings = () => {
    Object.entries(config).forEach(([k, v]) => localStorage.setItem("AF_" + k.replace(/([A-Z])/g, "_$1").toUpperCase(), v));
    setShowSettings(false);
    showToast("Settings saved", "success");
  };

  const filtered = Object.keys(files).filter(f => f.toLowerCase().includes(fileSearch.toLowerCase()));

  return (
    <div className="flex flex-col h-screen bg-[#1e1e1e] text-[#cccccc] font-sans overflow-hidden">
      {toast.visible && (
        <div className="fixed top-4 right-4 z-50 px-4 py-2 rounded shadow bg-slate-900 border border-slate-700 text-xs">
          {toast.message}
        </div>
      )}

      {/* TOP NAV */}
      <nav className="flex items-center justify-between px-4 h-12 bg-[#252526] border-b border-[#111111] text-xs">
        <div className="font-bold text-white">AETHERFLOW 3.0</div>
        <div className="flex items-center space-x-2">
          <button onClick={() => setShowSettings(true)} className="px-2 py-1 bg-slate-800 rounded">Settings</button>
          {user ? (
            <button onClick={() => { supabase.auth.signOut(); setUser(null); }} className="px-2 py-1 bg-rose-950/40 text-rose-400 rounded">Sign Out</button>
          ) : (
            <button onClick={() => supabase.auth.signInWithOAuth({ provider: "github" })} className="px-2 py-1 bg-blue-600 text-white rounded">Login</button>
          )}
        </div>
      </nav>

      {/* WORKSPACE */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* SIDEBAR */}
        <aside className={`${isSidebarCollapsed ? "w-0" : "w-64"} flex flex-col bg-[#252526] border-r border-[#111111] text-xs`}>
          <div className="flex border-b border-[#1b1b1b] bg-[#1e1e1e]">
            <button onClick={() => setActivePanel("files")} className={`flex-1 py-2 ${activePanel === "files" ? "bg-[#252526] text-white" : "text-slate-500"}`}>FILES</button>
            <button onClick={() => setActivePanel("projects")} className={`flex-1 py-2 ${activePanel === "projects" ? "bg-[#252526] text-white" : "text-slate-500"}`}>PROJECTS</button>
            <button onClick={() => setActivePanel("history")} className={`flex-1 py-2 ${activePanel === "history" ? "bg-[#252526] text-white" : "text-slate-500"}`}>VERSIONS</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {activePanel === "files" && (
              <>
                <input type="text" value={fileSearch} onChange={e => setFileSearch(e.target.value)} placeholder="Search files..." className="w-full bg-[#1e1e1e] border border-slate-700 p-1.5 rounded mb-2 text-white" />
                {filtered.map(f => (
                  <div key={f} onClick={() => setActiveFile(f)} className={`p-1.5 rounded cursor-pointer ${activeFile === f ? "bg-slate-700 text-white" : "text-slate-400"}`}>{f}</div>
                ))}
              </>
            )}

            {activePanel === "projects" && (
              projects.map(p => (
                <div key={p.id} onClick={() => openProject(p)} className="p-2 border border-slate-700 rounded cursor-pointer">{p.project_name}</div>
              ))
            )}

            {activePanel === "history" && (
              snapshots.map(s => (
                <div key={s.id} onClick={() => rollbackSnapshot(s.id)} className="p-2 border border-slate-700 rounded cursor-pointer">{s.snapshot_name}</div>
              ))
            )}
          </div>
        </aside>

        {/* EDITOR AREA */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
          <div className="flex items-center justify-between px-3 h-10 bg-[#252526] border-b border-zinc-900 text-xs">
            <span className="font-bold text-white">{activeFile}</span>
            <div className="flex space-x-1">
              <button onClick={run10LayerCheck} className="px-2 py-1 bg-blue-600 text-white rounded">Run Check</button>
              <button onClick={saveProject} className="px-2 py-1 bg-zinc-700 text-white rounded">Save</button>
              <button onClick={() => setShowDeployModal(true)} className="px-2 py-1 bg-emerald-600 text-white rounded">Deploy</button>
            </div>
          </div>

          <div className="flex-1 w-full relative">
            <Editor height="100%" theme="vs-dark" language={editorLanguage} value={files[activeFile] || ""} onChange={val => setFiles(p => ({ ...p, [activeFile]: val }))} onMount={ed => { editorRef.current = ed; }} />
          </div>

          {/* Collapsible bottom checker */}
          <div className={`bg-[#252526] border-t border-zinc-900 text-xs transition-all ${bottomPanelOpen ? "h-64" : "h-7"}`}>
            <div onClick={() => setBottomPanelOpen(!bottomPanelOpen)} className="p-1 cursor-pointer bg-zinc-800 text-[10px] font-bold">10-LAYER LOGS</div>
            {bottomPanelOpen && pipelineResults && (
              <div className="p-3 overflow-y-auto h-56 space-y-2">
                <div className="font-bold text-blue-400">Score: {pipelineResults.overall_score}/100 - Ship verdict: {pipelineResults.ship_it}</div>
                <p className="italic text-slate-400">"{pipelineResults.plain_english_summary}"</p>
                {pipelineResults.layers.syntax.errors?.map((err, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-slate-900 p-1 rounded text-[10px]">
                    <span onClick={() => jumpToLine(err.line)} className="cursor-pointer text-rose-400 hover:underline">Line {err.line}: {err.error}</span>
                    <button onClick={() => applyAutoFix(err.error, err.line)} className="px-1.5 py-0.5 bg-blue-600 text-white rounded">Fix</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* RIGHT PREVIEW & CHAT */}
        <aside className="w-80 flex flex-col bg-[#252526] border-l border-zinc-900 text-xs">
          <div className="flex border-b border-[#1b1b1b]">
            <button onClick={() => setRightPanelTab("chat")} className={`flex-1 py-2 ${rightPanelTab === "chat" ? "bg-[#252526] text-white" : "text-slate-500"}`}>CHAT</button>
            <button onClick={() => setRightPanelTab("preview")} className={`flex-1 py-2 ${rightPanelTab === "preview" ? "bg-[#252526] text-white" : "text-slate-500"}`}>PREVIEW</button>
          </div>

          {rightPanelTab === "chat" ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#18181c]">
                {chatMessages.map((m, i) => (
                  <div key={i} className={`p-2 rounded border max-w-[85%] ${m.role === "user" ? "bg-blue-950/40 border-blue-900 text-right ml-auto" : "bg-zinc-800 border-zinc-700 mr-auto"}`}>{m.content}</div>
                ))}
              </div>
              <div className="p-2 border-t border-zinc-800 bg-zinc-900 flex">
                <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && askAI()} placeholder="Chat..." className="flex-1 bg-zinc-800 p-1.5 text-white rounded border border-zinc-700" />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col bg-white">
              {previewUrl && <iframe src={previewUrl} className="w-full h-full border-none" />}
            </div>
          )}
        </aside>
      </div>

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[#252526] border border-slate-700 p-5 rounded-lg max-w-sm w-full space-y-3">
            <h3 className="font-bold text-white">⚙️ Settings</h3>
            <input value={config.supabaseUrl} onChange={e => setConfig(p => ({ ...p, supabaseUrl: e.target.value }))} placeholder="Supabase URL" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <input value={config.supabaseAnonKey} onChange={e => setConfig(p => ({ ...p, supabaseAnonKey: e.target.value }))} placeholder="Supabase Key" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <input value={config.routerUrl} onChange={e => setConfig(p => ({ ...p, routerUrl: e.target.value }))} placeholder="AI Router Worker URL" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <input value={config.pipelineUrl} onChange={e => setConfig(p => ({ ...p, pipelineUrl: e.target.value }))} placeholder="Pipeline Worker URL" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <input value={config.deployUrl} onChange={e => setConfig(p => ({ ...p, deployUrl: e.target.value }))} placeholder="Deploy Worker URL" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <input value={config.vercelToken} onChange={e => setConfig(p => ({ ...p, vercelToken: e.target.value }))} placeholder="Vercel Token" className="w-full p-2 bg-slate-800 text-white rounded border border-slate-700 text-xs" />
            <div className="flex justify-end space-x-2 pt-2">
              <button onClick={() => setShowSettings(false)} className="px-3 py-1 bg-slate-700 rounded text-xs">Cancel</button>
              <button onClick={handleSaveSettings} className="px-3 py-1 bg-blue-600 rounded text-xs text-white">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```
