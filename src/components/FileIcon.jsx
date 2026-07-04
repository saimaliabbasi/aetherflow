import React from 'react';

export function FileIcon({ name }) {
  if (name.endsWith(".js") || name.endsWith(".jsx")) {
    return <span className="text-yellow-400">⚡</span>;
  }
  if (name.endsWith(".css")) {
    return <span className="text-blue-400">🎨</span>;
  }
  if (name.endsWith(".html")) {
    return <span className="text-orange-400">📄</span>;
  }
  if (name.endsWith(".json")) {
    return <span className="text-green-400">{"{}"}</span>;
  }
  if (name.endsWith(".md")) {
    return <span className="text-slate-400">📝</span>;
  }
  return <span className="text-slate-500">📁</span>;
}
