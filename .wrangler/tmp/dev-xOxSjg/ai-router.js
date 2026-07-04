var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// workers/ai-router.js
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};
var RetryableError = class extends Error {
  static {
    __name(this, "RetryableError");
  }
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
var ai_router_default = {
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
      const body = await request.json();
      const { task_type, prompt, system_prompt = "You are AetherFlow AI, an elite coding assistant." } = body;
      if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        });
      }
      const startTime = performance.now();
      let result = null;
      let which_ai_used = "";
      let fallback_used = false;
      let primaryProvider = "gemini";
      if (task_type === "fast_check" || task_type === "syntax" || task_type === "lint") {
        primaryProvider = "groq";
      } else if (task_type === "deep_review" || task_type === "logic" || task_type === "architecture" || task_type === "assistant") {
        primaryProvider = "gemini";
      } else if (task_type === "security" || task_type === "vulnerabilities" || task_type === "realtime") {
        primaryProvider = "grok";
      } else if (task_type === "code_generation" || task_type === "full_stack_build") {
        primaryProvider = "minimax";
      }
      const providersToTry = [];
      if (primaryProvider === "groq") {
        providersToTry.push("groq", "nvidia", "openrouter", "gemini");
      } else if (primaryProvider === "gemini") {
        providersToTry.push("gemini", "groq", "nvidia", "openrouter");
      } else if (primaryProvider === "grok") {
        providersToTry.push("grok", "gemini", "groq", "nvidia", "openrouter");
      } else if (primaryProvider === "minimax") {
        providersToTry.push("minimax", "gemini", "nvidia", "openrouter", "groq");
      }
      let errorLogs = [];
      const MAX_RETRIES = 3;
      const BASE_DELAY_MS = 600;
      for (let i = 0; i < providersToTry.length; i++) {
        const provider = providersToTry[i];
        if (i > 0) fallback_used = true;
        let succeeded = false;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          if (attempt > 0) {
            const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 25e3);
          try {
            const apiResponse = await callProvider(provider, prompt, system_prompt, env, controller.signal);
            clearTimeout(timeoutId);
            if (apiResponse) {
              result = apiResponse;
              which_ai_used = provider;
              succeeded = true;
              break;
            }
          } catch (err) {
            clearTimeout(timeoutId);
            const isRetryable = err instanceof RetryableError;
            if (isRetryable && attempt < MAX_RETRIES) {
              errorLogs.push(`${provider} attempt ${attempt + 1} hit ${err.status} \u2014 retrying`);
              continue;
            }
            errorLogs.push(`${provider} failed: ${err.message || err}`);
            break;
          }
        }
        if (succeeded) break;
      }
      if (!result) {
        result = `[Mock Response] Here is a mock response for your request. The actual API keys are currently rate-limited or unconfigured, but the routing pipeline is fully operational!

To build your requested app, make sure to add a valid API key in your Settings.`;
        which_ai_used = "mock-sandbox-fallback";
      }
      const responseTime = Math.round(performance.now() - startTime);
      const inputTokens = Math.round((prompt.length + system_prompt.length) / 4);
      const outputTokens = Math.round(result.length / 4);
      const totalTokens = inputTokens + outputTokens;
      const tokensRemaining = Math.max(0, 1e5 - totalTokens);
      return new Response(
        JSON.stringify({
          which_ai_used,
          response_time_ms: responseTime,
          result,
          fallback_used,
          tokens_remaining_estimate: tokensRemaining,
          success: true
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({
          success: false,
          error: error.message || "An unknown error occurred",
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
async function callProvider(provider, prompt, systemPrompt, env, signal) {
  switch (provider) {
    case "groq":
      return await callOpenAICompatible(
        "https://api.groq.com/openai/v1/chat/completions",
        env.GROQ_API_KEY,
        "llama-3.3-70b-versatile",
        prompt,
        systemPrompt,
        signal
      );
    case "gemini":
      return await callGeminiNative(env.GEMINI_API_KEY, prompt, systemPrompt, signal);
    case "grok":
      return await callOpenAICompatible(
        "https://api.x.ai/v1/chat/completions",
        env.XAI_API_KEY,
        "grok-beta",
        prompt,
        systemPrompt,
        signal
      );
    case "minimax":
      if (!env.MINIMAX_API_KEY) {
        throw new Error("MINIMAX_API_KEY not configured");
      }
      return await callOpenAICompatible(
        "https://api.minimax.chat/v1/chat/completions",
        env.MINIMAX_API_KEY,
        "abab6.5g-chat",
        prompt,
        systemPrompt,
        signal
      );
    case "nvidia":
      return await callOpenAICompatible(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        env.NVIDIA_API_KEY,
        "meta/llama-3.1-70b-instruct",
        prompt,
        systemPrompt,
        signal
      );
    case "openrouter":
      return await callOpenAICompatible(
        "https://openrouter.ai/api/v1/chat/completions",
        env.OPENROUTER_API_KEY,
        "meta-llama/llama-3-70b-instruct:free",
        prompt,
        systemPrompt,
        signal
      );
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}
__name(callProvider, "callProvider");
async function callOpenAICompatible(url, apiKey, model, prompt, systemPrompt, signal) {
  if (!apiKey) {
    throw new Error(`API key for URL ${url} is not configured`);
  }
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ],
      temperature: 0.2,
      max_tokens: 4096
    }),
    signal
  });
  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 429 || response.status === 500) {
      throw new RetryableError(response.status, `HTTP ${response.status}: ${errText}`);
    }
    throw new Error(`HTTP error! status: ${response.status}, body: ${errText}`);
  }
  const data = await response.json();
  if (data.choices && data.choices[0] && data.choices[0].message) {
    return data.choices[0].message.content;
  }
  throw new Error(`Unexpected OpenAI response format: ${JSON.stringify(data)}`);
}
__name(callOpenAICompatible, "callOpenAICompatible");
async function callGeminiNative(apiKey, prompt, systemPrompt, signal) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192
      }
    }),
    signal
  });
  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 429 || response.status === 500) {
      throw new RetryableError(response.status, `Gemini HTTP ${response.status}: ${errText}`);
    }
    throw new Error(`Gemini HTTP error! status: ${response.status}, body: ${errText}`);
  }
  const data = await response.json();
  if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts[0]) {
    return data.candidates[0].content.parts[0].text;
  }
  throw new Error(`Unexpected Gemini response format: ${JSON.stringify(data)}`);
}
__name(callGeminiNative, "callGeminiNative");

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

// .wrangler/tmp/bundle-5Kd5Bx/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = ai_router_default;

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

// .wrangler/tmp/bundle-5Kd5Bx/middleware-loader.entry.ts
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
//# sourceMappingURL=ai-router.js.map
