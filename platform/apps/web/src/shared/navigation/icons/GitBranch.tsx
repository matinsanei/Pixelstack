import { GitBranch } from "@phosphor-icons/react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function IdeaGraphEditorIcon({ className, onClick }: IconProps) {
  return (
    <GitBranch
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
