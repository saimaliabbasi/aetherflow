import React, { useState, useRef, useEffect } from "react";
import ConfirmModal from './components/ConfirmModal';
import { useSupabase } from "./hooks/useSupabase";
import { useFiles } from "./hooks/useFiles";
import { useAI } from "./hooks/useAI";
import { useAutosave } from "./hooks/useAutosave";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useToast } from "./hooks/useToast";
import { useResizable } from "./hooks/useResizable";
import { useConfig } from "./hooks/useConfig";

import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { EditorPanel } from "./components/EditorPanel";
import { RightPanel } from "./components/RightPanel";
import { BottomPanel } from "./components/BottomPanel";
import { NotificationStack } from "./components/NotificationStack";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { InputModal } from "./components/InputModal";
import { DiffViewer } from "./components/DiffViewer";
import { OnboardingWizard } from "./components/OnboardingWizard";
import { StatusBar } from "./components/StatusBar";
import { compileSandbox } from "./utils/sandboxCompiler";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { CursorTrail } from "./components/CursorTrail";
import { ParticleCanvas } from "./components/ParticleCanvas";
import { AgMode } from "./components/AgMode";

const SettingsModal = React.lazy(() => import("./components/SettingsModal").then(m => ({ default: m.SettingsModal })));
const GenerateModal = React.lazy(() => import("./components/GenerateModal").then(m => ({ default: m.GenerateModal })));
const DeployModal = React.lazy(() => import("./components/DeployModal").then(m => ({ default: m.DeployModal })));
const CommandPalette = React.lazy(() => import("./components/CommandPalette").then(m => ({ default: m.CommandPalette })));
const FileSearchModal = React.lazy(() => import("./components/FileSearchModal").then(m => ({ default: m.FileSearchModal })));

export default function App() {
  const { toasts, toast, showToast, dismissToast } = useToast();
  const { config, handleSaveSettings } = useConfig();

  const [isAgMode, setIsAgMode] = useState(() => localStorage.getItem("aether_ag_mode") === "true");

  const toggleAgMode = () => {
    setIsAgMode(prev => {
      const next = !prev;
      localStorage.setItem("aether_ag_mode", next ? "true" : "false");
      if (next) {
        showToast("Antigravity engine active — deep reasoning activated!", "success");
      } else {
        showToast("Standard engine active", "info");
      }
      return next;
    });
  };

  useEffect(() => {
    if (isAgMode) {
      document.body.classList.add("ag-mode");
    } else {
      document.body.classList.remove("ag-mode");
    }
  }, [isAgMode]);
  
  const {
    supabase, user,
    projects, currentProject, setCurrentProject,
    snapshots, loadProjects, loadSnapshots
  } = useSupabase(config, showToast);

  const {
    files, setFiles,
    activeFile, setActiveFile,
    editorLanguage
  } = useFiles();

  // Editor specific state & refs
  const editorRef = useRef(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activePanel, setActivePanel] = useState("files"); // 'files' | 'projects' | 'history'
  const [rightPanelTab, setRightPanelTab] = useState("chat"); // 'chat' | 'preview'
  const [showSettings, setShowSettings] = useState(false);
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showFileSearch, setShowFileSearch] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem("aether_onboarded"));

  // Resizable Panels Width/Height
  const rightPanelResizer = useResizable({ initial: 380, min: 280, max: 800, direction: "horizontal", invert: true });
  const bottomPanelResizer = useResizable({ initial: 240, min: 140, max: 500, direction: "vertical", invert: true });

  // Input Modals States
  const [showSaveProjectModal, setShowSaveProjectModal] = useState(false);
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [showJumpToLineModal, setShowJumpToLineModal] = useState(false);
  const [renameData, setRenameData] = useState(null); // { path }
  const [repoUrl, setRepoUrl] = useState('');
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });

  // VS Code-style Status Bar cursor position
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 });

  // Tab management state
  const [openTabs, setOpenTabs] = useState(["index.html"]);

  const ai = useAI(
    config, files, setFiles, activeFile, editorLanguage, showToast,
    supabase, currentProject, setShowSettings
  );

  // Deploy state
  const [deployStep, setDeployStep] = useState(1);
  const [deployLogs, setDeployLogs] = useState([]);
  const [deployUrl, setDeployUrl] = useState("");
  const [openFolders, setOpenFolders] = useState({});
  const [isDeploying, setIsDeploying] = useState(false);

  // Sandbox compilation hook
  const [previewUrl, setPreviewUrl] = useState("");
  
  useEffect(() => {
    if (rightPanelTab === "preview") {
      try {
        const url = compileSandbox(files);
        setPreviewUrl(prevUrl => {
          if (prevUrl) URL.revokeObjectURL(prevUrl);
          return url;
        });
      } catch (err) {
        showToast("Failed to compile sandbox: " + err.message, "error");
      }
    }
  }, [rightPanelTab, files, showToast]);

  // Sync activeFile if it gets closed from tabs
  useEffect(() => {
    if (openTabs.length > 0 && !openTabs.includes(activeFile)) {
      setActiveFile(openTabs[openTabs.length - 1]);
    }
  }, [openTabs, activeFile, setActiveFile]);

  const { saveProject } = useAutosave(
    files, editorLanguage, ai.pipelineResults, supabase, currentProject, user,
    setCurrentProject, loadProjects, showToast, () => setShowSaveProjectModal(true)
  );

  useKeyboardShortcuts({
    saveProject,
    run10LayerCheck: ai.run10LayerCheck,
    setGenStep: ai.setGenStep,
    setShowGenerateModal: ai.setShowGenerateModal,
    setShowCommandPalette,
    setShowShortcuts,
    setShowFileSearch,
  });

  const jumpToLine = (lineNumber) => {
    if (editorRef.current && lineNumber) {
      editorRef.current.revealLineInCenter(lineNumber);
      editorRef.current.setPosition({ lineNumber: Number(lineNumber), column: 1 });
      editorRef.current.focus();
      showToast(`Scrolled to line ${lineNumber}`, "info");
    }
  };

  const handleCreateFile = (name) => {
    if (files[name] !== undefined) {
      showToast("A file with that name already exists.", "warning");
      return;
    }
    setFiles(prev => ({ ...prev, [name]: "" }));
    setActiveFile(name);
    setShowNewFileModal(false);
    showToast(`Created file ${name}`, "success");
  };

  const handleRenameFile = (newName) => {
    if (!renameData) return;
    const oldPath = renameData.path;
    if (oldPath === newName) {
      setRenameData(null);
      return;
    }
    if (files[newName] !== undefined) {
      showToast("A file with that name already exists.", "warning");
      return;
    }
    setFiles(prev => {
      const next = { ...prev };
      next[newName] = next[oldPath];
      delete next[oldPath];
      return next;
    });
    setOpenTabs(prev => prev.map(t => t === oldPath ? newName : t));
    if (activeFile === oldPath) setActiveFile(newName);
    setRenameData(null);
    showToast("File renamed successfully", "success");
  };

  const handleSaveProjectConfirm = async (name) => {
    setShowSaveProjectModal(false);
    await saveProject(name);
  };

  const handleCreateSnapshotConfirm = async (name) => {
    setShowSnapshotModal(false);
    if (!supabase || !currentProject) return;
    try {
      const { error } = await supabase.rpc("create_snapshot", {
        p_project_id: currentProject.id,
        p_snapshot_name: name
      });
      if (error) throw error;
      showToast("Project version snapshot created!", "success");
      loadSnapshots(supabase, currentProject.id);
    } catch (err) {
      showToast("Snapshot creation failed: " + err.message, "error");
    }
  };

  const rollbackSnapshot = async (snapshotId) => {
    if (!supabase) return;
    setConfirmModal({
      open: true,
      title: 'Rollback Confirmation',
      message: 'Are you sure you want to rollback all files? Unsaved edits will be lost.',
      onConfirm: async () => {
        try {
          const { data, error } = await supabase.rpc('rollback_to_snapshot', { p_snapshot_id: snapshotId });
          if (error) throw error;
          setFiles(data.files || {});
          const keys = Object.keys(data.files || {});
          if (keys.length > 0) setActiveFile(keys[0]);
          showToast('Workspace rolled back successfully!', 'success');
        } catch (err) {
          showToast('Rollback failed: ' + err.message, 'error');
        }
      }
    });
  };

  const deleteProject = async (projId, e) => {
    e.stopPropagation();
    setConfirmModal({
      open: true,
      title: 'Delete Project',
      message: 'Are you sure you want to delete this project?',
      onConfirm: async () => {
        try {
          const { error } = await supabase.from('projects').delete().eq('id', projId);
          if (error) throw error;
          if (currentProject?.id === projId) {
            setCurrentProject(null);
            setFiles({ "index.html": "" });
          }
          loadProjects(supabase, user?.id);
          showToast('Project deleted', 'success');
        } catch (err) {
          showToast('Delete failed: ' + err.message, 'error');
        }
      }
    });
  };

  const openProject = (proj) => {
    setCurrentProject(proj);
    setFiles(proj.files || {});
    const fileKeys = Object.keys(proj.files || {});
    if (fileKeys.length > 0) setActiveFile(fileKeys[0]);
    setOpenTabs(fileKeys.length > 0 ? [fileKeys[0]] : ["index.html"]);
    showToast(`Loaded project: ${proj.project_name}`, "success");
  };

  const startDeployment = async (method) => {
    if (!config.deployUrl) {
      showToast("Deployment Worker URL is missing.", "warning");
      return;
    }

    setDeployStep(2);
    setDeployLogs([{ text: "Initialising deployment pipeline...", time: new Date().toLocaleTimeString() }]);
    setIsDeploying(true);

    const pushLog = (text) => {
      setDeployLogs(prev => [...prev, { text, time: new Date().toLocaleTimeString() }]);
    };

    try {
      const projName = currentProject?.project_name || "aetherflow-project";

      if (method === "direct") {
        pushLog("Uploading files directly to Vercel...");
        
        const res = await fetch(`${config.deployUrl}/deploy/vercel-direct`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectName: projName, files })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Deployment failed");

        setDeployUrl(data.deployUrl);
        pushLog("✓ Project published!");
        pushLog(`Live URL: ${data.deployUrl}`);
        setDeployStep(3);

        if (supabase && currentProject && user) {
          await supabase.rpc("mark_deployed", {
            p_project_id: currentProject.id, p_deploy_url: data.deployUrl, p_platform: "vercel", p_status: "live"
          });
          loadProjects(supabase, user.id);
        }

      } else {
        pushLog(`Creating new GitHub repository... Repo Name: ${projName.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`);

        const res = await fetch(`${config.deployUrl}/deploy/vercel-git`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectName: projName, files })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "GitHub linking failed");

        setRepoUrl(data.repoUrl);
        pushLog("✓ GitHub repository created.");
        pushLog("✓ Source files pushed to main branch.");
        pushLog("Linking repository to Vercel and building...");

        const deployId = data.deploymentId;
        let isDone = false;
        let retries = 0;

        while (!isDone && retries < 20) {
          retries++;
          await new Promise(r => setTimeout(r, 3000));
          
          const statusRes = await fetch(`${config.deployUrl}/deploy/status?deploymentId=${deployId}`);

          if (statusRes.ok) {
            const statusData = await statusRes.json();
            pushLog(`Building... Current status: ${statusData.status}`);
            
            if (statusData.status === "READY") {
              setDeployUrl(statusData.url);
              pushLog("✓ Build successful!");
              pushLog(`Live URL: ${statusData.url}`);
              setDeployStep(3);
              isDone = true;

              if (supabase && currentProject && user) {
                await supabase.rpc("mark_deployed", {
                  p_project_id: currentProject.id, p_deploy_url: statusData.url, p_platform: "vercel", p_status: "live"
                });
                loadProjects(supabase, user.id);
              }
            } else if (statusData.status === "ERROR") {
              pushLog("✗ Build failed on Vercel.");
              isDone = true;
            }
          }
        }
      }
    } catch (err) {
      pushLog(`Error: ${err.message}`);
    } finally {
      setIsDeploying(false);
    }
  };

  const handleOnboardingComplete = () => {
    localStorage.setItem("aether_onboarded", "true");
    setShowOnboarding(false);
    showToast("Welcome to AetherFlow! Config completed.", "success");
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0a0f1a] text-slate-200 overflow-hidden font-sans relative">
      {/* Aurora & Particle background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="aurora-1" />
        <div className="aurora-2" />
        <ParticleCanvas isAgMode={isAgMode} />
      </div>

      <ErrorBoundary>
        <Navbar 
          user={user} currentProject={currentProject} activeFile={activeFile} activeAI={ai.activeAI} isAiWorking={ai.isAiWorking}
          setShowSettings={setShowSettings} setShowGenerateModal={ai.setShowGenerateModal} setShowDeployModal={setShowDeployModal}
          setShowShortcuts={setShowShortcuts} saveProject={saveProject} run10LayerCheck={ai.run10LayerCheck}
          selectedModel={ai.selectedModel} setSelectedModel={ai.setSelectedModel}
          isAgMode={isAgMode} toggleAgMode={toggleAgMode}
        />
      </ErrorBoundary>

      <div className="flex-1 flex overflow-hidden relative z-10">
        <ErrorBoundary>
          <Sidebar 
            isSidebarCollapsed={isSidebarCollapsed} setIsSidebarCollapsed={setIsSidebarCollapsed}
            activePanel={activePanel} setActivePanel={setActivePanel}
            files={files} setFiles={setFiles} activeFile={activeFile} setActiveFile={setActiveFile}
            projects={projects} openProject={openProject} currentProject={currentProject} deleteProject={deleteProject}
            snapshots={snapshots} createSnapshot={() => setShowSnapshotModal(true)} rollbackSnapshot={rollbackSnapshot}
            onNewFile={() => setShowNewFileModal(true)}
            onRename={(path) => setRenameData({ path })}
          />
        </ErrorBoundary>

        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 flex min-h-0">
            <ErrorBoundary>
              <EditorPanel 
                activeFile={activeFile} files={files} setFiles={setFiles} setActiveFile={setActiveFile} editorLanguage={editorLanguage}
                editorRef={editorRef} setShowCommandPalette={setShowCommandPalette}
                config={config} openTabs={openTabs} setOpenTabs={setOpenTabs}
                onCursorChange={setCursorPosition}
                applyAutoFix={ai.applyAutoFix}
                cursorPosition={cursorPosition}
              />
            </ErrorBoundary>
            <ErrorBoundary>
              <RightPanel
                rightPanelTab={rightPanelTab} setRightPanelTab={setRightPanelTab} previewUrl={previewUrl}
                chatMessages={ai.chatMessages} chatInput={ai.chatInput} setChatInput={ai.setChatInput} askAI={ai.askAI}
                isAiWorking={ai.isAiWorking} isStreaming={ai.isStreaming} activeAI={ai.activeAI}
                selectedModel={ai.selectedModel} width={rightPanelResizer.size} startDrag={rightPanelResizer.startDrag}
                files={files} activeFile={activeFile} setFiles={setFiles} showToast={showToast}
              />
            </ErrorBoundary>
          </div>
          
          <ErrorBoundary>
            <BottomPanel 
              bottomPanelOpen={ai.bottomPanelOpen} setBottomPanelOpen={ai.setBottomPanelOpen}
              isPipelineRunning={ai.isPipelineRunning} pipelineProgress={ai.pipelineProgress} pipelineResults={ai.pipelineResults}
              applyAutoFix={ai.applyAutoFix} jumpToLine={jumpToLine}
              height={bottomPanelResizer.size} startDrag={bottomPanelResizer.startDrag}
            />
          </ErrorBoundary>
        </div>
      </div>

      {/* VS Code Status Bar */}
      <ErrorBoundary>
        <StatusBar
          cursorPosition={cursorPosition}
          editorLanguage={editorLanguage}
          activeAI={ai.activeAI}
          isAiWorking={ai.isAiWorking}
          currentProject={currentProject}
          selectedModel={ai.selectedModel}
          isAgMode={isAgMode}
          characterCount={files[activeFile] ? files[activeFile].length : 0}
          onJumpToLineClick={() => setShowJumpToLineModal(true)}
          onLanguageClick={() => showToast(`Selected: ${editorLanguage}`, "info")}
          onModelClick={() => showToast(`Model: ${ai.selectedModel}`, "info")}
        />
      </ErrorBoundary>

      {/* Cursor trail overlay */}
      <CursorTrail />

      {/* Antigravity Mode transition effects overlay */}
      <AgMode active={isAgMode} />

      {/* Notification Toast Stack */}
      <NotificationStack toasts={toasts} onDismiss={dismissToast} />

      {/* Lazy-loaded Modals wrapped in Suspense */}
      <React.Suspense fallback={
        <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
        </div>
      }>
        {showSettings && <SettingsModal config={config} handleSaveSettings={handleSaveSettings} onClose={() => setShowSettings(false)} />}        
        {ai.showGenerateModal && (
          <GenerateModal 
            genStep={ai.genStep} setGenStep={ai.setGenStep} genPrompt={ai.genPrompt} setGenPrompt={ai.setGenPrompt}
            genPlan={ai.genPlan} setGenPlan={ai.setGenPlan} genFilesProgress={ai.genFilesProgress} genPipelineScore={ai.genPipelineScore}
            genResults={ai.genResults} generatePlan={ai.generatePlan} executeCodeGeneration={ai.executeCodeGeneration}
            onClose={() => ai.setShowGenerateModal(false)}
          />
        )}

        {showDeployModal && (
          <DeployModal 
            deployStep={deployStep} setDeployStep={setDeployStep} deployLogs={deployLogs} deployUrl={deployUrl} repoUrl={repoUrl}
            isDeploying={isDeploying} startDeployment={startDeployment} onClose={() => setShowDeployModal(false)}
          />
        )}

        {showCommandPalette && (
          <CommandPalette files={files} activeFile={activeFile} setActiveFile={setActiveFile} onClose={() => setShowCommandPalette(false)} />
        )}

        {showFileSearch && (
          <FileSearchModal
            files={files}
            setActiveFile={setActiveFile}
            onClose={() => setShowFileSearch(false)}
          />
        )}
      </React.Suspense>

      {/* Shortcuts Help Modal */}
      {showShortcuts && (
        <ShortcutsModal onClose={() => setShowShortcuts(false)} />
      )}

      {/* Onboarding Wizard overlay */}
      {showOnboarding && (
        <OnboardingWizard onComplete={handleOnboardingComplete} handleSaveSettings={handleSaveSettings} />
      )}

      {/* Non-blocking InputModals (replacing window.prompt()) */}
      <InputModal
        isOpen={showSaveProjectModal}
        title="Save Project"
        label="Give your project a name to save it to Supabase."
        placeholder="e.g. My Awesome App"
        defaultValue={currentProject?.project_name || ""}
        onConfirm={handleSaveProjectConfirm}
        onCancel={() => setShowSaveProjectModal(false)}
      />

      <InputModal
        isOpen={showNewFileModal}
        title="New File"
        label="Enter the name and extension of the new file."
        placeholder="e.g. style.css"
        onConfirm={handleCreateFile}
        onCancel={() => setShowNewFileModal(false)}
      />

      {renameData && (
        <InputModal
          isOpen={true}
          title="Rename File"
          label={`Enter the new name for "${renameData.path}".`}
          placeholder={renameData.path}
          defaultValue={renameData.path}
          onConfirm={handleRenameFile}
          onCancel={() => setRenameData(null)}
        />
      )}

      <InputModal
        isOpen={showSnapshotModal}
        title="Create Version Snapshot"
        label="Name your version snapshot to easily rollback later."
        placeholder={`Revision ${new Date().toLocaleTimeString()}`}
        defaultValue={`Revision ${new Date().toLocaleTimeString()}`}
        onConfirm={handleCreateSnapshotConfirm}
        onCancel={() => setShowSnapshotModal(false)}
      />

      <InputModal
        isOpen={showJumpToLineModal}
        title="Go to Line"
        label="Enter a line number to jump to in the editor."
        placeholder="e.g. 42"
        onConfirm={(ln) => { jumpToLine(ln); setShowJumpToLineModal(false); }}
        onCancel={() => setShowJumpToLineModal(false)}
      />

      {/* ConfirmModal for rollback and delete */}
      {confirmModal.open && (
        <ConfirmModal
          isOpen={true}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel="Confirm"
          confirmVariant="danger"
          onConfirm={() => {
            confirmModal.onConfirm && confirmModal.onConfirm();
            setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
          }}
          onCancel={() => setConfirmModal({ open: false, title: '', message: '', onConfirm: null })}
        />
      )}

      {/* AI Auto-Fix Diff Viewer */}
      {ai.diffData && (
        <DiffViewer
          original={ai.diffData.original}
          modified={ai.diffData.modified}
          filename={ai.diffData.filename}
          onAccept={ai.acceptAutoFix}
          onDiscard={ai.discardAutoFix}
        />
      )}
    </div>
  );
}
