"use client";

import React, { memo } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Logo: React.FC = () => {
  const router = useRouter();

  return (
    <motion.button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none"
      aria-label="صفحه اصلی IgniteStack"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={prefersReducedMotion ? { duration: 0.05 } : { duration: 0.1, ease: "easeOut" }}
      style={{ willChange: "opacity, transform" }}
    >
      <div className="rounded-lg bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center shadow-lg w-10 h-10">
        <Icon name="Package" size={24} color="white" />
      </div>
      <span className="font-extrabold text-xl text-blue-900 dark:text-blue-200 tracking-tight">
        IgniteStack
      </span>
    </motion.button>
  );
};

export default memo(Logo);