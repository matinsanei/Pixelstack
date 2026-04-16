// app/platform/workspace/_components/MemberAvatar.tsx

// Defines the props for the MemberAvatar component.
interface MemberAvatarProps {
  name: string; // The full name of the member.
  avatar: string | null; // URL of the avatar image, or null if no avatar is provided.
  size?: 'xs' | 'sm' | 'md' | 'lg'; // Size of the avatar. Defaults to 'md'.
  status?: 'online' | 'away' | 'offline'; // Online status of the member.
  showStatus?: boolean; // Whether to display the status dot. Defaults to false.
}

// Maps avatar size to Tailwind CSS classes for width, height, and text size.
const SIZE_MAP = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

// Maps status to Tailwind CSS classes for the status dot background color.
// Using the dark theme colors with potential accents.
const STATUS_DOT: Record<string, string> = {
  online:  'bg-emerald-400', // Green for online
  away:    'bg-amber-400',   // Amber for away
  offline: 'bg-gray-600',    // Gray for offline (darker gray)
};

// MemberAvatar component displays a user's avatar or initials, with an optional status indicator.
export function MemberAvatar({ name, avatar, size = 'md', status, showStatus = false }: MemberAvatarProps) {
  // Generates initials from the name (e.g., "John Doe" -> "JD").
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  // Container for the avatar and status dot.
  return (
    <div className="relative inline-flex flex-shrink-0">
      {/* Avatar Image or Initials Placeholder */}
      {avatar ? (
        // Displays the image if an avatar URL is provided.
        // Using dark theme colors for the border and placeholder background.
        <img src={avatar} alt={name} className={`${SIZE_MAP[size]} rounded-full object-cover border border-white/10`} />
      ) : (
        // Displays initials in a colored circle if no avatar is provided.
        // Using dark theme background and text colors.
        <div className={`${SIZE_MAP[size]} rounded-full bg-[#141419] border border-gray-700 flex items-center justify-center font-medium text-gray-300`}>
          {initials}
        </div>
      )}

      {/* Status Dot - displayed only if showStatus is true and status is provided. */}
      {showStatus && status && (
        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#0c0c0e] ${STATUS_DOT[status]}`} />
      )}
    </div>
  );
}
