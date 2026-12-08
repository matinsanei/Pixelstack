import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Trash2, Loader2 } from 'lucide-react';

export default function CreateExperimentModal({ onClose, onCreate, creating }) {
  const [form, setForm] = useState({
    name: '', description: '', trafficAllocation: 100, status: 'draft',
    variants: [{ id: 'A', name: 'Variant A', percentage: 50 }, { id: 'B', name: 'Variant B', percentage: 50 }]
  });

  const updateVariant = (idx, field, value) => {
    const v = [...form.variants]; v[idx][field] = value; setForm({ ...form, variants: v });
  };
  const addVariant = () => setForm({ ...form, variants: [...form.variants, { id: String.fromCharCode(65 + form.variants.length), name: '', percentage: 0 }] });
  const removeVariant = (idx) => {
    if (form.variants.length <= 2) return;
    setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) });
  };

  const handleSubmit = () => {
    if (!form.name || form.variants.some(v => !v.id || !v.percentage)) return;
    onCreate(form);
  };

  const inputClass = "w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-white/20 transition-all";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        transition={{ type: 'spring', damping: 20, stiffness: 200 }}
        className="artemis-modal w-full max-w-2xl bg-[#101012] border border-white/10 rounded-xl shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-[#101012] border-b border-white/[0.08] px-6 py-4 flex justify-between items-center">
          <h2 className="text-xl font-bold tracking-tight text-white">New Experiment</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06]"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div><label className="block text-sm font-medium mb-1 text-white/80">Name *</label><input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="e.g., Homepage Hero Test" /></div>
          <div><label className="block text-sm font-medium mb-1 text-white/80">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className={inputClass} placeholder="What are you testing?" /></div>
          <div><label className="block text-sm font-medium mb-1 text-white/80">Traffic Allocation (%)</label><input type="number" min="0" max="100" value={form.trafficAllocation} onChange={(e) => setForm({ ...form, trafficAllocation: parseInt(e.target.value) || 0 })} className={inputClass} /></div>
          <div>
            <label className="block text-sm font-medium mb-2 text-white/80">Variants</label>
            {form.variants.map((v, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <input type="text" placeholder="ID" value={v.id} onChange={(e) => updateVariant(idx, 'id', e.target.value.toUpperCase())} className="w-20 px-2 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-white text-sm" />
                <input type="text" placeholder="Name" value={v.name} onChange={(e) => updateVariant(idx, 'name', e.target.value)} className="flex-1 px-2 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-white text-sm" />
                <input type="number" placeholder="%" value={v.percentage} onChange={(e) => updateVariant(idx, 'percentage', parseInt(e.target.value) || 0)} className="w-20 px-2 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-white text-sm" />
                {form.variants.length > 2 && <button onClick={() => removeVariant(idx)} className="text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>}
              </div>
            ))}
            <button onClick={addVariant} className="text-sm text-white/70 hover:text-white hover:underline flex items-center gap-1 mt-1"><Plus className="w-4 h-4" /> Add Variant</button>
          </div>
          <div><label className="block text-sm font-medium mb-1 text-white/80">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}><option value="draft">Draft</option><option value="running">Running</option><option value="paused">Paused</option></select></div>
        </div>
        <div className="sticky bottom-0 bg-[#101012] border-t border-white/[0.08] px-6 py-4 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 border border-white/10 rounded-lg text-white/70 hover:text-white hover:bg-white/[0.06]">Cancel</button>
          <motion.button whileTap={{ scale: 0.96 }} onClick={handleSubmit} disabled={creating || !form.name} className="px-4 py-2 bg-white text-black font-semibold rounded-lg hover:bg-white/90 disabled:opacity-50 flex items-center gap-2">{creating && <Loader2 className="w-4 h-4 animate-spin" />} Create</motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}