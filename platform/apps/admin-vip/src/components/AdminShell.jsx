import React from 'react';

// Shared admin page shell — every admin-vip tool page uses this so the
// panel stays visually coordinated (dark-only, English, same spacing).
// Pages pass title/icon/description + optional actions; content goes in
// AdminCard blocks.

export function AdminPage({ icon, title, description, actions, wide, children }) {
  return (
    <div className="min-h-screen bg-black text-neutral-200 p-6">
      <div className={`${wide ? 'max-w-6xl' : 'max-w-5xl'} mx-auto`}>
        <div className="flex flex-wrap items-center gap-3 mb-1">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            {icon} {title}
          </h1>
          <span className="flex-1" />
          {actions}
        </div>
        {description && (
          <p className="text-sm text-neutral-400 mt-1 mb-6">{description}</p>
        )}
        {!description && <div className="mb-6" />}
        {children}
      </div>
    </div>
  );
}

export function AdminCard({ title, icon, children }) {
  return (
    <section className="bg-white/[0.03] border border-white/10 rounded-xl p-5 mb-6">
      {title && (
        <h2 className="font-semibold text-white flex items-center gap-2 mb-3">
          {icon} {title}
        </h2>
      )}
      {children}
    </section>
  );
}

export function AdminMessage({ message }) {
  if (!message) return null;
  const ok = message.ok ?? message.kind === 'ok';
  const text = message.text ?? message.message ?? '';
  return (
    <div className={`mb-4 rounded-xl px-4 py-3 text-sm ${ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
      {text}
    </div>
  );
}

// Shared control styles (inputs, selects, buttons, tables).
export const adminInputCls =
  'bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white';
export const adminBtnCls =
  'inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10 disabled:opacity-50';
export const adminBtnPrimaryCls =
  'inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50';
