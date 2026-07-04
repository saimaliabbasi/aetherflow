import React, { useState } from 'react';

export function SettingsModal({ config, handleSaveSettings, onClose }) {
  const [localConfig, setLocalConfig] = useState(config);

  const handleChange = (e) => {
    setLocalConfig(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = () => {
    handleSaveSettings(localConfig);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 p-8 rounded-2xl w-full max-w-lg shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white transition">
          ✕
        </button>
        <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
          <span className="text-indigo-500">⚙️</span> Configuration
        </h2>

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
          {/* Supabase */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Supabase URL</label>
            <input type="text" name="supabaseUrl" value={localConfig.supabaseUrl} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Supabase Anon Key</label>
            <input type="password" name="supabaseAnonKey" value={localConfig.supabaseAnonKey} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>

          {/* Cloudflare Workers */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">AI Router Worker URL</label>
            <input type="text" name="routerUrl" value={localConfig.routerUrl} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">10-Layer Pipeline Worker URL</label>
            <input type="text" name="pipelineUrl" value={localConfig.pipelineUrl} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Generator Worker URL</label>
            <input type="text" name="generatorUrl" value={localConfig.generatorUrl} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Deploy Worker URL</label>
            <input type="text" name="deployUrl" value={localConfig.deployUrl} onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition" />
          </div>
          <div>
            <p className="text-xs text-slate-500 bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg">
              🔒 AI keys and deployment credentials are managed securely as Cloudflare Worker secrets.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white transition">Cancel</button>
          <button onClick={handleSave} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-lg shadow-indigo-500/20 transition active:scale-95">Save Settings</button>
        </div>
      </div>
    </div>
  );
}
