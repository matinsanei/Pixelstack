"use client";

import React, { useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import toast from "react-hot-toast";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const DataManagement: React.FC = () => {
  const t = useTranslations("dashboard.dataManagement");
  const { accessToken } = useAuth();
  const [requesting, setRequesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const handleRequestData = async () => {
    setRequesting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/me/data-export`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to request data export');
      }

      toast.success(t('exportSuccess'));
    } catch (error) {
      console.error('Error requesting data:', error);
      toast.error(t('exportFailed'));
    } finally {
      setRequesting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmText !== 'DELETE') {
      toast.error(t('deleteConfirm'));
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/me/delete-account`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete account');
      }

      toast.success(t('deleteSuccess'));
      window.location.href = '/';
    } catch (error) {
      console.error('Error deleting account:', error);
      toast.error(t('deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {/* Main Data Management Section */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
        <div className="flex flex-col gap-6">
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
              {t('title')}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('subtitle')}
            </p>
          </div>

          {/* Export Data */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-gray-50 dark:bg-[#2a2a30] rounded-xl border border-gray-200 dark:border-white/5">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                <Icon name="Database" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">{t('exportTitle')}</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('exportDesc')}
                </p>
              </div>
            </div>
            <button
              onClick={handleRequestData}
              disabled={requesting}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 whitespace-nowrap"
            >
              {requesting ? t('requesting') : t('requestExport')}
            </button>
          </div>

          {/* Delete Account */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-900/30">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <Icon name="AlertTriangle" className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">{t('deleteTitle')}</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('deleteDesc')}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-red-500/30 hover:shadow-red-500/40 whitespace-nowrap"
            >
              {t('deleteButton')}
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-2xl rounded-2xl max-w-md w-full">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/5">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t('deleteTitle')}</h3>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl p-4">
                <p className="text-sm text-red-800 dark:text-red-200 font-medium mb-1">
                  {t('cannotUndo')}
                </p>
                <p className="text-sm text-red-700 dark:text-red-300">
                  {t('deleteWarning')}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('typeDelete')}
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={t("deletePlaceholder")}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-shadow"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/5 flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setConfirmText('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || confirmText !== 'DELETE'}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/30"
              >
                {deleting ? t('deleting') : t('deleteButton')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DataManagement;