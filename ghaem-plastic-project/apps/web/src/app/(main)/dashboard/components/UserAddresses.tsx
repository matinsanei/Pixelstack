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
      className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-6 mb-6"
      whileHover={{ scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">آدرس‌های من</h3>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-lg text-sm font-medium"
        >
          <Icon name="Plus" className="w-4 h-4" />
          افزودن آدرس جدید
        </motion.button>
      </div>

      <div className="grid gap-4">
        {mockAddresses.map((address) => (
          <motion.div
            key={address.id}
            className="relative bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 border border-gray-100 dark:border-gray-600"
            whileHover={{ y: -2 }}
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
