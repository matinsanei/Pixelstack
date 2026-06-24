import { Brain } from "@phosphor-icons/react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function AIAnalysisIcon({ className, onClick }: IconProps) {
  return (
    <Brain
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
