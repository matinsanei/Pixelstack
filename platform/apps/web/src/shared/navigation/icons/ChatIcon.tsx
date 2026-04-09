// ./icons/ChatIcon.tsx

import { MessagesSquare } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function ChatIcon({ className, onClick }: IconProps) {
  return (
    <MessagesSquare
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
