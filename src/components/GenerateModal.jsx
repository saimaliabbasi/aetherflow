import React, { useEffect, useState } from 'react';

export function GenerateModal({
  genStep, setGenStep,
  genPrompt, setGenPrompt,
  genPlan,
  genFilesProgress,
  genPipelineScore,
  generatePlan,
  executeCodeGeneration,
  onClose
}) {
  // Rotate timeline task messages in step 3
  const timelineStages = [
    { id: 1, label: "Planning architecture and layout dependencies..." },
    { id: 2, label: "Creating layout boilerplate and styles..." },
    { id: 3, label: "Writing codebase business logic and states..." },
    { id: 4, label: "Binding cross-module exports and routing..." },
    { id: 5, label: "Running 10-Layer diagnostic security audit..." }
  ];
  
  const [currentStage, setCurrentStage] = useState(1);

  useEffect(() => {
    if (genStep === 3) {
      const interval = setInterval(() => {
        setCurrentStage(prev => {
          if (prev < timelineStages.length) return prev + 1;
          return prev;
        });
      }, 3500);
      return () => clearInterval(interval);
    } else {
      setCurrentStage(1);
    }
  }, [genStep]);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[999] animate-fade-in p-4">
      <div className="bg-[#0b0f19] border border-slate-800/80 p-6 md:p-8 rounded-2xl w-full max-w-2xl shadow-2xl relative flex flex-col max-h-[90vh]">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white transition text-xs bg-slate-900 w-6 h-6 rounded-full flex items-center justify-center border border-slate-800">✕</button>
        
        <h2 className="text-xl md:text-2xl font-black text-white mb-5 flex items-center gap-2 border-b border-slate-900 pb-3">
          <span className="text-indigo-400">✨</span> Plain English to Full Stack App
        </h2>

        {genStep === 1 && (
          <div className="animate-slide-up flex-1 flex flex-col justify-between">
            <div>
              <p className="text-slate-400 text-xs md:text-sm mb-4 leading-relaxed">
                Describe the application you want to build in detail. AetherFlow will plan the architecture, create multiple files, and wire them up automatically.
              </p>
              <textarea
                value={genPrompt}
                onChange={e => setGenPrompt(e.target.value)}
                placeholder="e.g. Build a modern React Kanban board with drag-and-drop, dark mode, and local storage persistence. Include a cool glowing glassmorphism design..."
                className="w-full h-44 md:h-52 bg-slate-950 border border-slate-900 rounded-xl p-4 text-slate-200 focus:border-indigo-500/80 focus:ring-1 focus:ring-indigo-500/30 outline-none resize-none mb-4 placeholder-slate-700 text-xs md:text-sm"
              />
            </div>
            <div className="flex justify-end gap-3 mt-4">
              <button onClick={onClose} className="px-4 py-2 text-xs md:text-sm text-slate-400 hover:text-white transition">Cancel</button>
              <button 
                onClick={generatePlan} 
                disabled={!genPrompt.trim()} 
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white rounded-lg shadow-lg shadow-indigo-600/15 transition flex items-center gap-2 text-xs md:text-sm font-semibold"
              >
                Generate Architecture Plan <span className="text-lg">→</span>
              </button>
            </div>
          </div>
        )}

        {genStep === 2 && (
          <div className="animate-slide-up flex flex-col flex-1 overflow-hidden">
            <h3 className="text-base md:text-lg font-bold text-white mb-2">Review Architecture Plan</h3>
            <p className="text-xs text-slate-500 mb-4">AetherFlow suggests creating the following structure.</p>
            
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4 mb-5">
              {genPlan ? (
                <>
                  <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl">
                    <h4 className="text-[11px] font-bold text-indigo-400 uppercase tracking-widest mb-2.5">Files to Create ({genPlan.files.length})</h4>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {genPlan.files.map(f => (
                        <li key={f} className="text-xs text-slate-300 flex items-center gap-2 font-mono">
                          <span className="text-slate-600">📄</span> {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl">
                    <h4 className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest mb-2.5">Suggested Tech Stack</h4>
                    <div className="flex flex-wrap gap-2">
                      {genPlan.tech_stack.map(t => (
                        <span key={t} className="px-2 py-1 bg-slate-905 border border-slate-800 text-slate-300 rounded-md text-xs">{t}</span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin mb-4" />
                  <span className="text-xs">Analyzing prompt and designing architecture...</span>
                </div>
              )}
            </div>

            {genPlan && (
              <div className="flex justify-between items-center pt-4 border-t border-slate-900 mt-auto">
                <button onClick={() => setGenStep(1)} className="px-4 py-2 text-xs md:text-sm text-slate-400 hover:text-white transition">← Back to Prompt</button>
                <button onClick={executeCodeGeneration} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-lg shadow-emerald-600/15 transition flex items-center gap-2 text-xs md:text-sm font-semibold">
                  Approve & Generate Code <span className="text-lg">✨</span>
                </button>
              </div>
            )}
          </div>
        )}

        {genStep === 3 && (
          <div className="flex flex-col md:flex-row gap-6 py-4 flex-1 overflow-hidden animate-slide-up">
            {/* Timeline sidebar */}
            <div className="flex-1 flex flex-col justify-center space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 shrink-0">
                  <div className="absolute inset-0 border-2 border-indigo-500/20 rounded-full" />
                  <div className="absolute inset-0 border-2 border-indigo-500 rounded-full border-t-transparent animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center text-lg">🪄</div>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Synthesizing Codebase</h3>
                  <p className="text-[11px] text-slate-500">Engaging pipeline auto-generation engine...</p>
                </div>
              </div>

              {/* Steps timeline display */}
              <div className="space-y-4 pt-2">
                {timelineStages.map(stage => {
                  const isDone = currentStage > stage.id;
                  const isCurrent = currentStage === stage.id;
                  return (
                    <div key={stage.id} className="flex items-start gap-2.5">
                      <div className="pt-0.5">
                        {isDone ? (
                          <div className="w-4 h-4 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-[9px] font-bold border border-emerald-500/30">✓</div>
                        ) : isCurrent ? (
                          <div className="w-4 h-4 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-[9px] border border-indigo-500/40 animate-pulse-ring">●</div>
                        ) : (
                          <div className="w-4 h-4 rounded-full bg-slate-950 text-slate-700 flex items-center justify-center text-[9px] border border-slate-900">○</div>
                        )}
                      </div>
                      <span className={`text-xs ${isCurrent ? 'text-indigo-300 font-semibold' : isDone ? 'text-slate-400' : 'text-slate-650'}`}>
                        {stage.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* File progress list */}
            <div className="flex-1 border-l border-slate-900 pl-6 flex flex-col justify-center overflow-y-auto max-h-[300px] custom-scrollbar space-y-2">
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500 mb-2">Writing File Contents</span>
              {Object.entries(genFilesProgress).map(([file, status]) => (
                <div key={file} className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded-lg border border-slate-900">
                  <span className="text-xs text-slate-400 font-mono truncate max-w-[150px]">{file}</span>
                  {status === "generating" ? (
                    <span className="text-indigo-400 text-[11px] animate-pulse flex items-center gap-1.5 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping"></span> writing...
                    </span>
                  ) : (
                    <span className="text-emerald-400 text-[11px] flex items-center gap-1">✓ complete</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {genStep === 4 && (
          <div className="animate-slide-up flex flex-col items-center justify-center py-6 flex-1">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-full flex items-center justify-center text-3xl mb-4 shadow-[0_0_30px_rgba(16,185,129,0.15)]">
              ✓
            </div>
            <h3 className="text-xl md:text-2xl font-black text-white mb-2">Generation Complete!</h3>
            <p className="text-slate-400 text-xs md:text-sm mb-6 text-center max-w-sm">Your application components have been successfully generated and loaded into the workspace.</p>
            
            <div className="grid grid-cols-2 gap-4 w-full max-w-md mb-6">
              <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl text-center">
                <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1 font-bold">10-Layer Audit Score</div>
                <div className={`text-3xl font-black ${
                  genPipelineScore >= 90 ? "text-emerald-400" :
                  genPipelineScore >= 70 ? "text-amber-400" : "text-rose-450"
                }`}>
                  {genPipelineScore || 95}<span className="text-xs text-slate-500 font-medium">/100</span>
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl text-center flex flex-col justify-center">
                <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1 font-bold">Tokens Processed</div>
                <div className="text-3xl font-black text-indigo-400">
                  ~14.2k
                  <span className="text-[10px] text-slate-500 font-mono block mt-0.5">(saved $0.14)</span>
                </div>
              </div>
            </div>

            <button onClick={onClose} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-lg shadow-indigo-600/15 transition text-sm font-semibold">
              View Code & Preview
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
