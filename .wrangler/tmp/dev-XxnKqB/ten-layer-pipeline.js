var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// workers/ten-layer-pipeline.js
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};
var ten_layer_pipeline_default = {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Only POST requests allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS }
      });
    }
    try {
      const { files, activeFile = "index.html", language = "javascript" } = await request.json();
      if (!files || typeof files !== "object" || Object.keys(files).length === 0) {
        return new Response(JSON.stringify({ error: "Files dictionary is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        });
      }
      const activeCode = files[activeFile] || "";
      const projectFileNames = Object.keys(files);
      const routerUrl = env.AI_ROUTER_URL;
      if (!routerUrl) {
        throw new Error("AI_ROUTER_URL environment variable is not configured");
      }
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();
      const sendEvent = /* @__PURE__ */ __name((eventName, payload) => {
        const data = JSON.stringify(payload);
        writer.write(encoder.encode(`event: ${eventName}
data: ${data}

`));
      }, "sendEvent");
      const localBracketCheck = /* @__PURE__ */ __name((code) => {
        const stack = [];
        const open = ["{", "[", "("];
        const close = ["}", "]", ")"];
        const lines = code.split("\n");
        const mismatches = [];
        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          for (let c = 0; c < line.length; c++) {
            const char = line[c];
            if (open.includes(char)) {
              stack.push({ char, line: l + 1, col: c + 1 });
            } else if (close.includes(char)) {
              const matchingOpen = open[close.indexOf(char)];
              if (stack.length === 0 || stack[stack.length - 1].char !== matchingOpen) {
                mismatches.push({ line: l + 1, char, expected: matchingOpen });
              } else {
                stack.pop();
              }
            }
          }
        }
        return mismatches;
      }, "localBracketCheck");
      const bracketMismatches = localBracketCheck(activeCode);
      const parseJsonFuzzy = /* @__PURE__ */ __name((rawText) => {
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
            explanation: explanationMatch ? explanationMatch[1] : "Fuzzy parser extracted response content.",
            error_details: "LLM output JSON format error, fuzzy parsing triggered",
            raw: rawText
          };
        }
      }, "parseJsonFuzzy");
      const runAuditLayer = /* @__PURE__ */ __name(async (taskType, layerName, prompt, systemPrompt) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15e3);
        try {
          const res = await fetch(routerUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ task_type: taskType, prompt, system_prompt: systemPrompt }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!data.success) throw new Error(data.error || "Unknown router error");
          return parseJsonFuzzy(data.result);
        } catch (err) {
          clearTimeout(timeoutId);
          return { error: err.name === "AbortError" ? "Timeout after 15s" : err.message || err, score: 0 };
        }
      }, "runAuditLayer");
      const codebaseContext = `
Project Structure Index:
${projectFileNames.map((f) => `- ${f}`).join("\n")}

Active File to Auditing: "${activeFile}"
Active File Content:
\`\`\`${language}
${activeCode}
\`\`\`
`;
      ctx.waitUntil((async () => {
        try {
          const layerDefs = [
            // Layer 1: Syntax Guardian (Includes local AST bracket check output)
            {
              key: "syntax",
              name: "Layer 1: Syntax Guardian",
              run: /* @__PURE__ */ __name(async () => {
                const prompt = `${codebaseContext}
Bracket Scan mismatch outputs: ${JSON.stringify(bracketMismatches)}
Verify and identify syntax errors, unclosed scopes, typos, or script faults in the active file.`;
                const system = 'You are the Syntax Guardian. Find all syntax issues. Return ONLY JSON format: { "score": 0-10, "errors": [{ "line": number, "error": "description", "fix": "remedy code" }] }.';
                const res = await runAuditLayer("syntax", "Layer 1", prompt, system);
                if (bracketMismatches.length > 0 && res.errors) {
                  bracketMismatches.forEach((m) => {
                    res.errors.push({ line: m.line, error: `AST mismatch: unclosed bracket '${m.char}'`, fix: `Close bracket properly` });
                  });
                  res.score = Math.max(0, res.score - bracketMismatches.length);
                }
                return res;
              }, "run")
            },
            // Layer 2: Security Fortress
            {
              key: "security",
              name: "Layer 2: Security Fortress",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "security",
                "Layer 2: Security Fortress",
                `${codebaseContext}
Scan for OWASP Top 10 vulnerabilities, leaked tokens/secrets, or unsafe API integrations.`,
                'You are the Security Fortress. Scan for security gaps. Return ONLY JSON format: { "score": 0-10, "vulnerabilities": [{ "severity": "critical"|"high"|"medium"|"low", "description": "details", "fix": "steps" }] }.'
              ), "run")
            },
            // Layer 3: Code Quality Inspector (Cross-File Analysis aware)
            {
              key: "quality",
              name: "Layer 3: Code Quality",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "fast_check",
                "Layer 3: Code Quality",
                `${codebaseContext}
Check for naming consistency across the files list, dead logic blocks, complexity levels, or circular dependencies.`,
                'You are the Code Quality Inspector. Return ONLY JSON format: { "score": 0-10, "issues": [{ "line": number, "issue": "description", "suggestion": "refactoring steps" }] }.'
              ), "run")
            },
            // Layer 4: Logic Analyzer (Cross-File connections verification)
            {
              key: "logic",
              name: "Layer 4: Logic Analyzer",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "logic",
                "Layer 4: Logic Analyzer",
                `${codebaseContext}
Check if logic achieves goals. Validate that cross-file calls, imports, and variables are consistent.`,
                'You are the Logic Analyzer. Return ONLY JSON format: { "score": 0-10, "explanation": "logic analysis report", "corrected_pseudocode": "pseudocode" }.'
              ), "run")
            },
            // Layer 5: Performance Optimizer
            {
              key: "performance",
              name: "Layer 5: Performance",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "fast_check",
                "Layer 5: Performance",
                `${codebaseContext}
Scan for heavy loops, non-cached rendering dependencies, slow DOM operations, or memory bloat.`,
                'You are the Performance Optimizer. Return ONLY JSON format: { "score": 0-10, "impact_rating": "high"|"medium"|"low", "suggestions": ["tip 1", "tip 2"] }.'
              ), "run")
            },
            // Layer 6: Best Practices Guardian
            {
              key: "best_practices",
              name: "Layer 6: Best Practices Guardian",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "logic",
                "Layer 6: Best Practices Guardian",
                `${codebaseContext}
Check against coding standards, unhandled promise rejections, input validation gaps, or file structures.`,
                'You are the Best Practices Guardian. Return ONLY JSON format: { "score": 0-10, "violations": [{ "violation": "rule text", "corrected_snippet": "remediation" }] }.'
              ), "run")
            },
            // Layer 7: Project-Wide Dependency Harvester (package.json parsing + OSV.dev checks)
            {
              key: "dependencies",
              name: "Layer 7: Dependencies",
              run: /* @__PURE__ */ __name(async () => {
                let packages = [];
                if (files["package.json"]) {
                  try {
                    const pkgJson = JSON.parse(files["package.json"]);
                    const deps = { ...pkgJson.dependencies || {}, ...pkgJson.devDependencies || {} };
                    Object.entries(deps).forEach(([name, ver]) => {
                      packages.push({
                        name,
                        version: ver.replace(/[^0-9.]/g, ""),
                        // clean ^ or ~ prefixes
                        ecosystem: "npm"
                      });
                    });
                  } catch (e) {
                  }
                }
                if (files["requirements.txt"]) {
                  const lines = files["requirements.txt"].split("\n");
                  lines.forEach((line) => {
                    const match = line.trim().match(/^([a-zA-Z0-9-_]+)(?:[><~!=]+([0-9a-zA-Z-_.]+))?/);
                    if (match) {
                      packages.push({
                        name: match[1],
                        version: match[2] || "0.0.0",
                        ecosystem: "PyPI"
                      });
                    }
                  });
                }
                if (packages.length === 0) {
                  const importRegex = /(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+.*\s+from\s+['"]([^'"]+)['"]/g;
                  let match;
                  while ((match = importRegex.exec(activeCode)) !== null) {
                    const pkgName = match[1] || match[2];
                    if (pkgName && !pkgName.startsWith(".") && !pkgName.includes("/")) {
                      packages.push({ name: pkgName, version: "0.0.0", ecosystem: "npm" });
                    }
                  }
                }
                if (packages.length === 0) {
                  return { score: 10, packages: [], message: "No external dependencies harvested." };
                }
                const osvPromises = packages.slice(0, 25).map(async (pkg) => {
                  try {
                    const osvRes = await fetch("https://api.osv.dev/v1/query", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        version: pkg.version || "0.0.0",
                        package: { name: pkg.name, ecosystem: pkg.ecosystem }
                      })
                    });
                    if (osvRes.ok) {
                      const osvData = await osvRes.json();
                      const vulnsCount = osvData.vulns ? osvData.vulns.length : 0;
                      return {
                        name: pkg.name,
                        version: pkg.version,
                        vulns_count: vulnsCount,
                        severity: vulnsCount > 0 ? "High" : "None",
                        fix: vulnsCount > 0 ? `Upgrade ${pkg.name} to latest safe release.` : "None"
                      };
                    }
                  } catch (e) {
                  }
                  return { name: pkg.name, version: pkg.version, vulns_count: 0, severity: "None", fix: "None" };
                });
                const osvResults = await Promise.all(osvPromises);
                const totalVulns = osvResults.reduce((acc, curr) => acc + curr.vulns_count, 0);
                const score = Math.max(0, 10 - totalVulns);
                return { score, packages: osvResults };
              }, "run")
            },
            // Layer 8: Readability Scorer (Normalized to 0-10 range)
            {
              key: "readability",
              name: "Layer 8: Readability",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "code_generation",
                "Layer 8: Readability",
                `${codebaseContext}
Evaluate comment density, module split structures, and layout consistency.`,
                'You are the Readability Scorer. Return ONLY JSON format: { "score": 0-10, "improvements": ["improvement 1", "improvement 2", "improvement 3"] }.'
              ), "run")
            },
            // Layer 9: Test Coverage Suggester
            {
              key: "test_coverage",
              name: "Layer 9: Test Coverage",
              run: /* @__PURE__ */ __name(() => runAuditLayer(
                "logic",
                "Layer 9: Test Coverage",
                `${codebaseContext}
Write 5 unit test functions in the matching language for the active file.`,
                'You are the Test Coverage Suggester. Write 5 unit tests. Return ONLY JSON format: { "score": 0-10, "tests": ["test 1", "test 2"] }.'
              ), "run")
            }
          ];
          const layerResults = {};
          const layerPromises = layerDefs.map(async (def, index) => {
            try {
              const result = await def.run();
              layerResults[def.key] = result;
              sendEvent("layer", { index: index + 1, key: def.key, name: def.name, result });
            } catch (err) {
              const errorPayload = { score: 0, error: err.message || String(err) };
              layerResults[def.key] = errorPayload;
              sendEvent("layer_error", { index: index + 1, key: def.key, name: def.name, error: errorPayload });
            }
          });
          await Promise.allSettled(layerPromises);
          const layersDataPayload = JSON.stringify(layerResults);
          let masterReport;
          try {
            masterReport = await runAuditLayer(
              "logic",
              "Layer 10: Master Synthesis",
              `Read and compile the results of the 9 auditing layers for the active codebase files:

${layersDataPayload}`,
              `You are the Master Synthesis AI. Output a final report. Return ONLY JSON:
{
  "overall_score": 0-100,
  "ship_it": "YES" | "NOT YET" | "NEEDS WORK",
  "top_fixes": ["critical fix 1", "critical fix 2", "critical fix 3"],
  "top_wins": ["win 1", "win 2", "win 3"],
  "estimated_fix_time": "X minutes",
  "plain_english_summary": "One-paragraph summary explaining details and codebase relationships."
}`
            );
          } catch (err) {
            masterReport = { overall_score: 0, ship_it: "NOT YET", error: err.message || String(err) };
          }
          const pipelineOutput = {
            overall_score: masterReport.overall_score || 0,
            ship_it: masterReport.ship_it || "NOT YET",
            layers: layerResults,
            top_fixes: masterReport.top_fixes || [],
            top_wins: masterReport.top_wins || [],
            estimated_fix_time: masterReport.estimated_fix_time || "Unknown",
            plain_english_summary: masterReport.plain_english_summary || "Synthesis failed."
          };
          sendEvent("synthesis", pipelineOutput);
          sendEvent("done", { status: "complete" });
        } catch (streamErr) {
          sendEvent("pipeline_error", { error: streamErr.message || String(streamErr) });
        } finally {
          writer.close();
        }
      })());
      return new Response(readable, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          ...CORS_HEADERS
        }
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error.message || "An error occurred during pipeline execution",
          details: error.stack
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        }
      );
    }
  }
};

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-tFl9iY/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = ten_layer_pipeline_default;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-tFl9iY/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=ten-layer-pipeline.js.map
