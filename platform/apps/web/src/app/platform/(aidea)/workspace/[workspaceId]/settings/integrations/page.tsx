// app/(dashboard)/workspace/[workspaceId]/settings/integrations/page.tsx
'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Settings,
  Users,
  Puzzle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  Zap,
} from 'lucide-react';

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  connected: boolean;
  connectedAs?: string;
}

export default function IntegrationsPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const [integrations, setIntegrations] = useState<Integration[]>([
    {
      id: 'github',
      name: 'GitHub',
      description: 'Link ideas to GitHub repos, issues, and PRs.',
      icon: '🐙',
      category: 'Development',
      connected: true,
      connectedAs: 'org/aidea-workspace',
    },
    {
      id: 'slack',
      name: 'Slack',
      description: 'Get notifications and updates directly in Slack.',
      icon: '💬',
      category: 'Communication',
      connected: true,
      connectedAs: '#ideas-channel',
    },
    {
      id: 'notion',
      name: 'Notion',
      description: 'Sync ideas and notes with your Notion workspace.',
      icon: '📝',
      category: 'Productivity',
      connected: false,
    },
    {
      id: 'jira',
      name: 'Jira',
      description: 'Convert ideas into Jira tickets automatically.',
      icon: '🎯',
      category: 'Project Management',
      connected: false,
    },
    {
      id: 'figma',
      name: 'Figma',
      description: 'Attach Figma designs and prototypes to ideas.',
      icon: '🎨',
      category: 'Design',
      connected: false,
    },
    {
      id: 'linear',
      name: 'Linear',
      description: 'Push ideas as Linear issues with one click.',
      icon: '⚡',
      category: 'Project Management',
      connected: false,
    },
    {
      id: 'zapier',
      name: 'Zapier',
      description: 'Automate workflows with 5000+ apps via Zapier.',
      icon: '⚡',
      category: 'Automation',
      connected: false,
    },
    {
      id: 'discord',
      name: 'Discord',
      description: 'Share idea updates to your Discord server.',
      icon: '🎮',
      category: 'Communication',
      connected: false,
    },
  ]);

  const tabs = [
    { label: 'General', href: `/workspace/${workspaceId}/settings`, icon: Settings },
    { label: 'Members', href: `/workspace/${workspaceId}/settings/members`, icon: Users },
    { label: 'Integrations', href: `/workspace/${workspaceId}/settings/integrations`, icon: Puzzle },
  ];

  const categories = [...new Set(integrations.map((i) => i.category))];

  const toggleConnect = (id: string) => {
    setIntegrations((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, connected: !i.connected, connectedAs: !i.connected ? 'Connected' : undefined } : i
      )
    );
  };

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
                tab.label === 'Integrations'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Stats Bar */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-4">
          <Zap className="w-5 h-5 text-blue-600" />
          <div className="flex-1">
            <span className="text-sm font-medium text-blue-900">
              {integrations.filter((i) => i.connected).length} of {integrations.length} integrations connected
            </span>
            <p className="text-xs text-blue-700 mt-0.5">
              Connect more tools to supercharge your workflow.
            </p>
          </div>
        </div>

        {/* Integrations by Category */}
        {categories.map((category) => (
          <div key={category} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
              <h2 className="text-sm font-semibold text-gray-700">{category}</h2>
            </div>

            <div className="divide-y divide-gray-200">
              {integrations
                .filter((i) => i.category === category)
                .map((integration) => (
                  <div
                    key={integration.id}
                    className="flex items-center gap-4 px-6 py-4"
                  >
                    {/* Icon */}
                    <div className="text-3xl w-10 text-center">{integration.icon}</div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {integration.name}
                        </span>
                        {integration.connected && (
                          <span className="flex items-center gap-1 text-xs text-green-600">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Connected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{integration.description}</p>
                      {integration.connected && integration.connectedAs && (
                        <p className="text-xs text-blue-600 mt-1">
                          {integration.connectedAs}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      {integration.connected && (
                        <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        onClick={() => toggleConnect(integration.id)}
                        className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                          integration.connected
                            ? 'text-red-600 border border-red-200 hover:bg-red-50'
                            : 'text-white bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        {integration.connected ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}

        {/* Webhook */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Webhooks</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Send real-time events to your own endpoints.
              </p>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
              <ExternalLink className="w-4 h-4" />
              Add Webhook
            </button>
          </div>

          <div className="border border-dashed border-gray-300 rounded-lg p-8 text-center">
            <Puzzle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No webhooks configured yet.</p>
            <p className="text-xs text-gray-400 mt-1">
              Add a webhook to receive events when ideas are created or updated.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
