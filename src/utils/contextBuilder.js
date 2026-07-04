// Complete implementation of Smart Context Builder

const recentFilesQueue = [];

export function trackFileAccess(filename) {
  if (!filename) return;
  const index = recentFilesQueue.indexOf(filename);
  if (index !== -1) {
    recentFilesQueue.splice(index, 1);
  }
  recentFilesQueue.unshift(filename);
  if (recentFilesQueue.length > 10) {
    recentFilesQueue.pop();
  }
}

export function buildSmartContext(files, activeFile, activeContent, recentFiles = recentFilesQueue) {
  const included = new Set();
  const parts = [];

  // 1. Always include active file in full
  if (activeFile && activeContent !== undefined) {
    parts.push(`[ACTIVE FILE: "${activeFile}"]\n\`\`\`\n${activeContent}\n\`\`\``);
    included.add(activeFile);
  }

  // 2. Parse import statements and pull in imported files from workspace
  if (activeContent) {
    const imports = parseImports(activeContent);
    for (const imp of imports) {
      const resolved = resolveImport(imp, files);
      if (resolved && !included.has(resolved)) {
        parts.push(`[IMPORTED FILE: "${resolved}"]\n\`\`\`\n${files[resolved]}\n\`\`\``);
        included.add(resolved);
      }
    }
  }

  // 3. Include last 3 recently accessed files in full (excluding active file)
  const recent = recentFiles.filter(f => f !== activeFile && files[f]);
  for (const rf of recent.slice(0, 3)) {
    if (!included.has(rf)) {
      parts.push(`[RECENT FILE: "${rf}"]\n\`\`\`\n${files[rf]}\n\`\`\``);
      included.add(rf);
    }
  }

  // 4. All other files: names only (no content) to save tokens
  const remaining = Object.keys(files).filter(f => !included.has(f));
  if (remaining.length > 0) {
    parts.push(`[OTHER FILES IN WORKSPACE (not included for brevity)]: ${remaining.join(', ')}`);
  }

  return parts.join('\n\n');
}

function parseImports(content) {
  const patterns = [
    /import\s+.*?\s+from\s+['"](.+?)['"]/g,
    /require\s*\(\s*['"](.+?)['"]\s*\)/g,
  ];
  const imports = [];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      imports.push(match[1]);
    }
  }
  return imports;
}

function resolveImport(imp, files) {
  const clean = imp.replace(/^\.\//, '').replace(/^\.\.\//, '');
  const candidates = [
    imp,
    `${imp}.js`,
    `${imp}.jsx`,
    `${imp}.ts`,
    `${imp}.tsx`,
    clean,
    `${clean}.js`,
    `${clean}.jsx`,
    `${clean}.ts`,
    `${clean}.tsx`,
    `${imp}/index.js`,
    `${imp}/index.jsx`,
    `${clean}/index.js`,
    `${clean}/index.jsx`,
  ];
  return candidates.find(c => files[c]) ?? null;
}
