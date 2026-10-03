import React, { useState, useEffect } from "react";
import EmbeddedHeader from "../../shared/EmbeddedHeader"
import { Truck, MapPin, Save, Search, Zap, Package, CreditCard, Bike, Settings, ShieldCheck, Info, CheckCircle2, AlertTriangle } from "lucide-react";
import AdminApi from "../../shared/adminApi";
import { toast } from "react-hot-toast";

const AMADAST_COURIERS = [
  { id: 13, name: "Pishtaz Post" },
  { id: 4, name: "Tipax" },
  { id: 18, name: "Chapar" },
  { id: 26, name: "Boxit" },
  { id: 19, name: "Forward Express" },
  { id: 22, name: "Forward Pishtaz" },
  { id: 793, name: "Digiexpress" },
  { id: 794, name: "Parsi Post" },
];
const POSTEX_COURIERS = [
  { id: "IR_POST", name: "Iran Post" },
  { id: "CHAPAR", name: "Chapar" },
  { id: "POSTEX_EXPRESS", name: "Postex Express" },
  { id: "DEKAPOST", name: "Dekapost" },
  { id: "MAHEX", name: "Mahex" },
];

export default function LogisticsManagement() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testingPostex, setTestingPostex] = useState(false);
  const [testPostexResult, setTestPostexResult] = useState(null);
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [provinceFilter, setProvinceFilter] = useState("");

  const [settings, setSettings] = useState({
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
    amadastEnabled: true,
    amadastTimeoutMs: 4000,
    amadastFallbackCost: 500000,
    amadastFallbackMode: "fixed",
    amadastAllowCouriers: [13, 4, 18, 26],
    amadastExtraCost: 0,
    amadastExtraCostPercent: 0,
    amadastCodEnabled: false,
    postexEnabled: false,
    postexTimeoutMs: 5000,
    postexFallbackCost: 500000,
    postexFallbackMode: "fixed",
    postexAllowCouriers: ["IR_POST", "CHAPAR", "POSTEX_EXPRESS"],
    postexExtraCost: 0,
    postexExtraCostPercent: 0,
    postexBoxTypeId: 0,
    postexCollectType: "PICKUP",
    postexPaymentType: "SENDER",
    postexCouponCode: "",
    postexOriginCityId: "",
    freeShippingThreshold: 0,
    tipaxEnabled: true,
    peykEnabled: false,
    postMaxWeight: 30000,
    postBasePrice: 500000,
    peykPrice: 800000,
  });

  const activeCount = [settings.tipaxEnabled, settings.peykEnabled, settings.amadastEnabled, settings.postexEnabled].filter(Boolean).length;

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await AdminApi.get("/admin/logistics/settings");
      if (res?.success && res?.data) {
        const d = res.data;
        setSettings(prev => ({
          ...prev,
          ...d,
          originCityId: d.originCityId ? String(d.originCityId) : "",
          postalCode: d.postalCode || "",
          addressLine1: d.addressLine1 || "",
          addressLine2: d.addressLine2 || "",
          phone: d.phone || "",
          postexOriginCityId: d.postexOriginCityId ? String(d.postexOriginCityId) : "",
          postexCouponCode: d.postexCouponCode || "",
        }));
        if (d.originProvinceId) setProvinceFilter(String(d.originProvinceId));
      }
      const provRes = await AdminApi.get("/admin/logistics/amadast/provinces");
      if (provRes?.success) setProvinces(provRes.data || []);
      else if (Array.isArray(provRes)) setProvinces(provRes);
    } catch {
      try {
        const r = await fetch("/api/logistics/provinces", { cache: "no-store" });
        if (r.ok) { const j = await r.json(); if (j?.success) setProvinces(j.data || []); }
      } catch {}
      toast.error("Failed to load logistics settings");
    } finally { setLoading(false); }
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
        if (r.ok) { const j = await r.json(); if (j?.success) { setCities(j.data || []); return; } }
      } catch {}
      toast.error("Failed to load cities");
    }
  };

  useEffect(() => { fetchSettings(); }, []);
  useEffect(() => { if (provinceFilter) fetchCities(provinceFilter); else setCities([]); }, [provinceFilter]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") setSettings(prev => ({ ...prev, [name]: checked }));
    else if (["freeShippingThreshold","postMaxWeight","postBasePrice","peykPrice","amadastTimeoutMs","amadastFallbackCost","amadastExtraCost","amadastExtraCostPercent","postexTimeoutMs","postexFallbackCost","postexExtraCost","postexExtraCostPercent","postexBoxTypeId"].includes(name)) setSettings(prev => ({ ...prev, [name]: Number(value) }));
    else setSettings(prev => ({ ...prev, [name]: value }));
  };
  const toggleCourier = (id) => setSettings(prev => {
    const s = new Set(prev.amadastAllowCouriers); s.has(id) ? s.delete(id) : s.add(id);
    return { ...prev, amadastAllowCouriers: [...s] };
  });
  const togglePostexCourier = (id) => setSettings(prev => {
    const s = new Set(prev.postexAllowCouriers); s.has(id) ? s.delete(id) : s.add(id);
    return { ...prev, postexAllowCouriers: [...s] };
  });
  const handleCitySelect = (e) => {
    const cityId = e.target.value;
    const city = cities.find(c => String(c.id) === String(cityId));
    const prov = provinces.find(p => String(p.id) === String(provinceFilter));
    setSettings(prev => ({ ...prev, originCityId: cityId, originCityName: city?.name || "", originProvinceId: provinceFilter, originProvinceName: prov?.name || "" }));
  };
  const handleSave = async () => {
    if (!settings.originCityId) { toast.error("Select origin province and city"); return; }
    if (!/^\d{10}$/.test(String(settings.postalCode||"").trim())) { toast.error("Postal code must be exactly 10 digits"); return; }
    if (String(settings.addressLine1||"").trim().length < 10) { toast.error("Address must be at least 10 characters"); return; }
    if (settings.amadastEnabled && settings.amadastAllowCouriers.length === 0) { toast.error("Select at least one Amadast courier"); return; }
    if (settings.postexEnabled && settings.postexAllowCouriers.length === 0) { toast.error("Select at least one Postex courier"); return; }
    const active = [settings.tipaxEnabled, settings.peykEnabled, settings.amadastEnabled, settings.postexEnabled].filter(Boolean).length;
    if (active === 0) { toast.error("Enable at least one shipping method — e.g., Cash on Delivery for launch"); return; }
    try {
      setSaving(true);
      const payload = { ...settings, originCityId: Number(settings.originCityId), originProvinceId: Number(settings.originProvinceId), postexOriginCityId: settings.postexOriginCityId ? Number(settings.postexOriginCityId) : null };
      const res = await AdminApi.post("/admin/logistics/settings", payload);
      if (res?.success) { toast.success("Logistics settings saved — storefront updated"); fetchSettings(); }
      else toast.error(res?.error || "Failed to save");
    } catch (e) { toast.error(e?.message || "Failed to save"); }
    finally { setSaving(false); }
  };
  const handleTestAmadast = async () => {
    if (!settings.originCityId) { toast.error("Save origin first"); return; }
    const destId = Number(settings.originCityId) === 360 ? 522 : 360;
    try { setTesting(true); setTestResult(null); const res = await AdminApi.post("/admin/logistics/amadast/test-quote", { toCityId: destId, weight: 1500, value: 2000000, packageType: 4 }); setTestResult(res); if (res?.success && res?.data) toast.success("Amadast live quote OK"); else if (res?.success && !res?.data) toast("Amadast fallback will be used", { icon: "⚠️" }); else toast.error(res?.error || "Test failed"); } catch (e) { toast.error(e?.message || "Test failed"); } finally { setTesting(false); }
  };
  const handleTestPostex = async () => {
    if (!settings.originCityId) { toast.error("Save origin first"); return; }
    try { setTestingPostex(true); setTestPostexResult(null); const res = await AdminApi.post("/admin/logistics/postex/test-quote", { toCityName: "Tehran", weight: 1500, value: 2000000 }); setTestPostexResult(res); if (res?.success && res?.data) toast.success("Postex live quote OK"); else if (res?.success && !res?.data) toast("Postex returned no live rate — check API key or fallback", { icon: "⚠️" }); else toast.error(res?.error || "Test failed"); } catch (e) { toast.error(e?.message || "Test failed"); } finally { setTestingPostex(false); }
  };

  if (loading) return <div className="min-h-screen bg-black flex items-center justify-center"><div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <EmbeddedHeader />
      <main className="flex-1 pt-20 pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-3"><Truck className="w-6 h-6 text-indigo-400"/> Logistics & Shipping</h1>
              <p className="text-neutral-500 text-sm mt-1">Single control plane for all delivery methods. Changes apply instantly to storefront checkout.</p>
            </div>
            <div className="flex items-center gap-3">
              <div className={`px-3 py-1.5 rounded-full text-xs font-medium border ${activeCount===0 ? 'bg-red-500/10 border-red-500/20 text-red-300' : activeCount===1 && settings.tipaxEnabled ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'}`}>
                {activeCount===0 ? 'No method active' : `${activeCount} method${activeCount>1?'s':''} active${activeCount===1 && settings.tipaxEnabled ? ' — COD only (recommended for launch)' : ''}`}
              </div>
              <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-colors">
                <Save size={16}/> {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>

          {activeCount===1 && settings.tipaxEnabled && (
            <div className="flex items-center gap-2 text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
              <CheckCircle2 size={16}/> Launch mode: Only <b>Cash on Delivery (Pay on Delivery)</b> is active — customers will see a single option with 0 prepaid. Perfect for start.
            </div>
          )}
          {activeCount===0 && (
            <div className="flex items-center gap-2 text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
              <AlertTriangle size={16}/> No shipping method enabled — checkout will have no delivery options. Enable Cash on Delivery to continue.
            </div>
          )}

          {/* Origin */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
            <h2 className="text-base font-semibold text-white flex items-center gap-2"><MapPin size={18} className="text-emerald-400"/> Origin — Warehouse Address</h2>
            <p className="text-sm text-neutral-500 mt-1 mb-5">Stored in <code className="text-neutral-400">shipping_settings</code> (PostgreSQL). Used as <code>from_city</code> for all live quotes. Required for waybills.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">Label</label>
                <input name="label" value={settings.label} onChange={handleChange} placeholder="Primary Origin" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">Type</label>
                <select name="originType" value={settings.originType} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                  <option value="warehouse">Warehouse</option>
                  <option value="store">Store</option>
                  <option value="dropship">Dropship</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">Province *</label>
                <select value={provinceFilter} onChange={(e)=>setProvinceFilter(e.target.value)} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
                  <option value="">Select province</option>
                  {provinces.map(p=> <option key={p.id} value={String(p.id)}>{p.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">City *</label>
                <select value={settings.originCityId} onChange={handleCitySelect} disabled={!provinceFilter} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-50">
                  <option value="">Select city</option>
                  {cities.map(c=> <option key={c.id} value={String(c.id)}>{c.name} ({c.id})</option>)}
                </select>
                {settings.originCityName && <p className="text-xs text-emerald-400">Selected: {settings.originCityName} — {settings.originProvinceName}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">Postal Code * <span className="text-neutral-600 font-normal">(10 digits)</span></label>
                <input name="postalCode" value={settings.postalCode} onChange={handleChange} maxLength={10} placeholder="1234567890" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-indigo-500" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-300">Phone</label>
                <input name="phone" value={settings.phone} onChange={handleChange} placeholder="02112345678" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-indigo-500" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-neutral-300">Address Line 1 *</label>
                <input name="addressLine1" value={settings.addressLine1} onChange={handleChange} placeholder="Street, No., District..." className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-neutral-300">Address Line 2</label>
                <input name="addressLine2" value={settings.addressLine2} onChange={handleChange} placeholder="Unit, Building (optional)" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
              </div>
            </div>
          </div>

          {/* Methods grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* COD Tipax */}
            <div className={`bg-white/[0.03] border rounded-2xl p-6 flex flex-col ${settings.tipaxEnabled ? 'border-emerald-500/30 bg-emerald-500/[0.03]' : 'border-white/10'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${settings.tipaxEnabled ? 'bg-emerald-500/15 border-emerald-500/20 text-emerald-400' : 'bg-white/5 border-white/10 text-neutral-500'}`}>
                    <CreditCard size={18}/>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Cash on Delivery</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">Pay on Delivery — Tipax COD</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" name="tipaxEnabled" checked={settings.tipaxEnabled} onChange={handleChange} className="sr-only peer"/>
                  <div className="w-11 h-6 bg-neutral-800 rounded-full peer peer-checked:bg-emerald-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              <p className="text-sm text-neutral-400 mt-4 leading-relaxed">Customer pays courier at delivery. Prepaid amount <b className="text-white">0</b>. Best for launch — no carrier account needed.</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-neutral-500"><ShieldCheck size={14} className="text-emerald-400"/> Appears as <code className="text-neutral-300">tipax</code> in checkout — price 0, isPostPaid true</div>
            </div>

            {/* Peyk */}
            <div className={`bg-white/[0.03] border rounded-2xl p-6 flex flex-col ${settings.peykEnabled ? 'border-indigo-500/30 bg-indigo-500/[0.03]' : 'border-white/10'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${settings.peykEnabled ? 'bg-indigo-500/15 border-indigo-500/20 text-indigo-400' : 'bg-white/5 border-white/10 text-neutral-500'}`}>
                    <Bike size={18}/>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Local Courier</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">Motorbike — Tehran only</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" name="peykEnabled" checked={settings.peykEnabled} onChange={handleChange} className="sr-only peer"/>
                  <div className="w-11 h-6 bg-neutral-800 rounded-full peer peer-checked:bg-indigo-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              <p className={`text-sm mt-4 leading-relaxed ${settings.peykEnabled ? 'text-neutral-400' : 'text-neutral-600'}`}>Visible only when destination is Tehran. Useful for same-city express.</p>
              <div className={`mt-4 ${!settings.peykEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                <label className="text-xs font-medium text-neutral-400">Fixed Price (Rial)</label>
                <input type="number" name="peykPrice" value={settings.peykPrice} onChange={handleChange} className="mt-1 w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"/>
              </div>
            </div>

            {/* Amadast */}
            <div className={`bg-white/[0.03] border rounded-2xl p-6 ${settings.amadastEnabled ? 'border-amber-500/30 bg-amber-500/[0.02]' : 'border-white/10'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${settings.amadastEnabled ? 'bg-amber-500/15 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-neutral-500'}`}>
                    <Zap size={18}/>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Amadast — Live Marketplace</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">Pishtaz, Tipax, Chapar, Boxit...</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" name="amadastEnabled" checked={settings.amadastEnabled} onChange={handleChange} className="sr-only peer"/>
                  <div className="w-11 h-6 bg-neutral-800 rounded-full peer peer-checked:bg-amber-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              <p className="text-xs text-neutral-500 mt-3">POST <code className="text-neutral-400">api.amadast.com/tool/shipping-calculator</code> — cached 10 min, circuit 5→60s</p>
              <div className={`mt-4 grid grid-cols-2 gap-3 ${!settings.amadastEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Timeout ms</label>
                  <input type="number" name="amadastTimeoutMs" value={settings.amadastTimeoutMs} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500"/>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Fallback (Rial)</label>
                  <input type="number" name="amadastFallbackCost" value={settings.amadastFallbackCost} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500"/>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Fallback Mode</label>
                  <select name="amadastFallbackMode" value={settings.amadastFallbackMode} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm">
                    <option value="fixed">Fixed price</option>
                    <option value="message">Message + 0</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Extra %</label>
                  <input type="number" name="amadastExtraCostPercent" value={settings.amadastExtraCostPercent} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm"/>
                </div>
              </div>
              <div className={`mt-4 ${!settings.amadastEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                <p className="text-xs font-medium text-neutral-400 mb-2">Couriers</p>
                <div className="grid grid-cols-2 gap-2">
                  {AMADAST_COURIERS.map(c=> (
                    <label key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${settings.amadastAllowCouriers.includes(c.id) ? 'bg-amber-500/15 border-amber-500/30 text-white' : 'bg-black border-white/10 text-neutral-500'}`}>
                      <input type="checkbox" checked={settings.amadastAllowCouriers.includes(c.id)} onChange={()=>toggleCourier(c.id)} className="rounded w-3 h-3"/> {c.name}
                    </label>
                  ))}
                </div>
              </div>
              <button onClick={handleTestAmadast} disabled={testing || !settings.amadastEnabled} className="mt-4 flex items-center gap-2 bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white px-3 py-2 rounded-xl text-xs">
                <Search size={14}/> {testing ? "Testing..." : "Test Amadast Quote"}
              </button>
              {testResult && <p className="text-xs text-neutral-500 mt-2 truncate">{testResult.data ? `${testResult.data.items?.length||0} rates` : testResult.message} {testResult.circuit?.open ? "• CIRCUIT OPEN" : ""}</p>}
            </div>

            {/* Postex */}
            <div className={`bg-white/[0.03] border rounded-2xl p-6 ${settings.postexEnabled ? 'border-sky-500/30 bg-sky-500/[0.02]' : 'border-white/10'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${settings.postexEnabled ? 'bg-sky-500/15 border-sky-500/20 text-sky-400' : 'bg-white/5 border-white/10 text-neutral-500'}`}>
                    <Package size={18}/>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Postex — Live Rates</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">Iran Post, Chapar, Postex Express (v1.1.2)</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" name="postexEnabled" checked={settings.postexEnabled} onChange={handleChange} className="sr-only peer"/>
                  <div className="w-11 h-6 bg-neutral-800 rounded-full peer peer-checked:bg-sky-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              <p className="text-xs text-neutral-500 mt-3">POST <code className="text-neutral-400">api.postex.ir/api/v1/shipping/quotes</code> (x-api-key) — set <code>POSTEX_API_KEY</code> in Environment</p>
              <div className={`mt-4 grid grid-cols-2 gap-3 ${!settings.postexEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Timeout ms</label>
                  <input type="number" name="postexTimeoutMs" value={settings.postexTimeoutMs} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-sky-500"/>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Fallback (Rial)</label>
                  <input type="number" name="postexFallbackCost" value={settings.postexFallbackCost} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-sky-500"/>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Payment</label>
                  <select name="postexPaymentType" value={settings.postexPaymentType} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm">
                    <option value="SENDER">SENDER (Prepaid)</option>
                    <option value="RECEIVER">RECEIVER (Pay on Delivery)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400">Collect</label>
                  <select name="postexCollectType" value={settings.postexCollectType} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm">
                    <option value="PICKUP">PICKUP</option>
                    <option value="DROP_OFF">DROP_OFF</option>
                  </select>
                </div>
              </div>
              <div className={`mt-4 ${!settings.postexEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                <p className="text-xs font-medium text-neutral-400 mb-2">Couriers</p>
                <div className="grid grid-cols-2 gap-2">
                  {POSTEX_COURIERS.map(c=> (
                    <label key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${settings.postexAllowCouriers.includes(c.id) ? 'bg-sky-500/15 border-sky-500/30 text-white' : 'bg-black border-white/10 text-neutral-500'}`}>
                      <input type="checkbox" checked={settings.postexAllowCouriers.includes(c.id)} onChange={()=>togglePostexCourier(c.id)} className="rounded w-3 h-3"/> {c.name}
                    </label>
                  ))}
                </div>
              </div>
              <button onClick={handleTestPostex} disabled={testingPostex || !settings.postexEnabled} className="mt-4 flex items-center gap-2 bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white px-3 py-2 rounded-xl text-xs">
                <Search size={14}/> {testingPostex ? "Testing..." : "Test Postex Quote"}
              </button>
              {testPostexResult && <p className="text-xs text-neutral-500 mt-2 truncate">{testPostexResult.data ? `${testPostexResult.data.shipping_prices?.[0]?.service_price?.length||0} rates` : testPostexResult.message} {testPostexResult.circuit?.open ? "• CIRCUIT OPEN" : ""}</p>}
            </div>
          </div>

          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Settings size={16} className="text-neutral-400"/> Advanced</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-400">Free Shipping Threshold (Rial)</label>
                <input type="number" name="freeShippingThreshold" value={settings.freeShippingThreshold} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm"/>
                <p className="text-xs text-neutral-600">0 = disabled</p>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-400">Post Max Weight (g)</label>
                <input type="number" name="postMaxWeight" value={settings.postMaxWeight} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm"/>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-400">Post Base Price</label>
                <input type="number" name="postBasePrice" value={settings.postBasePrice} onChange={handleChange} className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-white text-sm"/>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-500 bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3">
            <Info size={14} className="text-indigo-400"/> This is the <b className="text-neutral-300">single source of truth</b> for checkout delivery. Disabling a method here instantly hides it in the storefront (no cache). For launch, keep only <b className="text-white">Cash on Delivery</b> enabled.
          </div>
        </div>
      </main>
    </div>
  );
}
