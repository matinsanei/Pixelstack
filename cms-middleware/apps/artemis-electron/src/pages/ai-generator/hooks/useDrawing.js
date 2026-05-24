import { useState, useCallback } from 'react';

export function useDrawing() {
  const [isDrawingOpen, setIsDrawingOpen] = useState(false);

  const openDrawing = useCallback(() => setIsDrawingOpen(true), []);
  const closeDrawing = useCallback(() => setIsDrawingOpen(false), []);

  return { isDrawingOpen, openDrawing, closeDrawing };
}