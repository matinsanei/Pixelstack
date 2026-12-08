import { useState, useEffect } from "react";

const STORAGE_KEY = "compare_slugs";
const MAX_COMPARE = 4;

export function useCompare() {
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      setCompareSlugs(Array.isArray(raw) ? [...new Set(raw)] : []);
    } catch {
      setCompareSlugs([]);
    }
  }, []);

  const isInCompare = (slug: string) => compareSlugs.includes(slug);

  const isFull = compareSlugs.length >= MAX_COMPARE;

  const toggleCompare = (slug: string): string[] => {
    const updated = (() => {
      let prev: string[] = [];
      try {
        prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(prev)) prev = [];
      } catch { prev = []; }
      const isIn = prev.includes(slug);
      const next = isIn
        ? prev.filter((s) => s !== slug)
        : prev.length >= MAX_COMPARE ? prev : [...prev, slug];
      const deduped = [...new Set(next)];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
      return deduped;
    })();
    setCompareSlugs(updated);
    return updated;
  };

  return { compareSlugs, isInCompare, isFull, toggleCompare };
}
