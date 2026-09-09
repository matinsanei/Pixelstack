const GitBranch = (p: any) => (<svg xmlns="http://www.w3.org/2000/svg" width={p.size || 24} height={p.size || 24} viewBox="0 0 256 256" fill="currentColor" className={p.className} aria-hidden><path d="M224,72a32,32,0,0,1-58.46,17.91A63.8,63.8,0,0,0,121,126.17l-17,21.26a48,48,0,1,1-16-114.61A32,32,0,1,1,120,72a8,8,0,0,1-16,0,16,16,0,1,0-16,16,48.06,48.06,0,0,1,15.77,2.69A32,32,0,0,1,72,120v16a16,16,0,1,0,32,0V120a8,8,0,0,1,16,0v2.79l20.45-25.56A79.79,79.79,0,0,1,192,57.17,32,32,0,1,1,224,72Z" /></svg>);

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
