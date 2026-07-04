import React, { useRef } from 'react';

/**
 * DeployModal – Fixed:
 * - Log timestamps now stored at push time (not re-evaluated on render)
 * - Accepts deployLogs as { text, time }[] objects
 */
export function DeployModal({
  deployStep,
  setDeployStep,
  deployLogs,
  deployUrl,
  repoUrl,
  isDeploying,
  startDeployment,
  onClose
}) {
  const logsEndRef = useRef(null);

  React.useEffect(() => {
    if (logsEndRef.current) logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [deployLogs]);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
      <div className="glass-panel p-8 rounded-2xl w-full max-w-lg shadow-2xl relative border border-slate-700/50 animate-slide-up">
        {!isDeploying && (
          <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white transition w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-800">
            ✕
          </button>
        )}
        <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
          <span className="text-indigo-500">🚀</span> Deploy Application
        </h2>

        {/* STEP 1 – Choose method */}
        {deployStep === 1 && (
          <div className="space-y-4">
            <p className="text-slate-400 text-sm mb-4">
              Choose how you want to deploy this project. Both options use your configured Vercel account.
            </p>

            <button
              onClick={() => startDeployment('direct')}
              className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-left hover:border-indigo-500 transition group"
            >
              <h3 className="font-bold text-slate-200 group-hover:text-indigo-400 transition flex items-center gap-2">
                <span>⚡</span> Direct Vercel Deploy
              </h3>
              <p className="text-xs text-slate-500 mt-1">Fastest. Uploads files directly to Vercel and builds. No Git repo created.</p>
            </button>

            <button
              onClick={() => startDeployment('git')}
              className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-left hover:border-emerald-500 transition group"
            >
              <h3 className="font-bold text-slate-200 group-hover:text-emerald-400 transition flex items-center gap-2">
                <span>🐙</span> GitHub + Vercel
              </h3>
              <p className="text-xs text-slate-500 mt-1">Best practice. Creates a GitHub repo, pushes code, and links to Vercel for CI/CD.</p>
            </button>
          </div>
        )}

        {/* STEP 2 – Deployment progress */}
        {deployStep === 2 && (
          <div className="flex flex-col h-72">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              {isDeploying && <span className="w-3 h-3 rounded-full bg-indigo-500 animate-ping inline-block" />}
              Deployment Progress
            </h3>
            <div className="flex-1 bg-black/60 rounded-xl border border-slate-800 p-4 overflow-y-auto font-mono text-xs text-slate-300 space-y-1.5 custom-scrollbar">
              {deployLogs.map((log, i) => {
                const text  = typeof log === 'object' ? log.text  : log;
                const time  = typeof log === 'object' ? log.time  : new Date().toLocaleTimeString();
                return (
                  <div
                    key={i}
                    className={
                      text.startsWith('✓') ? 'text-emerald-400' :
                      text.startsWith('✗') ? 'text-red-400' :
                      text.startsWith('Error:') ? 'text-red-500 font-bold' : ''
                    }
                  >
                    <span className="opacity-40 mr-2 select-none">{time}</span>
                    {text}
                  </div>
                );
              })}
              {isDeploying && <div className="text-indigo-400 animate-pulse">_</div>}
              <div ref={logsEndRef} />
            </div>
            {!isDeploying && (
              <button onClick={onClose} className="mt-4 w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition">
                Close
              </button>
            )}
          </div>
        )}

        {/* STEP 3 – Success */}
        {deployStep === 3 && (
          <div className="flex flex-col items-center justify-center py-6">
            <div className="w-20 h-20 bg-emerald-500/15 text-emerald-400 rounded-full flex items-center justify-center text-4xl mb-4 shadow-[0_0_30px_rgba(16,185,129,0.25)] animate-pulse">
              ✓
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Deployment Successful!</h3>
            <p className="text-slate-400 text-center mb-6 text-sm">Your application is live on the internet.</p>

            <div className="w-full space-y-3 mb-6">
              <a href={deployUrl} target="_blank" rel="noreferrer"
                className="flex items-center justify-between bg-slate-950 border border-indigo-500/30 p-4 rounded-xl group hover:border-indigo-500 transition">
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500 uppercase font-semibold mb-0.5">Live URL</span>
                  <span className="text-indigo-400 font-medium group-hover:text-indigo-300 truncate">{deployUrl}</span>
                </div>
                <span className="text-slate-600 group-hover:text-indigo-400 transition text-lg">↗</span>
              </a>
              {repoUrl && (
                <a href={repoUrl} target="_blank" rel="noreferrer"
                  className="flex items-center justify-between bg-slate-950 border border-slate-800 p-4 rounded-xl group hover:border-slate-600 transition">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase font-semibold mb-0.5">GitHub Repository</span>
                    <span className="text-slate-300 font-medium group-hover:text-white truncate">{repoUrl}</span>
                  </div>
                  <span className="text-slate-600 group-hover:text-slate-400 transition text-lg">↗</span>
                </a>
              )}
            </div>

            <button onClick={onClose} className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition font-medium">
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
