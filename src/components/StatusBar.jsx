import React from 'react';

/**
 * StatusBar – Upgraded VS Code-style bottom status bar
 */
export function StatusBar({ 
  cursorPosition, 
  editorLanguage, 
  activeAI, 
  isAiWorking, 
  currentProject, 
  selectedModel,
  isAgMode,
  characterCount,
  onJumpToLineClick,
  onLanguageClick,
  onModelClick
}) {
  return (
    <div className={`h-6 flex items-center justify-between px-3 shrink-0 z-10 relative transition-all duration-200 text-xs border-t
      ${isAgMode 
        ? 'bg-amber-600 border-amber-500/30 text-amber-50' 
        : 'bg-indigo-600 border-indigo-500/30 text-indigo-50'}`}
    >
      {/* Left items */}
      <div className="flex items-center gap-4">
        {/* Mode / AI Model Indicator */}
        <button 
          onClick={onModelClick}
          className="flex items-center gap-1.5 font-medium hover:bg-white/10 px-1.5 py-0.5 rounded transition text-[11px]"
        >
          <span className={`w-1.5 h-1.5 rounded-full inline-block ${isAiWorking ? 'bg-white animate-ping' : 'bg-emerald-300'}`} />
          <span>
            {isAgMode ? '✦ AG MODE' : '◈'} {isAiWorking ? `${activeAI} working...` : (selectedModel || 'Gemini 2.0 Flash')}
          </span>
        </button>

        {/* Project Name */}
        <span className="text-[11px] opacity-90 hidden md:flex items-center gap-1">
          <span>📁</span>
          <span>{currentProject ? currentProject.project_name : 'sandbox-project'}</span>
        </span>

        {/* Git Mock Branch */}
        <span className="text-[11px] opacity-80 hidden sm:flex items-center gap-1">
          <span></span>
          <span>main</span>
        </span>
      </div>

      {/* Right items */}
      <div className="flex items-center gap-4">
        {/* Character / Word count */}
        {characterCount !== undefined && (
          <span className="text-[11px] opacity-80 font-mono hidden md:inline">
            {characterCount} chars
          </span>
        )}

        {/* Language */}
        <button 
          onClick={onLanguageClick}
          className="text-[11px] font-mono uppercase tracking-wider hover:bg-white/10 px-1.5 py-0.5 rounded transition"
        >
          {editorLanguage || 'javascript'}
        </button>

        {/* Cursor Position (Click to Jump) */}
        {cursorPosition && (
          <button 
            onClick={onJumpToLineClick}
            className="text-[11px] font-mono hover:bg-white/10 px-1.5 py-0.5 rounded transition"
            title="Click to jump to line"
          >
            Ln {cursorPosition.line}, Col {cursorPosition.column}
          </button>
        )}

        {/* Autosave & Status */}
        <span className="text-[11px] opacity-90 flex items-center gap-1">
          <span>⚡</span>
          <span>Autosave: On</span>
        </span>
      </div>
    </div>
  );
}
