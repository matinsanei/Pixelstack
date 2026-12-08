import { Chats } from "@/generated-icons";

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function ChatIcon({ className, onClick }: IconProps) {
  return (
    <Chats
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
