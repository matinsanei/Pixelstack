const GraduationCap = (p: any) => (<svg xmlns="http://www.w3.org/2000/svg" width={p.size || 24} height={p.size || 24} viewBox="0 0 256 256" fill="currentColor" className={p.className} aria-hidden><path d="M239.06,92a8.07,8.07,0,0,0-5.73-6L133.4,51.87a8,8,0,0,0-4.8,0L22.67,86a8,8,0,0,0,0,15ZM128.27,67l82,31-50,18.91V140a8,8,0,0,0,13.68,5.65c8.95-8.94,22.25-10.74,27-11.4A8,8,0,0,0,208,126.34V97.87Z" /></svg>);

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function MentorshipIcon({ className, onClick }: IconProps) {
  return (
    <GraduationCap
      className={`h-5 w-5 ${className ?? ""}`}
      weight="light"
      onClick={onClick}
    />
  );
}
