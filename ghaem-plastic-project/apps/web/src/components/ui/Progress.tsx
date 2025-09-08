import React from 'react';

interface ProgressProps {
  value: number;
  className?: string;
}

export const Progress: React.FC<ProgressProps> = ({ value, className }) => (
  <div className={className}>
    <div style={{ width: `${value}%`, height: '8px', background: '#3b82f6', borderRadius: '4px' }} />
  </div>
);

export default Progress;
