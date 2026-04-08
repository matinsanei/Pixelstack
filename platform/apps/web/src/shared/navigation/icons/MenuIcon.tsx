// ./icons/MentorshipIcon.tsx

import { GraduationCap } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function MentorshipIcon({ className, onClick }: IconProps) {
  return (
    <GraduationCap
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
