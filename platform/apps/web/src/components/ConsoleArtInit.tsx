'use client';

import { useEffect } from 'react';
import { showConsoleArt } from '@/utils/console-art';

export default function ConsoleArtInit() {
  useEffect(() => {
    // Show console art on mount
    showConsoleArt();
  }, []);

  // This component renders nothing
  return null;
}
