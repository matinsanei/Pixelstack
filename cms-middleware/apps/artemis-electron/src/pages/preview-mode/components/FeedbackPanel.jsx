import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const FeedbackPanel = ({
  isOpen = false,
  onToggle,
  feedbackItems = [],
  onAddFeedback,
  onDeleteFeedback,
  className = ""
}) => {
  const [newFeedback, setNewFeedback] = useState({
    type: 'bug',
    title: '',
    description: '',
    priority: 'medium'
  });

  const feedbackTypes = [
    { value: 'bug', label: 'Bug Report', icon: 'Bug', color: 'text-red-600' },
    { value: 'improvement', label: 'Improvement', icon: 'Lightbulb', color: 'text-yellow-600' },
    { value: 'feature', label: 'Feature Request', icon: 'Plus', color: 'text-blue-600' },
    { value: 'general', label: 'General Feedback', icon: 'MessageSquare', color: 'text-gray-600' }
  ];

  const priorityLevels = [
    { value: 'low', label: 'Low', color: 'bg-gray-100 text-gray-800' },
    { value: 'medium', label: 'Medium', color: 'bg-yellow-100 text-yellow-800' },
    { value: 'high', label: 'High', color: 'bg-red-100 text-red-800' }
  ];

  const mockFeedbackItems = [
    {
      id: 1,
      type: 'bug',
      title: "Navigation menu not responsive on mobile",
      description: "The main navigation menu overlaps content when viewed on mobile devices below 768px width.",
      priority: 'high',
      timestamp: new Date(Date.now() - 3600000),
      location: { page: 'home', element: 'nav-menu' },
      status: 'open'
    },
    {
      id: 2,
      type: 'improvement',
      title: "Add loading animation to contact form",
      description: "Users need visual feedback when submitting the contact form to know the action is processing.",
      priority: 'medium',
      timestamp: new Date(Date.now() - 7200000),
      location: { page: 'contact', element: 'contact-form' },
      status: 'open'
    },
    {
      id: 3,
      type: 'feature',
      title: "Dark mode toggle",
      description: "Implement a dark mode option for better user experience during evening hours.",
      priority: 'low',
      timestamp: new Date(Date.now() - 86400000),
      location: { page: 'global', element: 'header' },
      status: 'in-progress'
    }
  ];

  const allFeedbackItems = [...mockFeedbackItems, ...feedbackItems];

  const handleSubmitFeedback = () => {
    if (!newFeedback?.title?.trim()) return;

    const feedbackItem = {
      id: Date.now(),
      ...newFeedback,
      timestamp: new Date(),
      location: { page: 'current', element: 'unknown' },
      status: 'open'
    };

    if (onAddFeedback) {
      onAddFeedback(feedbackItem);
    }

    setNewFeedback({
      type: 'bug',
      title: '',
      description: '',
      priority: 'medium'
    });
  };

  const getTypeConfig = (type) => {
    return feedbackTypes?.find(t => t?.value === type) || feedbackTypes?.[0];
  };

  const getPriorityConfig = (priority) => {
    return priorityLevels?.find(p => p?.value === priority) || priorityLevels?.[1];
  };

  const formatTimestamp = (timestamp) => {
    const now = new Date();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <>
      {/* Toggle Button */}
      <div className="fixed bottom-6 left-6 z-50">
        <Button
          variant={isOpen ? "default" : "outline"}
          size="lg"
          onClick={onToggle}
          iconName="MessageSquare"
          iconSize={20}
          className="rounded-full w-14 h-14 shadow-floating bg-workspace-surface"
          title="Feedback & Issues"
        />
        {allFeedbackItems?.length > 0 && (
          <div className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
            {allFeedbackItems?.length}
          </div>
        )}
      </div>
      {/* Feedback Panel */}
      {isOpen && (
        <div className={`fixed left-6 bottom-24 w-96 bg-workspace-surface border border-workspace-border rounded-lg shadow-floating z-50 animate-slide-up ${className}`}>
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-workspace-border">
            <div className="flex items-center space-x-2">
              <Icon name="MessageSquare" size={16} className="text-primary" />
              <h3 className="text-sm font-medium text-foreground">Feedback & Issues</h3>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              iconName="X"
              iconSize={16}
              className="h-6 w-6 p-0"
            />
          </div>

          {/* Content */}
          <div className="max-h-96 overflow-y-auto">
            {/* New Feedback Form */}
            <div className="p-4 border-b border-workspace-border bg-workspace-panel">
              <h4 className="text-sm font-medium text-foreground mb-3">Add Feedback</h4>
              
              {/* Type Selection */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                {feedbackTypes?.map((type) => (
                  <button
                    key={type?.value}
                    onClick={() => setNewFeedback(prev => ({ ...prev, type: type?.value }))}
                    className={`
                      flex items-center space-x-2 p-2 rounded-md text-sm transition-colors
                      ${newFeedback?.type === type?.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-workspace-surface hover:bg-workspace-hover text-foreground'
                      }
                    `}
                  >
                    <Icon name={type?.icon} size={14} />
                    <span>{type?.label}</span>
                  </button>
                ))}
              </div>

              {/* Title Input */}
              <Input
                label="Title"
                type="text"
                placeholder="Brief description of the issue"
                value={newFeedback?.title}
                onChange={(e) => setNewFeedback(prev => ({ ...prev, title: e?.target?.value }))}
                className="mb-3"
              />

              {/* Description */}
              <div className="mb-3">
                <label className="block text-sm font-medium text-foreground mb-1">Description</label>
                <textarea
                  placeholder="Detailed description..."
                  value={newFeedback?.description}
                  onChange={(e) => setNewFeedback(prev => ({ ...prev, description: e?.target?.value }))}
                  className="w-full px-3 py-2 text-sm border border-border rounded-md resize-none h-20"
                />
              </div>

              {/* Priority Selection */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-foreground">Priority:</span>
                <div className="flex space-x-1">
                  {priorityLevels?.map((priority) => (
                    <button
                      key={priority?.value}
                      onClick={() => setNewFeedback(prev => ({ ...prev, priority: priority?.value }))}
                      className={`
                        px-2 py-1 text-xs rounded-md transition-colors
                        ${newFeedback?.priority === priority?.value
                          ? priority?.color
                          : 'bg-workspace-hover text-muted-foreground hover:bg-workspace-border'
                        }
                      `}
                    >
                      {priority?.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <Button
                variant="default"
                size="sm"
                onClick={handleSubmitFeedback}
                disabled={!newFeedback?.title?.trim()}
                iconName="Plus"
                iconPosition="left"
                iconSize={14}
                fullWidth
              >
                Add Feedback
              </Button>
            </div>

            {/* Feedback List */}
            <div className="p-4">
              {allFeedbackItems?.length === 0 ? (
                <div className="text-center py-8">
                  <Icon name="MessageSquare" size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No feedback items yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {allFeedbackItems?.map((item) => {
                    const typeConfig = getTypeConfig(item?.type);
                    const priorityConfig = getPriorityConfig(item?.priority);

                    return (
                      <div key={item?.id} className="p-3 bg-workspace-panel rounded-md border border-workspace-border">
                        {/* Header */}
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <Icon name={typeConfig?.icon} size={14} className={typeConfig?.color} />
                            <span className="text-sm font-medium text-foreground">{item?.title}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 text-xs rounded-md ${priorityConfig?.color}`}>
                              {priorityConfig?.label}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDeleteFeedback && onDeleteFeedback(item?.id)}
                              iconName="Trash2"
                              iconSize={12}
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-red-600"
                            />
                          </div>
                        </div>
                        {/* Description */}
                        {item?.description && (
                          <p className="text-xs text-muted-foreground mb-2">{item?.description}</p>
                        )}
                        {/* Meta Info */}
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{item?.location?.page} • {item?.location?.element}</span>
                          <span>{formatTimestamp(item?.timestamp)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40"
          onClick={onToggle}
        />
      )}
    </>
  );
};

export default FeedbackPanel;