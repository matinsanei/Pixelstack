/* Sticker pack grid + thumbnails (Lottie). */
"use client";
import { useEffect, useState } from "react";
import { LottieView } from "./icons";

export function StickerGrid({ onSend }: { onSend: (slug: string) => void }) {
  const [items, setItems] = useState<Array<{ slug: string; file: string }>>([]);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/mock/stickers/manifest.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (alive) {
          setItems(Array.isArray(list) ? list : []);
          setDone(true);
        }
      })
      .catch(() => {
        if (alive) setDone(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  if (!done) {
    return (
      <div className="StickerSkeleton" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="skel" />
        ))}
      </div>
    );
  }
  if (!items.length) {
    return <p className="p-6 text-center text-sm" style={{ color: "var(--color-text-secondary)" }}>No sticker pack installed.</p>;
  }
  return (
    <div className="StickerGrid">
      {items.map((s) => (
        <StickerThumb key={s.slug} slug={s.slug} file={s.file} onSend={onSend} />
      ))}
    </div>
  );
}

export function StickerThumb({ slug, file, onSend }: { slug: string; file: string; onSend: (slug: string) => void }) {
  return (
    <button onClick={() => onSend(slug)} title={slug}>
      <LottieView
        src={file}
        loop
        autoplay
        className="h-full w-full"
        fallback={<span className="text-xs" style={{ color: "var(--color-text-secondary)" }}>{slug}</span>}
      />
    </button>
  );
}
