const CORS_HEADERS = (env) => ({
  "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Vercel-Token, X-Github-Token",
  "Access-Control-Max-Age": "86400",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co https://*.workers.dev https://api.groq.com https://generativelanguage.googleapis.com https://api.x.ai",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
});

const ENDPOINTS = {
  groq:       'https://api.groq.com/openai/v1/chat/completions',
  gemini:     'https://generativelanguage.googleapis.com/v1beta/models',
  grok:       'https://api.x.ai/v1/chat/completions',
  minimax:    'https://api.minimax.chat/v1/text/chatcompletion_pro',
  nvidia:     'https://integrate.api.nvidia.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};

const MODELS = {
  groq:       ['llama-3.3-70b-versatile', 'llama-3.1-70b-versatile'],
  gemini:     ['gemini-2.0-flash-exp', 'gemini-1.5-pro-latest', 'gemini-1.5-flash-latest'],
  grok:       ['grok-beta'],
  minimax:    ['abab6.5g-chat', 'abab5.5-chat'],
  nvidia:     ['meta/llama-3.1-70b-instruct'],
  openrouter: ['meta-llama/llama-3.3-70b-instruct:free', 'mistralai/mistral-7b-instruct:free'],
};

const ROUTING_TABLE = {
  syntax:          { primary: 'groq',       fallback: ['nvidia', 'openrouter', 'gemini'] },
  lint:            { primary: 'groq',       fallback: ['nvidia', 'openrouter', 'gemini'] },
  fast_check:      { primary: 'groq',       fallback: ['nvidia', 'openrouter', 'gemini'] },
  deep_review:     { primary: 'gemini',     fallback: ['groq', 'nvidia', 'openrouter'] },
  assistant:       { primary: 'gemini',     fallback: ['groq', 'nvidia', 'openrouter'] },
  security:        { primary: 'grok',       fallback: ['gemini', 'groq', 'nvidia'] },
  realtime:        { primary: 'grok',       fallback: ['gemini', 'groq', 'nvidia'] },
  code_generation: { primary: 'minimax',    fallback: ['gemini', 'nvidia', 'openrouter'] },
  autocomplete:    { primary: 'groq',       fallback: ['gemini', 'openrouter'] },
  pipeline:        { primary: 'gemini',     fallback: ['groq', 'openrouter'] },
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS(env) });
    }

    const headers = CORS_HEADERS(env);
    headers["Content-Type"] = "application/json";

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Only POST requests allowed", code: 405 }), { status: 405, headers });
    }

    try {
      const body = await request.json();
      const { messages, taskType, stream = false } = body;

      if (!messages || !Array.isArray(messages) || !taskType) {
        return new Response(JSON.stringify({ error: "Missing messages array or taskType string", code: 400 }), { status: 400, headers });
      }

      const routingRule = ROUTING_TABLE[taskType];
      if (!routingRule) {
        return new Response(JSON.stringify({ error: `Unsupported taskType: ${taskType}`, code: 400 }), { status: 400, headers });
      }

      const providers = [routingRule.primary, ...routingRule.fallback];
      let response = null;
      let lastError = null;

      let whichProviderUsed = null;
      for (const provider of providers) {
        try {
          response = await resilientFetch(provider, messages, stream, env);
          if (response) {
            whichProviderUsed = provider;
            break;
          }
        } catch (e) {
          lastError = e;
          console.error(`[ai-router] Provider ${provider} failed: ${e.message}`);
        }
      }

      if (!response) {
        return new Response(JSON.stringify({ error: `All providers failed. Last error: ${lastError?.message || lastError}`, code: 500 }), { status: 500, headers });
      }

      return response;
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message || "Internal server error", code: 500 }), { status: 500, headers });
    }
  }
};

// Setup resilient fetch directly inside the lifecycle/helper structure
async function callProviderAPI(provider, model, messages, stream, env) {
  const apiKey = env[`${provider.toUpperCase()}_API_KEY` || `${provider.toUpperCase()}_TOKEN`] || env.SUPABASE_SERVICE_KEY;
  const endpoint = ENDPOINTS[provider];

  if (!apiKey && provider !== 'openrouter') {
    throw new Error(`Missing API Key for ${provider}`);
  }

  if (provider === 'gemini') {
    const geminiUrl = `${endpoint}/${model}:${stream ? 'streamGenerateContent' : 'generateContent'}?key=${apiKey}`;
    const geminiMessages = normalizeToGemini(messages);
    const body = JSON.stringify({
      contents: geminiMessages,
      generationConfig: { temperature: 0.2 }
    });

    const res = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });

    if (!res.ok) throw new Error(`Gemini returned status ${res.status}`);
    if (stream) {
      return handleGeminiStream(res, env, provider, model);
    } else {
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return new Response(JSON.stringify({ result: text, usage: estimateUsage(messages, text), which_ai_used: `${provider}:${model}` }), { headers: CORS_HEADERS(env) });
    }
  }

  // OpenAI compatible providers
  const payload = {
    model,
    messages: normalizeToOpenAI(messages),
    temperature: 0.2,
    stream
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) throw new Error(`${provider} returned status ${res.status}`);
  if (stream) {
    return handleOpenAIStream(res, env, provider, model);
  } else {
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';
    return new Response(JSON.stringify({ result: text, usage: estimateUsage(messages, text), which_ai_used: `${provider}:${model}` }), { headers: CORS_HEADERS(env) });
  }
}

// Timeout helper wrapped in retry structure
// Export/import helper replacement
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout after 25s')), ms));

async function resilientFetch(provider, messages, stream, env) {
  const models = MODELS[provider] || [];
  let lastError = null;

  for (const model of models) {
    let attempt = 0;
    const maxAttempts = 3;
    let delay = 600;

    while (attempt < maxAttempts) {
      try {
        const fetchPromise = callProviderAPI(provider, model, messages, stream, env);
        const res = await Promise.race([fetchPromise, timeout(25000)]);
        return res;
      } catch (e) {
        lastError = e;
        attempt++;
        if (attempt < maxAttempts) {
          await new Promise(r => setTimeout(r, delay));
          delay *= 2;
        }
      }
    }
  }
  throw lastError || new Error(`All models failed for provider ${provider}`);
}

// Bind resilient helper on fetch context
export const resilientFetchWithTimeout = resilientFetch;

// Message schema normalizers
function normalizeToOpenAI(messages) {
  return messages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content
  }));
}

function normalizeToGemini(messages) {
  return messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
}

function estimateUsage(messages, outputText) {
  const inputChars = messages.reduce((acc, cur) => acc + (cur.content || '').length, 0);
  const outputChars = (outputText || '').length;
  return {
    promptTokens: Math.round(inputChars / 4),
    completionTokens: Math.round(outputChars / 4),
    totalTokens: Math.round((inputChars + outputChars) / 4)
  };
}

// Streams parsers
function handleOpenAIStream(res, env, provider, model) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  (async () => {
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        const cleanLine = line.trim();
        if (cleanLine.startsWith('data: ')) {
          const content = cleanLine.slice(6);
          if (content === '[DONE]') {
            await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
          } else {
            try {
              const json = JSON.parse(content);
              const token = json.choices?.[0]?.delta?.content || '';
              if (token) {
                await writer.write(encoder.encode(`data: ${JSON.stringify({ token })}\n\n`));
              }
            } catch {}
          }
        }
      }
    }
    await writer.close();
  })();

  return new Response(readable, {
    headers: {
      ...CORS_HEADERS(env),
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Provider-Used": `${provider}:${model}`
    }
  });
}

function handleGeminiStream(res, env, provider, model) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  (async () => {
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // Gemini stream is usually a single JSON array with stream chunks, but SSE format in workers can pipe text
      try {
        const json = JSON.parse(buffer);
        const token = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (token) {
          await writer.write(encoder.encode(`data: ${JSON.stringify({ token })}\n\n`));
        }
        buffer = '';
      } catch {
        // Continue accumulating
      }
    }
    await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
    await writer.close();
  })();

  return new Response(readable, {
    headers: {
      ...CORS_HEADERS(env),
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Provider-Used": `${provider}:${model}`
    }
  });
}
