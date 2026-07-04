import { useState, useCallback, useEffect } from 'react';
import { buildSmartContext, trackFileAccess } from '../utils/contextBuilder';

export const AI_MODELS = [
  { id: 'gemini',       label: 'Gemini 2.0 Flash',     task_type: 'assistant' },
  { id: 'gemini-pro',   label: 'Gemini 1.5 Pro',        task_type: 'assistant' },
  { id: 'gpt4o',        label: 'GPT-4o',                task_type: 'assistant' },
  { id: 'gpt4-turbo',   label: 'GPT-4 Turbo',           task_type: 'assistant' },
  { id: 'claude',       label: 'Claude 3.5 Sonnet',     task_type: 'assistant' },
  { id: 'claude-opus',  label: 'Claude 3 Opus',         task_type: 'assistant' },
  { id: 'groq',         label: 'Groq Llama 3.3 70B',    task_type: 'assistant' },
  { id: 'mistral',      label: 'Mistral Large',         task_type: 'assistant' },
];

export function useAI(config, files, setFiles, activeFile, editorLanguage, showToast, supabase, currentProject, setShowSettings) {
  const [activeAI, setActiveAI]                   = useState('Idle');
  const [isAiWorking, setIsAiWorking]             = useState(false);
  const [selectedModel, setSelectedModel]         = useState('gemini');

  // Chat
  const [chatMessages, setChatMessages]           = useState([
    { role: 'assistant', content: 'Welcome to AetherFlow 4.0! I now have smart context indexing — I\'ll automatically send the most relevant files. Ask me anything!' }
  ]);
  const [chatInput, setChatInput]                 = useState('');
  const [isStreaming, setIsStreaming]             = useState(false);

  // Load chat history from workspace files
  useEffect(() => {
    if (files && files['.aetherflow/chat.json']) {
      try {
        const parsed = JSON.parse(files['.aetherflow/chat.json']);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChatMessages(parsed);
          return;
        }
      } catch (e) {
        console.error("Failed to parse chat history:", e);
      }
    }
    setChatMessages([
      { role: 'assistant', content: 'Welcome to AetherFlow 4.0! I now have smart context indexing — I\'ll automatically send the most relevant files. Ask me anything!' }
    ]);
  }, [currentProject]);

  // Save chat history to workspace files
  useEffect(() => {
    if (isAiWorking || isStreaming) return;
    if (chatMessages.length === 1 && chatMessages[0].content.startsWith("Welcome to AetherFlow")) return;
    
    setFiles(prev => {
      const chatStr = JSON.stringify(chatMessages, null, 2);
      if (prev['.aetherflow/chat.json'] === chatStr) return prev;
      return {
        ...prev,
        '.aetherflow/chat.json': chatStr
      };
    });
  }, [chatMessages, isAiWorking, isStreaming, setFiles]);

  // Pipeline
  const [pipelineResults, setPipelineResults]     = useState(null);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [pipelineProgress, setPipelineProgress]   = useState(0);

  // Generation
  const [genStep, setGenStep]                     = useState(1);
  const [genPrompt, setGenPrompt]                 = useState('');
  const [genPlan, setGenPlan]                     = useState(null);
  const [genFilesProgress, setGenFilesProgress]   = useState({});
  const [genPipelineScore, setGenPipelineScore]   = useState(null);
  const [genResults, setGenResults]               = useState(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  // Bottom panel & Diff Viewer
  const [bottomPanelOpen, setBottomPanelOpen]     = useState(false);
  const [diffData, setDiffData]                   = useState(null); // { original, modified, filename }

  // ─── 10-Layer Pipeline ───────────────────────────────────────────────────────
  const run10LayerCheck = useCallback(async () => {
    if (!config.pipelineUrl) {
      showToast('Pipeline Worker URL is missing. Opening Settings…', 'warning');
      if (setShowSettings) setShowSettings(true);
      return;
    }

    setIsPipelineRunning(true);
    setBottomPanelOpen(true);
    setPipelineProgress(10);
    setActiveAI('Groq & Gemini');
    showToast('Starting codebase-wide analysis…', 'info');

    const timer = setInterval(() => setPipelineProgress(p => p < 90 ? p + 10 : p), 1000);

    try {
      const res = await fetch(config.pipelineUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files, activeFile, language: editorLanguage }),
      });

      clearInterval(timer);
      if (!res.ok) throw new Error(`Pipeline returned status ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedLayers = {};
      let finalReport = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            try {
              const payload = JSON.parse(trimmed.slice(6));
              if (payload.key && payload.result) {
                accumulatedLayers[payload.key] = payload.result.score !== undefined ? payload.result.score : 5;
                setPipelineResults(prev => ({ ...prev, layers: { ...accumulatedLayers } }));
                if (payload.index) setPipelineProgress(Math.min(90, Math.round((payload.index / 9) * 90)));
              } else if (payload.overall_score !== undefined) {
                finalReport = payload;
                const compatibleLayers = {};
                Object.entries(payload.layers || {}).forEach(([k, v]) => {
                  compatibleLayers[k] = (v && typeof v === 'object') ? (v.score ?? 5) : (v || 5);
                });
                finalReport.layers = compatibleLayers;
                setPipelineResults(finalReport);
              }
            } catch (e) { console.error('SSE parse error:', e); }
          }
        }
      }

      if (!finalReport) throw new Error('Pipeline completed without synthesis report');

      setPipelineProgress(100);
      setActiveAI('Idle');
      setIsPipelineRunning(false);
      showToast(`Analysis complete! Quality Score: ${finalReport.overall_score}/100`, 'success');

      if (supabase && currentProject) {
        await supabase.rpc('save_check_result', {
          p_project_id: currentProject.id,
          p_overall_score: finalReport.overall_score,
          p_layer_results: finalReport.layers,
          p_ai_models_used: ['Groq Llama 3', 'Gemini 2.0 Flash', 'MiniMax M2.7'],
          p_fix_suggestions: { fixes: finalReport.top_fixes },
        });
      }
    } catch (err) {
      clearInterval(timer);
      setIsPipelineRunning(false);
      setActiveAI('Idle');
      showToast('Pipeline failed: ' + err.message, 'error');
    }
  }, [config, files, activeFile, editorLanguage, showToast, setShowSettings, supabase, currentProject]);

  // ─── Auto-Fix with Diff Viewer ───────────────────────────────────────────────
  const applyAutoFix = useCallback(async (issueDescription, line) => {
    if (!config.routerUrl) {
      showToast('AI Router URL is missing. Opening Settings…', 'warning');
      if (setShowSettings) setShowSettings(true);
      return;
    }

    showToast(`AI is analysing issue on line ${line}…`, 'info');
    setActiveAI('Gemini 2.0 Flash');
    setIsAiWorking(true);

    const originalCode = files[activeFile] || '';

    try {
      const promptText = `File: "${activeFile}"\n\`\`\`${editorLanguage}\n${originalCode}\n\`\`\`\n\nIssue on line ${line || 'unknown'}: "${issueDescription}".\nFix this issue. Return ONLY the complete, raw, updated source code. No markdown wrappers, no explanations.`;

      const res = await fetch(config.routerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_type: 'logic',
          prompt: promptText,
          system_prompt: 'You are the Senior Refactoring Engine. Output raw code content only.',
        }),
      });

      if (!res.ok) throw new Error('Router fix failed');
      const data = await res.json();

      let fixedCode = data.result || '';
      const codeBlockRegex = /```[a-zA-Z]*\r?\n([\s\S]*?)```/;
      const match = fixedCode.match(codeBlockRegex);
      if (match) fixedCode = match[1];
      else if (fixedCode.trim().startsWith('```')) {
        fixedCode = fixedCode.trim().replace(/^```[a-zA-Z]*\r?\n?/, '').replace(/\r?\n?```$/, '');
      }

      // Show Diff Viewer instead of applying immediately
      setDiffData({
        original: originalCode,
        modified: fixedCode.trim(),
        filename: activeFile,
      });
    } catch (err) {
      showToast('Fix failed: ' + err.message, 'error');
    } finally {
      setIsAiWorking(false);
      setActiveAI('Idle');
    }
  }, [config, files, activeFile, editorLanguage, showToast, setShowSettings]);

  const acceptAutoFix = useCallback(() => {
    if (!diffData) return;
    setFiles(prev => ({ ...prev, [diffData.filename]: diffData.modified }));
    setDiffData(null);
    showToast('Auto-fix applied!', 'success');
    setTimeout(() => run10LayerCheck(), 500);
  }, [diffData, setFiles, showToast, run10LayerCheck]);

  const discardAutoFix = useCallback(() => {
    setDiffData(null);
    showToast('Auto-fix discarded.', 'info');
  }, [showToast]);

  // ─── Streaming AI Chat ───────────────────────────────────────────────────────
  const askAI = useCallback(async () => {
    if (!chatInput.trim()) return;
    if (!config.routerUrl) {
      showToast('AI Router URL is missing. Opening Settings…', 'warning');
      if (setShowSettings) setShowSettings(true);
      return;
    }

    trackFileAccess(activeFile);

    const userMsg = { role: 'user', content: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setIsAiWorking(true);
    setIsStreaming(true);
    setActiveAI(AI_MODELS.find(m => m.id === selectedModel)?.label || 'Gemini 2.0 Flash');

    // Add streaming placeholder message
    const streamingMsgId = Date.now();
    setChatMessages(prev => [...prev, { role: 'assistant', content: '', streaming: true, id: streamingMsgId }]);

    try {
      const context = buildSmartContext(files, activeFile, files[activeFile]);
      const promptText = `[Smart Codebase Context]\n${context}\n\n[User Query]\n${userMsg.content}`;

      const res = await fetch(config.routerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType: 'assistant',
          messages: [
            {
              role: 'system',
              content: 'You are the AetherFlow Codebase Architect. You have complete context of all files in the project workspace. Help the user answer questions, reference relationships, or write cross-module logic.'
            },
            {
              role: 'user',
              content: promptText
            }
          ],
          stream: true
        }),
      });

      if (!res.ok) throw new Error('Router request failed');

      // Try SSE streaming first, fall back to JSON
      const contentType = res.headers.get('content-type') || '';
      let fullContent = '';

      if (contentType.includes('text/event-stream')) {
        // SSE streaming
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('data: ')) {
              try {
                const payload = JSON.parse(trimmed.slice(6));
                if (payload.token) {
                  fullContent += payload.token;
                  setChatMessages(prev => prev.map(m =>
                    m.id === streamingMsgId ? { ...m, content: fullContent } : m
                  ));
                } else if (payload.result) {
                  fullContent = payload.result;
                }
              } catch {}
            }
          }
        }
      } else {
        // Standard JSON response – simulate streaming by progressively revealing text
        const data = await res.json();
        fullContent = data.result || '';
        const words = fullContent.split(' ');
        let revealed = '';
        for (const word of words) {
          revealed += (revealed ? ' ' : '') + word;
          const snapshot = revealed;
          setChatMessages(prev => prev.map(m =>
            m.id === streamingMsgId ? { ...m, content: snapshot } : m
          ));
          await new Promise(r => setTimeout(r, 18));
        }
      }

      // Finalize message (remove streaming flag)
      setChatMessages(prev => prev.map(m =>
        m.id === streamingMsgId ? { role: 'assistant', content: fullContent } : m
      ));

    } catch (err) {
      setChatMessages(prev => prev.map(m =>
        m.id === streamingMsgId ? { role: 'assistant', content: `Error: ${err.message}` } : m
      ));
    } finally {
      setIsAiWorking(false);
      setIsStreaming(false);
      setActiveAI('Idle');
    }
  }, [chatInput, config, files, activeFile, selectedModel, showToast, setShowSettings]);

  // ─── Generate Plan ───────────────────────────────────────────────────────────
  const generatePlan = useCallback(async () => {
    if (!genPrompt.trim()) return;
    if (!config.generatorUrl) {
      showToast('Generator Worker URL is missing. Opening Settings…', 'warning');
      if (setShowSettings) setShowSettings(true);
      return;
    }

    setGenStep(2);
    setGenPlan(null);
    showToast('Analysing description…', 'info');

    try {
      const res = await fetch(`${config.generatorUrl}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: genPrompt }),
      });
      if (!res.ok) throw new Error('Plan generation failed');
      const plan = await res.json();
      setGenPlan(plan);
    } catch (err) {
      showToast(err.message, 'error');
      setGenStep(1);
    }
  }, [genPrompt, config, showToast, setShowSettings]);

  // ─── Execute Code Generation ─────────────────────────────────────────────────
  const executeCodeGeneration = useCallback(async () => {
    if (!genPlan) return;
    setGenStep(3);

    const prog = {};
    genPlan.files.forEach(f => { prog[f] = 'generating'; });
    setGenFilesProgress(prog);

    try {
      const res = await fetch(`${config.generatorUrl}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: genPrompt,
          files: genPlan.files,
          tech_stack: genPlan.tech_stack,
        }),
      });
      if (!res.ok) throw new Error('Code generation failed');
      const data = await res.json();

      setGenResults(data);
      setGenPipelineScore(data.overall_score);
      setFiles(data.files);

      const finalProg = {};
      genPlan.files.forEach(f => { finalProg[f] = 'done'; });
      setGenFilesProgress(finalProg);
      setGenStep(4);
      showToast('Code generation completed!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
      setGenStep(2);
    }
  }, [genPlan, genPrompt, config, setFiles, showToast]);

  return {
    activeAI, setActiveAI,
    isAiWorking, setIsAiWorking,
    isStreaming,
    selectedModel, setSelectedModel,
    chatMessages, setChatMessages,
    chatInput, setChatInput,
    pipelineResults, setPipelineResults,
    isPipelineRunning, setIsPipelineRunning,
    pipelineProgress, setPipelineProgress,
    genStep, setGenStep,
    genPrompt, setGenPrompt,
    genPlan, setGenPlan,
    genFilesProgress, setGenFilesProgress,
    genPipelineScore, setGenPipelineScore,
    genResults, setGenResults,
    showGenerateModal, setShowGenerateModal,
    bottomPanelOpen, setBottomPanelOpen,
    diffData, setDiffData,
    run10LayerCheck,
    applyAutoFix,
    acceptAutoFix,
    discardAutoFix,
    askAI,
    generatePlan,
    executeCodeGeneration,
  };
}
