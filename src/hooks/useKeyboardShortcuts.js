import { useEffect } from 'react';

export function useKeyboardShortcuts({
  saveProject,
  run10LayerCheck,
  setGenStep,
  setShowGenerateModal,
  setShowCommandPalette,
  setShowShortcuts,
  setShowFileSearch,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (saveProject) saveProject();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (run10LayerCheck) run10LayerCheck();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
        e.preventDefault();
        if (setGenStep) setGenStep(1);
        if (setShowGenerateModal) setShowGenerateModal(true);
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P') && !e.shiftKey) {
        e.preventDefault();
        if (setShowCommandPalette) setShowCommandPalette(prev => !prev);
      }
      // Ctrl+Shift+F – Full-text search
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        if (setShowFileSearch) setShowFileSearch(prev => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        if (setShowShortcuts) setShowShortcuts(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveProject, run10LayerCheck, setGenStep, setShowGenerateModal, setShowCommandPalette, setShowShortcuts, setShowFileSearch]);
}
