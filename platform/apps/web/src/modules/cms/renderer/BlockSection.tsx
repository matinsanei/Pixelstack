import React from 'react';

export interface SectionStyle {
  bgColor?: string;
  padding?: 's' | 'm' | 'l';
  align?: 'left' | 'center' | 'right';
  hideOnMobile?: boolean;
  anchorId?: string;
}

const PADDING: Record<string, string> = {
  s: 'py-4',
  m: 'py-8',
  l: 'py-14',
};

/**
 * Shared section shell around EVERY CMS block. Applies the section-style
 * fields (shared-section.ts in payload-cms) without renderer changes:
 * background, vertical rhythm, text alignment, mobile visibility, anchor.
 * Blocks without these fields render exactly as before (all optional).
 */
export function BlockSection({ block, children }: { block: SectionStyle; children: React.ReactNode }) {
  // Zero-config passthrough: blocks without section fields render EXACTLY
  // as before (no wrapper classes injected into the existing design).
  const hasStyle = Boolean(
    block.bgColor || block.padding || block.align || block.hideOnMobile || block.anchorId,
  );
  if (!hasStyle) return <>{children}</>;
  const cls = [
    PADDING[block.padding || 'm'] || PADDING.m,
    block.align === 'center' ? 'text-center' : block.align === 'right' ? 'text-right' : '',
    block.hideOnMobile ? 'hidden md:block' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const style: React.CSSProperties = {};
  if (block.bgColor && /^#[0-9a-fA-F]{3,8}$/.test(block.bgColor)) {
    style.backgroundColor = block.bgColor;
  }
  // Deterministic id: CMS anchor wins, else no id (no random ids — SSR/CSR must match).
  const id = block.anchorId && /^[a-zA-Z][\w-]{0,60}$/.test(block.anchorId) ? block.anchorId : undefined;
  return (
    <section className={cls} style={Object.keys(style).length ? style : undefined} id={id}>
      {children}
    </section>
  );
}
