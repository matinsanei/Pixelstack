// ./icons/PersonalLabIcon.tsx

import { FlaskConical } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function PersonalLabIcon({ className, onClick }: IconProps) {
  return (
    <FlaskConical
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
