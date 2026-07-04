import { useState, useEffect } from 'react';
import { DEFAULT_FILES } from '../utils/constants';

export function useFiles() {
  const [files, setFiles] = useState(DEFAULT_FILES);
  const [activeFile, setActiveFile] = useState("index.html");
  const [fileSearch, setFileSearch] = useState("");
  const [editorLanguage, setEditorLanguage] = useState("html");

  // Sync Monaco language with active file extension
  useEffect(() => {
    if (activeFile.endsWith(".html")) setEditorLanguage("html");
    else if (activeFile.endsWith(".css")) setEditorLanguage("css");
    else if (activeFile.endsWith(".js") || activeFile.endsWith(".jsx")) setEditorLanguage("javascript");
    else if (activeFile.endsWith(".json")) setEditorLanguage("json");
    else if (activeFile.endsWith(".md")) setEditorLanguage("markdown");
    else setEditorLanguage("plaintext");
  }, [activeFile]);

  return {
    files,
    setFiles,
    activeFile,
    setActiveFile,
    fileSearch,
    setFileSearch,
    editorLanguage,
    setEditorLanguage,
  };
}
