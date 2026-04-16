'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Settings,
  Users,
  Puzzle,
  Save,
  Trash2,
  AlertTriangle,
  Globe,
  Lock,
  Eye, // Although imported, Eye and EyeOff are not used in the provided code
  EyeOff,
} from 'lucide-react';

export default function WorkspaceSettingsPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  // State variables for workspace settings
  const [workspaceName, setWorkspaceName] = useState('Startup Ideas');
  const [description, setDescription] = useState('A workspace for tracking and developing startup ideas.');
  const [visibility, setVisibility] = useState<'public' | 'private'>('private');
  const [slug, setSlug] = useState('startup-ideas');
  const [saved, setSaved] = useState(false);

  // Handler for save button click
  const handleSave = () => {
    setSaved(true);
    // Reset saved state after 2 seconds
    setTimeout(() => setSaved(false), 2000);
  };

  // Navigation tabs for settings
  const tabs = [
    { label: 'General', href: `/workspace/${workspaceId}/settings`, icon: Settings },
    { label: 'Members', href: `/workspace/${workspaceId}/settings/members`, icon: Users },
    { label: 'Integrations', href: `/workspace/${workspaceId}/settings/integrations`, icon: Puzzle },
  ];

  return (
    // Main background set to dark theme
    <div className="p-6 bg-[#0c0c0e]"> 
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Tabs Section */}
        {/* Border and text colors adjusted for dark mode and active state */}
        <div className="flex items-center gap-1 border-b border-white/10"> 
          {tabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                // Active tab styling: dark purple border and text
                tab.label === 'General'
                  ? 'border-purple-600 text-purple-300' 
                  // Inactive tab styling: dark gray, with a lighter gray hover state
                  : 'border-transparent text-gray-400 hover:text-gray-300' 
              }`}
            >
              {/* Icon color for tabs */}
              <tab.icon className="w-4 h-4 text-gray-400" /> 
              {tab.label}
            </Link>
          ))}
        </div>

        {/* General Information Section */}
        {/* Card background and border in dark gray */}
        <div className="bg-[#141419] border border-white/10 rounded-lg p-6 space-y-5"> 
          {/* Section title color */}
          <h2 className="text-base font-semibold text-gray-300">Workspace Info</h2> 

          <div className="space-y-4">
            {/* Name Input Field */}
            <div>
              {/* Label color */}
              <label className="block text-sm font-medium text-gray-400 mb-1"> 
                Workspace Name
              </label>
              {/* Input styling: dark background, light text, gray border, purple focus ring */}
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 bg-[#0c0c0e] text-gray-300"
              />
            </div>

            {/* Slug (URL) Input Field */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1"> 
                Workspace URL
              </label>
              {/* URL field styling: dark background, gray text for fixed part */}
              <div className="flex items-center border border-gray-700 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-purple-600 bg-[#0c0c0e]">
                <span className="px-3 py-2 text-sm text-gray-500 bg-[#141419] border-r border-gray-700"> 
                  aidea.app/ws/
                </span>
                {/* Text input: dark background, light text */}
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm focus:outline-none bg-transparent text-gray-300"
                />
              </div>
            </div>

            {/* Description Textarea */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1"> 
                Description
              </label>
              {/* Textarea: similar styling to inputs */}
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 bg-[#0c0c0e] text-gray-300 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Visibility Section */}
        <div className="bg-[#141419] border border-white/10 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-300">Visibility</h2> 

          <div className="grid grid-cols-2 gap-4">
            {[
              {
                value: 'public',
                label: 'Public',
                desc: 'Anyone can view this workspace',
                icon: Globe,
              },
              {
                value: 'private',
                label: 'Private',
                desc: 'Only invited members can access',
                icon: Lock,
              },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => setVisibility(opt.value as 'public' | 'private')}
                className={`flex items-start gap-3 p-4 border-2 rounded-lg text-left transition-colors ${
                  // Selected option styling: purple border, slightly lighter purple background
                  visibility === opt.value
                    ? 'border-purple-600 bg-purple-600/20' 
                    // Default state: dark gray border, slightly lighter gray on hover
                    : 'border-gray-700 hover:border-gray-600' 
                }`}
              >
                <opt.icon
                  className={`w-5 h-5 mt-0.5 ${
                    // Icon color: purple when selected, gray otherwise
                    visibility === opt.value ? 'text-purple-400' : 'text-gray-500' 
                  }`}
                />
                <div>
                  {/* Option title color: light when selected, normal otherwise */}
                  <div className={`text-sm font-medium ${visibility === opt.value ? 'text-gray-200' : 'text-gray-300'}`}>
                    {opt.label}
                  </div>
                  {/* Description text color: gray */}
                  <div className="text-xs text-gray-500 mt-0.5">{opt.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
              // Save button styling: green when saved, dark purple otherwise with hover effect
              saved
                ? 'bg-green-500 text-white' 
                : 'bg-purple-600 text-white hover:bg-purple-700' 
            }`}
          >
            {/* Save icon color */}
            <Save className={`w-4 h-4 ${saved ? 'text-white' : 'text-white'}`} /> 
            {saved ? 'Saved!' : 'Save Changes'}
          </button>
        </div>

        {/* Danger Zone Section */}
        {/* This section retains a white background for contrast, as is common for danger zones, 
             with red accents for warnings. */}
        <div className="bg-white border border-red-200 rounded-lg p-6 space-y-4"> 
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            {/* Danger Zone title color: red */}
            <h2 className="text-base font-semibold text-red-600">Danger Zone</h2>
          </div>

          {/* Divider line for the delete action */}
          <div className="flex items-center justify-between py-3 border-t border-red-100"> {/* Red border */}
            <div>
              {/* Text for delete action: default text color */}
              <div className="text-sm font-medium text-gray-900">Delete Workspace</div> 
              <div className="text-xs text-gray-500 mt-0.5">
                Permanently delete this workspace and all its data.
              </div>
            </div>
            {/* Delete button: red text, red border, hover effect */}
            <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors">
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
