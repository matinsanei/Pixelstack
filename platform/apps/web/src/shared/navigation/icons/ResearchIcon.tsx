// ./icons/ResearchIcon.tsx

import { Search } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function ResearchIcon({ className, onClick }: IconProps) {
  return (
    <Search
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
