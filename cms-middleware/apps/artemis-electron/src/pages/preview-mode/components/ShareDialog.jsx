import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const ShareDialog = ({
  isOpen = false,
  onClose,
  projectName = "My Website",
  className = ""
}) => {
  const [shareSettings, setShareSettings] = useState({
    accessLevel: 'view',
    expiresIn: '7days',
    password: '',
    allowComments: true,
    allowDownload: false
  });
  const [generatedLink, setGeneratedLink] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const accessLevels = [
    { value: 'view', label: 'View Only', description: 'Recipients can only view the preview' },
    { value: 'comment', label: 'View & Comment', description: 'Recipients can view and leave feedback' },
    { value: 'edit', label: 'View & Edit', description: 'Recipients can make changes (requires account)' }
  ];

  const expirationOptions = [
    { value: '1hour', label: '1 Hour' },
    { value: '1day', label: '1 Day' },
    { value: '7days', label: '7 Days' },
    { value: '30days', label: '30 Days' },
    { value: 'never', label: 'Never Expires' }
  ];

  const handleGenerateLink = async () => {
    setIsGenerating(true);
    
    // Simulate API call
    setTimeout(() => {
      const mockLink = `https://preview.webcraft.studio/share/${Math.random()?.toString(36)?.substr(2, 9)}`;
      setGeneratedLink(mockLink);
      setIsGenerating(false);
    }, 1500);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(generatedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const handleSendEmail = () => {
    const subject = encodeURIComponent(`Preview: ${projectName}`);
    const body = encodeURIComponent(`Hi,\n\nI'd like to share a preview of my website project "${projectName}" with you.\n\nPreview Link: ${generatedLink}\n\nPlease let me know your feedback!\n\nBest regards`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-200 flex items-center justify-center p-4">
        <div className={`bg-workspace-surface border border-workspace-border rounded-lg shadow-xl w-full max-w-md animate-scale-in ${className}`}>
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-workspace-border">
            <div className="flex items-center space-x-2">
              <Icon name="Share" size={20} className="text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Share Preview</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              iconName="X"
              iconSize={16}
              className="h-8 w-8 p-0"
            />
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Project Info */}
            <div className="flex items-center space-x-3 p-3 bg-workspace-panel rounded-md">
              <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center">
                <Icon name="Globe" size={20} color="white" />
              </div>
              <div>
                <p className="font-medium text-foreground">{projectName}</p>
                <p className="text-sm text-muted-foreground">Website Preview</p>
              </div>
            </div>

            {/* Access Level */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Access Level</label>
              <div className="space-y-2">
                {accessLevels?.map((level) => (
                  <label key={level?.value} className="flex items-start space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="accessLevel"
                      value={level?.value}
                      checked={shareSettings?.accessLevel === level?.value}
                      onChange={(e) => setShareSettings(prev => ({ ...prev, accessLevel: e?.target?.value }))}
                      className="mt-1"
                    />
                    <div>
                      <p className="text-sm font-medium text-foreground">{level?.label}</p>
                      <p className="text-xs text-muted-foreground">{level?.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Expiration */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Link Expires</label>
              <select
                value={shareSettings?.expiresIn}
                onChange={(e) => setShareSettings(prev => ({ ...prev, expiresIn: e?.target?.value }))}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-workspace-surface"
              >
                {expirationOptions?.map((option) => (
                  <option key={option?.value} value={option?.value}>
                    {option?.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Password Protection */}
            <Input
              label="Password Protection (Optional)"
              type="password"
              placeholder="Enter password"
              value={shareSettings?.password}
              onChange={(e) => setShareSettings(prev => ({ ...prev, password: e?.target?.value }))}
              description="Leave empty for no password protection"
            />

            {/* Additional Options */}
            <div className="space-y-3">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={shareSettings?.allowComments}
                  onChange={(e) => setShareSettings(prev => ({ ...prev, allowComments: e?.target?.checked }))}
                />
                <span className="text-sm text-foreground">Allow comments and feedback</span>
              </label>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={shareSettings?.allowDownload}
                  onChange={(e) => setShareSettings(prev => ({ ...prev, allowDownload: e?.target?.checked }))}
                />
                <span className="text-sm text-foreground">Allow download of assets</span>
              </label>
            </div>

            {/* Generate Link */}
            {!generatedLink ? (
              <Button
                variant="default"
                size="lg"
                onClick={handleGenerateLink}
                loading={isGenerating}
                iconName="Link"
                iconPosition="left"
                iconSize={16}
                fullWidth
              >
                Generate Share Link
              </Button>
            ) : (
              <div className="space-y-3">
                {/* Generated Link */}
                <div className="p-3 bg-workspace-panel border border-workspace-border rounded-md">
                  <label className="text-sm font-medium text-foreground mb-2 block">Share Link</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={generatedLink}
                      readOnly
                      className="flex-1 px-3 py-2 text-sm bg-workspace-surface border border-border rounded-md"
                    />
                    <Button
                      variant={copied ? "success" : "outline"}
                      size="sm"
                      onClick={handleCopyLink}
                      iconName={copied ? "Check" : "Copy"}
                      iconSize={16}
                      className="h-10"
                    />
                  </div>
                  {copied && (
                    <p className="text-xs text-success mt-1">Link copied to clipboard!</p>
                  )}
                </div>

                {/* Share Actions */}
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendEmail}
                    iconName="Mail"
                    iconPosition="left"
                    iconSize={16}
                  >
                    Send Email
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    iconName="MessageCircle"
                    iconPosition="left"
                    iconSize={16}
                  >
                    Share via SMS
                  </Button>
                </div>

                {/* Link Info */}
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>• Link expires: {expirationOptions?.find(o => o?.value === shareSettings?.expiresIn)?.label}</p>
                  <p>• Access level: {accessLevels?.find(l => l?.value === shareSettings?.accessLevel)?.label}</p>
                  {shareSettings?.password && <p>• Password protected</p>}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-6 border-t border-workspace-border bg-workspace-panel">
            <div className="text-xs text-muted-foreground">
              Share links are tracked for analytics
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ShareDialog;