"use client";

import React, { useState } from "react";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import toast from "react-hot-toast";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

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
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const SecurityActivity: React.FC<SecurityActivityProps> = ({ data }) => {
  const t = useTranslations("dashboard.security");
  const { accessToken } = useAuth();
  const { sessions } = data;
  const [search, setSearch] = useState<string>("");
  const [showDevicesModal, setShowDevicesModal] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  const filteredActivities = sessions.filter(
    (act) =>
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
      {/* Main Security Section */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('title')}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('subtitle')}</p>
          </div>
        </div>

        <input
          type="text"
          placeholder={t("searchByIp")}
          className="w-full mb-6 px-4 py-3 bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-white/5">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20">
                <th className="p-4 text-left font-semibold text-purple-700 dark:text-purple-300">{t('date')}</th>
                <th className="p-4 text-left font-semibold text-purple-700 dark:text-purple-300 whitespace-nowrap">{t('time')}</th>
                <th className="p-4 text-left font-semibold text-purple-700 dark:text-purple-300">{t('ip')}</th>
                <th className="p-4 text-left font-semibold text-purple-700 dark:text-purple-300">{t('device')}</th>
                <th className="p-4 text-left font-semibold text-purple-700 dark:text-purple-300">{t('action')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">
                    <Icon name="Search" className="w-8 h-8 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
                    <p>{t('noSessions')}</p>
                  </td>
                </tr>
              ) : (
                filteredActivities.map((act, idx) => (
                  <tr 
                    key={act.id ?? `${act.ipAddress}-${idx}`}
                    className={`border-b border-gray-100 dark:border-white/5 hover:bg-purple-50/50 dark:hover:bg-purple-900/10 transition-colors ${act.isCurrent ? 'bg-purple-50/30 dark:bg-purple-900/10' : ''}`}
                  >
                    <td className="p-4 text-gray-700 dark:text-gray-300">
                      {new Date(act.lastUsedAt).toLocaleDateString('en-US')}
                    </td>
                    <td className="p-4 text-gray-700 dark:text-gray-300 whitespace-nowrap font-mono text-xs">
                      {new Date(act.lastUsedAt).toLocaleTimeString('en-US')}
                    </td>
                    <td className="p-4 font-mono text-sm text-gray-600 dark:text-gray-400">{act.ipAddress}</td>
                    <td className="p-4 text-gray-600 dark:text-gray-400 text-xs truncate max-w-xs">
                      {act.userAgent}
                      {act.isCurrent && (
                        <span className="ml-2 px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-xs border border-purple-200 dark:border-purple-900/30">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      {!act.isCurrent && act.id != null && (
                        <button
                          onClick={() => handleRevokeSession(act.id!)}
                          disabled={revoking === act.id!.toString()}
                          className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 text-xs font-medium disabled:opacity-50 hover:underline transition-all"
                        >
                          {revoking === act.id!.toString() ? t('revokeSession') : t('revokeSession')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button 
            className="flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/20 hover:bg-purple-200 dark:hover:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-xl text-sm font-medium transition-colors border border-purple-200 dark:border-purple-900/30"
            onClick={() => setShowDevicesModal(!showDevicesModal)}
          >
            <Icon name="Monitor" className="w-4 h-4" />
            {showDevicesModal ? t('hideDevices') : t('manageDevices')}
          </button>
          <button 
            className="flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/20 hover:bg-purple-200 dark:hover:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-xl text-sm font-medium transition-colors border border-purple-200 dark:border-purple-900/30"
            onClick={() => setShowPermissionsModal(!showPermissionsModal)}
          >
            <Icon name="Shield" className="w-4 h-4" />
            {showPermissionsModal ? t('hidePermissions') : t('viewPermissions')}
          </button>
        </div>
      </div>

      {/* Manage Devices Section - Inline */}
      {showDevicesModal && (
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('activeDevices')}</h3>
          
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            {t('activeSessions', { count: sessions.length })}
          </p>

          <div className="space-y-3">
            {sessions.map((session) => (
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
                    <p className="text-xs text-gray-500 dark:text-gray-500">
                      {t('lastActive')} {new Date(session.lastUsedAt).toLocaleString('en-US')}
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

            {sessions.length > 1 && (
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