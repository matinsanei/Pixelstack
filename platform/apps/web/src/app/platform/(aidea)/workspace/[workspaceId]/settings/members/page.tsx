// app/(dashboard)/workspace/[workspaceId]/settings/members/page.tsx
'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Settings,
  Users,
  Puzzle,
  UserPlus,
  Crown,
  Shield,
  Eye,
  MoreVertical,
  Mail,
  Trash2,
  ChevronDown,
} from 'lucide-react';

type Role = 'Owner' | 'Admin' | 'Editor' | 'Viewer';

interface Member {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: Role;
  joinedAt: string;
  status: 'active' | 'pending';
}

export default function MembersPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('Editor');
  const [members, setMembers] = useState<Member[]>([
    {
      id: '1',
      name: 'Sarah Chen',
      email: 'sarah@example.com',
      avatar: '👩‍💻',
      role: 'Owner',
      joinedAt: '3 months ago',
      status: 'active',
    },
    {
      id: '2',
      name: 'Alex Kumar',
      email: 'alex@example.com',
      avatar: '👨‍💼',
      role: 'Admin',
      joinedAt: '2 months ago',
      status: 'active',
    },
    {
      id: '3',
      name: 'Maria Garcia',
      email: 'maria@example.com',
      avatar: '👩‍🔬',
      role: 'Editor',
      joinedAt: '1 month ago',
      status: 'active',
    },
    {
      id: '4',
      name: 'John Doe',
      email: 'john@example.com',
      avatar: '👨‍🎨',
      role: 'Viewer',
      joinedAt: 'Pending',
      status: 'pending',
    },
  ]);

  const tabs = [
    { label: 'General', href: `/workspace/${workspaceId}/settings`, icon: Settings },
    { label: 'Members', href: `/workspace/${workspaceId}/settings/members`, icon: Users },
    { label: 'Integrations', href: `/workspace/${workspaceId}/settings/integrations`, icon: Puzzle },
  ];

  const roleConfig: Record<Role, { icon: any; color: string; bg: string }> = {
    Owner: { icon: Crown, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    Admin: { icon: Shield, color: 'text-blue-600', bg: 'bg-blue-50' },
    Editor: { icon: Settings, color: 'text-purple-600', bg: 'bg-purple-50' },
    Viewer: { icon: Eye, color: 'text-gray-600', bg: 'bg-gray-50' },
  };

  const handleRoleChange = (memberId: string, newRole: Role) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m))
    );
  };

  const handleRemove = (memberId: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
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
                tab.label === 'Members'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Invite */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900">Invite Member</h2>

          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="email"
                placeholder="colleague@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {(['Admin', 'Editor', 'Viewer'] as Role[]).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>

            <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
              <UserPlus className="w-4 h-4" />
              Invite
            </button>
          </div>
        </div>

        {/* Members List */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">
              Members
              <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 rounded-full">
                {members.length}
              </span>
            </h2>
          </div>

          <div className="divide-y divide-gray-200">
            {members.map((member) => {
              const role = roleConfig[member.role];
              const RoleIcon = role.icon;

              return (
                <div key={member.id} className="flex items-center gap-4 px-6 py-4">
                  {/* Avatar */}
                  <div className="text-2xl">{member.avatar}</div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">
                        {member.name}
                      </span>
                      {member.status === 'pending' && (
                        <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded-full">
                          Pending
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">{member.email}</div>
                  </div>

                  {/* Role Badge */}
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${role.bg}`}>
                    <RoleIcon className={`w-3.5 h-3.5 ${role.color}`} />
                    <span className={`text-xs font-medium ${role.color}`}>
                      {member.role}
                    </span>
                  </div>

                  {/* Role Selector (non-owner) */}
                  {member.role !== 'Owner' && (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.id, e.target.value as Role)}
                      className="px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {(['Admin', 'Editor', 'Viewer'] as Role[]).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  )}

                  {/* Remove */}
                  {member.role !== 'Owner' && (
                    <button
                      onClick={() => handleRemove(member.id)}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Role Permissions Info */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900">Role Permissions</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 pr-4 font-medium text-gray-700">Permission</th>
                  {(['Owner', 'Admin', 'Editor', 'Viewer'] as Role[]).map((r) => (
                    <th key={r} className="text-center py-2 px-4 font-medium text-gray-700">{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  { label: 'View Ideas', perms: [true, true, true, true] },
                  { label: 'Create Ideas', perms: [true, true, true, false] },
                  { label: 'Edit Ideas', perms: [true, true, true, false] },
                  { label: 'Delete Ideas', perms: [true, true, false, false] },
                  { label: 'Manage Members', perms: [true, true, false, false] },
                  { label: 'Workspace Settings', perms: [true, false, false, false] },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 pr-4 text-gray-700">{row.label}</td>
                    {row.perms.map((has, i) => (
                      <td key={i} className="text-center py-2 px-4">
                        {has ? (
                          <span className="text-green-500">✓</span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
