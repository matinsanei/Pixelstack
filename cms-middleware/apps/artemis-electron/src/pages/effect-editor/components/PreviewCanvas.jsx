/**
 * Preview Canvas Component
 * Real-time effect preview
 */

import React, { useRef, useEffect, useState } from 'react';
import { useEffectEngine, EffectEngine } from '@artemis/effects';

export default function PreviewCanvas({ elementType, stackId }) {
  const canvasRef = useRef(null);
  const engine = EffectEngine.getInstance();
  const { getStack, stacks } = useEffectEngine(); // Subscribe to stacks changes
  const [isApplying, setIsApplying] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [pendingUpdate, setPendingUpdate] = useState(false);

  // Listen to stack changes and mark as pending
  useEffect(() => {
    setPendingUpdate(true);
  }, [stacks]); // Mark pending whenever stacks change

  // Apply updates every 3 seconds if there are pending changes
  useEffect(() => {
    const interval = setInterval(() => {
      if (pendingUpdate) {
        console.log('⏰ 3-second interval: Applying pending changes');
        setLastUpdate(Date.now());
        setPendingUpdate(false);
      }
    }, 3000); // 3 seconds

    return () => clearInterval(interval);
  }, [pendingUpdate]);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) {
      console.log('⚠️ Preview element not mounted yet');
      return;
    }

    if (!stackId) {
      console.log('⚠️ No active stack');
      engine.clearEffects(element);
      return;
    }

    const stack = getStack(stackId);
    if (!stack) {
      console.log('⚠️ Stack not found:', stackId);
      return;
    }

    console.log('🎨 Applying effects:', {
      stackId,
      effectCount: stack.effects.length,
      enabledEffects: stack.effects.filter(e => e.enabled).length,
      timestamp: new Date().toLocaleTimeString()
    });

    setIsApplying(true);
    
    // Clear previous effects
    engine.clearEffects(element);
    
    // Apply current stack effects with slight delay for visual feedback
    setTimeout(() => {
      try {
        engine.applyStack(element, stackId);
        console.log('✅ Effects applied successfully');
      } catch (error) {
        console.error('❌ Error applying effects:', error);
      } finally {
        setIsApplying(false);
      }
    }, 50);
    
  }, [elementType, stackId, lastUpdate]); // Re-run when lastUpdate changes (every 3 seconds)

  const renderPreviewElement = () => {
    const baseClasses = isApplying ? 'opacity-75' : 'opacity-100';
    
    switch (elementType) {
      case 'box':
        return (
          <div className="relative">
            {/* Pending Indicator */}
            {pendingUpdate && (
              <div className="absolute -top-12 right-0 px-3 py-1.5 bg-yellow-500 text-white text-xs rounded-full shadow-lg animate-pulse flex items-center gap-2">
                <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
                <span>Pending...</span>
              </div>
            )}
            {/* Applying Indicator */}
            {isApplying && (
              <div className="absolute -top-12 left-0 px-3 py-1.5 bg-purple-600 text-white text-xs rounded-full shadow-lg flex items-center gap-2">
                <div className="w-2 h-2 bg-white rounded-full animate-spin"></div>
                <span>Applying...</span>
              </div>
            )}
            <div
              ref={canvasRef}
              className={`w-64 h-64 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl shadow-2xl transition-all duration-300 ${baseClasses}`}
            />
          </div>
        );
      case 'text':
        return (
          <div className="relative">
            {pendingUpdate && (
              <div className="absolute -top-12 right-0 px-3 py-1.5 bg-yellow-500 text-white text-xs rounded-full shadow-lg animate-pulse flex items-center gap-2">
                <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
                <span>Pending...</span>
              </div>
            )}
            <div
              ref={canvasRef}
              className={`text-6xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent transition-all duration-300 ${baseClasses}`}
            >
              Artemis
            </div>
          </div>
        );
      case 'image':
        return (
          <div className="relative">
            {pendingUpdate && (
              <div className="absolute -top-12 right-0 px-3 py-1.5 bg-yellow-500 text-white text-xs rounded-full shadow-lg animate-pulse flex items-center gap-2">
                <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
                <span>Pending...</span>
              </div>
            )}
            <div
              ref={canvasRef}
              className={`w-80 h-64 rounded-2xl overflow-hidden shadow-2xl transition-all duration-300 ${baseClasses}`}
            >
              <div className="w-full h-full bg-gradient-to-br from-blue-400 via-purple-400 to-pink-400 flex items-center justify-center">
                <span className="text-white text-2xl font-bold">Preview Image</span>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative">
      {/* Grid Background */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Preview Element */}
      <div className="relative z-10 flex items-center justify-center">
        {renderPreviewElement()}
      </div>

      {/* Crosshair */}
      <div className="absolute top-1/2 left-1/2 w-8 h-8 -ml-4 -mt-4 pointer-events-none">
        <div className="absolute w-full h-px bg-purple-500/50 top-1/2" />
        <div className="absolute h-full w-px bg-purple-500/50 left-1/2" />
      </div>
    </div>
  );
}
