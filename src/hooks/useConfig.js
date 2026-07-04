import { useState, useCallback } from 'react';
import { KEY_MAP } from '../utils/constants';

export function useConfig() {
  const [config, setConfig] = useState({
    supabaseUrl: localStorage.getItem("AF_SUPABASE_URL") || "",
    supabaseAnonKey: localStorage.getItem("AF_SUPABASE_ANON_KEY") || "",
    routerUrl: localStorage.getItem("AF_ROUTER_URL") || "",
    pipelineUrl: localStorage.getItem("AF_PIPELINE_URL") || "",
    generatorUrl: localStorage.getItem("AF_GENERATOR_URL") || "",
    deployUrl: localStorage.getItem("AF_DEPLOY_URL") || "",


  });

  const handleSaveSettings = useCallback((newSettings) => {
    // Explicit key mapping fix (no more broken regex)
    Object.entries(newSettings).forEach(([key, value]) => {
      const storageKey = KEY_MAP[key];
      if (storageKey) {
        localStorage.setItem(storageKey, value);
      }
    });
    
    // Update state
    setConfig(prev => ({ ...prev, ...newSettings }));
  }, []);

  return { config, setConfig, handleSaveSettings };
}
