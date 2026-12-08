"use client";

import React, { useEffect, useState } from "react";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";
import PluginViewBox from "@/modules/artemis/components/PluginViewBox";

/**
 * Feed plugin slot: renders the viewer's own Artemis panel plugin
 * (published as slot id "feed-promo"). Silent empty state when not found —
 * the composer already has the "Build with AI" CTA.
 */
export function FeedPluginSlot() {
  const [code, setCode] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/artemis/component/feed-promo")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.code) setCode(data.code);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Silent while probing — the feed-promo slot no longer exists, so a
  // skeleton here would just flash an empty box above the tabs.
  if (!done) return null;

  // No plugin published — silent: the Composer already has the "Build with AI" CTA
  if (!code) return null;

  return (
    <PluginViewBox
      maxHeight={520}
      scrollY
      componentId="feed-promo"
      className="rounded-xl border border-zinc-200 dark:border-zinc-800"
    >
      <ArtemisComponentHost
        initialCode={code}
        props={{}}
        componentId="feed-promo"
        sandbox
      />
    </PluginViewBox>
  );
}
