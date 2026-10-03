import React, { useState, useEffect, useCallback } from 'react';
import EmbeddedHeader from '../../shared/EmbeddedHeader';
import { printApi } from '../../shared/adminApi';
import {
  Printer,
  Plus,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Ban,
  X,
  AlertTriangle,
  FileText,
  BookOpen,
  Download,
  FlaskConical,
} from 'lucide-react';

const API_BASE_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const QUEUE_ENDPOINT = `${API_BASE_URL}/api/admin/print-queue`;
const DL_BASE = typeof window !== 'undefined' ? window.location.origin : '';

const statusStyles = {
  online: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  offline: 'bg-red-500/15 text-red-400 border-red-500/30',
  revoked: 'bg-neutral-500/15 text-neutral-400 border-neutral-500/30',
};

const statusLabel = {
  online: 'Online',
  offline: 'Offline',
  revoked: 'Revoked',
};

const GuideCode = ({ code, copiedKey, currentKey, onCopy }) => (
  <div className="flex items-center justify-between gap-3 bg-black/50 border border-white/10 rounded-xl px-4 py-3 mt-3">
    <code className="text-xs text-indigo-300 break-all select-all">{code}</code>
    <button
      onClick={() => onCopy(code, currentKey)}
      className="text-indigo-400 hover:text-indigo-300 p-1 flex-shrink-0"
      title="Copy command"
    >
      {copiedKey === currentKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
    </button>
  </div>
);

const SetupGuideModal = ({ isOpen, onClose }) => {
  const [copiedKey, setCopiedKey] = useState(null);

  const copy = (text, key) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  if (!isOpen) return null;

  const steps = [
    {
      title: 'Install Node.js',
      body: 'On the warehouse Windows PC, download the LTS version from nodejs.org and install it with the default settings. To verify, open PowerShell and check the version:',
      code: 'node -v',
      codeKey: 'node-v',
      note: 'You should see v20.x.x or newer. If Windows says the command is not found, restart PowerShell.',
    },
    {
      title: 'Copy the agent to the PC',
      body: 'Download the Windows package from the "Download the installer package" card above, unzip it to the warehouse computer (for example C:\\print-agent). A USB drive or a shared network folder both work.',
      code: 'C:\\print-agent',
      codeKey: 'folder',
      note: 'The unzipped folder contains setup.bat and run.bat — you will use them in the next steps.',
    },
    {
      title: 'Install dependencies (one time)',
      body: 'Open PowerShell inside that folder and run npm install. This needs internet the first time only.',
      code: 'cd C:\\print-agent && npm install',
      codeKey: 'install',
      note: 'If you use the easy method, setup.bat does this step automatically for you.',
    },
    {
      title: 'Run the setup wizard',
      body: 'Double-click setup.bat (or run npm run setup). Paste the Endpoint and Token from this panel, then pick your printers from the scanned list — you can select several (e.g. 1,3) and invoices will be spread across them automatically. Press Enter to keep the Windows default printer.',
      code: 'npm run setup',
      codeKey: 'setup',
      note: 'The wizard verifies the token and lists the printers found on that PC.',
    },
    {
      title: 'Start printing',
      body: 'Double-click run.bat (or run npm run run). Keep this window open — the agent checks for new paid orders every ~10 seconds and prints their invoices silently.',
      code: 'npm run run',
      codeKey: 'run',
      note: 'To start automatically after a reboot: put a shortcut to run.bat in the Windows Startup folder (Win+R → shell:startup).',
    },
    {
      title: 'Check that it works',
      body: 'Back in this panel the agent status should turn Online within a minute, and the Printed (24h) counter will start going up as invoices print. Click the Test Print button on the agent row to send a sample page and confirm the wiring end-to-end.',
      code: null,
      codeKey: null,
      note: 'The physical printer must already be installed in Windows (Settings → Devices → Printers) and turned on.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">How to install a new printer</h2>
              <p className="text-neutral-500 text-sm mt-0.5">
                Do this on the warehouse computer, not in the browser
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-neutral-500 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-amber-200/90">
              The warehouse computer must be a Windows PC with the physical printer already
              installed and connected. This guide takes about 5 minutes.
            </p>
          </div>

          {steps.map((step, i) => (
            <div key={step.title} className="flex gap-4">
              <div className="flex flex-col items-center shrink-0">
                <div className="w-8 h-8 rounded-full bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-sm font-semibold text-indigo-300">
                  {i + 1}
                </div>
                {i < steps.length - 1 && <div className="w-px flex-1 bg-white/10 mt-2" />}
              </div>
              <div className="pb-2 min-w-0 flex-1">
                <h3 className="text-sm font-medium text-white mb-1">{step.title}</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">{step.body}</p>
                {step.code && (
                  <GuideCode code={step.code} copiedKey={copiedKey} currentKey={step.codeKey} onCopy={copy} />
                )}
                {step.note && (
                  <p className="text-xs text-neutral-600 mt-2">
                    <span className="text-neutral-500">Note:</span> {step.note}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 p-6 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <Download className="w-4 h-4" />
            Copy the <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">print-agent</code> folder with
            <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">setup.bat</code> +
            <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">run.bat</code>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};

const PrintAgent = () => {
  const [agents, setAgents] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // create modal
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdToken, setCreatedToken] = useState(null);

  // setup guide modal
  const [showGuide, setShowGuide] = useState(false);

  // actions
  const [busyId, setBusyId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [agentList, statData] = await Promise.all([
        printApi.getAgents(),
        printApi.getStats(),
      ]);
      setAgents(agentList);
      setStats(statData);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load printer agents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const result = await printApi.createAgent(name.trim());
      setCreatedToken(result);
      setShowCreate(false);
      setName('');
      load();
    } catch (err) {
      setError(err.message || 'Failed to create agent.');
    } finally {
      setCreating(false);
    }
  };

  const handleRegenerate = async (id) => {
    setBusyId(id);
    setError(null);
    try {
      const result = await printApi.regenerateToken(id);
      setCreatedToken(result);
    } catch (err) {
      setError(err.message || 'Failed to rotate token.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTestPrint = async (id) => {
    const agent = agents.find((a) => a.id === id);
    if (!agent) return;
    if (agent.status !== 'online') {
      setError('The agent must be Online to print a test page.');
      return;
    }
    if (!window.confirm(`Send a test page to "${agent.name}"? The printer should output it within ~10 seconds.`)) return;
    setBusyId(id);
    setError(null);
    try {
      await printApi.requestTest(id);
      setToast(`Test page sent to "${agent.name}" — the printer should output it within ~10 seconds.`);
      load();
    } catch (err) {
      setError(err.message || 'Failed to send test page.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (id) => {
    const agent = agents.find((a) => a.id === id);
    const msg = agent?.status === 'revoked'
      ? 'This agent is already revoked.'
      : 'Revoke this agent? Its token will stop working immediately. You can rotate a new token later to re-enable it.';
    if (!window.confirm(msg)) return;
    setBusyId(id);
    setError(null);
    try {
      await printApi.revokeAgent(id);
      load();
    } catch (err) {
      setError(err.message || 'Failed to revoke agent.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    const agent = agents.find((a) => a.id === id);
    const msg = agent?.status === 'revoked'
      ? `Permanently delete "${agent.name}"? This removes its record and cannot be undone.`
      : `Permanently delete "${agent?.name}"? It is still active — deleting removes its token and record entirely.`;
    if (!window.confirm(msg)) return;
    setBusyId(id);
    setError(null);
    try {
      await printApi.deleteAgent(id);
      load();
    } catch (err) {
      setError(err.message || 'Failed to delete agent.');
    } finally {
      setBusyId(null);
    }
  };

  const copyToken = (token, id) => {
    navigator.clipboard?.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const copyEndpoint = () => {
    navigator.clipboard?.writeText(QUEUE_ENDPOINT);
    setCopiedId('endpoint');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const formatDate = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <EmbeddedHeader />
      <main className="flex-1 pt-20 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">Printers</h1>
              <p className="text-neutral-500 text-sm mt-1">
                Local print agents — paid orders are printed silently on the warehouse printer
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowGuide(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 text-neutral-300 border border-white/10 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                Setup Guide
              </button>
              <button
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-500/20 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Printer Agent
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5">
              <div className="text-neutral-500 text-xs uppercase tracking-wider mb-1">Pending Invoices</div>
              <div className="text-3xl font-semibold text-white">{stats?.pendingPrintCount ?? '…'}</div>
              <div className="text-neutral-500 text-xs mt-1">waiting to be printed</div>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5">
              <div className="text-neutral-500 text-xs uppercase tracking-wider mb-1">Printed (24h)</div>
              <div className="text-3xl font-semibold text-white">{stats?.printedLast24h ?? '…'}</div>
              <div className="text-neutral-500 text-xs mt-1">invoices printed</div>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5">
              <div className="text-neutral-500 text-xs uppercase tracking-wider mb-1">Agents</div>
              <div className="text-3xl font-semibold text-white">{agents.length}</div>
              <div className="text-neutral-500 text-xs mt-1">registered printers</div>
            </div>
          </div>

          {/* Setup hint */}
          <div className="mb-6 bg-indigo-500/[0.06] border border-indigo-500/20 rounded-xl p-4">
            <div className="text-sm text-neutral-300 font-medium mb-1">How to connect a warehouse printer</div>
            <ol className="text-xs text-neutral-500 list-decimal list-inside space-y-0.5">
              <li>Click <span className="text-indigo-300">Add Printer Agent</span>, name it, and copy the token.</li>
              <li>On the warehouse PC install Node.js, then run <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">npx print-agent setup</code>.</li>
              <li>Paste the endpoint + token, pick your printer from the scan list — done.</li>
              <li>Run <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">print-agent run</code> on the warehouse PC. New paid orders print automatically.</li>
            </ol>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-neutral-500">Endpoint:</span>
              <code className="text-xs text-neutral-300 bg-black/40 px-2 py-1 rounded break-all">{QUEUE_ENDPOINT}</code>
              <button
                onClick={copyEndpoint}
                className="text-indigo-400 hover:text-indigo-300 p-1"
                title="Copy endpoint"
              >
                {copiedId === 'endpoint' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Downloads */}
          <div className="mb-6 bg-white/[0.03] border border-white/10 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <Download className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-medium text-white">Download the installer package</h3>
            </div>
            <p className="text-xs text-neutral-500 mb-4">
              Get the ready-to-run package, copy it to the warehouse computer and follow the Setup Guide.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={`${DL_BASE}/print-agent-windows.zip`}
                download
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 transition-colors"
              >
                <Download className="w-4 h-4" />
                Windows (.zip) — setup.bat + run.bat
              </a>
              <a
                href={`${DL_BASE}/print-agent-linux.zip`}
                download
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white/5 text-neutral-300 border border-white/10 hover:bg-white/10 transition-colors"
              >
                <Download className="w-4 h-4" />
                Linux (.zip) — install.sh
              </a>
            </div>
          </div>

          {/* Agents table */}
          <div className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className="px-4 py-3 text-neutral-500 font-medium">Name</th>
                    <th className="px-4 py-3 text-neutral-500 font-medium">Printer</th>
                    <th className="px-4 py-3 text-neutral-500 font-medium">Status</th>
                    <th className="px-4 py-3 text-neutral-500 font-medium">Last Health</th>
                    <th className="px-4 py-3 text-neutral-500 font-medium">Created</th>
                    <th className="px-4 py-3 text-neutral-500 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                        Loading printer agents…
                      </td>
                    </tr>
                  ) : agents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                        No printer agents yet. Click "Add Printer Agent" to register one.
                      </td>
                    </tr>
                  ) : (
                    agents.map((agent) => (
                      <tr key={agent.id} className="border-b border-white/5 last:border-b-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Printer className={`w-4 h-4 ${agent.status === 'online' ? 'text-emerald-400' : 'text-neutral-600'}`} />
                            <span className="text-white font-medium">{agent.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {(agent.printers?.length ? agent.printers : [agent.printerName])
                              .filter(Boolean)
                              .map((p, i) => (
                                <span key={`${p}-${i}`} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-xs text-neutral-300">
                                  {p}
                                </span>
                              ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${statusStyles[agent.status] || statusStyles.offline}`}>
                            {statusLabel[agent.status] || agent.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-400">{formatDate(agent.lastHealthAt)}</td>
                        <td className="px-4 py-3 text-neutral-400">{formatDate(agent.createdAt)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            {agent.status === 'online' && (
                              <button
                                onClick={() => handleTestPrint(agent.id)}
                                disabled={busyId === agent.id}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-30 transition-colors"
                                title="Test print — send a test page to this printer"
                              >
                                <FlaskConical className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleRegenerate(agent.id)}
                              disabled={busyId === agent.id}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-indigo-300 hover:bg-white/5 disabled:opacity-30 transition-colors"
                              title={agent.status === 'revoked' ? 'Re-enable with a new token' : 'Rotate token'}
                            >
                              <RefreshCw className={`w-4 h-4 ${busyId === agent.id ? 'animate-spin' : ''}`} />
                            </button>
                            {agent.status !== 'revoked' && (
                              <button
                                onClick={() => handleRevoke(agent.id)}
                                disabled={busyId === agent.id}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-amber-400 hover:bg-amber-500/10 disabled:opacity-30 transition-colors"
                                title="Revoke token (keep record)"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(agent.id)}
                              disabled={busyId === agent.id}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-30 transition-colors"
                              title="Delete permanently"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Setup guide modal */}
      <SetupGuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />

      {/* Create agent modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl shadow-black/60">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-white">Add Printer Agent</h2>
                <p className="text-neutral-500 text-sm mt-1">Name this warehouse printer to generate its token.</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="text-neutral-500 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <label className="block text-sm text-neutral-400 mb-2">Agent Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Warehouse - Main printer"
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 focus:border-indigo-500/50 outline-none text-white placeholder:text-neutral-600 text-sm"
                autoFocus
              />
              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-40 transition-colors"
              >
                {creating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Creating…
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" /> Create Agent
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Token modal (one-time / rotate) */}
      {createdToken && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl shadow-black/60">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2 text-emerald-400">
                <Check className="w-5 h-5" />
                <h2 className="text-lg font-semibold text-white">Agent Token</h2>
              </div>
              <button onClick={() => setCreatedToken(null)} className="text-neutral-500 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-500 mb-4">
              Copy this token now — it is shown only once. Paste it into{' '}
              <code className="text-neutral-300 bg-black/40 px-1.5 py-0.5 rounded">print-agent setup</code>{' '}
              on the warehouse PC together with the endpoint below.
            </p>
            <div className="bg-black/50 border border-white/10 rounded-xl p-4 mb-3">
              <div className="flex items-center justify-between gap-3">
                <code className="text-xs text-indigo-300 break-all">{createdToken.token}</code>
                <button
                  onClick={() => copyToken(createdToken.token, 'token')}
                  className="text-indigo-400 hover:text-indigo-300 p-1 flex-shrink-0"
                  title="Copy token"
                >
                  {copiedId === 'token' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="bg-black/50 border border-white/10 rounded-xl p-4">
              <div className="text-neutral-500 text-xs mb-1">Endpoint</div>
              <div className="flex items-center justify-between gap-3">
                <code className="text-xs text-neutral-300 break-all">{QUEUE_ENDPOINT}</code>
                <button
                  onClick={copyEndpoint}
                  className="text-indigo-400 hover:text-indigo-300 p-1 flex-shrink-0"
                  title="Copy endpoint"
                >
                  {copiedId === 'endpoint' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="mt-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex items-start gap-2">
              <FileText className="w-4 h-4 text-indigo-300 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-neutral-400">
                Warehouse PC quick start:{' '}
                <code className="text-neutral-300">npx print-agent setup</code> then{' '}
                <code className="text-neutral-300">npx print-agent run</code>
              </p>
            </div>
            <button
              onClick={() => setCreatedToken(null)}
              className="mt-5 w-full px-4 py-2.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 text-white transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Success toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="flex items-center gap-2 px-4 py-3 bg-neutral-800 border border-emerald-500/30 rounded-xl shadow-xl">
            <Check className="w-4 h-4 text-emerald-400" />
            <span className="text-sm text-white">{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrintAgent;