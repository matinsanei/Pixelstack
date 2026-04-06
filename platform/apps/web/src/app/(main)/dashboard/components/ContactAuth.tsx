import React, { useState, useEffect } from "react";
import Button from "@/shared/ui/Button";

import { DashboardData, Profile } from "@/shared/types/index";

interface ContactAuthProps {
  data: DashboardData;
  onUpdate: (update: Partial<Profile>) => Promise<boolean>;
}

const ContactAuth: React.FC<ContactAuthProps> = ({ data, onUpdate }) => {
  const { profile } = data;

  // Initialize local state with safe defaults if profile is not available
  const [email, setEmail] = useState<string>(profile?.email || "");
  const [phone, setPhone] = useState<string>(profile?.phone || "");

  // Synchronize local state when profile changes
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
    // Success or error notifications are handled by onUpdate
  };

  // Guard: profile data must exist
  if (!profile) {
    return (
      <div className="text-red-500">
        Error: Profile information is not available
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Contact Information
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Email
            </label>

            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Button
              size="sm"
              className="mt-2"
              onClick={() => handleEdit("email")}
            >
              Save Email
            </Button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Phone Number
            </label>

            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <Button
              size="sm"
              className="mt-2"
              onClick={() => handleEdit("phone")}
            >
              Save Phone
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Security
        </h3>

        <div className="space-y-3">
          <Button size="sm" variant="secondary" className="w-full md:w-auto">
            Change Password
          </Button>

          <Button size="sm" variant="secondary" className="w-full md:w-auto">
            Enable Two-Factor Authentication
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ContactAuth;