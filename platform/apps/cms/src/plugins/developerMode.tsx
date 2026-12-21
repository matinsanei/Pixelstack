import React, { useEffect, useState } from 'react';

export const DEV_MODE_KEY = 'AR_CMS_DEV_MODE';

export function isDevModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(DEV_MODE_KEY) === 'true';
}

export function setDevModeEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(DEV_MODE_KEY, enabled ? 'true' : 'false');
  document.documentElement.setAttribute('data-ar-dev-mode', enabled ? 'true' : 'false');
  window.dispatchEvent(new CustomEvent('ar-cms-dev-mode-change', { detail: enabled }));
}

const DeveloperModePage: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean>(() => isDevModeEnabled());

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<boolean>;
      setEnabled(Boolean(ce.detail));
    };
    window.addEventListener('ar-cms-dev-mode-change', handler);
    return () => window.removeEventListener('ar-cms-dev-mode-change', handler);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setDevModeEnabled(next);
    setEnabled(next);
  };

  return (
    <main
      style={{
        padding: '40px 56px',
        backgroundColor: '#FBF9CA',
        minHeight: '100vh',
        boxSizing: 'border-box',
        color: '#262D20',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 880 }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 700, color: '#262D20' }}>
            Developer Mode
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: '#5C6652' }}>
            Control access to schema management tools in the administration panel.
          </p>
        </div>

        <section
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #C9D8BA',
            borderRadius: 4,
            padding: 24,
            boxShadow: '0 1px 4px rgba(38, 45, 32, 0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#262D20', marginBottom: 4 }}>
                Enable Content-Type Builder
              </div>
              <div style={{ fontSize: 13, color: '#5C6652', lineHeight: 1.5 }}>
                When disabled, the Content-Type Builder is hidden from navigation and locked to prevent accidental schema changes.
                Stored locally in this browser.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  padding: '4px 8px',
                  borderRadius: 2,
                  border: `1px solid ${enabled ? '#7B9268' : '#C9D8BA'}`,
                  backgroundColor: enabled ? '#F2F098' : '#F4F6F0',
                  color: enabled ? '#262D20' : '#5C6652',
                }}
              >
                {enabled ? 'Enabled' : 'Disabled'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Toggle Developer Mode"
                onClick={toggle}
                style={{
                  width: 44,
                  height: 24,
                  borderRadius: 2,
                  border: `1px solid ${enabled ? '#637852' : '#9CB687'}`,
                  backgroundColor: enabled ? '#7B9268' : '#E7EDE0',
                  padding: 2,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 2,
                    backgroundColor: '#FFFFFF',
                    boxShadow: '0 1px 2px rgba(38, 45, 32, 0.2)',
                    transform: enabled ? 'translateX(20px)' : 'translateX(0)',
                    transition: 'transform 0.15s ease',
                  }}
                />
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

const developerModePlugin = {
  register(app: any) {
    app.addSettingsLink(
      {
        id: 'global',
        intlLabel: {
          id: 'Settings.global',
          defaultMessage: 'Global Settings',
        },
      },
      {
        id: 'developer-mode',
        to: '/settings/developer-mode',
        intlLabel: {
          id: 'ar-cms.developer-mode.title',
          defaultMessage: 'Developer Mode',
        },
        permissions: [],
        Component: async () => ({ default: DeveloperModePage }),
      }
    );
  },
  bootstrap() {},
};

export default developerModePlugin;
