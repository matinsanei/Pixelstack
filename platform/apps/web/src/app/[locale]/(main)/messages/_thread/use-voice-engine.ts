/* Voice dictation engine (telegram gestures over speech-to-text):
 * tap mic = locked mode, hold = dictate while held, release = keep,
 * slide left = cancel, slide up = lock. Self-contained state machine;
 * ThreadView only passes draft access + toast and renders from the result. */

"use client";

import React, { useEffect, useRef, useState } from "react";

export type VoiceState = {
  mode: "hold" | "locked";
  base: string;
  startX: number;
  startY: number;
  t0: number;
} | null;

export function fmtElapsed(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`;
}

export function useVoiceEngine({ draft, onDraft, showToast }: {
  draft: string;
  onDraft: (v: string) => void;
  showToast: (t: string) => void;
}) {
  const [voice, setVoice] = useState<VoiceState>(null);
  const [voiceZone, setVoiceZone] = useState<"none" | "cancel" | "lock">("none");
  const [voiceElapsed, setVoiceElapsed] = useState(0);
  const voiceRecog = useRef<{ stop: () => void } | null>(null);
  const voiceHoldTimer = useRef<number | null>(null);
  const voiceDelta = useRef({ dx: 0, dy: 0 });

  const stopEngine = () => {
    try {
      voiceRecog.current?.stop();
    } catch {
      /* ignore */
    }
    voiceRecog.current = null;
  };

  const startEngine = (base: string): boolean => {
    stopEngine();
    const SR = (window as unknown as Record<string, unknown>).SpeechRecognition
      ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof SR !== "function") {
      showToast("Voice input is not supported in this browser.");
      return false;
    }
    try {
      const r = new (SR as new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onend: (() => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      })();
      r.lang = document.documentElement.lang?.startsWith("fa") ? "fa-IR" : "en-US";
      r.interimResults = true;
      r.onresult = (e) => {
        let txt = "";
        for (const res of Array.from(e.results)) txt += res[0]?.transcript ?? "";
        onDraft(`${base}${txt}`.slice(0, 2000));
      };
      r.onend = () => {};
      r.onerror = () => {};
      voiceRecog.current = r;
      r.start();
      return true;
    } catch {
      voiceRecog.current = null;
      return false;
    }
  };

  const cancelVoice = () => {
    if (voiceHoldTimer.current !== null) {
      window.clearTimeout(voiceHoldTimer.current);
      voiceHoldTimer.current = null;
    }
    const base = voice?.base ?? "";
    stopEngine();
    setVoice(null);
    setVoiceZone("none");
    setVoiceElapsed(0);
    onDraft(base);
  };

  const finishVoice = () => {
    if (voiceHoldTimer.current !== null) {
      window.clearTimeout(voiceHoldTimer.current);
      voiceHoldTimer.current = null;
    }
    stopEngine();
    setVoice(null);
    setVoiceZone("none");
    setVoiceElapsed(0);
  };

  const onMicDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (voice) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const sx = e.clientX;
    const sy = e.clientY;
    voiceDelta.current = { dx: 0, dy: 0 };
    setVoiceZone("none");
    voiceHoldTimer.current = window.setTimeout(() => {
      voiceHoldTimer.current = null;
      const base = draft ? `${draft} ` : "";
      if (startEngine(base)) {
        setVoice({ mode: "hold", base, startX: sx, startY: sy, t0: Date.now() });
        setVoiceElapsed(0);
      }
    }, 250);
  };

  const onMicMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!voice || voice.mode !== "hold") return;
    const dx = e.clientX - voice.startX;
    const dy = e.clientY - voice.startY;
    voiceDelta.current = { dx, dy };
    const zone = dx < -60 ? "cancel" : dy < -60 ? "lock" : "none";
    setVoiceZone((z) => (z === zone ? z : zone));
  };

  const onMicUp = () => {
    // Tap (released before hold kicked in) = locked voice mode.
    if (voiceHoldTimer.current !== null) {
      window.clearTimeout(voiceHoldTimer.current);
      voiceHoldTimer.current = null;
      const base = draft ? `${draft} ` : "";
      if (startEngine(base)) {
        setVoice({ mode: "locked", base, startX: 0, startY: 0, t0: Date.now() });
        setVoiceElapsed(0);
      }
      return;
    }
    if (!voice || voice.mode !== "hold") return;
    if (voiceZone === "cancel") {
      cancelVoice();
      return;
    }
    if (voiceZone === "lock") {
      setVoice({ ...voice, mode: "locked" });
      setVoiceZone("none");
      return;
    }
    finishVoice();
  };

  const onMicCancel = () => {
    if (voiceHoldTimer.current !== null) {
      window.clearTimeout(voiceHoldTimer.current);
      voiceHoldTimer.current = null;
    }
    if (voice?.mode === "hold") cancelVoice();
  };

  // Recording timer.
  useEffect(() => {
    if (!voice) return;
    const id = window.setInterval(() => setVoiceElapsed(Date.now() - voice.t0), 250);
    return () => window.clearInterval(id);
  }, [voice]);

  // Engine + hold-timer cleanup on unmount.
  useEffect(() => {
    return () => {
      try {
        voiceRecog.current?.stop();
      } catch {
        /* ignore */
      }
      if (voiceHoldTimer.current !== null) window.clearTimeout(voiceHoldTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { voice, voiceZone, voiceElapsed, onMicDown, onMicMove, onMicUp, onMicCancel, cancelVoice, finishVoice };
}
