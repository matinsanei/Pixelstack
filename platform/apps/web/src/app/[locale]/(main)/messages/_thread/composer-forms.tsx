/* composer-forms — builders for the attach-menu message kinds:
 * Poll / Checklist / Date / Article. Each is a compact modal that encodes
 * into the pipeline marker bodies (see chat-media) sent through the normal
 * text ladder, so groups + channels + DMs all inherit for free.
 */
"use client";
import React from "react";
import clsx from "clsx";
import { TgIconButton, NO_INPUT_RING } from "../tg-ui";
import Icon from "@/shared/ui/AppIcon";

function Modal({ title, onClose, children, footer }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center p-4 max-sm:p-2 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div className="relative flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-tg-border bg-tg-bg shadow-2xl">
        <div className="flex items-center justify-between border-b border-tg-border px-4 py-3">
          <span className="text-base font-semibold text-tg-text">{title}</span>
          <TgIconButton label="Close" onClick={onClose}>
            <Icon name="Close" size={18} />
          </TgIconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
        <div className="flex items-center justify-end gap-2 border-t border-tg-border px-4 py-3">{footer}</div>
      </div>
    </div>
  );
}

const btnPrimary = "rounded-xl bg-[#18181b] px-4 py-2 text-sm font-semibold text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-95";
const btnGhost = "rounded-xl px-4 py-2 text-sm font-medium text-tg-sub hover:bg-tg-hover";
const inputCls = "w-full rounded-xl border border-tg-border bg-transparent px-3 py-2 text-sm text-tg-text outline-none focus:border-[#ff6600]";

export function PollModal({ onClose, onSend }: { onClose: () => void; onSend: (body: string) => void }) {
  const [question, setQuestion] = React.useState("");
  const [opts, setOpts] = React.useState(["", ""]);
  const valid = question.trim() && opts.filter((o) => o.trim()).length >= 2;
  return (
    <Modal
      title="New poll"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!valid} onClick={() => onSend(`:poll:${question.trim().replace(/\|/g, "/")}|${opts.map((o) => o.trim().replace(/\|/g, "/")).filter(Boolean).join("|")}`)}>
            Create
          </button>
        </>
      }
    >
      <Campo label="Question">
        <textarea
          dir="auto"
          rows={2}
          className={inputCls}
          value={question}
          onChange={(e) => setQuestion(e.target.value.slice(0, 255))}
          placeholder="Ask a question…"
          style={{ ...NO_INPUT_RING, resize: "none" }}
        />
      </Campo>
      <Campo label="Options">
        <div className="flex flex-col gap-2">
          {opts.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                dir="auto"
                className={inputCls}
                value={o}
                onChange={(e) => setOpts((cur) => cur.map((v, j) => (j === i ? e.target.value.slice(0, 100) : v)))}
                placeholder={`Option ${i + 1}`}
                style={{ ...NO_INPUT_RING }}
              />
              {opts.length > 2 && (
                <button
                  type="button"
                  aria-label={`Remove option ${i + 1}`}
                  onClick={() => setOpts((cur) => cur.filter((_, j) => j !== i))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover"
                >
                  <Icon name="Close" size={15} />
                </button>
              )}
            </div>
          ))}
          {opts.length < 10 && (
            <button type="button" onClick={() => setOpts((cur) => [...cur, ""])} className="self-start text-xs font-semibold text-[#ff6600] hover:underline">
              + Add option
            </button>
          )}
        </div>
      </Campo>
    </Modal>
  );
}

export function ChecklistModal({ onClose, onSend }: { onClose: () => void; onSend: (body: string) => void }) {
  const [title, setTitle] = React.useState("");
  const [items, setItems] = React.useState([""]);
  const valid = items.some((i) => i.trim());
  return (
    <Modal
      title="New checklist"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!valid} onClick={() => onSend(`:check:${title.trim().replace(/\|/g, "/")}|${items.map((i) => i.trim().replace(/\|/g, "/")).filter(Boolean).join("|")}`)}>
            Send
          </button>
        </>
      }
    >
      <Campo label="Title (optional)">
        <input dir="auto" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="e.g. Launch prep" style={{ ...NO_INPUT_RING }} />
      </Campo>
      <Campo label="Items">
        <div className="flex flex-col gap-2">
          {items.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                dir="auto"
                className={inputCls}
                value={t}
                onChange={(e) => setItems((cur) => cur.map((v, j) => (j === i ? e.target.value.slice(0, 120) : v)))}
                placeholder={`Item ${i + 1}`}
                style={{ ...NO_INPUT_RING }}
              />
              {items.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => setItems((cur) => cur.filter((_, j) => j !== i))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover"
                >
                  <Icon name="Close" size={15} />
                </button>
              )}
            </div>
          ))}
          {items.length < 20 && (
            <button type="button" onClick={() => setItems((cur) => [...cur, ""])} className="self-start text-xs font-semibold text-[#ff6600] hover:underline">
              + Add item
            </button>
          )}
        </div>
      </Campo>
    </Modal>
  );
}

export function DateModal({ onClose, onSend }: { onClose: () => void; onSend: (body: string) => void }) {
  // Contrived default: 24h ahead — a fast path for "tomorrow".
  const def = new Date(Date.now() + 86_400_000);
  const defVal = `${def.getFullYear()}-${String(def.getMonth() + 1).padStart(2, "0")}-${String(def.getDate()).padStart(2, "0")}`;
  const [date, setDate] = React.useState(defVal);
  const [title, setTitle] = React.useState("");
  return (
    <Modal
      title="Send a date"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={() => onSend(`:date:${date}|${title.trim().replace(/\|/g, "/")}`)}>
            Send
          </button>
        </>
      }
    >
      <Campo label="Date">
        <input type="date" className={clsx(inputCls)} value={date} onChange={(e) => setDate(e.target.value)} style={{ ...NO_INPUT_RING }} />
      </Campo>
      <Campo label="Title (optional)">
        <input dir="auto" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="e.g. Meeting" style={{ ...NO_INPUT_RING }} />
      </Campo>
    </Modal>
  );
}

export function ArticleModal({ onClose, onSend }: { onClose: () => void; onSend: (body: string) => void }) {
  const [url, setUrl] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());
  return (
    <Modal
      title="Send an article"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!valid} onClick={() => onSend(`:article:${url.trim()}|${title.trim().replace(/\|/g, "/")}|${desc.trim().replace(/\|/g, "/")}`)}>
            Send
          </button>
        </>
      }
    >
      <Campo label="Link">
        <input dir="ltr" className={inputCls} value={url} onChange={(e) => setUrl(e.target.value.slice(0, 500))} placeholder="https://…" style={{ ...NO_INPUT_RING }} />
      </Campo>
      <Campo label="Title">
        <input dir="auto" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 200))} placeholder="Article title" style={{ ...NO_INPUT_RING }} />
      </Campo>
      <Campo label="Description (optional)">
        <textarea dir="auto" rows={2} className={clsx(inputCls)} value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 300))} placeholder="Short summary" style={{ ...NO_INPUT_RING, resize: "none" }} />
      </Campo>
    </Modal>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-tg-sub">{label}</span>
      {children}
    </label>
  );
}
