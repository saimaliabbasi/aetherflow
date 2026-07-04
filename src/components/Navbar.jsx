import React, { useState, useEffect, useRef } from 'react';
import { AI_MODELS } from '../hooks/useAI';

const MODEL_CARDS = {
  'gemini': { speed: '⚡ Very Fast', brain: '🧠 8/10', tag: 'Standard', desc: 'Gemini 2.0 Flash — Best balance of speed & quality.' },
  'gemini-pro': { speed: '⚡ Moderate', brain: '🧠 9.5/10', tag: 'Complex', desc: 'Gemini 1.5 Pro — Deep reasoning & multi-file coding.' },
  'gpt4o': { speed: '⚡ Fast', brain: '🧠 9/10', tag: 'Balanced', desc: 'GPT-4o — OpenAI flagship, fast code synthesis.' },
  'gpt4-turbo': { speed: '⚡ Moderate', brain: '🧠 8.8/10', tag: 'Coding', desc: 'GPT-4 Turbo — Legacy expert coder.' },
  'claude': { speed: '⚡ Fast', brain: '🧠 9.8/10', tag: 'Refining', desc: 'Claude 3.5 Sonnet — Industry gold standard for dev tasks.' },
  'claude-opus': { speed: '⚡ Slow', brain: '🧠 9.6/10', tag: 'Creative', desc: 'Claude 3 Opus — Deep conceptual architecture.' },
  'groq': { speed: '⚡ Instant', brain: '🧠 7.5/10', tag: 'Fastest', desc: 'Groq Llama 3 70B — Sub-second response times.' },
  'mistral': { speed: '⚡ Fast', brain: '🧠 8.5/10', tag: 'Open', desc: 'Mistral Large — Strong open-weight model.' }
};

export function Navbar({
  user,
  currentProject,
  activeFile,
  activeAI,
  isAiWorking,
  setShowSettings,
  setShowGenerateModal,
  setShowDeployModal,
  setShowShortcuts,
  saveProject,
  run10LayerCheck,
  selectedModel,
  setSelectedModel,
  isAgMode,
  toggleAgMode,
}) {
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const currentModel = AI_MODELS.find(m => m.id === selectedModel) || AI_MODELS[0];

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!showModelDropdown) return;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowModelDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showModelDropdown]);

  return (
    <nav className="h-12 bg-slate-950/80 border-b border-slate-900 flex items-center justify-between px-4 shrink-0 z-50 relative backdrop-blur-md">
      {/* Left: Logo + Project Info */}
      <div className="flex items-center gap-4">
        <div 
          onClick={toggleAgMode}
          className="flex items-center gap-2.5 group cursor-pointer select-none"
          title="Click to toggle Antigravity Mode"
        >
          <div className={`w-7 h-7 rounded-lg shimmer-logo flex items-center justify-center text-white font-black text-xs shadow-lg transition-all duration-300 group-hover:scale-105
            ${isAgMode ? 'shadow-amber-500/25 group-hover:shadow-amber-500/50' : 'shadow-indigo-500/25 group-hover:shadow-indigo-500/50'}`}
          >
            AF
          </div>
          <span className="font-bold text-slate-200 tracking-tight">
            Aether<span className={isAgMode ? 'text-amber-400' : 'text-indigo-400'}>Flow</span>
            <span className={`ml-1.5 text-[9px] font-black tracking-widest uppercase border px-1 py-0.5 rounded animate-pulse
              ${isAgMode ? 'text-amber-400 border-amber-500/30 bg-amber-500/10' : 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10'}`}
            >
              {isAgMode ? 'PRO' : '4.0'}
            </span>
          </span>
        </div>

        <div className="h-5 w-px bg-slate-800/80 mx-1" />

        <div className="flex flex-col leading-tight">
          <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">Project</span>
          <span className="text-xs text-slate-300 truncate max-w-[150px] font-medium">
            {currentProject?.project_name || 'Unsaved Sandbox'}
          </span>
        </div>
      </div>

      {/* Middle: Breadcrumb Path */}
      <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900/40 border border-slate-800/40 text-xs font-mono text-slate-400 max-w-sm truncate">
        <span>📁 {currentProject?.project_name || 'sandbox'}</span>
        <span>/</span>
        <span className={isAgMode ? 'text-amber-400/90' : 'text-indigo-400/90'}>
          📄 {activeFile || 'index.html'}
        </span>
      </div>

      {/* Right: Controls */}
      <div className="flex items-center gap-2">
        {/* Antigravity Mode Button */}
        <button
          onClick={toggleAgMode}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all duration-200
            ${isAgMode 
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25 shadow-lg shadow-amber-500/10' 
              : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800'}`}
          title="Toggle Deep Reasoning Antigravity Engine"
        >
          <span>✦</span>
          <span>Antigravity</span>
        </button>

        {/* AI Status Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/80 border border-slate-900 mr-1 relative">
          {isAiWorking ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isAgMode ? 'bg-amber-400' : 'bg-indigo-400'}`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isAgMode ? 'bg-amber-500' : 'bg-indigo-500'}`} />
              </span>
              <span className={`text-xs font-mono animate-pulse ${isAgMode ? 'text-amber-400' : 'text-indigo-400'}`}>{activeAI}</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-mono text-slate-500">AI Ready</span>
            </>
          )}
        </div>

        {/* Model Selector (Rich Dropdown) */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowModelDropdown(d => !d)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-900/80 hover:bg-slate-800 border rounded-lg transition-all duration-150
              ${isAgMode ? 'border-amber-900/30 text-amber-300 hover:border-amber-700/50' : 'border-slate-800 text-slate-300 hover:border-slate-700'}`}
          >
            <span className={isAgMode ? 'text-amber-400' : 'text-indigo-400'}>◈</span>
            {currentModel.label}
            <span className="text-slate-500 ml-0.5 text-[10px]">▼</span>
          </button>
          
          {showModelDropdown && (
            <div className="absolute top-full right-0 mt-1.5 w-72 glass-panel rounded-xl overflow-hidden border border-slate-800/80 shadow-2xl z-[999] animate-fade-in custom-scrollbar max-h-96 overflow-y-auto">
              <div className="px-3 py-2 border-b border-slate-800/60 bg-slate-950/60 flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Available AI Models</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">Free Pool</span>
              </div>
              <div className="p-1 space-y-1">
                {AI_MODELS.map(m => {
                  const details = MODEL_CARDS[m.id] || { speed: '⚡ Normal', brain: '🧠 Good', tag: 'Standard', desc: 'AI assistant model.' };
                  const isSelected = selectedModel === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => { setSelectedModel(m.id); setShowModelDropdown(false); }}
                      className={`w-full text-left p-2.5 rounded-lg transition-all duration-150 flex flex-col gap-1
                        ${isSelected 
                          ? isAgMode 
                            ? 'bg-amber-500/10 border border-amber-500/30 text-amber-300' 
                            : 'bg-indigo-500/10 border border-indigo-500/30 text-indigo-300' 
                          : 'text-slate-300 hover:bg-slate-900 border border-transparent hover:text-white'}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs flex items-center gap-1.5">
                          {isSelected && <span className={isAgMode ? 'text-amber-400' : 'text-indigo-400'}>✓</span>}
                          {m.label}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.25 rounded-full bg-slate-950 font-mono text-slate-400">
                          {details.tag}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400/90 leading-tight">
                        {details.desc}
                      </p>
                      <div className="flex items-center gap-3 text-[9px] font-mono text-slate-500 pt-0.5">
                        <span>{details.speed}</span>
                        <span>•</span>
                        <span>{details.brain}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-slate-800/80 mx-1" />

        <button
          onClick={() => setShowGenerateModal(true)}
          className={`px-2.5 py-1.5 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500 hover:text-white border border-indigo-500/20 hover:border-indigo-500 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 group
            ${isAgMode ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500 hover:border-amber-500' : ''}`}
        >
          <span className="group-hover:rotate-12 transition-transform">✨</span>
          <span className="hidden sm:inline">Generate</span>
        </button>

        <button
          onClick={run10LayerCheck}
          className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
        >
          <span>🔍</span><span className="hidden sm:inline">Audit</span>
        </button>

        <button
          onClick={saveProject}
          className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
        >
          <span>💾</span><span className="hidden sm:inline">Save</span>
        </button>

        <button
          onClick={() => setShowDeployModal(true)}
          className={`px-2.5 py-1.5 bg-gradient-to-r text-white border rounded-lg text-xs font-semibold shadow-lg transition flex items-center gap-1.5
            ${isAgMode 
              ? 'from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 border-amber-500/50 shadow-amber-500/15' 
              : 'from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-emerald-500/50 shadow-emerald-500/15'}`}
        >
          <span>🚀</span><span className="hidden md:inline">Deploy</span>
        </button>

        <div className="h-5 w-px bg-slate-800/80 mx-1" />

        <button
          onClick={() => setShowShortcuts(true)}
          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-900 rounded-lg transition text-xs"
          title="Keyboard Shortcuts (Ctrl+/)"
        >
          ⌨️
        </button>

        <button
          onClick={() => setShowSettings(true)}
          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-900 rounded-lg transition text-xs"
          title="Settings"
        >
          ⚙️
        </button>

        {user ? (
          <img
            src={user.user_metadata?.avatar_url || 'https://github.com/identicons/af.png'}
            alt="User"
            className="w-7 h-7 rounded-full border border-slate-800 cursor-pointer hover:border-indigo-500 transition"
            title={user.email}
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-slate-900 flex items-center justify-center text-xs text-slate-500 border border-slate-800">?</div>
        )}
      </div>
    </nav>
  );
}
