"use client";

import React, { useState } from "react";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import toast from "react-hot-toast";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations, useLocale } from "next-intl";

interface Session {
  id?: string | number;
  lastUsedAt: string | number | Date;
  ipAddress: string;
  userAgent: string;
  isCurrent?: boolean;
}

interface SecurityActivityProps {
  data: {
    sessions: Session[];
  };
}

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || '');

const SecurityActivity: React.FC<SecurityActivityProps> = ({ data }) => {
  const t = useTranslations("dashboard.security");
  const locale = useLocale();
  const dateLocale = locale === 'fa' ? 'fa-IR' : 'en-US';
  const { accessToken } = useAuth();
  const { sessions } = data;
  const [search, setSearch] = useState<string>("");
  const [showDevicesModal, setShowDevicesModal] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  const parseDevice = (ua: string) => {
    if (!ua) return { label: t('desktop'), icon: 'Monitor' as const };
    const low = ua.toLowerCase();
    if (low.includes('mobile') || low.includes('iphone') || low.includes('android')) return { label: t('mobileDevice'), icon: 'Phone' as const };
    return { label: t('desktop'), icon: 'Monitor' as const };
  };

  // dedupe by ip+ua (keep newest) + sort: current first, then newest first
  const dedupedSessions = (() => {
    const map = new Map<string, typeof sessions[number]>();
    for (const s of sessions) {
      const key = `${s.ipAddress}::${s.userAgent}::${s.isCurrent ? 'cur' : ''}`;
      // keep newest per key; always prefer current
      const existing = map.get(key);
      if (!existing) map.set(key, s);
      else {
        const aTime = new Date(s.lastUsedAt).getTime();
        const bTime = new Date(existing.lastUsedAt).getTime();
        if (s.isCurrent && !existing.isCurrent) map.set(key, s);
        else if (aTime > bTime) map.set(key, s);
      }
    }
    // also dedupe by id as fallback
    const byId = new Map<string, typeof sessions[number]>();
    for (const s of Array.from(map.values())) {
      const idKey = String(s.id ?? `${s.ipAddress}-${s.lastUsedAt}`);
      if (!byId.has(idKey)) byId.set(idKey, s);
    }
    return Array.from(byId.values());
  })();

  const sortedSessions = [...dedupedSessions].sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return new Date(b.lastUsedAt).getTime() - new Date(a.lastUsedAt).getTime();
  });

  const filteredActivities = sortedSessions.filter(
    (act) =>
      !search ||
      act?.ipAddress?.includes(search) ||
      act?.userAgent?.toLowerCase().includes(search.toLowerCase())
  );

  const handleRevokeSession = async (sessionId: string | number) => {
    if (sessionId == null) return;
    setRevoking(sessionId.toString());
    try {
      const response = await fetch(`${API_BASE_URL}/api/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to revoke session');
      }

      toast.success(t('revokeSuccess'));
      window.location.reload();
    } catch (error) {
      console.error('Error revoking session:', error);
      toast.error(t('revokeFailed'));
    } finally {
      setRevoking(null);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!window.confirm(t('revokeConfirm'))) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/sessions/revoke-all`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to revoke sessions');
      }

      toast.success(t('revokeAllSuccess'));
      window.location.reload();
    } catch (error) {
      console.error('Error revoking sessions:', error);
      toast.error(t('revokeAllFailed'));
    }
  };

  return (
    <>
      {/* Main Security Section — enterprise, responsive */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 mb-6 transition-colors duration-300">
        <div className="mb-5">
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">{t('title')}</h3>
            <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">{t('subtitle')}</p>
        </div>

        <div className="relative mb-5">
          <Icon name="Search" className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500 pointer-events-none" />
          <input
            type="text"
            placeholder={t("searchByIp")}
            className="w-full ps-10 pe-4 py-3 bg-gray-50 dark:bg-[#24242c] border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-zinc-500 outline-none text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Desktop table — hidden on mobile */}
        <div className="hidden md:block overflow-hidden rounded-xl border border-gray-200 dark:border-white/10">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-white/[0.04]">
                <th className="px-4 py-3 text-start font-semibold text-gray-600 dark:text-zinc-300 whitespace-nowrap">{t('date')} / {t('time')}</th>
                <th className="px-4 py-3 text-start font-semibold text-gray-600 dark:text-zinc-300">{t('ip')}</th>
                <th className="px-4 py-3 text-start font-semibold text-gray-600 dark:text-zinc-300">{t('device')}</th>
                <th className="px-4 py-3 text-end font-semibold text-gray-600 dark:text-zinc-300">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {filteredActivities.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-gray-500 dark:text-zinc-400">
                    <Icon name="Search" className="w-8 h-8 mx-auto text-gray-300 dark:text-zinc-600 mb-2" />
                    <p className="text-sm">{t('noSessions')}</p>
                  </td>
                </tr>
              ) : (
                filteredActivities.map((act, idx) => {
                  const dev = parseDevice(act.userAgent);
                  const isCurrent = !!act.isCurrent;
                  return (
                  <tr 
                    key={act.id ?? `${act.ipAddress}-${idx}`}
                    className={`hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors ${isCurrent ? 'bg-purple-50/50 dark:bg-purple-500/5' : ''}`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-gray-900 dark:text-white text-sm">{new Date(act.lastUsedAt).toLocaleDateString(dateLocale)}</div>
                      <div className="text-xs text-gray-500 dark:text-zinc-400 font-mono">{new Date(act.lastUsedAt).toLocaleTimeString(dateLocale, { hour:'2-digit', minute:'2-digit'})}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-gray-700 dark:text-zinc-300">{act.ipAddress}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-zinc-400">
                        <Icon name={dev.icon} className="w-3.5 h-3.5 text-gray-400 dark:text-zinc-500" />
                        {dev.label}
                        {isCurrent && (
                          <span className="ms-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20 rounded-full text-[11px] font-medium">
                            {t('current')}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end">
                      {!isCurrent && act.id != null ? (
                        <button
                          onClick={() => handleRevokeSession(act.id!)}
                          disabled={revoking === act.id!.toString()}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800/50 bg-white dark:bg-transparent text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 text-xs font-medium disabled:opacity-50 transition-colors"
                        >
                          {revoking === act.id!.toString() ? '...' : t('revokeSession')}
                        </button>
                      ) : isCurrent ? (
                        <span className="text-xs text-gray-400 dark:text-zinc-500">—</span>
                      ) : null}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards — visible only on mobile */}
        <div className="md:hidden space-y-3">
          {filteredActivities.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-zinc-400 border border-dashed border-gray-200 dark:border-white/10 rounded-xl">
              <Icon name="Search" className="w-8 h-8 mx-auto text-gray-300 dark:text-zinc-600 mb-2" />
              <p className="text-sm">{t('noSessions')}</p>
            </div>
          ) : (
            filteredActivities.map((act, idx) => {
              const dev = parseDevice(act.userAgent);
              const isCurrent = !!act.isCurrent;
              return (
              <div key={act.id ?? `${act.ipAddress}-${idx}`} className={`rounded-xl border p-4 ${isCurrent ? 'bg-purple-50/60 dark:bg-purple-500/5 border-purple-200 dark:border-purple-500/20' : 'bg-gray-50 dark:bg-[#24242c] border-gray-200 dark:border-white/10'}`}>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-white">
                    <Icon name={dev.icon} className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    {dev.label}
                    {isCurrent && <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20 rounded-full text-[11px]">{t('current')}</span>}
                  </span>
                  {!isCurrent && act.id != null && (
                    <button
                      onClick={() => handleRevokeSession(act.id!)}
                      disabled={revoking === act.id!.toString()}
                      className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                    >
                      {t('revokeSession')}
                    </button>
                  )}
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-gray-500 dark:text-zinc-400">{t('ip')}</span><span className="font-mono text-gray-900 dark:text-white">{act.ipAddress}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500 dark:text-zinc-400">{t('date')}</span><span className="text-gray-700 dark:text-zinc-300">{new Date(act.lastUsedAt).toLocaleDateString(dateLocale)} <span className="font-mono text-gray-500 dark:text-zinc-400">{new Date(act.lastUsedAt).toLocaleTimeString(dateLocale, {hour:'2-digit', minute:'2-digit'})}</span></span></div>
                </div>
              </div>
            );
            })
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button 
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#24242c] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-zinc-300 border border-gray-200 dark:border-white/10 rounded-xl text-sm font-medium transition-colors"
            onClick={() => setShowDevicesModal(!showDevicesModal)}
          >
            <Icon name="Monitor" className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            {showDevicesModal ? t('hideDevices') : t('manageDevices')}
          </button>
          <button 
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#24242c] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-zinc-300 border border-gray-200 dark:border-white/10 rounded-xl text-sm font-medium transition-colors"
            onClick={() => setShowPermissionsModal(!showPermissionsModal)}
          >
            <Icon name="Shield" className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            {showPermissionsModal ? t('hidePermissions') : t('viewPermissions')}
          </button>
          {sortedSessions.length > 1 && (
            <button
              onClick={handleRevokeAllSessions}
              className="ms-auto flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <Icon name="LogOut" className="w-4 h-4" />
              {t('revokeAll')}
            </button>
          )}
        </div>
      </div>

      {/* Manage Devices Section - Inline */}
      {showDevicesModal && (
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 mb-6 transition-colors duration-300">
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-2">{t('activeDevices')}</h3>
           
          <p className="text-sm text-gray-500 dark:text-zinc-400 mb-4">
            {t('activeSessions', { count: sortedSessions.length })}
          </p>

          <div className="space-y-3">
            {sortedSessions.map((session) => (
              <div
                key={session.id ?? session.ipAddress}
                className="p-4 bg-gray-50 dark:bg-[#2a2a30] rounded-xl border border-gray-200 dark:border-white/5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-medium text-gray-900 dark:text-white text-sm">
                        {session.userAgent?.includes('Mobile') ? t('mobileDevice') : t('desktop')}
                      </span>
                      {session.isCurrent && (
                        <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-xs font-medium border border-purple-200 dark:border-purple-900/30">
                          {t('current')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                      {t('ipLabel')} {session.ipAddress}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-zinc-500">
                      {t('lastActive')} {new Date(session.lastUsedAt).toLocaleString(dateLocale)}
                    </p>
                  </div>
                  {!session.isCurrent && session.id != null && (
                    <button
                      onClick={() => handleRevokeSession(session.id!)}
                      disabled={revoking === session.id!.toString()}
                      className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg font-medium transition-colors disabled:opacity-50"
                    >
                      {revoking === session.id!.toString() ? t('revokeSession') : t('revokeSession')}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {sortedSessions.length > 1 && (
              <button
                onClick={handleRevokeAllSessions}
                className="w-full mt-4 px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-red-500/30 hover:shadow-red-500/40"
              >
                {t('revokeAll')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Permissions Section - Inline */}
      {showPermissionsModal && (
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('accountPermissions')}</h3>

          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-900/30">
              <Icon name="CheckCircle" className="w-5 h-5 text-purple-600 dark:text-purple-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-purple-900 dark:text-purple-100 text-sm">{t('fullAccess')}</p>
                <p className="text-xs text-purple-700 dark:text-purple-300 mt-1">
                  {t('fullAccessDesc')}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium text-gray-900 dark:text-white text-sm">{t('grantedPermissions')}</h4>
              <div className="space-y-2">
                {[t('permissionViewOrders'), t('permissionManageAddresses'), t('permissionCreateTickets'), t('permissionManageWallet'), t('permissionUpdateProfile')].map((perm) => (
                  <div 
                    key={perm} 
                    className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-[#2a2a30] rounded-lg"
                  >
                    <Icon name="Check" className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span className="text-sm text-gray-700 dark:text-gray-300">{perm}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SecurityActivity;