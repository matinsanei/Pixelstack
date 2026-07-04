// src/pages/plugin-installer/index.tsx
import React, { useState, useEffect } from 'react';
import { loadFromNPM, loadFromGitHub, loadFromLocal, uploadComponent } from '../../services/pluginApi';

const INSTALL_TABS = {
  NPM: 'npm',
  GITHUB: 'github',
  UPLOAD: 'upload',
  LOCAL: 'local',
} as const;

type InstallTab = typeof INSTALL_TABS[keyof typeof INSTALL_TABS];

interface UploadMeta {
  version: string;
  author: string;
  license: string;
}

interface LoadResponse {
  plugin?: {
    name?: string;
    id?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export default function PluginInstaller(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<InstallTab>(INSTALL_TABS.NPM);
  const [loading, setLoading] = useState<boolean>(false);
  const [npmPackage, setNpmPackage] = useState<string>('');
  const [npmVersion, setNpmVersion] = useState<string>('');
  const [githubRepo, setGithubRepo] = useState<string>('');
  const [githubRef, setGithubRef] = useState<string>('main');
  const [localPath, setLocalPath] = useState<string>('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadMeta, setUploadMeta] = useState<UploadMeta>({ 
    version: '1.0.0', 
    author: '', 
    license: 'MIT' 
  });
  const [result, setResult] = useState<LoadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Read pluginId from URL query (if coming from Plugin Hub)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pluginId = params.get('pluginId');
    if (pluginId) {
      setActiveTab(INSTALL_TABS.NPM);
      setNpmPackage(pluginId);
    }
  }, []);

  const handleInstall = async (): Promise<void> => {
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      let response: LoadResponse;
      
      switch (activeTab) {
        case INSTALL_TABS.NPM:
          const versionParam = npmVersion || undefined;
          response = await loadFromNPM(npmPackage, versionParam);
          break;
          
        case INSTALL_TABS.GITHUB:
          response = await loadFromGitHub(githubRepo, githubRef);
          break;
          
        case INSTALL_TABS.LOCAL:
          response = await loadFromLocal(localPath);
          break;
          
        case INSTALL_TABS.UPLOAD:
          if (!uploadFile) throw new Error('Please select a file');
          response = await uploadComponent(uploadFile, uploadMeta);
          break;
          
        default:
          throw new Error('Invalid tab');
      }
      
      setResult(response);
      setTimeout(() => {
        window.location.href = '/plugins';
      }, 1500);
    } catch (err: unknown) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0] || null;
    setUploadFile(file);
  };

  const handleUploadMetaChange = (field: keyof UploadMeta, value: string): void => {
    setUploadMeta(prev => ({ ...prev, [field]: value }));
  };

  const getPluginName = (): string => {
    if (!result?.plugin?.name) return '';
    return result.plugin.name;
  };

  return (
    <div className="min-h-screen bg-[var(--color-background)] relative overflow-hidden">
      {/* Ambient Background Orbs - exactly like Plugin Dashboard */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-emerald-500/10 to-blue-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 max-w-2xl mx-auto p-6 sm:p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-black text-white tracking-tight">Install New Plugin</h1>
          <p className="text-sm text-white/50 mt-2">
            Add new capabilities from NPM, GitHub, local file or upload a component
          </p>
        </div>

        {/* Glass Card */}
        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-6 sm:p-8 shadow-xl">
          {/* Tabs */}
          <div className="flex border-b border-white/[0.08] mb-6">
            {(Object.values(INSTALL_TABS) as InstallTab[]).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`relative px-4 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  {tab.toUpperCase()}
                  {isActive && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="space-y-4">
            {activeTab === INSTALL_TABS.NPM && (
              <>
                <input
                  type="text"
                  placeholder="Package name (e.g., @acme/my-plugin)"
                  value={npmPackage}
                  onChange={(e) => setNpmPackage(e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
                <input
                  type="text"
                  placeholder="Version (optional)"
                  value={npmVersion}
                  onChange={(e) => setNpmVersion(e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
              </>
            )}

            {activeTab === INSTALL_TABS.GITHUB && (
              <>
                <input
                  type="text"
                  placeholder="GitHub repo (owner/repo)"
                  value={githubRepo}
                  onChange={(e) => setGithubRepo(e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
                <input
                  type="text"
                  placeholder="Branch/tag (default: main)"
                  value={githubRef}
                  onChange={(e) => setGithubRef(e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
              </>
            )}

            {activeTab === INSTALL_TABS.LOCAL && (
              <input
                type="text"
                placeholder="Absolute path to plugin.json"
                value={localPath}
                onChange={(e) => setLocalPath(e.target.value)}
                className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
              />
            )}

            {activeTab === INSTALL_TABS.UPLOAD && (
              <div className="space-y-4">
                <div>
                  <input
                    type="file"
                    accept=".tsx,.jsx,.ts,.js"
                    onChange={handleFileChange}
                    className="block w-full text-sm text-white/60 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-medium file:bg-white/10 file:text-white hover:file:bg-white/20 cursor-pointer"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Version (default 1.0.0)"
                  value={uploadMeta.version}
                  onChange={(e) => handleUploadMetaChange('version', e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
                <input
                  type="text"
                  placeholder="Author"
                  value={uploadMeta.author}
                  onChange={(e) => handleUploadMetaChange('author', e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
                <input
                  type="text"
                  placeholder="License (default MIT)"
                  value={uploadMeta.license}
                  onChange={(e) => handleUploadMetaChange('license', e.target.value)}
                  className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
                />
              </div>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span className="text-sm">{error}</span>
            </div>
          )}

          {/* Success Message */}
          {result && (
            <div className="mt-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-3 text-emerald-400">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span className="text-sm">Plugin {getPluginName()} installed successfully. Redirecting…</span>
            </div>
          )}

          {/* Install Button */}
          <button
            onClick={handleInstall}
            disabled={loading}
            className="mt-8 w-full py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold text-sm shadow-lg shadow-purple-500/20 hover:shadow-purple-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
                Installing...
              </>
            ) : (
              'Install Plugin'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}