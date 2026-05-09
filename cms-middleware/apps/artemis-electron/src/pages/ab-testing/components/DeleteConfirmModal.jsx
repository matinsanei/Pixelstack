import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Trash2 } from 'lucide-react';

export default function DeleteConfirmModal({ onCancel, onConfirm }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.9 }}
        className="w-full max-w-md bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-6 shadow-2xl"
      >
        <div className="flex items-center gap-3 text-red-500 mb-4">
          <AlertCircle className="w-6 h-6" />
          <h3 className="text-lg font-semibold text-[var(--color-foreground)]">Delete Experiment</h3>
        </div>
        <p className="text-[var(--color-muted-foreground)] mb-6">All collected data will be permanently lost.</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-foreground)] hover:bg-[var(--color-muted)]">Cancel</button>
          <motion.button whileTap={{ scale: 0.96 }} onClick={onConfirm} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg flex items-center gap-2"><Trash2 className="w-4 h-4" /> Delete Forever</motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}