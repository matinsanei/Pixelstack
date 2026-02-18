import React from "react";
import { motion } from "framer-motion";
import Icon from "@/components/AppIcon";

interface Address {
  id: string;
  title: string;
  fullAddress: string;
  postalCode: string;
  isDefault: boolean;
}

// Mock data
const mockAddresses: Address[] = [
  {
    id: "1",
    title: "منزل",
    fullAddress: "تهران، خیابان ولیعصر، خیابان فرشته",
    postalCode: "1234567890",
    isDefault: true,
  },
  {
    id: "2",
    title: "محل کار",
    fullAddress: "تهران، شهرک غرب، خیابان ایران‌زمین",
    postalCode: "9876543210",
    isDefault: false,
  },
];

const UserAddresses: React.FC = () => {
  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6"
      whileHover={{ scale: 1.005, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">آدرس‌های من</h3>
        <motion.button
          whileHover={{ scale: 1.05, y: -1 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 17 }}
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary-600 via-primary-500 to-blue-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-primary-500/30 hover:shadow-xl hover:shadow-primary-500/40"
        >
          <Icon name="Plus" className="w-4 h-4" />
          افزودن آدرس جدید
        </motion.button>
      </div>

      <div className="grid gap-4">
        {mockAddresses.map((address) => (
          <motion.div
            key={address.id}
            className="relative bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-5 border border-gray-200/60 dark:border-gray-600/60 shadow-md hover:shadow-xl transition-all duration-300"
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-lg">
                  <Icon name={address.title === "منزل" ? "Home" : "Briefcase"} 
                        className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    {address.title}
                    {address.isDefault && (
                      <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded-full">
                        پیش‌فرض
                      </span>
                    )}
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{address.fullAddress}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">کد پستی: {address.postalCode}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-2 text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400"
                >
                  <Icon name="Edit" className="w-5 h-5" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                >
                  <Icon name="Trash" className="w-5 h-5" />
                </motion.button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
};

export default UserAddresses;
