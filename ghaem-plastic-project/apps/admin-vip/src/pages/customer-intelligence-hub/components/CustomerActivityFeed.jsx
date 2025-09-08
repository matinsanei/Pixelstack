import React from 'react';
import Icon from '../../../components/AppIcon';

const CustomerActivityFeed = ({ activities }) => {
  const getActivityIcon = (type) => {
    const iconMap = {
      'purchase': 'ShoppingCart',
      'login': 'LogIn',
      'support': 'MessageCircle',
      'review': 'Star',
      'referral': 'Users',
      'subscription': 'CreditCard',
      'cancellation': 'XCircle',
      'upgrade': 'ArrowUp'
    };
    return iconMap[type] || 'Activity';
  };

  const getActivityColor = (type) => {
    const colorMap = {
      'purchase': 'text-success',
      'login': 'text-primary',
      'support': 'text-warning',
      'review': 'text-accent',
      'referral': 'text-primary',
      'subscription': 'text-success',
      'cancellation': 'text-error',
      'upgrade': 'text-accent'
    };
    return colorMap[type] || 'text-text-secondary';
  };

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const time = new Date(timestamp);
    const diffInMinutes = Math.floor((now - time) / (1000 * 60));
    
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-text-primary font-heading">Recent Activity</h3>
        <button className="text-primary hover:text-primary-400 text-sm font-medium">
          View All
        </button>
      </div>

      <div className="space-y-4 max-h-96 overflow-y-auto scrollbar-hide">
        {activities.map((activity) => (
          <div key={activity.id} className="flex items-start space-x-3 rtl:space-x-reverse p-3 rounded-lg hover:bg-surface-700 transition-colors duration-200">
            <div className={`w-8 h-8 rounded-full bg-surface-700 flex items-center justify-center ${getActivityColor(activity.type)}`}>
              <Icon name={getActivityIcon(activity.type)} size={16} />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-text-primary truncate">
                  {activity.customerName}
                </p>
                <span className="text-xs text-text-muted">
                  {formatTimeAgo(activity.timestamp)}
                </span>
              </div>
              
              <p className="text-sm text-text-secondary mt-1">
                {activity.description}
              </p>
              
              {activity.value && (
                <div className="flex items-center space-x-2 rtl:space-x-reverse mt-2">
                  <span className="text-xs bg-primary bg-opacity-20 text-primary px-2 py-1 rounded">
                    {activity.value}
                  </span>
                  {activity.location && (
                    <span className="text-xs text-text-muted">
                      <Icon name="MapPin" size={12} className="inline mr-1" />
                      {activity.location}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-border">
        <div className="flex items-center justify-between text-sm">
          <span className="text-text-secondary">
            Showing {activities.length} recent activities
          </span>
          <button className="text-primary hover:text-primary-400 font-medium">
            Load More
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerActivityFeed;