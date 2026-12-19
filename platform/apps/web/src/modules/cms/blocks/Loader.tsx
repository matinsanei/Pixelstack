import React from "react";

/**
 * ============================================================================
 *  Loader Component 
 *  PixelStack UI Infrastructure — Reusable loading spinner
 * ============================================================================
 */
const Loader: React.FC = () => {
  return (
    <div className="flex justify-center items-center py-20" role="status" aria-label="Loading">
      <div
        className="
          w-10 h-10
          border-2 border-sage-core/40 border-t-sage-cta
          rounded-full
          animate-spin
        "
      />
    </div>
  );
};

export default Loader;