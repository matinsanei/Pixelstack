import { useState, useCallback } from 'react';

export function useSandbox() {
  const [generatedCode, setGeneratedCode] = useState('');

  const updateSandbox = useCallback((code) => {
    setGeneratedCode(code);
  }, []);

  const clearSandbox = useCallback(() => {
    setGeneratedCode('');
  }, []);

  return { generatedCode, updateSandbox, clearSandbox };
}