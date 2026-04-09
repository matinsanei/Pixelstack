// src/app/(dashboard)/ideas/new/_components/StepIndicator.tsx

interface Step {
  id: number;
  label: string;
  icon: string;
}

const STEPS: Step[] = [
  { id: 1, label: 'Basic Info',   icon: '📝' },
  { id: 2, label: 'Details',     icon: '📋' },
  { id: 3, label: 'AI Analysis', icon: '✨' },
  { id: 4, label: 'Preview',     icon: '👁️'  },
];

interface StepIndicatorProps {
  current: number;
  completed: number[];
}

export function StepIndicator({ current, completed }: StepIndicatorProps) {
  // رنگ‌های تم جدید
  const theme = {
    background: '#0c0c0e', // Dark background for the main layout
    sidebarBg: '#141419',  // Very dark gray for sidebar/nav backgrounds
    textPrimary: '#e5e7eb', // gray-300
    textMuted: '#9ca3af',   // gray-400
    textSecondary: '#6b7280', // gray-500
    textDisabled: '#4b5563', // gray-600
    accentDone: '#f59e0b',   // Amber-500 (or could be purple like '#a855f7' - purple-600)
    accentActive: '#f59e0b', // Amber-500 (or could be purple)
    accentActiveBg: '#27272a', // gray-800 for active step background
    connectorDone: '#f59e0b', // Amber-500 connector
    connectorPending: '#374151', // gray-700 connector
    dotBgLocked: '#1f2937', // gray-800 for locked dot background
    dotBorderLocked: '#374151', // gray-700 for locked dot border
    dotTextLocked: '#6b7280', // gray-500 for locked dot text
  };

  return (
    // Overall container background set to theme.background, but not strictly needed if parent handles it
    <div className="flex items-center gap-0" style={{ colorScheme: 'dark' }}>
      {STEPS.map((step, idx) => {
        const isDone    = completed.includes(step.id);
        const isActive  = current === step.id;
        // Check if the current step is locked (not done, not active, and comes after the current step)
        const isLocked  = !isDone && !isActive && current < step.id; 

        // Base classes for the dot container
        const dotContainerClasses = `
          flex flex-col items-center gap-1
          ${isLocked ? 'opacity-50' : ''}
        `;

        // Classes for the dot itself (the circle with icon/check)
        let dotClasses = `
          w-9 h-9 rounded-full flex items-center justify-center text-sm border-2 transition-all duration-300 ease-in-out
        `;
        let dotTextContent = step.icon;

        if (isDone) {
          dotClasses += ` bg-[${theme.accentDone}] border-[${theme.accentDone}] text-white`;
          dotTextContent = '✓';
        } else if (isActive) {
          // Active state, slightly larger, different border/bg
          dotClasses += ` bg-[${theme.accentActiveBg}] border-[${theme.accentActive}] text-[${theme.accentActive}] scale-110`;
        } else if (isLocked) {
          // Locked/future state
          dotClasses += ` bg-[${theme.dotBgLocked}] border-[${theme.dotBorderLocked}] text-[${theme.dotTextLocked}]`;
        } else {
           // Default uncompleted, non-active state (should ideally not be reached if logic is sound)
           dotClasses += ` bg-[${theme.dotBgLocked}] border-[${theme.dotBorderLocked}] text-[${theme.dotTextLocked}]`;
        }

        // Classes for the step label span
        let labelClasses = `text-xs font-medium hidden sm:block transition-colors duration-300 ease-in-out `;
        if (isActive) {
          labelClasses += `text-[${theme.accentActive}]`;
        } else if (isDone) {
          labelClasses += `text-[${theme.textPrimary}]`; // Gray-300 for completed steps
        } else {
          labelClasses += `text-[${theme.textDisabled}]`; // Gray-600 for future/locked steps
        }

        // Classes for the connector line
        const connectorClasses = `
          w-12 h-px mx-2 transition-colors duration-300 ease-in-out
          ${completed.includes(step.id) ? `bg-[${theme.connectorDone}]` : `bg-[${theme.connectorPending}]`}
        `;

        return (
          <div key={step.id} className="flex items-center">
            {/* Dot */}
            <div className={dotContainerClasses}>
              <div className={dotClasses}>
                {dotTextContent}
              </div>
              <span className={labelClasses}>
                {step.label}
              </span>
            </div>

            {/* Connector */}
            {idx < STEPS.length - 1 && (
              <div className={connectorClasses} />
            )}
          </div>
        );
      })}
    </div>
  );
}
