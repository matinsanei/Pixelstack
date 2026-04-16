// app/platform/workspace/_components/WorkspaceIcon.tsx
import {
  FlaskConical, BarChart2, Code2, Lightbulb, Rocket,
  Target, Layers, Zap, Globe, Shield,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ElementType> = {
  flask:     FlaskConical,
  chart:     BarChart2,
  code:      Code2,
  lightbulb: Lightbulb,
  rocket:    Rocket,
  target:    Target,
  layers:    Layers,
  zap:       Zap,
  globe:     Globe,
  shield:    Shield,
};

interface WorkspaceIconProps {
  icon: string;
  color: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: { wrapper: 'w-8 h-8',   icon: 16 },
  md: { wrapper: 'w-10 h-10', icon: 20 },
  lg: { wrapper: 'w-12 h-12', icon: 24 },
  xl: { wrapper: 'w-16 h-16', icon: 32 },
};

export function WorkspaceIcon({ icon, color, size = 'md' }: WorkspaceIconProps) {
  const Icon = ICON_MAP[icon] ?? Lightbulb;
  const s = SIZE_MAP[size];

  return (
    <div
      className={`${s.wrapper} rounded-xl flex items-center justify-center flex-shrink-0`}
      style={{ backgroundColor: `${color}20`, border: `1px solid ${color}40` }}
    >
      <Icon size={s.icon} style={{ color }} />
    </div>
  );
}
