'use client';

import { mockContributors, mockArticles, ArticleCategory } from './types';
import Link from 'next/link';
import Image from 'next/image';

const categories: ArticleCategory[] = [
  'AI & Machine Learning',
  'Blockchain & Web3',
  'IoT & Hardware',
  'Cloud & DevOps',
  'Product Design',
  'Business Strategy',
  'Research & Innovation',
  'Sustainability',
  'HealthTech',
];

export function KnowledgeSidebar() {
  // extract top tags
  const tagCount: Record<string, number> = {};
  mockArticles.forEach((a) => {
    a.tags.forEach((t) => {
      tagCount[t] = (tagCount[t] || 0) + 1;
    });
  });

  const topTags = Object.entries(tagCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // top contributors
  const topContributors = [...mockContributors].sort(
    (a, b) => b.totalViews - a.totalViews
  );

  return (
    <aside className="hidden lg:block w-72 shrink-0 p-6 border-l border-gray-200 bg-gray-50 rounded-xl 
      dark:bg-gray-900 dark:border-gray-700">
      
      {/* Categories */}
      <div className="mb-10">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 dark:text-gray-200">Categories</h3>
        <ul className="space-y-2">
          {categories.map((cat) => (
            <li key={cat}>
              <Link
                href={`/platform/knowledge-hub/articles?category=${encodeURIComponent(cat)}`}
                className="text-sm text-gray-600 hover:text-purple-600 transition-colors 
                  dark:text-gray-400 dark:hover:text-purple-400"
              >
                {cat}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Trending Tags */}
      <div className="mb-10">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 dark:text-gray-200">Trending Tags</h3>
        <div className="flex flex-wrap gap-2">
          {topTags.map(([tag]) => (
            <span
              key={tag}
              className="text-xs bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-full 
              hover:bg-purple-100 hover:text-purple-700 transition-colors cursor-pointer
              dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300
              dark:hover:bg-gray-700 dark:hover:text-purple-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Top Contributors */}
      <div>
        <h3 className="text-sm font-semibold text-gray-800 mb-3 dark:text-gray-200">Top Contributors</h3>
        <div className="space-y-4">
          {topContributors.map((user) => (
            <div key={user.id} className="flex items-center gap-3">
              <Image
                src={user.avatar}
                alt={user.name}
                width={32}
                height={32}
                className="rounded-full"
              />
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{user.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{user.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
