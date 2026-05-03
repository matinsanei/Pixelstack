// src/pages/plugin-installer/index.jsx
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
    alert('Plugin installed successfully!');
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
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Install New Plugin</h1>

      {/* Tabs */}
      <div className="flex border-b mb-6">
        {(Object.values(INSTALL_TABS) as InstallTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium ${
              activeTab === tab
                ? 'border-b-2 border-blue-600 text-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.toUpperCase()}
          </button>
        ))}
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
              className="w-full border rounded-md px-3 py-2"
            />
            <input
              type="text"
              placeholder="Version (optional)"
              value={npmVersion}
              onChange={(e) => setNpmVersion(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </>
        )}

        {activeTab === INSTALL_TABS.GITHUB && (
          <>
            <input
              type="text"
              placeholder="GitHub repo (e.g., owner/repo)"
              value={githubRepo}
              onChange={(e) => setGithubRepo(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
            <input
              type="text"
              placeholder="Branch/tag (default: main)"
              value={githubRef}
              onChange={(e) => setGithubRef(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </>
        )}

        {activeTab === INSTALL_TABS.LOCAL && (
          <input
            type="text"
            placeholder="Absolute path to plugin.json (e.g., /home/user/plugins/my-plugin/plugin.json)"
            value={localPath}
            onChange={(e) => setLocalPath(e.target.value)}
            className="w-full border rounded-md px-3 py-2"
          />
        )}

        {activeTab === INSTALL_TABS.UPLOAD && (
          <div className="space-y-3">
            <input
              type="file"
              accept=".tsx,.jsx,.ts,.js"
              onChange={handleFileChange}
              className="w-full"
            />
            <input
              type="text"
              placeholder="Version (default 1.0.0)"
              value={uploadMeta.version}
              onChange={(e) => handleUploadMetaChange('version', e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
            <input
              type="text"
              placeholder="Author"
              value={uploadMeta.author}
              onChange={(e) => handleUploadMetaChange('author', e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
            <input
              type="text"
              placeholder="License (default MIT)"
              value={uploadMeta.license}
              onChange={(e) => handleUploadMetaChange('license', e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-100 text-red-700 rounded">
          {error}
        </div>
      )}
      
      {result && (
        <div className="mt-4 p-3 bg-green-100 text-green-700 rounded">
          Plugin {getPluginName()} installed successfully!
        </div>
      )}

      <button
        onClick={handleInstall}
        disabled={loading}
        className="mt-6 w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
      >
        {loading ? 'Installing...' : 'Install Plugin'}
      </button>
    </div>
  );
}