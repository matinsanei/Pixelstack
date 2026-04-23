'use client';

import { useState } from 'react';
import { Button } from '../ui/button';
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from '../ui/dropdown';

export function QuickActions() {
  const [isCreating, setIsCreating] = useState(false);

  const handleAction = (action: string) => {
    setIsCreating(true);
    console.log(`Creating ${action}...`);
    setTimeout(() => setIsCreating(false), 1000);
  };

  return (
    <div className="flex items-center gap-3">
      <Dropdown>
        <DropdownTrigger>
          <Button disabled={isCreating}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New
          </Button>
        </DropdownTrigger>
        <DropdownContent>
          <DropdownItem onClick={() => handleAction('board')}>
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <span>New Board</span>
            </div>
          </DropdownItem>
          <DropdownItem onClick={() => handleAction('document')}>
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>New Document</span>
            </div>
          </DropdownItem>
          <DropdownItem onClick={() => handleAction('task')}>
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span>New Task</span>
            </div>
          </DropdownItem>
          <DropdownItem onClick={() => handleAction('meeting')}>
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>Schedule Meeting</span>
            </div>
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
    </div>
  );
}
