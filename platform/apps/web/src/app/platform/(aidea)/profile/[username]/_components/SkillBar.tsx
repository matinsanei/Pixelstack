// profile/_components/SkillBar.tsx
'use client';

interface SkillBarProps {
  skill: {
    name: string;
    level: number;
    endorsements: number;
  };
}

export function SkillBar({ skill }: SkillBarProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-300 font-medium">{skill.name}</span>
        <span className="text-xs text-gray-500">{skill.endorsements} endorsements</span>
      </div>
      <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-500 to-violet-400 rounded-full transition-all duration-700"
          style={{ width: `${skill.level}%` }}
        />
      </div>
    </div>
  );
}
