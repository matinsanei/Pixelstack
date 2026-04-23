// app/platform/(aidea)/chat/@modal/(.)profile/[userId]/page.tsx
'use client';

import { useRouter } from 'next/navigation';
import { Dialog } from '@headlessui/react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

// Mock user data fetch – replace with real API
const fetchUserProfile = async (userId: string) => {
  return {
    id: userId,
    name: userId === 'currentUser' ? 'You' : `User ${userId.slice(-4)}`,
    avatar: '',
    bio: 'AI researcher and builder',
    reputation: 1240,
    expertise: ['AI', 'Web3', 'Product'],
  };
};

export default function ProfileModal({ params }: { params: { userId: string } }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserProfile(params.userId).then((data) => {
      setUser(data);
      setLoading(false);
    });
  }, [params.userId]);

  const onClose = () => {
    router.back();
  };

  return (
    <Dialog open={true} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/70" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-md w-full bg-surface rounded-2xl shadow-xl border border-border overflow-hidden">
          <div className="flex justify-between items-center p-4 border-b border-border">
            <Dialog.Title className="text-lg font-semibold text-white">Profile</Dialog.Title>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-800">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6">
            {loading ? (
              <div className="animate-pulse space-y-3">
                <div className="w-20 h-20 rounded-full bg-gray-700 mx-auto" />
                <div className="h-4 bg-gray-700 rounded w-1/2 mx-auto" />
              </div>
            ) : (
              <div className="text-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent mx-auto flex items-center justify-center text-white text-3xl font-bold">
                  {user.name.charAt(0)}
                </div>
                <h3 className="mt-3 text-xl font-semibold text-white">{user.name}</h3>
                <p className="text-gray-400 text-sm mt-1">{user.bio}</p>
                <div className="mt-4 flex justify-center gap-4">
                  <div>
                    <div className="text-2xl font-bold text-primary">{user.reputation}</div>
                    <div className="text-xs text-gray-400">Reputation</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {user.expertise.map((tag: string) => (
                    <span key={tag} className="px-2 py-1 bg-gray-800 rounded-full text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-6 flex gap-3">
                  <button className="flex-1 bg-primary py-2 rounded-lg text-white hover:bg-primary/80">
                    Message
                  </button>
                  <button className="flex-1 border border-border py-2 rounded-lg hover:bg-gray-800">
                    Follow
                  </button>
                </div>
              </div>
            )}
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}