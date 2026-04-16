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
    // تغییر رنگ پس‌زمینه اصلی به تم تیره
    <div className="p-6 bg-[#0c0c0e]">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-white/10">
          {tabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                // رنگ‌های تم تیره برای تب فعال (آبی/بنفش)
                tab.label === 'Integrations'
                  ? 'border-[#8b5cf6] text-[#8b5cf6]' // بنفش
                  : 'border-transparent text-gray-400 hover:text-white' // خاکستری روشن برای غیرفعال
              }`}
            >
              <tab.icon className="w-4 h-4 text-gray-400" />
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Stats Bar */}
        <div className="bg-[#1e293b] border border-[#1e3a8a] rounded-lg p-4 flex items-center gap-4">
          <Zap className="w-5 h-5 text-purple-400" />
          <div className="flex-1">
            <span className="text-sm font-medium text-white">
              {integrations.filter((i) => i.connected).length} of {integrations.length} integrations connected
            </span>
            <p className="text-xs text-gray-300 mt-0.5">
              Connect more tools to supercharge your workflow.
            </p>
          </div>
        </div>

        {/* Integrations by Category */}
        {categories.map((category) => (
          <div key={category} className="bg-[#141419] border border-white/10 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 bg-[#1c1c21]">
              <h2 className="text-sm font-semibold text-gray-300">{category}</h2>
            </div>

            <div className="divide-y divide-white/5">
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
                        <span className="text-sm font-medium text-white">
                          {integration.name}
                        </span>
                        {integration.connected && (
                          <span className="flex items-center gap-1 text-xs text-green-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Connected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{integration.description}</p>
                      {integration.connected && integration.connectedAs && (
                        <p className="text-xs text-purple-400 mt-1">
                          {integration.connectedAs}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      {integration.connected && (
                        <button className="p-1.5 text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-lg transition-colors">
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        onClick={() => toggleConnect(integration.id)}
                        className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                          integration.connected
                            ? 'text-red-400 border border-red-600/30 hover:bg-red-600/10'
                            : 'text-white bg-purple-600 hover:bg-purple-700'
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
        <div className="bg-[#141419] border border-white/10 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Webhooks</h2>
              <p className="text-sm text-gray-400 mt-0.5">
                Send real-time events to your own endpoints.
              </p>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors">
              <ExternalLink className="w-4 h-4" />
              Add Webhook
            </button>
          </div>

          <div className="border border-dashed border-gray-700 rounded-lg p-8 text-center">
            <Puzzle className="w-8 h-8 text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400">No webhooks configured yet.</p>
            <p className="text-xs text-gray-500 mt-1">
              Add a webhook to receive events when ideas are created or updated.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
