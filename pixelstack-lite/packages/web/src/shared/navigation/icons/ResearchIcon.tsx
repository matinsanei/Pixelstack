const Search = (p: any) => (<svg xmlns="http://www.w3.org/2000/svg" width={p.size || 24} height={p.size || 24} viewBox="0 0 256 256" fill="currentColor" className={p.className} aria-hidden><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z" /></svg>);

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
