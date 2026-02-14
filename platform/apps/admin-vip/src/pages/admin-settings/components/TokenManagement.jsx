import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const TokenManagement = () => {
  const [tokens, setTokens] = useState([
    {
      id: 1,
      name: 'Development API',
      description: 'Token for development environment',
      scopes: ['read:user', 'read:repo'],
      created: '2024-01-15',
      lastUsed: '2024-02-10',
      expires: 'Never',
      token: 'ghp_1234567890abcdef'
    },
    {
      id: 2,
      name: 'Production API',
      description: 'Token for production deployment',
      scopes: ['repo', 'workflow'],
      created: '2024-01-20',
      lastUsed: '2024-02-12',
      expires: '2024-12-31',
      token: 'ghp_abcdef1234567890'
    }
  ]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({
    name: '',
    description: '',
    scopes: [],
    expires: 'never'
  });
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
    const token = 'ghp_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const createdToken = {
      id: Date.now(),
      name: newToken.name,
      description: newToken.description,
      scopes: newToken.scopes,
      created: new Date().toISOString().split('T')[0],
      lastUsed: 'Never',
      expires: newToken.expires === 'never' ? 'Never' : newToken.expires,
      token: token
    };
    setTokens([createdToken, ...tokens]);
    setGeneratedToken(token);
    setShowCreateModal(false);
    setShowTokenReveal(true);
    setNewToken({ name: '', description: '', scopes: [], expires: 'never' });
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
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Personal access tokens</h2>
        <p className="text-text-secondary">
          Tokens you have generated that can be used to access the PixelStack API.
        </p>
      </div>

      <div className="mb-6">
        <Button onClick={() => setShowCreateModal(true)}>
          <Icon name="Plus" size={16} />
          Generate new token
        </Button>
      </div>

      <div className="space-y-4">
        {tokens.map((token) => (
          <div key={token.id} className="bg-surface rounded-lg border border-border p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-2">
                  <h3 className="font-semibold text-text-primary">{token.name}</h3>
                  <span className="px-2 py-1 bg-gray-100 dark:bg-gray-800 text-xs rounded-full text-text-secondary">
                    {token.scopes.length} scopes
                  </span>
                </div>
                {token.description && (
                  <p className="text-sm text-text-secondary mb-2">{token.description}</p>
                )}
                <div className="flex items-center space-x-4 text-sm text-text-muted">
                  <span>Created {token.created}</span>
                  <span>Last used {token.lastUsed}</span>
                  {token.expires !== 'Never' && <span>Expires {token.expires}</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {token.scopes.map((scope) => (
                    <span key={scope} className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs rounded">
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
              <Button variant="ghost" onClick={() => handleDeleteToken(token.id)}>
                <Icon name="Trash2" size={16} />
              </Button>
            </div>
          </div>
        ))}

        {tokens.length === 0 && (
          <div className="text-center py-12">
            <Icon name="Key" size={48} className="text-text-muted mx-auto mb-4" />
            <h3 className="text-lg font-medium text-text-primary mb-2">No personal access tokens</h3>
            <p className="text-text-secondary mb-4">
              You haven't created any personal access tokens yet.
            </p>
            <Button onClick={() => setShowCreateModal(true)}>
              <Icon name="Plus" size={16} />
              Generate new token
            </Button>
          </div>
        )}
      </div>

      {/* Create Token Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-text-primary">New personal access token</h3>
              <Button variant="ghost" onClick={() => setShowCreateModal(false)}>
                <Icon name="X" size={20} />
              </Button>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">Token name</label>
                <input
                  type="text"
                  value={newToken.name}
                  onChange={(e) => setNewToken(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="e.g., Development API"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">Description (optional)</label>
                <input
                  type="text"
                  value={newToken.description}
                  onChange={(e) => setNewToken(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="What's this token for?"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-4">Select scopes</label>
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {availableScopes.map((scope) => (
                    <label key={scope.id} className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newToken.scopes.includes(scope.id)}
                        onChange={() => handleScopeChange(scope.id)}
                        className="mt-1"
                      />
                      <div>
                        <div className="font-medium text-text-primary">{scope.name}</div>
                        <div className="text-sm text-text-secondary">{scope.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">Expiration</label>
                <select
                  value={newToken.expires}
                  onChange={(e) => setNewToken(prev => ({ ...prev, expires: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="never">No expiration</option>
                  <option value="30">30 days</option>
                  <option value="60">60 days</option>
                  <option value="90">90 days</option>
                  <option value="2024-12-31">Custom date</option>
                </select>
              </div>

              <div className="flex space-x-3 justify-end pt-4 border-t border-border">
                <Button variant="ghost" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateToken} disabled={!newToken.name || newToken.scopes.length === 0}>
                  Generate token
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Token Reveal Modal */}
      {showTokenReveal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center mb-4">
              <Icon name="AlertTriangle" size={20} className="text-yellow-500 mr-2" />
              <h3 className="text-lg font-semibold text-text-primary">Token generated</h3>
            </div>
            <p className="text-text-secondary mb-4">
              Make sure to copy your new personal access token now. You won't be able to see it again!
            </p>
            <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-lg font-mono text-sm mb-4">
              {generatedToken}
            </div>
            <div className="flex space-x-3">
              <Button variant="outline" onClick={() => copyToClipboard(generatedToken)}>
                <Icon name="Copy" size={16} />
                Copy
              </Button>
              <Button onClick={() => setShowTokenReveal(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TokenManagement;