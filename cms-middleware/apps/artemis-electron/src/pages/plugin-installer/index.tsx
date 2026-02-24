import React, { useState } from 'react';
import { 
  Package, 
  Github, 
  Upload, 
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Code,
  FileCode,
  Settings
} from 'lucide-react';
import artemisAPI from '../../services/api';

type InstallSource = 'npm' | 'github' | 'local' | null;

interface InstallState {
  loading: boolean;
  success: boolean;
  error: string | null;
  manifest: any | null;
}

/**
 * Plugin Installer - Phase 26 Final Component
 * 
 * Allows users to install plugins from:
 * - NPM packages
 * - GitHub repositories
 * - Local filesystem
 * 
 * Features:
 * - Real-time manifest preview
 * - Installation progress tracking
 * - Validation before install
 */
const PluginInstaller: React.FC = () => {
  const [source, setSource] = useState<InstallSource>(null);
  const [installState, setInstallState] = useState<InstallState>({
    loading: false,
    success: false,
    error: null,
    manifest: null
  });

  // NPM form state
  const [npmPackage, setNpmPackage] = useState('');
  const [npmVersion, setNpmVersion] = useState('latest');

  // GitHub form state
  const [githubRepo, setGithubRepo] = useState('');
  const [githubRef, setGithubRef] = useState('main');

  // Local file state
  const [localFile, setLocalFile] = useState<File | null>(null);

  const resetState = () => {
    setInstallState({
      loading: false,
      success: false,
      error: null,
      manifest: null
    });
  };

  const handleInstallFromNPM = async () => {
    if (!npmPackage.trim()) {
      setInstallState(prev => ({ ...prev, error: 'Package name is required' }));
      return;
    }

    resetState();
    setInstallState(prev => ({ ...prev, loading: true }));

    try {
      const result: any = await artemisAPI.request('/api/plugins/load/npm', {
        method: 'POST',
        body: JSON.stringify({
          packageName: npmPackage,
          version: npmVersion
        })
      });

      setInstallState({
        loading: false,
        success: true,
        error: null,
        manifest: result.plugin
      });
    } catch (error: any) {
      setInstallState({
        loading: false,
        success: false,
        error: error.message || 'Failed to install from NPM',
        manifest: null
      });
    }
  };

  const handleInstallFromGitHub = async () => {
    if (!githubRepo.trim()) {
      setInstallState(prev => ({ ...prev, error: 'Repository is required' }));
      return;
    }

    resetState();
    setInstallState(prev => ({ ...prev, loading: true }));

    try {
      const result: any = await artemisAPI.request('/api/plugins/load/github', {
        method: 'POST',
        body: JSON.stringify({
          repo: githubRepo,
          ref: githubRef
        })
      });

      setInstallState({
        loading: false,
        success: true,
        error: null,
        manifest: result.plugin
      });
    } catch (error: any) {
      setInstallState({
        loading: false,
        success: false,
        error: error.message || 'Failed to install from GitHub',
        manifest: null
      });
    }
  };

  const handleInstallFromLocal = async () => {
    if (!localFile) {
      setInstallState(prev => ({ ...prev, error: 'Please select a file' }));
      return;
    }

    resetState();
    setInstallState(prev => ({ ...prev, loading: true }));

    try {
      const formData = new FormData();
      formData.append('component', localFile);

      const result: any = await artemisAPI.uploadComponent(localFile);

      setInstallState({
        loading: false,
        success: true,
        error: null,
        manifest: result.plugin || result
      });
    } catch (error: any) {
      setInstallState({
        loading: false,
        success: false,
        error: error.message || 'Failed to upload component',
        manifest: null
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLocalFile(file);
      resetState();
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <Download size={28} className="text-primary" />
              Plugin Installer
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Install plugins from NPM, GitHub, or local files
            </p>
          </div>
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-4xl mx-auto">
          {/* Source Selection */}
          {!source && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <button
                onClick={() => setSource('npm')}
                className="group p-8 rounded-xl border-2 border-border hover:border-primary bg-card hover:bg-card/80 transition-all duration-300 hover:shadow-lg"
              >
                <div className="flex flex-col items-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Package size={32} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-2">NPM Package</h3>
                    <p className="text-sm text-muted-foreground">
                      Install from npm registry using package name
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setSource('github')}
                className="group p-8 rounded-xl border-2 border-border hover:border-primary bg-card hover:bg-card/80 transition-all duration-300 hover:shadow-lg"
              >
                <div className="flex flex-col items-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Github size={32} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-2">GitHub Repository</h3>
                    <p className="text-sm text-muted-foreground">
                      Install from a GitHub repository
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setSource('local')}
                className="group p-8 rounded-xl border-2 border-border hover:border-primary bg-card hover:bg-card/80 transition-all duration-300 hover:shadow-lg"
              >
                <div className="flex flex-col items-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Upload size={32} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-2">Local File</h3>
                    <p className="text-sm text-muted-foreground">
                      Upload a React component from your computer
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* NPM Installation Form */}
          {source === 'npm' && (
            <div className="bg-card rounded-xl border border-border p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Package size={24} className="text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Install from NPM</h2>
                </div>
                <button
                  onClick={() => { setSource(null); resetState(); }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Package Name
                  </label>
                  <input
                    type="text"
                    value={npmPackage}
                    onChange={(e) => setNpmPackage(e.target.value)}
                    placeholder="@acme/my-plugin"
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Enter the npm package name (e.g., @acme/hero-banner)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Version
                  </label>
                  <input
                    type="text"
                    value={npmVersion}
                    onChange={(e) => setNpmVersion(e.target.value)}
                    placeholder="latest"
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Specify version or use "latest"
                  </p>
                </div>

                <button
                  onClick={handleInstallFromNPM}
                  disabled={installState.loading}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {installState.loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Installing...
                    </>
                  ) : (
                    <>
                      <Download size={20} />
                      Install Plugin
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* GitHub Installation Form */}
          {source === 'github' && (
            <div className="bg-card rounded-xl border border-border p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Github size={24} className="text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Install from GitHub</h2>
                </div>
                <button
                  onClick={() => { setSource(null); resetState(); }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Repository
                  </label>
                  <input
                    type="text"
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="username/repo"
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Enter GitHub repository (e.g., acme/hero-banner-plugin)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Branch/Tag/Commit
                  </label>
                  <input
                    type="text"
                    value={githubRef}
                    onChange={(e) => setGithubRef(e.target.value)}
                    placeholder="main"
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Specify branch, tag, or commit SHA
                  </p>
                </div>

                <button
                  onClick={handleInstallFromGitHub}
                  disabled={installState.loading}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {installState.loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Installing...
                    </>
                  ) : (
                    <>
                      <Download size={20} />
                      Install Plugin
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Local File Upload Form */}
          {source === 'local' && (
            <div className="bg-card rounded-xl border border-border p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Upload size={24} className="text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Upload Component</h2>
                </div>
                <button
                  onClick={() => { setSource(null); resetState(); setLocalFile(null); }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    React Component File
                  </label>
                  <div className="relative">
                    <input
                      type="file"
                      accept=".tsx,.jsx,.ts,.js"
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                    />
                    <label
                      htmlFor="file-upload"
                      className="flex items-center justify-center gap-3 w-full px-6 py-8 rounded-lg border-2 border-dashed border-border hover:border-primary bg-background hover:bg-muted cursor-pointer transition-all"
                    >
                      <FileCode size={32} className="text-muted-foreground" />
                      <div className="text-center">
                        <p className="text-foreground font-medium">
                          {localFile ? localFile.name : 'Click to select a file'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Supports .tsx, .jsx, .ts, .js files
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {localFile && (
                  <div className="p-4 rounded-lg bg-muted border border-border">
                    <div className="flex items-center gap-3">
                      <FileCode size={20} className="text-primary" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">{localFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(localFile.size / 1024).toFixed(2)} KB
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleInstallFromLocal}
                  disabled={installState.loading || !localFile}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {installState.loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Upload size={20} />
                      Upload & Convert
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Status Messages */}
          {installState.error && (
            <div className="mt-6 p-4 rounded-lg bg-destructive/10 border border-destructive/20 flex items-start gap-3">
              <AlertCircle size={20} className="text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive">Installation Failed</p>
                <p className="text-sm text-destructive/80 mt-1">{installState.error}</p>
              </div>
            </div>
          )}

          {installState.success && installState.manifest && (
            <div className="mt-6 space-y-4">
              <div className="p-4 rounded-lg bg-success/10 border border-success/20 flex items-center gap-3">
                <CheckCircle2 size={20} className="text-success" />
                <div>
                  <p className="font-medium text-success">Plugin Installed Successfully!</p>
                  <p className="text-sm text-success/80 mt-1">
                    {installState.manifest.displayName || installState.manifest.name} is now available
                  </p>
                </div>
              </div>

              {/* Manifest Preview */}
              <div className="bg-card rounded-xl border border-border p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Code size={20} className="text-primary" />
                  <h3 className="text-lg font-bold text-foreground">Plugin Manifest</h3>
                </div>
                <pre className="p-4 rounded-lg bg-muted text-xs text-foreground overflow-auto max-h-96 font-mono">
                  {JSON.stringify(installState.manifest, null, 2)}
                </pre>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => window.location.href = '/plugin-dashboard'}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors"
                >
                  <Settings size={20} />
                  Go to Plugin Dashboard
                </button>
                <button
                  onClick={() => { setSource(null); resetState(); setLocalFile(null); }}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-border bg-background hover:bg-muted text-foreground font-medium transition-colors"
                >
                  Install Another Plugin
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PluginInstaller;
