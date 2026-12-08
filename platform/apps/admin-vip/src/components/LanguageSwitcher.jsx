import React from "react";
import { useTranslation } from "react-i18next";
import { Languages } from "lucide-react";

const LanguageSwitcher = ({ compact = false }) => {
  const { i18n, t } = useTranslation();

  const switchLang = () => {
    i18n.changeLanguage(i18n.language === "fa" ? "en" : "fa");
  };

  return (
    <button
      type="button"
      onClick={switchLang}
      title={t("common:languageLabel")}
      aria-label={t("common:languageLabel")}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white/80 text-xs font-medium text-zinc-700 shadow-sm backdrop-blur transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-700 ${
        compact ? "px-2 py-1" : "px-3 py-2"
      }`}
    >
      {!compact && <Languages className="h-3.5 w-3.5" />}
      <span>{i18n.language === "fa" ? "EN" : "فا"}</span>
    </button>
  );
};

export default LanguageSwitcher;