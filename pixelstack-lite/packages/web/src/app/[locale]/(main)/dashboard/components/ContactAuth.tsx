import React, { useState, useEffect } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations } from "next-intl";

import { DashboardData, Profile } from "@/shared/types/index";

interface ContactAuthProps {
  data: DashboardData;
  onUpdate: (update: Partial<Profile>) => Promise<boolean>;
}

const ContactAuth: React.FC<ContactAuthProps> = ({ data, onUpdate }) => {
  const t = useTranslations("dashboard.contact");
  const { profile } = data;

  const [email, setEmail] = useState<string>(profile?.email || "");
  const [phone, setPhone] = useState<string>(profile?.phone || "");

  useEffect(() => {
    setEmail(profile?.email || "");
    setPhone(profile?.phone || "");
  }, [profile]);

  const handleEdit = async (type: "email" | "phone") => {
    if (type === "email") {
      await onUpdate({ email });
    } else if (type === "phone") {
      await onUpdate({ phone });
    }
  };

  if (!profile) {
    return (
      <div className="text-red-500">
        {t('errorProfile')}
      </div>
    );
  }

  return (
    <div className="space-y-6 opacity-0 animate-fade-in">
      {/* Contact Information */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 transition-colors duration-300">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
          {t('title')}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              {t('email')}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                className="flex-1 min-w-0 px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
              />
              <button
                onClick={() => handleEdit("email")}
                className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 whitespace-nowrap"
              >
                {t('saveEmail')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              {t('phone')}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                className="flex-1 min-w-0 px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 890"
              />
              <button
                onClick={() => handleEdit("phone")}
                className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 whitespace-nowrap"
              >
                {t('savePhone')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Security */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 transition-colors duration-300">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
          Security
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-purple-100 dark:bg-purple-900/20 hover:bg-purple-200 dark:hover:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-xl text-sm font-medium transition-colors border border-purple-200 dark:border-purple-900/30"
          >
            <Icon name="Lock" className="w-4 h-4" />
            Change Password
          </button>

          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-purple-100 dark:bg-purple-900/20 hover:bg-purple-200 dark:hover:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-xl text-sm font-medium transition-colors border border-purple-200 dark:border-purple-900/30"
          >
            <Icon name="Shield" className="w-4 h-4" />
            Enable Two-Factor Authentication
          </button>
        </div>
      </div>
    </div>
  );
};

export default ContactAuth;