// src/pages/ai-generator/components/CodeSandbox/CodeViewer.jsx
import React, { useMemo } from 'react';
import Prism from 'prismjs';
// بارگذاری صریح زبان‌ها (حل مشکل عدم هایلایت)
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/themes/prism-tomorrow.css'; // اگر در جای دیگر import شده، همین‌جا هم بگذارید

export default function CodeViewer({ code }) {
  const highlightedHtml = useMemo(() => {
    if (!code) return '';
    const lang = Prism.languages.jsx || Prism.languages.typescript;
    try {
      return Prism.highlight(code, lang, 'jsx');
    } catch {
      // fallback ساده
      return code.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
  }, [code]);

  return (
    <pre className="p-4 text-sm font-mono leading-relaxed !bg-transparent">
      <code className="language-jsx" dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
    </pre>
  );
}