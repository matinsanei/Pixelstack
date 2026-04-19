'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
// Using provided icons, assuming they are available or using placeholders
// import { ArrowLeft, User, Lightbulb, Users, Star } from 'lucide-react';

// Placeholder for lucide-react icons if not available
const ArrowLeft = ({ size, className }: { size?: number, className?: string }) => <svg width={size || 15} height={size || 15} fill="none" stroke="currentColor" strokeWidth="1.8" className={className}><path d="M12 5l-7 7 7 7M5 12h14"></path></svg>;
const User = ({ size, className }: { size?: number, className?: string }) => <svg width={size || 15} height={size || 15} fill="none" stroke="currentColor" strokeWidth="1.8" className={className}><path d="M6 18a6 6 0 1012 0v-3a6 6 0 00-6-6H6v3z"></path><circle cx="9" cy="5" r="4"></circle></svg>;
const Lightbulb = ({ size, className }: { size?: number, className?: string }) => <svg width={size || 15} height={size || 15} fill="none" stroke="currentColor" strokeWidth="1.8" className={className}><path d="M9 18a3 3 0 003-3h-6a3 3 0 003 3zM9 6a3 3 0 013-3h.001a3 3 0 013 3m-6 3v2"></path></svg>;
const Users = ({ size, className }: { size?: number, className?: string }) => <svg width={size || 15} height={size || 15} fill="none" stroke="currentColor" strokeWidth="1.8" className={className}><path d="M10 6a6 6 0 100 12 6 6 0 000-12zM5 19h10"></path></svg>;
const Star = ({ size, className }: { size?: number, className?: string }) => <svg width={size || 15} height={size || 15} fill="none" stroke="currentColor" strokeWidth="1.8" className={className}><path d="M12 1.5l2.76 5.61L21 7.75l-4.12 4.04 0.97 5.79-4.9-3.07-4.9 3.07 0.97-5.79-4.12-4.04 5.53-0.61L12 1.5z"></path></svg>;


// Assuming MOCK_PROFILE_USER is defined elsewhere and contains properties like:
// name, username, avatar, status ('online' | 'away' | 'offline'), isVerified, role, isFollowing
const MOCK_PROFILE_USER = {
  name: 'Matin Sanei',
  username: 'Matin',
  avatar: null, // Using dicebear if null
  status: 'online',
  isVerified: true,
  role: 'Developer',
  isFollowing: true,
};

const NAV_ITEMS = [
  { label: 'Overview', href: '', icon: User },
  { label: 'Ideas', href: '/ideas', icon: Lightbulb },
  { label: 'Connections', href: '/connections', icon: Users },
  { label: 'Reputation', href: '/reputation', icon: Star },
];

export default function ProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: any; // 🚨 فقط راه موقتی
}) {
  const pathname = usePathname();
  const user = MOCK_PROFILE_USER;
  const base = `/profile/${params.username}`;
  
  return (
    // Main background is dark gray (gray-950)
    <div className="min-h-screen bg-[#0c0c0e] text-white">

      {/* Cover section with gradient and radial background */}
      <div className="relative h-48 bg-gradient-to-br from-violet-900/40 via-[#141419] to-[#0c0c0e] border-b border-gray-800">
        {/* Radial gradient overlay for depth */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-violet-800/20 via-transparent to-transparent" />
        
        {/* Back to Community link */}
        <div className="absolute top-4 left-6">
          <Link
            href="/community/members"
            // Styling for the back link: semi-transparent dark background, subtle border
            className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors bg-gray-900/60 backdrop-blur px-3 py-1.5 rounded-lg border border-gray-800"
          >
            <ArrowLeft size={14} />
            Community
          </Link>
        </div>
      </div>

      {/* Profile Header Section */}
      <div className="max-w-7xl mx-auto px-6">
        {/* Profile picture and name alignment */}
        <div className="flex items-end justify-between -mt-12 mb-6">
          <div className="flex items-end gap-4">
            {/* Profile Picture */}
            <div className="relative">
              <img
                src={user.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${user.name}&backgroundColor=6d28d9&textColor=ffffff`}
                alt={user.name}
                // Styling for avatar: size, rounded corners, border, and shadow
                className="w-24 h-24 rounded-2xl border-4 border-[#0c0c0e] shadow-xl"
              />
              {/* Status indicator dot */}
              <span className={`absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full border-2 border-[#0c0c0e] ${
                user.status === 'online' ? 'bg-emerald-400' :
                user.status === 'away' ? 'bg-amber-400' : 'bg-gray-600'
              }`} />
            </div>
            {/* User Info: Name, Verification, Role */}
            <div className="pb-1">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white">{user.name}</h1>
                {/* Verified badge */}
                {user.isVerified && (
                  <span className="text-xs bg-violet-500/20 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded-full">
                    Verified
                  </span>
                )}
              </div>
              {/* Username and Role */}
              <p className="text-sm text-gray-400">@{user.username} · {user.role}</p>
            </div>
          </div>

          {/* Action Buttons: Message and Follow */}
          <div className="pb-1 flex items-center gap-2">
            <button className="px-4 py-2 text-sm border border-gray-700 rounded-lg text-gray-300 hover:border-gray-500 hover:text-white transition-colors">
              Message
            </button>
            <button className="px-4 py-2 text-sm bg-violet-600 hover:bg-violet-500 rounded-lg text-white font-medium transition-colors">
              {user.isFollowing ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-gray-800 mb-8">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const fullHref = `${base}${href}`;
            // Determine if the current path matches the nav item
            const isActive = href === ''
              ? pathname === base || pathname === `${base}/`
              : pathname.startsWith(fullHref);

            return (
              <Link
                key={href}
                href={fullHref}
                // Styling for tabs: active tab has violet underline, inactive are grayed out
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px ${
                  isActive
                    ? 'border-violet-500 text-violet-400'
                    : 'border-transparent text-gray-500 hover:text-gray-300'
                }`}
              >
                <Icon size={15} />
                {label}
              </Link>
            );
          })}
        </div>

        {/* Main content area for children components */}
        {children}
      </div>
    </div>
  );
}
