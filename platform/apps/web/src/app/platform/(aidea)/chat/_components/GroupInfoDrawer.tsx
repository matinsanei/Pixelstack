// _components/GroupInfoDrawer.tsx
'use client';

import { Fragment, useState } from 'react';
import { Dialog, Transition, Menu } from '@headlessui/react';
import { X, UserPlus, MoreVertical, Crown, Shield, UserMinus } from 'lucide-react';
import { Conversation, ParticipantRole } from '../_types/conversation.types';
import { useChatStore } from '../_store/chatStore';
import Image from 'next/image';
import clsx from 'clsx';

interface GroupInfoDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: Conversation | null;
}

export function GroupInfoDrawer({ isOpen, onClose, conversation }: GroupInfoDrawerProps) {
  const [groupName, setGroupName] = useState(conversation?.name || '');
  const { updateConversation } = useChatStore();

  if (!conversation || conversation.type === 'dm') return null;

  const currentUserRole = conversation.participants.find((p) => p.userId === 'currentUser')?.role || 'member';
  const isAdmin = currentUserRole === 'admin' || currentUserRole === 'owner';
  const isOwner = currentUserRole === 'owner';

  const handleSaveName = () => {
    if (groupName.trim()) {
      updateConversation(conversation.id, { name: groupName });
    }
    // TODO: API call
  };

  const getRoleIcon = (role: ParticipantRole) => {
    switch (role) {
      case 'owner': return <Crown className="w-4 h-4 text-yellow-500" />;
      case 'admin': return <Shield className="w-4 h-4 text-blue-400" />;
      default: return null;
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-y-0 right-0 flex max-w-full">
          <Transition.Child
            as={Fragment}
            enter="transform transition ease-out duration-300"
            enterFrom="translate-x-full"
            enterTo="translate-x-0"
            leave="transform transition ease-in duration-200"
            leaveFrom="translate-x-0"
            leaveTo="translate-x-full"
          >
            <Dialog.Panel className="w-screen max-w-md bg-surface shadow-xl flex flex-col h-full">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <Dialog.Title className="text-lg font-semibold text-white">Group Info</Dialog.Title>
                <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Avatar and name */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-3xl font-bold">
                    {conversation.name?.charAt(0) || 'G'}
                  </div>
                  {isAdmin ? (
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="bg-gray-800 border border-border rounded-lg px-3 py-2 text-white text-center"
                      />
                      <button onClick={handleSaveName} className="text-primary text-sm">Save</button>
                    </div>
                  ) : (
                    <h3 className="text-xl font-medium">{conversation.name}</h3>
                  )}
                </div>

                {/* Members list */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium text-white">Members ({conversation.participants.length})</h4>
                    {isAdmin && (
                      <button className="text-primary text-sm flex items-center gap-1">
                        <UserPlus className="w-4 h-4" /> Add
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {conversation.participants.map((p) => (
                      <div key={p.userId} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-800/50">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center">
                            {p.userId.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-1">
                              <span>{p.userId === 'currentUser' ? 'You' : p.userId}</span>
                              {getRoleIcon(p.role)}
                            </div>
                            {p.role === 'owner' && <span className="text-xs text-gray-400">Owner</span>}
                          </div>
                        </div>
                        {isAdmin && p.userId !== 'currentUser' && (
                          <Menu as="div" className="relative">
                            <Menu.Button className="p-1 rounded-full hover:bg-gray-700">
                              <MoreVertical className="w-4 h-4" />
                            </Menu.Button>
                            <Menu.Items className="absolute right-0 mt-2 w-36 bg-surface border border-border rounded-md shadow-lg z-10">
                              {!isOwner && p.role !== 'owner' && (
                                <>
                                  <Menu.Item>
                                    {({ active }) => (
                                      <button className={clsx('w-full text-left px-3 py-1.5 text-sm', active && 'bg-gray-800')}>
                                        Make admin
                                      </button>
                                    )}
                                  </Menu.Item>
                                  <Menu.Item>
                                    {({ active }) => (
                                      <button className={clsx('w-full text-left px-3 py-1.5 text-sm text-red-400', active && 'bg-gray-800')}>
                                        Remove
                                      </button>
                                    )}
                                  </Menu.Item>
                                </>
                              )}
                              {isOwner && p.role !== 'owner' && (
                                <Menu.Item>
                                  {({ active }) => (
                                    <button className={clsx('w-full text-left px-3 py-1.5 text-sm', active && 'bg-gray-800')}>
                                      Transfer ownership
                                    </button>
                                  )}
                                </Menu.Item>
                              )}
                            </Menu.Items>
                          </Menu>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Danger zone */}
                <div className="pt-4 border-t border-border">
                  <button className="text-red-400 text-sm flex items-center gap-1">
                    <UserMinus className="w-4 h-4" /> Leave group
                  </button>
                  {isOwner && (
                    <button className="text-red-400 text-sm flex items-center gap-1 mt-2">
                      Delete group
                    </button>
                  )}
                </div>
              </div>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}