/**
 * SmartGuides Component
 * Displays dashed guide lines during element dragging for snapping visualization
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Guide {
  type: 'horizontal' | 'vertical';
  position: number;
  elementIds: string[];
}

interface SmartGuidesProps {
  guides: Guide[];
  canvasOffset: { x: number; y: number };
  scale: number;
  containerWidth: number;
  containerHeight: number;
}

export const SmartGuides: React.FC<SmartGuidesProps> = ({
  guides,
  canvasOffset,
  scale,
}) => {
  return (
    <div 
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 1000 }}
    >
      <AnimatePresence>
        {guides.map((guide, index) => {
          const isHorizontal = guide.type === 'horizontal';
          
          // Convert guide position from canvas coordinates to screen coordinates
          const screenX = guide.position * scale + canvasOffset.x;
          const screenY = guide.position * scale + canvasOffset.y;
          
          return (
            <motion.div
              key={`${guide.type}-${guide.position}-${index}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ 
                duration: 0.15,
                ease: [0.4, 0, 0.2, 1] // Buttery smooth cubic-bezier
              }}
              style={{
                position: 'absolute',
                left: isHorizontal ? 0 : screenX,
                top: isHorizontal ? screenY : 0,
                width: isHorizontal ? '100%' : '2px',
                height: isHorizontal ? '2px' : '100%',
                background: 'linear-gradient(90deg, #3b82f6 50%, transparent 50%)',
                backgroundSize: isHorizontal ? '12px 2px' : '2px 12px',
                boxShadow: '0 0 8px rgba(59, 130, 246, 0.5)',
              }}
            >
              {/* Glow effect */}
              <div 
                className="absolute inset-0"
                style={{
                  background: 'rgba(59, 130, 246, 0.2)',
                  filter: 'blur(4px)',
                }}
              />
              
              {/* Label showing snap distance */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{
                  position: 'absolute',
                  top: '0.25rem',
                  left: '0.25rem',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  fontSize: '0.75rem',
                  fontFamily: 'monospace',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '0.25rem',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  pointerEvents: 'none',
                  transform: isHorizontal 
                    ? 'translateY(-100%)' 
                    : 'translateX(-100%)'
                }}
              >
                {Math.round(guide.position)}px
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export default SmartGuides;
