import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { AI_MODELS } from '../hooks/useAI';

const SLASH_COMMANDS = [
  { cmd: '/explain', desc: 'Explain active file code' },
  { cmd: '/fix', desc: 'Scan and automatically fix code bugs' },
  { cmd: '/test', desc: 'Write comprehensive unit tests' },
  { cmd: '/document', desc: 'Generate documentation & docstrings' },
  { cmd: '/generate', desc: 'Prompt modal to scaffold components' }
];

function ThinkingStepLoader({ activeAI }) {
  const steps = [
    "Reading workspace context...",
    "Scanning code structure...",
    "Resolving dependencies...",
    "Routing query to reasoning pool...",
    "Refining logic suggestions...",
    "Synthesizing response output..."
  ];
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStepIdx(prev => (prev + 1) % steps.length);
    }, 1400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-start animate-fade-in space-y-2 max-w-full">
      <div className="flex items-center gap-1.5">
        <div className="w-5 h-5 rounded bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-[9px] font-bold text-white animate-pulse">AI</div>
        <span className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider animate-pulse">{activeAI} thinking</span>
      </div>
      <div className="bg-slate-900/60 p-3 rounded-2xl rounded-tl-sm border border-slate-800/80 flex flex-col gap-2 w-72 shadow-xl backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-3.5 h-3.5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin shrink-0" />
          <span className="text-[11.5px] text-slate-300 font-medium font-sans">
            {steps[currentStepIdx]}
          </span>
        </div>
        <div className="w-full bg-slate-950 h-1 rounded-full overflow-hidden">
          <div 
            className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
            style={{ width: `${((currentStepIdx + 1) / steps.length) * 100}%` }} 
          />
        </div>
      </div>
    </div>
  );
}

export function RightPanel({
  rightPanelTab, setRightPanelTab,
  previewUrl,
  chatMessages,
  chatInput, setChatInput,
  askAI,
  isAiWorking,
  isStreaming,
  activeAI,
  selectedModel,
  width,
  startDrag,
  files,
  activeFile,
  setFiles,
  showToast,
}) {
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // @-mention state
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionCursorPos, setMentionCursorPos] = useState(0);

  // Slash commands state
  const [showSlashPicker, setShowSlashPicker] = useState(false);
  const [slashCursorPos, setSlashCursorPos] = useState(0);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isAiWorking]);

  const modelLabel = AI_MODELS.find(m => m.id === selectedModel)?.label || 'AI Assistant';

  // Detect symbols in textarea
  const handleInputChange = useCallback((e) => {
    const val = e.target.value;
    setChatInput(val);

    const pos = e.target.selectionStart;
    const textBefore = val.slice(0, pos);

    // 1. @-mention trigger
    const atMatch = textBefore.match(/@(\S*)$/);
    if (atMatch) {
      setMentionQuery(atMatch[1]);
      setMentionCursorPos(pos - atMatch[0].length);
      setShowMentionPicker(true);
      setShowSlashPicker(false);
      return;
    } else {
      setShowMentionPicker(false);
    }

    // 2. / slash command trigger
    const slashMatch = textBefore.match(/\/(\S*)$/);
    if (slashMatch && (textBefore.trim() === '/' || textBefore.endsWith(' /') || textBefore.match(/^\/\w*$/))) {
      setSlashCursorPos(pos - slashMatch[0].length);
      setShowSlashPicker(true);
    } else {
      setShowSlashPicker(false);
    }
  }, [setChatInput]);

  // Insert @filename into chat input
  const insertMention = useCallback((filename) => {
    const before = chatInput.slice(0, mentionCursorPos);
    const after = chatInput.slice(textareaRef.current?.selectionStart || mentionCursorPos);
    const newVal = `${before}@${filename} ${after}`;
    setChatInput(newVal);
    setShowMentionPicker(false);
    setMentionQuery('');
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, [chatInput, mentionCursorPos, setChatInput]);

  // Insert slash command
  const insertSlashCommand = useCallback((cmd) => {
    const before = chatInput.slice(0, slashCursorPos);
    const after = chatInput.slice(textareaRef.current?.selectionStart || slashCursorPos);
    const newVal = `${before}${cmd} ${after}`;
    setChatInput(newVal);
    setShowSlashPicker(false);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, [chatInput, slashCursorPos, setChatInput]);

  // Filter file list by mention query
  const allFiles = files ? Object.keys(files).filter(f => !f.startsWith('.')) : [];
  const filteredFiles = mentionQuery
    ? allFiles.filter(f => f.toLowerCase().includes(mentionQuery.toLowerCase()))
    : allFiles;

  // Apply code from AI response to active file
  const handleApplyCode = useCallback((code) => {
    if (!activeFile || !setFiles) return;
    setFiles(prev => ({ ...prev, [activeFile]: code }));
    if (showToast) showToast(`Applied to ${activeFile}`, 'success');
  }, [activeFile, setFiles, showToast]);

  return (
    <>
      {/* Resize handle on left edge */}
      <div
        className="resize-handle-x"
        onMouseDown={startDrag}
        title="Drag to resize"
      />

      <div
        className="bg-[#0a0f1a] border-l border-slate-900/80 flex flex-col shrink-0 relative z-20 shadow-[-4px_0_20px_rgba(0,0,0,0.35)]"
        style={{ width }}
      >
        {/* Tabs */}
        <div className="flex bg-slate-950/60 border-b border-slate-900 p-1.5 shrink-0 gap-1.5">
          {['chat', 'preview'].map(tab => (
            <button
              key={tab}
              onClick={() => setRightPanelTab(tab)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition capitalize
                ${rightPanelTab === tab ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
            >
              {tab === 'chat' ? '💬 AI Chat' : '👁 Preview'}
            </button>
          ))}
        </div>

        {/* Preview Tab */}
        {rightPanelTab === 'preview' ? (
          <div className="flex-1 bg-white relative animate-fade-in">
            {previewUrl ? (
              <iframe
                src={previewUrl}
                title="sandbox"
                className="w-full h-full border-none"
                sandbox="allow-scripts allow-modals"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 bg-slate-900 text-sm">
                No preview available
              </div>
            )}
          </div>
        ) : (
          /* Chat Tab */
          <div className="flex-1 flex flex-col overflow-hidden animate-fade-in">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 py-4 custom-scrollbar space-y-5">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`flex items-center gap-1.5 mb-1.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-bold
                      ${msg.role === 'user' ? 'bg-slate-700 text-white' : 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white'}`}>
                      {msg.role === 'user' ? 'U' : 'AI'}
                    </div>
                    <span className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider">
                      {msg.role === 'user' ? 'You' : modelLabel}
                    </span>
                  </div>

                  <div className={`max-w-[92%] p-3 rounded-2xl text-sm
                    ${msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-tr-sm shadow-md'
                      : 'bg-slate-900/90 text-slate-200 rounded-tl-sm border border-slate-800 shadow-md'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <div className="whitespace-pre-wrap text-sm">{msg.content}</div>
                    ) : (
                      <MarkdownRenderer
                        content={msg.content}
                        isStreaming={!!msg.streaming}
                        onApply={handleApplyCode}
                      />
                    )}
                  </div>
                </div>
              ))}

              {/* Advanced multi-step thinking indicator */}
              {isAiWorking && !isStreaming && (
                <ThinkingStepLoader activeAI={modelLabel} />
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input and context info */}
            <div className="p-3 bg-slate-950/60 border-t border-slate-900 shrink-0 flex flex-col gap-1.5">
              
              {/* Context Files Badge Row */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 select-none">
                <span className="flex items-center gap-1">
                  <span className="text-emerald-400 font-bold">●</span>
                  Active Context:
                </span>
                <span className="font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/10 truncate max-w-[200px]">
                  📄 {activeFile || 'index.html'}
                </span>
              </div>

              <div className="relative">
                {/* @-mention file picker */}
                {showMentionPicker && filteredFiles.length > 0 && (
                  <div className="absolute bottom-full left-0 mb-1.5 w-full bg-slate-900 border border-slate-800 rounded-xl shadow-2xl z-50 max-h-48 overflow-y-auto custom-scrollbar">
                    <div className="px-2 py-1.5 text-[9px] text-slate-500 font-extrabold uppercase tracking-wider border-b border-slate-800/80">
                      Mention a file
                    </div>
                    {filteredFiles.slice(0, 8).map(fname => (
                      <button
                        key={fname}
                        onMouseDown={(e) => { e.preventDefault(); insertMention(fname); }}
                        className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-indigo-600/20 hover:text-indigo-200 transition flex items-center gap-2 border-b border-slate-950 last:border-0"
                      >
                        <span className="text-indigo-400 font-mono text-[10px]">@</span>
                        <span className="font-mono truncate">{fname}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Slash commands picker */}
                {showSlashPicker && (
                  <div className="absolute bottom-full left-0 mb-1.5 w-full bg-slate-900 border border-slate-800 rounded-xl shadow-2xl z-50 max-h-48 overflow-y-auto custom-scrollbar">
                    <div className="px-2 py-1.5 text-[9px] text-slate-500 font-extrabold uppercase tracking-wider border-b border-slate-800/80">
                      AI Actions & Commands
                    </div>
                    {SLASH_COMMANDS.map(c => (
                      <button
                        key={c.cmd}
                        onMouseDown={(e) => { e.preventDefault(); insertSlashCommand(c.cmd); }}
                        className="w-full text-left px-3 py-2.5 text-xs text-slate-300 hover:bg-indigo-600/20 hover:text-indigo-200 transition flex items-center justify-between border-b border-slate-950 last:border-0"
                      >
                        <span className="font-mono text-indigo-300 font-bold">{c.cmd}</span>
                        <span className="text-[10px] text-slate-500">{c.desc}</span>
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  value={chatInput}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { 
                      setShowMentionPicker(false); 
                      setShowSlashPicker(false); 
                      return; 
                    }
                    if (e.key === 'Enter' && !e.shiftKey) { 
                      e.preventDefault(); 
                      askAI(); 
                    }
                  }}
                  placeholder="Ask AI anything… Type @ for files, / for commands"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-3 pr-12 text-sm text-slate-200
                    focus:border-indigo-500/80 focus:ring-1 focus:ring-indigo-500/30 outline-none resize-none shadow-inner"
                  rows={2}
                  disabled={isAiWorking}
                />
                <button
                  onClick={askAI}
                  disabled={!chatInput.trim() || isAiWorking}
                  className="absolute right-2 top-2 bottom-2 w-8 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-900
                    disabled:text-slate-700 text-white rounded-lg flex items-center justify-center transition shadow-md"
                >
                  ↑
                </button>
              </div>
              <div className="text-[9px] text-slate-500 text-center flex items-center justify-center gap-1 select-none">
                <span>⚡ Smart Context Enabled</span>
                <span>•</span>
                <span>Type / for actions</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
