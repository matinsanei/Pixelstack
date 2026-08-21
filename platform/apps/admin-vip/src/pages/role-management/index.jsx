import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Header from '../../components/ui/Header';
import {
  Shield, ShieldCheck, ShieldAlert, Plus, Search, ChevronDown, ChevronRight, ChevronLeft, Menu,
  Users, Settings, FolderOpen, ListTodo, AlertCircle, MessageSquare,
  Eye, Edit3, Trash2, X, Check, GripVertical, Crown, Star,
  Lock, Palette, Copy, UserPlus, FileText, BarChart3,
} from 'lucide-react';
import { rolesApi, membersApi, lldapApi } from '../../services/adminApi';

const ICON_MAP = {
  Shield, ShieldCheck, ShieldAlert, Crown, Star, Eye, Palette,
  FileText, Users, Settings, FolderOpen, ListTodo, AlertCircle,
  MessageSquare, BarChart3, Lock, UserPlus,
};

function resolveIcon(icon) {
  if (!icon) return Shield;
  if (ICON_MAP[icon]) return ICON_MAP[icon];
  return Shield;
}

const PERMISSION_CATEGORIES = [
  {
    id: 'members',
    label: 'Members',
    icon: Users,
    permissions: [
      { id: 'members.view', label: 'View Members', description: 'View the member list and profiles' },
      { id: 'members.invite', label: 'Invite Members', description: 'Send invitations to new members' },
      { id: 'members.kick', label: 'Kick Members', description: 'Remove members from the organization' },
      { id: 'members.ban', label: 'Ban Members', description: 'Permanently ban members' },
      { id: 'members.assign-roles', label: 'Assign Roles', description: 'Change roles of other members' },
      { id: 'members.edit-profile', label: 'Edit Profiles', description: 'Edit other members profiles' },
    ],
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: FolderOpen,
    permissions: [
      { id: 'projects.view', label: 'View Projects', description: 'Access project listings and details' },
      { id: 'projects.create', label: 'Create Projects', description: 'Create new projects' },
      { id: 'projects.edit', label: 'Edit Projects', description: 'Modify project settings and details' },
      { id: 'projects.delete', label: 'Delete Projects', description: 'Archive or delete projects' },
      { id: 'projects.manage-members', label: 'Manage Project Members', description: 'Add or remove members from projects' },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    icon: ListTodo,
    permissions: [
      { id: 'tasks.view', label: 'View Tasks', description: 'See all tasks across projects' },
      { id: 'tasks.create', label: 'Create Tasks', description: 'Create new tasks and assignees' },
      { id: 'tasks.edit', label: 'Edit Tasks', description: 'Modify task details, priority, and status' },
      { id: 'tasks.delete', label: 'Delete Tasks', description: 'Remove tasks permanently' },
      { id: 'tasks.assign', label: 'Assign Tasks', description: 'Assign tasks to team members' },
      { id: 'tasks.manage-boards', label: 'Manage Boards', description: 'Create and configure task boards' },
    ],
  },
  {
    id: 'issues',
    label: 'Issues',
    icon: AlertCircle,
    permissions: [
      { id: 'issues.view', label: 'View Issues', description: 'Access issue tracker and reports' },
      { id: 'issues.create', label: 'Create Issues', description: 'Report new bugs and issues' },
      { id: 'issues.edit', label: 'Edit Issues', description: 'Update issue details and status' },
      { id: 'issues.delete', label: 'Delete Issues', description: 'Remove issues from tracker' },
      { id: 'issues.assign', label: 'Assign Issues', description: 'Assign issues to team members' },
      { id: 'issues.manage-priorities', label: 'Manage Priorities', description: 'Change issue severity and priority' },
    ],
  },
  {
    id: 'comments',
    label: 'Comments',
    icon: MessageSquare,
    permissions: [
      { id: 'comments.view', label: 'View Comments', description: 'Read comments on all content' },
      { id: 'comments.create', label: 'Post Comments', description: 'Create comments and replies' },
      { id: 'comments.edit', label: 'Edit Comments', description: 'Modify own and others comments' },
      { id: 'comments.delete', label: 'Delete Comments', description: 'Remove comments from any content' },
      { id: 'comments.moderate', label: 'Moderate Comments', description: 'Pin, lock, or hide comments' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    permissions: [
      { id: 'settings.view', label: 'View Settings', description: 'Access platform configuration' },
      { id: 'settings.general', label: 'General Settings', description: 'Modify general platform settings' },
      { id: 'settings.billing', label: 'Billing Settings', description: 'Access billing and subscription' },
      { id: 'settings.integrations', label: 'Integrations', description: 'Manage API keys and integrations' },
      { id: 'settings.security', label: 'Security Settings', description: 'Manage auth and security policies' },
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: BarChart3,
    permissions: [
      { id: 'analytics.view', label: 'View Analytics', description: 'Access analytics dashboards' },
      { id: 'analytics.export', label: 'Export Reports', description: 'Export data and reports' },
      { id: 'analytics.manage', label: 'Manage Reports', description: 'Create and configure custom reports' },
    ],
  },
];

const RoleCard = ({ role, isSelected, onClick, isDragging }) => {
  const IconComp = resolveIcon(role.icon);
  return (
    <div
      onClick={onClick}
      className={`group relative flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl cursor-pointer transition-all active:scale-[0.98] ${
        isSelected
          ? 'bg-white/[0.08] border border-white/20 shadow-lg'
          : 'bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] hover:border-white/10'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      {!role.isSystem && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity cursor-grab text-neutral-600">
          <GripVertical className="w-4 h-4" />
        </div>
      )}

      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${role.color}20`, border: `1px solid ${role.color}40` }}
      >
        <IconComp className="w-5 h-5" style={{ color: role.color }} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white">{role.name}</span>
          {role.isSystem && (
            <span className="text-[10px] px-1.5 py-0 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
              SYSTEM
            </span>
          )}
          {role.isDefault && (
            <span className="text-[10px] px-1.5 py-0 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
              DEFAULT
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-500 truncate mt-0.5">
          {role.memberCount} member{role.memberCount !== 1 ? 's' : ''} · {role.permissions.length} permissions
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <span
          className="w-3 h-3 rounded-full border-2"
          style={{ borderColor: role.color, backgroundColor: `${role.color}40` }}
        />
      </div>

      <ChevronRight className="w-4 h-4 text-neutral-600 group-hover:text-neutral-400 transition-colors" />
    </div>
  );
};

const PermissionToggle = ({ permission, enabled, onChange, disabled }) => (
  <div className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors ${
    enabled ? 'bg-white/[0.03]' : 'hover:bg-white/[0.02]'
  }`}>
    <div className="flex-1 min-w-0">
      <p className={`text-sm ${enabled ? 'text-white' : 'text-neutral-400'}`}>{permission.label}</p>
      <p className="text-xs text-neutral-600 mt-0.5">{permission.description}</p>
    </div>
    <button
      onClick={() => !disabled && onChange(!enabled)}
      disabled={disabled}
      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
        enabled ? 'bg-indigo-500' : 'bg-white/10'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform shadow-sm ${
          enabled ? 'left-5' : 'left-1'
        }`}
      />
    </button>
  </div>
);

const CreateRoleModal = ({ isOpen, onClose, onSave, editRole }) => {
  const [name, setName] = useState(editRole?.name || '');
  const [description, setDescription] = useState(editRole?.description || '');
  const [color, setColor] = useState(editRole?.color || '#3b82f6');
  const [selectedPerms, setSelectedPerms] = useState(new Set(editRole?.permissions || []));
  const [expandedCategories, setExpandedCategories] = useState(new Set(['members']));

  const PRESET_COLORS = [
    '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6',
    '#ec4899', '#06b6d4', '#f97316', '#64748b', '#10b981',
  ];

  const togglePerm = (permId) => {
    setSelectedPerms(prev => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const toggleCategory = (catId) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleAllInCategory = (catId) => {
    const cat = PERMISSION_CATEGORIES.find(c => c.id === catId);
    const allSelected = cat.permissions.every(p => selectedPerms.has(p.id));
    setSelectedPerms(prev => {
      const next = new Set(prev);
      cat.permissions.forEach(p => {
        if (allSelected) next.delete(p.id);
        else next.add(p.id);
      });
      return next;
    });
  };

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
      color,
      permissions: Array.from(selectedPerms),
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {editRole ? 'Edit Role' : 'Create Role'}
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              {editRole ? 'Modify role details and permissions' : 'Define a new role with specific permissions'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">Role Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Senior Developer"
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What does this role do?"
              rows={2}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
            />
          </div>

          {/* Color */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">Role Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-lg border-2 transition-all ${
                    color === c ? 'border-white scale-110' : 'border-transparent hover:border-white/30'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <div className="relative">
                <input
                  type="color"
                  value={color}
                  onChange={e => setColor(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-8 h-8"
                />
                <div className="w-8 h-8 rounded-lg border-2 border-dashed border-neutral-600 flex items-center justify-center">
                  <Palette className="w-4 h-4 text-neutral-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Permissions */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-3">Permissions</label>
            <div className="space-y-2">
              {PERMISSION_CATEGORIES.map(cat => {
                const CatIcon = cat.icon;
                const catSelected = cat.permissions.filter(p => selectedPerms.has(p.id)).length;
                const allSelected = catSelected === cat.permissions.length;
                const someSelected = catSelected > 0 && !allSelected;
                const isExpanded = expandedCategories.has(cat.id);

                return (
                  <div key={cat.id} className="bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden">
                    <div
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.03] transition-colors"
                      onClick={() => toggleCategory(cat.id)}
                    >
                      <button
                        onClick={e => { e.stopPropagation(); toggleAllInCategory(cat.id); }}
                        className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors shrink-0 ${
                          allSelected
                            ? 'bg-indigo-500 border-indigo-500'
                            : someSelected
                            ? 'bg-indigo-500/30 border-indigo-500/50'
                            : 'border-neutral-600'
                        }`}
                      >
                        {(allSelected || someSelected) && <Check className="w-3 h-3 text-white" />}
                      </button>
                      <CatIcon className="w-4 h-4 text-neutral-400" />
                      <span className="text-sm font-medium text-white flex-1">{cat.label}</span>
                      <span className="text-xs text-neutral-500">
                        {catSelected}/{cat.permissions.length}
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-neutral-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      )}
                    </div>
                    {isExpanded && (
                      <div className="border-t border-white/5 py-1">
                        {cat.permissions.map(perm => (
                          <PermissionToggle
                            key={perm.id}
                            permission={perm}
                            enabled={selectedPerms.has(perm.id)}
                            onChange={() => togglePerm(perm.id)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t border-white/10 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-4 py-2 text-sm font-medium bg-indigo-500 text-white rounded-lg hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {editRole ? 'Save Changes' : 'Create Role'}
          </button>
        </div>
      </div>
    </div>
  );
};

const RoleDetailPanel = ({ role, roles, onEdit, onDelete, onDuplicate, onAssignMembers, onRemoveMember, roleMembers = [], membersLoading = false, onBack }) => {
  const [activeTab, setActiveTab] = useState('permissions');
  const [searchMembers, setSearchMembers] = useState('');

  const filteredMembers = searchMembers
    ? roleMembers.filter(m => m.name.toLowerCase().includes(searchMembers.toLowerCase()) || m.email.toLowerCase().includes(searchMembers.toLowerCase()))
    : roleMembers;

  const groupedPerms = useMemo(() => {
    const groups = {};
    PERMISSION_CATEGORIES.forEach(cat => {
      const enabled = cat.permissions.filter(p => role.permissions.includes(p.id));
      const disabled = cat.permissions.filter(p => !role.permissions.includes(p.id));
      if (enabled.length > 0 || disabled.length > 0) {
        groups[cat.id] = { ...cat, enabled, disabled, total: cat.permissions.length };
      }
    });
    return groups;
  }, [role.permissions]);

  return (
    <>
      {onBack && (
        <div className="lg:hidden sticky top-16 z-30 flex items-center gap-2 px-3 py-2.5 bg-black/90 backdrop-blur border-b border-white/10 rounded-t-2xl">
          <button
            onClick={onBack}
            className="flex items-center gap-1 text-sm font-medium text-neutral-300 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Roles
          </button>
          <div className="flex-1" />
          {!role.isSystem && (
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => onEdit(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Edit role"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDuplicate(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Duplicate role"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(role)}
                className="p-2 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                title="Delete role"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
      {/* Role Header */}
      <div className="p-6 border-b border-white/10">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: `${role.color}20`, border: `1px solid ${role.color}40` }}
            >
              {React.createElement(resolveIcon(role.icon), {
                className: 'w-7 h-7',
                style: { color: role.color },
              })}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold text-white">{role.name}</h2>
                {role.isSystem && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
                    SYSTEM
                  </span>
                )}
                {role.isDefault && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium">
                    DEFAULT
                  </span>
                )}
              </div>
              <p className="text-sm text-neutral-400 mt-1">{role.description}</p>
            </div>
          </div>

          {!role.isSystem && (
            <div className="hidden lg:flex items-center gap-1">
              <button
                onClick={() => onEdit(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Edit role"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDuplicate(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Duplicate role"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(role)}
                className="p-2 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                title="Delete role"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-x-6 gap-y-2 mt-4 flex-wrap">
          <div className="flex items-center gap-2 text-sm">
            <Users className="w-4 h-4 text-neutral-500" />
            <span className="text-neutral-400">{role.memberCount} members</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Shield className="w-4 h-4 text-neutral-500" />
            <span className="text-neutral-400">{role.permissions.length} permissions</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Lock className="w-4 h-4 text-neutral-500" />
            <span className="text-neutral-400">Priority {role.priority}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/10">
        {['permissions', 'members'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 text-sm font-medium capitalize transition-colors relative ${
              activeTab === tab ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            {tab}
            {activeTab === tab && (
              <div className="absolute bottom-0 inset-x-6 h-0.5 bg-indigo-500 rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-6">
        {activeTab === 'permissions' && (
          <div className="space-y-4">
            {Object.values(groupedPerms).map(cat => {
              const CatIcon = cat.icon;
              return (
                <div key={cat.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <CatIcon className="w-4 h-4 text-neutral-500" />
                    <span className="text-xs text-neutral-500 uppercase tracking-wider font-medium">{cat.label}</span>
                    <span className="text-[10px] text-neutral-600">
                      {cat.enabled.length}/{cat.total}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {cat.enabled.map(p => (
                      <div key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-sm text-emerald-300">{p.label}</span>
                      </div>
                    ))}
                    {cat.disabled.map(p => (
                      <div key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/5 opacity-50">
                        <X className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                        <span className="text-sm text-neutral-500 line-through">{p.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'members' && (
          <div>
            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input
                  type="text"
                  value={searchMembers}
                  onChange={e => setSearchMembers(e.target.value)}
                  placeholder="Search members..."
                  className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
              <button
                onClick={() => onAssignMembers(role)}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-500/20 text-indigo-300 rounded-xl text-sm hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
              >
                <UserPlus className="w-4 h-4" />
                Add
              </button>
            </div>

            {membersLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-neutral-500">Loading members...</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                <p className="text-sm text-neutral-500">
                  {searchMembers ? 'No members match your search' : 'No members with this role'}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredMembers.map(member => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.03] transition-colors group"
                  >
                    <div className="relative">
                      <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white">
                        {member.name ? member.name.split(' ').map(n => n[0]).join('') : '?'}
                      </div>
                      <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-neutral-900 bg-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white font-medium truncate">{member.name}</p>
                      <p className="text-xs text-neutral-500 truncate">{member.email}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {!role.isSystem && (
                        <button
                          onClick={() => onRemoveMember(member, role)}
                          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-all"
                          title={`Remove from ${role.name}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </>
  );
};

const AssignMemberModal = ({ role, isOpen, onClose, onAssign }) => {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(null);

  const loadUsers = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const res = await membersApi.getMembers({ search: q, limit: 50, offset: 0 });
      setUsers(res.data || []);
    } catch (error) {
      console.error('Failed to load members:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      loadUsers();
    }
  }, [isOpen, loadUsers]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => loadUsers(search), 300);
    return () => clearTimeout(t);
  }, [search, isOpen, loadUsers]);

  const memberNames = (u) => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email || u.id || '';

  const handleAssign = async (user) => {
    setAssigning(user.id);
    try {
      await onAssign(user);
      setAssigning(null);
    } catch (error) {
      setAssigning(null);
    }
  };

  if (!isOpen || !role) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">Add Members</h2>
            <p className="text-xs text-neutral-500 mt-1">
              Assign users to <span style={{ color: role.color }}>{role.name}</span>
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 border-b border-white/10 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-neutral-500">Loading users...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
              <p className="text-sm text-neutral-500">No users found</p>
            </div>
          ) : (
            users.map(user => (
              <div key={user.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.03] transition-colors">
                <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white shrink-0">
                  {memberNames(user).split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{memberNames(user)}</p>
                  <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                </div>
                <button
                  onClick={() => handleAssign(user)}
                  disabled={assigning === user.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/20 text-indigo-300 rounded-lg text-xs hover:bg-indigo-500/30 transition-colors border border-indigo-500/30 disabled:opacity-50"
                >
                  {assigning === user.id ? (
                    <span className="w-3 h-3 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                  Add
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const DeleteConfirmModal = ({ role, isOpen, onConfirm, onCancel }) => {
  if (!isOpen || !role) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <Trash2 className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Delete Role</h3>
            <p className="text-xs text-neutral-500">This action cannot be undone</p>
          </div>
        </div>
        <p className="text-sm text-neutral-400 mb-6">
          Are you sure you want to delete the <strong className="text-white">{role.name}</strong> role?
          {role.memberCount > 0 && (
            <span className="text-amber-400 block mt-2">
              {role.memberCount} member{role.memberCount !== 1 ? 's' : ''} currently have this role and will lose its permissions.
            </span>
          )}
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => { onConfirm(role); onCancel(); }}
            className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-lg hover:bg-red-400 transition-colors"
          >
            Delete Role
          </button>
        </div>
      </div>
    </div>
  );
};

const PanelAccessSection = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showProvision, setShowProvision] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await lldapApi.getStatus();
      setStatus(res);
    } catch (error) {
      console.error('Failed to load LLDAP status:', error);
      setLoadError(error.message || 'LLDAP unreachable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete LLDAP user ${user.email || user.id}? This revokes their panel access.`)) return;
    setBusy(true);
    try {
      await lldapApi.deleteUser(user.id);
      showToast('User removed from panel access');
      await loadStatus();
    } catch (error) {
      console.error('Failed to delete LLDAP user:', error);
      showToast(error.message || 'Failed to delete user');
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await lldapApi.syncRoles();
      showToast(`Sync complete: ${res.updated} updated, ${res.created} created, ${res.skipped} skipped`);
      await loadStatus();
    } catch (error) {
      console.error('Failed to sync roles:', error);
      showToast(error.message || 'Failed to sync roles');
    } finally {
      setBusy(false);
    }
  };

  const members = status?.users || [];

  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <Lock className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Panel Access (Authelia / LLDAP)</h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Users synced to LLDAP gain access to protected panels ({status?.adminsGroup ? 'group admins' : ''}). Assign the admin role to grant access.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSync}
              disabled={busy || !status?.reachable}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-white/5 text-neutral-300 rounded-xl hover:bg-white/10 border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Users className="w-4 h-4" />
              Sync Roles
            </button>
            <button
              onClick={() => setShowProvision(true)}
              disabled={busy || !status?.reachable}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-xl hover:bg-indigo-500/30 border border-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Provision User
            </button>
          </div>
        </div>

        {status?.reachable && (
          <div className="flex items-center gap-4 mt-4 flex-wrap">
            <span className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> LLDAP online
            </span>
            <span className="text-xs text-neutral-500">{members.length} LLDAP user{members.length !== 1 ? 's' : ''}</span>
            {status.adminsGroup && (
              <span className="text-xs text-neutral-500">{status.adminsGroup.memberCount} in admins group</span>
            )}
          </div>
        )}
      </div>

      <div className="p-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-neutral-500">Checking LLDAP...</p>
          </div>
        ) : loadError ? (
          <div className="text-center py-8">
            <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
            <p className="text-sm text-red-400">{loadError}</p>
            <p className="text-xs text-neutral-600 mt-1">Authelia panel login depends on LLDAP being reachable.</p>
            <button
              onClick={loadStatus}
              className="mt-3 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 border border-indigo-500/30 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
            <p className="text-sm text-neutral-500">No users provisioned yet</p>
          </div>
        ) : (
          <div className="space-y-1">
            {members.map(user => (
              <div key={user.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.03] transition-colors group">
                <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white shrink-0">
                  {(user.displayName || user.id || '').split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{user.displayName || user.id}</p>
                  <p className="text-xs text-neutral-500 truncate">{user.email || user.id}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {user.groups?.map(g => (
                    <span key={g.id} className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                      g.displayName === 'admins' || g.displayName === 'lldap_admin'
                        ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                        : 'bg-white/5 text-neutral-400 border-white/10'
                    }`}>
                      {g.displayName}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => handleDelete(user)}
                  disabled={busy || user.id === 'admin' || user.groups?.some(g => g.displayName === 'lldap_admin')}
                  className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  title={user.id === 'admin' || user.groups?.some(g => g.displayName === 'lldap_admin') ? 'Protected LLDAP admin' : 'Revoke panel access'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showProvision && <ProvisionUserModal status={status} onClose={() => setShowProvision(false)} onDone={async () => { setShowProvision(false); await loadStatus(); }} onToast={showToast} />}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="flex items-center gap-2 px-4 py-3 bg-neutral-800 border border-white/10 rounded-xl shadow-xl">
            <Check className="w-4 h-4 text-emerald-400" />
            <span className="text-sm text-white">{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
};

const ProvisionUserModal = ({ status, onClose, onDone, onToast }) => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const existingIds = new Set((status?.users || []).map(u => u.id));

  const loadUsers = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const res = await membersApi.getMembers({ search: q, limit: 50, offset: 0 });
      setUsers(res.data || []);
    } catch (error) {
      console.error('Failed to load members:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSearch('');
    setSelectedUser(null);
    setPassword('');
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const t = setTimeout(() => loadUsers(search), 300);
    return () => clearTimeout(t);
  }, [search, loadUsers]);

  const memberNames = (u) => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email || u.id || '';

  const handleSave = async () => {
    if (!selectedUser) return;
    if (!password || password.length < 8) {
      onToast('Password must be at least 8 characters');
      return;
    }
    setSaving(true);
    try {
      const res = await lldapApi.provision({ userId: selectedUser.id, password });
      onToast(`${res.created ? 'Provisioned' : 'Updated'} ${selectedUser.email || selectedUser.id}${res.hasPanel ? ' (panel access)' : ''}`);
      await onDone();
    } catch (error) {
      console.error('Failed to provision user:', error);
      onToast(error.message || 'Failed to provision user');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">Provision Panel User</h2>
            <p className="text-xs text-neutral-500 mt-1">
              Create or update an LLDAP user so they can sign in to protected panels
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search platform users..."
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div className="space-y-1 max-h-52 overflow-y-auto">
            {loading ? (
              <div className="text-center py-6">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : users.length === 0 ? (
              <p className="text-center text-sm text-neutral-500 py-6">No users found</p>
            ) : (
              users.map(user => {
                const alreadyProvisioned = existingIds.has(user.email);
                return (
                  <button
                    key={user.id}
                    onClick={() => setSelectedUser(user)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-left ${
                      selectedUser?.id === user.id ? 'bg-indigo-500/10 border border-indigo-500/30' : 'hover:bg-white/[0.03] border border-transparent'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-medium text-white shrink-0">
                      {memberNames(user).split(' ').map(n => n[0]).slice(0, 2).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white font-medium truncate">{memberNames(user)}</p>
                      <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                    </div>
                    {alreadyProvisioned && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                        EXISTS
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Initial password (min 8 chars)"
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t border-white/10 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!selectedUser || saving}
            className="px-4 py-2 text-sm font-medium bg-indigo-500 text-white rounded-lg hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? (
              <span className="flex items-center gap-2"><span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</span>
            ) : 'Provision'}
          </button>
        </div>
      </div>
    </div>
  );
};

const RoleList = ({
  filteredRoles, loading, loadError, selectedRoleId, onSelect, searchQuery, setSearchQuery, onRetry,
}) => (
  <div className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
    <div className="p-4 border-b border-white/10">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search roles..."
          className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        />
      </div>
    </div>
    <div className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-neutral-500">Loading roles...</p>
        </div>
      ) : loadError ? (
        <div className="text-center py-12 px-4">
          <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
          <p className="text-sm text-red-400">{loadError}</p>
          <button
            onClick={onRetry}
            className="mt-4 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
          >
            Retry
          </button>
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="text-center py-12">
          <Shield className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
          <p className="text-sm text-neutral-500">No roles found</p>
        </div>
      ) : (
        filteredRoles.map((role) => (
          <RoleCard key={role.id} role={role} isSelected={selectedRoleId === role.id} onClick={() => onSelect(role)} />
        ))
      )}
    </div>
    <div className="p-4 border-t border-white/10">
      <div className="flex items-center gap-1.5 flex-wrap">
        {filteredRoles.slice(0, 6).map((r) => (
          <div key={r.id} className="w-3 h-3 rounded-full" style={{ backgroundColor: r.color }} title={r.name} />
        ))}
        {filteredRoles.length > 6 && (
          <span className="text-[10px] text-neutral-600">+{filteredRoles.length - 6}</span>
        )}
      </div>
    </div>
  </div>
);

const RoleManagement = () => {
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editRole, setEditRole] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  // Mobile Discord/Telegram-style slide-in panels
  const [listDrawerOpen, setListDrawerOpen] = useState(false);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);

  const isMobile = useCallback(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
    []
  );

  // Close any open mobile drawer with the Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setListDrawerOpen(false);
        setDetailDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Lock body scroll while a mobile drawer is open
  useEffect(() => {
    const open = listDrawerOpen || detailDrawerOpen;
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [listDrawerOpen, detailDrawerOpen]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await rolesApi.getRoles();
      const list = res.data || [];
      setRoles(list);
      setSelectedRoleId(prev => {
        if (prev && list.some(r => r.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (error) {
      console.error('Failed to load roles:', error);
      setLoadError(error.message || 'Failed to load roles');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const selectedRole = useMemo(() => roles.find(r => r.id === selectedRoleId) || null, [roles, selectedRoleId]);

  const [selectedMembers, setSelectedMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!selectedRoleId) {
      setSelectedMembers([]);
      return;
    }
    setMembersLoading(true);
    rolesApi.getRole(selectedRoleId)
      .then(res => {
        if (cancelled) return;
        setSelectedMembers((res.members || []).map(m => ({
          id: m.id,
          name: [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email,
          email: m.email,
        })));
      })
      .catch(err => console.error('Failed to load role members:', err))
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedRoleId]);

  const filteredRoles = useMemo(() => {
    if (!searchQuery) return roles;
    const q = searchQuery.toLowerCase();
    return roles.filter(r => r.name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q));
  }, [roles, searchQuery]);

  const handleCreateRole = async (data) => {
    try {
      const created = await rolesApi.createRole(data);
      await loadRoles();
      if (created?.id) { setSelectedRoleId(created.id); if (isMobile()) setDetailDrawerOpen(true); }
      showToast(`Role "${created?.name || data.name}" created`);
    } catch (error) {
      console.error('Failed to create role:', error);
      showToast(error.message || 'Failed to create role');
    }
  };

  const handleEditRole = (role) => {
    setEditRole(role);
    setShowCreateModal(true);
  };

  const handleSaveEdit = async (data) => {
    try {
      const updated = await rolesApi.updateRole(editRole.id, data);
      await loadRoles();
      if (updated?.id) { setSelectedRoleId(updated.id); if (isMobile()) setDetailDrawerOpen(true); }
      showToast(`Role "${updated?.name || data.name}" updated`);
    } catch (error) {
      console.error('Failed to update role:', error);
      showToast(error.message || 'Failed to update role');
    }
    setEditRole(null);
  };

  const handleDeleteRole = async (role) => {
    try {
      await rolesApi.deleteRole(role.id);
      await loadRoles();
      showToast(`Role "${role.name}" deleted`);
    } catch (error) {
      console.error('Failed to delete role:', error);
      showToast(error.message || 'Failed to delete role');
    }
  };

  const handleDuplicate = async (role) => {
    try {
      const created = await rolesApi.createRole({
        name: `${role.name} (Copy)`,
        description: role.description,
        color: role.color,
        icon: role.icon,
        permissions: role.permissions,
        priority: (roles.length || 0) + 1,
      });
      await loadRoles();
      if (created?.id) { setSelectedRoleId(created.id); if (isMobile()) setDetailDrawerOpen(true); }
      showToast(`Role duplicated as "${created?.name || role.name}"`);
    } catch (error) {
      console.error('Failed to duplicate role:', error);
      showToast(error.message || 'Failed to duplicate role');
    }
  };

  const handleAssignMembers = (role) => {
    setAssignTarget(role);
  };

  const handleAssignMember = async (user) => {
    try {
      await rolesApi.assignMember(assignTarget.id, user.id);
      showToast(`${user.email} added to ${assignTarget.name}`);
      setAssignTarget(null);
      await loadRoles();
    } catch (error) {
      console.error('Failed to assign member:', error);
      showToast(error.message || 'Failed to assign member');
      throw error;
    }
  };

  const handleRemoveMember = async (member, role) => {
    try {
      await rolesApi.removeMember(role.id, member.id);
      showToast(`${member.name} removed from ${role.name}`);
      await loadRoles();
    } catch (error) {
      console.error('Failed to remove member:', error);
      showToast(error.message || 'Failed to remove member');
    }
  };

  const handleOpenCreate = () => {
    setEditRole(null);
    setShowCreateModal(true);
  };

  const handleSelectRole = (role) => {
    setSelectedRoleId(role.id);
    if (isMobile()) {
      setListDrawerOpen(false);
      setDetailDrawerOpen(true);
    }
  };

  const handleBackToList = () => {
    setDetailDrawerOpen(false);
  };

  useEffect(() => {
    if (!selectedRole && detailDrawerOpen) setDetailDrawerOpen(false);
  }, [selectedRole, detailDrawerOpen]);

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="pt-20 pb-8">
        {/* Page Header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 sm:gap-3">
                <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-400" />
                <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">Roles & Permissions</h1>
              </div>
              <p className="text-neutral-500 text-sm mt-1 hidden sm:block">
                Manage team roles and control access across your organization
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setListDrawerOpen(true)}
                className="lg:hidden p-2.5 bg-white/5 border border-white/10 rounded-xl text-neutral-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                aria-label="Open roles panel"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                onClick={handleOpenCreate}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-400 transition-colors shadow-lg shadow-indigo-500/20"
              >
                <Plus className="w-4 h-4" />
                Create Role
              </button>
            </div>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto flex-nowrap sm:flex-wrap pb-1">
            {[
              { label: 'Total Roles', value: roles.length, color: 'text-white' },
              { label: 'System Roles', value: roles.filter(r => r.isSystem).length, color: 'text-amber-400' },
              { label: 'Custom Roles', value: roles.filter(r => !r.isSystem).length, color: 'text-indigo-400' },
              { label: 'Default Role', value: roles.find(r => r.isDefault)?.name || 'None', color: 'text-blue-400' },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-2 px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-lg shrink-0">
                <span className="text-xs text-neutral-500">{s.label}</span>
                <span className={`text-sm font-medium ${s.color}`}>{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Panel Access (LLDAP / Authelia) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <PanelAccessSection />
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="hidden lg:grid lg:grid-cols-12 gap-6">
            {/* Role List Sidebar */}
            <div className="lg:col-span-4 xl:col-span-3">
              <div className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-white/10">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search roles..."
                      className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                  </div>
                </div>

                <div className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
                  {loading ? (
                    <div className="text-center py-12">
                      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-sm text-neutral-500">Loading roles...</p>
                    </div>
                  ) : loadError ? (
                    <div className="text-center py-12 px-4">
                      <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
                      <p className="text-sm text-red-400">{loadError}</p>
                      <button
                        onClick={loadRoles}
                        className="mt-4 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
                      >
                        Retry
                      </button>
                    </div>
                  ) : filteredRoles.length === 0 ? (
                    <div className="text-center py-12">
                      <Shield className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                      <p className="text-sm text-neutral-500">No roles found</p>
                    </div>
                  ) : (
                    filteredRoles.map(role => (
                      <RoleCard
                        key={role.id}
                        role={role}
                        isSelected={selectedRoleId === role.id}
                        onClick={() => handleSelectRole(role)}
                      />
                    ))
                  )}
                </div>

                {/* Role color legend */}
                <div className="p-4 border-t border-white/10">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {filteredRoles.slice(0, 6).map(r => (
                      <div
                        key={r.id}
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: r.color }}
                        title={r.name}
                      />
                    ))}
                    {filteredRoles.length > 6 && (
                      <span className="text-[10px] text-neutral-600">+{filteredRoles.length - 6}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Role Detail */}
            <div className="lg:col-span-8 xl:col-span-9">
              {selectedRole ? (
                <RoleDetailPanel
                  role={selectedRole}
                  roles={roles}
                  onEdit={handleEditRole}
                  onDelete={setDeleteTarget}
                  onDuplicate={handleDuplicate}
                  onAssignMembers={handleAssignMembers}
                  onRemoveMember={handleRemoveMember}
                  roleMembers={selectedMembers}
                  membersLoading={membersLoading}
                  onBack={handleBackToList}
                />
              ) : (
                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-20 text-center">
                  <Shield className="w-16 h-16 text-neutral-800 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-neutral-400 mb-2">Select a Role</h3>
                  <p className="text-sm text-neutral-600">Choose a role from the sidebar to view its details and permissions</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Discord/Telegram-style slide-in panels (Desktop keeps the two-pane above) */}
      <div className="lg:hidden">
        {/* Base landing — opens the left (roles) panel from the menu */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-10 text-center">
            <Shield className="w-14 h-14 text-neutral-800 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-neutral-300 mb-2">Select a Role</h3>
            <p className="text-sm text-neutral-600 mb-6">Open the roles panel from the menu to pick a role and view its details.</p>
            <button
              onClick={() => setListDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-400 transition-colors"
            >
              <Menu className="w-4 h-4" />
              Roles Panel
            </button>
          </div>
        </div>

        {/* LEFT drawer — roles list (slides from left, toggled by the menu key) */}
        <AnimatePresence>
          {listDrawerOpen && (
            <React.Fragment key="left-drawer">
              <motion.div
                className="fixed inset-0 z-40 bg-black/60"
                onClick={() => setListDrawerOpen(false)}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              />
              <motion.div
                className="fixed top-0 left-0 z-50 h-full w-[85%] max-w-sm bg-neutral-950 border-r border-white/10 flex flex-col"
                initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                transition={{ type: 'tween', duration: 0.25 }}
              >
                <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
                  <span className="text-sm font-semibold text-white">Roles</span>
                  <button
                    onClick={() => setListDrawerOpen(false)}
                    className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                    aria-label="Close roles panel"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-2">
                  <RoleList
                    filteredRoles={filteredRoles}
                    loading={loading}
                    loadError={loadError}
                    selectedRoleId={selectedRoleId}
                    onSelect={handleSelectRole}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    onRetry={loadRoles}
                  />
                </div>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>

        {/* RIGHT drawer — role detail (slides from right, like Telegram opening a chat) */}
        <AnimatePresence>
          {detailDrawerOpen && selectedRole && (
            <React.Fragment key="right-drawer">
              <motion.div
                className="fixed inset-0 z-40 bg-black/60"
                onClick={() => setDetailDrawerOpen(false)}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              />
              <motion.div
                className="fixed top-0 right-0 z-50 h-full w-full sm:w-[92%] max-w-2xl bg-neutral-950 border-l border-white/10 flex flex-col"
                initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
                transition={{ type: 'tween', duration: 0.25 }}
              >
                <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
                  <span className="text-sm font-semibold text-white truncate">{selectedRole.name}</span>
                  <button
                    onClick={() => setDetailDrawerOpen(false)}
                    className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                    aria-label="Close role detail"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto">
                  <RoleDetailPanel
                    role={selectedRole}
                    roles={roles}
                    onEdit={handleEditRole}
                    onDelete={setDeleteTarget}
                    onDuplicate={handleDuplicate}
                    onAssignMembers={handleAssignMembers}
                    onRemoveMember={handleRemoveMember}
                    roleMembers={selectedMembers}
                    membersLoading={membersLoading}
                    onBack={() => setDetailDrawerOpen(false)}
                  />
                </div>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>
      </div>

      {/* Create/Edit Modal */}
      <CreateRoleModal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setEditRole(null); }}
        onSave={editRole ? handleSaveEdit : handleCreateRole}
        editRole={editRole}
      />

      {/* Delete Confirm Modal */}
      <DeleteConfirmModal
        role={deleteTarget}
        isOpen={!!deleteTarget}
        onConfirm={handleDeleteRole}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Assign Members Modal */}
      <AssignMemberModal
        role={assignTarget}
        isOpen={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        onAssign={handleAssignMember}
      />

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="flex items-center gap-2 px-4 py-3 bg-neutral-800 border border-white/10 rounded-xl shadow-xl">
            <Check className="w-4 h-4 text-emerald-400" />
            <span className="text-sm text-white">{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoleManagement;
