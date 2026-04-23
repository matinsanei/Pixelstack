//
// app/tasks/page.tsx
// Aidea - Tasks Management Page
//
// Displays a list of tasks with their status, priority, and other details.
// This file demonstrates the correct usage of UI components like Card and Badge.
//
// Created by Gemini on 2026/04/23.
// Copyright © 2026 Aidea Inc. All rights reserved.
//

import { Card } from '../_components/ui/card';
import { Button } from '../_components/ui/button';
import { Badge } from '../_components/ui/badge';
import { Avatar } from '../_components/ui/avatar';

export default function TasksPage() {
  // Mock data for demonstration purposes
  const tasks = [
    { title: 'Design new landing page', priority: 'high', status: 'in-progress' },
    { title: 'Fix authentication bug', priority: 'urgent', status: 'todo' },
    { title: 'Update documentation', priority: 'medium', status: 'in-progress' },
    { title: 'Code review for PR #123', priority: 'high', status: 'todo' },
    { title: 'Deploy to production', priority: 'medium', status: 'done' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Tasks</h1>
          <p className="text-slate-400">Track and manage team tasks</p>
        </div>
        <Button>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Task
        </Button>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {tasks.map((task, i) => (
          <Card key={i} className="p-4 hover:border-slate-700 transition-colors">
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={task.status === 'done'}
                className="w-5 h-5 rounded border-slate-700 bg-slate-900 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-950"
                readOnly
              />
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className={`font-medium ${task.status === 'done' ? 'text-slate-500 line-through' : 'text-white'}`}>
                    {task.title}
                  </h3>
                  <Badge
                    variant={
                      task.priority === 'urgent'
                        ? 'danger'
                        : task.priority === 'high'
                        ? 'warning'
                        : 'default'
                    }
                  >
                    {task.priority}
                  </Badge>
                  {/*
                    :FIXME: Changed 'primary' to 'default' as 'primary' is not a valid variant.
                    'default' is a suitable choice for 'todo' and 'in-progress' statuses.
                  */}
                  <Badge variant={task.status === 'done' ? 'success' : 'default'}>
                    {task.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-sm text-slate-400">
                  <span>Due: Tomorrow</span>
                  <span>•</span>
                  <div className="flex items-center gap-2">
                    <Avatar src="" alt="Assignee" size="sm" />
                    <span>John Doe</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
