import mermaid from 'mermaid';

export const MERMAID_DARK_CONFIG = {
  startOnLoad: false,
  theme: 'base' as const,
  themeVariables: {
    background: '#0A0A0F',
    mainBkg: '#13131A',
    nodeBorder: '#2A2A3A',
    nodeTextColor: '#E2E8F0',
    edgeLabelBackground: '#1A1A2E',
    clusterBkg: '#0F0F1A',
    clusterBorder: '#2A2A3A',
    titleColor: '#A78BFA',
    primaryTextColor: '#E2E8F0',
    secondaryTextColor: '#94A3B8',
    tertiaryTextColor: '#64748B',
    lineColor: '#4A4A6A',
    primaryColor: '#7C3AED',
    primaryBorderColor: '#A78BFA',
    secondaryColor: '#1D4ED8',
    secondaryBorderColor: '#60A5FA',
    tertiaryColor: '#065F46',
    tertiaryBorderColor: '#34D399',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: '14px',
  },
  flowchart: {
    htmlLabels: true,
    curve: 'basis' as const,
    padding: 20,
    nodeSpacing: 50,
    rankSpacing: 80,
    diagramPadding: 30,
    useMaxWidth: false,
  },
  // مهم برای ورژن 10.x
  securityLevel: 'loose' as const,
};

export function initMermaid() {
  mermaid.initialize(MERMAID_DARK_CONFIG);
}
