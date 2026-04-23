// app/platform/(aidea)/collaboration/boards/page.tsx
'use client';

import { useState } from 'react';
import { Plus, Search, Filter, Grid3x3, List, Users, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { Badge } from '../_components/ui/badge';
import { Button } from '../_components/ui/button';
import { Card } from '../_components/ui/card';

// Mock data for boards
const mockBoards = [
  {
    id: '1',
    name: 'Product Launch Q2',
    description: 'Planning and execution for Q2 product release',
    taskCount: 24,
    completedCount: 12,
    memberCount: 8,
    lastActive: '2025-04-20',
    color: '#7C5CFF',
  },
  {
    id: '2',
    name: 'AI Research',
    description: 'Exploring new AI models and integrations',
    taskCount: 18,
    completedCount: 5,
    memberCount: 5,
    lastActive: '2025-04-21',
    color: '#00E5A8',
  },
  {
    id: '3',
    name: 'Marketing Campaign',
    description: 'Social media and content strategy',
    taskCount: 12,
    completedCount: 9,
    memberCount: 4,
    lastActive: '2025-04-19',
    color: '#FF6B6B',
  },
];

export default function BoardsPage() {
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBoards = mockBoards.filter(board =>
    board.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-border bg-surface/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-white">Boards</h1>
            <p className="text-sm text-gray-400 mt-1">
              Manage your team's projects and tasks
            </p>
          </div>
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Create Board
          </Button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between mt-4">
          <div className="relative w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search boards..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-800/50 border border-border rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setView('grid')}
              className={`p-2 rounded-lg transition-colors ${
                view === 'grid' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:bg-gray-800'
              }`}
            >
              <Grid3x3 className="w-5 h-5" />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-2 rounded-lg transition-colors ${
                view === 'list' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:bg-gray-800'
              }`}
            >
              <List className="w-5 h-5" />
            </button>
            <button className="p-2 rounded-lg text-gray-400 hover:bg-gray-800">
              <Filter className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Board list - grid view */}
      <div className="flex-1 overflow-y-auto p-6">
        {view === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredBoards.map((board) => (
              <Card
                key={board.id}
                className="group cursor-pointer hover:border-primary/50 transition-all duration-200 hover:-translate-y-1"
              >
                <div className="p-5">
                  {/* Board header */}
                  <div className="flex items-start justify-between">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${board.color}20` }}
                    >
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: board.color }} />
                    </div>
                    <button className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-gray-800">
                      <MoreHorizontal className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>

                  {/* Board info */}
                  <h3 className="text-white font-semibold mt-3">{board.name}</h3>
                  <p className="text-gray-400 text-sm mt-1 line-clamp-2">{board.description}</p>

                  {/* Progress */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <span>Progress</span>
                      <span>{Math.round((board.completedCount / board.taskCount) * 100)}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full transition-all duration-300"
                        style={{
                          width: `${(board.completedCount / board.taskCount) * 100}%`,
                          backgroundColor: board.color,
                        }}
                      />
                    </div>
                  </div>

                  {/* Meta info */}
                  <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border">
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{board.completedCount}/{board.taskCount}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <Users className="w-3.5 h-3.5" />
                      <span>{board.memberCount}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{new Date(board.lastActive).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          // List view
          <div className="space-y-2">
            {filteredBoards.map((board) => (
              <Card key={board.id} className="p-4 hover:border-primary/50 transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${board.color}20` }}
                    >
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: board.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-white font-semibold">{board.name}</h3>
                      <p className="text-gray-400 text-sm truncate">{board.description}</p>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-sm text-gray-400">
                        {board.completedCount}/{board.taskCount} tasks
                      </div>
                      <div className="w-32">
                        <div className="w-full bg-gray-700 rounded-full h-1.5">
                          <div
                            className="h-1.5 rounded-full"
                            style={{
                              width: `${(board.completedCount / board.taskCount) * 100}%`,
                              backgroundColor: board.color,
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-gray-400">
                        <Users className="w-4 h-4" />
                        <span className="text-sm">{board.memberCount}</span>
                      </div>
                      <Button variant="ghost" size="sm">
                        Open
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {filteredBoards.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Grid3x3 className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg">No boards found</p>
            <p className="text-sm mt-1">Create your first board to get started</p>
            <Button className="mt-4 gap-2">
              <Plus className="w-4 h-4" />
              Create Board
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// Missing import
import { MoreHorizontal } from 'lucide-react';