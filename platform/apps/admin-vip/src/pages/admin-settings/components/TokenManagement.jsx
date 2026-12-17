import React, { useState } from 'react';
import { Plus, Trash2, Key, Copy, AlertTriangle, X } from 'lucide-react';

const TokenManagement = () => {
  const [tokens, setTokens] = useState([]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({
    name: '',
    description: '',
    scopes: [],
    expires: 'never'
  });
  const [customExpiry, setCustomExpiry] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [showTokenReveal, setShowTokenReveal] = useState(false);

  const availableScopes = [
    { id: 'read:user', name: 'Read user profile', desc: 'Read access to user profile data' },
    { id: 'read:repo', name: 'Read repositories', desc: 'Read access to repositories' },
    { id: 'repo', name: 'Full repository access', desc: 'Full control of private repositories' },
    { id: 'workflow', name: 'Workflow access', desc: 'Update GitHub Action workflows' },
    { id: 'write:repo', name: 'Write repositories', desc: 'Write access to repositories' },
    { id: 'delete:repo', name: 'Delete repositories', desc: 'Delete repositories' }
  ];

  const handleCreateToken = () => {
    let expiresLabel = 'Never';
    const expiresValue = String(newToken.expires || 'never').trim();
    if (expiresValue !== 'never') {
      const durationMatch = expiresValue.match(/^(\d+)d?$/);
      if (durationMatch) {
        const days = Number(durationMatch[1]);
        if (days <= 0) {
          alert('Expiration duration must be greater than 0 days.');
          return;
        }
        expiresLabel = new Date(Date.now() + days * 86_400_000).toISOString().split('T')[0];
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(expiresValue)) {
        const parsedDate = new Date(`${expiresValue}T00:00:00.000Z`);
        const isValidDate = !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().startsWith(expiresValue);
        const today = new Date().toISOString().split('T')[0];
        if (!isValidDate || expiresValue <= today) {
          alert('Please choose a valid future expiration date.');
          return;
        }
        expiresLabel = expiresValue;
      } else {
        alert('Invalid expiration value.');
        return;
      }
    }
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const token = 'pxs_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    const createdToken = {
      id: Date.now(),
      name: newToken.name,
      description: newToken.description,
      scopes: newToken.scopes,
      created: new Date().toISOString().split('T')[0],
      lastUsed: 'Never',
      expires: expiresLabel,
      token: token
    };
    setTokens([createdToken, ...tokens]);
    setGeneratedToken(token);
    setShowCreateModal(false);
    setShowTokenReveal(true);
    setNewToken({ name: '', description: '', scopes: [], expires: 'never' });
    setCustomExpiry('');
  };

  const handleDeleteToken = (id) => {
    if (window.confirm('Are you sure you want to delete this token? This action cannot be undone.')) {
      setTokens(tokens.filter(token => token.id !== id));
    }
  };

  const handleScopeChange = (scopeId) => {
    setNewToken(prev => ({
      ...prev,
      scopes: prev.scopes.includes(scopeId)
        ? prev.scopes.filter(s => s !== scopeId)
        : [...prev.scopes, scopeId]
    }));
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Token copied to clipboard!');
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Personal access tokens</h2>
        <p className="text-neutral-500 text-sm mt-1">
          Tokens you have generated that can be used to access the PixelStack API.
        </p>
      </div>

      <button
        onClick={() => setShowCreateModal(true)}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-indigo-500/20"
      >
        <Plus size={16} />
        Generate new token
      </button>

      <div className="space-y-3">
        {tokens.map((token) => (
          <div key={token.id} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-semibold text-white">{token.name}</h3>
                  <span className="px-2 py-0.5 bg-white/5 border border-white/10 text-xs rounded-full text-neutral-400">
                    {token.scopes.length} scopes
                  </span>
                </div>
                {token.description && (
                  <p className="text-sm text-neutral-500 mb-2">{token.description}</p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-600">
                  <span>Created {token.created}</span>
                  <span>Last used {token.lastUsed}</span>
                  {token.expires !== 'Never' && <span>Expires {token.expires}</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {token.scopes.map((scope) => (
                    <span key={scope} className="px-2 py-0.5 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-xs rounded-lg">
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
              <button onClick={() => handleDeleteToken(token.id)} className="p-2 text-neutral-600 hover:text-red-400 transition-colors self-start sm:self-auto">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}

        {tokens.length === 0 && (
          <div className="text-center py-12 bg-white/[0.03] border border-white/10 rounded-xl">
            <Key size={48} className="text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No personal access tokens</h3>
            <p className="text-neutral-500 mb-4">
              You haven't created any personal access tokens yet.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors"
            >
              <Plus size={16} />
              Generate new token
            </button>
          </div>
        )}
      </div>

      {/* Create Token Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-4 sm:p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-white/10">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg sm:text-xl font-semibold text-white">New personal access token</h3>
              <button onClick={() => setShowCreateModal(false)} className="p-2 text-neutral-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">Token name</label>
                <input
                  type="text"
                  value={newToken.name}
                  onChange={(e) => setNewToken(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                  placeholder="e.g., Development API"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">Description (optional)</label>
                <input
                  type="text"
                  value={newToken.description}
                  onChange={(e) => setNewToken(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                  placeholder="What's this token for?"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-4">Select scopes</label>
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {availableScopes.map((scope) => (
                    <label key={scope.id} className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newToken.scopes.includes(scope.id)}
                        onChange={() => handleScopeChange(scope.id)}
                        className="mt-1 rounded border-white/20 bg-white/5 text-indigo-500 focus:ring-indigo-500/50"
                      />
                      <div>
                        <div className="font-medium text-white">{scope.name}</div>
                        <div className="text-sm text-neutral-500">{scope.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">Expiration</label>
                <select
                  value={/^\d{4}-\d{2}-\d{2}$/.test(newToken.expires) ? 'custom' : newToken.expires}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === 'custom') {
                      setNewToken(prev => ({ ...prev, expires: customExpiry || '' }));
                    } else {
                      setNewToken(prev => ({ ...prev, expires: value }));
                    }
                  }}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all appearance-none"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
                >
                  <option value="never">No expiration</option>
                  <option value="30">30 days</option>
                  <option value="60">60 days</option>
                  <option value="90">90 days</option>
                  <option value="custom">Custom date</option>
                </select>
                {/^\d{4}-\d{2}-\d{2}$/.test(newToken.expires) || newToken.expires === '' ? (
                  <input
                    type="date"
                    value={/^\d{4}-\d{2}-\d{2}$/.test(newToken.expires) ? newToken.expires : customExpiry}
                    min={new Date(Date.now() + 86_400_000).toISOString().split('T')[0]}
                    onChange={(e) => {
                      setCustomExpiry(e.target.value);
                      setNewToken(prev => ({ ...prev, expires: e.target.value }));
                    }}
                    className="mt-2 w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3 justify-end pt-4 border-t border-white/10">
                <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                  Cancel
                </button>
                <button
                  onClick={handleCreateToken}
                  disabled={!newToken.name || newToken.scopes.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
                >
                  Generate token
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Token Reveal Modal */}
      {showTokenReveal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-4 sm:p-6 max-w-md w-full border border-white/10">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={20} className="text-amber-400" />
              <h3 className="text-lg font-semibold text-white">Token generated</h3>
            </div>
            <p className="text-neutral-400 mb-4">
              Make sure to copy your new personal access token now. You won't be able to see it again!
            </p>
            <div className="bg-white/5 border border-white/10 p-3 rounded-xl font-mono text-sm text-white mb-4 break-all">
              {generatedToken}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => copyToClipboard(generatedToken)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Copy size={16} />
                Copy
              </button>
              <button
                onClick={() => setShowTokenReveal(false)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TokenManagement;
