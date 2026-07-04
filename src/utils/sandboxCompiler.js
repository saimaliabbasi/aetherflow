import { sanitizeGeneratedCode } from '../lib/sanitize.js';

export async function compileSandbox(files, entryFile = "index.html") {
  const content = sanitizeGeneratedCode(files[entryFile] ?? '');
  const isReact = containsJSX(content);
  
  if (isReact) {
    return compileReact(files, content);
  } else {
    return compileHTML(files);
  }
}

function containsJSX(content) {
  return /from ['"]react['"]/i.test(content)
    || /import React/i.test(content)
    || /<[A-Z][a-zA-Z]*[\s/>]/.test(content);
}

function compileReact(files, content) {
  // Extract CSS content to embed
  const cssContent = Object.entries(files)
    .filter(([name]) => name.endsWith('.css'))
    .map(([, c]) => c)
    .join('\n');

  // Collect other JS/JSX modules
  const otherModules = Object.entries(files)
    .filter(([name]) => (name.endsWith('.js') || name.endsWith('.jsx')) && containsJSX(files[name]))
    .map(([name, c]) => `  <!-- ${name} -->\n  <script type="text/babel" data-type="module">${sanitizeGeneratedCode(c)}</script>`)
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>${cssContent}</style>
  <script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
</head>
<body>
  <div id="root"></div>
  ${otherModules}
  <!-- Entry Point Code -->
  <script type="text/babel" data-type="module">${content}</script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  return URL.createObjectURL(blob);
}

function compileHTML(files) {
  let htmlContent = files["index.html"] || "<h1>No index.html file found</h1>";

  // Inject CSS Stylesheets inline
  Object.entries(files).forEach(([name, content]) => {
    if (name.endsWith(".css")) {
      const sanitized = sanitizeGeneratedCode(content);
      const regex = new RegExp(`<link[^>]*href=["']${name}["'][^>]*>`, "gi");
      if (htmlContent.match(regex)) {
        htmlContent = htmlContent.replace(regex, `<style>${sanitized}</style>`);
      } else {
        htmlContent = htmlContent.replace("</head>", `<style>${sanitized}</style></head>`);
      }
    }
  });

  // Inject JS scripts inline (non-primary ones first)
  Object.entries(files).forEach(([name, content]) => {
    if (name.endsWith(".js") && name !== "app.js") {
      const sanitized = sanitizeGeneratedCode(content);
      const regex = new RegExp(`<script[^>]*src=["']${name}["'][^>]*></script>`, "gi");
      if (htmlContent.match(regex)) {
        htmlContent = htmlContent.replace(regex, `<script>${sanitized}</script>`);
      }
    }
  });

  // Inject primary script (app.js) last
  if (files["app.js"]) {
    const sanitized = sanitizeGeneratedCode(files["app.js"]);
    const regex = /<script[^>]*src=["']app\.js["'][^>]*><\/script>/gi;
    if (htmlContent.match(regex)) {
      htmlContent = htmlContent.replace(regex, `<script>${sanitized}</script>`);
    } else {
      htmlContent = htmlContent.replace("</body>", `<script>${sanitized}</script></body>`);
    }
  }

  const blob = new Blob([htmlContent], { type: "text/html" });
  return URL.createObjectURL(blob);
}
