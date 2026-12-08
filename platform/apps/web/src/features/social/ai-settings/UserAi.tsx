"use client";

/**
 * Dashboard "AI" tab — BYOK connection + custom models + Artemis Studio entry.
 *
 * Mirrors the Artemis Studio ai-generator SettingsModal (apikey/models tabs):
 *  • store keys per provider (OpenAI-compatible, Anthropic, Google) with an
 *    optional custom endpoint slot (base URL without /chat/completions)
 *  • define CUSTOM MODELS bound to a provider + endpoint — persisted
 *    server-side per user (artemis_user_models), shared with the feed
 *    composer via GET /api/artemis/ai/user-models
 *  • one-click hop to Artemis Studio via hub SSO (no re-login)
 *
 * Keys NEVER render in the browser: artemis returns masked hints only.
 */

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

const inputCls =
  "w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-zinc-400 focus:border-transparent outline-none transition-shadow";
const labelCls = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5";
const primaryBtnCls =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-zinc-900 dark:bg-zinc-700 hover:bg-zinc-800 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";
const ghostBtnCls =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors whitespace-nowrap";
const cardCls = "bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-gray-700 rounded-2xl p-5";

type ProviderKind = "openai" | "anthropic" | "google";

interface ProviderStatus {
  provider: ProviderKind;
  source: "byok" | "server" | null;
  hint: string | null;
  slots: { baseUrl: string | null; hint: string | null }[];
}

interface KeySlot { provider: ProviderKind; baseUrl: string | null; hint: string | null }

interface UserModel {
  id: string;
  label: string;
  model: string;
  provider: ProviderKind;
  baseUrl: string | null;
  enabled: boolean;
}

interface CatalogModel { id: string; name: string; provider: string; model: string; endpoint: string | null }

const PROVIDERS: { id: ProviderKind; label: string; hint: string }[] = [
  { id: "openai", label: "OpenAI-compatible", hint: "OpenAI, DeepSeek, Ollama, vLLM, Groq, Together, OpenRouter…" },
  { id: "anthropic", label: "Anthropic", hint: "Claude models via api.anthropic.com" },
  { id: "google", label: "Google", hint: "Gemini models via Google AI" },
];

const PROVIDER_ICON: Record<ProviderKind, string> = { openai: "Zap", anthropic: "Cpu", google: "Sparkles" };

const LS_FEED_MODEL = "artemis_feed_model";

export default function UserAi() {
  const t = useTranslations("dashboard.ai");

  const [status, setStatus] = useState<ProviderStatus[]>([]);
  const [catalog, setCatalog] = useState<CatalogModel[]>([]);
  const [myModels, setMyModels] = useState<UserModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<SavedModel | null>(readSavedModel);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Key form
  const [keyProvider, setKeyProvider] = useState<ProviderKind>("openai");
  const [keyValue, setKeyValue] = useState("");
  const [keyEndpoint, setKeyEndpoint] = useState("");
  const [keyLabel, setKeyLabel] = useState("");

  // Custom model form
  const [modelLabel, setModelLabel] = useState("");
  const [modelId, setModelId] = useState("");
  const [modelProvider, setModelProvider] = useState<ProviderKind>("openai");
  const [modelEndpoint, setModelEndpoint] = useState("");
  const [openAddKey, setOpenAddKey] = useState(false);
  const [openAddModel, setOpenAddModel] = useState(false);

  useEffect(() => {
    void reload();
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c, m] = await Promise.allSettled([
        fetch("/api/artemis/ai/providers").then((r) => r.json()),
        fetch("/api/artemis/ai/models").then((r) => r.json()),
        fetch("/api/artemis/ai/user-models").then((r) => r.json()),
      ]);
      if (p.status === "fulfilled" && p.value?.providers) setStatus(p.value.providers as ProviderStatus[]);
      if (c.status === "fulfilled" && c.value?.models) setCatalog(c.value.models as CatalogModel[]);
      if (m.status === "fulfilled" && m.value?.models) setMyModels(m.value.models as UserModel[]);
    } finally {
      setLoading(false);
    }
  }, []);

  async function saveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!keyValue.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/artemis/ai/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: keyProvider,
          apiKey: keyValue.trim(),
          label: keyLabel.trim() || undefined,
          baseUrl: keyEndpoint.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      toast.success(t("keySaved"));
      setKeyValue("");
      setKeyEndpoint("");
      setKeyLabel("");
      setOpenAddKey(false);
      await reload();
    } catch (err: any) {
      toast.error(err.message || t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteSlot(provider: ProviderKind, baseUrl: string | null) {
    setSaving(true);
    try {
      const qs = baseUrl ? `?baseUrl=${encodeURIComponent(baseUrl)}` : "";
      const res = await fetch(`/api/artemis/ai/keys/${provider}${qs}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success(t("keyRemoved"));
      await reload();
    } catch (err: any) {
      toast.error(err.message || t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function saveModel(e: React.FormEvent) {
    e.preventDefault();
    if (!modelLabel.trim() || !modelId.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/artemis/ai/user-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: modelLabel.trim(),
          model: modelId.trim(),
          provider: modelProvider,
          baseUrl: modelEndpoint.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      toast.success(t("modelSaved"));
      setModelLabel("");
      setModelId("");
      setModelEndpoint("");
      setOpenAddModel(false);
      await reload();
    } catch (err: any) {
      toast.error(err.message || t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteModel(id: string) {
    if (!id) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/artemis/ai/user-models/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success(t("modelRemoved"));
      await reload();
    } catch (err: any) {
      toast.error(err.message || t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  function useInComposer(m: { label: string; provider: ProviderKind; model: string; baseUrl: string | null }) {
    setSelectedModel(m);
    try {
      localStorage.setItem(LS_FEED_MODEL, JSON.stringify(m));
    } catch { /* private mode */ }
    toast.success(t("modelSelected"));
  }

  const allSources = new Set(status.map((s) => s.source));
  const connected = allSources.has("byok") || allSources.has("server");
  const [hoppingStudio, setHoppingStudio] = useState(false);

  async function openStudio() {
    if (hoppingStudio) return;
    setHoppingStudio(true);
    try {
      const res = await fetch("/api/artemis/studio-hop");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.location) throw new Error(data?.error || "hop failed");
      window.location.assign(data.location as string);
    } catch {
      toast.error(t("studioHopFailed"));
      setHoppingStudio(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* ── Header card: connection summary + studio hop ── */}
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${connected ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"}`}>
              <Icon name="Sparkles" size={20} weight="fill" />
            </span>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">{t("title")}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {connected ? t("connected") : t("notConnected")}
              </p>
            </div>
          </div>
          <button type="button" onClick={openStudio} disabled={hoppingStudio} className={primaryBtnCls}>
            <Icon name="Rocket" size={16} />
            {hoppingStudio ? t("openingStudio") : "Open Artemis Studio"}
          </button>
        </div>
      </div>

      {/* ── Provider keys (BYOK vault) ── */}
      <div className={cardCls}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">{t("keysTitle")}</h3>
          <button type="button" onClick={() => setOpenAddKey((v) => !v)} className={ghostBtnCls}>
            <Icon name={openAddKey ? "X" : "Plus"} size={16} />
            {openAddKey ? t("cancel") : t("addKey")}
          </button>
        </div>

        {openAddKey && (
          <form onSubmit={saveKey} className="mb-5 space-y-3 border-b border-gray-200 dark:border-gray-700 pb-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>{t("provider")}</label>
                <select value={keyProvider} onChange={(e) => setKeyProvider(e.target.value as ProviderKind)} className={inputCls}>
                  {PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{PROVIDERS.find((p) => p.id === keyProvider)?.hint}</p>
              </div>
              <div>
                <label className={labelCls}>{t("apiKey")}</label>
                <input type="password" dir="ltr" value={keyValue} onChange={(e) => setKeyValue(e.target.value)} className={inputCls} autoComplete="off" required />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>{t("endpoint")} <span className="text-gray-400">({t("endpointHint")})</span></label>
                <input type="url" dir="ltr" value={keyEndpoint} onChange={(e) => setKeyEndpoint(e.target.value)} className={inputCls} placeholder="https://api.deepseek.com/v1" />
              </div>
              <div>
                <label className={labelCls}>{t("keyLabel")}</label>
                <input type="text" value={keyLabel} onChange={(e) => setKeyLabel(e.target.value)} className={inputCls} placeholder="My DeepSeek key" />
              </div>
            </div>
            <button type="submit" disabled={saving} className={primaryBtnCls}>
              <Icon name="Check" size={16} />
              {saving ? t("saving") : t("saveKey")}
            </button>
          </form>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          {PROVIDERS.map((p) => {
            const s = status.find((x) => x.provider === p.id);
            const src = s?.source ?? null;
            return (
              <div key={p.id} className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex items-center gap-2">
                  <Icon name={PROVIDER_ICON[p.id]} size={16} />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{p.label}</span>
                </div>
                <p className="mt-2 text-xs">
                  {src === "byok" ? <span className="text-emerald-600 dark:text-emerald-400">{t("byokConnected")}</span>
                    : src === "server" ? <span className="text-sky-600 dark:text-sky-400">{t("serverKey")}</span>
                      : <span className="text-gray-400">{t("noKey")}</span>}
                </p>
                {(s?.slots?.length ?? 0) > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {s!.slots.map((slot, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <span dir="ltr" className="truncate">{slot.baseUrl ? slot.baseUrl.replace(/^https?:\/\//, "") : t("defaultEndpoint")}</span>
                        <button type="button" disabled={saving} onClick={() => deleteSlot(p.id, slot.baseUrl)} className="shrink-0 text-red-500 hover:text-red-600 disabled:opacity-40">
                          <Icon name="Trash2" size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        {loading && <p className="mt-3 text-xs text-gray-400">{t("loading")}</p>}
      </div>

      {/* ── Custom models ── */}
      <div className={cardCls}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">{t("modelsTitle")}</h3>
          <button type="button" onClick={() => setOpenAddModel((v) => !v)} className={ghostBtnCls}>
            <Icon name={openAddModel ? "X" : "Plus"} size={16} />
            {openAddModel ? t("cancel") : t("addModel")}
          </button>
        </div>

        {openAddModel && (
          <form onSubmit={saveModel} className="mb-5 space-y-3 border-b border-gray-200 dark:border-gray-700 pb-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>{t("modelName")}</label>
                <input type="text" value={modelLabel} onChange={(e) => setModelLabel(e.target.value)} className={inputCls} placeholder="DeepSeek R1 (fast)" required />
              </div>
              <div>
                <label className={labelCls}>{t("modelId")}</label>
                <input type="text" dir="ltr" value={modelId} onChange={(e) => setModelId(e.target.value)} className={inputCls} placeholder="deepseek-r1" required />
              </div>
              <div>
                <label className={labelCls}>{t("provider")}</label>
                <select value={modelProvider} onChange={(e) => setModelProvider(e.target.value as ProviderKind)} className={inputCls}>
                  {PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t("endpoint")} <span className="text-gray-400">({t("endpointHint")})</span></label>
                <input type="url" dir="ltr" value={modelEndpoint} onChange={(e) => setModelEndpoint(e.target.value)} className={inputCls} placeholder="https://api.deepseek.com/v1" />
              </div>
            </div>
            <button type="submit" disabled={saving} className={primaryBtnCls}>
              <Icon name="Check" size={16} />
              {saving ? t("saving") : t("saveModel")}
            </button>
          </form>
        )}

        {myModels.length === 0 && catalog.length === 0 && !loading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("noModels")}</p>
        ) : (
          <div className="space-y-4">
            {myModels.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase mb-2">{t("myModels")}</p>
                <ul className="space-y-2">
                  {myModels.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{m.label}</p>
                        <p dir="ltr" className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {m.model}{m.baseUrl ? ` · ${m.baseUrl.replace(/^https?:\/\//, "")}` : ""} · {m.provider}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => useInComposer({ label: m.label, provider: m.provider, model: m.model, baseUrl: m.baseUrl })}
                          className={`text-xs px-3 py-1.5 rounded-lg border ${selectedModel?.model === m.model && selectedModel.provider === m.provider ? "border-emerald-400 text-emerald-600 dark:text-emerald-400" : "border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"}`}>
                          {selectedModel?.model === m.model && selectedModel.provider === m.provider ? t("activeModel") : t("useModel")}
                        </button>
                        <button type="button" disabled={saving} onClick={() => deleteModel(m.id)} className="text-red-500 hover:text-red-600 disabled:opacity-40">
                          <Icon name="Trash2" size={15} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {catalog.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase mb-2">{t("platformModels")}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {catalog.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 dark:bg-[#2a2a30] px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{m.name}</p>
                        <p dir="ltr" className="text-xs text-gray-500 dark:text-gray-400 truncate">{m.model} · {m.provider}</p>
                      </div>
                      <button type="button" onClick={() => useInComposer({ label: m.name, provider: normalizeKind(m.provider), model: m.model, baseUrl: m.endpoint ?? null })}
                        className="shrink-0 text-xs px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-[#1c1c22]">
                        {selectedModel?.model === m.model && selectedModel.provider === normalizeKind(m.provider) ? t("activeModel") : t("useModel")}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Privacy note ── */}
      <p className="text-xs text-gray-400 dark:text-gray-500 px-1">{t("privacyNote")}</p>
    </div>
  );
}

function normalizeKind(p: string): ProviderKind {
  return p === "anthropic" || p === "google" ? p : "openai";
}

type SavedModel = { label: string; provider: ProviderKind; model: string; baseUrl: string | null };

function readSavedModel(): SavedModel | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_FEED_MODEL);
    if (!raw) return null;
    const m = JSON.parse(raw) as SavedModel;
    if (m?.model && m?.provider) return m;
    return null;
  } catch {
    return null;
  }
}
