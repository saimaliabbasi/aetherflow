import React, { useState, useMemo } from 'react';
import { FileIcon } from './FileIcon';
import { ContextMenu } from './ContextMenu';
import { useContextMenu } from '../hooks/useContextMenu';

function buildTree(files) {
  const tree = {};
  Object.keys(files || {}).forEach(path => {
    if (path.startsWith('.')) return;
    const parts = path.split('/');
    let node = tree;
    parts.forEach((part, i) => {
      if (i === parts.length - 1) {
        node[part] = { __file: true, __path: path };
      } else {
        if (!node[part]) node[part] = {};
        node = node[part];
      }
    });
  });
  return tree;
}

function FileTree({ node, depth = 0, activeFile, setActiveFile, onContextMenu, openFolders, toggleFolder, fileSearch }) {
  return (
    <>
      {Object.entries(node).map(([name, value]) => {
        if (value.__file) {
          const path = value.__path;
          const isActive = path === activeFile;
          if (fileSearch && !path.toLowerCase().includes(fileSearch.toLowerCase())) return null;
          return (
            <button
              key={path}
              onClick={() => setActiveFile(path)}
              onContextMenu={(e) => onContextMenu(e, path)}
              style={{ paddingLeft: depth * 12 + 8 }}
              className={`w-full flex items-center gap-2 py-1.5 pr-2 rounded-md cursor-pointer transition group text-left relative
                ${isActive ? 'bg-indigo-500/10 text-indigo-300' : 'text-slate-400 hover:bg-slate-900/40 hover:text-slate-200'}`}
            >
              <FileIcon name={name} />
              <span className="text-[11.5px] font-mono truncate flex-1">{name}</span>
              {isActive && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              )}
            </button>
          );
        }

        // Folder
        const isOpen = !!openFolders[name + depth];
        return (
          <div key={name}>
            <button
              onClick={() => toggleFolder(name + depth)}
              style={{ paddingLeft: depth * 12 + 8 }}
              className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-slate-500 hover:text-slate-300 hover:bg-slate-900/35 rounded-md transition text-left"
            >
              <span className={`text-[8px] transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`}>▶</span>
              <span className="text-[11px]">📁</span>
              <span className="text-xs font-mono text-slate-400 hover:text-slate-300 truncate">{name}</span>
            </button>
            {isOpen && (
              <FileTree
                node={value}
                depth={depth + 1}
                activeFile={activeFile}
                setActiveFile={setActiveFile}
                onContextMenu={onContextMenu}
                openFolders={openFolders}
                toggleFolder={toggleFolder}
                fileSearch={fileSearch}
              />
            )}
          </div>
        );
      })}
    </>
  );
}

export function Sidebar({
  isSidebarCollapsed, setIsSidebarCollapsed,
  activePanel, setActivePanel,
  files, setFiles, activeFile, setActiveFile,
  projects, openProject, currentProject, deleteProject,
  snapshots, createSnapshot, rollbackSnapshot,
  onNewFile,
  onRename,
}) {
  const [fileSearch, setFileSearch] = useState('');
  const [openFolders, setOpenFolders] = useState({});

  const { menu, openMenu, closeMenu } = useContextMenu();

  const tree = useMemo(() => buildTree(files), [files]);

  const toggleFolder = (key) => setOpenFolders(prev => ({ ...prev, [key]: !prev[key] }));

  const handleRename = (path) => {
    if (onRename) onRename(path);
  };

  const handleDelete = (path) => {
    setFiles(prev => {
      const next = { ...prev };
      delete next[path];
      return next;
    });
    if (activeFile === path) {
      const remaining = Object.keys(files).filter(f => f !== path);
      if (remaining.length > 0) setActiveFile(remaining[0]);
    }
  };

  const handleDuplicate = (path) => {
    const ext = path.includes('.') ? '.' + path.split('.').pop() : '';
    const base = path.replace(ext, '');
    const newName = `${base}_copy${ext}`;
    setFiles(prev => ({ ...prev, [newName]: prev[path] || '' }));
    setActiveFile(newName);
  };

  const handleActivityIconClick = (panelId) => {
    if (activePanel === panelId) {
      // Toggle collapse/expand if clicking active panel
      setIsSidebarCollapsed(prev => !prev);
    } else {
      setActivePanel(panelId);
      setIsSidebarCollapsed(false);
    }
  };

  const activityBarItems = [
    { id: 'files', label: 'Explorer', icon: '📄' },
    { id: 'projects', label: 'Projects', icon: '📚' },
    { id: 'history', label: 'History', icon: '⏪' },
  ];

  return (
    <>
      <div className="flex shrink-0 z-20 relative select-none">
        
        {/* ── ACTIVITY BAR (Left vertical strip) ── */}
        <div className="w-12 bg-slate-950/80 border-r border-slate-900 flex flex-col items-center py-3 justify-between shrink-0 z-30">
          <div className="w-full flex flex-col items-center gap-3">
            {activityBarItems.map(item => {
              const isActive = activePanel === item.id && !isSidebarCollapsed;
              return (
                <button
                  key={item.id}
                  onClick={() => handleActivityIconClick(item.id)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-150 relative group
                    ${isActive 
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' 
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                  title={item.label}
                >
                  {/* Active left glowing bar */}
                  {isActive && (
                    <div className="absolute left-0 top-2 bottom-2 w-[3px] bg-indigo-500 rounded-r shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                  )}
                  <span className="text-sm">{item.icon}</span>
                  
                  {/* Tooltip */}
                  <div className="absolute left-14 hidden group-hover:block bg-slate-950 text-slate-200 border border-slate-800 rounded px-2 py-1 text-[10px] whitespace-nowrap z-50 shadow-2xl">
                    {item.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Toggle sidebar visibility button at the bottom */}
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-300 hover:bg-slate-900 rounded-lg transition-all duration-150 text-[10px]"
            title={isSidebarCollapsed ? "Expand Sidebar Panel" : "Collapse Sidebar Panel"}
          >
            {isSidebarCollapsed ? '▶' : '◀'}
          </button>
        </div>

        {/* ── SIDEBAR PANEL CONTENT (Slidable pane) ── */}
        <div 
          className={`bg-[#0a0f1a] border-r border-slate-900 flex flex-col transition-all duration-200 ease-in-out overflow-hidden
            ${isSidebarCollapsed ? 'w-0 border-r-0' : 'w-48 md:w-52'}`}
        >
          {/* Panel Header */}
          <div className="h-9 border-b border-slate-900 flex items-center justify-between px-3 bg-slate-950/20 shrink-0 select-none">
            <span className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
              {activePanel === 'files' ? 'Explorer' : activePanel === 'projects' ? 'Projects' : 'Snapshots'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {/* Explorer (Files tree) */}
            {activePanel === 'files' && (
              <div className="p-2 animate-fade-in">
                {/* Toolbar */}
                <div className="flex items-center justify-between px-1 mb-2">
                  <span className="text-[9px] font-extrabold text-slate-600 uppercase tracking-widest">Workspace</span>
                  <button
                    onClick={onNewFile}
                    className="text-slate-500 hover:text-indigo-400 transition text-sm leading-none bg-slate-900 w-5 h-5 rounded flex items-center justify-center border border-slate-800"
                    title="New File"
                  >
                    +
                  </button>
                </div>

                {/* Search */}
                <div className="relative mb-2.5">
                  <input
                    type="text"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Fuzzy search..."
                    className="w-full bg-slate-950 border border-slate-900 rounded-lg pl-7 pr-2 py-1.5 text-[11px] text-slate-300
                      focus:border-indigo-500/80 outline-none placeholder-slate-700 font-mono"
                  />
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-700 text-[10px]">🔍</span>
                </div>

                {/* File Tree list */}
                <div className="space-y-0.5">
                  <FileTree
                    node={tree}
                    depth={0}
                    activeFile={activeFile}
                    setActiveFile={setActiveFile}
                    onContextMenu={openMenu}
                    openFolders={openFolders}
                    toggleFolder={toggleFolder}
                    fileSearch={fileSearch}
                  />
                </div>
              </div>
            )}

            {/* Projects Panel */}
            {activePanel === 'projects' && (
              <div className="p-2 animate-fade-in space-y-2">
                <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-widest px-1 block mb-2">My Sandbox Applications</span>
                {projects.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-600">
                    No projects saved yet.<br />Press Ctrl+S to save!
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {projects.map(proj => (
                      <div
                        key={proj.id}
                        onClick={() => openProject(proj)}
                        className={`p-2.5 rounded-xl border cursor-pointer transition group
                          ${currentProject?.id === proj.id
                            ? 'bg-indigo-500/10 border-indigo-500/30 shadow-md'
                            : 'bg-slate-900/30 border-slate-900 hover:border-slate-800'}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-[11.5px] text-slate-300 truncate pr-2 flex-1">{proj.project_name}</span>
                          <button
                            onClick={(e) => deleteProject(proj.id, e)}
                            className="text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] text-slate-500">{new Date(proj.updated_at).toLocaleDateString()}</span>
                          {proj.last_score > 0 && (
                            <span className={`text-[9px] px-1 py-0.25 rounded font-bold
                              ${proj.last_score >= 90 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' :
                                proj.last_score >= 70 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10' :
                                'bg-rose-500/10 text-rose-400 border border-rose-500/10'`}
                            >
                              {proj.last_score}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Version History (Snapshots) */}
            {activePanel === 'history' && (
              <div className="p-2 animate-fade-in">
                <div className="flex items-center justify-between px-1 mb-3">
                  <span className="text-[9px] font-extrabold text-slate-600 uppercase tracking-widest">Snapshots</span>
                  <button
                    onClick={createSnapshot}
                    className="text-[10px] px-2 py-0.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md transition font-semibold"
                  >
                    + snap
                  </button>
                </div>

                {!currentProject ? (
                  <div className="text-center py-8 text-xs text-slate-600">Save project first to track version history.</div>
                ) : snapshots.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-600 font-medium">No snapshots created yet.</div>
                ) : (
                  <div className="relative pl-3 border-l border-slate-900 ml-2 space-y-3.5">
                    {snapshots.map(snap => (
                      <div key={snap.id} className="relative">
                        <div className="absolute w-2 h-2 bg-indigo-500 rounded-full -left-[17px] top-1.5 border border-[#0a0f1a]" />
                        <div className="bg-slate-950/40 border border-slate-900 p-2 rounded-xl group hover:border-slate-800">
                          <div className="text-[11px] font-semibold text-slate-300 truncate">{snap.snapshot_name}</div>
                          <div className="text-[9px] text-slate-500 font-mono mb-2">{new Date(snap.created_at).toLocaleTimeString()}</div>
                          <button
                            onClick={() => rollbackSnapshot(snap.id)}
                            className="text-[9px] w-full py-1 bg-slate-900 hover:bg-slate-800 text-indigo-400 rounded-md transition opacity-0 group-hover:opacity-100 font-semibold"
                          >
                            Rollback
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Context Menu overlay */}
      <ContextMenu
        menu={menu}
        onRename={handleRename}
        onDelete={handleDelete}
        onDuplicate={handleDuplicate}
        onClose={closeMenu}
      />
    </>
  );
}
