import React from 'react';

// ============================================================================
// کامپوننت لودر
// ============================================================================
const Loader: React.FC = () => {
  return (
    <div className="flex justify-center items-center py-20">
      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full shadow-md animate-spin transition-all duration-300"></div>
    </div>
  );
};

export default React.memo(Loader);