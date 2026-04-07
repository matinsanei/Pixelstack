const MOCK_POSTS = [
  { id: 1, author: "Sara K.",    avatar: "SK", time: "2h ago",  title: "Why most startup ideas fail in year one",        likes: 24, comments: 8  },
  { id: 2, author: "Ali M.",     avatar: "AM", time: "5h ago",  title: "The compounding effect of writing daily",         likes: 41, comments: 13 },
  { id: 3, author: "Nora P.",    avatar: "NP", time: "1d ago",  title: "Building in public changed everything for me",    likes: 89, comments: 31 },
];

export default function CommunityFeedPage() {
  return (
    <div className="grid grid-cols-1 gap-4">
      {MOCK_POSTS.map((post) => (
        <div
          key={post.id}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors cursor-pointer"
        >
          {/* Author */}
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-xs font-semibold text-indigo-600 dark:text-indigo-300">
              {post.avatar}
            </div>
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{post.author}</p>
              <p className="text-xs text-gray-400">{post.time}</p>
            </div>
          </div>

          {/* Title */}
          <p className="text-gray-900 dark:text-white font-medium mb-4">{post.title}</p>

          {/* Actions */}
          <div className="flex gap-4 text-sm text-gray-400">
            <button className="hover:text-indigo-500 transition-colors">♥ {post.likes}</button>
            <button className="hover:text-indigo-500 transition-colors">💬 {post.comments}</button><button className="hover:text-indigo-500 transition-colors ml-auto">Share</button>
          </div>
        </div>
      ))}
    </div>
  );
}
