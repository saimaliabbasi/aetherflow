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

    const vercelToken = env.VERCEL_TOKEN;
    const githubToken = env.GITHUB_TOKEN;

    try {
      const url = new URL(request.url);

      if (url.pathname === "/deploy/vercel-direct") {
        if (!vercelToken) throw new Error("Vercel deployment token missing configuration settings");
        const { projectName, files } = await request.json();
        const cleanName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-");

        const vercelFiles = Object.entries(files).map(([p, c]) => ({
          file: p,
          data: btoa(unescape(encodeURIComponent(c))),
          encoding: 'base64',
        }));

        const deployRes = await fetch("https://api.vercel.com/v13/deployments", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${vercelToken}`
          },
          body: JSON.stringify({
            name: cleanName,
            files: vercelFiles,
            projectSettings: { framework: null }
          })
        });

        const d = await deployRes.json();
        if (!deployRes.ok) throw new Error(d.error?.message || "Vercel upload direct deploy rejected");

        // Setup streaming consumer pipe response
        const { readable, writable } = new TransformStream();
        const writer = writable.getWriter();
        const enc = new TextEncoder();

        ctx.waitUntil((async () => {
          try {
            let state = d.readyState || 'QUEUED';
            let deployId = d.id;
            let currentUrl = null;
            let checks = 0;

            while (state !== 'READY' && state !== 'ERROR' && checks < 20) {
              await new Promise(r => setTimeout(r, 3000));
              checks++;

              const statusRes = await fetch(`https://api.vercel.com/v13/deployments/${deployId}`, {
                headers: { "Authorization": `Bearer ${vercelToken}` }
              });

              if (statusRes.ok) {
                const checkData = await statusRes.json();
                state = checkData.readyState;
                currentUrl = checkData.url ? `https://${checkData.url}` : null;
                await writer.write(enc.encode(`data: ${JSON.stringify({ status: state, url: currentUrl })}\n\n`));
              }
            }

            await writer.write(enc.encode(`data: ${JSON.stringify({ done: true, status: state, url: currentUrl })}\n\n`));
          } catch (e) {
            await writer.write(enc.encode(`data: ${JSON.stringify({ error: e.message })}\n\n`));
          } finally {
            await writer.close();
          }
        })());

        return new Response(readable, {
          headers: {
            ...CORS_HEADERS(env),
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive"
          }
        });
      }

      if (url.pathname === "/deploy/vercel-git") {
        if (!githubToken || !vercelToken) throw new Error("Missing workspace credentials configurations setup");
        const { projectName, files } = await request.json();
        const cleanName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-");

        // 1. Create GitHub Repo
        const createRes = await fetch("https://api.github.com/user/repos", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `token ${githubToken}`,
            "User-Agent": "AetherFlow",
            "Accept": "application/vnd.github.v3+json"
          },
          body: JSON.stringify({ name: cleanName, auto_init: true })
        });

        const repo = await createRes.json();
        if (!createRes.ok) throw new Error(repo.message || "Failed to create GitHub repository link");

        const owner = repo.owner.login;
        const repoName = repo.name;

        // Push files in transaction loop logic
        for (const [path, content] of Object.entries(files)) {
          const base64 = btoa(unescape(encodeURIComponent(content)));
          await fetch(`https://api.github.com/repos/${owner}/${repoName}/contents/${path}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `token ${githubToken}`,
              "User-Agent": "AetherFlow"
            },
            body: JSON.stringify({ message: "Auto Sync commit from AetherFlow IDE", content: base64 })
          });
        }

        // Project Git Linkage configuration setup
        const linkRes = await fetch("https://api.vercel.com/v10/projects", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${vercelToken}`
          },
          body: JSON.stringify({
            name: cleanName,
            gitRepository: { type: "github", repo: `${owner}/${repoName}` }
          })
        });

        const project = await linkRes.json();
        
        // Trigger deployment build cycle
        const vRes = await fetch("https://api.vercel.com/v13/deployments", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${vercelToken}`
          },
          body: JSON.stringify({
            name: cleanName,
            gitSource: { type: "github", repoId: repo.id.toString(), ref: "main" }
          })
        });

        const d = await vRes.json();
        return new Response(JSON.stringify({ success: true, deploymentId: d.id, repoUrl: repo.html_url }), { status: 200, headers });
      }

      if (url.pathname === "/deploy/status") {
        const id = url.searchParams.get("deploymentId");
        if (!id) throw new Error("Missing deployment target ID");

        const res = await fetch(`https://api.vercel.com/v13/deployments/${id}`, {
          headers: { "Authorization": `Bearer ${vercelToken}` }
        });

        const d = await res.json();
        return new Response(JSON.stringify({ state: d.readyState, url: d.url ? `https://${d.url}` : null, errorMessage: d.error?.message || null }), { status: 200, headers });
      }

      return new Response(JSON.stringify({ error: "Endpoint path unknown", code: 404 }), { status: 404, headers });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers });
    }
  }
};
