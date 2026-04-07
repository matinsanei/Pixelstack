// app/(dashboard)/workspace/[workspaceId]/settings/page.tsx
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
  Eye,
  EyeOff,
} from 'lucide-react';

export default function WorkspaceSettingsPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const [workspaceName, setWorkspaceName] = useState('Startup Ideas');
  const [description, setDescription] = useState('A workspace for tracking and developing startup ideas.');
  const [visibility, setVisibility] = useState<'public' | 'private'>('private');
  const [slug, setSlug] = useState('startup-ideas');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const tabs = [
    { label: 'General', href: `/workspace/${workspaceId}/settings`, icon: Settings },
    { label: 'Members', href: `/workspace/${workspaceId}/settings/members`, icon: Users },
    { label: 'Integrations', href: `/workspace/${workspaceId}/settings/integrations`, icon: Puzzle },
  ];

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-gray-200">
          {tabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab.label === 'General'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </Link>
          ))}
        </div>

        {/* General Info */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-gray-900">Workspace Info</h2>

          <div className="space-y-4">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Workspace Name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Slug */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Workspace URL
              </label>
              <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                <span className="px-3 py-2 text-sm text-gray-500 bg-gray-50 border-r border-gray-300">
                  aidea.app/ws/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Visibility */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900">Visibility</h2>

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
                  visibility === opt.value
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <opt.icon
                  className={`w-5 h-5 mt-0.5 ${
                    visibility === opt.value ? 'text-blue-600' : 'text-gray-400'
                  }`}
                />
                <div>
                  <div className="text-sm font-medium text-gray-900">{opt.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{opt.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Save */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
              saved
                ? 'bg-green-600 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            <Save className="w-4 h-4" />
            {saved ? 'Saved!' : 'Save Changes'}
          </button>
        </div>

        {/* Danger Zone */}
        <div className="bg-white border border-red-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <h2 className="text-base font-semibold text-red-600">Danger Zone</h2>
          </div>

          <div className="flex items-center justify-between py-3 border-t border-red-100">
            <div>
              <div className="text-sm font-medium text-gray-900">Delete Workspace</div>
              <div className="text-xs text-gray-500 mt-0.5">
                Permanently delete this workspace and all its data.
              </div>
            </div>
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
