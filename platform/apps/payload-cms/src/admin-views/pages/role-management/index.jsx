import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import EmbeddedHeader from '../../shared/EmbeddedHeader';
import {
  Shield, ShieldCheck, ShieldAlert, Plus, Search, ChevronDown, ChevronRight, ChevronLeft, Menu,
  Users, Settings, FolderOpen, ListTodo, AlertCircle, MessageSquare,
  Eye, Edit3, Trash2, X, Check, GripVertical, Crown, Star,
  Lock, Palette, Copy, UserPlus, FileText, BarChart3,
} from 'lucide-react';
import { rolesApi, membersApi, lldapApi } from '../../shared/adminApi';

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

const getPermissionCategories = (t) => [
  {
    id: 'members',
    label: t('roles:perms.catMembers'),
    icon: Users,
    permissions: [
      { id: 'members.view', label: t('roles:perms.' + 'members.view', { keySeparator: false }), description: t('roles:perms.' + 'members.view.desc', { keySeparator: false }) },
      { id: 'members.invite', label: t('roles:perms.' + 'members.invite', { keySeparator: false }), description: t('roles:perms.' + 'members.invite.desc', { keySeparator: false }) },
      { id: 'members.kick', label: t('roles:perms.' + 'members.kick', { keySeparator: false }), description: t('roles:perms.' + 'members.kick.desc', { keySeparator: false }) },
      { id: 'members.ban', label: t('roles:perms.' + 'members.ban', { keySeparator: false }), description: t('roles:perms.' + 'members.ban.desc', { keySeparator: false }) },
      { id: 'members.assign-roles', label: t('roles:perms.' + 'members.assign-roles', { keySeparator: false }), description: t('roles:perms.' + 'members.assign-roles.desc', { keySeparator: false }) },
      { id: 'members.edit-profile', label: t('roles:perms.' + 'members.edit-profile', { keySeparator: false }), description: t('roles:perms.' + 'members.edit-profile.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'projects',
    label: t('roles:perms.catProjects'),
    icon: FolderOpen,
    permissions: [
      { id: 'projects.view', label: t('roles:perms.' + 'projects.view', { keySeparator: false }), description: t('roles:perms.' + 'projects.view.desc', { keySeparator: false }) },
      { id: 'projects.create', label: t('roles:perms.' + 'projects.create', { keySeparator: false }), description: t('roles:perms.' + 'projects.create.desc', { keySeparator: false }) },
      { id: 'projects.edit', label: t('roles:perms.' + 'projects.edit', { keySeparator: false }), description: t('roles:perms.' + 'projects.edit.desc', { keySeparator: false }) },
      { id: 'projects.delete', label: t('roles:perms.' + 'projects.delete', { keySeparator: false }), description: t('roles:perms.' + 'projects.delete.desc', { keySeparator: false }) },
      { id: 'projects.manage-members', label: t('roles:perms.' + 'projects.manage-members', { keySeparator: false }), description: t('roles:perms.' + 'projects.manage-members.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'tasks',
    label: t('roles:perms.catTasks'),
    icon: ListTodo,
    permissions: [
      { id: 'tasks.view', label: t('roles:perms.' + 'tasks.view', { keySeparator: false }), description: t('roles:perms.' + 'tasks.view.desc', { keySeparator: false }) },
      { id: 'tasks.create', label: t('roles:perms.' + 'tasks.create', { keySeparator: false }), description: t('roles:perms.' + 'tasks.create.desc', { keySeparator: false }) },
      { id: 'tasks.edit', label: t('roles:perms.' + 'tasks.edit', { keySeparator: false }), description: t('roles:perms.' + 'tasks.edit.desc', { keySeparator: false }) },
      { id: 'tasks.delete', label: t('roles:perms.' + 'tasks.delete', { keySeparator: false }), description: t('roles:perms.' + 'tasks.delete.desc', { keySeparator: false }) },
      { id: 'tasks.assign', label: t('roles:perms.' + 'tasks.assign', { keySeparator: false }), description: t('roles:perms.' + 'tasks.assign.desc', { keySeparator: false }) },
      { id: 'tasks.manage-boards', label: t('roles:perms.' + 'tasks.manage-boards', { keySeparator: false }), description: t('roles:perms.' + 'tasks.manage-boards.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'issues',
    label: t('roles:perms.catIssues'),
    icon: AlertCircle,
    permissions: [
      { id: 'issues.view', label: t('roles:perms.' + 'issues.view', { keySeparator: false }), description: t('roles:perms.' + 'issues.view.desc', { keySeparator: false }) },
      { id: 'issues.create', label: t('roles:perms.' + 'issues.create', { keySeparator: false }), description: t('roles:perms.' + 'issues.create.desc', { keySeparator: false }) },
      { id: 'issues.edit', label: t('roles:perms.' + 'issues.edit', { keySeparator: false }), description: t('roles:perms.' + 'issues.edit.desc', { keySeparator: false }) },
      { id: 'issues.delete', label: t('roles:perms.' + 'issues.delete', { keySeparator: false }), description: t('roles:perms.' + 'issues.delete.desc', { keySeparator: false }) },
      { id: 'issues.assign', label: t('roles:perms.' + 'issues.assign', { keySeparator: false }), description: t('roles:perms.' + 'issues.assign.desc', { keySeparator: false }) },
      { id: 'issues.manage-priorities', label: t('roles:perms.' + 'issues.manage-priorities', { keySeparator: false }), description: t('roles:perms.' + 'issues.manage-priorities.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'comments',
    label: t('roles:perms.catComments'),
    icon: MessageSquare,
    permissions: [
      { id: 'comments.view', label: t('roles:perms.' + 'comments.view', { keySeparator: false }), description: t('roles:perms.' + 'comments.view.desc', { keySeparator: false }) },
      { id: 'comments.create', label: t('roles:perms.' + 'comments.create', { keySeparator: false }), description: t('roles:perms.' + 'comments.create.desc', { keySeparator: false }) },
      { id: 'comments.edit', label: t('roles:perms.' + 'comments.edit', { keySeparator: false }), description: t('roles:perms.' + 'comments.edit.desc', { keySeparator: false }) },
      { id: 'comments.delete', label: t('roles:perms.' + 'comments.delete', { keySeparator: false }), description: t('roles:perms.' + 'comments.delete.desc', { keySeparator: false }) },
      { id: 'comments.moderate', label: t('roles:perms.' + 'comments.moderate', { keySeparator: false }), description: t('roles:perms.' + 'comments.moderate.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'settings',
    label: t('roles:perms.catSettings'),
    icon: Settings,
    permissions: [
      { id: 'settings.view', label: t('roles:perms.' + 'settings.view', { keySeparator: false }), description: t('roles:perms.' + 'settings.view.desc', { keySeparator: false }) },
      { id: 'settings.general', label: t('roles:perms.' + 'settings.general', { keySeparator: false }), description: t('roles:perms.' + 'settings.general.desc', { keySeparator: false }) },
      { id: 'settings.billing', label: t('roles:perms.' + 'settings.billing', { keySeparator: false }), description: t('roles:perms.' + 'settings.billing.desc', { keySeparator: false }) },
      { id: 'settings.integrations', label: t('roles:perms.' + 'settings.integrations', { keySeparator: false }), description: t('roles:perms.' + 'settings.integrations.desc', { keySeparator: false }) },
      { id: 'settings.security', label: t('roles:perms.' + 'settings.security', { keySeparator: false }), description: t('roles:perms.' + 'settings.security.desc', { keySeparator: false }) },
    ],
  },
  {
    id: 'analytics',
    label: t('roles:perms.catAnalytics'),
    icon: BarChart3,
    permissions: [
      { id: 'analytics.view', label: t('roles:perms.' + 'analytics.view', { keySeparator: false }), description: t('roles:perms.' + 'analytics.view.desc', { keySeparator: false }) },
      { id: 'analytics.export', label: t('roles:perms.' + 'analytics.export', { keySeparator: false }), description: t('roles:perms.' + 'analytics.export.desc', { keySeparator: false }) },
      { id: 'analytics.manage', label: t('roles:perms.' + 'analytics.manage', { keySeparator: false }), description: t('roles:perms.' + 'analytics.manage.desc', { keySeparator: false }) },
    ],
  },
];

const RoleCard = ({ role, isSelected, onClick, isDragging }) => {
  const { t } = useTranslation();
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
              {t('roles:system')}
            </span>
          )}
          {role.isDefault && (
            <span className="text-[10px] px-1.5 py-0 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
              {t('roles:default')}
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-500 truncate mt-0.5">
          {t('roles:memberCount', { count: role.memberCount })} · {t('roles:permissionCount', { count: role.permissions.length })}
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
  const { t } = useTranslation();
  const [name, setName] = useState(editRole?.name || '');
  const [description, setDescription] = useState(editRole?.description || '');
  const [color, setColor] = useState(editRole?.color || '#3b82f6');
  const [selectedPerms, setSelectedPerms] = useState(new Set(editRole?.permissions || []));
  const [expandedCategories, setExpandedCategories] = useState(new Set(['members']));

  const CATS = useMemo(() => getPermissionCategories(t), [t]);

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
    const cat = CATS.find(c => c.id === catId);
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
              {editRole ? t('roles:editRoleTitle') : t('roles:createRoleTitle')}
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              {editRole ? t('roles:editRoleDesc') : t('roles:createRoleDesc')}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">{t('roles:roleName')}</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t('roles:roleNamePlaceholder')}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">{t('roles:description')}</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={t('roles:descriptionPlaceholder')}
              rows={2}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
            />
          </div>

          {/* Color */}
          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">{t('roles:roleColor')}</label>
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
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-3">{t('roles:permissions')}</label>
            <div className="space-y-2">
              {CATS.map(cat => {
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
            {t('roles:cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-4 py-2 text-sm font-medium bg-indigo-500 text-white rounded-lg hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {editRole ? t('roles:saveChanges') : t('roles:createRole')}
          </button>
        </div>
      </div>
    </div>
  );
};

const RoleDetailPanel = ({ role, roles, onEdit, onDelete, onDuplicate, onAssignMembers, onRemoveMember, roleMembers = [], membersLoading = false, onBack }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('permissions');
  const [searchMembers, setSearchMembers] = useState('');

  const filteredMembers = searchMembers
    ? roleMembers.filter(m => m.name.toLowerCase().includes(searchMembers.toLowerCase()) || m.email.toLowerCase().includes(searchMembers.toLowerCase()))
    : roleMembers;

  const groupedPerms = useMemo(() => {
    const groups = {};
    getPermissionCategories(t).forEach(cat => {
      const enabled = cat.permissions.filter(p => role.permissions.includes(p.id));
      const disabled = cat.permissions.filter(p => !role.permissions.includes(p.id));
      if (enabled.length > 0 || disabled.length > 0) {
        groups[cat.id] = { ...cat, enabled, disabled, total: cat.permissions.length };
      }
    });
    return groups;
  }, [role.permissions, t]);

  return (
    <>
      {onBack && (
        <div className="lg:hidden sticky top-16 z-30 flex items-center gap-2 px-3 py-2.5 bg-black/90 backdrop-blur border-b border-white/10 rounded-t-2xl">
          <button
            onClick={onBack}
            className="flex items-center gap-1 text-sm font-medium text-neutral-300 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            {t('roles:roles')}
          </button>
          <div className="flex-1" />
          {!role.isSystem && (
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => onEdit(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title={t('roles:editRole')}
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDuplicate(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title={t('roles:duplicateRole')}
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(role)}
                className="p-2 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                title={t('roles:deleteRole')}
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
                    {t('roles:system')}
                  </span>
                )}
                {role.isDefault && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium">
                    {t('roles:default')}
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
                title={t('roles:editRole')}
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDuplicate(role)}
                className="p-2 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title={t('roles:duplicateRole')}
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(role)}
                className="p-2 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                title={t('roles:deleteRole')}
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
            <span className="text-neutral-400">{t('roles:memberCount', { count: role.memberCount })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Shield className="w-4 h-4 text-neutral-500" />
            <span className="text-neutral-400">{t('roles:permissionCount', { count: role.permissions.length })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Lock className="w-4 h-4 text-neutral-500" />
            <span className="text-neutral-400">{t('roles:priority', { priority: role.priority })}</span>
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
            {t(`roles:${tab === 'permissions' ? 'permissionsTab' : 'membersTab'}`)}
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
                  placeholder={t('roles:searchMembers')}
                  className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
              <button
                onClick={() => onAssignMembers(role)}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-500/20 text-indigo-300 rounded-xl text-sm hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
              >
                <UserPlus className="w-4 h-4" />
                {t('roles:add')}
              </button>
            </div>

            {membersLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-neutral-500">{t('roles:loadingMembers')}</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                <p className="text-sm text-neutral-500">
                  {searchMembers ? t('roles:noMembersMatch') : t('roles:noMembersWithRole')}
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
                          title={t('roles:removeFromRole', { name: role.name })}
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
  const { t } = useTranslation();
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
            <h2 className="text-lg font-semibold text-white">{t('roles:addMembersTitle')}</h2>
            <p className="text-xs text-neutral-500 mt-1">
              {t('roles:addMembersDesc')} <span style={{ color: role.color }}>{role.name}</span>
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
              placeholder={t('roles:searchNameEmailPlaceholder')}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-neutral-500">{t('roles:loadingUsers')}</p>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
              <p className="text-sm text-neutral-500">{t('roles:noUsers')}</p>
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
                  {t('roles:add')}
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
  const { t } = useTranslation();
  if (!isOpen || !role) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <Trash2 className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">{t('roles:deleteRoleTitle')}</h3>
            <p className="text-xs text-neutral-500">{t('roles:deleteRoleWarning')}</p>
          </div>
        </div>
        <p className="text-sm text-neutral-400 mb-6">
          {t('roles:deleteRoleConfirm', { name: role.name })}
          {role.memberCount > 0 && (
            <span className="text-amber-400 block mt-2">
              {t('roles:deleteRoleMemberWarning', { count: role.memberCount })}
            </span>
          )}
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            {t('roles:cancel')}
          </button>
          <button
            onClick={() => { onConfirm(role); onCancel(); }}
            className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-lg hover:bg-red-400 transition-colors"
          >
            {t('roles:deleteRoleButton')}
          </button>
        </div>
      </div>
    </div>
  );
};

const PanelAccessSection = () => {
  const { t } = useTranslation();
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
      setLoadError(error.message || t('roles:lldapErrorDesc'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleDelete = async (user) => {
    if (!window.confirm(t('roles:deleteLldapConfirm', { name: user.email || user.id }))) return;
    setBusy(true);
    try {
      await lldapApi.deleteUser(user.id);
      showToast(t('roles:removedFromPanelToast'));
      await loadStatus();
    } catch (error) {
      console.error('Failed to delete LLDAP user:', error);
      showToast(error.message || t('roles:failedDeleteUser'));
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await lldapApi.syncRoles();
      showToast(t('roles:syncComplete', { updated: res.updated, created: res.created, skipped: res.skipped }));
      await loadStatus();
    } catch (error) {
      console.error('Failed to sync roles:', error);
      showToast(error.message || t('roles:failedSyncRoles'));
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
              <h3 className="text-lg font-semibold text-white">{t('roles:panelAccessTitle')}</h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                {status?.adminsGroup
                  ? t('roles:panelAccessDesc', { group: t('roles:groupAdmins') })
                  : t('roles:panelAccessDescNoGroup')}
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
              {t('roles:syncRoles')}
            </button>
            <button
              onClick={() => setShowProvision(true)}
              disabled={busy || !status?.reachable}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-xl hover:bg-indigo-500/30 border border-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {t('roles:provisionUser')}
            </button>
          </div>
        </div>

        {status?.reachable && (
          <div className="flex items-center gap-4 mt-4 flex-wrap">
            <span className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> {t('roles:lldapOnline')}
            </span>
            <span className="text-xs text-neutral-500">{t('roles:lldapUserCount', { count: members.length })}</span>
            {status.adminsGroup && (
              <span className="text-xs text-neutral-500">{t('roles:adminsGroupCount', { count: status.adminsGroup.memberCount })}</span>
            )}
          </div>
        )}
      </div>

      <div className="p-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-neutral-500">{t('roles:checkingLldap')}</p>
          </div>
        ) : loadError ? (
          <div className="text-center py-8">
            <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
            <p className="text-sm text-red-400">{loadError}</p>
            <p className="text-xs text-neutral-600 mt-1">{t('roles:lldapErrorDesc')}</p>
            <button
              onClick={loadStatus}
              className="mt-3 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 border border-indigo-500/30 transition-colors"
            >
              {t('roles:retry')}
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
            <p className="text-sm text-neutral-500">{t('roles:noUsersProvisioned')}</p>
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
                  title={user.id === 'admin' || user.groups?.some(g => g.displayName === 'lldap_admin') ? t('roles:protectedAdmin') : t('roles:revokeAccess')}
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
  const { t } = useTranslation();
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
      onToast(t('roles:passwordTooShort'));
      return;
    }
    setSaving(true);
    try {
      const res = await lldapApi.provision({ userId: selectedUser.id, password });
      onToast(t('roles:provisionedUserToast', {
        status: t(res.created ? 'roles:provisionedToast' : 'roles:updatedToast'),
        name: selectedUser.email || selectedUser.id,
        suffix: res.hasPanel ? t('roles:panelAccessSuffix') : '',
      }));
      await onDone();
    } catch (error) {
      console.error('Failed to provision user:', error);
      onToast(error.message || t('roles:failedProvision'));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">{t('roles:provisionTitle')}</h2>
            <p className="text-xs text-neutral-500 mt-1">
              {t('roles:provisionDesc')}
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
              placeholder={t('roles:searchPlatformUsers')}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div className="space-y-1 max-h-52 overflow-y-auto">
            {loading ? (
              <div className="text-center py-6">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : users.length === 0 ? (
              <p className="text-center text-sm text-neutral-500 py-6">{t('roles:noUsers')}</p>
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
                        {t('roles:exists')}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div>
            <label className="block text-xs text-neutral-400 uppercase tracking-wider mb-2">{t('roles:password')}</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={t('roles:passwordMin')}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t border-white/10 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
            {t('roles:cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={!selectedUser || saving}
            className="px-4 py-2 text-sm font-medium bg-indigo-500 text-white rounded-lg hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? (
              <span className="flex items-center gap-2"><span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> {t('roles:saving')}</span>
            ) : t('roles:provision')}
          </button>
        </div>
      </div>
    </div>
  );
};

const RoleList = ({
  filteredRoles, loading, loadError, selectedRoleId, onSelect, searchQuery, setSearchQuery, onRetry,
}) => {
  const { t } = useTranslation();
  return (
  <div className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
    <div className="p-4 border-b border-white/10">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('roles:searchPlaceholder')}
          className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        />
      </div>
    </div>
    <div className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-neutral-500">{t('roles:loadingRoles')}</p>
        </div>
      ) : loadError ? (
        <div className="text-center py-12 px-4">
          <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
          <p className="text-sm text-red-400">{loadError}</p>
          <button
            onClick={onRetry}
            className="mt-4 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
          >
            {t('roles:retry')}
          </button>
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="text-center py-12">
          <Shield className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
          <p className="text-sm text-neutral-500">{t('roles:noRoles')}</p>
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
};

const RoleManagement = () => {
  const { t } = useTranslation();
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
      setLoadError(error.message || t('roles:failedLoadRoles'));
    } finally {
      setLoading(false);
    }
  }, [t]);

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
      showToast(t('roles:roleCreatedToast', { name: created?.name || data.name }));
    } catch (error) {
      console.error('Failed to create role:', error);
      showToast(error.message || t('roles:failedCreateRole'));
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
      showToast(t('roles:roleUpdatedToast', { name: updated?.name || data.name }));
    } catch (error) {
      console.error('Failed to update role:', error);
      showToast(error.message || t('roles:failedUpdateRole'));
    }
    setEditRole(null);
  };

  const handleDeleteRole = async (role) => {
    try {
      await rolesApi.deleteRole(role.id);
      await loadRoles();
      showToast(t('roles:roleDeletedToast', { name: role.name }));
    } catch (error) {
      console.error('Failed to delete role:', error);
      showToast(error.message || t('roles:failedDeleteRole'));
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
      showToast(t('roles:roleDuplicatedToast', { name: created?.name || role.name }));
    } catch (error) {
      console.error('Failed to duplicate role:', error);
      showToast(error.message || t('roles:failedDuplicateRole'));
    }
  };

  const handleAssignMembers = (role) => {
    setAssignTarget(role);
  };

  const handleAssignMember = async (user) => {
    try {
      await rolesApi.assignMember(assignTarget.id, user.id);
      showToast(t('roles:memberAddedToast', { name: user.email, role: assignTarget.name }));
      setAssignTarget(null);
      await loadRoles();
    } catch (error) {
      console.error('Failed to assign member:', error);
      showToast(error.message || t('roles:failedAssignMember'));
      throw error;
    }
  };

  const handleRemoveMember = async (member, role) => {
    try {
      await rolesApi.removeMember(role.id, member.id);
      showToast(t('roles:memberRemovedToast', { name: member.name, role: role.name }));
      await loadRoles();
    } catch (error) {
      console.error('Failed to remove member:', error);
      showToast(error.message || t('roles:failedRemoveMember'));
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
      <EmbeddedHeader />
      <div className="pt-20 pb-8">
        {/* Page Header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 sm:gap-3">
                <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-400" />
                <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">{t('roles:title')}</h1>
              </div>
              <p className="text-neutral-500 text-sm mt-1 hidden sm:block">
                {t('roles:subtitle')}
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setListDrawerOpen(true)}
                className="lg:hidden p-2.5 bg-white/5 border border-white/10 rounded-xl text-neutral-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                aria-label={t('roles:openRolesPanel')}
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                onClick={handleOpenCreate}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-400 transition-colors shadow-lg shadow-indigo-500/20"
              >
                <Plus className="w-4 h-4" />
                {t('roles:createRole')}
              </button>
            </div>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto flex-nowrap sm:flex-wrap pb-1">
            {[
              { label: t('roles:statTotalRoles'), value: roles.length, color: 'text-white' },
              { label: t('roles:statSystemRoles'), value: roles.filter(r => r.isSystem).length, color: 'text-amber-400' },
              { label: t('roles:statCustomRoles'), value: roles.filter(r => !r.isSystem).length, color: 'text-indigo-400' },
              { label: t('roles:statDefaultRole'), value: roles.find(r => r.isDefault)?.name || t('roles:none'), color: 'text-blue-400' },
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
                      placeholder={t('roles:searchPlaceholder')}
                      className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                  </div>
                </div>

                <div className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
                  {loading ? (
                    <div className="text-center py-12">
                      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-sm text-neutral-500">{t('roles:loadingRoles')}</p>
                    </div>
                  ) : loadError ? (
                    <div className="text-center py-12 px-4">
                      <ShieldAlert className="w-10 h-10 text-red-500/60 mx-auto mb-3" />
                      <p className="text-sm text-red-400">{loadError}</p>
                      <button
                        onClick={loadRoles}
                        className="mt-4 px-4 py-2 text-sm bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
                      >
                        {t('roles:retry')}
                      </button>
                    </div>
                  ) : filteredRoles.length === 0 ? (
                    <div className="text-center py-12">
                      <Shield className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                      <p className="text-sm text-neutral-500">{t('roles:noRoles')}</p>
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
                  <h3 className="text-lg font-medium text-neutral-400 mb-2">{t('roles:selectRole')}</h3>
                  <p className="text-sm text-neutral-600">{t('roles:selectRoleDesc')}</p>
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
            <h3 className="text-lg font-medium text-neutral-300 mb-2">{t('roles:selectRole')}</h3>
            <p className="text-sm text-neutral-600 mb-6">{t('roles:selectRoleMobile')}</p>
            <button
              onClick={() => setListDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-400 transition-colors"
            >
              <Menu className="w-4 h-4" />
              {t('roles:openRolesPanel')}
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
                  <span className="text-sm font-semibold text-white">{t('roles:roles')}</span>
                  <button
                    onClick={() => setListDrawerOpen(false)}
                    className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                    aria-label={t('roles:closeRolesPanel')}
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
                    aria-label={t('roles:closeRoleDetail')}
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
