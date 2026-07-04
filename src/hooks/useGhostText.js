import { useRef, useCallback } from 'react';

/**
 * useGhostText – registers an inline completions provider in Monaco
 * that calls the AI router for ghost text suggestions on Ctrl+Space.
 */
export function useGhostText(monacoRef, editorRef, config, files, activeFile, editorLanguage) {
  const pendingRef = useRef(null);
  const disposableRef = useRef(null);

  const register = useCallback((monaco) => {
    if (!monaco || !config?.routerUrl) return;

    // Clean up previous provider
    if (disposableRef.current) {
      disposableRef.current.dispose();
    }

    disposableRef.current = monaco.languages.registerInlineCompletionsProvider('*', {
      provideInlineCompletions: async (model, position) => {
        if (!config.routerUrl) return { items: [] };

        // Debounce: cancel previous pending request
        if (pendingRef.current) clearTimeout(pendingRef.current);

        return new Promise((resolve) => {
          pendingRef.current = setTimeout(async () => {
            try {
              const lineContent = model.getLineContent(position.lineNumber);
              const textBefore = model.getValueInRange({
                startLineNumber: Math.max(1, position.lineNumber - 10),
                startColumn: 1,
                endLineNumber: position.lineNumber,
                endColumn: position.column,
              });

              const res = await fetch(config.routerUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  task_type: 'logic',
                  prompt: `You are a code completion engine. Complete the following ${editorLanguage} code. Return ONLY the completion text (no explanation, no markdown, no repeating existing code):\n\n${textBefore}`,
                  system_prompt: 'You are an expert code completion engine. Return only the code completion that should follow the cursor position. No explanations.',
                }),
              });

              if (!res.ok) { resolve({ items: [] }); return; }
              const data = await res.json();
              const completion = (data.result || '').trim();

              if (!completion) { resolve({ items: [] }); return; }

              resolve({
                items: [{
                  insertText: completion,
                  range: {
                    startLineNumber: position.lineNumber,
                    startColumn: position.column,
                    endLineNumber: position.lineNumber,
                    endColumn: position.column,
                  },
                }],
              });
            } catch {
              resolve({ items: [] });
            }
          }, 600);
        });
      },
      freeInlineCompletions: () => {},
    });
  }, [config, editorLanguage]);

  const dispose = useCallback(() => {
    if (disposableRef.current) {
      disposableRef.current.dispose();
      disposableRef.current = null;
    }
  }, []);

  return { register, dispose };
}
