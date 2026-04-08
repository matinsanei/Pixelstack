// ./icons/AIAnalysisIcon.tsx

import { Brain } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function AIAnalysisIcon({ className, onClick }: IconProps) {
  return (
    <Brain
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
