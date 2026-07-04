import React, { useEffect, useRef, useState } from 'react';

/**
 * ConsolePan – captures console output from the preview iframe via postMessage.
 * The sandbox iframe must inject a script that forwards console calls:
 *   window.parent.postMessage({ type: 'console', level: 'log'|'error'|'warn', args }, '*');
 */
export function ConsolePan({ isActive }) {
  const [logs, setLogs] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    const handler = (event) => {
      if (event.data?.type === 'console') {
        const { level, args } = event.data;
        setLogs(prev => [...prev, {
          level,
          text: (args || []).map(a => {
            try { return typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a); } catch { return String(a); }
          }).join(' '),
          time: new Date().toLocaleTimeString(),
        }]);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  useEffect(() => {
    if (bottomRef.current) bottomRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const levelStyle = {
    log:   'text-slate-300',
    warn:  'text-amber-400',
    error: 'text-red-400',
    info:  'text-indigo-300',
  };

  const levelIcon = { log: '›', warn: '⚠', error: '✕', info: 'ℹ' };

  return (
    <div className="flex-1 flex flex-col min-h-0 font-mono text-xs">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-slate-900/60 shrink-0">
        <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Console Output</span>
        <button
          onClick={() => setLogs([])}
          className="text-slate-500 hover:text-white text-[11px] transition px-2 py-0.5 rounded hover:bg-slate-800"
        >
          Clear
        </button>
      </div>

      {/* Log output */}
      <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0d1117] p-2 space-y-0.5">
        {logs.length === 0 ? (
          <div className="text-slate-600 text-center mt-8 text-xs">
            No console output yet. Switch to Preview to capture logs.
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} className={`flex items-start gap-2 px-2 py-0.5 rounded hover:bg-slate-800/30 ${levelStyle[log.level] || 'text-slate-300'}`}>
              <span className="text-slate-600 shrink-0">{log.time}</span>
              <span className="shrink-0 w-3">{levelIcon[log.level] || '›'}</span>
              <pre className="whitespace-pre-wrap break-all leading-relaxed">{log.text}</pre>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
