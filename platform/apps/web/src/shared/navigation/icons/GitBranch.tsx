// ./icons/IdeaGraphEditorIcon.tsx

import { Workflow } from "lucide-react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function IdeaGraphEditorIcon({ className, onClick }: IconProps) {
  return (
    <Workflow
      className={`h-5 w-5 ${className ?? ""}`}
      strokeWidth={1.5}
      onClick={onClick}
    />
  );
}
