import React, { useState, useEffect } from "react";
import {
    PackageSearch, Settings, Save, AlertCircle, Truck, Info, MapPin, Clock, ShieldCheck, Search, Zap
} from "lucide-react";
import AdminApi from "services/adminApi";
import { toast } from "react-hot-toast";

const COURIER_OPTIONS = [
    { id: 13, name: "پست پیشتاز" },
    { id: 4, name: "تیپاکس" },
    { id: 18, name: "چاپار" },
    { id: 26, name: "باکسیت" },
    { id: 19, name: "فوروارد - اکسپرس" },
    { id: 22, name: "فوروارد - پست پیشتاز" },
    { id: 793, name: "دیجی‌اکسپرس" },
    { id: 794, name: "پارسی پست" },
];

const LogisticsManagement = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testResult, setTestResult] = useState(null);
    const [provinces, setProvinces] = useState([]);
    const [cities, setCities] = useState([]);
    const [provinceFilter, setProvinceFilter] = useState("");

    const [settings, setSettings] = useState({
        // origin
        label: "Primary Origin",
        originType: "warehouse",
        originCityId: "",
        originProvinceId: "",
        originCityName: "",
        originProvinceName: "",
        postalCode: "",
        addressLine1: "",
        addressLine2: "",
        phone: "",
        // amadast
        amadastEnabled: true,
        amadastTimeoutMs: 4000,
        amadastFallbackCost: 500000,
        amadastFallbackMode: "fixed",
        amadastAllowCouriers: [13, 4, 18, 26],
        amadastExtraCost: 0,
        amadastExtraCostPercent: 0,
        amadastCodEnabled: false,
        // legacy
        freeShippingThreshold: 0,
        tipaxEnabled: true,
        postMaxWeight: 30000,
        postBasePrice: 500000,
        peykPrice: 800000,
    });

    const fetchSettings = async () => {
        try {
            setLoading(true);
            const res = await AdminApi.get("/admin/logistics/settings");
            // apiCallFull returns {success, data} directly
            if (res?.success && res?.data) {
                const d = res.data;
                setSettings(prev => ({
                    ...prev,
                    ...d,
                    // keep string for inputs
                    originCityId: d.originCityId ? String(d.originCityId) : "",
                    postalCode: d.postalCode || "",
                    addressLine1: d.addressLine1 || "",
                    addressLine2: d.addressLine2 || "",
                    phone: d.phone || "",
                }));
                if (d.originProvinceId) setProvinceFilter(String(d.originProvinceId));
            }
            // provinces — handle both 200 and any cached 304
            const provRes = await AdminApi.get("/admin/logistics/amadast/provinces");
            if (provRes?.success) setProvinces(provRes.data || []);
            else if (Array.isArray(provRes)) setProvinces(provRes);
        } catch (err) {
            // fallback: try public endpoint (no-auth) if admin route was 304/cached
            try {
                const r = await fetch("/api/logistics/provinces", { cache: "no-store" });
                if (r.ok) {
                    const j = await r.json();
                    if (j?.success) setProvinces(j.data || []);
                }
            } catch {}
            if (!provinces.length) toast.error("Failed to load logistics settings.");
        } finally {
            setLoading(false);
        }
    };

    const fetchCities = async (provinceId) => {
        if (!provinceId) { setCities([]); return; }
        try {
            const res = await AdminApi.get(`/admin/logistics/amadast/cities?provinceId=${provinceId}`);
            if (res?.success) setCities(res.data || []);
            else if (Array.isArray(res)) setCities(res);
        } catch {
            try {
                const r = await fetch(`/api/logistics/cities?provinceId=${provinceId}`, { cache: "no-store" });
                if (r.ok) {
                    const j = await r.json();
                    if (j?.success) { setCities(j.data || []); return; }
                }
            } catch {}
            toast.error("Failed to load cities");
        }
    };

    useEffect(() => { fetchSettings(); }, []);
    useEffect(() => { if (provinceFilter) fetchCities(provinceFilter); else setCities([]); }, [provinceFilter]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        if (type === "checkbox") {
            setSettings(prev => ({ ...prev, [name]: checked }));
        } else if (["freeShippingThreshold","postMaxWeight","postBasePrice","peykPrice","amadastTimeoutMs","amadastFallbackCost","amadastExtraCost","amadastExtraCostPercent"].includes(name)) {
            setSettings(prev => ({ ...prev, [name]: Number(value) }));
        } else {
            setSettings(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleCourierToggle = (id) => {
        setSettings(prev => {
            const set = new Set(prev.amadastAllowCouriers);
            if (set.has(id)) set.delete(id); else set.add(id);
            return { ...prev, amadastAllowCouriers: [...set] };
        });
    };

    const handleCitySelect = (e) => {
        const cityId = e.target.value;
        const city = cities.find(c => String(c.id) === String(cityId));
        const prov = provinces.find(p => String(p.id) === String(provinceFilter));
        setSettings(prev => ({
            ...prev,
            originCityId: cityId,
            originCityName: city?.name || "",
            originProvinceId: provinceFilter,
            originProvinceName: prov?.name || "",
        }));
    };

    const handleSave = async () => {
        console.log("[Logistics] handleSave clicked", settings);
        // client-side validation mirrors server — show specific missing field
        if (!settings.originCityId) { toast.error("لطفا استان و شهر مبدا را انتخاب کنید"); return; }
        const pc = String(settings.postalCode || "").trim();
        if (!/^\d{10}$/.test(pc)) { toast.error("کد پستی باید دقیقا 10 رقم باشد (مثال: 1234567890)"); return; }
        const addr = String(settings.addressLine1 || "").trim();
        if (!addr || addr.length < 10) { toast.error("آدرس کامل مبدا حداقل 10 کاراکتر لازم دارد"); return; }
        if (!settings.amadastAllowCouriers || settings.amadastAllowCouriers.length === 0) { toast.error("حداقل یک سرویس آمادست را انتخاب کنید"); return; }
        try {
            setSaving(true);
            const payload = {
                ...settings,
                originCityId: Number(settings.originCityId),
                originProvinceId: Number(settings.originProvinceId),
            };
            console.log("[Logistics] POST /admin/logistics/settings payload", payload);
            const res = await AdminApi.post("/admin/logistics/settings", payload);
            console.log("[Logistics] save response", res);
            // apiCallFull returns {success, data} directly
            if (res?.success) {
                toast.success("مبدا و تنظیمات آمادست با موفقیت ذخیره شد!");
                fetchSettings();
            } else {
                toast.error(res?.error || "Failed to save rules.");
            }
        } catch (err) {
            console.error("[Logistics] save failed", err);
            // apiCallFull throws with message from data.error
            const msg = err?.message || "Failed to save rules.";
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleTestQuote = async () => {
        if (!settings.originCityId) { toast.error("Save origin first"); return; }
        // pick a destination different from origin: Tehran->Mashhad or vice versa
        const destId = Number(settings.originCityId) === 360 ? 522 : 360;
        try {
            setTesting(true);
            setTestResult(null);
            const res = await AdminApi.post("/admin/logistics/amadast/test-quote", {
                toCityId: destId,
                weight: 1500,
                value: 2000000,
                packageType: 4,
            });
            // apiCallFull returns {success, data, circuit}
            setTestResult(res);
            if (res?.success && res?.data) toast.success("Amadast quote OK");
            else if (res?.success && !res?.data) toast("آمادست قیمت زنده برنگرداند — fallback ثبت شد", { icon: "⚠️" });
            else toast.error(res?.error || "Test quote failed");
        } catch (e) {
            console.error("[Logistics] test-quote failed", e);
            toast.error(e?.message || "Test quote failed");
        } finally { setTesting(false); }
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
            <div className="max-w-5xl mx-auto space-y-6">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                            <Truck size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Enterprise Logistics</h1>
                            <p className="text-neutral-500 text-sm mt-1">Origin address (DB-backed) + Amadast delivery gateway.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <Save size={16} />
                        {saving ? "Saving..." : "Save Origin & Gateways"}
                    </button>
                </div>

                {/* Origin — Enterprise DB-backed */}
                <div className="bg-[#111] border border-white/5 rounded-xl p-6">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-1">
                        <MapPin size={18} className="text-emerald-400" /> Origin / مبدا ارسال
                    </h2>
                    <p className="text-sm text-neutral-500 mb-5">Stored in <code className="text-neutral-400">shipping_settings</code> (PostgreSQL, Drizzle). Used as <code>from_city</code> for every Amadast quote. Postal code + full address required for waybill.</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Label</label>
                            <input name="label" value={settings.label} onChange={handleChange} placeholder="Primary Origin" className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Origin Type</label>
                            <select name="originType" value={settings.originType} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500">
                                <option value="warehouse">Warehouse (انبار)</option>
                                <option value="store">Store (فروشگاه)</option>
                                <option value="dropship">Dropship</option>
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Province / استان *</label>
                            <select value={provinceFilter} onChange={(e) => setProvinceFilter(e.target.value)} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500">
                                <option value="">— Select province —</option>
                                {provinces.map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">City / شهر مبدا *</label>
                            <select value={settings.originCityId} onChange={handleCitySelect} disabled={!provinceFilter} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500 disabled:opacity-50">
                                <option value="">— Select city —</option>
                                {cities.map(c => <option key={c.id} value={String(c.id)}>{c.name} ({c.id})</option>)}
                            </select>
                            {settings.originCityName && <p className="text-xs text-emerald-400">Selected: {settings.originCityName} — {settings.originProvinceName} (ID: {settings.originCityId})</p>}
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Postal Code / کد پستی * <span className="text-neutral-600">(10 digits)</span></label>
                            <input name="postalCode" value={settings.postalCode} onChange={handleChange} placeholder="e.g. 1234567890" maxLength={10} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500 font-mono" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Phone / تلفن</label>
                            <input name="phone" value={settings.phone} onChange={handleChange} placeholder="021XXXXXXXX or 0912..." className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500 font-mono" />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-medium text-neutral-400">Address Line 1 / آدرس کامل *</label>
                            <input name="addressLine1" value={settings.addressLine1} onChange={handleChange} placeholder="Tehran, Valiasr St, ..." className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500" />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-medium text-neutral-400">Address Line 2 (optional)</label>
                            <input name="addressLine2" value={settings.addressLine2} onChange={handleChange} placeholder="Unit, Building..." className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500" />
                        </div>
                    </div>
                </div>

                {/* Amadast Gateway */}
                <div className="bg-[#111] border border-white/5 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-medium flex items-center gap-2">
                            <Zap size={18} className="text-yellow-400" /> Amadast Gateway
                        </h2>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" name="amadastEnabled" checked={settings.amadastEnabled} onChange={handleChange} className="sr-only peer" />
                            <div className="w-11 h-6 bg-neutral-800 rounded-full peer peer-checked:bg-indigo-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                            <span className="ml-2 text-sm text-neutral-400">{settings.amadastEnabled ? "Enabled" : "Disabled"}</span>
                        </label>
                    </div>
                    <p className="text-sm text-neutral-500 mb-5">Server-side price calculator: <code className="text-neutral-400">POST api.amadast.com/api/v2.0/tool/shipping-calculator</code>. Never exposed to browser. Cached 10min (Redis), circuit breaker 5 failures → 60s open, fallback fixed price.</p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Timeout (ms)</label>
                            <input type="number" name="amadastTimeoutMs" value={settings.amadastTimeoutMs} onChange={handleChange} min={1000} max={20000} step={500} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500" />
                            <p className="text-xs text-neutral-600">Default 4000ms (WP). Max 20000.</p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Fallback Cost (Rial)</label>
                            <input type="number" name="amadastFallbackCost" value={settings.amadastFallbackCost} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Fallback Mode</label>
                            <select name="amadastFallbackMode" value={settings.amadastFallbackMode} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white">
                                <option value="fixed">Fixed price (never block checkout)</option>
                                <option value="message">Show message + price 0</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Extra Fixed (Rial)</label>
                            <input type="number" name="amadastExtraCost" value={settings.amadastExtraCost} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Extra Percent (%)</label>
                            <input type="number" name="amadastExtraCostPercent" value={settings.amadastExtraCostPercent} onChange={handleChange} min={0} max={100} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                        </div>
                        <div className="flex items-center gap-2 pt-6">
                            <input type="checkbox" name="amadastCodEnabled" checked={settings.amadastCodEnabled} onChange={handleChange} className="rounded" />
                            <span className="text-sm text-neutral-400">COD (پس‌کرایه) for Post/Tipax</span>
                        </div>
                    </div>

                    <div className="space-y-2 mb-5">
                        <label className="text-sm font-medium text-neutral-400">Allowed Couriers</label>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            {COURIER_OPTIONS.map(c => (
                                <label key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${settings.amadastAllowCouriers.includes(c.id) ? "bg-indigo-500/20 border-indigo-500/50 text-white" : "bg-black border-white/10 text-neutral-500"}`}>
                                    <input type="checkbox" checked={settings.amadastAllowCouriers.includes(c.id)} onChange={() => handleCourierToggle(c.id)} className="rounded" />
                                    <span className="text-sm">{c.name}</span>
                                    <span className="text-xs text-neutral-600 ml-auto">{c.id}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button onClick={handleTestQuote} disabled={testing || !settings.originCityId} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm">
                            <Search size={16} /> {testing ? "Testing..." : "Test Quote (Tehran ↔ Mashhad)"}
                        </button>
                        {testResult && (
                            <span className="text-xs text-neutral-400 max-w-md truncate">{testResult.data ? `${testResult.data.items?.length || 0} rates` : testResult.message} {testResult.circuit?.open ? "• CIRCUIT OPEN" : ""}</span>
                        )}
                    </div>
                    {testResult?.data?.items && (
                        <div className="mt-3 bg-black border border-white/10 rounded-lg p-3 max-h-48 overflow-auto">
                            <pre className="text-xs text-neutral-300 whitespace-pre-wrap">{JSON.stringify(testResult.data.items.slice(0,5).map(i=>({id:i.id, sm:i.shipping_method, price:i.price, disc:i.discounted_price})), null, 2)}</pre>
                        </div>
                    )}
                </div>

                {/* Legacy flat rates — keep for hybrid */}
                <div className="bg-[#111] border border-white/5 rounded-xl p-6">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-4">
                        <Settings size={18} className="text-neutral-400" /> Legacy Flat Rates (Hybrid / Fallback)
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Free Shipping Threshold (IRR)</label>
                            <input type="number" name="freeShippingThreshold" value={settings.freeShippingThreshold} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                            <p className="text-xs text-neutral-600">0 = disabled</p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Post Max Weight (g)</label>
                            <input type="number" name="postMaxWeight" value={settings.postMaxWeight} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Post Base Price</label>
                            <input type="number" name="postBasePrice" value={settings.postBasePrice} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-neutral-400">Peyk Fixed (Tehran only)</label>
                            <input type="number" name="peykPrice" value={settings.peykPrice} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2 text-white" />
                        </div>
                        <div className="flex items-center gap-2 pt-6">
                            <input type="checkbox" name="tipaxEnabled" checked={settings.tipaxEnabled} onChange={handleChange} className="rounded" />
                            <span className="text-sm text-neutral-400">Tipax (legacy) enabled</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-neutral-600 bg-white/5 p-3 rounded-lg">
                    <ShieldCheck size={14} className="text-emerald-400" /> Origin is saved in <code>shipping_settings</code> with Drizzle journal <code>0016_plain_lightspeed</code>. No <code>pixelstack-lite</code> files are touched. Amadast is Delivery-only — no product/warehouse is delegated.
                </div>
            </div>
        </div>
    );
};

export default LogisticsManagement;
