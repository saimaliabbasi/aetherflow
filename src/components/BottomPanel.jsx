import React, { useState } from 'react';
import { FileIcon } from './FileIcon';
import { ConsolePan } from './ConsolePan';

export function BottomPanel({
  bottomPanelOpen, setBottomPanelOpen,
  isPipelineRunning, pipelineProgress, pipelineResults,
  applyAutoFix, jumpToLine,
  height, startDrag,
}) {
  const [activeTab, setActiveTab] = useState('audit'); // 'audit' | 'console'

  if (!bottomPanelOpen) return null;

  return (
    <>
      {/* Resize handle on top edge */}
      <div
        className="resize-handle-y w-full"
        onMouseDown={startDrag}
        title="Drag to resize"
      />

      <div
        className="bg-slate-900/90 border-t border-slate-800 flex flex-col shrink-0 animate-slide-up relative z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.3)]"
        style={{ height }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-[#0a0f1a] shrink-0">
          <div className="flex items-center gap-3">
            {/* Tab buttons */}
            <div className="flex gap-1">
              {[
                { id: 'audit',   label: '🔍 AI Audit' },
                { id: 'console', label: '🖥 Console' },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition
                    ${activeTab === id ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'audit' && pipelineResults && (
              <span className={`px-2 py-0.5 rounded text-xs font-bold
                ${pipelineResults.overall_score >= 90 ? 'bg-emerald-500/20 text-emerald-400' :
                  pipelineResults.overall_score >= 70 ? 'bg-amber-500/20 text-amber-400' :
                  'bg-red-500/20 text-red-400'}`}
              >
                Score: {pipelineResults.overall_score}/100
              </span>
            )}
          </div>

          <button
            onClick={() => setBottomPanelOpen(false)}
            className="text-slate-600 hover:text-white p-1 rounded hover:bg-slate-800 transition"
            title="Collapse"
          >
            ▼
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col min-h-0">

          {/* AUDIT TAB */}
          {activeTab === 'audit' && (
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {isPipelineRunning ? (
                <div className="flex flex-col items-center justify-center h-full p-8">
                  <div className="w-full max-w-sm bg-slate-800 rounded-full h-2 mb-4 overflow-hidden border border-slate-700 relative">
                    <div
                      className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-1000"
                      style={{ width: `${pipelineProgress}%` }}
                    >
                      <div className="absolute inset-0 bg-white/20 animate-[shimmer_1.2s_infinite]" />
                    </div>
                  </div>
                  <p className="text-slate-500 text-sm animate-pulse">Running 10 AI agents in parallel… {pipelineProgress}%</p>
                </div>
              ) : pipelineResults ? (
                <div className="flex h-full">
                  {/* Layers */}
                  <div className="w-1/3 border-r border-slate-800 p-4 overflow-y-auto custom-scrollbar bg-slate-900/40">
                    <h3 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-3">Audit Layers</h3>
                    <div className="space-y-1.5">
                      {Object.entries(pipelineResults.layers || {}).map(([name, score]) => (
                        <div key={name} className="flex items-center justify-between bg-slate-950 px-3 py-2 rounded-lg border border-slate-800">
                          <span className="text-xs text-slate-300 capitalize">{name.replace(/_/g, ' ')}</span>
                          <span className={`text-xs font-bold ${score >= 9 ? 'text-emerald-400' : score >= 7 ? 'text-amber-400' : 'text-red-400'}`}>
                            {score}/10
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Fixes */}
                  <div className="w-2/3 p-4 overflow-y-auto custom-scrollbar">
                    <h3 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-3">Suggested Auto-Fixes</h3>
                    {pipelineResults.top_fixes?.length > 0 ? (
                      <div className="space-y-2.5">
                        {pipelineResults.top_fixes.map((fix, idx) => (
                          <div key={idx} className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl group hover:border-slate-700 transition">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <p className="text-sm text-slate-200 mb-2 leading-relaxed">{fix.description}</p>
                                <div className="flex items-center gap-2 flex-wrap">
                                  {fix.file && (
                                    <span className="text-[10px] text-slate-500 flex items-center gap-1 font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                                      <FileIcon name={fix.file} />{fix.file}
                                    </span>
                                  )}
                                  {fix.line && (
                                    <button
                                      onClick={() => jumpToLine(fix.line)}
                                      className="text-[10px] text-indigo-400 hover:text-indigo-300 underline underline-offset-2 transition"
                                    >
                                      Line {fix.line}
                                    </button>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => applyAutoFix(fix.description, fix.line)}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition shrink-0"
                              >
                                Auto-Fix ✨
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-32 text-slate-600">
                        <div className="text-3xl mb-2">🎉</div>
                        <p className="text-sm">No critical issues found!</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-600 p-8 text-center">
                  <div className="text-4xl mb-3">🔍</div>
                  <p className="text-sm mb-2">Run the 10-Layer AI Pipeline to analyse your codebase.</p>
                  <kbd className="text-xs bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg font-mono text-slate-400">Ctrl + Enter</kbd>
                </div>
              )}
            </div>
          )}

          {/* CONSOLE TAB */}
          {activeTab === 'console' && (
            <ConsolePan isActive={activeTab === 'console'} />
          )}
        </div>
      </div>
    </>
  );
}
