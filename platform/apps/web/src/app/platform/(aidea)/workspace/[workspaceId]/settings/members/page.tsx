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

  // تم رنگی جدید بر اساس پالت تیره و بنفش
  const roleConfig: Record<Role, { icon: any; color: string; bg: string }> = {
    Owner: { icon: Crown, color: 'text-yellow-400', bg: 'bg-yellow-600/20' }, // رنگ طلایی/زرد برای owner
    Admin: { icon: Shield, color: 'text-blue-300', bg: 'bg-blue-600/20' },    // رنگ آبی ملایم برای admin
    Editor: { icon: Settings, color: 'text-purple-400', bg: 'bg-purple-600/20' }, // رنگ بنفش اصلی برای editor
    Viewer: { icon: Eye, color: 'text-gray-400', bg: 'bg-gray-700/20' },       // رنگ خاکستری برای viewer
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
    <div className="p-6 bg-[#0c0c0e] min-h-screen"> {/* کل صفحه تم تیره */}
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-white/10"> {/* حاشیه تیره */}
          {tabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab.label === 'Members'
                  // رنگ تب فعال: بنفش
                  ? 'border-purple-500 text-purple-400' 
                  // رنگ تب‌های غیرفعال: خاکستری
                  : 'border-transparent text-gray-500 hover:text-gray-300' 
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Invite */}
        {/* پس‌زمینه سفید و حاشیه خاکستری روشن به پس‌زمینه تیره و حاشیه ملایم تغییر کرد */}
        <div className="bg-[#141419] border border-white/10 rounded-lg p-6 space-y-4"> 
          <h2 className="text-base font-semibold text-gray-300">Invite Member</h2> {/* متن روشن */}

          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" /> {/* آیکون خاکستری */}
              <input
                type="email"
                placeholder="colleague@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 bg-[#0c0c0e] text-gray-300" // پس‌زمینه تیره، متن روشن، فوکوس بنفش
              />
            </div>

            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
              className="px-3 py-2 text-sm border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 bg-[#0c0c0e] text-gray-300" // مشابه ورودی
            >
              {(['Admin', 'Editor', 'Viewer'] as Role[]).map((r) => (
                <option key={r} value={r} className="bg-[#141419] text-gray-300">{r}</option>
              ))}
            </select>

            {/* دکمه Invite: رنگ بنفش تیره */}
            <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors shadow-md shadow-purple-600/30"> 
              <UserPlus className="w-4 h-4" />
              Invite
            </button>
          </div>
        </div>

        {/* Members List */}
        <div className="bg-[#141419] border border-white/10 rounded-lg overflow-hidden">
          <div className="p-6 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-300"> {/* متن روشن */}
              Members
              <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-gray-700/50 text-gray-400 rounded-full"> {/* پس‌زمینه تیره، متن خاکستری */}
                {members.length}
              </span>
            </h2>
          </div>

          <div className="divide-y divide-white/5"> {/* جداکننده تیره */}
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
                      <span className="text-sm font-medium text-gray-300"> {/* نام کاربر روشن */}
                        {member.name}
                      </span>
                      {member.status === 'pending' && (
                        <span className="px-2 py-0.5 text-xs bg-yellow-600/30 text-yellow-400 rounded-full"> {/* وضعیت Pending با رنگ زرد تیره */}
                          Pending
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">{member.email}</div>
                  </div>

                  {/* Role Badge */}
                  {/* استفاده از رنگ‌های تعریف شده در roleConfig */}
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
                      className="px-2 py-1.5 text-sm border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 bg-[#0c0c0e] text-gray-300" // مشابه ورودی
                    >
                      {(['Admin', 'Editor', 'Viewer'] as Role[]).map((r) => (
                        <option key={r} value={r} className="bg-[#141419] text-gray-300">{r}</option>
                      ))}
                    </select>
                  )}

                  {/* Remove */}
                  {member.role !== 'Owner' && (
                    <button
                      // رنگ دکمه حذف: قرمز تیره با هاله بنفش
                      className="p-1.5 text-red-400 hover:text-red-500 hover:bg-red-900/30 rounded-lg transition-colors" 
                      onClick={() => handleRemove(member.id)}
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
        <div className="bg-[#141419] border border-white/10 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-300">Role Permissions</h2> {/* متن روشن */}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10"> {/* حاشیه تیره */}
                  <th className="text-left py-2 pr-4 font-medium text-gray-400">Permission</th> {/* متن خاکستری */}
                  {/* عنوان ستون‌های نقش‌ها با رنگ‌های تعریف شده */}
                  {(['Owner', 'Admin', 'Editor', 'Viewer'] as Role[]).map((r) => {
                     const roleInfo = roleConfig[r];
                     return (
                       <th key={r} className={`text-center py-2 px-4 font-medium ${roleInfo.color}`}> 
                         {r}
                       </th>
                     );
                   })}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5"> {/* جداکننده تیره */}
                {[
                  { label: 'View Ideas', perms: [true, true, true, true] },
                  { label: 'Create Ideas', perms: [true, true, true, false] },
                  { label: 'Edit Ideas', perms: [true, true, true, false] },
                  { label: 'Delete Ideas', perms: [true, true, false, false] },
                  { label: 'Manage Members', perms: [true, true, false, false] },
                  { label: 'Workspace Settings', perms: [true, false, false, false] },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 pr-4 text-gray-300">{row.label}</td> {/* متن روشن */}
                    {row.perms.map((has, i) => (
                      <td key={i} className="text-center py-2 px-4">
                        {has ? (
                          <span className="text-green-400">✓</span> // تیک سبز روشن
                        ) : (
                          <span className="text-gray-700">—</span> // خط تیره خاکستری تیره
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
