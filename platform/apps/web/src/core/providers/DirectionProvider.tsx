"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";

export default function DirectionProvider() {
  const locale = useLocale();

  useEffect(() => {
    const dir = locale === "fa" ? "rtl" : "ltr";
    document.documentElement.dir = dir;
  }, [locale]);

  return null;
}