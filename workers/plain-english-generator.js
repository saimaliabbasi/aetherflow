
const CORS_HEADERS = (env) => ({
  "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co https://*.workers.dev https://api.groq.com https://generativelanguage.googleapis.com https://api.x.ai",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
});

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS(env) });
    }

    const headers = CORS_HEADERS(env);
    headers["Content-Type"] = "application/json";

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Only POST allowed", code: 405 }), { status: 405, headers });
    }

    try {
      const url = new URL(request.url);

      if (url.pathname === "/plan") {
        const { description } = await request.json();
        if (!description) {
          return new Response(JSON.stringify({ error: "Description required", code: 400 }), { status: 400, headers });
        }

        const planPrompt = `Create structure plan for project description: "${description}". Identify tech stack, project type, list files to construct. Return strictly JSON: { "stack": "React/HTML", "projectType": "Todo App", "files": ["index.html", "app.js", "style.css"], "complexity": 3 }`;
        const body = {
          taskType: 'code_generation',
          messages: [
            { role: "system", content: "You output structural codebase files plans in strict raw JSON only." },
            { role: "user", content: planPrompt }
          ]
        };

        const res = await env.AI_ROUTER.fetch(new Request(env.AI_ROUTER_URL || "https://ai-router.local/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }));
        const data = await res.json();
        const plan = parseJsonResult(data.result || '');

        if (!plan.files || !Array.isArray(plan.files)) {
          throw new Error("AI failed to output a valid codebase plan structure");
        }

        return new Response(JSON.stringify(plan), { status: 200, headers });
      }

      if (url.pathname === "/generate") {
        const { description, files, tech_stack } = await request.json();
        if (!description || !files || !Array.isArray(files)) {
          return new Response(JSON.stringify({ error: "Missing plan configuration context", code: 400 }), { status: 400, headers });
        }

        const generatedFiles = {};
        const filePromises = files.map(async (filename) => {
          let systemPrompt = "Write code. Return raw source code block only.";
          if (filename.includes(".html")) {
            systemPrompt = "Write HTML layout. Inject Tailwind CSS configuration. Return complete code only.";
          } else if (filename.includes(".css")) {
            systemPrompt = "Write styled custom stylesheet rules. Return code rules only.";
          } else if (filename.includes(".js") || filename.includes(".jsx")) {
            systemPrompt = "Write interactive scripts. Output clean modular functional script code blocks.";
          }

          const filePrompt = `Construct complete file "${filename}" for: "${description}". Under tech stack framework rules: "${tech_stack}"`;
          const body = {
            taskType: 'code_generation',
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: filePrompt }
            ]
          };

          const res = await env.AI_ROUTER.fetch(new Request(env.AI_ROUTER_URL || "https://ai-router.local/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          }));
          const data = await res.json();
          let code = data.result || '';

          if (code.startsWith("```")) {
            code = code.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "");
          }
          generatedFiles[filename] = code;
        });

        await Promise.all(filePromises);

        // Quality check pipeline logic integration
        let overallScore = 100;
        let checksData = null;

        if (env.TEN_LAYER_PIPELINE) {
          try {
            const entryFile = files.find(f => f.includes(".html")) || files[0];
            const checkRes = await env.TEN_LAYER_PIPELINE.fetch(new Request(env.TEN_LAYER_PIPELINE_URL || "https://ten-layer-pipeline.local/", {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ files: generatedFiles, activeFile: entryFile })
            }));

            if (checkRes.ok) {
              const text = await checkRes.text();
              const lines = text.split("\n\n");
              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  const val = JSON.parse(line.slice(6));
                  if (val.done) {
                    overallScore = val.overallScore ?? val.overall_score;
                    checksData = val;
                  }
                }
              }
            }
          } catch {}
        }

        // Self-Healing loop execution
        let attempts = 0;
        while (overallScore < 70 && attempts < 2) {
          attempts++;
          const issuesList = checksData?.criticalFixes?.join(", ") || "Syntax code style issues";
          const healedFiles = {};

          const healingPromises = Object.entries(generatedFiles).map(async ([filename, code]) => {
            const healingPrompt = `The following files failed the quality audit (score: ${overallScore}/100).
Issues found: ${issuesList}

Fix ONLY the listed issues. Return complete fixed files as JSON:
{ "files": { "${filename}": "complete content" } }

Files to fix:
Filename: ${filename}
Code:
\`\`\`
${code}
\`\`\``;
            const body = {
              taskType: 'deep_review',
              messages: [
                { role: "system", content: "Output updated source code block enclosed in a strict JSON format." },
                { role: "user", content: healingPrompt }
              ]
            };

            const res = await env.AI_ROUTER.fetch(new Request(env.AI_ROUTER_URL || "https://ai-router.local/", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body)
            }));
            const data = await res.json();
            const textResult = data.result || '';
            const parsed = parseJsonResult(textResult);

            if (parsed.files && parsed.files[filename]) {
              healedFiles[filename] = parsed.files[filename];
            } else {
              healedFiles[filename] = code; // Fallback
            }
          });

          await Promise.all(healingPromises);
          Object.assign(generatedFiles, healedFiles);

          // Re-evaluate quality scores
          if (env.TEN_LAYER_PIPELINE) {
            try {
              const entryFile = files.find(f => f.includes(".html")) || files[0];
              const checkRes = await env.TEN_LAYER_PIPELINE.fetch(new Request(env.TEN_LAYER_PIPELINE_URL || "https://ten-layer-pipeline.local/", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ files: generatedFiles, activeFile: entryFile })
              }));

              if (checkRes.ok) {
                const text = await checkRes.text();
                const lines = text.split("\n\n");
                for (const line of lines) {
                  if (line.startsWith("data: ")) {
                    const val = JSON.parse(line.slice(6));
                    if (val.done) {
                      overallScore = val.overallScore ?? val.overall_score;
                      checksData = val;
                    }
                  }
                }
              }
            } catch {}
          }
        }

        return new Response(JSON.stringify({ files: generatedFiles, overall_score: overallScore }), { status: 200, headers });
      }

      return new Response(JSON.stringify({ error: "Path not found", code: 404 }), { status: 404, headers });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers });
    }
  }
};

function parseJsonResult(text) {
  try {
    let clean = text.trim();
    if (clean.includes("```")) {
      const match = clean.match(/```(?:json)?([\s\S]*?)```/);
      if (match) clean = match[1].trim();
    }
    return JSON.parse(clean);
  } catch (e) {
    return {};
  }
}
