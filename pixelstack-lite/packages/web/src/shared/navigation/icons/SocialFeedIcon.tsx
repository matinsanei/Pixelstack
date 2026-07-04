import { Newspaper } from "@phosphor-icons/react";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function SocialFeedIcon({ className, onClick }: IconProps) {
  return (
    <Newspaper
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
