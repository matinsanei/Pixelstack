import { MagnifyingGlass as Search } from "@/generated-icons";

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
