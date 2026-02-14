import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const ProfileSettings = () => {
  const [formData, setFormData] = useState({
    name: 'Matin Sanei',
    email: 'matin@example.com',
    bio: 'Full Stack Developer & Entrepreneur',
    location: 'Tehran, Iran',
    website: 'https://pixelstack.cloud',
    company: 'PixelStack',
    avatar: null
  });

  const [saving, setSaving] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
    // Show success message
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFormData(prev => ({
          ...prev,
          avatar: e.target.result
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Public profile</h2>
        <p className="text-text-secondary">Update your profile information visible to others</p>
      </div>

      <div className="space-y-8">
        {/* Avatar Section */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-start space-x-6">
            <div className="flex-shrink-0">
              <div className="relative group">
                <div className="w-24 h-24 bg-gradient-to-br from-primary to-accent rounded-full flex items-center justify-center shadow-lg ring-4 ring-background">
                  {formData.avatar ? (
                    <img
                      src={formData.avatar}
                      alt="Profile"
                      className="w-24 h-24 rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-white text-2xl font-bold">
                      {formData.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  )}
                </div>
                <div className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                  <Icon name="Camera" size={20} className="text-white" />
                </div>
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Icon name="Camera" size={20} className="text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-text-primary">Profile picture</h3>
              </div>
              <p className="text-text-secondary text-sm mb-4">
                Upload a profile picture to make your account more recognizable. Recommended size: 400x400px.
              </p>
              <div className="flex space-x-3">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                  <Button variant="outline" as="span" className="hover:bg-primary/5 hover:border-primary/50">
                    <Icon name="Upload" size={16} />
                    Upload new picture
                  </Button>
                </label>
                {formData.avatar && (
                  <Button variant="ghost" className="text-red-600 hover:text-red-700 hover:bg-red-50">
                    <Icon name="Trash2" size={16} />
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Profile Information */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-accent/10 rounded-lg">
              <Icon name="User" size={20} className="text-accent" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Profile information</h3>
              <p className="text-sm text-text-secondary">Update your public profile details</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="User" size={16} className="text-text-muted" />
                <span>Name *</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your full name"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Mail" size={16} className="text-text-muted" />
                <span>Email *</span>
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your email address"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="MapPin" size={16} className="text-text-muted" />
                <span>Location</span>
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => handleInputChange('location', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="City, Country"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Link" size={16} className="text-text-muted" />
                <span>Website</span>
              </label>
              <input
                type="url"
                value={formData.website}
                onChange={(e) => handleInputChange('website', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="https://yourwebsite.com"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Briefcase" size={16} className="text-text-muted" />
                <span>Company</span>
              </label>
              <input
                type="text"
                value={formData.company}
                onChange={(e) => handleInputChange('company', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Your company or organization"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="FileText" size={16} className="text-text-muted" />
                <span>Bio</span>
              </label>
              <textarea
                value={formData.bio}
                onChange={(e) => handleInputChange('bio', e.target.value)}
                rows={4}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 resize-none"
                placeholder="Tell us about yourself, your interests, and what you do..."
              />
              <p className="text-xs text-text-muted flex items-center space-x-1">
                <Icon name="Info" size={12} />
                <span>Brief description for your profile. Max 160 characters.</span>
              </p>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Icon name="Save" size={20} className="text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-text-primary">Save changes</h4>
                <p className="text-sm text-text-secondary">
                  Your profile changes will be visible to others immediately.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={saving}
              className="px-8 py-3 hover:shadow-lg transition-all duration-200"
            >
              {saving ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Icon name="Save" size={16} />
                  <span>Save changes</span>
                </div>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;