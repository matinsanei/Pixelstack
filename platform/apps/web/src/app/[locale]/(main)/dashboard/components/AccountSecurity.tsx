"use client";

import React, { useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations } from "next-intl";
import { useAuth } from "@/core/providers/AuthContext";
import { DashboardData, Profile } from "@/shared/types/index";
import api from "@/services/api";
import toast from "react-hot-toast";

interface AccountSecurityProps {
  data: DashboardData;
  onUpdate: (update: Partial<Profile>) => Promise<boolean>;
}

// The axios interceptor now preserves the server's `message`, so `e.message`
// already carries the actionable text ("Current password is incorrect.", …).
const errMsg = (e: unknown): string => {
  if (e && typeof e === "object" && "message" in e) {
    const m = (e as { message?: string }).message;
    if (m) return m;
  }
  return "Something went wrong. Please try again.";
};

const inputCls =
  "w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow";
const labelCls = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5";
const primaryBtnCls =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";
const ghostBtnCls =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors whitespace-nowrap";

const Card = ({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: React.ReactNode;
}) => (
  <section className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-5 sm:p-6 md:p-8 transition-colors duration-300">
    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center shrink-0">
        <Icon name={icon} className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
    </div>
    {children}
  </section>
);

const VerifiedBadge = ({ verified, t }: { verified: boolean; t: (k: string) => string }) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
      verified
        ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800"
        : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
    }`}
  >
    <Icon name={verified ? "CheckCircle" : "Clock"} className="w-3 h-3" />
    {verified ? t("verified") : t("unverified")}
  </span>
);

const AccountSecurity: React.FC<AccountSecurityProps> = ({ data, onUpdate }) => {
  const t = useTranslations("dashboard.account");
  const { updateUser } = useAuth();
  const profile = data.profile;

  const hasPassword = !!profile?.hasPassword;
  const currentEmail = profile?.email || "";
  const currentPhone = profile?.phone || "";

  // ─── Email change flow ─────────────────────────────────────────────────────
  const [emailValue, setEmailValue] = useState(currentEmail);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailStep, setEmailStep] = useState<"idle" | "sent">("idle");
  const [emailCode, setEmailCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);

  // ─── Phone change flow ─────────────────────────────────────────────────────
  const [phoneValue, setPhoneValue] = useState(currentPhone);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneStep, setPhoneStep] = useState<"idle" | "sent">("idle");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);

  // ─── Password flow ─────────────────────────────────────────────────────────
  const [pwView, setPwView] = useState<"idle" | "edit">("idle");
  const [pwStep, setPwStep] = useState<"idle" | "sent">("idle");
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwCode, setPwCode] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  // Note: don't reset emailValue/phoneValue here — the closure captured the
  // *pre-update* profile (the state update hasn't re-rendered yet), so writing
  // `currentEmail`/`currentPhone` back would revert the typed value to the old
  // address. The collapsed view re-derives from the fresh `profile` prop anyway.
  const resetEmail = () => {
    setEditingEmail(false);
    setEmailStep("idle");
    setEmailCode("");
  };
  const resetPhone = () => {
    setEditingPhone(false);
    setPhoneStep("idle");
    setPhoneCode("");
  };
  const resetPw = () => {
    setPwView("idle");
    setPwStep("idle");
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
    setPwCode("");
  };

  // ─── Email ─────────────────────────────────────────────────────────────────
  const handleSendEmailCode = async () => {
    const value = emailValue.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      toast.error(t("emailInvalid"));
      return;
    }
    setEmailBusy(true);
    try {
      await api.post("/api/me/email/send-code", { email: value });
      setEmailStep("sent");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEmailBusy(false);
    }
  };

  const handleVerifyEmail = async () => {
    const value = emailValue.trim().toLowerCase();
    if (!emailCode.trim()) {
      toast.error(t("codeRequired"));
      return;
    }
    setEmailBusy(true);
    try {
      await api.post("/api/me/email/verify", { email: value, code: emailCode.trim() });
      await onUpdate({ email: value, hasEmail: true, isVerified: true });
      updateUser({ email: value, hasEmail: true } as Partial<Profile>);
      toast.success(t("emailUpdated"));
      resetEmail();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEmailBusy(false);
    }
  };

  // ─── Phone ─────────────────────────────────────────────────────────────────
  const handleSendPhoneCode = async () => {
    const value = phoneValue.replace(/[۰-۹٠-٩]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(d) % 10));
    if (!/^\+?[0-9]{8,15}$/.test(value)) {
      toast.error(t("phoneInvalid"));
      return;
    }
    setPhoneBusy(true);
    try {
      await api.post("/api/me/phone/send-code", { phone: value });
      setPhoneStep("sent");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhone = async () => {
    const value = phoneValue.replace(/[۰-۹٠-٩]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(d) % 10));
    if (!phoneCode.trim()) {
      toast.error(t("codeRequired"));
      return;
    }
    setPhoneBusy(true);
    try {
      await api.post("/api/me/phone/verify", { phone: value, code: phoneCode.trim() });
      await onUpdate({ phone: value, hasPhone: true, isVerified: true });
      updateUser({ phone: value, hasPhone: true } as Partial<Profile>);
      toast.success(t("phoneUpdated"));
      resetPhone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPhoneBusy(false);
    }
  };

  // ─── Password ──────────────────────────────────────────────────────────────
  const handleSendPwCode = async () => {
    setPwBusy(true);
    try {
      await api.post("/api/me/password/send-code");
      setPwStep("sent");
      toast.success(t("pwCodeSent"));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPwBusy(false);
    }
  };

  const handleSubmitPassword = async () => {
    if (newPw.length < 8) {
      toast.error(t("passwordWeak"));
      return;
    }
    if (newPw !== confirmPw) {
      toast.error(t("passwordMismatch"));
      return;
    }
    setPwBusy(true);
    try {
      const payload: Record<string, string> = { newPassword: newPw };
      if (hasPassword) {
        if (!currentPw) {
          toast.error(t("currentPasswordRequired"));
          setPwBusy(false);
          return;
        }
        payload.currentPassword = currentPw;
      } else {
        if (!pwCode.trim()) {
          toast.error(t("codeRequired"));
          setPwBusy(false);
          return;
        }
        payload.verificationCode = pwCode.trim();
      }

      await api.post("/api/me/password", payload);
      await onUpdate({ hasPassword: true });
      updateUser({ hasPassword: true } as Partial<Profile>);
      toast.success(t("passwordUpdated"));
      toast.success(t("otherSessionsRevoked"), { icon: "🔐" });
      resetPw();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPwBusy(false);
    }
  };

  if (!profile) {
    return (
      <div className="text-red-500 text-center py-12">{t("errorProfile")}</div>
    );
  }

  const pwInput = (value: string, setValue: (v: string) => void, placeholder: string, autoComplete: string) => (
    <div className="relative">
      <input
        type={showPw ? "text" : "password"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${inputCls} pl-4 pr-11`}
      />
      <button
        type="button"
        onClick={() => setShowPw((v) => !v)}
        aria-label={showPw ? t("hidePassword") : t("showPassword")}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        <Icon name={showPw ? "EyeOff" : "Eye"} className="w-5 h-5" />
      </button>
    </div>
  );

  return (
    <div className="space-y-6 opacity-0 animate-fade-in">
      {/* ─── Email card ─────────────────────────────────────────────────────── */}
      <Card icon="Mail" title={t("emailCard")}>
        {editingEmail ? (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t("newEmail")}</label>
              <input
                type="email"
                value={emailValue}
                onChange={(e) => setEmailValue(e.target.value)}
                placeholder={t("emailPlaceholder")}
                className={inputCls}
                dir="ltr"
              />
            </div>

            {emailStep === "idle" ? (
              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={handleSendEmailCode} disabled={emailBusy} className={primaryBtnCls}>
                  {emailBusy ? (
                    <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icon name="Send" className="w-4 h-4" />
                  )}
                  {emailBusy ? t("sending") : t("sendCode")}
                </button>
                <button onClick={resetEmail} className={ghostBtnCls}>{t("cancel")}</button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-900/30 text-sm text-purple-800 dark:text-purple-200">
                  <Icon name="Info" className="w-5 h-5 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
                  <p>{t("emailSent", { email: emailValue })}</p>
                </div>
                <div>
                  <label className={labelCls}>{t("codeLabel")}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value)}
                    placeholder={t("codePlaceholder")}
                    className={`${inputCls} tracking-widest`}
                    dir="ltr"
                    maxLength={6}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button onClick={handleVerifyEmail} disabled={emailBusy} className={primaryBtnCls}>
                    {emailBusy ? (
                      <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                    ) : (
                      <Icon name="Check" className="w-4 h-4" />
                    )}
                    {emailBusy ? t("saving") : t("verify")}
                  </button>
                  <button onClick={handleSendEmailCode} disabled={emailBusy} className={ghostBtnCls}>
                    {t("resend")}
                  </button>
                  <button onClick={resetEmail} className={ghostBtnCls}>{t("cancel")}</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-0.5">{t("emailCurrent")}</p>
                {currentEmail ? (
                  <p className="text-base font-medium text-gray-900 dark:text-white truncate" dir="ltr">
                    {currentEmail}
                  </p>
                ) : (
                  <p className="text-base text-gray-400 dark:text-gray-500">{t("emailNotSet")}</p>
                )}
              </div>
              {currentEmail && <VerifiedBadge verified={!!profile?.isVerified} t={t} />}
            </div>
            <button
              onClick={() => setEditingEmail(true)}
              className={`${ghostBtnCls} self-start sm:self-auto`}
            >
              <Icon name={currentEmail ? "Edit" : "Plus"} className="w-4 h-4" />
              {currentEmail ? t("emailChange") : t("emailAdd")}
            </button>
          </div>
        )}
      </Card>

      {/* ─── Phone card ─────────────────────────────────────────────────────── */}
      <Card icon="Phone" title={t("phoneCard")}>
        {editingPhone ? (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t("newPhone")}</label>
              <input
                type="tel"
                value={phoneValue}
                onChange={(e) => setPhoneValue(e.target.value)}
                placeholder={t("phonePlaceholder")}
                className={inputCls}
                dir="ltr"
              />
            </div>

            {phoneStep === "idle" ? (
              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={handleSendPhoneCode} disabled={phoneBusy} className={primaryBtnCls}>
                  {phoneBusy ? (
                    <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icon name="Send" className="w-4 h-4" />
                  )}
                  {phoneBusy ? t("sending") : t("sendCode")}
                </button>
                <button onClick={resetPhone} className={ghostBtnCls}>{t("cancel")}</button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-900/30 text-sm text-purple-800 dark:text-purple-200">
                  <Icon name="Info" className="w-5 h-5 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
                  <p>{t("phoneSent", { phone: phoneValue })}</p>
                </div>
                <div>
                  <label className={labelCls}>{t("codeLabel")}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={phoneCode}
                    onChange={(e) => setPhoneCode(e.target.value)}
                    placeholder={t("codePlaceholder")}
                    className={`${inputCls} tracking-widest`}
                    dir="ltr"
                    maxLength={6}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button onClick={handleVerifyPhone} disabled={phoneBusy} className={primaryBtnCls}>
                    {phoneBusy ? (
                      <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                    ) : (
                      <Icon name="Check" className="w-4 h-4" />
                    )}
                    {phoneBusy ? t("saving") : t("verify")}
                  </button>
                  <button onClick={handleSendPhoneCode} disabled={phoneBusy} className={ghostBtnCls}>
                    {t("resend")}
                  </button>
                  <button onClick={resetPhone} className={ghostBtnCls}>{t("cancel")}</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-0.5">{t("phoneCurrent")}</p>
                {currentPhone ? (
                  <p className="text-base font-medium text-gray-900 dark:text-white truncate" dir="ltr">
                    {currentPhone}
                  </p>
                ) : (
                  <p className="text-base text-gray-400 dark:text-gray-500">{t("phoneNotSet")}</p>
                )}
              </div>
              {currentPhone && <VerifiedBadge verified={!!profile?.isVerified} t={t} />}
            </div>
            <button
              onClick={() => setEditingPhone(true)}
              className={`${ghostBtnCls} self-start sm:self-auto`}
            >
              <Icon name={currentPhone ? "Edit" : "Plus"} className="w-4 h-4" />
              {currentPhone ? t("phoneChange") : t("phoneAdd")}
            </button>
          </div>
        )}
      </Card>

      {/* ─── Password card ──────────────────────────────────────────────────── */}
      <Card icon="Lock" title={t("passwordCard")}>
        {pwView === "edit" ? (
          <div className="space-y-4">
            {hasPassword ? (
              <div>
                <label className={labelCls}>{t("currentPassword")}</label>
                {pwInput(currentPw, setCurrentPw, "••••••••", "current-password")}
              </div>
            ) : (
              <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800/40 text-sm text-amber-800 dark:text-amber-200">
                <Icon name="ShieldCheck" className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">{t("verifyIdentity")}</p>
                  <p className="mt-0.5 text-amber-700 dark:text-amber-300">{t("verifyIdentityDesc")}</p>
                </div>
              </div>
            )}

            {!hasPassword && pwStep === "idle" && (
              <button onClick={handleSendPwCode} disabled={pwBusy} className={primaryBtnCls}>
                {pwBusy ? (
                  <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                ) : (
                  <Icon name="Send" className="w-4 h-4" />
                )}
                {pwBusy ? t("sending") : t("sendCode")}
              </button>
            )}

            {!hasPassword && pwStep === "sent" && (
              <div>
                <label className={labelCls}>{t("codeLabel")}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={pwCode}
                  onChange={(e) => setPwCode(e.target.value)}
                  placeholder={t("codePlaceholder")}
                  className={`${inputCls} tracking-widest`}
                  dir="ltr"
                  maxLength={6}
                />
              </div>
            )}

            <div>
              <label className={labelCls}>{t("newPassword")}</label>
              {pwInput(newPw, setNewPw, "••••••••", "new-password")}
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{t("passwordHint")}</p>
            </div>

            <div>
              <label className={labelCls}>{t("confirmPassword")}</label>
              {pwInput(confirmPw, setConfirmPw, "••••••••", "new-password")}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button onClick={handleSubmitPassword} disabled={pwBusy} className={primaryBtnCls}>
                {pwBusy ? (
                  <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                ) : (
                  <Icon name="Check" className="w-4 h-4" />
                )}
                {pwBusy ? t("saving") : hasPassword ? t("changePassword") : t("setPassword")}
              </button>
              <button onClick={resetPw} className={ghostBtnCls}>{t("cancel")}</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#2a2a30] flex items-center justify-center shrink-0">
                <Icon name={hasPassword ? "ShieldCheck" : "Lock"} className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-0.5">
                  {hasPassword ? t("passwordSet") : t("passwordNotSet")}
                </p>
                <p className="text-sm text-gray-900 dark:text-white">
                  {hasPassword ? "••••••••" : t("passwordNotSetHint")}
                </p>
              </div>
            </div>
            <button
              onClick={() => setPwView("edit")}
              className={`${ghostBtnCls} self-start sm:self-auto`}
            >
              <Icon name="Edit" className="w-4 h-4" />
              {hasPassword ? t("changePassword") : t("setPassword")}
            </button>
          </div>
        )}
      </Card>

      <p className="text-xs text-gray-400 dark:text-gray-500 text-center sm:text-left">
        {t("securityNote")}
      </p>
    </div>
  );
};

export default AccountSecurity;
