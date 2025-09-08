import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const ProductPublishStatus = ({ 
  status, 
  onStatusChange, 
  scheduledDate, 
  onScheduledDateChange,
  onSave,
  onPreview,
  isSaving 
}) => {
  const [showScheduler, setShowScheduler] = useState(false);

  const statusOptions = [
    {
      value: 'draft',
      label: 'Draft',
      description: 'Product is not visible to customers',
      icon: 'FileText',
      color: 'text-warning',
      bg: 'bg-warning bg-opacity-10'
    },
    {
      value: 'published',
      label: 'Published',
      description: 'Product is live and visible to customers',
      icon: 'Eye',
      color: 'text-success',
      bg: 'bg-success bg-opacity-10'
    },
    {
      value: 'scheduled',
      label: 'Scheduled',
      description: 'Product will be published at a specific date/time',
      icon: 'Clock',
      color: 'text-primary',
      bg: 'bg-primary bg-opacity-10'
    }
  ];

  const getCurrentDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  const formatScheduledDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleStatusChange = (newStatus) => {
    onStatusChange(newStatus);
    if (newStatus === 'scheduled') {
      setShowScheduler(true);
      if (!scheduledDate) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(9, 0, 0, 0);
        tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
        onScheduledDateChange(tomorrow.toISOString().slice(0, 16));
      }
    } else {
      setShowScheduler(false);
    }
  };

  const currentStatus = statusOptions.find(option => option.value === status);

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-success bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-success">8</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Publication Status</h3>
          <p className="text-sm text-text-secondary">Control when and how your product goes live</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Status Selection */}
        <div>
          <h4 className="text-sm font-medium text-text-secondary mb-4">Publication Status</h4>
          <div className="space-y-3">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => handleStatusChange(option.value)}
                className={`w-full p-4 rounded-lg border-2 transition-all duration-200 text-left ${
                  status === option.value
                    ? 'border-primary bg-primary bg-opacity-5' :'border-border bg-surface-700 hover:border-border-medium'
                }`}
              >
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${option.bg}`}>
                    <Icon name={option.icon} size={20} color={`var(--color-${option.color.split('-')[1]})`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <h5 className="text-sm font-medium text-text-primary">{option.label}</h5>
                      {status === option.value && (
                        <div className="w-2 h-2 bg-primary rounded-full"></div>
                      )}
                    </div>
                    <p className="text-xs text-text-muted">{option.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Scheduled Publishing */}
        {(status === 'scheduled' || showScheduler) && (
          <div className="bg-surface-700 rounded-lg p-4 animate-fade-in">
            <h5 className="text-sm font-medium text-text-primary mb-3">Schedule Publication</h5>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Publish Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledDate}
                  onChange={(e) => onScheduledDateChange(e.target.value)}
                  min={getCurrentDateTime()}
                  className="w-full bg-surface text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              {scheduledDate && (
                <div className="text-xs text-text-muted">
                  Product will be published on: {formatScheduledDate(scheduledDate)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Current Status Display */}
        {currentStatus && (
          <div className={`rounded-lg p-4 ${currentStatus.bg}`}>
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <Icon name={currentStatus.icon} size={20} color={`var(--color-${currentStatus.color.split('-')[1]})`} />
              <div>
                <h5 className={`text-sm font-medium ${currentStatus.color}`}>
                  Current Status: {currentStatus.label}
                </h5>
                <p className="text-xs text-text-muted">
                  {currentStatus.description}
                  {status === 'scheduled' && scheduledDate && (
                    <span className="block mt-1">
                      Scheduled for: {formatScheduledDate(scheduledDate)}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
          <Button
            variant="secondary"
            onClick={onPreview}
            className="flex items-center justify-center space-x-2 rtl:space-x-reverse"
          >
            <Icon name="Eye" size={16} />
            <span>Preview Product</span>
          </Button>
          
          <Button
            variant="primary"
            onClick={onSave}
            disabled={isSaving}
            loading={isSaving}
            className="flex items-center justify-center space-x-2 rtl:space-x-reverse flex-1"
          >
            <Icon name="Save" size={16} />
            <span>
              {status === 'published' ? 'Save & Publish' : status === 'scheduled' ? 'Save & Schedule' : 'Save as Draft'}
            </span>
          </Button>
        </div>

        {/* Publication Guidelines */}
        <div className="bg-surface-700 rounded-lg p-4">
          <h4 className="text-sm font-medium text-text-primary mb-2 flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Info" size={16} />
            <span>Publication Guidelines</span>
          </h4>
          <ul className="text-xs text-text-muted space-y-1">
            <li>• Draft: Product is saved but not visible to customers</li>
            <li>• Published: Product is immediately live and searchable</li>
            <li>• Scheduled: Product will automatically go live at the specified time</li>
            <li>• You can change the status anytime after saving</li>
            <li>• Published products can be unpublished to hide them temporarily</li>
            <li>• Use scheduling for coordinated launches and marketing campaigns</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ProductPublishStatus;