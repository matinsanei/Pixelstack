// app/(dashboard)/workspace/[workspaceId]/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  TrendingUp,
  Users,
  Lightbulb,
  MessageSquare,
  Star,
  MoreVertical,
  Calendar,
  Tag,
  ExternalLink,
  Plus,
  Filter,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function WorkspacePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const workspaceId = params.workspaceId as string;
  const view = searchParams.get('view') || 'overview';

  const stats = [
    {
      label: 'Total Ideas',
      value: '24',
      change: '+12%',
      trend: 'up',
      icon: Lightbulb,
      color: 'blue',
    },
    {
      label: 'Active Members',
      value: '8',
      change: '+2',
      trend: 'up',
      icon: Users,
      color: 'green',
    },
    {
      label: 'Comments',
      value: '156',
      change: '+28%',
      trend: 'up',
      icon: MessageSquare,
      color: 'purple',
    },
    {
      label: 'Avg. Rating',
      value: '4.2',
      change: '+0.3',
      trend: 'up',
      icon: Star,
      color: 'yellow',
    },
  ];

  const ideas = [
    {
      id: 'idea-1',
      title: 'AI-Powered Code Review Assistant',
      description: 'Automated code review tool using GPT-4 to suggest improvements',
      author: { name: 'Sarah Chen', avatar: '👩‍💻' },
      status: 'In Progress',
      priority: 'High',
      tags: ['AI', 'DevTools', 'Automation'],
      comments: 12,
      likes: 24,
      createdAt: '2 days ago',
      updatedAt: '3 hours ago',
    },
    {
      id: 'idea-2',
      title: 'Decentralized Social Network',
      description: 'Privacy-first social platform built on blockchain',
      author: { name: 'Alex Kumar', avatar: '👨‍💼' },
      status: 'Planning',
      priority: 'Medium',
      tags: ['Blockchain', 'Social', 'Privacy'],
      comments: 8,
      likes: 18,
      createdAt: '5 days ago',
      updatedAt: '1 day ago',
    },
    {
      id: 'idea-3',
      title: 'Smart Home Energy Optimizer',
      description: 'ML-based system to reduce home energy consumption',
      author: { name: 'Maria Garcia', avatar: '👩‍🔬' },
      status: 'Completed',
      priority: 'Low',
      tags: ['IoT', 'ML', 'Sustainability'],
      comments: 15,
      likes: 32,
      createdAt: '1 week ago',
      updatedAt: '2 days ago',
    },
  ];

  const recentActivity = [
    {
      type: 'comment',
      user: 'John Doe',
      action: 'commented on',
      target: 'AI-Powered Code Review',
      time: '5 min ago',
    },
    {
      type: 'idea',
      user: 'Sarah Chen',
      action: 'created',
      target: 'New Idea: Mobile App Redesign',
      time: '1 hour ago',
    },
    {
      type: 'member',
      user: 'Alex Kumar',
      action: 'joined workspace',
      target: '',
      time: '3 hours ago',
    },
    {
      type: 'status',
      user: 'Maria Garcia',
      action: 'changed status to Completed',
      target: 'Smart Home Energy Optimizer',
      time: '1 day ago',
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-700';
      case 'In Progress':
        return 'bg-blue-100 text-blue-700';
      case 'Planning':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'text-red-600';
      case 'Medium':
        return 'text-yellow-600';
      case 'Low':
        return 'text-green-600';
      default:
        return 'text-gray-600';
    }
  };

  if (view !== 'overview') {
    return (
      <div className="p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 capitalize">{view} Ideas</h2>
            <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                <Filter className="w-4 h-4" />
                Filter
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
                <Plus className="w-4 h-4" />
                New Idea
              </button>
            </div>
          </div>

          <div className="grid gap-4">
            {ideas.map((idea) => (
              <Link
                key={idea.id}
                href={`/workspace/${workspaceId}/idea/${idea.id}`}
                className="block bg-white border border-gray-200 rounded-lg p-6 hover:border-blue-300 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">
                      {idea.title}
                    </h3>
                    <p className="text-sm text-gray-600">{idea.description}</p>
                  </div>
                  <button className="p-1 text-gray-400 hover:text-gray-600 rounded">
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-4 mb-4">
                  <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${getStatusColor(idea.status)}`}>
                    {idea.status}
                  </span>
                  <span className={`text-xs font-medium ${getPriorityColor(idea.priority)}`}>
                    {idea.priority} Priority
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  {idea.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between text-sm text-gray-500">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg">{idea.author.avatar}</span>
                      <span>{idea.author.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-4 h-4" />
                      {idea.comments}
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4" />
                      {idea.likes}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    Updated {idea.updatedAt}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 bg-${stat.color}-100 rounded-lg`}>
                  <stat.icon className={`w-5 h-5 text-${stat.color}-600`} />
                </div>
                <span className="flex items-center gap-1 text-sm font-medium text-green-600">
                  <ArrowUpRight className="w-4 h-4" />
                  {stat.change}
                </span>
              </div>
              <div className="text-2xl font-bold text-gray-900 mb-1">{stat.value}</div>
              <div className="text-sm text-gray-600">{stat.label}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Ideas */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Recent Ideas</h2>
              <Link
                href={`/workspace/${workspaceId}?view=ideas`}
                className="text-sm font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                View All
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
            <div className="divide-y divide-gray-200">
              {ideas.slice(0, 3).map((idea) => (
                <Link
                  key={idea.id}
                  href={`/workspace/${workspaceId}/idea/${idea.id}`}
                  className="block p-6 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-gray-900">{idea.title}</h3>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(idea.status)}`}>
                      {idea.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">{idea.description}</p>
                  <div className="flex items-center justify-between text-sm text-gray-500">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        {idea.author.avatar} {idea.author.name}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-4 h-4" />
                        {idea.comments}
                      </span>
                    </div>
                    <span>{idea.updatedAt}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Activity Feed */}
          <div className="bg-white border border-gray-200 rounded-lg">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
            </div>
            <div className="p-6 space-y-4">
              {recentActivity.map((activity, index) => (
                <div key={index} className="flex gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                    {activity.type === 'comment' && <MessageSquare className="w-4 h-4 text-gray-600" />}
                    {activity.type === 'idea' && <Lightbulb className="w-4 h-4 text-gray-600" />}
                    {activity.type === 'member' && <Users className="w-4 h-4 text-gray-600" />}
                    {activity.type === 'status' && <CheckCircle2 className="w-4 h-4 text-gray-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">{activity.user}</span>{' '}
                      <span className="text-gray-600">{activity.action}</span>{' '}
                      {activity.target && (
                        <span className="font-medium">{activity.target}</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
