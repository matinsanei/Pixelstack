import React from "react";

/**
 * ============================================================================
 *  Loader Component 
 *  PixelStack UI Infrastructure — Reusable loading spinner
 * ============================================================================
 */
const Loader: React.FC = () => {
  return (
    <div className="flex justify-center items-center py-20">
      <div
        className="
          w-12 h-12
          border-4 border-blue-500 border-t-transparent
          rounded-full shadow-md
          animate-spin
          transition-all duration-300
        "
      />
    </div>
  );
};

export default React.memo(Loader);