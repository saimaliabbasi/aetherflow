import React, { useState } from 'react';
import { sanitizeHtml } from '../utils/sanitize';

// Simple copy button for code blocks
function CopyButton({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={copy}
      className="text-[10px] px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white transition"
    >
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

// Apply-to-file button — calls onApply(code) so parent can diff/write the file
function ApplyButton({ code, onApply }) {
  const [applied, setApplied] = useState(false);
  const handleApply = () => {
    onApply(code);
    setApplied(true);
    setTimeout(() => setApplied(false), 2500);
  };
  return (
    <button
      onClick={handleApply}
      className="text-[10px] px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600 text-indigo-200 hover:text-white transition"
    >
      {applied ? '✓ Applied' : '⚡ Apply'}
    </button>
  );
}

/**
 * MarkdownRenderer – safe markdown-to-JSX renderer.
 * XSS FIXED: All HTML is sanitized with DOMPurify before rendering.
 */
export function MarkdownRenderer({ content, isStreaming = false, onApply }) {
  if (!content) return null;

  // Split by code blocks first
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-3 ${isStreaming ? 'streaming-cursor' : ''}`}>
      {parts.map((part, i) => {
        if (part.startsWith('```')) {
          const lines = part.split('\n');
          const lang = lines[0].replace('```', '').trim();
          const code = lines.slice(1, -1).join('\n');
        return (
            <div key={i} className="code-block">
              <div className="code-block-header">
                <span>{lang || 'code'}</span>
                <div className="flex gap-1.5">
                  {onApply && <ApplyButton code={code} onApply={onApply} />}
                  <CopyButton code={code} />
                </div>
              </div>
              <pre className="p-4 overflow-x-auto text-sm text-slate-300 font-mono leading-relaxed custom-scrollbar">
                {code}
              </pre>
            </div>
          );
        }

        // Parse inline markdown safely
        const paragraphs = part.split('\n\n').filter(p => p.trim());
        return paragraphs.map((p, j) => {
          // Detect headings
          if (p.startsWith('### ')) return <h3 key={`${i}-${j}`} className="text-base font-bold text-slate-100 mt-2">{p.slice(4)}</h3>;
          if (p.startsWith('## '))  return <h2 key={`${i}-${j}`} className="text-lg font-bold text-slate-100 mt-3">{p.slice(3)}</h2>;
          if (p.startsWith('# '))   return <h1 key={`${i}-${j}`} className="text-xl font-bold text-white mt-3">{p.slice(2)}</h1>;

          // Detect bullet lists
          if (p.trim().match(/^[-*]\s/m)) {
            const items = p.split('\n').filter(l => l.trim());
            return (
              <ul key={`${i}-${j}`} className="space-y-1 pl-1">
                {items.map((item, k) => (
                  <li key={k} className="flex items-start gap-2 text-slate-300 text-sm">
                    <span className="text-indigo-400 mt-0.5 shrink-0">›</span>
                    <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(inlineFormat(item.replace(/^[-*]\s/, ''))) }} />
                  </li>
                ))}
              </ul>
            );
          }

          // Regular paragraph
          const html = sanitizeHtml(inlineFormat(p));
          return (
            <p
              key={`${i}-${j}`}
              className="text-slate-300 text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        });
      })}
    </div>
  );
}

function inlineFormat(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-slate-100 font-semibold">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em class="text-slate-200">$1</em>')
    .replace(/`([^`]+)`/g, '<code class="bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>')
    .replace(/\n/g, '<br/>');
}
