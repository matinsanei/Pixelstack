// src/pages/ai-generator/components/CodeSandbox/useCodeSandbox.js
import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'artemis-generated-code';

export function useCodeSandbox(externalCode) {
  const [code, setCode] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) || ''; }
    catch { return ''; }
  });
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (externalCode) {
      setCode(externalCode);
      try { localStorage.setItem(STORAGE_KEY, externalCode); } catch {}
    }
  }, [externalCode]);

  const updateCode = useCallback((newCode) => {
    setCode(newCode);
    try { localStorage.setItem(STORAGE_KEY, newCode); } catch {}
  }, []);

  const clearCode = useCallback(() => {
    setCode('');
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }, []);

  return { code, updateCode, clearCode, isEditing, setIsEditing };
}