import React from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import Swal from "sweetalert2";
import toast from "react-hot-toast";

const DataManagement: React.FC = () => {
  const handleDeleteAccount = () => {
    Swal.fire({
      title: "مطمئن هستید؟",
      text: "این عملیات قابل بازگشت نیست!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله، حذف کن",
      cancelButtonText: "خیر",
    }).then((result) => {
      if (result.isConfirmed) {
        toast.success("اکانت با موفقیت حذف شد!");
      }
    });
  };

  return (
    <motion.section
      className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-6 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between"
      whileHover={{ scale: 1.02 }}
    >
      <Button
        size="sm"
        variant="secondary"
        onClick={() => toast.success("گزارش داده‌ها درخواست شد!")}
      >
        درخواست گزارش داده‌ها
      </Button>
      <Button size="sm" variant="danger" onClick={handleDeleteAccount}>
        حذف اکانت
      </Button>
    </motion.section>
  );
};

export default DataManagement;