/**
 * GridOverlay Component
 * Phase 15: The Magnetic Grid & Smooth UX
 * 
 * Renders a visual 8px/4px grid overlay for precise alignment
 */

const GridOverlay = ({ visible = true }: { visible?: boolean }) => {
  if (!visible) return null;

  return (
    <div 
      className="absolute inset-0 pointer-events-none z-10"
      style={{
        opacity: 0.05,
        backgroundImage: `
          linear-gradient(to right, #3b82f6 1px, transparent 1px),
          linear-gradient(to bottom, #3b82f6 1px, transparent 1px)
        `,
        backgroundSize: '20px 20px', // 5 tailwind units (1.25rem) visual guide
      }}
    />
  );
};

export default GridOverlay;
