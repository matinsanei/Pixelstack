import { MagnifyingGlass as Search } from "@phosphor-icons/react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function ResearchIcon({ className, onClick }: IconProps) {
  return (
    <Search
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
