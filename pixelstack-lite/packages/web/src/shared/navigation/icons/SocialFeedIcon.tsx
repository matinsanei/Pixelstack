const Newspaper = (p: any) => (<svg xmlns="http://www.w3.org/2000/svg" width={p.size || 24} height={p.size || 24} viewBox="0 0 256 256" fill="currentColor" className={p.className} aria-hidden><path d="M224,72v96a32,32,0,0,1-32,32H56a32,32,0,0,1-32-32V72A32,32,0,0,1,56,40H192A32,32,0,0,1,224,72ZM192,56H56A16,16,0,0,0,40,72v96a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V72A16,16,0,0,0,192,56ZM176,88a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,88Zm0,32a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,120Zm-48,32a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h32A8,8,0,0,1,128,152Z" /></svg>);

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
