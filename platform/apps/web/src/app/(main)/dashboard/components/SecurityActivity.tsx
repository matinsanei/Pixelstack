"use client";

import React, { useState } from "react";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import toast from "react-hot-toast";
import { useAuth } from "@/core/providers/AuthContext";

interface Session {
  id?: string | number;        // ✅ id might be missing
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
    if (sessionId == null) return;   // ✅ guard against missing id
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

      toast.success('Session revoked successfully');
      window.location.reload();
    } catch (error) {
      console.error('Error revoking session:', error);
      toast.error('Failed to revoke session');
    } finally {
      setRevoking(null);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!window.confirm('Are you sure you want to revoke all other sessions? You will remain logged in on this device.')) {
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

      toast.success('All other sessions revoked successfully');
      window.location.reload();
    } catch (error) {
      console.error('Error revoking sessions:', error);
      toast.error('Failed to revoke sessions');
    }
  };

  return (
    <>
      <section
        className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6 opacity-0 animate-fade-in-up hover:shadow-2xl transition-shadow duration-300"
      >
        <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
          Security & Recent Activity
        </h3>
        <input
          type="text"
          placeholder="Search by IP or device"
          className="w-full mb-6 px-4 py-3 bg-gray-50/50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="overflow-x-auto rounded-2xl border border-gray-200/50 dark:border-gray-700/50">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-primary-50 to-blue-50 dark:from-primary-950/50 dark:to-blue-950/50">
                <th className="p-4 text-left font-semibold text-gray-700 dark:text-gray-300">Date</th>
                <th className="p-4 text-left font-semibold text-gray-700 dark:text-gray-300">Time</th>
                <th className="p-4 text-left font-semibold text-gray-700 dark:text-gray-300">IP</th>
                <th className="p-4 text-left font-semibold text-gray-700 dark:text-gray-300">Device</th>
                <th className="p-4 text-left font-semibold text-gray-700 dark:text-gray-300">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.map((act, idx) => (
                <tr 
                  key={act.id ?? `${act.ipAddress}-${idx}`}
                  className="border-b border-gray-100 dark:border-gray-700/50 hover:bg-primary-50/30 dark:hover:bg-primary-950/20 transition-colors opacity-0 animate-fade-in"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <td className="p-4 text-gray-700 dark:text-gray-300">
                    {new Date(act.lastUsedAt).toLocaleDateString('en-US')}
                  </td>
                  <td className="p-4 text-gray-700 dark:text-gray-300">
                    {new Date(act.lastUsedAt).toLocaleTimeString('en-US')}
                  </td>
                  <td className="p-4 font-mono text-sm text-gray-600 dark:text-gray-400">{act.ipAddress}</td>
                  <td className="p-4 text-gray-600 dark:text-gray-400 text-xs truncate max-w-xs">
                    {act.userAgent}
                    {act.isCurrent && (
                      <span className="ml-2 px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded text-xs">
                        Current
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    {!act.isCurrent && act.id != null && (   //  only if id exists
                      <button
                        onClick={() => handleRevokeSession(act.id!)}
                        disabled={revoking === act.id!.toString()}
                        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 text-xs font-medium disabled:opacity-50"
                      >
                        {revoking === act.id!.toString() ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button 
            size="sm" 
            variant="secondary"
            onClick={() => setShowDevicesModal(!showDevicesModal)}
          >
            <Icon name="Monitor" className="w-4 h-4 mr-2" />
            {showDevicesModal ? "Hide Devices" : "Manage Active Devices"}
          </Button>
          <Button 
            size="sm" 
            variant="secondary"
            onClick={() => setShowPermissionsModal(!showPermissionsModal)}
          >
            <Icon name="Shield" className="w-4 h-4 mr-2" />
            {showPermissionsModal ? "Hide Permissions" : "View Permissions"}
          </Button>
        </div>
      </section>

      {/* Manage Devices Section - Inline */}
      {showDevicesModal && (
        <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6">
          <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            Active Devices
          </h3>
          
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            You have {sessions.length} active session(s). You can revoke access from any device.
          </p>

          <div className="space-y-3">
            {sessions.map((session) => (
              <div
                key={session.id ?? session.ipAddress}   // ✅ fallback key
                className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-medium text-gray-900 dark:text-white text-sm">
                        {session.userAgent?.includes('Mobile') ? 'Mobile Device' : 'Desktop'}
                      </span>
                      {session.isCurrent && (
                        <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded text-xs font-medium">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                      IP: {session.ipAddress}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-500">
                      Last active: {new Date(session.lastUsedAt).toLocaleString('en-US')}
                    </p>
                  </div>
                  {!session.isCurrent && session.id != null && (   //  guard
                    <button
                      onClick={() => handleRevokeSession(session.id!)}
                      disabled={revoking === session.id!.toString()}
                      className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg font-medium transition-colors disabled:opacity-50"
                    >
                      {revoking === session.id!.toString() ? 'Revoking...' : 'Revoke'}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {sessions.length > 1 && (
              <button
                onClick={handleRevokeAllSessions}
                className="w-full mt-4 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Revoke All Other Sessions
              </button>
            )}
          </div>
        </section>
      )}

      {/* Permissions Section - Inline */}
      {showPermissionsModal && (
        <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6">
          <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            Account Permissions
          </h3>

          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <Icon name="CheckCircle" className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-green-900 dark:text-green-100 text-sm">Full Account Access</p>
                <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                  You have full access to all account features
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium text-gray-900 dark:text-white text-sm">Granted Permissions:</h4>
              <div className="space-y-2">
                {['View Orders', 'Manage Addresses', 'Create Tickets', 'Manage Wallet', 'Update Profile'].map((perm) => (
                  <div 
                    key={perm} 
                    className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                  >
                    <Icon name="Check" className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm text-gray-700 dark:text-gray-300">{perm}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
};

export default SecurityActivity;