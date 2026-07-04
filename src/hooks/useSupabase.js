import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';

export function useSupabase(config, showToast) {
  const [supabase, setSupabase] = useState(null);
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [snapshots, setSnapshots] = useState([]);

  // Load Saved Projects
  const loadProjects = useCallback(async (supabaseClient, userId) => {
    try {
      const { data, error } = await supabaseClient.rpc("load_user_projects", {
        p_user_id: userId
      });
      if (error) throw error;
      setProjects(data || []);
    } catch (err) {
      showToast("Failed to load projects: " + err.message, "error");
    }
  }, [showToast]);

  // Load snapshots for current project
  const loadSnapshots = useCallback(async (client, projectId) => {
    try {
      const { data, error } = await client
        .from("project_snapshots")
        .select("id, snapshot_name, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setSnapshots(data || []);
    } catch (err) {
      console.error("Snapshots failed to load:", err);
    }
  }, []);

  // Initialize Supabase if config is provided
  useEffect(() => {
    if (config.supabaseUrl && config.supabaseAnonKey) {
      try {
        const client = createClient(config.supabaseUrl, config.supabaseAnonKey);
        setSupabase(client);
        
        // Check session
        client.auth.getSession().then(({ data: { session } }) => {
          if (session) {
            setUser(session.user);
            loadProjects(client, session.user.id);
          }
        });

        // Listen for auth changes
        const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
          if (session) {
            setUser(session.user);
            loadProjects(client, session.user.id);
          } else {
            setUser(null);
            setProjects([]);
            setSnapshots([]);
            setCurrentProject(null);
          }
        });

        return () => subscription.unsubscribe();
      } catch (err) {
        showToast("Error initializing Supabase: " + err.message, "error");
      }
    }
  }, [config.supabaseUrl, config.supabaseAnonKey, loadProjects, showToast]);

  // Load history snapshots when project is set
  useEffect(() => {
    if (supabase && currentProject) {
      loadSnapshots(supabase, currentProject.id);
    } else {
      setSnapshots([]);
    }
  }, [currentProject, supabase, loadSnapshots]);

  return {
    supabase,
    user,
    projects,
    currentProject,
    setCurrentProject,
    snapshots,
    loadProjects,
    loadSnapshots,
  };
}
