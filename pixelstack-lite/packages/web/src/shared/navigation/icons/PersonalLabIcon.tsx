const Flask = (p: any) => (<svg xmlns="http://www.w3.org/2000/svg" width={p.size || 24} height={p.size || 24} viewBox="0 0 256 256" fill="currentColor" className={p.className} aria-hidden><path d="M211.89,178.68,144,79.52V40h8a8,8,0,0,0,0-16H104a8,8,0,0,0,0,16h8V79.52l-67.89,99.16A24,24,0,0,0,63.89,216H192.11a24,24,0,0,0,19.78-37.32ZM192.11,200H63.89a8,8,0,0,1-6.59-12.44L121.28,94.1,198.7,200Z" /></svg>);

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function PersonalLabIcon({ className, onClick }: IconProps) {
  return (
    <Flask
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
