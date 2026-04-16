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

  // Stats configuration with colors matching the dark theme and accents
  const stats = [
    {
      label: 'Total Ideas',
      value: '24',
      change: '+12%',
      trend: 'up',
      icon: Lightbulb,
      // Using a blue-purple accent color for the stats icon background, adjusted for dark theme
      color: 'purple-600/20', // Matched from previous theme, implies a subtle purple tint
      text_color: 'purple-600', // Text color for the icon
    },
    {
      label: 'Active Members',
      value: '8',
      change: '+2',
      trend: 'up',
      icon: Users,
      // Using a green accent color, adjusted for dark theme contrast
      color: 'green-600/20', // Example: subtle green tint
      text_color: 'green-600',
    },
    {
      label: 'Comments',
      value: '156',
      change: '+28%',
      trend: 'up',
      icon: MessageSquare,
      // Using a purple accent color
      color: 'purple-600/20',
      text_color: 'purple-600',
    },
    {
      label: 'Avg. Rating',
      value: '4.2',
      change: '+0.3',
      trend: 'up',
      icon: Star,
      // Using a yellow accent color, adjusted for dark theme contrast
      color: 'yellow-600/20', // Example: subtle yellow tint
      text_color: 'yellow-600',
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

  // Status colors adjusted for dark background: using lighter text and more prominent backgrounds
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
        // Using a dark purple background with white/light text
        return 'bg-purple-600/30 text-purple-300'; // Adjusted for dark theme
      case 'In Progress':
        // Using a dark blue background with white/light text
        return 'bg-blue-600/30 text-blue-300'; // Adjusted for dark theme
      case 'Planning':
        // Using a dark yellow/orange background with white/light text
        return 'bg-yellow-600/30 text-yellow-300'; // Adjusted for dark theme
      default:
        // Default dark gray background
        return 'bg-gray-600/30 text-gray-300'; // Adjusted for dark theme
    }
  };

  // Priority colors adjusted for dark theme
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        // Using a strong red accent for high priority
        return 'text-red-400'; // Lighter red for better contrast on dark
      case 'Medium':
        // Using a strong yellow accent for medium priority
        return 'text-yellow-400'; // Lighter yellow for better contrast on dark
      case 'Low':
        // Using a strong green accent for low priority
        return 'text-green-400'; // Lighter green for better contrast on dark
      default:
        // Default gray for unknown priorities
        return 'text-gray-400';
    }
  };

  // --- Render logic for different views ---

  // View for specific item lists (e.g., 'ideas')
  if (view !== 'overview') {
    return (
      // Applying dark background to the main content area
      <div className="p-6 bg-[#0c0c0e] text-gray-300 min-h-screen">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-white capitalize">{view} Ideas</h2> {/* White text for headings */}
            <div className="flex items-center gap-3">
              {/* Filter button styled for dark theme */}
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-300 bg-[#141419] border border-white/10 rounded-lg hover:bg-white/5 transition-colors">
                <Filter className="w-4 h-4 text-gray-400" />
                Filter
              </button>
              {/* New Idea button with purple accent */}
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors">
                <Plus className="w-4 h-4" />
                New Idea
              </button>
            </div>
          </div>

          <div className="grid gap-4">
            {ideas.map((idea) => (
              // Idea card styled for dark theme, with subtle hover effects
              <Link
                key={idea.id}
                href={`/workspace/${workspaceId}/idea/${idea.id}`}
                className="block bg-[#141419] border border-white/10 rounded-lg p-6 hover:border-purple-600/50 hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-white mb-1"> {/* White text for idea title */}
                      {idea.title}
                    </h3>
                    <p className="text-sm text-gray-400">{idea.description}</p> {/* Lighter gray for description */}
                  </div>
                  <button className="p-1 text-gray-400 hover:text-gray-300 rounded">
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  {idea.tags.map((tag) => (
                    <span
                      key={tag}
                      // Tag styling with dark background and lighter text
                      className="px-2.5 py-1 text-xs font-medium text-purple-300 bg-purple-600/20 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between text-sm text-gray-400"> {/* Text color for metadata */}
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg">{idea.author.avatar}</span>
                      <span>{idea.author.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-4 h-4 text-gray-500" /> {/* Icon color */}
                      {idea.comments}
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-yellow-400" /> {/* Icon color */}
                      {idea.likes}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4 text-gray-500" /> {/* Icon color */}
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

  // Default overview view
  return (
    // Applying dark background to the main content area
    <div className="p-6 bg-[#0c0c0e] text-gray-300 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => (
            // Stat card styled for dark theme with accent colors
            <div
              key={stat.label}
              className="bg-[#141419] border border-white/10 rounded-lg p-6 hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex items-center justify-between mb-4">
                {/* Icon background using the specified accent color */}
                <div className={`p-2 bg-${stat.color} rounded-lg`}>
                  <stat.icon className={`w-5 h-5 text-${stat.text_color}`} /> {/* Icon color */}
                </div>
                {/* Trend indicator, using green for up trend */}
                <span className="flex items-center gap-1 text-sm font-medium text-green-400"> {/* Lighter green */}
                  <ArrowUpRight className="w-4 h-4" />
                  {stat.change}
                </span>
              </div>
              <div className="text-2xl font-bold text-white mb-1">{stat.value}</div> {/* White text for value */}
              <div className="text-sm text-gray-400">{stat.label}</div> {/* Lighter gray for label */}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Ideas Card */}
          <div className="lg:col-span-2 bg-[#141419] border border-white/10 rounded-lg">
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Recent Ideas</h2> {/* White heading */}
              <Link
                href={`/workspace/${workspaceId}?view=ideas`}
                // Link styled for dark theme with purple accent
                className="text-purple-400 hover:text-purple-300 flex items-center gap-1"
              >
                View All
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
            <div className="divide-y divide-white/10"> {/* Subtle divider */}
              {ideas.slice(0, 3).map((idea) => (
                // Idea link styled for dark theme, with hover effect
                <Link
                  key={idea.id}
                  href={`/workspace/${workspaceId}/idea/${idea.id}`}
                  className="block p-6 hover:bg-white/5 transition-colors duration-200"
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-white">{idea.title}</h3> {/* White title */}
                    {/* Status badge styled for dark theme */}
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(idea.status)}`}>
                      {idea.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400 mb-3">{idea.description}</p> {/* Lighter gray description */}
                  <div className="flex items-center justify-between text-sm text-gray-400"> {/* Metadata text color */}
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        {idea.author.avatar} {idea.author.name}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-4 h-4 text-gray-500" /> {/* Icon color */}
                        {idea.comments}
                      </span>
                    </div>
                    <span>{idea.updatedAt}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Activity Feed Card */}
          <div className="bg-[#141419] border border-white/10 rounded-lg">
            <div className="p-6 border-b border-white/10">
              <h2 className="text-lg font-semibold text-white">Recent Activity</h2> {/* White heading */}
            </div>
            <div className="p-6 space-y-4">
              {recentActivity.map((activity, index) => (
                <div key={index} className="flex gap-3">
                  {/* Icon container with dark background */}
                  <div className="flex-shrink-0 w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
                    {/* Icons styled with gray color */}
                    {activity.type === 'comment' && <MessageSquare className="w-4 h-4 text-gray-400" />}
                    {activity.type === 'idea' && <Lightbulb className="w-4 h-4 text-gray-400" />}
                    {activity.type === 'member' && <Users className="w-4 h-4 text-gray-400" />}
                    {activity.type === 'status' && <CheckCircle2 className="w-4 h-4 text-gray-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    {/* Activity text styled for dark theme */}
                    <p className="text-sm text-gray-300">
                      <span className="font-medium text-white">{activity.user}</span>{' '} {/* White for user name */}
                      <span className="text-gray-400">{activity.action}</span>{' '} {/* Gray for action */}
                      {activity.target && (
                        <span className="font-medium text-white">{activity.target}</span> // White for target
                      )}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">{activity.time}</p> {/* Gray for time */}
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
