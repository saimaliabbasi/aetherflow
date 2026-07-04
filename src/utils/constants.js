// Config key mappings for localStorage
export const KEY_MAP = {
  supabaseUrl: "AF_SUPABASE_URL",
  supabaseAnonKey: "AF_SUPABASE_ANON_KEY",
  routerUrl: "AF_ROUTER_URL",
  pipelineUrl: "AF_PIPELINE_URL",
  generatorUrl: "AF_GENERATOR_URL",
  deployUrl: "AF_DEPLOY_URL",
  vercelToken: "AF_VERCEL_TOKEN",
  githubToken: "AF_GITHUB_TOKEN",
};

// Default files for new sandboxes
export const DEFAULT_FILES = {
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
  "style.css": `body {
  background: #0f172a;
  color: #f8fafc;
  font-family: sans-serif;
  transition: all 0.3s ease;
}`,
  "app.js": `// Interactive script for sandbox preview
document.getElementById('alert-btn').addEventListener('click', () => {
  const title = document.getElementById('main-title');
  title.innerText = "Interactivity Active! 🚀";
  title.classList.add('text-indigo-400');
  console.log("Interactive button clicked in sandbox");
});`
};
