import { GraduationCap } from "@phosphor-icons/react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function MentorshipIcon({ className, onClick }: IconProps) {
  return (
    <GraduationCap
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
