import { useEffect, useCallback, useRef } from 'react';

export function useAutosave(
  files,
  editorLanguage,
  pipelineResults,
  supabase,
  currentProject,
  user,
  setCurrentProject,
  loadProjects,
  showToast,
  // New: modal trigger for project naming (replaces prompt())
  openProjectNameModal
) {
  // Silent Save (Autosave)
  const silentSave = useCallback(async () => {
    if (!supabase || !user || !currentProject) return;
    try {
      await supabase.rpc('save_project', {
        p_id: currentProject.id,
        p_user_id: user.id,
        p_project_name: currentProject.project_name,
        p_description: currentProject.description,
        p_files: files,
        p_language: editorLanguage,
        p_last_score: pipelineResults?.overall_score || currentProject.last_score || 0,
        p_is_deployed: currentProject.is_deployed || false,
        p_deploy_url: currentProject.deploy_url || null,
      });
    } catch (e) {
      console.error('Autosave error:', e);
    }
  }, [supabase, user, currentProject, files, editorLanguage, pipelineResults]);

  const silentSaveRef = useRef(silentSave);
  useEffect(() => { silentSaveRef.current = silentSave; }, [silentSave]);

  // Manual Save – uses modal instead of prompt()
  const saveProject = useCallback(async (projNameOverride) => {
    if (!user) {
      showToast('Please log in with GitHub to save projects', 'warning');
      return;
    }
    if (!supabase) {
      showToast('Database configuration missing', 'error');
      return;
    }

    const projName = projNameOverride || currentProject?.project_name;

    // If no project name yet, trigger modal (non-blocking)
    if (!projName) {
      if (openProjectNameModal) openProjectNameModal();
      return;
    }

    showToast('Saving project…', 'info');

    try {
      const { data, error } = await supabase.rpc('save_project', {
        p_id: currentProject?.id || null,
        p_user_id: user.id,
        p_project_name: projName,
        p_description: currentProject?.description || 'Created with AetherFlow',
        p_files: files,
        p_language: editorLanguage,
        p_last_score: pipelineResults?.overall_score || currentProject?.last_score || 0,
        p_is_deployed: currentProject?.is_deployed || false,
        p_deploy_url: currentProject?.deploy_url || null,
      });

      if (error) throw error;
      setCurrentProject(data);
      loadProjects(supabase, user.id);
      showToast('Project saved successfully!', 'success');
    } catch (err) {
      showToast('Save failed: ' + err.message, 'error');
    }
  }, [user, supabase, currentProject, files, editorLanguage, pipelineResults, setCurrentProject, loadProjects, showToast, openProjectNameModal]);

  // Autosave every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (user && currentProject) silentSaveRef.current();
    }, 30000);
    return () => clearInterval(interval);
  }, [user, currentProject]);

  return { saveProject, silentSave };
}
