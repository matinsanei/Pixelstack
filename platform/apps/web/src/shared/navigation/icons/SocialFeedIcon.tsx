// ./icons/SocialFeedIcon.tsx

import { Newspaper } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function SocialFeedIcon({ className, onClick }: IconProps) {
  return (
    <Newspaper
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
