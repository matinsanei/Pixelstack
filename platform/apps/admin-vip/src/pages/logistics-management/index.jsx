import React, { useState, useEffect } from "react";
import {
    PackageSearch, Settings, Save, AlertCircle, Truck, Info, Link as LinkIcon
} from "lucide-react";
import AdminApi from "services/adminApi";
import { toast } from "react-hot-toast";

const LogisticsManagement = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState({
        freeShippingThreshold: 0,
        tipaxEnabled: true,
        postMaxWeight: 30000,
        postBasePrice: 500000,
        peykPrice: 800000,
    });

    const fetchSettings = async () => {
        try {
            setLoading(true);
            const res = await AdminApi.get("/logistics/settings");
            if (res.data?.success && res.data?.data) {
                setSettings(res.data.data);
            }
        } catch (err) {
            toast.error("Failed to load logistics settings.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setSettings(prev => ({
            ...prev,
            [name]: type === "checkbox" ? checked : Number(value)
        }));
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            const res = await AdminApi.post("/logistics/settings", settings);
            if (res.data?.success) {
                toast.success("Logistics rules updated successfully!");
            } else {
                toast.error("Failed to save rules.");
            }
        } catch (err) {
            toast.error("Failed to save rules.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#0a0a0a]">
                <div className="animate-spin text-white">Loading...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0a0a0a] text-neutral-100 p-8 font-sans">
            <div className="max-w-4xl mx-auto space-y-6">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                            <Truck size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Enterprise Logistics</h1>
                            <p className="text-neutral-500 text-sm mt-1">Manage dynamic shipping rules, pricing, and gateway limits.</p>
                        </div>
                    </div>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                    >
                        <Save size={16} />
                        {saving ? "Saving..." : "Save Changes"}
                    </button>
                </div>

                {/* Global Settings */}
                <div className="bg-[#111] border border-white/5 rounded-xl p-6">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-4">
                        <Settings size={18} className="text-neutral-400" /> Global Rules
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Free Shipping Threshold (Tomans)</label>
                            <div className="relative">
                                <input
                                    type="number"
                                    name="freeShippingThreshold"
                                    value={settings.freeShippingThreshold}
                                    onChange={handleChange}
                                    className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>
                            <p className="text-xs text-neutral-600">Set 0 to disable free shipping threshold.</p>
                        </div>
                    </div>
                </div>

                {/* Providers */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                    {/* Tipax */}
                    <div className="bg-[#111] border border-white/5 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-medium text-lg text-white">تیپاکس (Tipax)</h3>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" name="tipaxEnabled" checked={settings.tipaxEnabled} onChange={handleChange} className="sr-only peer" />
                                <div className="w-11 h-6 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
                            </label>
                        </div>
                        <p className="text-sm text-neutral-500 mb-4">
                            Tipax is operated as postpaid (پس‌کرایه). Price is always 0 on checkout. Validated for most cities except specific unserviceable rural areas.
                        </p>
                        <div className="flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/10 p-2 rounded-md">
                            <Info size={14} /> Dynamic API Tracking via Webhooks (Phase 3)
                        </div>
                    </div>

                    {/* Post */}
                    <div className="bg-[#111] border border-white/5 rounded-xl p-6 space-y-4">
                        <h3 className="font-medium text-lg text-white mb-2">پست پیشتاز (National Post)</h3>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Base Price (Tomans)</label>
                            <input
                                type="number"
                                name="postBasePrice"
                                value={settings.postBasePrice}
                                onChange={handleChange}
                                className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Max Weight Limit (Grams)</label>
                            <input
                                type="number"
                                name="postMaxWeight"
                                value={settings.postMaxWeight}
                                onChange={handleChange}
                                className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                            />
                            <p className="text-xs text-neutral-500">Cart weights exceeding this limit will automatically disable this option at checkout.</p>
                        </div>
                    </div>

                    {/* Peyk */}
                    <div className="bg-[#111] border border-white/5 rounded-xl p-6 space-y-4">
                        <h3 className="font-medium text-lg text-white mb-2">پیک موتوری (Local Courier)</h3>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Fixed Flat Rate (Tomans)</label>
                            <input
                                type="number"
                                name="peykPrice"
                                value={settings.peykPrice}
                                onChange={handleChange}
                                className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div className="mt-4 flex gap-2 items-start text-sm text-neutral-500 bg-white/5 p-3 rounded-lg">
                            <AlertCircle size={16} className="text-orange-400 flex-shrink-0 mt-0.5" />
                            <p>This method is automatically fenced to "Tehran" / "تهران" via the Gateway Validator Engine. Users outside this region won't see it.</p>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default LogisticsManagement;
