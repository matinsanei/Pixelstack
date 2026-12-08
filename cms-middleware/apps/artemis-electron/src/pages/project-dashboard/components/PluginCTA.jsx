import { motion } from 'framer-motion';
import { Package, ArrowUpRight } from 'lucide-react';

export default function PluginCTA({ navigate }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 rounded-2xl p-4 sm:p-6 text-white shadow-xl overflow-hidden relative"
    >
      <div className="relative z-10">
        <Package className="w-8 h-8 sm:w-10 sm:h-10 mb-3 sm:mb-4" />
        <h3 className="text-lg sm:text-xl font-bold mb-2">Unlock More Power</h3>
        <p className="text-xs sm:text-sm opacity-90 mb-3 sm:mb-4">Browse 100+ plugins to extend your development environment</p>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('/plugins')}
          className="w-full px-4 py-3 bg-white text-blue-600 rounded-xl font-bold hover:bg-blue-50 transition-all flex items-center justify-center gap-2"
        >
          Browse Marketplace
          <ArrowUpRight className="w-4 h-4" />
        </motion.button>
      </div>
      <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full -ml-16 -mb-16" />
    </motion.div>
  );
}