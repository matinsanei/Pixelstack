import React, { useState } from 'react';
import { Camera, Upload, Trash2, User, Mail, MapPin, Link, Briefcase, FileText, Info, Save } from 'lucide-react';

const ProfileSettings = () => {
  const DOMAIN = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_DOMAIN_NAME) || '' || '';
  const [formData, setFormData] = useState({
    name: 'Matin Sanei',
    email: 'matin@example.com',
    bio: 'Full Stack Developer & Entrepreneur',
    location: 'Tehran, Iran',
    website: `https://${DOMAIN}`,
    company: 'PixelStack',
    avatar: null,
  });

  const [saving, setSaving] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setSaving(false);
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFormData((prev) => ({ ...prev, avatar: e.target.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const initials = formData.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Public Profile</h2>
        <p className="text-neutral-500 text-sm mt-1">Update your profile information visible to others.</p>
      </div>

      {/* Avatar Section */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start gap-6">
          {/* Avatar preview */}
          <div className="relative group flex-shrink-0">
            <div className="w-24 h-24 bg-indigo-500/20 border border-white/10 rounded-full flex items-center justify-center overflow-hidden ring-2 ring-black">
              {formData.avatar ? (
                <img src={formData.avatar} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="text-white text-2xl font-bold">{initials}</span>
              )}
            </div>
            <div className="absolute inset-0 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Camera className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white mb-1">Profile picture</h3>
            <p className="text-neutral-500 text-sm mb-4">
              Upload a profile picture to make your account more recognizable. Recommended size: 400x400px.
            </p>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer">
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                <Upload className="w-4 h-4" />
                Upload new picture
              </label>
              {formData.avatar && (
                <button
                  onClick={() => setFormData((prev) => ({ ...prev, avatar: null }))}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm hover:bg-red-500/20 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Profile Information */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <h3 className="text-lg font-semibold text-white mb-1">Profile information</h3>
        <p className="text-neutral-500 text-sm mb-6">Update your public profile details.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <User className="w-4 h-4 text-neutral-500" />
              Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Your full name"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Mail className="w-4 h-4 text-neutral-500" />
              Email *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <MapPin className="w-4 h-4 text-neutral-500" />
              Location
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => handleInputChange('location', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="City, Country"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Link className="w-4 h-4 text-neutral-500" />
              Website
            </label>
            <input
              type="url"
              value={formData.website}
              onChange={(e) => handleInputChange('website', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="https://yourwebsite.com"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Briefcase className="w-4 h-4 text-neutral-500" />
              Company
            </label>
            <input
              type="text"
              value={formData.company}
              onChange={(e) => handleInputChange('company', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Your company or organization"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <FileText className="w-4 h-4 text-neutral-500" />
              Bio
            </label>
            <textarea
              value={formData.bio}
              onChange={(e) => handleInputChange('bio', e.target.value)}
              rows={4}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all resize-none"
              placeholder="Tell us about yourself, your interests, and what you do..."
            />
            <p className="text-xs text-neutral-600 flex items-center gap-1">
              <Info className="w-3 h-3" />
              Brief description for your profile. Max 160 characters.
            </p>
          </div>
        </div>
      </div>

      {/* Save Section */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-medium text-white">Save changes</h4>
          <p className="text-sm text-neutral-500">Your profile changes will be visible to others immediately.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20 self-start sm:self-auto"
        >
          {saving ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Saving…
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save changes
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default ProfileSettings;