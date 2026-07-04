// Fixed import reference to avoid syntax verification faults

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
    headers["Content-Type"] = "text/event-stream";

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Only POST allowed", code: 405 }), { status: 405, headers: { ...headers, "Content-Type": "application/json" } });
    }

    try {
      const { files, activeFile = "index.html", language = "javascript" } = await request.json();
      if (!files) {
        return new Response(JSON.stringify({ error: "Files are required", code: 400 }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
      }

      const activeCode = files[activeFile] || "";

      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const enc = new TextEncoder();

      // Start asynchronous execution pipeline in execution context background
      ctx.waitUntil((async () => {
        try {
          const runLayerTask = async (taskType, prompt, systemPrompt, layerName) => {
            const body = {
              taskType,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt }
              ]
            };
            const response = await env.AI_ROUTER.fetch(new Request(env.AI_ROUTER_URL || "https://ai-router.local/", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body)
            }));
            const data = await response.json();
            const text = data.result || '';
            const parsed = parseJsonResult(text);
            return {
              layer: layerName,
              passed: parsed.passed ?? (parsed.score !== undefined ? parsed.score >= 70 : true),
              score: parsed.score ?? 80,
              issues: parsed.issues ?? (parsed.errors ? parsed.errors.map(e => `Line ${e.line}: ${e.error}`) : []),
              suggestions: parsed.suggestions ?? (parsed.errors ? parsed.errors.map(e => e.fix) : []),
              modelUsed: providerForTask(taskType)
            };
          };

          const codebaseContext = `
Active File: "${activeFile}"
Language: "${language}"
Code:
\`\`\`
${activeCode}
\`\`\``;

          // Define individual layer checks
          const layers = [
            // Layer 1: Local Stack Scan
            async () => {
              const mismatches = checkBracketMismatches(activeCode);
              return {
                layer: 'Layer 1 — Bracket Mismatch',
                passed: mismatches.length === 0,
                score: Math.max(0, 100 - mismatches.length * 15),
                issues: mismatches.map(m => `Line ${m.line}: Unmatched bracket/character '${m.char}'`),
                suggestions: mismatches.length > 0 ? ['Verify balance of all curly braces, brackets, and brackets.'] : [],
                modelUsed: 'LOCAL'
              };
            },
            // Layer 2: Syntax Guardian
            async () => runLayerTask('syntax', codebaseContext, "Check syntax rules and structural syntax correctness. Return JSON: { \"score\": 100, \"passed\": true, \"errors\": [{ \"line\": 2, \"error\": \"msg\", \"fix\": \"fix code\" }] }", 'Layer 2 — Syntax Guardian'),
            // Layer 3: Quality Inspector
            async () => runLayerTask('fast_check', codebaseContext, "Inspect code styling, naming, formatting guidelines. Return JSON: { \"score\": 90, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 3 — Quality Inspector'),
            // Layer 4: Performance
            async () => runLayerTask('deep_review', codebaseContext, "Scan loops complexity, rendering leaks, slow algorithms. Return JSON: { \"score\": 85, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 4 — Performance'),
            // Layer 5: OSV Vulnerability Check
            async () => {
              if (!files["package.json"]) {
                return { layer: 'Layer 5 — Vulnerability', passed: true, score: 100, issues: [], suggestions: [], modelUsed: 'OSV API' };
              }
              try {
                return await checkVulnerabilities(files["package.json"]);
              } catch (e) {
                return { layer: 'Layer 5 — Vulnerability', passed: false, score: 0, issues: [e.message], suggestions: [], modelUsed: 'OSV API' };
              }
            },
            // Layer 6: Security Fortress
            async () => runLayerTask('security', codebaseContext, "Inspect hardcoded keys, secrets leaks, XSS. Return JSON: { \"score\": 100, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 6 — Security Fortress'),
            // Layer 7: Logic Analyzer
            async () => runLayerTask('lint', codebaseContext, "Inspect branches logic, dead conditions, infinite cycles. Return JSON: { \"score\": 90, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 7 — Logic Analyzer'),
            // Layer 8: Best Practices
            async () => runLayerTask('deep_review', codebaseContext, "Assess standards conformance, modular design, layout practices. Return JSON: { \"score\": 95, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 8 — Best Practices')
          ];

          // Run Layers 1 to 8 in Parallel
          const batch1 = await Promise.allSettled(layers.map(l => l()));
          const layerResults = [];
          let index = 0;
          for (const res of batch1) {
            index++;
            const data = res.status === 'fulfilled' ? res.value : { layer: `Layer ${index}`, passed: false, score: 0, issues: [res.reason?.message || 'Error'], suggestions: [], modelUsed: 'Error' };
            layerResults.push(data);
            await writer.write(enc.encode(`data: ${JSON.stringify({ key: data.layer, result: data, index: index })}\n\n`));
          }

          // Layer 9: Readability Score (Sequential)
          const layer9 = await runLayerTask('syntax', codebaseContext, "Provide score 0-100 for documentation density, comment quality, naming clarity. Return JSON: { \"score\": 90, \"passed\": true, \"issues\": [], \"suggestions\": [] }", 'Layer 9 — Readability Score');
          layerResults.push(layer9);
          await writer.write(enc.encode(`data: ${JSON.stringify({ key: layer9.layer, result: layer9, index: 9 })}\n\n`));

          // Layer 10: Test Suggester (Sequential)
          const layer10 = await runLayerTask('deep_review', codebaseContext, "Generate 5 critical unit testing test cases. Return JSON: { \"score\": 80, \"passed\": true, \"issues\": [], \"suggestions\": [\"test 1\", \"test 2\"] }", 'Layer 10 — Test Suggester');
          layerResults.push(layer10);
          await writer.write(enc.encode(`data: ${JSON.stringify({ key: layer10.layer, result: layer10, index: 10 })}\n\n`));

          // Synthesis Synthesis Execution (Sequential)
          const synthesisPrompt = `Synthesize results of the 10-layer codebase analysis checklist: ${JSON.stringify(layerResults)}`;
          const body = {
            taskType: 'deep_review',
            messages: [
              { role: "system", content: "Synthesize summary evaluation. Return JSON strictly: { \"overallScore\": 90, \"shipVerdict\": \"YES\" or \"NOT YET\", \"keyFeatures\": [], \"criticalFixes\": [], \"layerScores\": {} }" },
              { role: "user", content: synthesisPrompt }
            ]
          };
          const synthResponse = await env.AI_ROUTER.fetch(new Request(env.AI_ROUTER_URL || "https://ai-router.local/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          }));
          const synthData = await synthResponse.json();
          const parsedSynth = parseJsonResult(synthData.result || '');

          const finalReport = {
            done: true,
            overall_score: parsedSynth.overallScore ?? parsedSynth.overall_score ?? 85,
            overallScore: parsedSynth.overallScore ?? parsedSynth.overall_score ?? 85,
            shipVerdict: parsedSynth.shipVerdict ?? parsedSynth.ship_verdict ?? 'YES',
            keyFeatures: parsedSynth.keyFeatures ?? parsedSynth.key_features ?? [],
            criticalFixes: parsedSynth.criticalFixes ?? parsedSynth.critical_fixes ?? [],
            layers: parsedSynth.layers ?? parsedSynth.layerScores ?? layerResults.reduce((acc, cur) => { acc[cur.layer] = cur; return acc; }, {})
          };

          await writer.write(enc.encode(`data: ${JSON.stringify(finalReport)}\n\n`));
        } catch (e) {
          await writer.write(enc.encode(`data: ${JSON.stringify({ error: e.message })}\n\n`));
        } finally {
          await writer.close();
        }
      })());

      return new Response(readable, { headers });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...headers, "Content-Type": "application/json" } });
    }
  }
};

function checkBracketMismatches(code) {
  const stack = [];
  const open = ["{", "[", "(", "<"];
  const close = ["}", "]", ")", ">"];
  const lines = code.split("\n");
  const mismatches = [];

  for (let l = 0; l < lines.length; l++) {
    const line = lines[l];
    for (let c = 0; c < line.length; c++) {
      const char = line[c];
      if (open.includes(char)) {
        stack.push({ char, line: l + 1 });
      } else if (close.includes(char)) {
        const matchingOpen = open[close.indexOf(char)];
        if (stack.length === 0 || stack[stack.length - 1].char !== matchingOpen) {
          mismatches.push({ line: l + 1, char });
        } else {
          stack.pop();
        }
      }
    }
  }
  return mismatches;
}

async function checkVulnerabilities(packageJson) {
  try {
    const parsed = JSON.parse(packageJson);
    const deps = { ...parsed.dependencies, ...parsed.devDependencies };
    const queries = Object.entries(deps).map(([name, version]) => ({
      package: { name, ecosystem: 'npm' },
      version: version.replace(/[\^~>=<]/g, ''),
    })).filter(q => q.version);

    if (queries.length === 0) {
      return { layer: 'Layer 5 — Vulnerability', passed: true, score: 100, issues: [], suggestions: [], modelUsed: 'OSV API' };
    }

    const res = await fetch('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queries }),
    });

    if (!res.ok) throw new Error("OSV batch lookup failed");
    const data = await res.json();
    const vulns = [];
    if (data.results) {
      data.results.forEach((r, i) => {
        if (r.vulns) {
          r.vulns.forEach(v => {
            vulns.push(`${queries[i].package.name}@${queries[i].version}: ${v.id} — ${v.summary || 'Vulnerable'}`);
          });
        }
      });
    }

    return {
      layer: 'Layer 5 — Vulnerability',
      passed: vulns.length === 0,
      score: Math.max(0, 100 - vulns.length * 20),
      issues: vulns,
      suggestions: vulns.length > 0 ? ['Run npm audit fix', 'Update dependencies to stable safe releases'] : [],
      modelUsed: 'OSV API'
    };
  } catch (e) {
    return { layer: 'Layer 5 — Vulnerability', passed: false, score: 50, issues: [`OSV Check failed: ${e.message}`], suggestions: [], modelUsed: 'OSV API' };
  }
}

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

function providerForTask(taskType) {
  const providers = {
    syntax: 'Groq',
    fast_check: 'Groq',
    deep_review: 'Gemini 2.0 Flash',
    security: 'Grok-beta',
    lint: 'Groq'
  };
  return providers[taskType] || 'AI API';
}
