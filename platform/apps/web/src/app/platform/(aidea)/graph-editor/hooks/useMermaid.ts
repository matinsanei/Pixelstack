'use client';

import { useEffect, useRef, useCallback, useState } from 'react';

interface UseMermaidOptions {
  diagram: string;
  containerId: string;
}

interface UseMermaidReturn {
  svgContent: string;
  isRendering: boolean;
  error: string | null;
  rerender: () => void;
}

// یه counter برای unique id
let renderCounter = 0;

export function useMermaid({ 
  diagram, 
  containerId 
}: UseMermaidOptions): UseMermaidReturn {
  const [isRendering, setIsRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  
  // track اینکه mermaid initialize شده یا نه
  const initialized = useRef(false);
  // جلوگیری از race condition
  const renderIdRef = useRef(0);

  const initMermaid = useCallback(async () => {
    if (initialized.current) return;
    
    try {
      // dynamic import برای جلوگیری از SSR crash
      const mermaidModule = await import('mermaid');
      const mermaid = mermaidModule.default;
      
      mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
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
          curve: 'basis',
          padding: 20,
          nodeSpacing: 50,
          rankSpacing: 80,
          diagramPadding: 30,
          useMaxWidth: false,
        },
        securityLevel: 'loose',
      });
      
      initialized.current = true;
    } catch (err) {
      console.error('Mermaid init failed:', err);
      throw err;
    }
  }, []);

  const render = useCallback(async (diagramText: string) => {
    if (!diagramText.trim()) return;
    
    // هر render یه id منحصربه‌فرد میگیره
    const currentRenderId = ++renderIdRef.current;
    
    setIsRendering(true);
    setError(null);

    try {
      await initMermaid();
      
      // چک کن این render هنوز valid هست یا نه
      if (currentRenderId !== renderIdRef.current) return;
      
      const mermaidModule = await import('mermaid');
      const mermaid = mermaidModule.default;
      
      // ورژن 10.x: mermaid.render(id, text)
      // برمیگردونه { svg, bindFunctions? }
      const uniqueId = `${containerId}-${++renderCounter}`;
      
      const result = await mermaid.render(uniqueId, diagramText);
      
      // دوباره چک race condition
      if (currentRenderId !== renderIdRef.current) return;
      
      // در ورژن 10.x نتیجه { svg: string, bindFunctions?: Function }
      if (typeof result === 'object' && result.svg) {
        setSvgContent(result.svg);
      } else if (typeof result === 'string') {
        // بعضی subversion های 10.x ممکنه string برگردونن
        setSvgContent(result);
      }
      
    } catch (err) {
      if (currentRenderId !== renderIdRef.current) return;
      
      console.error('Mermaid render error:', err);
      const message = err instanceof Error ? err.message : 'Render failed';
      setError(message);
    } finally {
      if (currentRenderId === renderIdRef.current) {
        setIsRendering(false);
      }
    }
  }, [containerId, initMermaid]);

  useEffect(() => {
    render(diagram);
  }, [diagram, render]);

  return { 
    svgContent, 
    isRendering, 
    error, 
    rerender: () => render(diagram) 
  };
}
