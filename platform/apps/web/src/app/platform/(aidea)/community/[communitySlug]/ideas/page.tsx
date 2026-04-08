'use client';
import { ReactNode } from "react";

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  Clock,
  CheckCircle,
  XCircle,
  Send
} from 'lucide-react';

import {
  MOCK_IDEAS,
  type Idea,
  type VoteType,
  type IdeaStatus
} from '../../_components/types';


type IdeaComment = {
  id: string;
  content: string;
  author: {
    id: string;
    name: string;
    avatar?: string;
  };
  createdAt: string;
};

export default function IdeaDetailPage({
  params
}: {
  params: { id: string };
}) {

  const idea: Idea =
    MOCK_IDEAS.find(i => i.id === params.id) ?? MOCK_IDEAS[0];

  const [votes, setVotes] = useState(idea.votes);

  const [comment, setComment] = useState('');

  const [comments, setComments] = useState<IdeaComment[]>([]);

const statusConfig: Record<
  IdeaStatus,
  { color: string; label: string; icon: ReactNode }
> = {
    draft: {
      color: 'bg-gray-500/20 text-gray-400',
      label: 'Draft',
      icon: <Clock size={14} />
    },
    submitted: {
      color: 'bg-blue-500/20 text-blue-400',
      label: 'Submitted',
      icon: <Clock size={14} />
    },
    under_review: {
      color: 'bg-amber-500/20 text-amber-400',
      label: 'Under Review',
      icon: <Clock size={14} />
    },
    approved: {
      color: 'bg-emerald-500/20 text-emerald-400',
      label: 'Approved',
      icon: <CheckCircle size={14} />
    },
    rejected: {
      color: 'bg-red-500/20 text-red-400',
      label: 'Rejected',
      icon: <XCircle size={14} />
    },
    implemented: {
      color: 'bg-purple-500/20 text-purple-400',
      label: 'Implemented',
      icon: <CheckCircle size={14} />
    }
  };

  const cfg = statusConfig[idea.status];

  function handleVote(type: VoteType) {

    setVotes(prev => {

      let up = prev.up;
      let down = prev.down;
      let userVote = prev.userVote;

      if (type === 'upvote') {

        if (userVote === 'upvote') {
          up -= 1;
          userVote = undefined;
        } else {
          if (userVote === 'downvote') down -= 1;
          up += 1;
          userVote = 'upvote';
        }

      } else {

        if (userVote === 'downvote') {
          down -= 1;
          userVote = undefined;
        } else {
          if (userVote === 'upvote') up -= 1;
          down += 1;
          userVote = 'downvote';
        }

      }

      return { up, down, userVote };
    });
  }

  function handleComment(e: React.FormEvent) {

    e.preventDefault();

    if (!comment.trim()) return;

    const newComment: IdeaComment = {
      id: `c-${Date.now()}`,
      content: comment,
      author: {
        id: 'me',
        name: 'You'
      },
      createdAt: new Date().toISOString()
    };

    setComments(prev => [...prev, newComment]);
    setComment('');
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">

      <Link
        href="/community/ideas"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
      >
        <ArrowLeft size={16} />
        Back to Ideas
      </Link>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">

        <div className="flex items-center gap-2 mb-4">

          <span
            className={`text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1 ${cfg.color}`}
          >
            {cfg.icon}
            {cfg.label}
          </span>

          <span className="text-xs text-gray-500">
            {idea.category}
          </span>

        </div>

        <h1 className="text-2xl font-bold text-white mb-3">
          {idea.title}
        </h1>

        <p className="text-gray-300 leading-relaxed mb-6">
          {idea.description}
        </p>

        <div className="flex gap-2 flex-wrap mb-6">
          {idea.tags.map(tag => (
            <span
              key={tag}
              className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-gray-800">

          <div className="flex gap-3">

            <button
              onClick={() => handleVote('upvote')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm ${
                votes.userVote === 'upvote'
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-gray-700 text-gray-400'
              }`}
            >
              <ThumbsUp size={16} />
              {votes.up}
            </button>

            <button
              onClick={() => handleVote('downvote')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm ${
                votes.userVote === 'downvote'
                  ? 'border-red-500 text-red-400'
                  : 'border-gray-700 text-gray-400'
              }`}
            >
              <ThumbsDown size={16} />
              {votes.down}
            </button>

          </div>

          <span className="text-xs text-gray-500 flex items-center gap-1">
            <Clock size={12} />
            {new Date(idea.createdAt).toLocaleDateString()}
          </span>

        </div>

      </div>

      <section className="space-y-4">

        <h2 className="text-lg font-semibold text-white">
          {comments.length} Comments
        </h2>

        {comments.map(c => (

          <div key={c.id} className="flex gap-3">

            <img
              src={`https://api.dicebear.com/7.x/initials/svg?seed=${c.author.name}`}
              className="w-9 h-9 rounded-full"
            />

            <div className="flex-1 bg-gray-900 border border-gray-800 rounded-xl p-4">

              <div className="flex justify-between mb-2">

                <span className="text-sm text-white">
                  {c.author.name}
                </span>

                <span className="text-xs text-gray-500">
                  {new Date(c.createdAt).toLocaleDateString()}
                </span>

              </div>

              <p className="text-sm text-gray-300">
                {c.content}
              </p>

            </div>

          </div>

        ))}

        <form
          onSubmit={handleComment}
          className="bg-gray-900 border border-gray-800 rounded-xl p-4"
        >

          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            rows={3}
            placeholder="Write your comment..."
            className="w-full bg-transparent text-gray-200 resize-none focus:outline-none"
          />

          <div className="flex justify-end mt-3 pt-3 border-t border-gray-800">

            <button
              type="submit"
              disabled={!comment.trim()}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg flex items-center gap-2 text-sm"
            >
              <Send size={14} />
              Comment
            </button>

          </div>

        </form>

      </section>

    </div>
  );
}
