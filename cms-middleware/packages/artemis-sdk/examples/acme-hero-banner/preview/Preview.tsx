/**
 * @fileoverview ACME Hero Banner — Preview Component
 *
 * This component is rendered by Artemis inside a sandboxed iframe.
 * It receives the current theme config as props and renders a live preview.
 *
 * Rules for preview components:
 *  - No external API calls (backend data isn't available in preview)
 *  - No global state (you're in a sandbox)
 *  - Use only inline styles or CSS-in-JS (no Tailwind classes from host)
 *  - Keep it lightweight — this renders on every control change
 */

import type { ArtemisPreviewProps } from '@artemis/sdk';
import type plugin from '../artemis.config.js';

type MyTheme = typeof plugin extends { theme: { controls: infer C } }
    ? C extends readonly import('@artemis/sdk').ThemeControl[]
    ? import('@artemis/sdk').InferThemeConfig<C>
    : never
    : never;

type Props = ArtemisPreviewProps & { theme: MyTheme };

export default function Preview({ theme, mode }: Props) {
    const containerStyle: React.CSSProperties = {
        fontFamily: `'${theme.headingFont}', system-ui, sans-serif`,
        backgroundColor: theme.primaryColor,
        color: theme.textColor,
        padding: `${theme.paddingY}px 40px`,
        textAlign: theme.layout === 'left-aligned' ? 'left' : 'center',
        minHeight: '100%',
        display: 'flex',
        flexDirection: theme.layout === 'split' ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
        transition: 'all 0.2s ease',
    };

    const headingStyle: React.CSSProperties = {
        fontSize: '2rem',
        fontWeight: 700,
        margin: 0,
        letterSpacing: '-0.02em',
    };

    const subheadingStyle: React.CSSProperties = {
        fontSize: '1rem',
        opacity: 0.85,
        margin: 0,
        maxWidth: '480px',
    };

    const ctaStyle: React.CSSProperties = {
        display: 'inline-block',
        padding: '12px 28px',
        backgroundColor: theme.ctaColor,
        color: theme.primaryColor,
        borderRadius: '8px',
        fontWeight: 600,
        fontSize: '0.95rem',
        cursor: 'pointer',
        border: 'none',
        marginTop: '8px',
    };

    const badgeStyle: React.CSSProperties = {
        position: 'absolute' as const,
        top: '8px',
        right: '8px',
        fontSize: '10px',
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        padding: '2px 8px',
        borderRadius: '4px',
        fontFamily: 'monospace',
    };

    return (
        <div style={{ position: 'relative', height: '100%' }}>
            {mode === 'preview' && <span style={badgeStyle}>ARTEMIS PREVIEW</span>}
            <div style={containerStyle}>
                <h1 style={headingStyle}>Your Hero Headline</h1>
                <p style={subheadingStyle}>
                    This is a placeholder subheading. In production, content comes from your CMS.
                </p>
                {theme.showCTA && (
                    <button style={ctaStyle}>{theme.ctaText}</button>
                )}
            </div>
        </div>
    );
}
