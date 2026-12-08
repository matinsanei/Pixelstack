/* Voice-note recorder (Telegram mic parity):
 * tap = locked mode, hold = record while held, release = SEND the note,
 * slide left = cancel, slide up = lock. Performs the SAME gesture surface
 * as the past dictation engine (use-voice-engine) — identical VoiceState
 * shape — so the Composer bar keeps its markup; the release CALLBACK now
 * hands a Blob to the caller (DM = /audio route, rooms = /room/:room/media).
 * Recording peaks are sampled into the Telegram-style waveform pack that
 * rides the message body (see chat-media.encodeWaveBars).
 */

"use client";

import React, { useEffect, useRef, useState } from "react";
import { encodeWaveBars } from "@/features/social/chat-media";

export type VoiceState = {
  mode: "hold" | "locked";
  base: string;
  startX: number;
  startY: number;
  t0: number;
} | null;

export type VoiceResult = { blob: Blob; durationMs: number; waveBars: string };

export function fmtElapsed(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`;
}

const BARS = 48;

export function useRecorder({ onSend, showToast }: {
  onSend?: (result: VoiceResult) => void;
  showToast: (t: string) => void;
}) {
  const [voice, setVoice] = useState<VoiceState>(null);
  const [voiceZone, setVoiceZone] = useState<"none" | "cancel" | "lock">("none");
  const [voiceElapsed, setVoiceElapsed] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const ac = useRef<AudioContext | null>(null);
  const bars = useRef<number[]>([]);
  const raf = useRef<number | null>(null);
  const barTimer = useRef<number | null>(null);
  const holdTimer = useRef<number | null>(null);
  const releasing = useRef(false);

  const teardown = () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    if (barTimer.current !== null) window.clearInterval(barTimer.current);
    barTimer.current = null;
    try {
      rec.current?.state !== "inactive" && rec.current?.stop();
    } catch {
      /* ignore */
    }
    rec.current = null;
    try {
      stream.current?.getTracks().forEach((t) => t.stop());
    } catch {
      /* ignore */
    }
    stream.current = null;
    try {
      void ac.current?.close();
    } catch {
      /* ignore */
    }
    ac.current = null;
    analyser.current = null;
  };

  // Sample the analyser into bars ~12x/s (Telegram-lite waveform).
  const startBars = () => {
    bars.current = [];
    barTimer.current = window.setInterval(() => {
      const a = analyser.current;
      if (!a) return;
      const buf = new Uint8Array(a.fftSize);
      a.getByteTimeDomainData(buf);
      let peak = 0;
      for (let i = 0; i < buf.length; i += 2) {
        const v = Math.abs(buf[i]! - 128) / 128;
        if (v > peak) peak = v;
      }
      bars.current.push(Math.max(0.06, Math.min(1, peak * 1.6)));
    }, 80);
  };

  const startRec = async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showToast("Voice recording is not supported in this browser.");
      return false;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s;
      const mimeCandidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const mime = mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? "";
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };
      r.start(200);
      rec.current = r;
      try {
        const ctx = new AudioContext();
        ac.current = ctx;
        const src = ctx.createMediaStreamSource(s);
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        analyser.current = an;
      } catch {
        /* analyser optional */
      }
      startBars();
      return true;
    } catch {
      showToast("Microphone access denied.");
      teardown();
      return false;
    }
  };

  const finishAndSend = () => {
    // Duration from the state machine clock; blob from MediaRecorder.
    const elapsed = voiceElapsed;
    const finishBlob = () => {
      const type = chunks.current[0]?.type || "audio/webm";
      const blob = new Blob(chunks.current, { type });
      teardown();
      setVoice(null);
      setVoiceZone("none");
      setVoiceElapsed(0);
      // Normalize the sampled peaks to BARS — quantize the envelope so a
      // packed decode matches across senders/receivers.
      const width = Math.max(8, BARS);
      const source = bars.current;
      const outBars: number[] = [];
      if (source.length > 0) {
        for (let i = 0; i < width; i++) {
          const from = Math.floor((i * source.length) / width);
          const to = Math.max(from + 1, Math.floor(((i + 1) * source.length) / width));
          let peak = 0;
          for (let j = from; j < to && j < source.length; j++) peak = Math.max(peak, source[j]!);
          outBars.push(peak);
        }
      }
      if (elapsed < 700 || blob.size < 900) {
        showToast("Too short — hold the mic to record.");
        return;
      }
      onSend?.({ blob, durationMs: elapsed, waveBars: encodeWaveBars(outBars) });
    };
    if (!rec.current) {
      teardown();
      setVoice(null);
      setVoiceZone("none");
      setVoiceElapsed(0);
      return;
    }
    const r = rec.current;
    r.onstop = () => {
      r.onstop = null;
      finishBlob();
    };
    try {
      if (r.state === "inactive") r.dispatchEvent(new Event("stop"));
      else r.stop();
    } catch {
      teardown();
      setVoice(null);
      setVoiceZone("none");
      setVoiceElapsed(0);
    }
  };

  const cancelVoice = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    teardown();
    setVoice(null);
    setVoiceZone("none");
    setVoiceElapsed(0);
  };

  const onMicDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (voice || releasing.current) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const sx = e.clientX;
    const sy = e.clientY;
    setVoiceZone("none");
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      void startRec().then((ok) => {
        if (ok) {
          setVoice({ mode: "hold", base: "", startX: sx, startY: sy, t0: Date.now() });
          setVoiceElapsed(0);
        }
      });
    }, 250);
  };

  const onMicMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!voice || voice.mode !== "hold") return;
    const dx = e.clientX - voice.startX;
    const dy = e.clientY - voice.startY;
    const zone = dx < -60 ? "cancel" : dy < -60 ? "lock" : "none";
    setVoiceZone((z) => (z === zone ? z : zone));
  };

  const onMicUp = () => {
    // Tap (released before hold kicked in) = locked record mode.
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
      const start = () => {
        setVoice({ mode: "locked", base: "", startX: 0, startY: 0, t0: Date.now() });
        setVoiceElapsed(0);
      };
      if (voice) {
        start();
        return;
      }
      void startRec().then((ok) => {
        if (ok) {
          setVoice({ mode: "locked", base: "", startX: 0, startY: 0, t0: Date.now() });
          setVoiceElapsed(0);
        }
      });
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
    releasing.current = true;
    window.setTimeout(() => {
      releasing.current = false;
    }, 400);
    finishAndSend();
  };

  const onMicCancel = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (voice?.mode === "hold" && voiceZone !== "cancel") return;
    if (voice?.mode === "hold" && voiceZone === "cancel") cancelVoice();
  };

  // Recording timer.
  useEffect(() => {
    if (!voice) return;
    const id = window.setInterval(() => setVoiceElapsed(Date.now() - voice.t0), 200);
    return () => window.clearInterval(id);
  }, [voice]);

  // Leaked recorders die on unmount — permissions pop + mic hot state.
  useEffect(() => {
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { voice, voiceZone, voiceElapsed, onMicDown, onMicMove, onMicUp, onMicCancel, cancelVoice, finishVoice: finishAndSend, recActive: !!voice };
}

/** Typing-action pulse: re-broadcast every 5s while the caller stays in
 * the action state (Telegram's SendAction cadence), auto-stops on finish. */
export class ActionPulse {
  private timer: number | null = null;
  constructor(private emit: () => void) {}
  start() {
    this.stop();
    this.emit();
    this.timer = window.setInterval(this.emit, 5_000);
  }
  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }
}
