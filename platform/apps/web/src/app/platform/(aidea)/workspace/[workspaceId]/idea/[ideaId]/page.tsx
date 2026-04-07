'use client';

import { useParams } from 'next/navigation';
import {
  Lightbulb,
  Star,
  MessageSquare,
  Clock,
  Tag,
  User,
  MoreHorizontal,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Plus,
  Send,
  History,
  Activity,
} from 'lucide-react';
import { useState } from 'react';

export default function IdeaDetailPage() {
  const params = useParams();
  const workspaceId = params.workspaceId;
  const ideaId = params.ideaId;

  const [activeTab, setActiveTab] = useState('overview');
  const [comment, setComment] = useState('');

  const idea = {
    id: ideaId,
    title: 'AI-Powered Code Review Assistant',
    description:
      'An advanced automated code review assistant using GPT-based agents that analyze code, suggest improvements, detect vulnerabilities, and optimize performance.',
    status: 'In Progress',
    priority: 'High',
    author: { name: 'Sarah Chen', avatar: '👩‍💻' },
    createdAt: '3 days ago',
    updatedAt: '2 hours ago',
    tags: ['AI', 'Automation', 'Developer Tools', 'GPT'],
  };

  const comments = [
    {
      id: 1,
      user: 'John Doe',
      avatar: '👨‍💻',
      content: 'This idea has huge potential! We should prototype a plugin for VSCode first.',
      time: '1 hour ago',
    },
    {
      id: 2,
      user: 'Maria Garcia',
      avatar: '👩‍🔬',
      content: 'I can work on the model evaluation part if needed.',
      time: '3 hours ago',
    },
  ];

  const versions = [
    {
      id: 'v1.1',
      title: 'Improved Prompting System',
      description: 'Enhanced chain-of-thought prompting and better code linting suggestions.',
      createdAt: '1 day ago',
    },
    {
      id: 'v1.0',
      title: 'Initial Idea Draft',
      description: 'Basic concept created and added to workspace.',
      createdAt: '3 days ago',
    },
  ];

  const activity = [
    {
      type: 'comment',
      text: 'John Doe commented on this idea',
      time: '1 hour ago',
    },
    {
      type: 'update',
      text: 'Idea status changed to In Progress',
      time: '1 day ago',
    },
    {
      type: 'create',
      text: 'Idea created by Sarah Chen',
      time: '3 days ago',
    },
  ];

const getStatusColor = (s: string) => {
  if (s === 'In Progress') return 'bg-blue-100 text-blue-700';
  if (s === 'Completed') return 'bg-green-100 text-green-700';
  return 'bg-gray-100 text-gray-700';
};

const getPriorityColor = (p: string) => {
  if (p === 'High') return 'text-red-600';
  if (p === 'Medium') return 'text-yellow-600';
  return 'text-green-600';
};


  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                <Lightbulb className="w-6 h-6 text-yellow-500" />
                {idea.title}
              </h1>

              <div className="flex flex-wrap items-center gap-4">
                <span
                  className={`px-3 py-1 text-xs font-medium rounded-full ${getStatusColor(
                    idea.status
                  )}`}
                >
                  {idea.status}
                </span>

                <span className={`text-sm font-medium ${getPriorityColor(idea.priority)}`}>
                  {idea.priority} Priority
                </span>

                <span className="flex items-center gap-1 text-sm text-gray-600">
                  <Clock className="w-4 h-4" />
                  Updated {idea.updatedAt}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="p-2 rounded-lg hover:bg-gray-50 text-gray-600">
                <Star className="w-5 h-5" />
              </button>

              <button className="p-2 rounded-lg hover:bg-gray-50 text-gray-600">
                <Edit className="w-5 h-5" />
              </button>

              <button className="p-2 rounded-lg hover:bg-red-50 text-red-600">
                <Trash2 className="w-5 h-5" />
              </button>

              <button className="p-2 rounded-lg hover:bg-gray-50 text-gray-600">
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-6 mt-6 border-b border-gray-200">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'discussion', label: 'Discussion' },
              { id: 'versions', label: 'Versions' },
              { id: 'activity', label: 'Activity' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-sm font-medium ${
                  activeTab === tab.id
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Content */}
          <div className="lg:col-span-2 space-y-6">
            {activeTab === 'overview' && (
              <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">Description</h2>
                <p className="text-gray-700 leading-relaxed">{idea.description}</p>
              </div>
            )}

            {activeTab === 'discussion' && (
              <div className="bg-white border border-gray-200 rounded-lg">
                <div className="p-6 space-y-6">
                  {comments.map((c) => (
                    <div key={c.id} className="flex gap-4">
                      <div className="text-2xl">{c.avatar}</div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-gray-900">{c.user}</span>
                          <span className="text-xs text-gray-500">{c.time}</span>
                        </div>
                        <p className="text-sm text-gray-700">{c.content}</p>
                      </div>
                    </div>
                  ))}

                  {/* Add new comment */}
                  <div className="flex gap-3 pt-4 border-t border-gray-200">
                    <input
                      type="text"
                      placeholder="Write a comment..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="flex-1 px-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'versions' && (
              <div className="space-y-3">
                {versions.map((v) => (
                  <div
                    key={v.id}
                    className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-gray-900">
                        {v.id}: {v.title}
                      </h3>
                      <span className="text-xs text-gray-500">{v.createdAt}</span>
                    </div>
                    <p className="text-sm text-gray-700 mt-2">{v.description}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="space-y-4">
                {activity.map((a, i) => (
                  <div key={i} className="bg-white border border-gray-200 rounded-lg p-4">
                    <p className="text-sm text-gray-800">{a.text}</p>
                    <span className="text-xs text-gray-500">{a.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Author */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Created By</h3>
              <div className="flex items-center gap-3">
                <div className="text-2xl">{idea.author.avatar}</div>
                <div>
                  <div className="font-medium">{idea.author.name}</div>
                  <div className="text-xs text-gray-500">{idea.createdAt}</div>
                </div>
              </div>
            </div>

            {/* Tags */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {idea.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 text-xs bg-gray-100 text-gray-600 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Metadata</h3>

              <div className="text-sm text-gray-700 space-y-2">
                <div className="flex justify-between">
                  <span>Status</span>
                  <span className={`font-medium ${getStatusColor(idea.status)}`}>
                    {idea.status}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Priority</span>
                  <span className={getPriorityColor(idea.priority)}>{idea.priority}</span>
                </div>

                <div className="flex justify-between">
                  <span>Created</span>
                  <span>{idea.createdAt}</span>
                </div>

                <div className="flex justify-between">
                  <span>Last Updated</span>
                  <span>{idea.updatedAt}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
