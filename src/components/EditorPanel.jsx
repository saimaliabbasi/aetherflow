import React, { useRef, useCallback, useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { FileIcon } from './FileIcon';
import { TabBar } from './TabBar';
import { useGhostText } from '../hooks/useGhostText';
import { trackFileAccess } from '../utils/contextBuilder';

export function EditorPanel({
  activeFile,
  files,
  setFiles,
  setActiveFile,
  editorLanguage,
  editorRef,
  setShowCommandPalette,
  config,
  openTabs,
  setOpenTabs,
  onCursorChange,
  applyAutoFix,
  cursorPosition,
}) {
  const debounceTimerRef = useRef(null);
  const monacoRef = useRef(null);
  const [isEditorMounted, setIsEditorMounted] = useState(false);

  // Ctrl+K Inline prompt states
  const [showCtrlK, setShowCtrlK] = useState(false);
  const [ctrlKPrompt, setCtrlKPrompt] = useState("");
  const ctrlKInputRef = useRef(null);

  const ghostText = useGhostText(monacoRef, editorRef, config, files, activeFile, editorLanguage);

  // Track file access for smart context
  useEffect(() => {
    if (activeFile) trackFileAccess(activeFile);
  }, [activeFile]);

  // Open tab on file switch
  useEffect(() => {
    if (!activeFile) return;
    setOpenTabs(prev => prev.includes(activeFile) ? prev : [...prev, activeFile]);
  }, [activeFile, setOpenTabs]);

  const handleEditorChange = useCallback((val) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      setFiles(prev => ({ ...prev, [activeFile]: val || '' }));
    }, 400);
  }, [activeFile, setFiles]);

  useEffect(() => {
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, []);

  // Switch Monaco model without re-mounting editor
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || !activeFile) return;
    const monaco = monacoRef.current;
    const editor = editorRef.current;
    const uri = monaco.Uri.parse(`file:///${activeFile}`);

    let model = monaco.editor.getModel(uri);
    if (!model) {
      model = monaco.editor.createModel(files[activeFile] || '', editorLanguage, uri);
    }
    editor.setModel(model);
  }, [activeFile, editorLanguage, files]);

  const closeTab = useCallback((name) => {
    setOpenTabs(prev => {
      const next = prev.filter(t => t !== name);
      return next;
    });
  }, [setOpenTabs]);

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    setIsEditorMounted(true);

    // Register ghost text provider
    ghostText.register(monaco);

    // Ctrl+H – Find & Replace
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyH, () => {
      editor.getAction('editor.action.startFindReplaceAction')?.run();
    });

    // Ctrl+K – Inline AI Prompt
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK, () => {
      setShowCtrlK(true);
    });

    // Cursor position tracking for StatusBar
    editor.onDidChangeCursorPosition((e) => {
      if (onCursorChange) onCursorChange({ line: e.position.lineNumber, column: e.position.column });
    });
  };

  // Focus Ctrl+K input on open
  useEffect(() => {
    if (showCtrlK && ctrlKInputRef.current) {
      setTimeout(() => ctrlKInputRef.current.focus(), 50);
    }
  }, [showCtrlK]);

  const handleCtrlKSubmit = () => {
    if (!ctrlKPrompt.trim() || !applyAutoFix) return;
    applyAutoFix(ctrlKPrompt, cursorPosition?.line || 1);
    setCtrlKPrompt("");
    setShowCtrlK(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0d1117] relative">
      {/* Tab Bar */}
      <TabBar
        openTabs={openTabs}
        activeFile={activeFile}
        setActiveFile={setActiveFile}
        closeTab={closeTab}
      />

      {/* Active File Header */}
      <div className="h-9 bg-[#0d1117] border-b border-slate-800 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          <FileIcon name={activeFile} />
          <span className="text-xs font-mono text-slate-400">{activeFile}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCommandPalette(true)}
            className="text-[11px] text-slate-600 hover:text-slate-300 transition flex items-center gap-1"
            title="Search Files (Ctrl+P)"
          >
            🔍 <kbd className="hidden sm:inline bg-slate-800 px-1 rounded font-mono text-[10px]">Ctrl+P</kbd>
          </button>
          <div className="h-4 w-px bg-slate-800" />
          <span className="text-[9px] uppercase font-bold tracking-widest text-slate-600 bg-slate-800/80 px-2 py-0.5 rounded">
            {editorLanguage}
          </span>
        </div>
      </div>

      {/* AI Lens Quick Actions Bar */}
      <div className="h-8 bg-slate-900/60 border-b border-slate-800/60 px-4 flex items-center gap-2 text-xs select-none shrink-0 overflow-x-auto scrollbar-none">
        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1">
          <span className="text-indigo-400">✦</span> AI Lens:
        </span>
        <button
          onClick={() => applyAutoFix && applyAutoFix("Refactor this block of code to improve readability, efficiency, and follow design patterns.", cursorPosition?.line || 1)}
          className="px-2 py-0.5 rounded bg-indigo-500/10 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/20 transition text-[10px]"
        >
          Refactor
        </button>
        <button
          onClick={() => applyAutoFix && applyAutoFix("Add appropriate JSDoc comments or inline documentation explaining this block.", cursorPosition?.line || 1)}
          className="px-2 py-0.5 rounded bg-indigo-500/10 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/20 transition text-[10px]"
        >
          Document
        </button>
        <button
          onClick={() => applyAutoFix && applyAutoFix("Scan this code block for potential memory leaks, bugs, or logical errors and fix them.", cursorPosition?.line || 1)}
          className="px-2 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/25 text-amber-300 border border-amber-500/20 transition text-[10px]"
        >
          Fix Bugs
        </button>
        <div className="h-3 w-px bg-slate-800 mx-1" />
        <span className="text-[10px] text-slate-500">
          Press <kbd className="bg-slate-800 px-1 rounded font-mono text-[9px]">Ctrl+K</kbd> to edit inline
        </span>
      </div>

      {/* Editor Container */}
      <div className="flex-1 relative">
        <Editor
          height="100%"
          language={editorLanguage}
          theme="vs-dark"
          value={files[activeFile]}
          onChange={handleEditorChange}
          onMount={handleMount}
          options={{
            minimap: { enabled: true, scale: 1, showSlider: "mouseover" },
            fontSize: 13,
            fontFamily: "'Fira Code', 'Cascadia Code', Consolas, monospace",
            fontLigatures: true,
            formatOnPaste: true,
            padding: { top: 12 },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            renderLineHighlight: 'all',
            inlineSuggest: { enabled: true },
            suggest: { showStatusBar: true },
            bracketPairColorization: { enabled: true },
            guides: { bracketPairs: true },
          }}
          loading={
            <div className="flex items-center justify-center h-full text-slate-600">
              <div className="animate-pulse text-sm">Loading Editor…</div>
            </div>
          }
        />

        {/* Floating Cursor-style Ctrl+K inline prompt */}
        {showCtrlK && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[480px] max-w-[95%] glass-panel rounded-xl p-3 border border-slate-700/80 shadow-2xl z-40 animate-slide-up flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-extrabold tracking-wider text-indigo-400 flex items-center gap-1">
                <span>✦</span> Prompt AI Inline (Line {cursorPosition?.line || 1})
              </span>
              <button 
                onClick={() => setShowCtrlK(false)} 
                className="text-slate-500 hover:text-white transition-colors text-xs"
              >
                ✕
              </button>
            </div>
            <div className="flex gap-2">
              <input
                ref={ctrlKInputRef}
                type="text"
                value={ctrlKPrompt}
                onChange={(e) => setCtrlKPrompt(e.target.value)}
                placeholder="Describe your edits e.g. 'convert to async/await'..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/80 placeholder-slate-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCtrlKSubmit();
                  if (e.key === 'Escape') setShowCtrlK(false);
                }}
              />
              <button
                onClick={handleCtrlKSubmit}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/15 transition-all duration-150 shrink-0"
              >
                Refactor
              </button>
            </div>
            <div className="text-[9px] text-slate-500 text-left font-mono">
              ESC to cancel • Enter to execute
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
